"""Tests for the Port Scanner v4 (lab targets only).

Run from the project folder:
    python -m unittest discover -s tests -v

All network activity is against localhost only: tests spin up their own
throwaway TCP servers on 127.0.0.1 and scan those.
"""

import json
import os
import socket
import sys
import tempfile
import threading
import unittest
import unittest.mock
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import port_scanner


def _free_port() -> int:
    """A port that is (almost certainly) closed: bind one, then close it."""
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
    sock.close()
    return port


class _TestServer:
    """A throwaway TCP server on 127.0.0.1 that accepts and drops."""

    def __init__(self) -> None:
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self.sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        self.sock.bind(("127.0.0.1", 0))
        self.sock.listen(5)
        self.port = self.sock.getsockname()[1]
        self.thread = threading.Thread(target=self._serve, daemon=True)
        self.thread.start()

    def _serve(self) -> None:
        while True:
            try:
                conn, _ = self.sock.accept()
                conn.close()
            except OSError:
                return

    def close(self) -> None:
        self.sock.close()


class TestParsePorts(unittest.TestCase):
    def test_single_port(self):
        self.assertEqual(port_scanner.parse_ports("80"), [80])

    def test_range(self):
        self.assertEqual(port_scanner.parse_ports("20-22"), [20, 21, 22])

    def test_list(self):
        self.assertEqual(port_scanner.parse_ports("443,22,80"), [22, 80, 443])

    def test_mixed_list_and_range(self):
        self.assertEqual(
            port_scanner.parse_ports("22,80-82,443"), [22, 80, 81, 82, 443]
        )

    def test_duplicates_removed(self):
        self.assertEqual(port_scanner.parse_ports("80,80,80-81"), [80, 81])

    def test_rejects_zero_and_too_big(self):
        for bad in ("0", "65536", "0-10", "10-65536"):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                port_scanner.parse_ports(bad)

    def test_rejects_reversed_range_and_garbage(self):
        for bad in ("10-5", "abc", "80-", "-80", "", "80,,443", "80-abc"):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                port_scanner.parse_ports(bad)


class TestAuthorization(unittest.TestCase):
    def test_localhost_allowed(self):
        allowed, _ = port_scanner.authorize_target("localhost", False)
        self.assertTrue(allowed)

    def test_loopback_ip_allowed(self):
        allowed, _ = port_scanner.authorize_target("127.0.0.1", False)
        self.assertTrue(allowed)

    def test_private_ranges_allowed(self):
        for target in ("10.0.0.5", "172.16.0.1", "172.31.255.254", "192.168.1.10"):
            with self.subTest(target=target):
                allowed, _ = port_scanner.authorize_target(target, False)
                self.assertTrue(allowed)

    def test_public_ip_refused_without_flag(self):
        # 8.8.8.8 is a public address — refused unless the flag is given.
        allowed, message = port_scanner.authorize_target("8.8.8.8", False)
        self.assertFalse(allowed)
        self.assertIn("--i-have-permission", message)

    def test_public_ip_allowed_with_flag_but_warned(self):
        allowed, message = port_scanner.authorize_target("8.8.8.8", True)
        self.assertTrue(allowed)
        self.assertIn("WARNING", message)

    def test_unresolvable_target_refused(self):
        # Force DNS failure directly: this environment has a wildcard
        # resolver, so a fake hostname may "resolve" — mock the failure.
        with unittest.mock.patch(
            "socket.getaddrinfo", side_effect=socket.gaierror("no such host")
        ):
            allowed, message = port_scanner.authorize_target(
                "this-host-does-not-exist.invalid", False
            )
        self.assertFalse(allowed)
        self.assertIn("cannot resolve", message)


class TestScanning(unittest.TestCase):
    def test_open_port_detected(self):
        server = _TestServer()
        try:
            self.assertTrue(port_scanner.scan_port("127.0.0.1", server.port))
        finally:
            server.close()

    def test_closed_port_detected(self):
        self.assertFalse(port_scanner.scan_port("127.0.0.1", _free_port()))

    def test_scan_reports_open_and_closed(self):
        server = _TestServer()
        closed = _free_port()
        try:
            results, elapsed = port_scanner.scan(
                "127.0.0.1", [server.port, closed]
            )
            by_port = {r.port: r.is_open for r in results}
            self.assertTrue(by_port[server.port])
            self.assertFalse(by_port[closed])
            self.assertGreaterEqual(elapsed, 0)
        finally:
            server.close()

    def test_format_results_lists_open_ports(self):
        results = [
            port_scanner.PortResult(22, True),
            port_scanner.PortResult(80, False),
        ]
        text = port_scanner.format_results("127.0.0.1", results, 0.01)
        self.assertIn("OPEN", text)
        self.assertIn("closed", text)
        self.assertIn("1 open, 1 closed", text)
        self.assertIn("Open ports: 22", text)


class TestTop100Ports(unittest.TestCase):
    def test_top100_has_exactly_100_unique_valid_ports(self):
        self.assertEqual(len(port_scanner.TOP_100_PORTS), 100)
        self.assertEqual(len(set(port_scanner.TOP_100_PORTS)), 100)
        for port in port_scanner.TOP_100_PORTS:
            with self.subTest(port=port):
                self.assertIsInstance(port, int)
                self.assertTrue(1 <= port <= 65535)

    def test_top100_includes_the_usual_suspects(self):
        for port in (21, 22, 23, 25, 53, 80, 110, 135, 139, 143, 443,
                     445, 993, 995, 1723, 3306, 3389, 5900, 8080):
            with self.subTest(port=port):
                self.assertIn(port, port_scanner.TOP_100_PORTS)

    def test_top100_starts_with_the_most_common_ports(self):
        # nmap frequency order: http, telnet, https, ftp, ssh first.
        self.assertEqual(port_scanner.TOP_100_PORTS[:5], (80, 23, 443, 21, 22))

    def test_parse_ports_top100(self):
        self.assertEqual(
            port_scanner.parse_ports("top100"),
            sorted(port_scanner.TOP_100_PORTS),
        )

    def test_parse_ports_top100_spelling_variants(self):
        for spec in ("TOP100", "Top100", "top-100"):
            with self.subTest(spec=spec):
                self.assertEqual(
                    port_scanner.parse_ports(spec),
                    sorted(port_scanner.TOP_100_PORTS),
                )

    def test_parse_ports_top100_mixes_with_other_ports(self):
        # 8082 is not in the top 100, so the union has 101 ports.
        ports = port_scanner.parse_ports("top100,8082")
        self.assertEqual(len(ports), 101)
        self.assertIn(8082, ports)
        self.assertIn(80, ports)

    def test_default_port_spec_is_top100(self):
        self.assertEqual(port_scanner.DEFAULT_PORT_SPEC, "top100")


class TestJsonReport(unittest.TestCase):
    def _sample_results(self):
        return [
            port_scanner.PortResult(22, True),
            port_scanner.PortResult(80, False),
            port_scanner.PortResult(443, True),
        ]

    def test_build_report_shape(self):
        report = port_scanner.build_report(
            "127.0.0.1", "127.0.0.1", self._sample_results(), 0.5,
            "normal", 50,
        )
        self.assertEqual(report["tool"], "port-scanner")
        self.assertEqual(report["version"], port_scanner.VERSION)
        self.assertEqual(report["target"], "127.0.0.1")
        self.assertEqual(report["resolved_address"], "127.0.0.1")
        self.assertEqual(report["ports_scanned"], 3)
        self.assertEqual(report["open_ports"], [22, 443])
        self.assertEqual(report["closed_ports"], [80])
        self.assertEqual(
            report["results"],
            [
                {"port": 22, "state": "open"},
                {"port": 80, "state": "closed"},
                {"port": 443, "state": "open"},
            ],
        )
        self.assertEqual(report["elapsed_seconds"], 0.5)
        self.assertEqual(report["ports_per_second"], 6.0)
        self.assertEqual(report["timing"], "normal")
        self.assertEqual(report["threads"], 50)
        # The timestamp is a parseable ISO-8601 time with a zone.
        scanned_at = datetime.fromisoformat(report["scanned_at"])
        self.assertIsNotNone(scanned_at.tzinfo)

    def test_build_report_empty_scan(self):
        report = port_scanner.build_report(
            "localhost", "127.0.0.1", [], 0.0, "fast", 200
        )
        self.assertEqual(report["ports_scanned"], 0)
        self.assertEqual(report["open_ports"], [])
        self.assertEqual(report["closed_ports"], [])
        self.assertEqual(report["ports_per_second"], 0.0)

    def test_write_and_read_round_trip(self):
        report = port_scanner.build_report(
            "127.0.0.1", "127.0.0.1", self._sample_results(), 0.25,
            "fast", 200,
        )
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "scan.json")
            port_scanner.write_json_report(report, path)
            with open(path, encoding="utf-8") as fh:
                loaded = json.load(fh)
        self.assertEqual(loaded, report)

    def test_write_to_missing_directory_raises(self):
        report = port_scanner.build_report(
            "127.0.0.1", "127.0.0.1", self._sample_results(), 0.1,
            "normal", 50,
        )
        with self.assertRaises(OSError):
            port_scanner.write_json_report(
                report, "/nonexistent-dir-xyz/scan.json"
            )


class TestResolveTiming(unittest.TestCase):
    def test_presets(self):
        self.assertEqual(port_scanner.resolve_timing("fast"), (0.2, 200))
        self.assertEqual(port_scanner.resolve_timing("normal"), (0.5, 50))
        self.assertEqual(port_scanner.resolve_timing("slow"), (1.0, 20))
        self.assertEqual(port_scanner.resolve_timing("paranoid"), (2.0, 5))

    def test_explicit_timeout_overrides_preset(self):
        self.assertEqual(
            port_scanner.resolve_timing("fast", timeout=1.5), (1.5, 200)
        )

    def test_explicit_threads_overrides_preset(self):
        self.assertEqual(
            port_scanner.resolve_timing("paranoid", threads=10), (2.0, 10)
        )

    def test_both_overrides_win(self):
        self.assertEqual(
            port_scanner.resolve_timing("slow", timeout=0.1, threads=3),
            (0.1, 3),
        )

    def test_rejects_unknown_preset(self):
        with self.assertRaises(ValueError):
            port_scanner.resolve_timing("turbo")

    def test_rejects_non_positive_timeout(self):
        for bad in (0, -1.0):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                port_scanner.resolve_timing("normal", timeout=bad)

    def test_rejects_thread_count_out_of_range(self):
        for bad in (0, -5, 501, 1000):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                port_scanner.resolve_timing("normal", threads=bad)


class TestThreadedScanning(unittest.TestCase):
    def test_threaded_and_sequential_agree(self):
        server = _TestServer()
        closed = _free_port()
        ports = [server.port, closed]
        try:
            seq, _ = port_scanner.scan("127.0.0.1", ports, threads=1)
            threaded, _ = port_scanner.scan("127.0.0.1", ports, threads=20)
            self.assertEqual(
                [(r.port, r.is_open) for r in seq],
                [(r.port, r.is_open) for r in threaded],
            )
            self.assertTrue(seq[0].is_open)
            self.assertFalse(seq[1].is_open)
        finally:
            server.close()

    def test_results_stay_in_port_order(self):
        # Results follow the order of the ports list given, however fast
        # each connection is — even when the input list is not sorted.
        server = _TestServer()
        try:
            ports = [server.port + 3, server.port, server.port + 1]
            ports = [p for p in ports if 1 <= p <= 65535]
            results, _ = port_scanner.scan(
                "127.0.0.1", ports, threads=10
            )
            self.assertEqual([r.port for r in results], ports)
        finally:
            server.close()

    def test_threaded_scan_of_many_closed_ports(self):
        # 40 closed ports: threaded must finish and report them all closed.
        ports = [_free_port() for _ in range(40)]
        results, elapsed = port_scanner.scan(
            "127.0.0.1", sorted(set(ports)), threads=20
        )
        self.assertTrue(all(not r.is_open for r in results))
        self.assertGreaterEqual(elapsed, 0)

    def test_threads_capped_at_port_count(self):
        # More threads than ports is fine — no crash, same result.
        server = _TestServer()
        try:
            results, _ = port_scanner.scan(
                "127.0.0.1", [server.port], threads=500
            )
            self.assertTrue(results[0].is_open)
        finally:
            server.close()

    def test_scan_rejects_zero_threads(self):
        with self.assertRaises(ValueError):
            port_scanner.scan("127.0.0.1", [80], threads=0)

    def test_format_results_shows_scan_rate(self):
        results = [
            port_scanner.PortResult(22, True),
            port_scanner.PortResult(80, False),
        ]
        text = port_scanner.format_results("127.0.0.1", results, 0.02)
        self.assertIn("ports/s", text)
        self.assertIn("100 ports/s", text)


class TestCli(unittest.TestCase):
    def test_demo_exits_zero_and_finds_open_port(self):
        self.assertEqual(port_scanner.main(["--demo"]), 0)

    def test_demo_with_fast_timing_exits_zero(self):
        self.assertEqual(port_scanner.main(["--demo", "--timing", "fast"]), 0)

    def test_public_target_without_flag_exits_2(self):
        self.assertEqual(port_scanner.main(["8.8.8.8", "--ports", "80"]), 2)

    def test_bad_port_spec_exits_2(self):
        self.assertEqual(
            port_scanner.main(["127.0.0.1", "--ports", "not-a-port"]), 2
        )

    def test_bad_thread_count_exits_2(self):
        for bad in ("0", "501"):
            with self.subTest(bad=bad):
                self.assertEqual(
                    port_scanner.main(
                        ["127.0.0.1", "--ports", "80", "--threads", bad]
                    ),
                    2,
                )

    def test_bad_timeout_exits_2(self):
        self.assertEqual(
            port_scanner.main(["127.0.0.1", "--ports", "80", "--timeout", "0"]),
            2,
        )

    def test_bad_timing_preset_exits_2(self):
        with self.assertRaises(SystemExit):
            port_scanner.main(["127.0.0.1", "--timing", "turbo"])

    def test_default_scan_uses_top100_and_writes_json(self):
        # No --ports: the default top-100 scan runs and writes the report.
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "scan.json")
            self.assertEqual(
                port_scanner.main(["127.0.0.1", "--json", path]), 0
            )
            with open(path, encoding="utf-8") as fh:
                report = json.load(fh)
        self.assertEqual(report["ports_scanned"], 100)
        self.assertEqual(report["target"], "127.0.0.1")
        self.assertEqual(len(report["results"]), 100)
        self.assertEqual(
            sorted(r["port"] for r in report["results"]),
            sorted(port_scanner.TOP_100_PORTS),
        )

    def test_json_flag_with_demo(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "demo.json")
            self.assertEqual(
                port_scanner.main(["--demo", "--json", path]), 0
            )
            with open(path, encoding="utf-8") as fh:
                report = json.load(fh)
        self.assertEqual(report["ports_scanned"], 3)
        self.assertEqual(len(report["open_ports"]), 1)

    def test_unwritable_json_path_exits_2(self):
        self.assertEqual(
            port_scanner.main(
                ["127.0.0.1", "--ports", "80",
                 "--json", "/nonexistent-dir-xyz/scan.json"]
            ),
            2,
        )


if __name__ == "__main__":
    unittest.main()
