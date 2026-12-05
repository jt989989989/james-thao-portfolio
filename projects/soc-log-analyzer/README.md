# SOC Log Analyzer

I built a small Python CLI that reads authentication log lines and flags suspicious login activity: brute-force attempts, successful logins that follow repeated failures, successful logins outside normal hours, and successful logins from an IP the user has never used before.

I use only the Python standard library, run it on synthetic sample data, and it contains no real logs, credentials, or employer systems.

## What it does

- Parses lines like `2026-11-07 10:15:22 FAILED LOGIN user=admin ip=198.51.100.23`
- Counts failed / successful logins, unique IPs and users
- Flags an IP with 5+ failed logins in 10 minutes (configurable) as a possible brute-force attempt
- Flags a successful login from a user/IP that failed just before it, for review
- **v3 — flags successful logins outside normal hours** (default 06:00–22:00, configurable with `--normal-hours`). A 3am login is not proof of compromise — people work odd shifts — but it is worth a look, so logins between midnight and 5am are medium severity and other off-hours logins are low. Failed logins are not flagged here; brute-force detection already covers those. Overnight windows work too, e.g. `--normal-hours 22:00-06:00` for a night-shift team.
- **v4 — flags successful logins from an IP the user has never used before**, checked against a known-IP list (`known_ips.json` maps each user to the IPs they normally log in from; pass another file with `--known-ips`). One finding per user/IP pair, with the first time that IP was seen and how many successful logins came from it. Severity is high when the IP is also flagged for brute force, otherwise medium. A new IP is not proof of compromise — people travel and get new devices — but a first login from an unknown address is worth a look. Without a baseline the check is skipped (otherwise every login would look new), and a bad or missing `--known-ips` file exits 2 with a clear error. Failed logins are not flagged here; brute-force detection already covers those.
- **v5 — CSV export + daily summary mode.** `--csv findings.csv` writes one row per finding (date, type, severity, user, ip, count, first/last seen, detail) so the findings open in a spreadsheet; an unwritable path exits 2 with a clear error after the scan. `--daily-summary` prints the findings grouped by calendar day — per-day totals and per-type counts plus a one-line summary of each finding — for a day-by-day handover view. The JSON report also gains a `daily_summary` key with the same grouping. The sample log now spans two days (2026-11-07 and 2026-11-08) so the demo shows the grouping working.
- Skips malformed lines instead of crashing, and reports how many were skipped
- Optionally writes a JSON report

## Run it

```bash
python log_analyzer.py sample_auth.log
python log_analyzer.py sample_auth.log --threshold 5 --window-minutes 10 --output report.json
python log_analyzer.py sample_auth.log --normal-hours 07:00-19:00
python log_analyzer.py sample_auth.log --known-ips known_ips.json
python log_analyzer.py sample_auth.log --csv findings.csv --daily-summary
```

Expected output on the sample file: 1 brute-force finding (`198.51.100.23`, 7 failures in 10 minutes), 2 success-after-failure cases, 3 unusual-hours logins (`admin` at 03:12 on Nov 7, medium; `mlee` at 23:47 on Nov 7, low; `mlee` at 02:30 on Nov 8, medium), 3 new-IP logins (`admin` from `198.51.100.23`, high — that IP is also brute-forcing; `jthao` from `203.0.113.99`, medium; `jthao` from `203.0.113.55` on Nov 8, medium), and 1 skipped malformed line. The `known_ips.json` shipped with the project lists the sample users' usual IPs; `admin` has none, so his 03:12 login flags as new. The JSON report gains a `new_ip_logins` key and a `daily_summary` key (Nov 7: 7 findings; Nov 8: 2 findings). The CSV export has 9 finding rows plus a header.

## Tests

```bash
python -m unittest discover -s tests -v
```

40 tests: parsing, brute-force thresholds, unusual-hours detection — including the 06:00/22:00 boundaries, overnight windows, failed-logins-not-flagged, bad `--normal-hours` values, and the exact counts on the sample file — plus new-IP flagging (known-IP silence, unknown users, failed-logins-not-flagged, one finding per user/IP pair with a login count, high severity when the IP is also brute-forcing, no-baseline silence, bad known-IP files, and a `--known-ips` exit code), plus CSV export and daily summary (one row per finding type, date/type sorting, CSV round trip on the sample file, `--csv` write and bad-path exit code, daily grouping across two days, and the `--daily-summary` printout).

## Skills shown

Python, log parsing with regex, sliding-window detection, time-window logic, baseline comparison, CLI design with `argparse`, JSON reporting, unit tests with `unittest`.

## Roadmap

- v6+ (TBD by the run): e.g. per-user daily rollups, or severity filtering on the CSV export.
- Still open from earlier Saturdays: v2 password-spraying detection (one IP failing once each against many users) — it was due Sat Nov 14, before the challenge paused, and is still unbuilt; a future Saturday can pick it up.

## Note

Sample IPs use the documentation ranges `203.0.113.x`, `198.51.100.x`, and `192.0.2.x`. They are not real addresses.
