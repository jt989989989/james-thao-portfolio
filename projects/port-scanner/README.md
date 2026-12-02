# Port Scanner — v4.0.0

A threaded TCP connect port scanner for **lab targets only** — the
first tool in the Wednesday cybersecurity track, built as a tool to
help beginners learn penetration testing.

It scans a target host and prints which ports are OPEN and which are
CLOSED, with a short summary and the scan rate in ports per second.
By default it scans the **100 most commonly open TCP ports** (nmap's
frequency ranking — 80, 23, 443, 21, 22, 25, 3389, …), and `--json`
writes the whole scan to a JSON report file so I can keep a record of
a lab sweep or feed it to another tool.

## The authorisation rule (read this first)

This tool is ONLY for targets I own or have explicit permission to
test:

- `localhost` / `127.0.0.1` / `::1`
- Private lab addresses — `10.x.x.x`, `172.16.x.x`–`172.31.x.x`,
  `192.168.x.x`, link-local `169.254.x.x` (my own VMs and lab machines)
- Intentionally vulnerable lab apps (DVWA, Metasploitable) and
  HackTheBox / TryHackMe machines I am assigned

By default the scanner **refuses** any other target. To scan a named
target outside that list you must pass `--i-have-permission`, which means
you own the target or have the owner's written permission to test it —
and the scanner still prints a warning. Never scan a system you do not
own or have permission to test: unauthorised scanning can break the law
where you live.

The scanner never brute-forces logins, never tries exploits, and never
floods a target — it opens one short TCP connection per port, and the
threads only run those attempts in parallel. The paranoid timing preset
(5 threads, 2s timeout) is there for fragile lab machines.

## How to run it

Python 3.10+ only, standard library only, nothing to install.

```bash
# Scan the default top 100 most common ports on localhost
python port_scanner.py 127.0.0.1

# Same list, named explicitly (it mixes with other ports too)
python port_scanner.py 127.0.0.1 --ports top100,8082

# Scan specific ports on a lab machine
python port_scanner.py 192.168.1.10 --ports 22,80,443

# A wider range with a longer per-port timeout
python port_scanner.py localhost --ports 1-5000 --timeout 1

# Fast sweep of a responsive lab box (0.2s timeout, 200 threads)
python port_scanner.py 127.0.0.1 --ports 1-1024 --timing fast

# Gentle scan of a fragile lab machine (2s timeout, 5 threads)
python port_scanner.py 192.168.1.10 --ports 1-1024 --timing paranoid

# Pick the thread count directly (explicit flags beat the preset)
python port_scanner.py 127.0.0.1 --ports 1-1024 --threads 10 --timeout 2

# Write a JSON report of the scan
python port_scanner.py 192.168.1.10 --json scan.json

# Demo — scans a throwaway server on localhost, needs no target
python port_scanner.py --demo

# Demo with a JSON report
python port_scanner.py --demo --json demo.json

# A target outside the lab list (only with written permission!)
python port_scanner.py scanme.example.com --ports 80,443 --i-have-permission
```

Timing presets: `fast` (0.2s, 200 threads), `normal` (0.5s, 50
threads — the default), `slow` (1.0s, 20 threads), `paranoid` (2.0s,
5 threads). `--timeout` and `--threads` override just their own value
from the preset, so `--timing fast --timeout 1` keeps 200 threads with
a 1-second wait per port.

Exit codes: `0` = scan completed, `2` = usage, authorisation, or
report-write error.

## The JSON report

`--json PATH` writes a report file next to the text output:

```json
{
  "tool": "port-scanner",
  "version": "4.0.0",
  "target": "192.168.1.10",
  "resolved_address": "192.168.1.10",
  "scanned_at": "2026-12-02T15:40:00+00:00",
  "ports_scanned": 100,
  "open_ports": [22, 80],
  "closed_ports": [7, 9, 13, "..."],
  "results": [
    {"port": 7, "state": "closed"},
    {"port": 22, "state": "open"}
  ],
  "elapsed_seconds": 0.42,
  "ports_per_second": 238.1,
  "timing": "normal",
  "threads": 50
}
```

The report keeps everything the text output shows, plus the target
as given and as resolved, a UTC timestamp, and the timing settings
the scan ran with — so the file stands on its own later. If the file
cannot be written (for example the folder does not exist), the scan
still runs but the tool exits `2` with an error instead of `0`.

## Tests

```bash
python -m unittest discover -s tests -v
```

51 tests: port-spec parsing (including `top100`, its spelling
variants, and mixing it with other ports), the top-100 list itself
(exactly 100 unique valid ports, in nmap frequency order), timing
presets (values, overrides, rejections), target authorisation (lab
allowed, public refused without the flag, unresolvable refused),
open/closed detection against a throwaway local server, threaded vs
sequential agreement, results staying in port order, JSON report
shape and round-trip, and CLI exit codes (including `--json` with a
bad path). All network activity in the tests is against `127.0.0.1`
only.

## Roadmap

- **v1** — basic TCP connect scan of a target + port range, lab
  targets only, prints open/closed.
- **v2** — service detection: banner grabbing, guess the service on
  open ports. Skipped during the Nov 13–19 pause — still open for a
  future Wednesday.
- **v3** — speed: threaded scanning + timing options
  (`--timing` presets, `--threads`, scan rate in the report).
- **v4 (this release)** — output: a `--json` report file, and the
  default scan is now the top 100 most commonly open ports
  (`--ports top100`, nmap frequency ranking) instead of 1–1024.
- **v5+** — e.g. UDP scan, or a second offensive lab tool.
