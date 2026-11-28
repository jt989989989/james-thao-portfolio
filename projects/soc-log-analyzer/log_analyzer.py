#!/usr/bin/env python3
"""
SOC Log Analyzer — my portfolio project for flagging suspicious login activity.

Parses authentication log lines and flags suspicious login activity:
brute-force attempts, logins after repeated failures, successful
logins outside normal hours, and successful logins from an IP the
user has never used before (checked against a known-IP list).

This is a portfolio demo built from synthetic sample data. It does not
claim production use at any employer and contains no real logs or credentials.

Usage:
    python log_analyzer.py sample_auth.log
    python log_analyzer.py sample_auth.log --threshold 5 --window-minutes 10 --output report.json
    python log_analyzer.py sample_auth.log --normal-hours 07:00-19:00
    python log_analyzer.py sample_auth.log --known-ips known_ips.json

The known-IP list is a JSON file mapping each user to the IPs they
normally log in from, e.g. {"jthao": ["203.0.113.10"]}. A successful
login from any other IP is flagged as a new-IP login. If no known-IP
file is given and none sits next to the script, the new-IP check is
skipped — without a baseline, every login would look new.

Log line format (one event per line):
    2026-11-07 10:15:22 FAILED LOGIN user=jthao ip=203.0.113.10
    2026-11-07 10:16:01 SUCCESS LOGIN user=jthao ip=203.0.113.10
    2026-11-07 10:17:44 FAILED LOGIN user=admin ip=198.51.100.23

Only the Python standard library is used.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import datetime, time, timedelta
from pathlib import Path

LINE_RE = re.compile(
    r"^(?P<ts>\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\s+"
    r"(?P<result>FAILED|SUCCESS)\s+LOGIN\s+"
    r"user=(?P<user>\S+)\s+ip=(?P<ip>\S+)\s*$"
)
TS_FORMAT = "%Y-%m-%d %H:%M:%S"
__version__ = "4.0.0"


@dataclass(frozen=True)
class LoginEvent:
    timestamp: datetime
    result: str  # "FAILED" or "SUCCESS"
    user: str
    ip: str


def parse_line(line: str) -> LoginEvent | None:
    """Parse one log line. Returns None for blank / unparsable lines."""
    match = LINE_RE.match(line.strip())
    if not match:
        return None
    return LoginEvent(
        timestamp=datetime.strptime(match.group("ts"), TS_FORMAT),
        result=match.group("result"),
        user=match.group("user"),
        ip=match.group("ip"),
    )


def parse_log(text: str) -> tuple[list[LoginEvent], int]:
    """Parse full log text. Returns (events, skipped_line_count)."""
    events: list[LoginEvent] = []
    skipped = 0
    for line in text.splitlines():
        if not line.strip():
            continue
        event = parse_line(line)
        if event is None:
            skipped += 1
        else:
            events.append(event)
    events.sort(key=lambda e: e.timestamp)
    return events, skipped


def find_brute_force(
    events: list[LoginEvent],
    threshold: int = 5,
    window_minutes: int = 10,
) -> list[dict]:
    """
    Flag IPs with >= threshold FAILED logins inside a sliding window.
    Returns one finding per IP with first/last seen and failure count.
    """
    failures_by_ip: dict[str, list[datetime]] = defaultdict(list)
    for event in events:
        if event.result == "FAILED":
            failures_by_ip[event.ip].append(event.timestamp)

    window = timedelta(minutes=window_minutes)
    findings: list[dict] = []
    for ip, times in failures_by_ip.items():
        times.sort()
        worst = 0
        worst_start: datetime | None = None
        for i, start in enumerate(times):
            count = sum(1 for t in times[i:] if t - start <= window)
            if count > worst:
                worst = count
                worst_start = start
        if worst >= threshold and worst_start is not None:
            findings.append(
                {
                    "ip": ip,
                    "type": "brute_force",
                    "failed_in_window": worst,
                    "window_minutes": window_minutes,
                    "window_start": worst_start.strftime(TS_FORMAT),
                    "total_failed": len(times),
                    "severity": "high" if worst >= threshold * 2 else "medium",
                }
            )
    return sorted(findings, key=lambda f: f["failed_in_window"], reverse=True)


def parse_normal_hours(spec: str) -> tuple[time, time]:
    """
    Parse a normal-hours window like "06:00-22:00" into (start, end) times.

    A window that ends before it starts (e.g. "22:00-06:00") is an overnight
    window: normal hours run from the start time through midnight to the
    end time. Raises ValueError on a bad format or out-of-range hour/minute.
    """
    match = re.fullmatch(
        r"(?P<sh>\d{2}):(?P<sm>\d{2})-(?P<eh>\d{2}):(?P<em>\d{2})", spec.strip()
    )
    if not match:
        raise ValueError(
            f"Bad --normal-hours value {spec!r}: expected HH:MM-HH:MM, e.g. 06:00-22:00"
        )
    start = time(int(match.group("sh")), int(match.group("sm")))
    end = time(int(match.group("eh")), int(match.group("em")))
    return start, end


def is_outside_normal_hours(ts: datetime, start: time, end: time) -> bool:
    """True when a timestamp falls outside the normal-hours window."""
    current = ts.time()
    if start <= end:
        return not (start <= current < end)
    # Overnight window: normal hours wrap past midnight.
    return not (current >= start or current < end)


def find_unusual_hours(
    events: list[LoginEvent],
    normal_start: time = time(6, 0),
    normal_end: time = time(22, 0),
) -> list[dict]:
    """
    Flag SUCCESS logins that happen outside normal hours.

    A login at 3am is not proof of compromise — people work odd shifts —
    but it is worth a look, especially in the small hours. Failed logins
    are not flagged here; brute-force detection already covers those.
    """
    findings: list[dict] = []
    for event in events:
        if event.result != "SUCCESS":
            continue
        if not is_outside_normal_hours(event.timestamp, normal_start, normal_end):
            continue
        hour = event.timestamp.hour
        findings.append(
            {
                "user": event.user,
                "ip": event.ip,
                "type": "unusual_hours_login",
                "timestamp": event.timestamp.strftime(TS_FORMAT),
                "normal_hours": f"{normal_start:%H:%M}-{normal_end:%H:%M}",
                "severity": "medium" if 0 <= hour < 5 else "low",
                "note": "Successful login outside normal hours — review, do not assume compromise.",
            }
        )
    return findings


def load_known_ips(path: Path) -> dict[str, set[str]]:
    """
    Load a known-IP baseline from a JSON file mapping each user to the
    IPs they normally log in from, e.g. {"jthao": ["203.0.113.10"]}.

    Raises ValueError when the file is not valid JSON or is not an
    object of user -> list-of-IP-strings.
    """
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ValueError(f"Could not read known-IP file {path}: {exc}") from exc
    if not isinstance(data, dict):
        raise ValueError(
            f"Known-IP file {path} must be a JSON object mapping users to IP lists"
        )
    known: dict[str, set[str]] = {}
    for user, ips in data.items():
        if not isinstance(user, str) or not isinstance(ips, list) or not all(
            isinstance(ip, str) for ip in ips
        ):
            raise ValueError(
                f"Known-IP file {path}: {user!r} must map to a list of IP strings"
            )
        known[user] = set(ips)
    return known


def find_new_ip_logins(
    events: list[LoginEvent],
    known_ips: dict[str, set[str]] | None = None,
    suspicious_ips: set[str] | None = None,
) -> list[dict]:
    """
    Flag SUCCESS logins from an IP the user has never used before,
    checked against a known-IP baseline.

    Returns one finding per (user, IP) pair, with the first time that
    IP was seen for that user and how many successful logins came from
    it. Failed logins are not flagged here; brute-force detection
    already covers those. Pass None as known_ips to skip the check
    entirely — without a baseline, every login would look new.

    Severity is high when the IP is also flagged for brute force
    (a new IP that is also hammering logins is the worst combination),
    otherwise medium. A new IP is not proof of compromise — people
    travel, work from home, and get new devices — but a first login
    from an unknown address is worth a look.
    """
    if known_ips is None:
        return []
    suspicious = suspicious_ips or set()
    seen: dict[tuple[str, str], dict] = {}
    for event in events:
        if event.result != "SUCCESS":
            continue
        if event.ip in known_ips.get(event.user, set()):
            continue
        key = (event.user, event.ip)
        if key not in seen:
            seen[key] = {
                "user": event.user,
                "ip": event.ip,
                "type": "new_ip_login",
                "first_seen": event.timestamp.strftime(TS_FORMAT),
                "successful_logins": 0,
                "severity": "high" if event.ip in suspicious else "medium",
                "note": "First successful login from an IP this user has not used before — review, do not assume compromise.",
            }
        seen[key]["successful_logins"] += 1
    return sorted(seen.values(), key=lambda f: (f["severity"] != "high", f["first_seen"]))


def find_success_after_failures(events: list[LoginEvent]) -> list[dict]:
    """Flag SUCCESS logins where the same user/IP failed just before."""
    failed: set[tuple[str, str]] = set()
    findings: list[dict] = []
    for event in events:
        key = (event.user, event.ip)
        if event.result == "FAILED":
            failed.add(key)
        elif event.result == "SUCCESS" and key in failed:
            findings.append(
                {
                    "user": event.user,
                    "ip": event.ip,
                    "type": "success_after_failures",
                    "timestamp": event.timestamp.strftime(TS_FORMAT),
                    "note": "Successful login after earlier failures from same user/IP — review, do not assume compromise.",
                }
            )
            failed.discard(key)
    return findings


def summarize(events: list[LoginEvent]) -> dict:
    total = len(events)
    failed = sum(1 for e in events if e.result == "FAILED")
    success = total - failed
    return {
        "total_events": total,
        "failed_logins": failed,
        "successful_logins": success,
        "unique_ips": len({e.ip for e in events}),
        "unique_users": len({e.user for e in events}),
        "top_failed_ips": [
            {"ip": ip, "failed": count}
            for ip, count in Counter(
                e.ip for e in events if e.result == "FAILED"
            ).most_common(5)
        ],
        "top_failed_users": [
            {"user": user, "failed": count}
            for user, count in Counter(
                e.user for e in events if e.result == "FAILED"
            ).most_common(5)
        ],
    }


def analyze(
    events: list[LoginEvent],
    threshold: int = 5,
    window_minutes: int = 10,
    normal_start: time = time(6, 0),
    normal_end: time = time(22, 0),
    known_ips: dict[str, set[str]] | None = None,
) -> dict:
    brute_force = find_brute_force(events, threshold, window_minutes)
    return {
        "summary": summarize(events),
        "brute_force": brute_force,
        "success_after_failures": find_success_after_failures(events),
        "unusual_hours_logins": find_unusual_hours(events, normal_start, normal_end),
        "new_ip_logins": find_new_ip_logins(
            events,
            known_ips,
            suspicious_ips={f["ip"] for f in brute_force},
        ),
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Analyze auth logs for suspicious logins.")
    parser.add_argument("logfile", type=Path, help="Path to auth log file")
    parser.add_argument("--threshold", type=int, default=5,
                        help="Failed logins in window to flag (default: 5)")
    parser.add_argument("--window-minutes", type=int, default=10,
                        help="Sliding window in minutes (default: 10)")
    parser.add_argument("--normal-hours", type=str, default="06:00-22:00",
                        help="Normal hours as HH:MM-HH:MM (default: 06:00-22:00). "
                             "A window ending before it starts, e.g. 22:00-06:00, "
                             "is an overnight window.")
    parser.add_argument("--known-ips", type=Path, default=None,
                        help="JSON file mapping users to the IPs they normally "
                             "log in from (default: known_ips.json next to the "
                             "script, when present; without a baseline the "
                             "new-IP check is skipped).")
    parser.add_argument("--output", type=Path, default=None,
                        help="Optional JSON report path")
    args = parser.parse_args(argv)

    try:
        normal_start, normal_end = parse_normal_hours(args.normal_hours)
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2

    known_ips: dict[str, set[str]] | None = None
    known_ips_path = args.known_ips
    if known_ips_path is None:
        default_path = Path(__file__).resolve().parent / "known_ips.json"
        if default_path.exists():
            known_ips_path = default_path
    if known_ips_path is not None:
        try:
            known_ips = load_known_ips(known_ips_path)
        except ValueError as exc:
            print(f"Error: {exc}", file=sys.stderr)
            return 2

    if not args.logfile.exists():
        print(f"Log file not found: {args.logfile}", file=sys.stderr)
        return 2

    events, skipped = parse_log(args.logfile.read_text(encoding="utf-8"))
    report = analyze(events, args.threshold, args.window_minutes,
                     normal_start, normal_end, known_ips)
    report["skipped_lines"] = skipped
    report["source_file"] = str(args.logfile)

    print(f"Events: {report['summary']['total_events']} "
          f"({report['summary']['failed_logins']} failed, "
          f"{report['summary']['successful_logins']} successful)")
    print(f"Unique IPs: {report['summary']['unique_ips']}  "
          f"Unique users: {report['summary']['unique_users']}")
    if skipped:
        print(f"Skipped unparsable lines: {skipped}")
    print(f"\nBrute-force findings: {len(report['brute_force'])}")
    for finding in report["brute_force"]:
        print(f"  [{finding['severity']}] {finding['ip']} — "
              f"{finding['failed_in_window']} failures in "
              f"{finding['window_minutes']} min "
              f"(total {finding['total_failed']})")
    print(f"Success-after-failure: {len(report['success_after_failures'])}")
    for finding in report["success_after_failures"]:
        print(f"  {finding['user']} from {finding['ip']} at {finding['timestamp']}")
    print(f"Unusual-hours logins (outside {args.normal_hours}): "
          f"{len(report['unusual_hours_logins'])}")
    for finding in report["unusual_hours_logins"]:
        print(f"  [{finding['severity']}] {finding['user']} from {finding['ip']} "
              f"at {finding['timestamp']}")
    if known_ips is None:
        print("New-IP logins: skipped (no known-IP baseline — pass --known-ips known_ips.json)")
    else:
        print(f"New-IP logins (not in known-IP baseline): "
              f"{len(report['new_ip_logins'])}")
        for finding in report["new_ip_logins"]:
            print(f"  [{finding['severity']}] {finding['user']} from {finding['ip']} "
                  f"first seen {finding['first_seen']} "
                  f"({finding['successful_logins']} successful login(s))")

    if args.output:
        args.output.write_text(json.dumps(report, indent=2), encoding="utf-8")
        print(f"\nReport written to {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
