"""Tests for the Port Scanner v8 (lab targets only).

Run from the project folder:
    python -m unittest discover -s tests -v

All network activity is against localhost only: tests spin up their own
throwaway TCP and UDP servers on 127.0.0.1 and ::1 and scan those.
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


class _BannerServer:
    """A throwaway TCP server on 127.0.0.1 that sends a banner to each
    client, then closes. Pass banner=None for a server that accepts
    and stays silent (the banner grab times out). Pass
    wait_for_request=True for a server that only replies once the
    client speaks first (an HTTP-style server)."""

    def __init__(
        self,
        banner: bytes | None = b"SSH-2.0-TestServer_1.0\r\n",
        wait_for_request: bool = False,
    ) -> None:
        self.banner = banner
        self.wait_for_request = wait_for_request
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
            except OSError:
                return
            try:
                if self.wait_for_request:
                    conn.settimeout(2)
                    try:
                        conn.recv(1024)
                    except (OSError, socket.timeout):
                        conn.close()
                        continue
                if self.banner is not None:
                    conn.sendall(self.banner)
            except OSError:
                pass
            finally:
                conn.close()

    def close(self) -> None:
        self.sock.close()


def _free_udp_port() -> int:
    """A UDP port that is (almost certainly) closed: bind, then close."""
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
    sock.close()
    return port


class _UdpEchoServer:
    """A throwaway UDP server on 127.0.0.1 that echoes one probe back."""

    def __init__(self) -> None:
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self.sock.bind(("127.0.0.1", 0))
        self.port = self.sock.getsockname()[1]
        self.thread = threading.Thread(target=self._serve, daemon=True)
        self.thread.start()

    def _serve(self) -> None:
        while True:
            try:
                data, addr = self.sock.recvfrom(1024)
                self.sock.connect(addr)
                self.sock.send(b"echo:" + data)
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
            port_scanner.PortResult(
                22, True, banner="SSH-2.0-OpenSSH_8.9", service="SSH"
            ),
            port_scanner.PortResult(80, False),
            port_scanner.PortResult(443, True, service="HTTPS"),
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
                {
                    "port": 22,
                    "protocol": "tcp",
                    "state": "open",
                    "service": "SSH",
                    "banner": "SSH-2.0-OpenSSH_8.9",
                },
                {
                    "port": 80,
                    "protocol": "tcp",
                    "state": "closed",
                    "service": None,
                    "banner": None,
                },
                {
                    "port": 443,
                    "protocol": "tcp",
                    "state": "open",
                    "service": "HTTPS",
                    "banner": None,
                },
            ],
        )
        self.assertEqual(report["elapsed_seconds"], 0.5)
        self.assertEqual(report["ports_per_second"], 6.0)
        self.assertEqual(report["timing"], "normal")
        self.assertEqual(report["threads"], 50)
        self.assertFalse(report["banner_grabbing"])
        self.assertEqual(report["protocol"], "tcp")
        self.assertEqual(report["open_filtered_ports"], [])
        # The timestamp is a parseable ISO-8601 time with a zone.
        scanned_at = datetime.fromisoformat(report["scanned_at"])
        self.assertIsNotNone(scanned_at.tzinfo)

    def test_build_report_with_banner_grabbing_flag(self):
        report = port_scanner.build_report(
            "127.0.0.1", "127.0.0.1", self._sample_results(), 0.5,
            "normal", 50, banner_grabbing=True,
        )
        self.assertTrue(report["banner_grabbing"])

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

    def test_demo_with_banner_exits_zero(self):
        self.assertEqual(port_scanner.main(["--demo", "--banner"]), 0)

    def test_demo_with_banner_and_json_reports_service(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "demo.json")
            self.assertEqual(
                port_scanner.main(["--demo", "--banner", "--json", path]), 0
            )
            with open(path, encoding="utf-8") as fh:
                report = json.load(fh)
        self.assertTrue(report["banner_grabbing"])
        open_results = [r for r in report["results"] if r["state"] == "open"]
        self.assertEqual(len(open_results), 1)
        self.assertEqual(open_results[0]["service"], "SSH")
        self.assertEqual(open_results[0]["banner"], "SSH-2.0-DemoLab_1.0")

    def test_bad_banner_timeout_exits_2(self):
        for bad in ("0", "-1"):
            with self.subTest(bad=bad):
                self.assertEqual(
                    port_scanner.main(
                        ["127.0.0.1", "--ports", "80",
                         "--banner-timeout", bad]
                    ),
                    2,
                )


class TestGuessService(unittest.TestCase):
    def test_banner_keywords_identify_services(self):
        cases = (
            ("SSH-2.0-OpenSSH_8.9", "SSH"),
            ("HTTP/1.1 200 OK", "HTTP"),
            ("220 ProFTPD ready", "FTP"),
            ("220 mail.example ESMTP Postfix", "SMTP"),
            ("+OK POP3 ready", "POP3"),
            ("* OK IMAP ready", "IMAP"),
            ("5.7.40-log MySQL Community Server", "MySQL"),
            ("PostgreSQL 15.2 on x86_64", "PostgreSQL"),
            ("-ERR Redis server", "Redis"),
            ("RFB 003.008", "VNC"),
        )
        for banner, service in cases:
            with self.subTest(banner=banner):
                # Any port: the banner alone must decide it.
                self.assertEqual(
                    port_scanner.guess_service(9999, banner), service
                )

    def test_banner_wins_over_the_port_table(self):
        # An SSH banner on port 80 is SSH, not HTTP.
        self.assertEqual(
            port_scanner.guess_service(80, "SSH-2.0-OpenSSH_8.9"), "SSH"
        )

    def test_port_table_is_the_fallback(self):
        for port, service in ((22, "SSH"), (80, "HTTP"), (443, "HTTPS"),
                              (3306, "MySQL"), (5432, "PostgreSQL"),
                              (3389, "RDP"), (5900, "VNC")):
            with self.subTest(port=port):
                self.assertEqual(port_scanner.guess_service(port, None), service)

    def test_unknown_port_and_no_banner_is_unknown(self):
        self.assertIsNone(port_scanner.guess_service(9999, None))
        self.assertIsNone(port_scanner.guess_service(9999, "hello there"))

    def test_banner_matching_is_case_insensitive(self):
        self.assertEqual(port_scanner.guess_service(9999, "ssh-2.0-test"), "SSH")
        self.assertEqual(port_scanner.guess_service(9999, "http/1.0 200 ok"), "HTTP")


class TestGrabBanner(unittest.TestCase):
    def test_grabs_a_banner(self):
        server = _BannerServer(b"SSH-2.0-TestServer_1.0\r\n")
        try:
            self.assertEqual(
                port_scanner.grab_banner("127.0.0.1", server.port, 1.0),
                "SSH-2.0-TestServer_1.0",
            )
        finally:
            server.close()

    def test_silent_server_returns_none(self):
        server = _BannerServer(banner=None)
        try:
            self.assertIsNone(
                port_scanner.grab_banner("127.0.0.1", server.port, 0.2)
            )
        finally:
            server.close()

    def test_only_the_first_line_is_kept(self):
        server = _BannerServer(b"SSH-2.0-Test\r\nsecond line here\r\n")
        try:
            self.assertEqual(
                port_scanner.grab_banner("127.0.0.1", server.port, 1.0),
                "SSH-2.0-Test",
            )
        finally:
            server.close()

    def test_long_banner_is_truncated(self):
        server = _BannerServer(b"X" * 300 + b"\r\n")
        try:
            banner = port_scanner.grab_banner("127.0.0.1", server.port, 1.0)
            self.assertEqual(len(banner), port_scanner.MAX_BANNER_CHARS)
        finally:
            server.close()

    def test_tls_ports_are_never_probed(self):
        # grab_banner must not even connect on a TLS port.
        with unittest.mock.patch(
            "socket.create_connection"
        ) as mock_connect:
            self.assertIsNone(
                port_scanner.grab_banner("127.0.0.1", 443, 1.0)
            )
        mock_connect.assert_not_called()

    def test_http_probe_coaxes_a_response(self):
        server = _BannerServer(
            b"HTTP/1.0 200 OK\r\nServer: Test\r\n\r\n",
            wait_for_request=True,
        )
        try:
            # Pretend this server sits on an HTTP port so the probe fires.
            with unittest.mock.patch.object(
                port_scanner, "HTTP_PROBE_PORTS", frozenset({server.port})
            ):
                banner = port_scanner.grab_banner(
                    "127.0.0.1", server.port, 1.0
                )
            self.assertEqual(banner, "HTTP/1.0 200 OK")
        finally:
            server.close()

    def test_closed_port_returns_none(self):
        self.assertIsNone(
            port_scanner.grab_banner("127.0.0.1", _free_port(), 0.2)
        )


class TestScanWithBanner(unittest.TestCase):
    def test_scan_with_banner_identifies_the_service(self):
        server = _BannerServer(b"SSH-2.0-TestServer_1.0\r\n")
        closed = _free_port()
        try:
            results, _ = port_scanner.scan(
                "127.0.0.1", [server.port, closed], banner=True
            )
            by_port = {r.port: r for r in results}
            self.assertEqual(by_port[server.port].service, "SSH")
            self.assertEqual(
                by_port[server.port].banner, "SSH-2.0-TestServer_1.0"
            )
            self.assertIsNone(by_port[closed].service)
            self.assertIsNone(by_port[closed].banner)
        finally:
            server.close()

    def test_scan_without_banner_leaves_service_blank(self):
        server = _BannerServer(b"SSH-2.0-TestServer_1.0\r\n")
        try:
            results, _ = port_scanner.scan("127.0.0.1", [server.port])
            self.assertIsNone(results[0].service)
            self.assertIsNone(results[0].banner)
        finally:
            server.close()

    def test_format_results_shows_service_and_banner(self):
        results = [
            port_scanner.PortResult(
                22, True, banner="SSH-2.0-OpenSSH_8.9", service="SSH"
            ),
            port_scanner.PortResult(80, False),
        ]
        text = port_scanner.format_results("127.0.0.1", results, 0.01)
        self.assertIn("SSH", text)
        self.assertIn("SSH-2.0-OpenSSH_8.9", text)


class TestUdpScanning(unittest.TestCase):
    def test_topudp_parses_and_mixes(self):
        self.assertEqual(
            port_scanner.parse_ports("topudp"),
            sorted(port_scanner.TOP_UDP_PORTS),
        )
        self.assertEqual(
            port_scanner.parse_ports("top-udp,9999"),
            sorted(set(port_scanner.TOP_UDP_PORTS) | {9999}),
        )

    def test_top_udp_list_is_20_unique_valid_ports(self):
        self.assertEqual(len(port_scanner.TOP_UDP_PORTS), 20)
        self.assertEqual(len(set(port_scanner.TOP_UDP_PORTS)), 20)
        self.assertTrue(
            all(1 <= p <= 65535 for p in port_scanner.TOP_UDP_PORTS)
        )
        for expected in (53, 123, 161, 5353):
            self.assertIn(expected, port_scanner.TOP_UDP_PORTS)

    def test_probe_payloads(self):
        dns = port_scanner.udp_probe_payload(53)
        self.assertEqual(len(dns), 17)
        self.assertEqual(dns[2:4], b"\x01\x00")  # recursion desired
        ntp = port_scanner.udp_probe_payload(123)
        self.assertEqual(len(ntp), 48)
        self.assertEqual(ntp[0] & 0x07, 3)  # client mode
        self.assertEqual(port_scanner.udp_probe_payload(161), b"")

    def test_guess_udp_service_from_port_table(self):
        self.assertEqual(
            port_scanner.guess_service(161, None, protocol="udp"), "SNMP"
        )
        self.assertEqual(
            port_scanner.guess_service(5353, None, protocol="udp"), "mDNS"
        )
        self.assertIsNone(
            port_scanner.guess_service(161, None, protocol="tcp")
        )
        self.assertIsNone(
            port_scanner.guess_service(9999, None, protocol="udp")
        )

    def test_open_udp_port_answers(self):
        server = _UdpEchoServer()
        try:
            state = port_scanner.scan_udp_port(
                "127.0.0.1", server.port, timeout=0.5, retries=0
            )
        finally:
            server.close()
        self.assertEqual(state, "open")

    def test_closed_udp_port_refuses(self):
        state = port_scanner.scan_udp_port(
            "127.0.0.1", _free_udp_port(), timeout=0.5, retries=0
        )
        self.assertEqual(state, "closed")

    def test_silent_udp_port_is_open_filtered(self):
        # Bound but never replies: silence must not be claimed open.
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.bind(("127.0.0.1", 0))
        try:
            state = port_scanner.scan_udp_port(
                "127.0.0.1", sock.getsockname()[1], timeout=0.1, retries=1
            )
        finally:
            sock.close()
        self.assertEqual(state, "open|filtered")

    def test_scan_udp_integration(self):
        server = _UdpEchoServer()
        closed = _free_udp_port()
        try:
            results, _ = port_scanner.scan(
                "127.0.0.1",
                [server.port, closed],
                timeout=0.5,
                protocol="udp",
                udp_retries=0,
            )
        finally:
            server.close()
        by_port = {r.port: r for r in results}
        self.assertEqual(by_port[server.port].state, "open")
        self.assertTrue(by_port[server.port].is_open)
        self.assertEqual(by_port[server.port].protocol, "udp")
        self.assertEqual(by_port[closed].state, "closed")
        self.assertFalse(by_port[closed].is_open)

    def test_open_filtered_is_not_is_open(self):
        result = port_scanner.PortResult(
            161, False, protocol="udp", state="open|filtered"
        )
        self.assertFalse(result.is_open)
        self.assertEqual(result.state, "open|filtered")
        self.assertEqual(port_scanner.PortResult(22, True).state, "open")
        self.assertEqual(port_scanner.PortResult(22, False).state, "closed")

    def test_scan_rejects_banner_with_udp_and_bad_values(self):
        with self.assertRaises(ValueError):
            port_scanner.scan("127.0.0.1", [53], protocol="udp", banner=True)
        with self.assertRaises(ValueError):
            port_scanner.scan("127.0.0.1", [53], protocol="sctp")
        with self.assertRaises(ValueError):
            port_scanner.scan(
                "127.0.0.1", [53], protocol="udp", udp_retries=6
            )

    def test_format_results_udp_three_states(self):
        results = [
            port_scanner.PortResult(
                53, True, service="DNS", protocol="udp", state="open"
            ),
            port_scanner.PortResult(
                123, False, protocol="udp", state="closed"
            ),
            port_scanner.PortResult(
                161, False, service="SNMP", protocol="udp",
                state="open|filtered",
            ),
        ]
        text = port_scanner.format_results("127.0.0.1", results, 0.01)
        self.assertIn("53/udp", text)
        self.assertIn("open|filtered", text)
        self.assertIn("1 open, 1 closed, 1 open|filtered.", text)
        self.assertIn("Open|filtered ports", text)

    def test_build_report_udp_shape(self):
        results = [
            port_scanner.PortResult(
                53, True, service="DNS", protocol="udp", state="open"
            ),
            port_scanner.PortResult(
                161, False, service="SNMP", protocol="udp",
                state="open|filtered",
            ),
        ]
        report = port_scanner.build_report(
            "127.0.0.1", "127.0.0.1", results, 0.01, "normal", 50,
            protocol="udp",
        )
        self.assertEqual(report["protocol"], "udp")
        self.assertEqual(report["open_ports"], [53])
        self.assertEqual(report["open_filtered_ports"], [161])
        self.assertEqual(report["closed_ports"], [])
        self.assertEqual(report["results"][1]["state"], "open|filtered")
        self.assertEqual(report["results"][1]["protocol"], "udp")

    def test_cli_demo_udp_exits_zero(self):
        self.assertEqual(port_scanner.main(["--demo", "--udp"]), 0)

    def test_cli_demo_udp_json_reports_protocol(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "demo.json")
            self.assertEqual(
                port_scanner.main(["--demo", "--udp", "--json", path]), 0
            )
            with open(path, encoding="utf-8") as fh:
                report = json.load(fh)
        self.assertEqual(report["protocol"], "udp")
        self.assertEqual(len(report["open_ports"]), 1)
        self.assertEqual(report["ports_scanned"], 3)

    def test_cli_udp_with_banner_exits_2(self):
        self.assertEqual(
            port_scanner.main(["127.0.0.1", "--udp", "--banner"]), 2
        )
        self.assertEqual(
            port_scanner.main(["--demo", "--udp", "--banner"]), 2
        )

    def test_cli_bad_udp_retries_exits_2(self):
        for bad in ("-1", "6"):
            with self.subTest(bad=bad):
                self.assertEqual(
                    port_scanner.main(
                        ["127.0.0.1", "--udp", "--udp-retries", bad]
                    ),
                    2,
                )

    def test_cli_default_udp_scan_uses_topudp(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "scan.json")
            self.assertEqual(
                port_scanner.main(
                    ["127.0.0.1", "--udp", "--timeout", "0.1",
                     "--udp-retries", "0", "--json", path]
                ),
                0,
            )
            with open(path, encoding="utf-8") as fh:
                report = json.load(fh)
        self.assertEqual(report["protocol"], "udp")
        self.assertEqual(report["ports_scanned"], 20)
        self.assertEqual(
            sorted(r["port"] for r in report["results"]),
            sorted(port_scanner.TOP_UDP_PORTS),
        )

    def test_cli_public_udp_target_without_flag_exits_2(self):
        self.assertEqual(
            port_scanner.main(["8.8.8.8", "--udp", "--ports", "53"]), 2
        )



class TestIpv6LabTargets(unittest.TestCase):
    def test_ipv6_lab_addresses_are_allowed(self):
        for target in ("::1", "fd00::10", "fc00::1", "fe80::1", "fe80::1%lo"):
            allowed, _msg, pinned = port_scanner.authorize_and_resolve(
                target, False
            )
            self.assertTrue(allowed, target)
            self.assertEqual(pinned, target)

    def test_public_ipv6_is_refused_without_flag(self):
        allowed, message, pinned = port_scanner.authorize_and_resolve(
            "2606:4700:4700::1111", False
        )
        self.assertFalse(allowed)
        self.assertIsNone(pinned)
        self.assertIn("not a lab target", message)

    def test_public_ipv6_with_flag_warns_and_pins(self):
        allowed, message, pinned = port_scanner.authorize_and_resolve(
            "2606:4700:4700::1111", True
        )
        self.assertTrue(allowed)
        self.assertIn("WARNING", message)
        self.assertEqual(pinned, "2606:4700:4700::1111")

    def test_resolve_returns_every_address_deduplicated(self):
        fake = [
            (socket.AF_INET6, socket.SOCK_STREAM, 6, "", ("::1", 0, 0, 0)),
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("127.0.0.1", 0)),
            (socket.AF_INET6, socket.SOCK_STREAM, 6, "", ("::1", 0, 0, 0)),
        ]
        with unittest.mock.patch("socket.getaddrinfo", return_value=fake):
            addresses = port_scanner.resolve_target_addresses("labbox")
        self.assertEqual([str(a) for a in addresses], ["::1", "127.0.0.1"])

    def test_mixed_lab_and_public_hostname_is_refused(self):
        # The v7 hole: first answer lab, second public. Checking only
        # the first would pass, then the socket layer could try both.
        fake = [
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("192.168.1.10", 0)),
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("8.8.8.8", 0)),
        ]
        with unittest.mock.patch("socket.getaddrinfo", return_value=fake):
            allowed, message, pinned = port_scanner.authorize_and_resolve(
                "sneaky.example", False
            )
        self.assertFalse(allowed)
        self.assertIsNone(pinned)
        self.assertIn("8.8.8.8", message)

    def test_all_lab_hostname_pins_first_address(self):
        fake = [
            (socket.AF_INET6, socket.SOCK_STREAM, 6, "", ("fd00::5", 0, 0, 0)),
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("192.168.1.5", 0)),
        ]
        with unittest.mock.patch("socket.getaddrinfo", return_value=fake):
            allowed, _msg, pinned = port_scanner.authorize_and_resolve(
                "labbox", False
            )
        self.assertTrue(allowed)
        self.assertEqual(pinned, "fd00::5")

    def test_scan_finds_open_ipv6_tcp_port(self):
        server = socket.socket(socket.AF_INET6, socket.SOCK_STREAM)
        server.bind(("::1", 0))
        server.listen(1)
        port = server.getsockname()[1]
        try:
            self.assertTrue(port_scanner.scan_port("::1", port, timeout=1))
        finally:
            server.close()

    def test_banner_grab_over_ipv6(self):
        server = socket.socket(socket.AF_INET6, socket.SOCK_STREAM)
        server.bind(("::1", 0))
        server.listen(1)
        port = server.getsockname()[1]

        def _serve():
            conn, _ = server.accept()
            conn.sendall(b"SSH-2.0-Ipv6Lab_1.0\r\n")
            conn.close()

        threading.Thread(target=_serve, daemon=True).start()
        try:
            banner = port_scanner.grab_banner("::1", port, timeout=2)
        finally:
            server.close()
        self.assertEqual(banner, "SSH-2.0-Ipv6Lab_1.0")
        self.assertEqual(port_scanner.guess_service(port, banner), "SSH")

    def test_udp_states_over_ipv6(self):
        server = socket.socket(socket.AF_INET6, socket.SOCK_DGRAM)
        server.bind(("::1", 0))
        port = server.getsockname()[1]

        def _echo():
            data, addr = server.recvfrom(1024)
            server.connect(addr)
            server.send(b"echo:" + data)

        threading.Thread(target=_echo, daemon=True).start()
        try:
            state = port_scanner.scan_udp_port("::1", port, timeout=1, retries=0)
        finally:
            server.close()
        self.assertEqual(state, "open")

    def test_report_carries_address_family(self):
        results = [port_scanner.PortResult(22, True)]
        v6 = port_scanner.build_report("::1", "::1", results, 0.1, "normal", 50)
        v4 = port_scanner.build_report(
            "127.0.0.1", "127.0.0.1", results, 0.1, "normal", 50
        )
        self.assertEqual(v6["address_family"], "ipv6")
        self.assertEqual(v4["address_family"], "ipv4")

    def test_cli_demo_ipv6_exits_zero(self):
        self.assertEqual(port_scanner.main(["--demo", "--ipv6"]), 0)

    def test_cli_demo_ipv6_udp_json_reports_family(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "scan.json")
            self.assertEqual(
                port_scanner.main(
                    ["--demo", "--ipv6", "--udp", "--json", path]
                ),
                0,
            )
            with open(path, encoding="utf-8") as fh:
                report = json.load(fh)
        self.assertEqual(report["version"], "8.0.0")
        self.assertEqual(report["resolved_address"], "::1")
        self.assertEqual(report["address_family"], "ipv6")
        self.assertEqual(len(report["open_ports"]), 1)

    def test_cli_public_ipv6_without_flag_exits_2(self):
        self.assertEqual(
            port_scanner.main(["2606:4700:4700::1111", "--ports", "53"]), 2
        )


class TestScanDiff(unittest.TestCase):
    def _previous(self, **overrides):
        report = {
            "tool": "port-scanner",
            "version": "7.0.0",
            "target": "localhost",
            "resolved_address": "127.0.0.1",
            "scanned_at": "2026-12-29T10:00:00+00:00",
            "protocol": "tcp",
            "results": [
                {"port": 22, "state": "open"},
                {"port": 80, "state": "closed"},
                {"port": 443, "state": "open"},
                {"port": 3306, "state": "open"},
            ],
        }
        report.update(overrides)
        return report

    def test_new_vanished_and_still_open(self):
        results = [
            port_scanner.PortResult(22, True),
            port_scanner.PortResult(80, True),
            port_scanner.PortResult(443, False),
        ]
        diff = port_scanner.diff_against_previous(self._previous(), results)
        self.assertEqual(diff["new_open_ports"], [80])
        self.assertEqual(diff["vanished_open_ports"], [443])
        self.assertEqual(diff["still_open_ports"], [22])

    def test_unscanned_ports_are_not_called_new_or_vanished(self):
        results = [
            port_scanner.PortResult(22, True),
            port_scanner.PortResult(8080, True),
        ]
        diff = port_scanner.diff_against_previous(self._previous(), results)
        self.assertEqual(diff["new_open_ports"], [])
        self.assertEqual(diff["vanished_open_ports"], [])
        self.assertEqual(diff["newly_scanned_open_ports"], [8080])
        self.assertEqual(diff["no_longer_scanned_open_ports"], [443, 3306])

    def test_state_changes_cover_udp_slides(self):
        previous = self._previous(
            protocol="udp",
            results=[
                {"port": 53, "state": "closed"},
                {"port": 161, "state": "open|filtered"},
            ],
        )
        results = [
            port_scanner.PortResult(53, False, protocol="udp",
                                    state="open|filtered"),
            port_scanner.PortResult(161, True, protocol="udp"),
        ]
        diff = port_scanner.diff_against_previous(previous, results)
        self.assertEqual(
            diff["state_changes"],
            [
                {"port": 53, "from": "closed", "to": "open|filtered"},
                {"port": 161, "from": "open|filtered", "to": "open"},
            ],
        )
        self.assertEqual(diff["new_open_ports"], [161])

    def test_old_report_lists_are_a_fallback(self):
        previous = self._previous(results=None, open_ports=[22],
                                  closed_ports=[80],
                                  open_filtered_ports=[])
        states = port_scanner.report_port_states(previous)
        self.assertEqual(states, {22: "open", 80: "closed"})

    def test_report_with_no_port_data_is_refused(self):
        with self.assertRaises(ValueError):
            port_scanner.report_port_states({"tool": "port-scanner"})

    def test_malformed_result_is_refused(self):
        with self.assertRaises(ValueError):
            port_scanner.report_port_states(
                {"results": [{"port": "22", "state": "open"}]}
            )

    def test_load_previous_report_round_trip(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "prev.json")
            with open(path, "w", encoding="utf-8") as fh:
                json.dump(self._previous(), fh)
            loaded = port_scanner.load_previous_report(path)
        self.assertEqual(loaded["resolved_address"], "127.0.0.1")

    def test_load_previous_report_rejects_bad_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            bad = os.path.join(tmp, "bad.json")
            with open(bad, "w", encoding="utf-8") as fh:
                fh.write("not json")
            with self.assertRaises(ValueError):
                port_scanner.load_previous_report(bad)
            with self.assertRaises(ValueError):
                port_scanner.load_previous_report(
                    os.path.join(tmp, "missing.json")
                )
            other = os.path.join(tmp, "other.json")
            with open(other, "w", encoding="utf-8") as fh:
                json.dump({"tool": "something-else",
                           "open_ports": [22]}, fh)
            with self.assertRaises(ValueError):
                port_scanner.load_previous_report(other)

    def test_protocol_mismatch_is_refused(self):
        with self.assertRaises(ValueError):
            port_scanner.validate_diff_compatible(
                self._previous(), "udp", "127.0.0.1"
            )

    def test_address_mismatch_is_refused(self):
        with self.assertRaises(ValueError):
            port_scanner.validate_diff_compatible(
                self._previous(), "tcp", "192.168.1.10"
            )

    def test_missing_resolved_address_is_refused(self):
        previous = self._previous()
        del previous["resolved_address"]
        with self.assertRaises(ValueError):
            port_scanner.validate_diff_compatible(
                previous, "tcp", "127.0.0.1"
            )

    def test_old_report_without_protocol_counts_as_tcp(self):
        previous = self._previous()
        del previous["protocol"]
        port_scanner.validate_diff_compatible(previous, "tcp", "127.0.0.1")

    def test_format_diff_names_each_change(self):
        results = [
            port_scanner.PortResult(22, True),
            port_scanner.PortResult(80, True),
            port_scanner.PortResult(443, False),
        ]
        text = port_scanner.format_diff(
            port_scanner.diff_against_previous(self._previous(), results)
        )
        self.assertIn("New open ports: 80", text)
        self.assertIn("Vanished open ports: 443", text)
        self.assertIn("Still open: 22", text)
        self.assertIn("80 closed -> open", text)

    def test_format_diff_quiet_when_nothing_moved(self):
        previous = self._previous(
            results=[{"port": 22, "state": "closed"}]
        )
        text = port_scanner.format_diff(
            port_scanner.diff_against_previous(
                previous, [port_scanner.PortResult(22, False)]
            )
        )
        self.assertIn("No port changed state", text)

    def test_build_report_carries_diff_only_when_given(self):
        results = [port_scanner.PortResult(22, True)]
        plain = port_scanner.build_report(
            "127.0.0.1", "127.0.0.1", results, 0.1, "normal", 50
        )
        self.assertNotIn("diff", plain)
        diff = port_scanner.diff_against_previous(self._previous(), results)
        with_diff = port_scanner.build_report(
            "127.0.0.1", "127.0.0.1", results, 0.1, "normal", 50,
            diff=diff,
        )
        self.assertEqual(with_diff["diff"]["still_open_ports"], [22])

    def test_cli_diff_against_previous_report(self):
        server = _TestServer()
        self.addCleanup(server.close)
        closed = _free_port()
        previous = self._previous(results=[
            {"port": server.port, "state": "closed"},
            {"port": closed, "state": "open"},
        ])
        with tempfile.TemporaryDirectory() as tmp:
            prev_path = os.path.join(tmp, "prev.json")
            out_path = os.path.join(tmp, "today.json")
            with open(prev_path, "w", encoding="utf-8") as fh:
                json.dump(previous, fh)
            code = port_scanner.main([
                "127.0.0.1",
                "--ports", f"{server.port},{closed}",
                "--diff", prev_path,
                "--json", out_path,
            ])
            self.assertEqual(code, 0)
            with open(out_path, encoding="utf-8") as fh:
                report = json.load(fh)
        self.assertEqual(report["version"], "8.0.0")
        self.assertEqual(report["diff"]["new_open_ports"], [server.port])
        self.assertEqual(report["diff"]["vanished_open_ports"], [closed])

    def test_cli_diff_mismatch_exits_2_before_scanning(self):
        with tempfile.TemporaryDirectory() as tmp:
            prev_path = os.path.join(tmp, "prev.json")
            with open(prev_path, "w", encoding="utf-8") as fh:
                json.dump(self._previous(protocol="udp"), fh)
            code = port_scanner.main(
                ["127.0.0.1", "--ports", "22", "--diff", prev_path]
            )
        self.assertEqual(code, 2)

    def test_cli_diff_missing_file_exits_2(self):
        code = port_scanner.main(
            ["127.0.0.1", "--ports", "22", "--diff", "/no/such/file.json"]
        )
        self.assertEqual(code, 2)

    def test_cli_demo_diff_exits_zero(self):
        with tempfile.TemporaryDirectory() as tmp:
            prev_path = os.path.join(tmp, "prev.json")
            with open(prev_path, "w", encoding="utf-8") as fh:
                json.dump(self._previous(), fh)
            code = port_scanner.main(["--demo", "--diff", prev_path])
        self.assertEqual(code, 0)


if __name__ == "__main__":
    unittest.main()
