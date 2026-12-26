#!/usr/bin/env python3
"""
SOC Log Analyzer — my portfolio project for flagging suspicious login activity.

Parses authentication log lines and flags suspicious login activity:
brute-force attempts, password spraying (one IP failing once or twice
each against many users, the opposite pattern from brute force),
distributed brute force (many IPs each failing once or twice against
one user, the mirror image of spraying), logins after repeated
failures, successful logins outside normal hours, and successful
logins from an IP the user has never used before (checked against a
known-IP list).

This is a portfolio demo built from synthetic sample data. It does not
claim production use at any employer and contains no real logs or credentials.

Usage:
    python log_analyzer.py sample_auth.log
    python log_analyzer.py sample_auth.log --threshold 5 --window-minutes 10 --output report.json
    python log_analyzer.py sample_auth.log --normal-hours 07:00-19:00
    python log_analyzer.py sample_auth.log --known-ips known_ips.json
    python log_analyzer.py sample_auth.log --csv findings.csv --daily-summary
    python log_analyzer.py sample_auth.log --spray-users 5 --spray-window-minutes 60
    python log_analyzer.py sample_auth.log --distributed-ips 5 --distributed-window-minutes 60
    python log_analyzer.py sample_auth.log --min-severity high --user-rollup

The CSV export writes one row per finding (date, type, severity, user,
ip, count, first/last seen, detail) so the findings open in a spreadsheet.
The daily summary groups the same findings by calendar day, for a
day-by-day handover view.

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
import csv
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
__version__ = "8.0.0"

# The one severity ranking every finding is measured against. Filtering
# and the per-user rollup both read it, so they can never disagree about
# which finding is worse.
SEVERITY_RANK = {"low": 1, "medium": 2, "high": 3}

FINDING_KEYS = (
    "brute_force", "password_spraying", "distributed_brute_force",
    "success_after_failures", "unusual_hours_logins", "new_ip_logins",
)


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


def _best_spread_window(
    failures: list[LoginEvent],
    distinct_of,
    min_distinct: int,
    window_minutes: int,
    max_per_distinct: int,
) -> dict | None:
    """
    Best sliding window where failures spread across many distinct
    values of distinct_of (users, or IPs), with only a few failures
    per distinct value.

    This one helper backs both spread detectors, because they are the
    same shape with the dimensions swapped: password spraying groups
    failures by IP and spreads across users; distributed brute force
    groups by user and spreads across IPs. The per-value cap is what
    separates both from plain brute force: a window where any one
    value failed more than max_per_distinct times is brute-force
    territory, already flagged there, and does not count here.

    Returns the best qualifying window (most distinct values, then
    most failures, then earliest), or None when no window qualifies.
    """
    failures = sorted(failures, key=lambda e: e.timestamp)
    window = timedelta(minutes=window_minutes)
    best: dict | None = None
    for i, first in enumerate(failures):
        in_window = [
            e for e in failures[i:]
            if e.timestamp - first.timestamp <= window
        ]
        per_value = Counter(distinct_of(e) for e in in_window)
        if len(per_value) < min_distinct:
            continue
        if max(per_value.values()) > max_per_distinct:
            continue
        candidate = {
            "distinct_count": len(per_value),
            "values": sorted(per_value),
            "failed_in_window": len(in_window),
            "window_start": first.timestamp,
            "window_end": in_window[-1].timestamp,
        }
        if best is None or (
            candidate["distinct_count"], candidate["failed_in_window"]
        ) > (best["distinct_count"], best["failed_in_window"]):
            best = candidate
    return best


def find_password_spraying(
    events: list[LoginEvent],
    min_users: int = 5,
    window_minutes: int = 60,
    max_per_user: int = 2,
) -> list[dict]:
    """
    Flag IPs spraying passwords: FAILED logins against many distinct
    users inside a sliding window, with only a few failures per user.

    This is the opposite pattern from brute force. Brute force hammers
    one account and trips lockouts; spraying tries one or two common
    passwords against many accounts, staying under per-account lockout
    thresholds.

    Returns one finding per IP, for its best qualifying window.
    """
    failures_by_ip: dict[str, list[LoginEvent]] = defaultdict(list)
    for event in events:
        if event.result == "FAILED":
            failures_by_ip[event.ip].append(event)

    findings: list[dict] = []
    for ip, failures in failures_by_ip.items():
        best = _best_spread_window(
            failures, lambda e: e.user, min_users, window_minutes, max_per_user
        )
        if best is not None:
            findings.append(
                {
                    "ip": ip,
                    "type": "password_spraying",
                    "distinct_users": best["distinct_count"],
                    "users": best["values"],
                    "failed_in_window": best["failed_in_window"],
                    "window_minutes": window_minutes,
                    "max_per_user": max_per_user,
                    "window_start": best["window_start"].strftime(TS_FORMAT),
                    "window_end": best["window_end"].strftime(TS_FORMAT),
                    "total_failed": len(failures),
                    "severity": "high" if best["distinct_count"] >= min_users * 2
                    else "medium",
                    "note": "One IP failing once or twice each against many "
                            "users — possible password spraying, review "
                            "before assuming compromise.",
                }
            )
    return sorted(findings, key=lambda f: f["distinct_users"], reverse=True)


def find_distributed_brute_force(
    events: list[LoginEvent],
    min_ips: int = 5,
    window_minutes: int = 60,
    max_per_ip: int = 2,
) -> list[dict]:
    """
    Flag users under distributed attack: FAILED logins from many
    distinct IPs inside a sliding window, with only a few failures
    per IP.

    This is the mirror image of password spraying. Spraying is one IP
    against many users; a distributed attack (credential stuffing
    through a botnet or proxy pool) is many IPs against one user, so
    no single IP fails often enough to trip per-IP rate limits or the
    brute-force check.

    Returns one finding per user, for their best qualifying window.
    """
    failures_by_user: dict[str, list[LoginEvent]] = defaultdict(list)
    for event in events:
        if event.result == "FAILED":
            failures_by_user[event.user].append(event)

    findings: list[dict] = []
    for user, failures in failures_by_user.items():
        best = _best_spread_window(
            failures, lambda e: e.ip, min_ips, window_minutes, max_per_ip
        )
        if best is not None:
            findings.append(
                {
                    "user": user,
                    "type": "distributed_brute_force",
                    "distinct_ips": best["distinct_count"],
                    "ips": best["values"],
                    "failed_in_window": best["failed_in_window"],
                    "window_minutes": window_minutes,
                    "max_per_ip": max_per_ip,
                    "window_start": best["window_start"].strftime(TS_FORMAT),
                    "window_end": best["window_end"].strftime(TS_FORMAT),
                    "total_failed": len(failures),
                    "severity": "high" if best["distinct_count"] >= min_ips * 2
                    else "medium",
                    "note": "Many IPs failing once or twice each against one "
                            "user — possible distributed attack, review "
                            "before assuming compromise.",
                }
            )
    return sorted(findings, key=lambda f: f["distinct_ips"], reverse=True)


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
                    "severity": "medium",
                    "timestamp": event.timestamp.strftime(TS_FORMAT),
                    "note": "Successful login after earlier failures from same user/IP — review, do not assume compromise.",
                }
            )
            failed.discard(key)
    return findings


def finding_date(finding: dict) -> str:
    """The calendar day a finding belongs to, as YYYY-MM-DD.

    Each finding type carries its date in a different field, so this one
    helper is the single place that knows where to look.
    """
    for field in ("window_start", "timestamp", "first_seen"):
        if field in finding:
            return finding[field][:10]
    raise KeyError(f"Finding has no date field: {finding!r}")


def finding_to_csv_row(finding: dict) -> dict:
    """Flatten one finding into a CSV row.

    Columns: date, type, severity, user, ip, count, first_seen,
    last_seen, detail. Fields a finding type does not carry stay empty.
    """
    finding_type = finding["type"]
    row = {
        "date": finding_date(finding),
        "type": finding_type,
        "severity": finding.get("severity", ""),
        "user": finding.get("user", ""),
        "ip": finding.get("ip", ""),
        "count": "",
        "first_seen": "",
        "last_seen": "",
        "detail": finding.get("note", ""),
    }
    if finding_type == "brute_force":
        row["count"] = finding["failed_in_window"]
        row["first_seen"] = finding["window_start"]
        row["detail"] = (
            f"{finding['failed_in_window']} failures in "
            f"{finding['window_minutes']} min "
            f"(total {finding['total_failed']})"
        )
    elif finding_type == "password_spraying":
        row["count"] = finding["distinct_users"]
        row["first_seen"] = finding["window_start"]
        row["last_seen"] = finding["window_end"]
        row["detail"] = (
            f"{finding['failed_in_window']} failures against "
            f"{finding['distinct_users']} users in "
            f"{finding['window_minutes']} min "
            f"({', '.join(finding['users'])})"
        )
    elif finding_type == "distributed_brute_force":
        row["count"] = finding["distinct_ips"]
        row["first_seen"] = finding["window_start"]
        row["last_seen"] = finding["window_end"]
        row["detail"] = (
            f"{finding['failed_in_window']} failures from "
            f"{finding['distinct_ips']} IPs in "
            f"{finding['window_minutes']} min "
            f"({', '.join(finding['ips'])})"
        )
    elif finding_type == "new_ip_login":
        row["count"] = finding["successful_logins"]
        row["first_seen"] = finding["first_seen"]
    elif finding_type in ("unusual_hours_login", "success_after_failures"):
        row["count"] = 1
        row["first_seen"] = finding["timestamp"]
    return row


CSV_COLUMNS = [
    "date", "type", "severity", "user", "ip",
    "count", "first_seen", "last_seen", "detail",
]


def all_findings(report: dict) -> list[dict]:
    """Every finding in a report, in one flat list."""
    findings: list[dict] = []
    for key in FINDING_KEYS:
        findings.extend(report.get(key, []))
    return findings


def filter_findings(report: dict, min_severity: str) -> dict:
    """Drop findings below min_severity from every finding list.

    Applied once, inside analyze, so the text output, JSON report, CSV
    export, daily summary and user rollup all show the same findings.
    The event summary is untouched: it describes the log, not the
    findings, so a filtered report still says how much was scanned.
    """
    if min_severity not in SEVERITY_RANK:
        raise ValueError(
            f"Unknown severity {min_severity!r}; "
            f"expected one of {', '.join(SEVERITY_RANK)}"
        )
    floor = SEVERITY_RANK[min_severity]
    for key in FINDING_KEYS:
        report[key] = [
            finding for finding in report.get(key, [])
            if SEVERITY_RANK.get(finding.get("severity", ""), 0) >= floor
        ]
    report["min_severity"] = min_severity
    return report


def user_daily_rollup(events: list[LoginEvent],
                      findings: list[dict]) -> dict:
    """Per user, per day: login pressure and findings naming that user.

    Returns {date: {user: {attempts, failed, successful, distinct_ips,
    ips, findings, highest_severity}}} with days and users sorted.

    A finding counts for a user when it names them: the user field, or
    the users list on a password-spraying finding. Brute force names
    only an IP, so it is not attributed to a guessed account; the
    attempts and failures columns still show the pressure each account
    took that day.
    """
    days: dict[str, dict[str, dict]] = {}
    for event in events:
        day = event.timestamp.strftime("%Y-%m-%d")
        entry = days.setdefault(day, {}).setdefault(event.user, {
            "attempts": 0, "failed": 0, "successful": 0,
            "ips": set(), "findings": 0, "highest_severity": None,
        })
        entry["attempts"] += 1
        entry["failed" if event.result == "FAILED" else "successful"] += 1
        entry["ips"].add(event.ip)
    for finding in findings:
        day = finding_date(finding)
        named = ([finding["user"]] if finding.get("user") else []) \
            + list(finding.get("users", []))
        for user in named:
            entry = days.setdefault(day, {}).setdefault(user, {
                "attempts": 0, "failed": 0, "successful": 0,
                "ips": set(), "findings": 0, "highest_severity": None,
            })
            entry["findings"] += 1
            severity = finding.get("severity")
            current = entry["highest_severity"]
            if severity in SEVERITY_RANK and (
                current is None
                or SEVERITY_RANK[severity] > SEVERITY_RANK[current]
            ):
                entry["highest_severity"] = severity
    return {
        day: {
            user: {
                "attempts": entry["attempts"],
                "failed": entry["failed"],
                "successful": entry["successful"],
                "distinct_ips": len(entry["ips"]),
                "ips": sorted(entry["ips"]),
                "findings": entry["findings"],
                "highest_severity": entry["highest_severity"],
            }
            for user, entry in sorted(users.items())
        }
        for day, users in sorted(days.items())
    }


def findings_to_csv_rows(report: dict) -> list[dict]:
    """All findings as CSV rows, sorted by date then type."""
    rows = [finding_to_csv_row(f) for f in all_findings(report)]
    return sorted(rows, key=lambda r: (r["date"], r["type"]))


def write_findings_csv(report: dict, path: Path) -> int:
    """Write the report's findings to a CSV file. Returns the row count."""
    rows = findings_to_csv_rows(report)
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=CSV_COLUMNS)
        writer.writeheader()
        writer.writerows(rows)
    return len(rows)


def finding_short_line(finding: dict) -> str:
    """One-line human summary of a finding for the daily summary print."""
    row = finding_to_csv_row(finding)
    who = " ".join(part for part in (row["user"], row["ip"]) if part)
    line = f"[{row['severity'] or '-'}] {row['type']} {who} — {row['detail']}"
    return line.rstrip(" —")


def daily_summary(report: dict) -> dict:
    """Group findings by calendar day.

    Returns {date: {"total": n, "by_type": {type: count},
    "findings": [...]}} with days in chronological order.
    """
    days: dict[str, dict] = {}
    for finding in all_findings(report):
        day = finding_date(finding)
        entry = days.setdefault(day, {"total": 0, "by_type": {}, "findings": []})
        entry["total"] += 1
        entry["by_type"][finding["type"]] = entry["by_type"].get(finding["type"], 0) + 1
        entry["findings"].append(finding)
    return dict(sorted(days.items()))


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
    spray_users: int = 5,
    spray_window_minutes: int = 60,
    spray_max_per_user: int = 2,
    distributed_ips: int = 5,
    distributed_window_minutes: int = 60,
    distributed_max_per_ip: int = 2,
    min_severity: str = "low",
) -> dict:
    brute_force = find_brute_force(events, threshold, window_minutes)
    spraying = find_password_spraying(
        events, spray_users, spray_window_minutes, spray_max_per_user
    )
    distributed = find_distributed_brute_force(
        events, distributed_ips, distributed_window_minutes,
        distributed_max_per_ip,
    )
    report = {
        "summary": summarize(events),
        "brute_force": brute_force,
        "password_spraying": spraying,
        "distributed_brute_force": distributed,
        "success_after_failures": find_success_after_failures(events),
        "unusual_hours_logins": find_unusual_hours(events, normal_start, normal_end),
        "new_ip_logins": find_new_ip_logins(
            events,
            known_ips,
            suspicious_ips=(
                {f["ip"] for f in brute_force + spraying}
                | {ip for f in distributed for ip in f["ips"]}
            ),
        ),
    }
    filter_findings(report, min_severity)
    report["daily_summary"] = daily_summary(report)
    report["user_daily_rollup"] = user_daily_rollup(
        events, all_findings(report)
    )
    return report


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Analyze auth logs for suspicious logins.")
    parser.add_argument("logfile", type=Path, help="Path to auth log file")
    parser.add_argument("--threshold", type=int, default=5,
                        help="Failed logins in window to flag (default: 5)")
    parser.add_argument("--window-minutes", type=int, default=10,
                        help="Sliding window in minutes (default: 10)")
    parser.add_argument("--spray-users", type=int, default=5,
                        help="Distinct users one IP must fail against in "
                             "the spray window to flag password spraying "
                             "(default: 5)")
    parser.add_argument("--spray-window-minutes", type=int, default=60,
                        help="Password-spraying sliding window in minutes "
                             "(default: 60; spraying is slow on purpose)")
    parser.add_argument("--spray-max-per-user", type=int, default=2,
                        help="Most failures per user allowed in a spraying "
                             "window (default: 2; more than that is brute "
                             "force, flagged separately)")
    parser.add_argument("--distributed-ips", type=int, default=5,
                        help="Distinct IPs that must fail against one user "
                             "in the distributed window to flag a "
                             "distributed attack (default: 5)")
    parser.add_argument("--distributed-window-minutes", type=int, default=60,
                        help="Distributed-attack sliding window in minutes "
                             "(default: 60; distributed attacks are slow "
                             "on purpose)")
    parser.add_argument("--distributed-max-per-ip", type=int, default=2,
                        help="Most failures per IP allowed in a distributed "
                             "window (default: 2; more than that is brute "
                             "force, flagged separately)")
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
    parser.add_argument("--csv", type=Path, default=None,
                        help="Optional CSV export of the findings "
                             "(one row per finding)")
    parser.add_argument("--daily-summary", action="store_true",
                        help="Print findings grouped by day after the "
                             "normal output")
    parser.add_argument("--min-severity", choices=tuple(SEVERITY_RANK),
                        default="low",
                        help="Only show findings at this severity or "
                             "above, in every output (default: low, "
                             "show everything)")
    parser.add_argument("--user-rollup", action="store_true",
                        help="Print the per-user, per-day rollup: "
                             "attempts, failures, successes, distinct "
                             "IPs and findings naming each user")
    args = parser.parse_args(argv)

    for flag, value in (("--spray-users", args.spray_users),
                        ("--spray-window-minutes", args.spray_window_minutes),
                        ("--spray-max-per-user", args.spray_max_per_user),
                        ("--distributed-ips", args.distributed_ips),
                        ("--distributed-window-minutes",
                         args.distributed_window_minutes),
                        ("--distributed-max-per-ip",
                         args.distributed_max_per_ip)):
        if value < 1:
            print(f"Error: {flag} must be at least 1, got {value}",
                  file=sys.stderr)
            return 2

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
                     normal_start, normal_end, known_ips,
                     spray_users=args.spray_users,
                     spray_window_minutes=args.spray_window_minutes,
                     spray_max_per_user=args.spray_max_per_user,
                     distributed_ips=args.distributed_ips,
                     distributed_window_minutes=args.distributed_window_minutes,
                     distributed_max_per_ip=args.distributed_max_per_ip,
                     min_severity=args.min_severity)
    report["skipped_lines"] = skipped
    report["source_file"] = str(args.logfile)

    print(f"Events: {report['summary']['total_events']} "
          f"({report['summary']['failed_logins']} failed, "
          f"{report['summary']['successful_logins']} successful)")
    print(f"Unique IPs: {report['summary']['unique_ips']}  "
          f"Unique users: {report['summary']['unique_users']}")
    if skipped:
        print(f"Skipped unparsable lines: {skipped}")
    if args.min_severity != "low":
        print(f"Showing findings at {args.min_severity} severity or above "
              f"(--min-severity {args.min_severity}); lower findings "
              f"are hidden from every output below.")
    print(f"\nBrute-force findings: {len(report['brute_force'])}")
    for finding in report["brute_force"]:
        print(f"  [{finding['severity']}] {finding['ip']} — "
              f"{finding['failed_in_window']} failures in "
              f"{finding['window_minutes']} min "
              f"(total {finding['total_failed']})")
    print(f"Password-spraying findings: {len(report['password_spraying'])}")
    for finding in report["password_spraying"]:
        print(f"  [{finding['severity']}] {finding['ip']} — "
              f"{finding['failed_in_window']} failures against "
              f"{finding['distinct_users']} users in "
              f"{finding['window_minutes']} min "
              f"({', '.join(finding['users'])})")
    print(f"Distributed brute-force findings: "
          f"{len(report['distributed_brute_force'])}")
    for finding in report["distributed_brute_force"]:
        print(f"  [{finding['severity']}] {finding['user']} — "
              f"{finding['failed_in_window']} failures from "
              f"{finding['distinct_ips']} IPs in "
              f"{finding['window_minutes']} min "
              f"({', '.join(finding['ips'])})")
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

    if args.daily_summary:
        print("\nDaily summary:")
        for day, entry in report["daily_summary"].items():
            by_type = ", ".join(
                f"{finding_type} {count}"
                for finding_type, count in sorted(entry["by_type"].items())
            )
            print(f"  {day} — {entry['total']} finding(s) ({by_type})")
            for finding in entry["findings"]:
                print(f"    {finding_short_line(finding)}")

    if args.user_rollup:
        print("\nUser daily rollup:")
        for day, users in report["user_daily_rollup"].items():
            print(f"  {day}")
            ranked = sorted(
                users.items(),
                key=lambda item: (-item[1]["findings"],
                                  -item[1]["failed"], item[0]),
            )
            for user, entry in ranked:
                worst = entry["highest_severity"] or "-"
                print(f"    {user} — {entry['attempts']} attempt(s), "
                      f"{entry['failed']} failed, "
                      f"{entry['successful']} successful, "
                      f"{entry['distinct_ips']} IP(s), "
                      f"{entry['findings']} finding(s), "
                      f"worst {worst}")

    if args.output:
        args.output.write_text(json.dumps(report, indent=2), encoding="utf-8")
        print(f"\nReport written to {args.output}")
    if args.csv:
        try:
            rows = write_findings_csv(report, args.csv)
        except OSError as exc:
            print(f"Error: could not write CSV report to {args.csv}: {exc}",
                  file=sys.stderr)
            return 2
        print(f"\nCSV findings written to {args.csv} ({rows} rows)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
