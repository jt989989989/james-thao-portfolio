# SOC Log Analyzer

**How to run it:** [jump to the steps](#run-it)

I built a small Python CLI that reads authentication log lines and flags suspicious login activity: brute-force attempts, password spraying, distributed brute force, successful logins that follow repeated failures, successful logins outside normal hours, and successful logins from an IP the user has never used before.

I use only the Python standard library, run it on synthetic sample data, and it contains no real logs, credentials, or employer systems.

## What it does

- Parses lines like `2026-11-07 10:15:22 FAILED LOGIN user=admin ip=198.51.100.23`
- Counts failed / successful logins, unique IPs and users
- Flags an IP with 5+ failed logins in 10 minutes (configurable) as a possible brute-force attempt
- Flags a successful login from a user/IP that failed just before it, for review
- **v3 — flags successful logins outside normal hours** (default 06:00–22:00, configurable with `--normal-hours`). A 3am login is not proof of compromise — people work odd shifts — but it is worth a look, so logins between midnight and 5am are medium severity and other off-hours logins are low. Failed logins are not flagged here; brute-force detection already covers those. Overnight windows work too, e.g. `--normal-hours 22:00-06:00` for a night-shift team.
- **v4 — flags successful logins from an IP the user has never used before**, checked against a known-IP list (`known_ips.json` maps each user to the IPs they normally log in from; pass another file with `--known-ips`). One finding per user/IP pair, with the first time that IP was seen and how many successful logins came from it. Severity is high when the IP is also flagged for brute force, otherwise medium. A new IP is not proof of compromise — people travel and get new devices — but a first login from an unknown address is worth a look. Without a baseline the check is skipped (otherwise every login would look new), and a bad or missing `--known-ips` file exits 2 with a clear error. Failed logins are not flagged here; brute-force detection already covers those.
- **v6 — password-spraying detection.** Brute force hammers one account and trips lockouts; spraying tries one or two common passwords against many accounts from one IP, staying under per-account lockout thresholds — the opposite pattern, and the one my earlier versions were blind to. I flag an IP that fails against 5+ distinct users inside 60 minutes with no user failing more than twice in that window (`--spray-users`, `--spray-window-minutes`, `--spray-max-per-user` tune all three; non-positive values exit 2). The per-user cap is what separates spraying from brute force: an IP hammering 5 users 10 times each is brute force, already flagged, and does not double-report. One finding per IP, for its best window; severity is high at 10+ distinct users. A spraying IP also makes a first success from it high severity in the new-IP check, same as a brute-forcing IP. This closes the v2 roadmap item that was due before the challenge paused — v3 to v5 shipped around it.
- **v7 — distributed brute-force detection.** The mirror image of spraying: many IPs each failing once or twice against one user inside 60 minutes (credential stuffing through a botnet or proxy pool), so no single IP fails often enough to trip per-IP rate limits or my brute-force check. I flag a user with failures from 5+ distinct IPs in the window and no IP failing more than twice (`--distributed-ips`, `--distributed-window-minutes`, `--distributed-max-per-ip` tune all three; non-positive values exit 2). The per-IP cap is what separates a distributed attack from plain brute force: one IP hammering a user is already flagged and does not double-report. One finding per user, for their best window; severity is high at 10+ distinct IPs. An IP taking part in a distributed finding also makes a first success from it high severity in the new-IP check, same as a brute-forcing or spraying IP. Under the hood, spraying and distributed detection are the same sliding-window shape with the grouping and distinct dimensions swapped, so both run on one shared helper instead of two copies of the window logic.
- **v8 — severity filtering + per-user daily rollup.** On a busy log the finding list is long and flat, so I added the two cuts an analyst needs at handover. `--min-severity medium` or `--min-severity high` hides lower findings from every output at once (screen, JSON, CSV, daily summary, rollup), because the filter runs once inside the analysis instead of per output; the event counts still describe the whole log, and the CLI says out loud when a filter is hiding findings so a short list is never mistaken for a clean log. Success-after-failure findings now carry medium severity, since an unranked finding would make the filter lie. `--user-rollup` prints each user per day: attempts, failures, successes, distinct IPs, findings naming that user, and the worst severity, busiest first; the JSON report always carries the same `user_daily_rollup`. A spraying finding counts for every user it targeted; brute force names only an IP, so it is not attributed to a guessed account, and the failure column still shows the pressure each account took.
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
python log_analyzer.py sample_auth.log --spray-users 5 --spray-window-minutes 60
python log_analyzer.py sample_auth.log --distributed-ips 5 --distributed-window-minutes 60
python log_analyzer.py sample_auth.log --min-severity high --user-rollup
```

Expected output on the sample file: 1 brute-force finding (`198.51.100.23`, 7 failures in 10 minutes), 1 password-spraying finding (`192.0.2.77` fails once each against alice, bob, carol, dave, erin, and frank over 25 minutes on Nov 7 — spread out enough that no 10-minute window holds 5 failures, so brute force stays silent while spraying fires), 1 distributed brute-force finding (`mlee` fails once each from `192.0.2.101` through `192.0.2.106` over 25 minutes on Nov 8 — no single IP fails often enough for brute force, and no success follows, so only the distributed check fires), 2 success-after-failure cases, 3 unusual-hours logins (`admin` at 03:12 on Nov 7, medium; `mlee` at 23:47 on Nov 7, low; `mlee` at 02:30 on Nov 8, medium), 3 new-IP logins (`admin` from `198.51.100.23`, high — that IP is also brute-forcing; `jthao` from `203.0.113.99`, medium; `jthao` from `203.0.113.55` on Nov 8, medium), and 1 skipped malformed line. The `known_ips.json` shipped with the project lists the sample users' usual IPs; `admin` has none, so his 03:12 login flags as new. The JSON report gains `password_spraying`, `distributed_brute_force`, `new_ip_logins`, and `daily_summary` keys (Nov 7: 8 findings; Nov 8: 3 findings). The CSV export has 11 finding rows plus a header.

## Tests

```bash
python -m unittest discover -s tests -v
```

73 tests: parsing, brute-force thresholds, distributed brute force (many-IPs flagging, below-threshold silence, same-IP hammering stays brute force, the per-IP cap, two-per-IP still distributed, spread-beyond-window silence, successes ignored, high severity at twice the threshold, best window per user, CSV row, new-IP severity lift, CLI flags and bad values), password spraying (many-users flagging, below-threshold silence, same-user hammering stays brute force, the per-user cap, two-per-user still spraying, spread-beyond-window silence, successes ignored, high severity at twice the threshold, best window per IP, CSV row, new-IP severity lift, CLI flags and bad values), unusual-hours detection — including the 06:00/22:00 boundaries, overnight windows, failed-logins-not-flagged, bad `--normal-hours` values, and the exact counts on the sample file — plus new-IP flagging (known-IP silence, unknown users, failed-logins-not-flagged, one finding per user/IP pair with a login count, high severity when the IP is also brute-forcing, no-baseline silence, bad known-IP files, and a `--known-ips` exit code), plus CSV export and daily summary (one row per finding type, date/type sorting, CSV round trip on the sample file, `--csv` write and bad-path exit code, daily grouping across two days, and the `--daily-summary` printout), plus severity filtering and the user rollup (default keeps everything, medium and high cuts agree across CSV and daily summary, event counts stay whole, unknown severity rejected, rollup pressure and finding attribution incl. spraying targets and the unattributed brute-force IP, filter respected in the rollup, days split, CLI flags).

## Skills shown

Python, log parsing with regex, sliding-window detection, time-window logic, baseline comparison, CLI design with `argparse`, JSON reporting, unit tests with `unittest`.

## Roadmap

- v9+ (TBD by the run): e.g. impossible-travel flagging from a small built-in IP region table, or a baseline of each user's usual login hours.

## Note

Sample IPs use the documentation ranges `203.0.113.x`, `198.51.100.x`, and `192.0.2.x`. They are not real addresses.
