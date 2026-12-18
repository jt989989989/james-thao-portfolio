#!/usr/bin/env python3
"""Passive Recon Scanner — my first step recon tool for bug bounty and security work.

Given a domain, this tool does three passive things:

1. Subdomain enumeration from Certificate Transparency, via crt.sh.
   Certificates are public records, so this only reads data that is
   already published — it never probes the target directly.
2. DNS liveness check for each subdomain (does it resolve?).
3. Security headers + TLS check on the main domain — one normal HTTPS
   request, graded like a report card.
4. Email authentication check — public DNS TXT lookups for SPF (who may
   send mail for the domain) and DMARC (what receivers should do with
   mail that fails), graded with plain findings.

This is a *passive* tool: no port scanning, no directory brute-forcing,
no exploitation, no login attempts. Only use it on domains you own or
that are in scope for a bug bounty program with a safe harbor.

Usage:
    python recon_scanner.py example.com
    python recon_scanner.py example.com --json
    python recon_scanner.py example.com --subdomains-only
    python recon_scanner.py example.com --email-only
    python recon_scanner.py --demo        # offline demo from samples/
"""

import argparse
import json
import re
import secrets
import socket
import struct
import ssl
import sys
import urllib.error
import urllib.request
from pathlib import Path

CRT_SH_URL = "https://crt.sh/?q=%.{domain}&output=json"
VERSION = "2.0.0"
USER_AGENT = f"ReconScanner/{VERSION} (passive recon; bug-bounty research)"

# header name -> (display name, why it matters)
GRADED_HEADERS = {
    "strict-transport-security": (
        "Strict-Transport-Security",
        "Forces browsers to use HTTPS, blocking downgrade attacks.",
    ),
    "content-security-policy": (
        "Content-Security-Policy",
        "Limits where scripts and content can load from, blocking XSS.",
    ),
    "x-frame-options": (
        "X-Frame-Options",
        "Stops the site being embedded in an iframe (clickjacking).",
    ),
    "x-content-type-options": (
        "X-Content-Type-Options",
        "Stops browsers guessing content types (MIME sniffing).",
    ),
    "referrer-policy": (
        "Referrer-Policy",
        "Controls how much URL information leaks to other sites.",
    ),
    "permissions-policy": (
        "Permissions-Policy",
        "Restricts powerful browser features like camera and microphone.",
    ),
}

# Grade thresholds: how many of the 6 headers are present.
GRADE_MAP = [(6, "A"), (5, "B"), (4, "C"), (3, "D")]

DOMAIN_RE = re.compile(r"^(?!-)[A-Za-z0-9-]{1,63}(?<!-)(\.[A-Za-z0-9-]{1,63})+$")


def clean_domain(raw):
    """Strip a scheme, path, port, or trailing dot from user input."""
    domain = raw.strip().lower()
    for prefix in ("https://", "http://"):
        if domain.startswith(prefix):
            domain = domain[len(prefix):]
    domain = domain.split("/")[0].split(":")[0].rstrip(".")
    if domain.startswith("www."):
        domain = domain[4:]
    return domain


def valid_domain(domain):
    """True for a plausible domain name (labels, dots, no IP, no garbage)."""
    return bool(DOMAIN_RE.match(domain))


def parse_crtsh_response(entries, domain):
    """Extract a sorted, deduped list of subdomains from crt.sh JSON.

    crt.sh returns a list of certificate records; each has a
    ``name_value`` field that can hold several names separated by
    newlines, sometimes with a ``*.`` wildcard prefix. Only names that
    are the domain itself or a subdomain of it are kept.
    """
    found = set()
    domain = domain.lower()
    for entry in entries or []:
        name_value = entry.get("name_value") or ""
        for name in name_value.splitlines():
            name = name.strip().lower().lstrip("*.")
            if not name:
                continue
            if name == domain or name.endswith("." + domain):
                found.add(name)
    return sorted(found)


def fetch_crtsh(domain, timeout=30):
    """Query crt.sh for certificates issued for %.domain. Returns a list."""
    url = CRT_SH_URL.format(domain=domain)
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8", "replace"))


def check_dns(hostname, timeout=5):
    """Resolve a hostname. Returns a sorted list of IPs, or []."""
    try:
        socket.setdefaulttimeout(timeout)
        infos = socket.getaddrinfo(hostname, 443, proto=socket.IPPROTO_TCP)
    except (socket.gaierror, socket.timeout, OSError):
        return []
    return sorted({info[4][0] for info in infos})


def fetch_headers(domain, timeout=15):
    """One HTTPS request to the main domain.

    Returns (headers_dict, tls_version). Headers are lowercased keys.
    Tries a HEAD request first, falls back to GET.
    """
    context = ssl.create_default_context()
    tls_version = None
    headers = {}
    for method in ("HEAD", "GET"):
        try:
            request = urllib.request.Request(
                "https://" + domain,
                method=method,
                headers={"User-Agent": USER_AGENT},
            )
            with urllib.request.urlopen(
                request, timeout=timeout, context=context
            ) as response:
                headers = {k.lower(): v for k, v in response.headers.items()}
                # Re-open a raw TLS connection to read the negotiated version.
                with socket.create_connection(
                    (domain, 443), timeout=timeout
                ) as sock:
                    with context.wrap_socket(
                        sock, server_hostname=domain
                    ) as tls_sock:
                        tls_version = tls_sock.version()
            return headers, tls_version
        except Exception:
            continue
    return headers, tls_version


def grade_headers(headers):
    """Grade the 6 security headers. Returns (grade, score, detail dict)."""
    detail = {}
    present = 0
    for name, (display, why) in GRADED_HEADERS.items():
        value = headers.get(name)
        is_present = value is not None and value.strip() != ""
        if is_present:
            present += 1
        detail[name] = {
            "display": display,
            "present": is_present,
            "value": value if is_present else None,
            "why": why,
        }
    grade = "F"
    for minimum, letter in GRADE_MAP:
        if present >= minimum:
            grade = letter
            break
    return grade, present, detail


# --- Email authentication (SPF + DMARC) -----------------------------------
#
# Both records live in public DNS TXT records, so reading them is passive:
# one ordinary DNS question to a public resolver, nothing sent to the
# target. The evaluators below are pure functions over a list of TXT
# strings so they can be tested offline; fetch_txt_records is the only
# part that touches the network.

# SPF mechanisms that each cost a DNS lookup (RFC 7208 caps a check at 10).
SPF_LOOKUP_MECHANISMS = ("include", "a", "mx", "ptr", "exists", "redirect")


def evaluate_spf(txt_records):
    """Grade a domain's SPF record from its TXT records.

    Returns a dict: present, record, status, findings. Status is one of
    missing / weak / ok / strong. The qualifier on the final ``all``
    mechanism decides most of it: ``-all`` (hard fail) is strong,
    ``~all`` (softfail) is ok, and ``?all``, ``+all``, or no ``all`` at
    all leaves the door open, so those are weak.
    """
    records = [r.strip() for r in txt_records or []
               if r.strip().lower().startswith("v=spf1")]
    if not records:
        return {
            "present": False,
            "record": None,
            "status": "missing",
            "findings": [
                "No SPF record: nothing says which servers may send mail "
                "for this domain, so spoofed mail is harder to spot."
            ],
        }
    findings = []
    if len(records) > 1:
        findings.append(
            f"{len(records)} SPF records found. More than one is a "
            "permanent error (RFC 7208) and receivers may ignore SPF "
            "entirely; merge them into one record."
        )
    record = records[0]
    terms = record.split()[1:]  # drop the v=spf1 tag itself
    lookups = 0
    all_qualifier = None
    for term in terms:
        lowered = term.lower()
        qualifier = "+"
        if lowered[:1] in "+-~?":
            qualifier, lowered = lowered[0], lowered[1:]
        mechanism = re.split(r"[:=/]", lowered, maxsplit=1)[0]
        if mechanism in SPF_LOOKUP_MECHANISMS:
            lookups += 1
        if mechanism == "ptr":
            findings.append(
                "Uses the ptr mechanism, which RFC 7208 says not to use: "
                "it is slow and unreliable."
            )
        if mechanism == "all":
            all_qualifier = qualifier
    if lookups > 10:
        findings.append(
            f"{lookups} DNS-lookup mechanisms in this record alone; RFC "
            "7208 caps an SPF check at 10 lookups (nested includes count "
            "too and are not counted here), so receivers may give up."
        )
    if len(records) > 1:
        status = "weak"
    elif all_qualifier == "-":
        status = "strong"
        findings.append(
            "Ends in -all (hard fail): servers not listed are told flatly "
            "that they may not send for this domain."
        )
    elif all_qualifier == "~":
        status = "ok"
        findings.append(
            "Ends in ~all (softfail): unlisted servers are suspicious but "
            "not flatly rejected. -all is the stronger setting once every "
            "real sender is listed."
        )
    elif all_qualifier == "+":
        status = "weak"
        findings.append(
            "Ends in +all: that says ANY server may send mail for this "
            "domain, which defeats the point of SPF."
        )
    elif all_qualifier == "?":
        status = "weak"
        findings.append(
            "Ends in ?all (neutral): the record takes no position on "
            "unlisted servers, so it stops nothing."
        )
    else:
        status = "weak"
        findings.append(
            "No all mechanism at the end, so unlisted servers get a "
            "neutral result by default. End the record with ~all or -all."
        )
    return {
        "present": True,
        "record": record,
        "status": status,
        "findings": findings,
    }


def evaluate_dmarc(txt_records):
    """Grade a domain's DMARC record from the TXT records at _dmarc.<domain>.

    Status is missing / weak / ok / strong, decided by the policy tag:
    p=reject is strong, p=quarantine is ok, and p=none only watches, so
    spoofed mail still lands in inboxes and that is weak.
    """
    records = [r.strip() for r in txt_records or []
               if r.strip().lower().startswith("v=dmarc1")]
    if not records:
        return {
            "present": False,
            "record": None,
            "status": "missing",
            "findings": [
                "No DMARC record: receivers get no instruction for mail "
                "that fails SPF/DKIM, and the domain owner gets no "
                "reports about who is sending as them."
            ],
        }
    findings = []
    if len(records) > 1:
        findings.append(
            f"{len(records)} DMARC records found; receivers may ignore "
            "DMARC entirely when there is more than one. Keep exactly one."
        )
    record = records[0]
    tags = {}
    for part in record.split(";"):
        if "=" in part:
            key, value = part.split("=", 1)
            tags[key.strip().lower()] = value.strip().lower()
    policy = tags.get("p")
    if policy == "reject":
        status = "strong"
        findings.append(
            "p=reject: receivers are told to refuse mail that fails "
            "authentication. This is the setting that actually stops "
            "spoofing."
        )
    elif policy == "quarantine":
        status = "ok"
        findings.append(
            "p=quarantine: failing mail goes to spam/junk rather than "
            "being refused. p=reject is stronger once reports look clean."
        )
    elif policy == "none":
        status = "weak"
        findings.append(
            "p=none is monitoring only: reports are collected, but "
            "spoofed mail is still delivered. Fine while setting up, "
            "weak as a resting state."
        )
    else:
        status = "weak"
        findings.append(
            "No valid p= policy tag (none, quarantine, or reject), so "
            "receivers have no instruction to follow."
        )
    if len(records) > 1:
        status = "weak"
    pct = tags.get("pct")
    if pct is not None:
        try:
            pct_value = int(pct)
        except ValueError:
            pct_value = None
            findings.append(f"pct={pct} is not a number, so receivers "
                            "may ignore the record.")
        if pct_value is not None and pct_value < 100:
            findings.append(
                f"pct={pct_value}: the policy only applies to "
                f"{pct_value}% of failing mail; the rest is treated as "
                "p=none. Raise it to 100 when ready."
            )
    if "rua" not in tags:
        findings.append(
            "No rua reporting address, so the owner never sees aggregate "
            "reports of who is sending mail as this domain."
        )
    return {
        "present": True,
        "record": record,
        "status": status,
        "findings": findings,
    }


def _system_resolver():
    """First nameserver from /etc/resolv.conf, else a public resolver."""
    try:
        with open("/etc/resolv.conf", encoding="utf-8") as handle:
            for line in handle:
                parts = line.split()
                if len(parts) >= 2 and parts[0] == "nameserver":
                    return parts[1]
    except OSError:
        pass
    return "8.8.8.8"


def _build_txt_query(name, query_id):
    """One DNS question packet asking for TXT records of ``name``."""
    header = struct.pack(">HHHHHH", query_id, 0x0100, 1, 0, 0, 0)
    question = b""
    for label in name.rstrip(".").split("."):
        encoded = label.encode("ascii")
        question += bytes([len(encoded)]) + encoded
    question += b"\x00" + struct.pack(">HH", 16, 1)  # QTYPE TXT, QCLASS IN
    return header + question


def _skip_dns_name(packet, offset):
    """Offset just past a possibly compressed DNS name at ``offset``."""
    while True:
        length = packet[offset]
        if length == 0:
            return offset + 1
        if length & 0xC0 == 0xC0:  # compression pointer, always last
            return offset + 2
        offset += 1 + length


def parse_txt_response(packet, query_id):
    """TXT strings from a DNS response packet ([] if it is not our answer)."""
    if len(packet) < 12:
        return []
    resp_id, _flags, qdcount, ancount, _ns, _ar = struct.unpack(
        ">HHHHHH", packet[:12])
    if resp_id != query_id:
        return []
    offset = 12
    try:
        for _ in range(qdcount):
            offset = _skip_dns_name(packet, offset) + 4
        records = []
        for _ in range(ancount):
            offset = _skip_dns_name(packet, offset)
            rtype, _rclass, _ttl, rdlength = struct.unpack(
                ">HHIH", packet[offset:offset + 10])
            offset += 10
            rdata = packet[offset:offset + rdlength]
            offset += rdlength
            if rtype != 16:  # not TXT (a CNAME in the chain, say)
                continue
            strings = []
            pos = 0
            while pos < len(rdata):
                size = rdata[pos]
                strings.append(rdata[pos + 1:pos + 1 + size])
                pos += 1 + size
            records.append(b"".join(strings).decode("utf-8", "replace"))
        return records
    except (IndexError, struct.error):
        return []


def fetch_txt_records(name, timeout=5, resolver=None):
    """TXT records for ``name`` via one UDP DNS question.

    Returns (records, error). On failure records is [] and error says
    why, because a failed lookup is not proof that no record exists.
    """
    resolver = resolver or _system_resolver()
    query_id = secrets.randbits(16)
    packet = _build_txt_query(name, query_id)
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.settimeout(timeout)
            sock.sendto(packet, (resolver, 53))
            response, _addr = sock.recvfrom(4096)
    except OSError as exc:
        return [], f"DNS lookup for {name} failed: {exc}"
    return parse_txt_response(response, query_id), None


def check_email_auth(domain, txt_fetcher=fetch_txt_records):
    """SPF + DMARC for a domain, using ``txt_fetcher`` for the lookups."""
    spf_records, spf_error = txt_fetcher(domain)
    dmarc_records, dmarc_error = txt_fetcher("_dmarc." + domain)
    spf = evaluate_spf(spf_records)
    dmarc = evaluate_dmarc(dmarc_records)
    for result, error in ((spf, spf_error), (dmarc, dmarc_error)):
        if error:
            result["status"] = "error"
            result["findings"] = [error + " Status unknown, not missing."]
    return {"spf": spf, "dmarc": dmarc}


def build_report(domain, subdomains, headers, tls_version, dns_skipped=False,
                 headers_checked=True, email_auth=None, email_checked=None):
    """Assemble the full report dict from the gathered pieces."""
    if email_checked is None:
        email_checked = email_auth is not None
    sub_list = []
    live_count = 0
    for name in subdomains:
        if dns_skipped:
            sub_list.append({"name": name, "live": None, "ips": []})
        else:
            ips = check_dns(name)
            if ips:
                live_count += 1
            sub_list.append({"name": name, "live": bool(ips), "ips": ips})
    if headers_checked:
        grade, present, detail = grade_headers(headers)
        tls_ok = tls_version in ("TLSv1.2", "TLSv1.3")
        score = f"{present}/{len(GRADED_HEADERS)}"
    else:
        grade, score, detail, tls_ok = None, None, {}, None
    return {
        "domain": domain,
        "subdomains": sub_list,
        "subdomain_count": len(sub_list),
        "live_count": live_count,
        "dns_checked": not dns_skipped,
        "headers": detail,
        "headers_checked": headers_checked,
        "headers_grade": grade,
        "headers_score": score,
        "tls_version": tls_version,
        "tls_ok": tls_ok,
        "email_auth": email_auth if email_checked else None,
        "email_checked": email_checked,
    }


def format_text(report):
    """Render the report as a readable text report."""
    lines = []
    lines.append(f"Passive recon report for {report['domain']}")
    lines.append("=" * (len(lines[0])))
    lines.append("")
    if not report["headers_checked"] and report.get("email_checked"):
        lines.append("Subdomains: skipped (--email-only)")
    elif report["dns_checked"]:
        lines.append(
            f"Subdomains found: {report['subdomain_count']} "
            f"({report['live_count']} live)"
        )
    else:
        lines.append(
            f"Subdomains found: {report['subdomain_count']} "
            "[DNS check skipped]"
        )
    for sub in report["subdomains"]:
        if not report["dns_checked"]:
            status = "dns not checked"
        elif sub["live"]:
            status = "live — " + ", ".join(sub["ips"])
        else:
            status = "does not resolve"
        lines.append(f"  - {sub['name']} ({status})")
    lines.append("")
    if not report["headers_checked"]:
        reason = "--email-only" if report.get("email_checked") else "--subdomains-only"
        lines.append(f"Security headers: skipped ({reason})")
        lines.append("")
        lines.append(f"TLS: skipped ({reason})")
        lines.extend(_format_email_auth(report))
        return "\n".join(lines)
    lines.append(
        f"Security headers: grade {report['headers_grade']} "
        f"({report['headers_score']} present)"
    )
    for name, info in report["headers"].items():
        mark = "OK " if info["present"] else "MISS"
        value = f" — {info['value']}" if info["present"] else ""
        lines.append(f"  [{mark}] {info['display']}{value}")
        if not info["present"]:
            lines.append(f"         {info['why']}")
    lines.append("")
    tls = report["tls_version"] or "unknown"
    tls_mark = "OK " if report["tls_ok"] else "WARN"
    lines.append(f"TLS: [{tls_mark}] {tls}")
    if not report["tls_ok"] and report["tls_version"]:
        lines.append("       TLS 1.2 or 1.3 is expected; older versions are weak.")
    lines.extend(_format_email_auth(report))
    return "\n".join(lines)


def _format_email_auth(report):
    """Text lines for the SPF/DMARC section (empty when not checked)."""
    if not report.get("email_checked"):
        return ["", "Email authentication (SPF/DMARC): skipped"]
    auth = report.get("email_auth") or {}
    lines = ["", "Email authentication (SPF/DMARC):"]
    for key, label in (("spf", "SPF"), ("dmarc", "DMARC")):
        info = auth.get(key) or {}
        status = (info.get("status") or "unknown").upper()
        lines.append(f"  [{status}] {label}")
        if info.get("record"):
            lines.append(f"         {info['record']}")
        for finding in info.get("findings", []):
            lines.append(f"         {finding}")
    return lines


def run_demo():
    """Offline demo: parse the saved crt.sh sample and grade the saved headers."""
    base = Path(__file__).resolve().parent
    with open(base / "samples" / "sample_crtsh.json", encoding="utf-8") as f:
        entries = json.load(f)
    with open(base / "samples" / "sample_headers.json", encoding="utf-8") as f:
        sample = json.load(f)
    domain = sample["domain"]
    subdomains = parse_crtsh_response(entries, domain)
    headers = {k.lower(): v for k, v in sample["headers"].items()}
    with open(base / "samples" / "sample_email_auth.json", encoding="utf-8") as f:
        email_sample = json.load(f)
    email_auth = {
        "spf": evaluate_spf(email_sample.get("spf_txt", [])),
        "dmarc": evaluate_dmarc(email_sample.get("dmarc_txt", [])),
    }
    return build_report(
        domain, subdomains, headers, sample.get("tls_version"),
        dns_skipped=True, email_auth=email_auth,
    )


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Passive recon scanner — subdomains (crt.sh), DNS liveness, "
        "and security headers / TLS for a domain you own or that is in scope."
    )
    parser.add_argument("domain", nargs="?", help="Domain to recon, e.g. example.com")
    parser.add_argument("--json", action="store_true", help="Machine-readable JSON output")
    parser.add_argument(
        "--subdomains-only",
        action="store_true",
        help="Only list subdomains and DNS liveness; skip the headers/TLS check",
    )
    parser.add_argument(
        "--email-only",
        action="store_true",
        help="Only check SPF/DMARC email authentication; skip crt.sh, "
        "DNS liveness, and the headers/TLS check",
    )
    parser.add_argument(
        "--demo",
        action="store_true",
        help="Offline demo using the saved samples (no network needed)",
    )
    args = parser.parse_args(argv)

    if args.demo:
        report = run_demo()
    else:
        if not args.domain:
            parser.error("a domain is required unless --demo is used")
        domain = clean_domain(args.domain)
        if not valid_domain(domain):
            print(f"error: '{args.domain}' does not look like a valid domain", file=sys.stderr)
            return 2
        if args.email_only:
            report = build_report(
                domain, [], {}, None, dns_skipped=True,
                headers_checked=False,
                email_auth=check_email_auth(domain),
            )
            if args.json:
                print(json.dumps(report, indent=2))
            else:
                print(format_text(report))
            return 0
        try:
            entries = fetch_crtsh(domain)
        except (urllib.error.URLError, socket.timeout, OSError) as exc:
            print(f"error: could not reach crt.sh: {exc}", file=sys.stderr)
            return 1
        subdomains = parse_crtsh_response(entries, domain)
        headers, tls_version = ({}, None)
        headers_checked = not args.subdomains_only
        if headers_checked:
            headers, tls_version = fetch_headers(domain)
        email_auth = check_email_auth(domain) if headers_checked else None
        report = build_report(
            domain, subdomains, headers, tls_version,
            headers_checked=headers_checked,
            email_auth=email_auth, email_checked=headers_checked,
        )

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print(format_text(report))
    return 0


if __name__ == "__main__":
    sys.exit(main())
