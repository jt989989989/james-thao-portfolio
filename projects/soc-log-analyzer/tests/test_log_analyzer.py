"""Tests for log_analyzer.py — run with: python -m unittest discover -s tests -v"""

import sys
import unittest
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from log_analyzer import (
    CSV_COLUMNS,
    analyze,
    daily_summary,
    find_brute_force,
    find_distributed_brute_force,
    find_new_ip_logins,
    find_password_spraying,
    find_unusual_hours,
    finding_date,
    filter_findings,
    finding_to_csv_row,
    findings_to_csv_rows,
    is_outside_normal_hours,
    load_known_ips,
    main,
    parse_line,
    parse_log,
    parse_normal_hours,
    user_daily_rollup,
    write_findings_csv,
)
from datetime import time


class TestUnusualHours(unittest.TestCase):
    def _events(self, text):
        events, _ = parse_log(text)
        return events

    def test_flags_success_outside_normal_hours(self):
        events = self._events(
            "2026-11-07 03:12:44 SUCCESS LOGIN user=admin ip=198.51.100.23\n"
        )
        findings = find_unusual_hours(events)
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["user"], "admin")
        self.assertEqual(findings[0]["severity"], "medium")  # small hours
        self.assertEqual(findings[0]["timestamp"], "2026-11-07 03:12:44")

    def test_does_not_flag_success_inside_normal_hours(self):
        events = self._events(
            "2026-11-07 09:02:11 SUCCESS LOGIN user=jthao ip=203.0.113.10\n"
            "2026-11-07 21:59:59 SUCCESS LOGIN user=jthao ip=203.0.113.10\n"
        )
        self.assertEqual(find_unusual_hours(events), [])

    def test_boundary_start_is_normal_end_is_unusual(self):
        events = self._events(
            "2026-11-07 06:00:00 SUCCESS LOGIN user=a ip=192.0.2.1\n"
            "2026-11-07 22:00:00 SUCCESS LOGIN user=b ip=192.0.2.2\n"
        )
        findings = find_unusual_hours(events)
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["user"], "b")

    def test_evening_login_is_low_severity(self):
        events = self._events(
            "2026-11-07 23:47:19 SUCCESS LOGIN user=mlee ip=203.0.113.42\n"
        )
        findings = find_unusual_hours(events)
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["severity"], "low")

    def test_failed_logins_are_not_flagged(self):
        events = self._events(
            "2026-11-07 02:00:00 FAILED LOGIN user=admin ip=198.51.100.23\n"
        )
        self.assertEqual(find_unusual_hours(events), [])

    def test_overnight_window(self):
        # Night-shift team: normal hours 22:00-06:00.
        self.assertFalse(
            is_outside_normal_hours(datetime(2026, 11, 7, 23, 30), time(22, 0), time(6, 0))
        )
        self.assertFalse(
            is_outside_normal_hours(datetime(2026, 11, 7, 2, 0), time(22, 0), time(6, 0))
        )
        self.assertTrue(
            is_outside_normal_hours(datetime(2026, 11, 7, 12, 0), time(22, 0), time(6, 0))
        )
        events = self._events(
            "2026-11-07 23:30:00 SUCCESS LOGIN user=night ip=192.0.2.9\n"
            "2026-11-07 12:00:00 SUCCESS LOGIN user=day ip=192.0.2.9\n"
        )
        findings = find_unusual_hours(events, time(22, 0), time(6, 0))
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["user"], "day")

    def test_parse_normal_hours_valid(self):
        self.assertEqual(parse_normal_hours("06:00-22:00"), (time(6, 0), time(22, 0)))
        self.assertEqual(parse_normal_hours("22:00-06:00"), (time(22, 0), time(6, 0)))

    def test_parse_normal_hours_invalid(self):
        for bad in ("6-22", "06:00", "25:00-22:00", "06:60-22:00", "06:00/22:00", ""):
            with self.assertRaises(ValueError, msg=bad):
                parse_normal_hours(bad)

    def test_analyze_includes_unusual_hours(self):
        events = self._events(
            "2026-11-07 03:12:44 SUCCESS LOGIN user=admin ip=198.51.100.23\n"
            "2026-11-07 09:02:11 SUCCESS LOGIN user=jthao ip=203.0.113.10\n"
        )
        report = analyze(events)
        self.assertEqual(len(report["unusual_hours_logins"]), 1)
        self.assertEqual(report["unusual_hours_logins"][0]["user"], "admin")

    def test_sample_file_counts(self):
        sample = Path(__file__).resolve().parents[1] / "sample_auth.log"
        events, skipped = parse_log(sample.read_text(encoding="utf-8"))
        report = analyze(events)
        self.assertEqual(len(report["brute_force"]), 1)
        self.assertEqual(len(report["password_spraying"]), 1)
        self.assertEqual(len(report["distributed_brute_force"]), 1)
        self.assertEqual(len(report["success_after_failures"]), 2)
        self.assertEqual(len(report["unusual_hours_logins"]), 3)
        self.assertEqual(skipped, 1)

    def test_sample_file_new_ip_counts(self):
        project = Path(__file__).resolve().parents[1]
        events, _ = parse_log((project / "sample_auth.log").read_text(encoding="utf-8"))
        known = load_known_ips(project / "known_ips.json")
        report = analyze(events, known_ips=known)
        self.assertEqual(len(report["new_ip_logins"]), 3)
        by_pair = {(f["user"], f["ip"]): f for f in report["new_ip_logins"]}
        # admin's 03:12 success comes from the brute-forcing IP: high severity.
        self.assertEqual(by_pair[("admin", "198.51.100.23")]["severity"], "high")
        # jthao's 14:05 success comes from an IP he has never used: medium.
        self.assertEqual(by_pair[("jthao", "203.0.113.99")]["severity"], "medium")
        self.assertEqual(by_pair[("jthao", "203.0.113.99")]["successful_logins"], 1)
        # jthao's Nov 8 success comes from yet another new IP: medium.
        self.assertEqual(by_pair[("jthao", "203.0.113.55")]["severity"], "medium")


class TestNewIpLogins(unittest.TestCase):
    def _events(self, text):
        events, _ = parse_log(text)
        return events

    def test_flags_success_from_unknown_ip(self):
        events = self._events(
            "2026-11-07 09:02:11 SUCCESS LOGIN user=jthao ip=203.0.113.10\n"
            "2026-11-07 14:05:33 SUCCESS LOGIN user=jthao ip=203.0.113.99\n"
        )
        findings = find_new_ip_logins(events, {"jthao": {"203.0.113.10"}})
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["user"], "jthao")
        self.assertEqual(findings[0]["ip"], "203.0.113.99")
        self.assertEqual(findings[0]["first_seen"], "2026-11-07 14:05:33")
        self.assertEqual(findings[0]["successful_logins"], 1)
        self.assertEqual(findings[0]["severity"], "medium")

    def test_does_not_flag_known_ip(self):
        events = self._events(
            "2026-11-07 09:02:11 SUCCESS LOGIN user=jthao ip=203.0.113.10\n"
        )
        self.assertEqual(find_new_ip_logins(events, {"jthao": {"203.0.113.10"}}), [])

    def test_flags_user_with_no_known_ips(self):
        events = self._events(
            "2026-11-07 03:12:44 SUCCESS LOGIN user=admin ip=198.51.100.23\n"
        )
        findings = find_new_ip_logins(events, {"jthao": {"203.0.113.10"}})
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["user"], "admin")

    def test_failed_logins_are_not_flagged(self):
        events = self._events(
            "2026-11-07 02:00:00 FAILED LOGIN user=jthao ip=203.0.113.99\n"
        )
        self.assertEqual(find_new_ip_logins(events, {"jthao": {"203.0.113.10"}}), [])

    def test_one_finding_per_user_ip_pair_with_count(self):
        events = self._events(
            "2026-11-07 09:00:00 SUCCESS LOGIN user=jthao ip=203.0.113.99\n"
            "2026-11-07 10:00:00 SUCCESS LOGIN user=jthao ip=203.0.113.99\n"
            "2026-11-07 11:00:00 SUCCESS LOGIN user=jthao ip=203.0.113.99\n"
        )
        findings = find_new_ip_logins(events, {"jthao": {"203.0.113.10"}})
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["first_seen"], "2026-11-07 09:00:00")
        self.assertEqual(findings[0]["successful_logins"], 3)

    def test_no_baseline_means_no_findings(self):
        events = self._events(
            "2026-11-07 09:02:11 SUCCESS LOGIN user=jthao ip=203.0.113.10\n"
        )
        self.assertEqual(find_new_ip_logins(events, None), [])
        self.assertEqual(analyze(events)["new_ip_logins"], [])

    def test_high_severity_when_ip_is_also_brute_forcing(self):
        text = "\n".join(
            f"2026-11-07 10:15:{i:02d} FAILED LOGIN user=admin ip=198.51.100.23"
            for i in range(0, 30, 5)
        ) + "\n2026-11-07 10:20:00 SUCCESS LOGIN user=admin ip=198.51.100.23\n"
        events = self._events(text)
        report = analyze(events, known_ips={"admin": {"192.0.2.1"}})
        self.assertEqual(len(report["brute_force"]), 1)
        self.assertEqual(len(report["new_ip_logins"]), 1)
        self.assertEqual(report["new_ip_logins"][0]["severity"], "high")

    def test_load_known_ips_valid(self):
        import json
        import tempfile

        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as tmp:
            json.dump({"jthao": ["203.0.113.10", "203.0.113.11"], "mlee": []}, tmp)
            path = Path(tmp.name)
        try:
            known = load_known_ips(path)
        finally:
            path.unlink()
        self.assertEqual(known, {"jthao": {"203.0.113.10", "203.0.113.11"}, "mlee": set()})

    def test_load_known_ips_rejects_bad_json(self):
        import tempfile

        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as tmp:
            tmp.write("{not json")
            path = Path(tmp.name)
        try:
            with self.assertRaises(ValueError):
                load_known_ips(path)
        finally:
            path.unlink()

    def test_load_known_ips_rejects_wrong_shape(self):
        import json
        import tempfile

        for bad in (["203.0.113.10"], {"jthao": "203.0.113.10"}, {"jthao": [123]}):
            with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as tmp:
                json.dump(bad, tmp)
                path = Path(tmp.name)
            try:
                with self.assertRaises(ValueError, msg=repr(bad)):
                    load_known_ips(path)
            finally:
                path.unlink()

    def test_cli_missing_known_ips_file_exits_2(self):
        import io
        from contextlib import redirect_stderr

        project = Path(__file__).resolve().parents[1]
        with redirect_stderr(io.StringIO()):
            code = main([str(project / "sample_auth.log"),
                         "--known-ips", str(project / "no-such-file.json")])
        self.assertEqual(code, 2)


class TestCsvExportAndDailySummary(unittest.TestCase):
    def _events(self, text):
        events, _ = parse_log(text)
        return events

    def test_finding_date_each_type(self):
        self.assertEqual(
            finding_date({"type": "brute_force",
                          "window_start": "2026-11-07 10:15:22"}),
            "2026-11-07")
        self.assertEqual(
            finding_date({"type": "unusual_hours_login",
                          "timestamp": "2026-11-08 03:12:44"}),
            "2026-11-08")
        self.assertEqual(
            finding_date({"type": "new_ip_login",
                          "first_seen": "2026-11-08 15:00:27"}),
            "2026-11-08")
        self.assertEqual(
            finding_date({"type": "success_after_failures",
                          "timestamp": "2026-11-07 09:15:05"}),
            "2026-11-07")

    def test_csv_row_brute_force(self):
        events = self._events("\n".join(
            f"2026-11-07 10:15:{i:02d} FAILED LOGIN user=admin ip=198.51.100.23"
            for i in range(0, 30, 5)
        ))
        finding = find_brute_force(events, threshold=5, window_minutes=10)[0]
        row = finding_to_csv_row(finding)
        self.assertEqual(row["date"], "2026-11-07")
        self.assertEqual(row["type"], "brute_force")
        self.assertEqual(row["ip"], "198.51.100.23")
        self.assertEqual(row["user"], "")
        self.assertEqual(row["count"], 6)
        self.assertEqual(row["first_seen"], "2026-11-07 10:15:00")
        self.assertEqual(row["last_seen"], "")
        self.assertIn("6 failures in 10 min", row["detail"])

    def test_csv_row_new_ip(self):
        events = self._events(
            "2026-11-07 09:00:00 SUCCESS LOGIN user=jthao ip=203.0.113.99\n"
            "2026-11-07 10:00:00 SUCCESS LOGIN user=jthao ip=203.0.113.99\n"
        )
        finding = find_new_ip_logins(events, {"jthao": {"203.0.113.10"}})[0]
        row = finding_to_csv_row(finding)
        self.assertEqual(row["date"], "2026-11-07")
        self.assertEqual(row["type"], "new_ip_login")
        self.assertEqual(row["user"], "jthao")
        self.assertEqual(row["count"], 2)
        self.assertEqual(row["first_seen"], "2026-11-07 09:00:00")
        self.assertEqual(row["severity"], "medium")

    def test_csv_row_success_after_failures_is_medium_severity(self):
        events = self._events(
            "2026-11-07 09:14:03 FAILED LOGIN user=jthao ip=203.0.113.10\n"
            "2026-11-07 09:15:05 SUCCESS LOGIN user=jthao ip=203.0.113.10\n"
        )
        report = analyze(events)
        row = finding_to_csv_row(report["success_after_failures"][0])
        self.assertEqual(row["type"], "success_after_failures")
        self.assertEqual(row["severity"], "medium")
        self.assertEqual(row["count"], 1)
        self.assertEqual(row["first_seen"], "2026-11-07 09:15:05")

    def test_csv_rows_sorted_by_date_then_type(self):
        events = self._events(
            "2026-11-08 03:12:44 SUCCESS LOGIN user=admin ip=198.51.100.23\n"
            "2026-11-07 03:12:44 SUCCESS LOGIN user=admin ip=198.51.100.23\n"
        )
        report = analyze(events)
        rows = findings_to_csv_rows(report)
        self.assertEqual([r["date"] for r in rows], ["2026-11-07", "2026-11-08"])
        self.assertTrue(all(set(r) == set(CSV_COLUMNS) for r in rows))

    def test_daily_summary_groups_by_day(self):
        events = self._events(
            "2026-11-07 03:12:44 SUCCESS LOGIN user=admin ip=198.51.100.23\n"
            "2026-11-07 09:02:11 SUCCESS LOGIN user=jthao ip=203.0.113.10\n"
            "2026-11-08 02:30:15 SUCCESS LOGIN user=mlee ip=203.0.113.42\n"
        )
        report = analyze(events)
        summary = daily_summary(report)
        self.assertEqual(list(summary), ["2026-11-07", "2026-11-08"])
        self.assertEqual(summary["2026-11-07"]["total"], 1)
        self.assertEqual(summary["2026-11-07"]["by_type"],
                         {"unusual_hours_login": 1})
        self.assertEqual(summary["2026-11-08"]["total"], 1)
        self.assertEqual(summary["2026-11-08"]["by_type"],
                         {"unusual_hours_login": 1})

    def test_daily_summary_empty_when_no_findings(self):
        events = self._events(
            "2026-11-07 09:02:11 SUCCESS LOGIN user=jthao ip=203.0.113.10\n"
        )
        self.assertEqual(daily_summary(analyze(events)), {})

    def test_analyze_includes_daily_summary(self):
        events = self._events(
            "2026-11-07 03:12:44 SUCCESS LOGIN user=admin ip=198.51.100.23\n"
        )
        report = analyze(events)
        self.assertIn("daily_summary", report)
        self.assertEqual(report["daily_summary"]["2026-11-07"]["total"], 1)

    def test_sample_file_daily_summary_counts(self):
        project = Path(__file__).resolve().parents[1]
        events, _ = parse_log((project / "sample_auth.log").read_text(encoding="utf-8"))
        known = load_known_ips(project / "known_ips.json")
        report = analyze(events, known_ips=known)
        summary = report["daily_summary"]
        self.assertEqual(list(summary), ["2026-11-07", "2026-11-08"])
        self.assertEqual(summary["2026-11-07"]["total"], 8)
        self.assertEqual(summary["2026-11-07"]["by_type"], {
            "brute_force": 1,
            "password_spraying": 1,
            "success_after_failures": 2,
            "unusual_hours_login": 2,
            "new_ip_login": 2,
        })
        self.assertEqual(summary["2026-11-08"]["total"], 3)
        self.assertEqual(summary["2026-11-08"]["by_type"], {
            "distributed_brute_force": 1,
            "unusual_hours_login": 1,
            "new_ip_login": 1,
        })

    def test_csv_file_round_trip_on_sample(self):
        import csv
        import tempfile

        project = Path(__file__).resolve().parents[1]
        events, _ = parse_log((project / "sample_auth.log").read_text(encoding="utf-8"))
        known = load_known_ips(project / "known_ips.json")
        report = analyze(events, known_ips=known)
        with tempfile.NamedTemporaryFile("w", suffix=".csv", delete=False) as tmp:
            path = Path(tmp.name)
        try:
            rows_written = write_findings_csv(report, path)
            self.assertEqual(rows_written, 11)
            with path.open(encoding="utf-8", newline="") as handle:
                reader = csv.DictReader(handle)
                self.assertEqual(reader.fieldnames, CSV_COLUMNS)
                rows = list(reader)
            self.assertEqual(len(rows), 11)
            self.assertEqual(rows[0]["date"], "2026-11-07")
            self.assertEqual(rows[-1]["date"], "2026-11-08")
            types = {r["type"] for r in rows}
            self.assertEqual(types, {"brute_force", "password_spraying",
                                     "distributed_brute_force",
                                     "success_after_failures",
                                     "unusual_hours_login", "new_ip_login"})
        finally:
            path.unlink()

    def test_cli_csv_writes_file(self):
        import tempfile

        project = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory() as tmpdir:
            csv_path = Path(tmpdir) / "findings.csv"
            code = main([str(project / "sample_auth.log"), "--csv", str(csv_path)])
            self.assertEqual(code, 0)
            self.assertTrue(csv_path.exists())
            lines = csv_path.read_text(encoding="utf-8").splitlines()
            self.assertEqual(len(lines), 12)  # header + 11 findings

    def test_cli_csv_bad_path_exits_2(self):
        import io
        from contextlib import redirect_stderr

        project = Path(__file__).resolve().parents[1]
        with redirect_stderr(io.StringIO()):
            code = main([str(project / "sample_auth.log"),
                         "--csv", str(project / "no-such-dir" / "findings.csv")])
        self.assertEqual(code, 2)

    def test_cli_daily_summary_prints_section(self):
        import io
        from contextlib import redirect_stdout

        project = Path(__file__).resolve().parents[1]
        with redirect_stdout(io.StringIO()) as out:
            code = main([str(project / "sample_auth.log"), "--daily-summary"])
        self.assertEqual(code, 0)
        text = out.getvalue()
        self.assertIn("Daily summary:", text)
        self.assertIn("2026-11-07 — 8 finding(s)", text)
        self.assertIn("2026-11-08 — 3 finding(s)", text)


class TestPasswordSpraying(unittest.TestCase):
    def _events(self, text):
        events, _ = parse_log(text)
        return events

    def _spray(self, users, ip="192.0.2.77", start_minute=0, step=5):
        return "\n".join(
            f"2026-11-07 16:{start_minute + i * step:02d}:00 "
            f"FAILED LOGIN user={user} ip={ip}"
            for i, user in enumerate(users)
        )

    def test_flags_one_ip_failing_against_many_users(self):
        events = self._events(self._spray(
            ["alice", "bob", "carol", "dave", "erin", "frank"]))
        findings = find_password_spraying(events)
        self.assertEqual(len(findings), 1)
        finding = findings[0]
        self.assertEqual(finding["type"], "password_spraying")
        self.assertEqual(finding["ip"], "192.0.2.77")
        self.assertEqual(finding["distinct_users"], 6)
        self.assertEqual(finding["users"],
                         ["alice", "bob", "carol", "dave", "erin", "frank"])
        self.assertEqual(finding["failed_in_window"], 6)
        self.assertEqual(finding["window_start"], "2026-11-07 16:00:00")
        self.assertEqual(finding["window_end"], "2026-11-07 16:25:00")
        self.assertEqual(finding["severity"], "medium")

    def test_below_user_threshold_is_not_flagged(self):
        events = self._events(self._spray(["alice", "bob", "carol", "dave"]))
        self.assertEqual(find_password_spraying(events), [])

    def test_same_user_repeatedly_is_brute_force_not_spraying(self):
        events = self._events("\n".join(
            f"2026-11-07 16:{i:02d}:00 FAILED LOGIN user=alice ip=192.0.2.77"
            for i in range(0, 10)
        ))
        self.assertEqual(find_password_spraying(events), [])
        self.assertEqual(len(find_brute_force(events)), 1)

    def test_per_user_cap_excludes_hammering_many_users(self):
        # 5 users, but 3 failures each: brute-force territory, not spraying.
        lines = []
        minute = 0
        for user in ["alice", "bob", "carol", "dave", "erin"]:
            for _ in range(3):
                lines.append(
                    f"2026-11-07 16:{minute:02d}:00 "
                    f"FAILED LOGIN user={user} ip=192.0.2.77")
                minute += 1
        self.assertEqual(find_password_spraying(self._events("\n".join(lines))), [])

    def test_two_failures_per_user_still_counts_as_spraying(self):
        lines = []
        minute = 0
        for user in ["alice", "bob", "carol", "dave", "erin"]:
            for _ in range(2):
                lines.append(
                    f"2026-11-07 16:{minute:02d}:00 "
                    f"FAILED LOGIN user={user} ip=192.0.2.77")
                minute += 2
        findings = find_password_spraying(self._events("\n".join(lines)))
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["distinct_users"], 5)
        self.assertEqual(findings[0]["failed_in_window"], 10)

    def test_spread_beyond_window_is_not_flagged(self):
        # 6 users, one failure every 20 minutes: no 60-minute window
        # holds 5 distinct users.
        lines = [
            f"2026-11-07 {16 + (i * 20) // 60:02d}:{(i * 20) % 60:02d}:00 "
            f"FAILED LOGIN user={user} ip=192.0.2.77"
            for i, user in enumerate(
                ["alice", "bob", "carol", "dave", "erin", "frank"])
        ]
        self.assertEqual(find_password_spraying(self._events("\n".join(lines))), [])

    def test_successful_logins_do_not_count(self):
        events = self._events("\n".join(
            f"2026-11-07 16:{i * 5:02d}:00 SUCCESS LOGIN user={user} ip=192.0.2.77"
            for i, user in enumerate(
                ["alice", "bob", "carol", "dave", "erin", "frank"])
        ))
        self.assertEqual(find_password_spraying(events), [])

    def test_high_severity_at_twice_the_user_threshold(self):
        users = [f"user{i}" for i in range(10)]
        findings = find_password_spraying(self._events(self._spray(users, step=2)))
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["severity"], "high")

    def test_best_window_wins_one_finding_per_ip(self):
        # A weak early cluster (5 users) and a stronger later one (7).
        early = self._spray(["a1", "a2", "a3", "a4", "a5"], start_minute=0)
        late = "\n".join(
            f"2026-11-07 19:{i * 2:02d}:00 FAILED LOGIN user=b{i} ip=192.0.2.77"
            for i in range(7)
        )
        findings = find_password_spraying(self._events(early + "\n" + late))
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["distinct_users"], 7)
        self.assertEqual(findings[0]["window_start"], "2026-11-07 19:00:00")
        self.assertEqual(findings[0]["total_failed"], 12)

    def test_csv_row_password_spraying(self):
        events = self._events(self._spray(
            ["alice", "bob", "carol", "dave", "erin", "frank"]))
        row = finding_to_csv_row(find_password_spraying(events)[0])
        self.assertEqual(row["date"], "2026-11-07")
        self.assertEqual(row["type"], "password_spraying")
        self.assertEqual(row["user"], "")
        self.assertEqual(row["count"], 6)
        self.assertEqual(row["first_seen"], "2026-11-07 16:00:00")
        self.assertEqual(row["last_seen"], "2026-11-07 16:25:00")
        self.assertIn("6 failures against 6 users in 60 min", row["detail"])
        self.assertIn("alice", row["detail"])

    def test_analyze_includes_spraying_and_raises_new_ip_severity(self):
        # Spray 5 users, then one of them succeeds from the spraying IP:
        # that new-IP login is high severity, like a brute-forcing IP.
        text = self._spray(["alice", "bob", "carol", "dave", "erin"])
        text += ("\n2026-11-07 16:40:00 SUCCESS LOGIN "
                 "user=alice ip=192.0.2.77")
        report = analyze(self._events(text),
                         known_ips={"alice": {"203.0.113.10"}})
        self.assertEqual(len(report["password_spraying"]), 1)
        self.assertEqual(report["new_ip_logins"][0]["severity"], "high")
        self.assertEqual(
            report["daily_summary"]["2026-11-07"]["by_type"]
            ["password_spraying"], 1)

    def test_cli_spray_flags_and_bad_values(self):
        import io
        from contextlib import redirect_stderr, redirect_stdout

        project = Path(__file__).resolve().parents[1]
        with redirect_stdout(io.StringIO()) as out:
            code = main([str(project / "sample_auth.log"),
                         "--spray-users", "7"])
        self.assertEqual(code, 0)
        self.assertIn("Password-spraying findings: 0", out.getvalue())
        with redirect_stderr(io.StringIO()):
            code = main([str(project / "sample_auth.log"),
                         "--spray-users", "0"])
        self.assertEqual(code, 2)


class TestDistributedBruteForce(unittest.TestCase):
    def _events(self, text):
        events, _ = parse_log(text)
        return events

    def _distributed(self, ips, user="mlee", start_minute=0, step=5):
        return "\n".join(
            f"2026-11-08 18:{start_minute + i * step:02d}:00 "
            f"FAILED LOGIN user={user} ip={ip}"
            for i, ip in enumerate(ips)
        )

    def test_flags_many_ips_failing_against_one_user(self):
        ips = [f"192.0.2.{101 + i}" for i in range(6)]
        findings = find_distributed_brute_force(
            self._events(self._distributed(ips)))
        self.assertEqual(len(findings), 1)
        finding = findings[0]
        self.assertEqual(finding["type"], "distributed_brute_force")
        self.assertEqual(finding["user"], "mlee")
        self.assertEqual(finding["distinct_ips"], 6)
        self.assertEqual(finding["ips"], ips)
        self.assertEqual(finding["failed_in_window"], 6)
        self.assertEqual(finding["window_start"], "2026-11-08 18:00:00")
        self.assertEqual(finding["window_end"], "2026-11-08 18:25:00")
        self.assertEqual(finding["severity"], "medium")

    def test_below_ip_threshold_is_not_flagged(self):
        ips = [f"192.0.2.{101 + i}" for i in range(4)]
        self.assertEqual(
            find_distributed_brute_force(self._events(self._distributed(ips))),
            [])

    def test_same_ip_repeatedly_is_brute_force_not_distributed(self):
        events = self._events("\n".join(
            f"2026-11-08 18:{i:02d}:00 FAILED LOGIN user=mlee ip=192.0.2.101"
            for i in range(0, 10)
        ))
        self.assertEqual(find_distributed_brute_force(events), [])
        self.assertEqual(len(find_brute_force(events)), 1)

    def test_per_ip_cap_excludes_hammering_from_many_ips(self):
        # 5 IPs, but 3 failures each: brute-force territory, not distributed.
        lines = []
        minute = 0
        for i in range(5):
            for _ in range(3):
                lines.append(
                    f"2026-11-08 18:{minute:02d}:00 "
                    f"FAILED LOGIN user=mlee ip=192.0.2.{101 + i}")
                minute += 1
        self.assertEqual(
            find_distributed_brute_force(self._events("\n".join(lines))), [])

    def test_two_failures_per_ip_still_counts_as_distributed(self):
        lines = []
        minute = 0
        for i in range(5):
            for _ in range(2):
                lines.append(
                    f"2026-11-08 18:{minute:02d}:00 "
                    f"FAILED LOGIN user=mlee ip=192.0.2.{101 + i}")
                minute += 2
        findings = find_distributed_brute_force(self._events("\n".join(lines)))
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["distinct_ips"], 5)
        self.assertEqual(findings[0]["failed_in_window"], 10)

    def test_spread_beyond_window_is_not_flagged(self):
        # 6 IPs, one failure every 20 minutes: no 60-minute window
        # holds 5 distinct IPs.
        lines = [
            f"2026-11-08 {18 + (i * 20) // 60:02d}:{(i * 20) % 60:02d}:00 "
            f"FAILED LOGIN user=mlee ip=192.0.2.{101 + i}"
            for i in range(6)
        ]
        self.assertEqual(
            find_distributed_brute_force(self._events("\n".join(lines))), [])

    def test_successful_logins_do_not_count(self):
        events = self._events("\n".join(
            f"2026-11-08 18:{i * 5:02d}:00 "
            f"SUCCESS LOGIN user=mlee ip=192.0.2.{101 + i}"
            for i in range(6)
        ))
        self.assertEqual(find_distributed_brute_force(events), [])

    def test_high_severity_at_twice_the_ip_threshold(self):
        ips = [f"192.0.2.{101 + i}" for i in range(10)]
        findings = find_distributed_brute_force(
            self._events(self._distributed(ips, step=2)))
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["severity"], "high")

    def test_best_window_wins_one_finding_per_user(self):
        # A weak early cluster (5 IPs) and a stronger later one (7).
        early = self._distributed([f"192.0.2.{101 + i}" for i in range(5)])
        late = "\n".join(
            f"2026-11-08 21:{i * 2:02d}:00 "
            f"FAILED LOGIN user=mlee ip=198.51.100.{i + 1}"
            for i in range(7)
        )
        findings = find_distributed_brute_force(
            self._events(early + "\n" + late))
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["distinct_ips"], 7)
        self.assertEqual(findings[0]["window_start"], "2026-11-08 21:00:00")
        self.assertEqual(findings[0]["total_failed"], 12)

    def test_csv_row_distributed_brute_force(self):
        ips = [f"192.0.2.{101 + i}" for i in range(6)]
        row = finding_to_csv_row(find_distributed_brute_force(
            self._events(self._distributed(ips)))[0])
        self.assertEqual(row["date"], "2026-11-08")
        self.assertEqual(row["type"], "distributed_brute_force")
        self.assertEqual(row["user"], "mlee")
        self.assertEqual(row["ip"], "")
        self.assertEqual(row["count"], 6)
        self.assertEqual(row["first_seen"], "2026-11-08 18:00:00")
        self.assertEqual(row["last_seen"], "2026-11-08 18:25:00")
        self.assertIn("6 failures from 6 IPs in 60 min", row["detail"])
        self.assertIn("192.0.2.101", row["detail"])

    def test_analyze_includes_distributed_and_raises_new_ip_severity(self):
        # Five IPs fail against alice, then she succeeds from one of
        # them: that new-IP login is high severity, like a
        # brute-forcing IP.
        text = self._distributed(
            [f"192.0.2.{101 + i}" for i in range(5)], user="alice")
        text += ("\n2026-11-08 18:40:00 SUCCESS LOGIN "
                 "user=alice ip=192.0.2.101")
        report = analyze(self._events(text),
                         known_ips={"alice": {"203.0.113.10"}})
        self.assertEqual(len(report["distributed_brute_force"]), 1)
        self.assertEqual(report["new_ip_logins"][0]["severity"], "high")
        self.assertEqual(
            report["daily_summary"]["2026-11-08"]["by_type"]
            ["distributed_brute_force"], 1)

    def test_cli_distributed_flags_and_bad_values(self):
        import io
        from contextlib import redirect_stderr, redirect_stdout

        project = Path(__file__).resolve().parents[1]
        with redirect_stdout(io.StringIO()) as out:
            code = main([str(project / "sample_auth.log"),
                         "--distributed-ips", "7"])
        self.assertEqual(code, 0)
        self.assertIn("Distributed brute-force findings: 0", out.getvalue())
        with redirect_stderr(io.StringIO()):
            code = main([str(project / "sample_auth.log"),
                         "--distributed-ips", "0"])
        self.assertEqual(code, 2)


class TestParseLine(unittest.TestCase):
    def test_parses_failed_login(self):
        event = parse_line("2026-11-07 10:15:22 FAILED LOGIN user=admin ip=198.51.100.23")
        self.assertIsNotNone(event)
        assert event is not None
        self.assertEqual(event.result, "FAILED")
        self.assertEqual(event.user, "admin")
        self.assertEqual(event.ip, "198.51.100.23")
        self.assertEqual(event.timestamp, datetime(2026, 11, 7, 10, 15, 22))

    def test_rejects_malformed_line(self):
        self.assertIsNone(parse_line("not a log line"))
        self.assertIsNone(parse_line(""))

    def test_parse_log_counts_skipped(self):
        events, skipped = parse_log(
            "2026-11-07 10:15:22 FAILED LOGIN user=admin ip=198.51.100.23\n"
            "bad line\n"
            "2026-11-07 10:16:02 SUCCESS LOGIN user=admin ip=198.51.100.23\n"
        )
        self.assertEqual(len(events), 2)
        self.assertEqual(skipped, 1)


class TestBruteForce(unittest.TestCase):
    def test_flags_ip_over_threshold(self):
        text = "\n".join(
            f"2026-11-07 10:15:{i:02d} FAILED LOGIN user=admin ip=198.51.100.23"
            for i in range(0, 30, 5)
        )
        events, _ = parse_log(text)
        findings = find_brute_force(events, threshold=5, window_minutes=10)
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["ip"], "198.51.100.23")
        self.assertEqual(findings[0]["failed_in_window"], 6)

    def test_does_not_flag_below_threshold(self):
        events, _ = parse_log(
            "2026-11-07 10:15:22 FAILED LOGIN user=admin ip=198.51.100.23\n"
            "2026-11-07 10:16:02 FAILED LOGIN user=admin ip=198.51.100.23\n"
        )
        self.assertEqual(find_brute_force(events, threshold=5, window_minutes=10), [])


class TestSeverityFilterAndRollup(unittest.TestCase):
    def _events(self, text):
        events, _ = parse_log(text)
        return events

    def _mixed(self):
        # One high (brute force, 10 failures), one low (23:47 login),
        # one medium (success after a failure).
        lines = [
            f"2026-11-07 10:{i:02d}:00 FAILED LOGIN user=admin ip=198.51.100.23"
            for i in range(10)
        ]
        lines.append(
            "2026-11-07 23:47:00 SUCCESS LOGIN user=mlee ip=203.0.113.20")
        lines.append(
            "2026-11-07 09:14:03 FAILED LOGIN user=jthao ip=203.0.113.10")
        lines.append(
            "2026-11-07 09:15:05 SUCCESS LOGIN user=jthao ip=203.0.113.10")
        return self._events("\n".join(lines))

    def test_default_keeps_everything(self):
        report = analyze(self._mixed())
        self.assertEqual(report["min_severity"], "low")
        self.assertEqual(len(report["brute_force"]), 1)
        self.assertEqual(len(report["unusual_hours_logins"]), 1)
        self.assertEqual(len(report["success_after_failures"]), 1)

    def test_medium_filter_drops_low_everywhere(self):
        report = analyze(self._mixed(), min_severity="medium")
        self.assertEqual(report["unusual_hours_logins"], [])
        self.assertEqual(len(report["success_after_failures"]), 1)
        rows = findings_to_csv_rows(report)
        self.assertNotIn("unusual_hours_login", [r["type"] for r in rows])
        day = report["daily_summary"]["2026-11-07"]
        self.assertNotIn("unusual_hours_login", day["by_type"])

    def test_high_filter_keeps_only_high(self):
        report = analyze(self._mixed(), min_severity="high")
        self.assertEqual(len(report["brute_force"]), 1)
        self.assertEqual(report["success_after_failures"], [])
        # Event summary still describes the whole log.
        self.assertEqual(report["summary"]["total_events"], 13)

    def test_unknown_severity_rejected(self):
        with self.assertRaises(ValueError):
            filter_findings(analyze(self._mixed()), "critical")

    def test_rollup_counts_pressure_and_findings(self):
        events = self._mixed()
        report = analyze(events)
        rollup = report["user_daily_rollup"]["2026-11-07"]
        self.assertEqual(rollup["admin"]["attempts"], 10)
        self.assertEqual(rollup["admin"]["failed"], 10)
        self.assertEqual(rollup["admin"]["distinct_ips"], 1)
        # Brute force names only an IP, so no finding is attributed.
        self.assertEqual(rollup["admin"]["findings"], 0)
        self.assertIsNone(rollup["admin"]["highest_severity"])
        self.assertEqual(rollup["jthao"]["successful"], 1)
        self.assertEqual(rollup["jthao"]["findings"], 1)
        self.assertEqual(rollup["jthao"]["highest_severity"], "medium")
        self.assertEqual(rollup["mlee"]["highest_severity"], "low")

    def test_rollup_attributes_spraying_to_each_target(self):
        lines = [
            f"2026-11-07 10:{i * 5:02d}:00 FAILED LOGIN user={user} "
            "ip=192.0.2.77"
            for i, user in enumerate(
                ["alice", "bob", "carol", "dave", "erin"])
        ]
        report = analyze(self._events("\n".join(lines)))
        rollup = report["user_daily_rollup"]["2026-11-07"]
        for user in ["alice", "bob", "carol", "dave", "erin"]:
            self.assertEqual(rollup[user]["findings"], 1)
            self.assertEqual(rollup[user]["highest_severity"], "medium")

    def test_rollup_respects_severity_filter(self):
        report = analyze(self._mixed(), min_severity="high")
        rollup = report["user_daily_rollup"]["2026-11-07"]
        self.assertEqual(rollup["mlee"]["findings"], 0)
        self.assertIsNone(rollup["mlee"]["highest_severity"])

    def test_rollup_splits_days(self):
        events = self._events(
            "2026-11-07 09:00:00 SUCCESS LOGIN user=jthao ip=203.0.113.10\n"
            "2026-11-08 09:00:00 FAILED LOGIN user=jthao ip=203.0.113.10\n"
        )
        rollup = user_daily_rollup(events, [])
        self.assertEqual(list(rollup), ["2026-11-07", "2026-11-08"])
        self.assertEqual(rollup["2026-11-08"]["jthao"]["failed"], 1)

    def test_cli_flags(self, tmp=None):
        import io
        import tempfile
        from contextlib import redirect_stdout
        with tempfile.TemporaryDirectory() as folder:
            log = Path(folder) / "auth.log"
            log.write_text(
                "2026-11-07 23:47:00 SUCCESS LOGIN user=mlee "
                "ip=203.0.113.20\n", encoding="utf-8")
            out = io.StringIO()
            with redirect_stdout(out):
                code = main([str(log), "--min-severity", "high",
                             "--user-rollup"])
            self.assertEqual(code, 0)
            text = out.getvalue()
            self.assertIn("Showing findings at high severity", text)
            self.assertIn("Unusual-hours logins (outside 06:00-22:00): 0",
                          text)
            self.assertIn("User daily rollup:", text)
            self.assertIn("mlee", text)


if __name__ == "__main__":
    unittest.main()
