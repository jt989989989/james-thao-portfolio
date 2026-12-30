# Port Scanner — v8.0.0

**How to run it:** [jump to the steps](#how-to-run-it)

My threaded TCP/UDP port scanner for **lab targets only** — the
first tool in my Wednesday cybersecurity track, built to help
beginners learn penetration testing. I use it to sweep my own lab
machines and see what is actually listening on them.

It scans a target host and prints which ports are OPEN and which are
CLOSED, with a short summary and the scan rate in ports per second.
By default it scans the **100 most commonly open TCP ports** (nmap's
frequency ranking — 80, 23, 443, 21, 22, 25, 3389, …), and `--json`
writes the whole scan to a JSON report file so I can keep a record of
a lab sweep or feed it to another tool. With `--banner` it goes one
step further and **guesses the service on each open port** — SSH,
HTTP, FTP, MySQL, and friends — so a sweep says what is actually
listening, not just that something is. With `--udp` (v6) it scans
UDP instead — DNS, NTP, SNMP and friends never show up in a TCP
sweep — and reports silent ports honestly as `open|filtered`,
because UDP has no handshake and silence is ambiguous. Since v7,
**IPv6 lab targets work end to end** (`::1`, `fd00::/8` unique
local, `fe80::/10` link local) across TCP, UDP and banner grabbing,
and every scan is pinned to the one address my authorisation check
approved. Since v8, `--diff` compares a sweep against a previous
JSON report and names the ports that opened since, the ones that
vanished, and the ones still open — so a sweep answers what changed
on my lab box, not just what is open now.

## The authorisation rule (read this first)

This tool is ONLY for targets I own or have explicit permission to
test:

- `localhost` / `127.0.0.1` / `::1`
- Private lab addresses — `10.x.x.x`, `172.16.x.x`–`172.31.x.x`,
  `192.168.x.x`, link-local `169.254.x.x`, and the IPv6 equivalents
  `fc00::/7` unique local and `fe80::/10` link local (my own VMs and
  lab machines)
- Intentionally vulnerable lab apps (DVWA, Metasploitable) and
  HackTheBox / TryHackMe machines I am assigned

By default the scanner **refuses** any other target. To scan a named
target outside that list you must pass `--i-have-permission`, which means
you own the target or have the owner's written permission to test it —
and the scanner still prints a warning. Never scan a system you do not
own or have permission to test: unauthorised scanning can break the law
where you live.

The scanner never brute-forces logins, never tries exploits, and never
floods a target — it opens one short TCP connection per port (or sends
one small UDP probe per port, twice at most by default), and the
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

# Diff this sweep against yesterday's report, and keep the diff
python port_scanner.py 192.168.1.10 --diff yesterday.json --json today.json

# UDP scan — the 20 most common UDP ports by default
python port_scanner.py 127.0.0.1 --udp

# UDP scan of specific ports, with one extra retry per silent port
python port_scanner.py 192.168.1.10 --udp --ports 53,123,161 --udp-retries 2

# Guess the service on each open port (banner grabbing, TCP only)
python port_scanner.py 127.0.0.1 --banner

# Banner grabbing with a longer wait per open port
python port_scanner.py 127.0.0.1 --banner --banner-timeout 2

# Demo — scans a throwaway server on localhost, needs no target
python port_scanner.py --demo

# UDP demo — scans a throwaway UDP echo server on localhost
python port_scanner.py --demo --udp

# Demo with banner grabbing and a JSON report
python port_scanner.py --demo --banner --json demo.json

# IPv6 lab targets scan as given — loopback, unique local, link local
python port_scanner.py ::1 --banner
python port_scanner.py fd00::10 --ports 22,80
python port_scanner.py fe80::1%eth0 --ports 22

# The demo on IPv6 loopback instead of 127.0.0.1
python port_scanner.py --demo --ipv6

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

## How IPv6 and address pinning work

Two words worth knowing:

- **Unique local** — IPv6's version of a private address
  (`fc00::/7`, usually written `fd00::/8`). My lab VMs get these the
  same way IPv4 lab boxes get `192.168.x.x`, so the scanner treats
  them as lab targets, along with `::1` loopback and `fe80::/10`
  link local (zone id and all, as in `fe80::1%eth0`).
- **Address pinning** — resolving a hostname once, checking the
  answer, and scanning that exact address instead of handing the
  name back to the socket layer to resolve again.

Pinning closes a real hole. A hostname can answer with several
addresses, IPv4 and IPv6 mixed. Checking only the first answer and
then scanning by name would let a name with one lab address and one
public address pass my check while the socket layer happily tried
the public one too. Since v7 the scanner resolves once, requires
**every** answer to be a lab address (one public answer refuses the
whole target), and scans only the pinned, checked address. The JSON
report records that address plus an `address_family` field
(`ipv4` or `ipv6`), so a report shows exactly what was touched.

## How UDP scanning works

TCP has a handshake, so a connect scan gets a clear yes or no. UDP
has none, so a UDP probe has three honest answers:

- **open** — the service replied to my probe.
- **closed** — the host answered with an ICMP port-unreachable,
  which means nothing is listening there.
- **open|filtered** — no reply came back at all. The port is either
  open and silent, or a firewall ate my probe, and UDP cannot tell
  those apart. I label it `open|filtered` rather than claim it is
  open.

With `--udp` I send one small probe per port. DNS (53) and NTP (123)
ignore junk, so they get a real, harmless request — a DNS query for
the root zone, an NTP client request — and every other port gets one
empty datagram. Because UDP probes get lost, a silent port is probed
again (`--udp-retries`, default 1, so two probes at most); a refusal
answers at once with no retry. The default UDP port list is the 20
most common UDP ports (`--ports topudp`): 53, 67, 68, 69, 111, 123,
137, 138, 161, 162, 427, 500, 514, 520, 1194, 1900, 2049, 4500,
5060, 5353. Service guesses come from the port number (53 is DNS,
161 is SNMP, 5353 is mDNS); `--banner` is TCP-only, so `--udp
--banner` is rejected with an error instead of silently ignored.

Example output:

```
Scan of 127.0.0.1 — 3 port(s) in 1.01s (3 ports/s):
     53/udp  OPEN    DNS
    123/udp  closed
    161/udp  open|filtered  SNMP

1 open, 1 closed, 1 open|filtered.
Open ports: 53
Open|filtered ports (no reply — open and silent, or filtered): 161
```

## How service detection works

Two words worth knowing:

- **Banner** — the greeting text a service sends when you connect
  to it. SSH servers say something like `SSH-2.0-OpenSSH_8.9`,
  FTP servers say `220 ... ready`, web servers answer a request
  with `HTTP/1.1 200 OK`.
- **Service detection** — guessing which program is listening on
  an open port, from that banner or from the port number.

With `--banner`, the scanner opens a second, short connection to
each open port and reads its banner (first line only, 200 characters
at most). It guesses the service from the banner first — `SSH-`,
`HTTP/`, `FTP`, `SMTP`, `POP3`, `IMAP`, `MySQL`, `PostgreSQL`,
`Redis`, `RFB` (VNC) — and falls back to the port number when the
banner says nothing recognisable (port 22 is SSH, 80 is HTTP, 443
is HTTPS, 3306 is MySQL, and so on). When neither the banner nor
the port says anything I recognise, the service stays unknown
rather than guessed wrong.

Three details matter:

- Banner grabbing is **opt-in** (`--banner`) because it costs a
  short wait per open port, and the default scan should stay fast.
  `--banner-timeout` (default 1.0s) sets that wait separately from
  the connect timeout, so `--timing fast` (0.2s) does not starve
  the banners.
- Ports that speak TLS (443, 993, 995, 465) are never probed —
  their reply is handshake bytes, not a readable banner — so
  their service comes from the port number only.
- Plain-HTTP ports (80, 8080, 8000, …) stay silent until spoken
  to, so the grab sends a tiny `HEAD /` request first to coax a
  response out. Every other port is read passively, as SSH, FTP
  and SMTP greet on connect. A port that says nothing before the
  timeout simply gets no banner.

Example output:

```
Scan of 127.0.0.1 — 1 port(s) in 0.01s (137 ports/s):
   8080/tcp  OPEN    HTTP — HTTP/1.0 200 OK

1 open, 0 closed.
Open ports: 8080
```

## How the scan diff works

One sweep tells me what is open. Two sweeps tell me what **changed**,
and a port that opened since last time is usually the finding.
`--diff yesterday.json` compares this scan against a previous
`--json` report and prints the difference under the results:

```
Diff against previous scan (2026-12-29T10:00:00+00:00):
  New open ports: 8080
  Vanished open ports: 23
  Still open: 22, 443
  State changes: 23 open -> closed; 8080 closed -> open
```

Three rules keep the diff honest:

- A port only counts as **new** or **vanished** when it was scanned
  both times. An open port the previous sweep never checked is
  listed as open but not scanned last time, not proven new — and an
  open port this sweep did not check is not called vanished.
  Claiming either would invent a change the data does not show.
- **State changes** list every move on ports scanned both times, so
  a UDP port sliding from `closed` to `open|filtered` shows up even
  though it never confirmed open.
- The previous report must match this scan — same protocol, same
  resolved address — and that is checked before any port is touched.
  Diffing two different machines, or TCP against UDP, produces
  confident nonsense, so the tool exits `2` instead. A hostname and
  its pinned address still match, because the comparison uses the
  resolved address both reports record. Older reports still diff:
  one with no per-port results falls back to its open, closed and
  open-filtered lists, and one with no protocol field counts as TCP.

Run `--diff` together with `--json` and the new report carries the
diff inside it, so each day's report shows what changed that day.

## The JSON report

`--json PATH` writes a report file next to the text output:

```json
{
  "tool": "port-scanner",
  "version": "8.0.0",
  "target": "192.168.1.10",
  "resolved_address": "192.168.1.10",
  "address_family": "ipv4",
  "scanned_at": "2026-12-16T15:40:00+00:00",
  "protocol": "tcp",
  "ports_scanned": 100,
  "open_ports": [22, 80],
  "closed_ports": [7, 9, 13, "..."],
  "open_filtered_ports": [],
  "results": [
    {"port": 7, "protocol": "tcp", "state": "closed", "service": null, "banner": null},
    {"port": 22, "protocol": "tcp", "state": "open", "service": "SSH", "banner": "SSH-2.0-OpenSSH_8.9"}
  ],
  "elapsed_seconds": 0.42,
  "ports_per_second": 238.1,
  "timing": "normal",
  "threads": 50,
  "banner_grabbing": true
}
```

The report keeps everything the text output shows, plus the target
as given and as resolved, a UTC timestamp, the protocol, and the
timing settings the scan ran with — so the file stands on its own
later. A UDP report carries `"protocol": "udp"`, per-result
`"state": "open|filtered"` where a port stayed silent, and those
ports collected under `open_filtered_ports`. When
`--banner` ran, each result also carries its guessed service and
the banner text (`null` when unknown). If the file cannot be
written (for example the folder does not exist), the scan still
runs but the tool exits `2` with an error instead of `0`. When
`--diff` ran, the report also carries a `diff` object with the
previous scan's target, resolved address and time, the new,
vanished, still-open, newly scanned and no-longer-scanned open
ports, and every state change.

## Tests

```bash
python -m unittest discover -s tests -v
```

120 tests: port-spec parsing (including `top100` and `topudp`, their
spelling variants, and mixing them with other ports), the top-100
and top-UDP lists themselves, timing presets (values, overrides,
rejections), target authorisation (lab allowed, public refused
without the flag for TCP and UDP alike, unresolvable refused),
open/closed detection against a throwaway local server, threaded vs
sequential agreement, results staying in port order, JSON report
shape and round-trip for both protocols, service guessing (banner
keywords, banner beating the port table, TCP and UDP port fallbacks,
unknown staying unknown), banner grabbing (real banners, silent
servers, first-line-only, truncation, TLS ports never probed, the
HTTP probe), UDP states against a local echo server, a refused port
and a silent socket (open / closed / open|filtered), UDP probe
payloads, IPv6 lab targets (loopback, unique local and link local
allowed, public IPv6 refused, a hostname answering with one lab and
one public address refused whole, address pinning, TCP/UDP/banner
over `::1`, the `address_family` report field), the scan diff (new,
vanished and still-open ports, unscanned ports never called new or
vanished, UDP state slides, old-report fallback to the port lists,
bad files and protocol or address mismatches refused before
scanning, the `diff` object in the JSON report, CLI and demo diffs),
and CLI exit codes
(including `--json` with a bad path, `--banner-timeout` and
`--udp-retries` rejections, and `--udp --banner` refused). All
network activity in the tests is against `127.0.0.1` and `::1` only.

## Roadmap

- **v1** — basic TCP connect scan of a target + port range, lab
  targets only, prints open/closed.
- **v2** — service detection: banner grabbing, guess the service on
  open ports. Skipped during the Nov 13–19 pause — built as v5
  instead (this release).
- **v3** — speed: threaded scanning + timing options
  (`--timing` presets, `--threads`, scan rate in the report).
- **v4** — output: a `--json` report file, and the default scan is
  now the top 100 most commonly open ports (`--ports top100`,
  nmap frequency ranking) instead of 1–1024.
- **v5** — service detection: `--banner` grabs the greeting each
  open port sends and guesses the service (banner keywords first,
  port number as fallback); TLS ports are never probed, HTTP ports
  get a tiny `HEAD` probe; the JSON report carries `service` and
  `banner` per result.
- **v6** — UDP scanning: `--udp` probes the 20 common
  UDP ports by default (`topudp`), with real DNS/NTP probes on 53
  and 123, `--udp-retries` for lost probes, honest open / closed /
  open|filtered states, UDP service guesses, and `protocol` +
  `open_filtered_ports` in the JSON report.
- **v7** — IPv6 lab targets end to end: `::1`,
  `fc00::/7` unique local and `fe80::/10` link local (zone ids kept)
  across TCP, UDP and banner grabbing; hostnames resolve once,
  every answer must be a lab address, and the scan is pinned to the
  checked address; `--demo --ipv6`; `address_family` in the JSON
  report.
- **v8 (this release)** — scan diff: `--diff` compares a sweep
  against a previous JSON report (new, vanished and still-open
  ports, every state change), refuses mismatched protocol or
  address before scanning, never calls an unscanned port new or
  vanished, and stores the diff in the new report when `--json`
  runs too.
- **v9+** — e.g. a second offensive lab tool (directory fuzzer
  against a local test server), or a watched-ports list that flags
  a port I never expect to see open on my lab boxes.
