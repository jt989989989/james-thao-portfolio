# Recon Scanner

**How to run it:** [jump to the steps](#how-to-run-it)

I built this passive recon CLI for my bug bounty and security work, as the
first step of a hunt before any active probing. Given a domain, it:

1. **Finds subdomains** from Certificate Transparency, via crt.sh.
   Certificates are public records, so this only reads data that is
   already published.
2. **Checks DNS liveness** for each subdomain (does it resolve?).
3. **Grades security headers + TLS** on the main domain — one normal
   HTTPS request, graded like a report card (A–F).
4. **Checks email authentication** — public DNS TXT lookups for SPF and
   DMARC, graded missing / weak / ok / strong with plain findings, so I
   can see at a glance whether anyone can spoof mail from the domain.

Version 2.0.0 added the SPF/DMARC check and the `--email-only` mode.

Python 3.10+, standard library only. No dependencies to install, and
nothing is sent anywhere except the public requests above (crt.sh, one
HTTPS request, and ordinary DNS questions to a resolver).

## How to run it

```bash
# Full recon on a domain
python recon_scanner.py example.com

# Machine-readable output
python recon_scanner.py example.com --json

# Subdomains + DNS only (skip the headers/TLS and email checks)
python recon_scanner.py example.com --subdomains-only

# Email authentication only (SPF/DMARC spoofing check)
python recon_scanner.py example.com --email-only

# Offline demo — no network needed, uses the saved samples
python recon_scanner.py --demo
```

Demo output (from the saved samples) finds 6 subdomains of `example.com`,
grades its headers D (3 of 6 present: HSTS, X-Frame-Options, and
X-Content-Type-Options are there; Content-Security-Policy,
Referrer-Policy, and Permissions-Policy are missing), and grades its
fictional SPF `~all` and DMARC `p=quarantine; pct=50` records ok, with a
finding that the DMARC policy only covers half of failing mail.

## What each check means

| Check | What it tells you |
|---|---|
| Subdomains (crt.sh) | Every name on a public certificate for the domain — the attack surface you can see from the outside. |
| DNS liveness | Which of those subdomains actually resolve. Dead ones are usually not worth your time; live ones are where you look next. |
| Strict-Transport-Security | Forces HTTPS, blocking downgrade attacks. |
| Content-Security-Policy | Limits where scripts can load from, blocking XSS. |
| X-Frame-Options | Stops the site being embedded in an iframe (clickjacking). |
| X-Content-Type-Options | Stops browsers guessing content types (MIME sniffing). |
| Referrer-Policy | Controls how much URL information leaks to other sites. |
| Permissions-Policy | Restricts powerful browser features like camera and microphone. |
| TLS version | TLS 1.2 or 1.3 is expected; anything older is weak. |
| SPF | Which servers may send mail for the domain. `-all` (hard fail) is strong, `~all` (softfail) is ok, `?all` / `+all` / no record leaves spoofing open. More than one SPF record is a permanent error, and over 10 DNS-lookup mechanisms breaks the RFC 7208 limit. |
| DMARC | What receivers should do with mail that fails authentication. `p=reject` is strong, `p=quarantine` sends it to spam, `p=none` only watches. `pct` under 100 means the policy covers only part of failing mail; no `rua` address means the owner never sees spoofing reports. |

Plain words for the email terms: **SPF** is the list of servers allowed
to send mail using the domain name. **DMARC** is the instruction for
what to do when a message claims to be from the domain but does not
match that list (or its DKIM signature). **Softfail** (`~all`) means
"probably not us, be suspicious"; **hard fail** (`-all`) means "not us,
refuse it". A failed DNS lookup is reported as status unknown, never as
a missing record, because no answer is not proof of no record.

## Tests

```bash
python -m unittest discover -s tests -v
```

25 tests. All run offline against the saved samples (including SPF/DMARC
grading, a hand built DNS response packet for the TXT parser, and the
lookup-error-is-not-missing rule), except one live smoke test against
`example.com` that skips itself when the network is unavailable.

## Scope — read this first

Passive recon only. This tool reads public Certificate Transparency data,
public DNS TXT records, and makes normal HTTP requests — it does not port scan, brute-force
directories, exploit anything, or log in anywhere. Only use it on domains
you own or that are in scope for a bug bounty program with a safe harbor.
Out-of-scope testing is not covered by any program's safe harbor and can
be illegal.

## Notes

- All sample data is fictional: the sample crt.sh response is a small
  hand-made example for `example.com`, not a real certificate dump.
- This is a portfolio demo. It does not claim production use at any
  employer.
