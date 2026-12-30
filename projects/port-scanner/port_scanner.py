#!/usr/bin/env python3
"""Port Scanner v8 — my threaded TCP/UDP port scanner for lab targets only.

Scans a target host over a port range (or a list of ports) and prints
which ports are OPEN and which are CLOSED, with a short summary. v8
adds a scan diff: --diff compares a sweep against a previous JSON
report and names the ports that opened since, the ones that vanished,
and the ones still open, so a lab sweep answers what changed, not
just what is open now. A port only counts as new or vanished when it
was scanned both times. v7
makes IPv6 lab targets work end to end (::1, fd00::/8 unique local,
fe80:: link local, zone ids included) and pins every scan to the one
address the authorisation check approved: a hostname is resolved once,
EVERY address it answers with must be a lab address, and the socket
layer never re-resolves the name, so a name answering with one lab
address and one public address cannot slip past the check. v6
adds UDP scanning with --udp: DNS, NTP, SNMP and friends never show
up in a TCP sweep, and UDP has no handshake, so a silent port is
reported honestly as open|filtered (open and quiet, or a firewall ate
the probe — UDP cannot tell). v5 adds service detection: with --banner it grabs the greeting text
(the banner) each open port sends back and guesses which service is
running there — SSH, HTTP, FTP, MySQL, and friends — so a lab sweep
says what is actually listening, not just that something is. v4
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
    link-local 169.254.x.x, and the IPv6 equivalents fc00::/7 unique
    local and fe80::/10 link-local) — my own VMs and lab machines
  - intentionally vulnerable lab apps (DVWA, Metasploitable) and
    HackTheBox / TryHackMe machines I am assigned

By default the scanner REFUSES any other target. To scan a named target
outside that list you must pass --i-have-permission, which means you
have the owner's written permission to test it — and the scanner still
prints a warning reminding you of that. Never scan a system you do not
own or have permission to test: unauthorised scanning can break the law
where you live.

The scanner never brute-forces logins, never tries exploits, and never
floods a target — it opens one short TCP connection per port (or sends
one small UDP probe per port, twice at most by default), and the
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
    python port_scanner.py 127.0.0.1 --udp           # UDP scan, top 20 UDP ports
    python port_scanner.py 127.0.0.1 --udp --ports 53,123,161
    python port_scanner.py 127.0.0.1 --banner        # grab banners, guess services
    python port_scanner.py 127.0.0.1 --banner --banner-timeout 2
    python port_scanner.py ::1 --banner            # IPv6 loopback
    python port_scanner.py fd00::10 --ports 22,80  # IPv6 unique local lab box
    python port_scanner.py fe80::1%eth0 --ports 22 # link local, zone id kept
    python port_scanner.py scanme.example.com --ports 80,443 --i-have-permission
    python port_scanner.py 192.168.1.10 --json today.json --diff yesterday.json
    python port_scanner.py --demo        # scans a local test server; needs no target
    python port_scanner.py --demo --udp  # same, against a UDP echo server
    python port_scanner.py --demo --banner --json demo.json
    python port_scanner.py --demo --ipv6           # same demo on ::1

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

VERSION = "8.0.0"

DEFAULT_PORT_SPEC = "top100"
DEFAULT_UDP_PORT_SPEC = "topudp"
DEFAULT_UDP_RETRIES = 1
MAX_UDP_RETRIES = 5
DEFAULT_TIMEOUT = 0.5
DEFAULT_THREADS = 50
DEFAULT_TIMING = "normal"
DEFAULT_BANNER_TIMEOUT = 1.0
MAX_BANNER_CHARS = 200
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

# The 20 UDP ports most worth checking on a lab box — DNS, DHCP, TFTP,
# NTP, SNMP, IKE, syslog, OpenVPN, SSDP, SIP, mDNS and friends. A UDP
# sweep of the TCP top 100 would mostly probe ports nothing UDP speaks
# on, so --udp defaults to this list instead ('topudp').
TOP_UDP_PORTS = (
    53, 67, 68, 69, 111, 123, 137, 138, 161, 162,
    427, 500, 514, 520, 1194, 1900, 2049, 4500, 5060, 5353,
)

# Timing presets: (per-port timeout in seconds, worker threads).
# fast is for a responsive local lab box; paranoid is for a fragile one.
TIMING_PRESETS = {
    "fast": (0.2, 200),
    "normal": (0.5, 50),
    "slow": (1.0, 20),
    "paranoid": (2.0, 5),
}

# Best-guess service for a port when no banner says otherwise.
# Only the ports a lab box is likely to show; anything else stays
# unknown rather than guessed wrong.
KNOWN_SERVICES = {
    21: "FTP",
    22: "SSH",
    23: "Telnet",
    25: "SMTP",
    53: "DNS",
    80: "HTTP",
    110: "POP3",
    111: "RPC",
    135: "MSRPC",
    139: "NetBIOS",
    143: "IMAP",
    443: "HTTPS",
    445: "SMB",
    465: "SMTPS",
    993: "IMAPS",
    995: "POP3S",
    1723: "PPTP",
    3306: "MySQL",
    3389: "RDP",
    5432: "PostgreSQL",
    5900: "VNC",
    6379: "Redis",
    8080: "HTTP",
    8443: "HTTPS",
}

# Best-guess UDP service for a port. UDP banners are not grabbed (the
# --banner grab is a TCP connection), so the port number is all I have.
KNOWN_UDP_SERVICES = {
    53: "DNS",
    67: "DHCP",
    68: "DHCP",
    69: "TFTP",
    111: "RPC",
    123: "NTP",
    137: "NetBIOS-NS",
    138: "NetBIOS-DGM",
    161: "SNMP",
    162: "SNMP-trap",
    427: "SLP",
    500: "IKE",
    514: "Syslog",
    520: "RIP",
    1194: "OpenVPN",
    1900: "SSDP",
    2049: "NFS",
    4500: "IPsec-NAT-T",
    5060: "SIP",
    5353: "mDNS",
}

# (banner keyword, service) in the order they are checked — the
# banner wins over the port table, and the first match wins, so the
# most specific markers sit first. Matched case-insensitively.
BANNER_PATTERNS = (
    ("SSH-", "SSH"),
    ("HTTP/", "HTTP"),
    ("FTP", "FTP"),
    ("SMTP", "SMTP"),
    ("ESMTP", "SMTP"),
    ("POP3", "POP3"),
    ("IMAP", "IMAP"),
    ("MySQL", "MySQL"),
    ("PostgreSQL", "PostgreSQL"),
    ("Redis", "Redis"),
    ("RFB", "VNC"),
    ("VNC", "VNC"),
    ("RDP", "RDP"),
)

# Ports where the reply is TLS-encrypted: probing one returns
# handshake bytes, not a readable banner, so grab_banner() skips
# them and the service comes from the port table instead.
TLS_PORTS = frozenset({443, 465, 993, 995})

# Plain-HTTP ports: these stay silent until spoken to, so the banner
# grab sends a tiny HEAD request first to coax a response out.
HTTP_PROBE_PORTS = frozenset({80, 8000, 8008, 8080, 8081, 8443, 8888, 3128})

# Lab networks the scanner will touch without the permission flag:
# loopback, private ranges (RFC 1918 for IPv4, fc00::/7 unique local
# for IPv6), and link-local on both families. Everything else needs
# --i-have-permission.
LAB_NETWORKS = [
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
    ipaddress.ip_network("169.254.0.0/16"),
    ipaddress.ip_network("fc00::/7"),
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
    banner: str | None = None
    service: str | None = None
    protocol: str = "tcp"
    # "open", "closed", or (UDP only) "open|filtered": no reply came
    # back, so the port is open and silent or a firewall ate the probe.
    # Derived from is_open when not given; is_open stays True only for
    # a confirmed-open port, never for open|filtered.
    state: str | None = None

    def __post_init__(self) -> None:
        if self.state is None:
            self.state = "open" if self.is_open else "closed"
        else:
            self.is_open = self.state == "open"


def parse_ports(spec: str) -> list[int]:
    """Parse a port spec like '80', '1-1024', '22,80,443', or 'top100'
    into a sorted list of unique port numbers. 'top100' (or 'top-100')
    stands for the 100 most commonly open TCP ports and can be mixed
    with other items ('top100,8081'); 'topudp' (or 'top-udp') stands
    for the 20 common UDP ports. Raises ValueError on bad input.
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
        if part.lower() in ("topudp", "top-udp"):
            ports.update(TOP_UDP_PORTS)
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


def resolve_target_addresses(
    target: str,
) -> list[ipaddress.IPv4Address | ipaddress.IPv6Address]:
    """Resolve a hostname or IP string to EVERY address it answers with.

    A literal IP (zone id and all, like fe80::1%eth0) resolves to
    itself. A hostname can answer with several addresses, IPv4 and
    IPv6 mixed, and authorisation has to see all of them: checking
    only the first and then letting the socket layer re-resolve the
    name would let a name with one lab address and one public address
    slip past the lab check. Duplicates are dropped, resolver order
    is kept. Raises ValueError if nothing resolves.
    """
    try:
        return [ipaddress.ip_address(target)]
    except ValueError:
        pass
    try:
        info = socket.getaddrinfo(target, None, proto=socket.IPPROTO_TCP)
    except socket.gaierror:
        raise ValueError(f"cannot resolve target: {target!r}") from None
    addresses: list[ipaddress.IPv4Address | ipaddress.IPv6Address] = []
    for entry in info:
        address = ipaddress.ip_address(entry[4][0])
        if address not in addresses:
            addresses.append(address)
    if not addresses:
        raise ValueError(f"cannot resolve target: {target!r}")
    return addresses


def resolve_target(target: str) -> ipaddress.IPv4Address | ipaddress.IPv6Address:
    """Resolve a hostname or IP string to its first IP address.

    Raises ValueError if it cannot be resolved.
    """
    return resolve_target_addresses(target)[0]


def is_lab_target(address: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    """True if the address is loopback, private, unique local, or link-local."""
    return any(address in network for network in LAB_NETWORKS)


def authorize_and_resolve(
    target: str, i_have_permission: bool
) -> tuple[bool, str, str | None]:
    """Check whether a target may be scanned, and pin its address.

    Returns (allowed, message, pinned_address). EVERY address the
    target resolves to must be a lab address; one public answer
    refuses the whole target, because the socket layer would happily
    try that address too. The pinned address is the first resolved
    one, zone id kept, and it is the only address the scan touches:
    the hostname is never re-resolved after this check. Any other
    target needs --i-have-permission, and unresolvable targets are
    refused.
    """
    try:
        addresses = resolve_target_addresses(target)
    except ValueError as exc:
        return False, str(exc), None
    pinned = str(addresses[0])
    public = [str(a) for a in addresses if not is_lab_target(a)]
    if not public:
        return (
            True,
            f"{target} resolves to {pinned} (lab target — allowed)",
            pinned,
        )
    if i_have_permission:
        return (
            True,
            f"WARNING: {target} resolves to {pinned}, which is NOT a lab"
            " target. Scanning because you passed --i-have-permission —"
            " make sure you really have the owner's permission.",
            pinned,
        )
    return (
        False,
        f"refusing to scan {target} ({', '.join(public)}): not a lab target."
        f" Lab targets are {LAB_TARGET_EXAMPLES}. If you own this target"
        " or have written permission to test it, re-run with"
        " --i-have-permission.",
        None,
    )


def authorize_target(
    target: str, i_have_permission: bool
) -> tuple[bool, str]:
    """Check whether a target may be scanned.

    Returns (allowed, message). Lab targets are always allowed; any other
    target needs --i-have-permission, and unresolvable targets are refused.
    """
    allowed, message, _pinned = authorize_and_resolve(
        target, i_have_permission
    )
    return allowed, message


def scan_port(host: str, port: int, timeout: float = DEFAULT_TIMEOUT) -> bool:
    """True if a TCP connect to host:port succeeds (port is open)."""
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except (OSError, socket.timeout):
        return False


def udp_probe_payload(port: int) -> bytes:
    """The probe datagram for a UDP port.

    DNS (53) and NTP (123) ignore junk, so they get a real, harmless
    request: a DNS query for the root zone and an NTP client request.
    Everything else gets one empty datagram — enough for a listening
    service to answer or the host to refuse, and nothing that changes
    state on the target.
    """
    if port == 53:
        # Header (id 0x1234, recursion desired, 1 question) + root
        # name (0x00) + QTYPE A + QCLASS IN.
        return bytes.fromhex("1234010000010000000000000000010001")
    if port == 123:
        # 48-byte NTP client request: LI=0, VN=3, mode=3 (client).
        return b"\x1b" + b"\x00" * 47
    return b""


def scan_udp_port(
    host: str,
    port: int,
    timeout: float = DEFAULT_TIMEOUT,
    retries: int = DEFAULT_UDP_RETRIES,
) -> str:
    """Probe one UDP port and return its state.

    UDP has no handshake, so there are three honest answers: a reply
    means "open"; an ICMP port-unreachable (which a connected UDP
    socket surfaces as ConnectionRefusedError) means "closed"; and
    silence after every retry means "open|filtered" — the port is
    open and quiet, or a firewall ate the probe, and UDP cannot tell
    those apart. A refusal answers at once, with no retry.
    """
    try:
        info = socket.getaddrinfo(host, port, type=socket.SOCK_DGRAM)
    except socket.gaierror:
        return "open|filtered"
    family, _, _, _, sockaddr = info[0]
    payload = udp_probe_payload(port)
    for _attempt in range(retries + 1):
        try:
            with socket.socket(family, socket.SOCK_DGRAM) as sock:
                sock.settimeout(timeout)
                sock.connect(sockaddr)
                sock.send(payload)
                sock.recv(1024)
                return "open"
        except ConnectionRefusedError:
            return "closed"
        except (socket.timeout, TimeoutError):
            continue
        except OSError:
            return "open|filtered"
    return "open|filtered"


def guess_service(
    port: int, banner: str | None, protocol: str = "tcp"
) -> str | None:
    """Guess which service is listening, from its banner first and
    from the port number second. UDP has no banner grab, so UDP
    guesses come from the UDP port table. Returns None when neither
    says anything I recognise — unknown beats a wrong guess.
    """
    if banner:
        upper = banner.upper()
        for needle, service in BANNER_PATTERNS:
            if needle.upper() in upper:
                return service
    if protocol == "udp":
        return KNOWN_UDP_SERVICES.get(port)
    return KNOWN_SERVICES.get(port)


def grab_banner(
    host: str, port: int, timeout: float = DEFAULT_BANNER_TIMEOUT
) -> str | None:
    """Grab the greeting text (banner) a service sends on connect.

    TLS-wrapped ports are skipped — their reply is handshake bytes,
    not a readable banner. Plain-HTTP ports get a tiny HEAD request
    first, since they stay silent until spoken to; every other port
    is read passively, as SSH / FTP / SMTP greet on connect. Returns
    the first line, trimmed to 200 characters, or None when the
    service says nothing before the timeout.
    """
    if port in TLS_PORTS:
        return None
    try:
        with socket.create_connection((host, port), timeout=timeout) as sock:
            sock.settimeout(timeout)
            if port in HTTP_PROBE_PORTS:
                # An IPv6 literal needs brackets in a Host header.
                host_header = f"[{host}]" if ":" in host else host
                sock.sendall(
                    f"HEAD / HTTP/1.0\r\nHost: {host_header}\r\n\r\n".encode(
                        "ascii", errors="ignore"
                    )
                )
            try:
                raw = sock.recv(1024)
            except (OSError, socket.timeout):
                return None
    except (OSError, socket.timeout):
        return None
    if not raw:
        return None
    text = raw.decode("utf-8", errors="replace").strip()
    if not text:
        return None
    first_line = text.splitlines()[0].strip()
    return first_line[:MAX_BANNER_CHARS] or None


def scan(
    host: str,
    ports: list[int],
    timeout: float = DEFAULT_TIMEOUT,
    threads: int = DEFAULT_THREADS,
    banner: bool = False,
    banner_timeout: float = DEFAULT_BANNER_TIMEOUT,
    protocol: str = "tcp",
    udp_retries: int = DEFAULT_UDP_RETRIES,
) -> tuple[list[PortResult], float]:
    """Scan ports on host with a thread pool. Results come back in port
    order (ThreadPoolExecutor.map preserves it), however fast each
    connection is. With banner=True (TCP only), each open port also
    gets a banner grab and a service guess (sequentially — open ports
    are usually few, and a second connection per open port is cheap).
    UDP results carry a service guess from the UDP port table and may
    be "open|filtered". Returns (results, elapsed seconds)."""
    if threads < 1:
        raise ValueError("--threads must be at least 1")
    if protocol not in ("tcp", "udp"):
        raise ValueError(f"unknown protocol: {protocol!r} (tcp or udp)")
    if banner and protocol == "udp":
        raise ValueError("--banner is TCP-only; it cannot run with --udp")
    if not 0 <= udp_retries <= MAX_UDP_RETRIES:
        raise ValueError(f"--udp-retries must be 0-{MAX_UDP_RETRIES}")
    started = time.monotonic()
    worker_count = max(1, min(threads, len(ports))) if ports else 1
    if protocol == "udp":
        with ThreadPoolExecutor(max_workers=worker_count) as pool:
            states = list(
                pool.map(
                    lambda p: scan_udp_port(host, p, timeout, udp_retries),
                    ports,
                )
            )
        results = [
            PortResult(
                port,
                state == "open",
                service=guess_service(port, None, protocol="udp"),
                protocol="udp",
                state=state,
            )
            for port, state in zip(ports, states)
        ]
        return results, time.monotonic() - started
    with ThreadPoolExecutor(max_workers=worker_count) as pool:
        open_flags = list(
            pool.map(lambda p: scan_port(host, p, timeout), ports)
        )
    results = [
        PortResult(port, is_open) for port, is_open in zip(ports, open_flags)
    ]
    if banner:
        for result in results:
            if not result.is_open:
                continue
            result.banner = grab_banner(host, result.port, banner_timeout)
            result.service = guess_service(result.port, result.banner)
    return results, time.monotonic() - started


def format_results(
    host: str, results: list[PortResult], elapsed: float
) -> str:
    """Human-readable scan report, including the scan rate. When a
    service was guessed it shows after the state, with the banner
    after a dash when one was grabbed."""
    rate = len(results) / elapsed if elapsed > 0 else float(len(results))
    lines = [
        f"Scan of {host} — {len(results)} port(s) in {elapsed:.2f}s"
        f" ({rate:.0f} ports/s):"
    ]
    for result in results:
        state = "OPEN  " if result.state == "open" else result.state
        line = f"  {result.port:>5}/{result.protocol}  {state}"
        if result.state != "closed" and result.service:
            line += f"  {result.service}"
            if result.banner:
                line += f" — {result.banner}"
        lines.append(line)
    open_ports = [r.port for r in results if r.state == "open"]
    filtered_ports = [
        r.port for r in results if r.state == "open|filtered"
    ]
    closed_count = len(results) - len(open_ports) - len(filtered_ports)
    summary = f"\n{len(open_ports)} open, {closed_count} closed"
    if filtered_ports:
        summary += f", {len(filtered_ports)} open|filtered"
    lines.append(summary + ".")
    if open_ports:
        lines.append("Open ports: " + ", ".join(str(p) for p in open_ports))
    if filtered_ports:
        lines.append(
            "Open|filtered ports (no reply — open and silent, or"
            " filtered): " + ", ".join(str(p) for p in filtered_ports)
        )
    return "\n".join(lines)


def build_report(
    target: str,
    resolved_address: str,
    results: list[PortResult],
    elapsed: float,
    timing: str,
    threads: int,
    banner_grabbing: bool = False,
    protocol: str = "tcp",
    diff: dict | None = None,
) -> dict:
    """Build the JSON report dict for a finished scan.

    Keeps everything the text report shows, plus the target as given
    and as resolved, a UTC timestamp, and the timing settings the scan
    ran with — so a report file stands on its own later. When banner
    grabbing ran, each result also carries its guessed service and
    the banner text (null when unknown).
    """
    rate = len(results) / elapsed if elapsed > 0 else float(len(results))
    report = {
        "tool": "port-scanner",
        "version": VERSION,
        "target": target,
        "resolved_address": resolved_address,
        "address_family": (
            "ipv6" if ":" in resolved_address else "ipv4"
        ),
        "scanned_at": datetime.now(timezone.utc).isoformat(),
        "protocol": protocol,
        "ports_scanned": len(results),
        "open_ports": [r.port for r in results if r.state == "open"],
        "closed_ports": [r.port for r in results if r.state == "closed"],
        "open_filtered_ports": [
            r.port for r in results if r.state == "open|filtered"
        ],
        "results": [
            {
                "port": r.port,
                "protocol": r.protocol,
                "state": r.state,
                "service": r.service,
                "banner": r.banner,
            }
            for r in results
        ],
        "elapsed_seconds": round(elapsed, 2),
        "ports_per_second": round(rate, 1),
        "timing": timing,
        "threads": threads,
        "banner_grabbing": banner_grabbing,
    }
    if diff is not None:
        report["diff"] = diff
    return report


def write_json_report(report: dict, path: str) -> None:
    """Write a scan report dict to path as indented JSON.

    Raises OSError if the file cannot be written.
    """
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2)
        fh.write("\n")


VALID_STATES = frozenset({"open", "closed", "open|filtered"})


def report_port_states(report: dict) -> dict[int, str]:
    """The port to state map a report recorded.

    Newer reports carry per port results; older ones may only carry
    the open, closed and open_filtered lists, so those are read as a
    fallback. Raises ValueError when the report carries no usable
    port data, since diffing against nothing would call every open
    port new.
    """
    states: dict[int, str] = {}
    results = report.get("results")
    if isinstance(results, list) and results:
        for entry in results:
            if not isinstance(entry, dict):
                raise ValueError("previous report has a malformed result")
            port = entry.get("port")
            state = entry.get("state")
            if (
                isinstance(port, bool)
                or not isinstance(port, int)
                or not 1 <= port <= 65535
                or state not in VALID_STATES
            ):
                raise ValueError("previous report has a malformed result")
            states[port] = state
        return states
    for key, state in (
        ("open_ports", "open"),
        ("closed_ports", "closed"),
        ("open_filtered_ports", "open|filtered"),
    ):
        ports = report.get(key)
        if ports is None:
            continue
        if not isinstance(ports, list) or any(
            isinstance(p, bool) or not isinstance(p, int)
            or not 1 <= p <= 65535
            for p in ports
        ):
            raise ValueError(f"previous report has a malformed {key} list")
        for port in ports:
            states[port] = state
    if not states:
        raise ValueError(
            "previous report carries no port results to diff against"
        )
    return states


def load_previous_report(path: str) -> dict:
    """Load and sanity check a previous JSON report for --diff.

    Raises ValueError with a plain message on an unreadable file, bad
    JSON, a report from another tool, or a report with no port data.
    """
    try:
        with open(path, encoding="utf-8") as fh:
            report = json.load(fh)
    except OSError as exc:
        raise ValueError(f"cannot read previous report {path!r}: {exc}") from None
    except json.JSONDecodeError as exc:
        raise ValueError(f"previous report {path!r} is not valid JSON: {exc}") from None
    if not isinstance(report, dict):
        raise ValueError(f"previous report {path!r} is not a report object")
    tool = report.get("tool")
    if tool is not None and tool != "port-scanner":
        raise ValueError(
            f"previous report {path!r} came from {tool!r}, not port-scanner"
        )
    report_port_states(report)
    return report


def validate_diff_compatible(
    previous: dict, protocol: str, resolved_address: str
) -> None:
    """Refuse a diff that would compare unlike with unlike.

    The previous report must be the same protocol against the same
    resolved address. Diffing two different machines, or TCP against
    UDP, produces confident nonsense. The comparison uses the
    resolved address both reports record, so a hostname and its
    pinned address still match. Raises ValueError on a mismatch.
    """
    previous_protocol = previous.get("protocol", "tcp")
    if previous_protocol not in ("tcp", "udp"):
        raise ValueError(
            f"previous report has an unknown protocol: {previous_protocol!r}"
        )
    if previous_protocol != protocol:
        raise ValueError(
            f"previous report is a {previous_protocol.upper()} scan and this"
            f" is a {protocol.upper()} scan; diff like with like"
        )
    previous_address = previous.get("resolved_address")
    if not previous_address:
        raise ValueError(
            "previous report does not record a resolved address, so there"
            " is no proof it scanned this target"
        )
    if str(previous_address) != resolved_address:
        raise ValueError(
            f"previous report scanned {previous_address}, not"
            f" {resolved_address}; refusing to diff two different targets"
        )


def diff_against_previous(
    previous: dict, results: list[PortResult]
) -> dict:
    """Compare this scan against a previous report, honestly.

    A port only counts as new or vanished when it was scanned both
    times. An open port the previous sweep never checked is newly
    scanned, not new, and an open port this sweep did not check is
    no longer scanned, not vanished: calling either a change would
    invent one the data does not show. State changes list every move
    on ports scanned both times, so a UDP port sliding from closed
    to open|filtered still shows up.
    """
    before = report_port_states(previous)
    now = {r.port: r.state for r in results}
    both = sorted(set(before) & set(now))
    return {
        "previous_target": previous.get("target"),
        "previous_resolved_address": previous.get("resolved_address"),
        "previous_scanned_at": previous.get("scanned_at"),
        "new_open_ports": [
            p for p in both if now[p] == "open" and before[p] != "open"
        ],
        "vanished_open_ports": [
            p for p in both if before[p] == "open" and now[p] != "open"
        ],
        "still_open_ports": [
            p for p in both if before[p] == "open" and now[p] == "open"
        ],
        "newly_scanned_open_ports": sorted(
            p for p in set(now) - set(before) if now[p] == "open"
        ),
        "no_longer_scanned_open_ports": sorted(
            p for p in set(before) - set(now) if before[p] == "open"
        ),
        "state_changes": [
            {"port": p, "from": before[p], "to": now[p]}
            for p in both
            if before[p] != now[p]
        ],
    }


def format_diff(diff: dict) -> str:
    """Human readable scan diff, printed under the scan results."""
    when = diff.get("previous_scanned_at") or "an earlier scan"
    lines = [f"Diff against previous scan ({when}):"]
    rows = (
        ("New open ports", diff["new_open_ports"]),
        ("Vanished open ports", diff["vanished_open_ports"]),
        ("Still open", diff["still_open_ports"]),
        (
            "Open but not scanned last time (not proven new)",
            diff["newly_scanned_open_ports"],
        ),
        (
            "Open last time but not scanned this time",
            diff["no_longer_scanned_open_ports"],
        ),
    )
    shown = False
    for label, ports in rows:
        if ports:
            lines.append(
                f"  {label}: " + ", ".join(str(p) for p in ports)
            )
            shown = True
    if diff["state_changes"]:
        changes = "; ".join(
            f"{c['port']} {c['from']} -> {c['to']}"
            for c in diff["state_changes"]
        )
        lines.append(f"  State changes: {changes}")
        shown = True
    if not shown:
        lines.append("  No port changed state since the previous scan.")
    return "\n".join(lines)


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
    banner: bool = False,
    banner_timeout: float = DEFAULT_BANNER_TIMEOUT,
    protocol: str = "tcp",
    udp_retries: int = DEFAULT_UDP_RETRIES,
    ipv6: bool = False,
    previous_report: dict | None = None,
) -> int:
    """Demo: start a throwaway server on localhost, scan it and its
    neighbours, and show the open port being found. No external target.
    The TCP demo server sends a fake SSH banner, so --banner shows the
    service guess working end to end; the UDP demo server echoes the
    probe back, so --udp shows a confirmed-open port next to closed
    neighbours.
    """
    host = "::1" if ipv6 else "127.0.0.1"
    if previous_report is not None:
        try:
            validate_diff_compatible(previous_report, protocol, host)
        except ValueError as exc:
            print(f"error: {exc}", file=sys.stderr)
            return 2
    if protocol == "udp":
        return _run_udp_demo(
            timeout=timeout,
            threads=threads,
            timing=timing,
            json_path=json_path,
            udp_retries=udp_retries,
            host=host,
            previous_report=previous_report,
        )
    family = socket.AF_INET6 if ipv6 else socket.AF_INET
    server = socket.socket(family, socket.SOCK_STREAM)
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        server.bind((host, 0))
    except OSError as exc:
        server.close()
        print(f"error: cannot start the demo server on {host}: {exc}",
              file=sys.stderr)
        return 2
    server.listen(1)
    demo_port = server.getsockname()[1]

    def _accept_forever() -> None:
        while True:
            try:
                conn, _ = server.accept()
                try:
                    conn.sendall(b"SSH-2.0-DemoLab_1.0\r\n")
                except OSError:
                    pass
                conn.close()
            except OSError:
                return

    thread = threading.Thread(target=_accept_forever, daemon=True)
    thread.start()
    try:
        ports = [demo_port - 1, demo_port, demo_port + 1]
        ports = [p for p in ports if 1 <= p <= 65535]
        print(f"Demo server listening on {host}:{demo_port}")
        results, elapsed = scan(
            host,
            ports,
            timeout=timeout,
            threads=threads,
            banner=banner,
            banner_timeout=banner_timeout,
        )
        print(format_results(f"{host} (demo server)", results, elapsed))
        diff = None
        if previous_report is not None:
            diff = diff_against_previous(previous_report, results)
            print(format_diff(diff))
        if json_path:
            report = build_report(
                f"{host} (demo server)",
                host,
                results,
                elapsed,
                timing,
                threads,
                banner_grabbing=banner,
                diff=diff,
            )
            return _write_report_or_error(report, json_path)
        return 0
    finally:
        server.close()


def _run_udp_demo(
    timeout: float,
    threads: int,
    timing: str,
    json_path: str | None,
    udp_retries: int,
    host: str = "127.0.0.1",
    previous_report: dict | None = None,
) -> int:
    """UDP demo: an echo server on localhost answers the probe, so its
    port reads open while the neighbours read closed."""
    family = socket.AF_INET6 if ":" in host else socket.AF_INET
    server = socket.socket(family, socket.SOCK_DGRAM)
    try:
        server.bind((host, 0))
    except OSError as exc:
        server.close()
        print(f"error: cannot start the demo server on {host}: {exc}",
              file=sys.stderr)
        return 2
    demo_port = server.getsockname()[1]

    def _echo_forever() -> None:
        while True:
            try:
                data, addr = server.recvfrom(1024)
                # Connect before replying so the answer goes back to
                # this client from the demo port itself.
                server.connect(addr)
                server.send(b"echo:" + data)
            except OSError:
                return

    thread = threading.Thread(target=_echo_forever, daemon=True)
    thread.start()
    try:
        ports = [demo_port - 1, demo_port, demo_port + 1]
        ports = [p for p in ports if 1 <= p <= 65535]
        print(f"Demo UDP echo server listening on {host}:{demo_port}")
        results, elapsed = scan(
            host,
            ports,
            timeout=timeout,
            threads=threads,
            protocol="udp",
            udp_retries=udp_retries,
        )
        print(format_results(f"{host} (demo UDP server)", results, elapsed))
        diff = None
        if previous_report is not None:
            diff = diff_against_previous(previous_report, results)
            print(format_diff(diff))
        if json_path:
            report = build_report(
                f"{host} (demo UDP server)",
                host,
                results,
                elapsed,
                timing,
                threads,
                protocol="udp",
                diff=diff,
            )
            return _write_report_or_error(report, json_path)
        return 0
    finally:
        server.close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Threaded TCP/UDP port scanner — lab targets only"
        " unless --i-have-permission (see README for the rules)."
    )
    parser.add_argument(
        "target",
        nargs="?",
        help="Host to scan (IP or hostname). Lab targets only by default.",
    )
    parser.add_argument(
        "--ports",
        default=None,
        help="Ports to scan: '80', '1-1024', '22,80,443', 'top100'"
        " (TCP) or 'topudp' (UDP)"
        f" (default: {DEFAULT_PORT_SPEC} for TCP,"
        f" {DEFAULT_UDP_PORT_SPEC} for UDP).",
    )
    parser.add_argument(
        "--udp",
        action="store_true",
        help="Scan UDP instead of TCP. A reply means open, a refusal"
        " means closed, and silence means open|filtered (open and"
        " quiet, or a firewall ate the probe).",
    )
    parser.add_argument(
        "--udp-retries",
        type=int,
        default=DEFAULT_UDP_RETRIES,
        help="Extra UDP probes per port when no reply comes back,"
        f" 0-{MAX_UDP_RETRIES} (default: {DEFAULT_UDP_RETRIES}).",
    )
    parser.add_argument(
        "--json",
        metavar="PATH",
        default=None,
        help="Write a JSON report of the scan to PATH (e.g. scan.json).",
    )
    parser.add_argument(
        "--diff",
        metavar="PATH",
        default=None,
        help="Compare this scan against a previous JSON report from"
        " --json: new open ports, vanished open ports, still open,"
        " and every state change. The previous report must be the"
        " same protocol against the same resolved address.",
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
        "--banner",
        action="store_true",
        help="Grab the banner from each open port and guess the service"
        " running there (SSH, HTTP, FTP, ...). Off by default —"
        " banner grabs cost a short wait per open port.",
    )
    parser.add_argument(
        "--banner-timeout",
        type=float,
        default=DEFAULT_BANNER_TIMEOUT,
        help="Seconds to wait for a banner on each open port"
        f" (default: {DEFAULT_BANNER_TIMEOUT}).",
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
    parser.add_argument(
        "--ipv6",
        action="store_true",
        help="Run the --demo server on ::1 instead of 127.0.0.1."
        " Real targets need no flag: IPv6 lab addresses (::1,"
        " fd00::/8, fe80::/10) scan as given.",
    )
    args = parser.parse_args(argv)

    try:
        timeout, threads = resolve_timing(args.timing, args.timeout, args.threads)
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    if args.banner_timeout <= 0:
        print("error: --banner-timeout must be greater than 0", file=sys.stderr)
        return 2
    if not 0 <= args.udp_retries <= MAX_UDP_RETRIES:
        print(
            f"error: --udp-retries must be 0-{MAX_UDP_RETRIES}",
            file=sys.stderr,
        )
        return 2
    if args.udp and args.banner:
        print(
            "error: --banner is TCP-only (it opens a TCP connection)"
            " and cannot run with --udp",
            file=sys.stderr,
        )
        return 2
    protocol = "udp" if args.udp else "tcp"

    previous_report = None
    if args.diff:
        try:
            previous_report = load_previous_report(args.diff)
        except ValueError as exc:
            print(f"error: {exc}", file=sys.stderr)
            return 2

    if args.demo:
        return run_demo(
            timeout=timeout,
            threads=threads,
            timing=args.timing,
            json_path=args.json,
            banner=args.banner,
            banner_timeout=args.banner_timeout,
            protocol=protocol,
            udp_retries=args.udp_retries,
            ipv6=args.ipv6,
            previous_report=previous_report,
        )
    if not args.target:
        parser.error("a target is required (or use --demo)")

    port_spec = args.ports or (
        DEFAULT_UDP_PORT_SPEC if args.udp else DEFAULT_PORT_SPEC
    )
    try:
        ports = parse_ports(port_spec)
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    allowed, message, pinned = authorize_and_resolve(
        args.target, args.i_have_permission
    )
    print(message)
    if not allowed or pinned is None:
        return 2
    if previous_report is not None:
        try:
            validate_diff_compatible(previous_report, protocol, pinned)
        except ValueError as exc:
            print(f"error: {exc}", file=sys.stderr)
            return 2

    # Scan the pinned, checked address only. Handing the hostname to
    # the socket layer would re-resolve it and could reach an address
    # the authorisation check never approved.
    results, elapsed = scan(
        pinned,
        ports,
        timeout=timeout,
        threads=threads,
        banner=args.banner,
        banner_timeout=args.banner_timeout,
        protocol=protocol,
        udp_retries=args.udp_retries,
    )
    print(format_results(args.target, results, elapsed))
    diff = None
    if previous_report is not None:
        diff = diff_against_previous(previous_report, results)
        print(format_diff(diff))
    if args.json:
        report = build_report(
            args.target,
            pinned,
            results,
            elapsed,
            args.timing,
            threads,
            banner_grabbing=args.banner,
            protocol=protocol,
            diff=diff,
        )
        return _write_report_or_error(report, args.json)
    return 0


if __name__ == "__main__":
    sys.exit(main())
