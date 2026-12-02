#!/usr/bin/env python3
"""Port Scanner v4 — a threaded TCP connect scanner for lab targets only.

Scans a target host over a port range (or a list of ports) and prints
which ports are OPEN and which are CLOSED, with a short summary. v4
scans the 100 most commonly open TCP ports by default (nmap's frequency
ranking) and can write the whole scan to a JSON report file with
--json, so I can keep a record of a lab sweep or feed it to another
tool. v3 scans with a thread pool instead of one port at a time, so a
sweep of slow or filtered ports that took minutes now takes seconds,
and adds --timing presets (fast / normal / slow / paranoid) plus a
--threads knob so I can trade speed against politeness on a fragile
lab box.

This is an offensive-security learning tool I built for my own
penetration-testing practice. It is ONLY for targets I own or have
explicit permission to test:

  - localhost / 127.0.0.1 / ::1
  - private lab addresses (10.x.x.x, 172.16.x.x–172.31.x.x, 192.168.x.x,
    link-local 169.254.x.x) — my own VMs and lab machines
  - intentionally vulnerable lab apps (DVWA, Metasploitable) and
    HackTheBox / TryHackMe machines I am assigned

By default the scanner REFUSES any other target. To scan a named target
outside that list you must pass --i-have-permission, which means you
have the owner's written permission to test it — and the scanner still
prints a warning reminding you of that. Never scan a system you do not
own or have permission to test: unauthorised scanning can break the law
where you live.

The scanner never brute-forces logins, never tries exploits, and never
floods a target — it opens one short TCP connection per port, and the
threads only run those attempts in parallel. The paranoid timing preset
(5 threads, 2s timeout) is there for fragile lab machines.

Usage:
    python port_scanner.py 127.0.0.1                     # top 100 ports
    python port_scanner.py 127.0.0.1 --ports 1-1024
    python port_scanner.py localhost --ports 22,80,443
    python port_scanner.py 192.168.1.10 --ports top100 --json scan.json
    python port_scanner.py 192.168.1.10 --ports 1-100 --timeout 1
    python port_scanner.py 127.0.0.1 --ports 1-1024 --timing fast
    python port_scanner.py 127.0.0.1 --ports 1-1024 --threads 10 --timeout 2
    python port_scanner.py scanme.example.com --ports 80,443 --i-have-permission
    python port_scanner.py --demo        # scans a local test server; needs no target
    python port_scanner.py --demo --json demo.json

Exit codes: 0 = scan completed, 2 = usage, authorisation, or
report-write error.
Python 3.10+ only, standard library only, no network calls except the
scan itself.
"""

from __future__ import annotations

import argparse
import ipaddress
import json
import socket
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timezone

VERSION = "4.0.0"

DEFAULT_PORT_SPEC = "top100"
DEFAULT_TIMEOUT = 0.5
DEFAULT_THREADS = 50
DEFAULT_TIMING = "normal"
MAX_PORTS = 65535
MAX_THREADS = 500

# The 100 TCP ports most often found open, in nmap's frequency
# ranking (nmap-services). The usual suspects sit at the front —
# 80, 23, 443, 21, 22, 25, 3389, 110, 445, 139 — and the long tail
# runs out through the high ephemeral range. parse_ports() sorts the
# list, so a default scan still runs in numeric order.
TOP_100_PORTS = (
    80, 23, 443, 21, 22, 25, 3389, 110, 445, 139,
    143, 53, 135, 3306, 8080, 1723, 111, 995, 993, 5900,
    1025, 587, 8888, 199, 1720, 465, 548, 113, 81, 6001,
    10000, 514, 5060, 179, 1026, 2000, 8443, 8000, 32768, 554,
    26, 1433, 49152, 2001, 515, 8008, 49154, 1027, 5666, 646,
    5000, 5631, 631, 49153, 8081, 2049, 88, 79, 5800, 106,
    2121, 1110, 49155, 6000, 513, 990, 5357, 427, 49156, 543,
    544, 5101, 144, 7, 389, 8009, 3128, 444, 9999, 5009,
    7070, 5190, 3000, 5432, 1900, 3986, 13, 1029, 9, 5051,
    6646, 49157, 1028, 873, 1755, 2717, 4899, 9100, 119, 37,
)

# Timing presets: (per-port timeout in seconds, worker threads).
# fast is for a responsive local lab box; paranoid is for a fragile one.
TIMING_PRESETS = {
    "fast": (0.2, 200),
    "normal": (0.5, 50),
    "slow": (1.0, 20),
    "paranoid": (2.0, 5),
}

# Lab networks the scanner will touch without the permission flag:
# loopback, RFC 1918 private ranges, and link-local. Everything else
# needs --i-have-permission.
LAB_NETWORKS = [
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
    ipaddress.ip_network("169.254.0.0/16"),
    ipaddress.ip_network("fe80::/10"),
]

LAB_TARGET_EXAMPLES = (
    "localhost, your own VMs, DVWA / Metasploitable, or a "
    "HackTheBox / TryHackMe machine"
)


@dataclass
class PortResult:
    port: int
    is_open: bool


def parse_ports(spec: str) -> list[int]:
    """Parse a port spec like '80', '1-1024', '22,80,443', or 'top100'
    into a sorted list of unique port numbers. 'top100' (or 'top-100')
    stands for the 100 most commonly open TCP ports and can be mixed
    with other items ('top100,8081'). Raises ValueError on bad input.
    """
    ports: set[int] = set()
    if not spec or not spec.strip():
        raise ValueError("empty port specification")
    for part in spec.split(","):
        part = part.strip()
        if not part:
            raise ValueError(f"empty item in port specification: {spec!r}")
        if part.lower() in ("top100", "top-100"):
            ports.update(TOP_100_PORTS)
            continue
        if "-" in part:
            start_s, _, end_s = part.partition("-")
            try:
                start, end = int(start_s), int(end_s)
            except ValueError:
                raise ValueError(f"not a port range: {part!r}") from None
            if not (1 <= start <= 65535 and 1 <= end <= 65535):
                raise ValueError(f"ports must be 1-65535: {part!r}")
            if start > end:
                raise ValueError(f"range starts after it ends: {part!r}")
            ports.update(range(start, end + 1))
        else:
            try:
                port = int(part)
            except ValueError:
                raise ValueError(f"not a port number: {part!r}") from None
            if not 1 <= port <= 65535:
                raise ValueError(f"port must be 1-65535: {port}")
            ports.add(port)
    if len(ports) > MAX_PORTS:
        raise ValueError(f"too many ports (max {MAX_PORTS})")
    return sorted(ports)


def resolve_timing(
    timing: str, timeout: float | None = None, threads: int | None = None
) -> tuple[float, int]:
    """Turn a --timing preset plus any explicit --timeout / --threads
    overrides into the (timeout, threads) pair the scan will use.

    An explicit flag always wins over its preset value. Raises
    ValueError on an unknown preset, a non-positive timeout, or a
    thread count outside 1-500.
    """
    if timing not in TIMING_PRESETS:
        raise ValueError(
            f"unknown timing preset: {timing!r}"
            " (fast, normal, slow, paranoid)"
        )
    preset_timeout, preset_threads = TIMING_PRESETS[timing]
    if timeout is None:
        timeout = preset_timeout
    if threads is None:
        threads = preset_threads
    if timeout <= 0:
        raise ValueError("--timeout must be greater than 0")
    if not 1 <= threads <= MAX_THREADS:
        raise ValueError(f"--threads must be 1-{MAX_THREADS}")
    return timeout, threads


def resolve_target(target: str) -> ipaddress.IPv4Address | ipaddress.IPv6Address:
    """Resolve a hostname or IP string to an IP address.

    Raises ValueError if it cannot be resolved.
    """
    try:
        return ipaddress.ip_address(target)
    except ValueError:
        pass
    try:
        info = socket.getaddrinfo(target, None, proto=socket.IPPROTO_TCP)
    except socket.gaierror:
        raise ValueError(f"cannot resolve target: {target!r}") from None
    return ipaddress.ip_address(info[0][4][0])


def is_lab_target(address: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    """True if the address is loopback, private (RFC 1918), or link-local."""
    return any(address in network for network in LAB_NETWORKS)


def authorize_target(
    target: str, i_have_permission: bool
) -> tuple[bool, str]:
    """Check whether a target may be scanned.

    Returns (allowed, message). Lab targets are always allowed; any other
    target needs --i-have-permission, and unresolvable targets are refused.
    """
    try:
        address = resolve_target(target)
    except ValueError as exc:
        return False, str(exc)
    if is_lab_target(address):
        return True, f"{target} resolves to {address} (lab target — allowed)"
    if i_have_permission:
        return (
            True,
            f"WARNING: {target} resolves to {address}, which is NOT a lab"
            " target. Scanning because you passed --i-have-permission —"
            " make sure you really have the owner's permission.",
        )
    return (
        False,
        f"refusing to scan {target} ({address}): not a lab target."
        f" Lab targets are {LAB_TARGET_EXAMPLES}. If you own this target"
        " or have written permission to test it, re-run with"
        " --i-have-permission.",
    )


def scan_port(host: str, port: int, timeout: float = DEFAULT_TIMEOUT) -> bool:
    """True if a TCP connect to host:port succeeds (port is open)."""
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except (OSError, socket.timeout):
        return False


def scan(
    host: str,
    ports: list[int],
    timeout: float = DEFAULT_TIMEOUT,
    threads: int = DEFAULT_THREADS,
) -> tuple[list[PortResult], float]:
    """Scan ports on host with a thread pool. Results come back in port
    order (ThreadPoolExecutor.map preserves it), however fast each
    connection is. Returns (results, elapsed seconds)."""
    if threads < 1:
        raise ValueError("--threads must be at least 1")
    started = time.monotonic()
    worker_count = max(1, min(threads, len(ports))) if ports else 1
    with ThreadPoolExecutor(max_workers=worker_count) as pool:
        open_flags = list(
            pool.map(lambda p: scan_port(host, p, timeout), ports)
        )
    results = [
        PortResult(port, is_open) for port, is_open in zip(ports, open_flags)
    ]
    return results, time.monotonic() - started


def format_results(
    host: str, results: list[PortResult], elapsed: float
) -> str:
    """Human-readable scan report, including the scan rate."""
    rate = len(results) / elapsed if elapsed > 0 else float(len(results))
    lines = [
        f"Scan of {host} — {len(results)} port(s) in {elapsed:.2f}s"
        f" ({rate:.0f} ports/s):"
    ]
    for result in results:
        state = "OPEN  " if result.is_open else "closed"
        lines.append(f"  {result.port:>5}/tcp  {state}")
    open_ports = [r.port for r in results if r.is_open]
    lines.append(
        f"\n{len(open_ports)} open, {len(results) - len(open_ports)} closed."
    )
    if open_ports:
        lines.append("Open ports: " + ", ".join(str(p) for p in open_ports))
    return "\n".join(lines)


def build_report(
    target: str,
    resolved_address: str,
    results: list[PortResult],
    elapsed: float,
    timing: str,
    threads: int,
) -> dict:
    """Build the JSON report dict for a finished scan.

    Keeps everything the text report shows, plus the target as given
    and as resolved, a UTC timestamp, and the timing settings the scan
    ran with — so a report file stands on its own later.
    """
    rate = len(results) / elapsed if elapsed > 0 else float(len(results))
    return {
        "tool": "port-scanner",
        "version": VERSION,
        "target": target,
        "resolved_address": resolved_address,
        "scanned_at": datetime.now(timezone.utc).isoformat(),
        "ports_scanned": len(results),
        "open_ports": [r.port for r in results if r.is_open],
        "closed_ports": [r.port for r in results if not r.is_open],
        "results": [
            {"port": r.port, "state": "open" if r.is_open else "closed"}
            for r in results
        ],
        "elapsed_seconds": round(elapsed, 2),
        "ports_per_second": round(rate, 1),
        "timing": timing,
        "threads": threads,
    }


def write_json_report(report: dict, path: str) -> None:
    """Write a scan report dict to path as indented JSON.

    Raises OSError if the file cannot be written.
    """
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2)
        fh.write("\n")


def _write_report_or_error(report: dict, path: str) -> int:
    """Write the report file, or print the error and return exit 2."""
    try:
        write_json_report(report, path)
    except OSError as exc:
        print(
            f"error: cannot write JSON report to {path!r}: {exc}",
            file=sys.stderr,
        )
        return 2
    print(f"JSON report written to {path}")
    return 0


def run_demo(
    timeout: float = DEFAULT_TIMEOUT,
    threads: int = DEFAULT_THREADS,
    timing: str = DEFAULT_TIMING,
    json_path: str | None = None,
) -> int:
    """Demo: start a throwaway TCP server on localhost, scan it and its
    neighbours, and show the open port being found. No external target.
    """
    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    server.bind(("127.0.0.1", 0))
    server.listen(1)
    demo_port = server.getsockname()[1]

    def _accept_forever() -> None:
        while True:
            try:
                conn, _ = server.accept()
                conn.close()
            except OSError:
                return

    thread = threading.Thread(target=_accept_forever, daemon=True)
    thread.start()
    try:
        ports = [demo_port - 1, demo_port, demo_port + 1]
        ports = [p for p in ports if 1 <= p <= 65535]
        print(f"Demo server listening on 127.0.0.1:{demo_port}")
        results, elapsed = scan(
            "127.0.0.1", ports, timeout=timeout, threads=threads
        )
        print(format_results("127.0.0.1 (demo server)", results, elapsed))
        if json_path:
            report = build_report(
                "127.0.0.1 (demo server)",
                "127.0.0.1",
                results,
                elapsed,
                timing,
                threads,
            )
            return _write_report_or_error(report, json_path)
        return 0
    finally:
        server.close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Threaded TCP connect port scanner — lab targets only"
        " unless --i-have-permission (see README for the rules)."
    )
    parser.add_argument(
        "target",
        nargs="?",
        help="Host to scan (IP or hostname). Lab targets only by default.",
    )
    parser.add_argument(
        "--ports",
        default=DEFAULT_PORT_SPEC,
        help="Ports to scan: '80', '1-1024', '22,80,443', or 'top100'"
        f" (default: {DEFAULT_PORT_SPEC}).",
    )
    parser.add_argument(
        "--json",
        metavar="PATH",
        default=None,
        help="Write a JSON report of the scan to PATH (e.g. scan.json).",
    )
    parser.add_argument(
        "--timeout",
        type=float,
        default=None,
        help="Seconds to wait per port. Overrides the --timing preset"
        f" (default: {DEFAULT_TIMEOUT} via the normal preset).",
    )
    parser.add_argument(
        "--threads",
        type=int,
        default=None,
        help="Worker threads for the scan, 1-500. Overrides the"
        " --timing preset"
        f" (default: {DEFAULT_THREADS} via the normal preset).",
    )
    parser.add_argument(
        "--timing",
        choices=sorted(TIMING_PRESETS),
        default=DEFAULT_TIMING,
        help="Timing preset: fast (0.2s, 200 threads), normal (0.5s,"
        " 50 threads), slow (1.0s, 20 threads), paranoid (2.0s,"
        f" 5 threads) (default: {DEFAULT_TIMING}).",
    )
    parser.add_argument(
        "--i-have-permission",
        action="store_true",
        help="Confirm you own the target or have written permission to"
        " test it. Required for any target that is not a lab target.",
    )
    parser.add_argument(
        "--demo",
        action="store_true",
        help="Scan a throwaway server on localhost; needs no target.",
    )
    args = parser.parse_args(argv)

    try:
        timeout, threads = resolve_timing(args.timing, args.timeout, args.threads)
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    if args.demo:
        return run_demo(
            timeout=timeout,
            threads=threads,
            timing=args.timing,
            json_path=args.json,
        )
    if not args.target:
        parser.error("a target is required (or use --demo)")

    try:
        ports = parse_ports(args.ports)
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    allowed, message = authorize_target(args.target, args.i_have_permission)
    print(message)
    if not allowed:
        return 2

    results, elapsed = scan(args.target, ports, timeout=timeout, threads=threads)
    print(format_results(args.target, results, elapsed))
    if args.json:
        report = build_report(
            args.target,
            str(resolve_target(args.target)),
            results,
            elapsed,
            args.timing,
            threads,
        )
        return _write_report_or_error(report, args.json)
    return 0


if __name__ == "__main__":
    sys.exit(main())
