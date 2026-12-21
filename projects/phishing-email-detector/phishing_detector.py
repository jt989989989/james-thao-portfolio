#!/usr/bin/env python3
"""Phishing Email Detector — my local, offline email phishing classifier.

Scores an email as LEGITIMATE / SUSPICIOUS / PHISHING and explains why.

How it works
------------
Two layers, both running entirely on your machine (no network, no API key,
no data leaves the device):

1. A small Naive Bayes word model, trained at start-up on built-in
   fictional sample emails (10 phishing, 10 legitimate). It returns a
   phishing probability from the words in the message.
2. Rule-based signals a word model alone would miss: urgent or threatening
   language, credential / payment requests, a Reply-To address that does
   not match the sender, links whose shown text differs from their real
   destination, URL shorteners and IP-literal hosts, and risky attachments.

   v2 adds three more layers: lookalike-domain (typosquatting) detection
   against a list of well-known brands, deeper suspicious-URL checks
   (punycode, the @ trick, percent-encoded hosts, per-link instead of
   first-link-only), and attachment-risk checks (double extensions,
   macro-enabled Office files, script files, password-protected files).

The final 0-100 score blends the two layers 50/50. Verdict bands:
0-39 LEGITIMATE, 40-69 SUSPICIOUS, 70-100 PHISHING.

Usage
-----
    python phishing_detector.py <email-file.txt>
    python phishing_detector.py --demo          # score every built-in sample
    python phishing_detector.py --sample phishing_01_account_locked
    python phishing_detector.py email.txt --json
    python phishing_detector.py --model-info

    # v4 — header analysis + HTML parsing happen automatically: SPF /
    # DKIM / DMARC verdicts in Authentication-Results, Return-Path and
    # Message-ID domain mismatches, and HTML tricks (hidden text,
    # password forms, scripts, meta refresh) all score as signals.

    # v3 — train on your own labeled examples and measure accuracy:
    python phishing_detector.py --train my_emails --evaluate testset
    python phishing_detector.py --train my_emails --save-model my_model.json
    python phishing_detector.py --load-model my_model.json --evaluate testset

A labeled folder holds two subfolders, phishing/ and legit/, each full of
plain-text email files in the same format as the samples. Training ADDS
your examples to the built-in corpus; --load-model replaces it.

Email files are plain text with simple headers (From / Reply-To / Subject /
Date), a blank line, then the body. Attachment lines look like
"Attachment: invoice.zip (184 KB)".

Safety note
-----------
This is a portfolio demo and a learning tool. The built-in training data and
samples are fictional (brands like Northbank and CloudDesk, .example
domains). It is not a substitute for a real email security gateway — a
low score never proves an email is safe, and a high score is a reason to
stop and check through a known-good channel, not proof of a crime.
"""

from __future__ import annotations

import argparse
import json
import math
import re
import sys
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

VERSION = "4.0.0"

# ---------------------------------------------------------------------------
# Built-in training corpus (fictional emails only — no real mail, no personal data)
# ---------------------------------------------------------------------------

PHISHING_TRAINING = [
    "URGENT: Your account will be suspended within 24 hours. Verify your "
    "password immediately by clicking the link below or you will lose access.",
    "Congratulations! You have won a $1,000 gift card. Claim your prize now "
    "before it expires. Pay only a small shipping fee with your credit card.",
    "Your payment failed. Update your billing details and credit card number "
    "now to avoid service interruption. Confirm your account immediately.",
    "Dear Customer, unusual activity detected on your account. Your account "
    "has been locked for your security. Sign in here to restore access now.",
    "Action required: your mailbox is almost full. Click here to verify your "
    "login credentials and increase your storage, otherwise your email will "
    "be disabled today.",
    "You have received a secure document. Download the attachment and enter "
    "your password to view it. This link expires in 2 hours, act now.",
    "Your package could not be delivered. Pay the customs fee now using the "
    "link below or your parcel will be returned. Urgent, do not delay.",
    "Final warning: your subscription will be cancelled today unless you "
    "confirm your payment information. Update now to keep your account.",
    "We detected a login attempt from an unknown device. If this was not "
    "you, verify your identity immediately by entering your password here.",
    "Your refund of $450 is ready. Confirm your bank account details now to "
    "receive the money. This offer expires tonight, claim it immediately.",
]

LEGIT_TRAINING = [
    "Hi Alex, thanks for your order. Your parcel shipped this morning and "
    "should arrive Thursday. You can track it from your account on our site.",
    "Team, a reminder that our weekly planning meeting is Tuesday at 10am "
    "in room 3. Please bring your updates and any blockers to discuss.",
    "Hello, your monthly statement is ready. Sign in through our app or "
    "website as usual if you would like to review it. No action is needed.",
    "Welcome to the newsletter. This month we cover the new dashboard, a "
    "guide to keyboard shortcuts, and a look at what is coming next.",
    "Hi Sam, great to meet you yesterday. As promised, here is the slide "
    "deck from the talk and a link to the recording for the team.",
    "Your appointment is confirmed for Friday at 2pm with Dr. Patel at the "
    "Riverside clinic. Reply to this message if you need to reschedule.",
    "The build finished successfully and all tests passed. The release notes "
    "for version 2.4 are attached for review before we ship on Monday.",
    "Hi, just confirming our lunch on Saturday at noon at the cafe on Main "
    "Street. Let me know if anything changes. Looking forward to it.",
    "Your library book is due back next week. You can renew it online or at "
    "the front desk. Thank you for using the library.",
    "Quarterly report attached. Revenue grew 4 percent and churn fell "
    "slightly. We will walk through the numbers at the all-hands on Friday.",
]

# ---------------------------------------------------------------------------
# Signal word lists
# ---------------------------------------------------------------------------

URGENCY_PHRASES = [
    "urgent", "immediately", "act now", "within 24 hours", "expires today",
    "expires tonight", "expires in", "final warning", "suspended",
    "will be locked", "will be disabled", "will be cancelled", "do not delay",
    "last chance", "account will be closed", "lose access", "right now",
    "as soon as possible", "limited time",
]

CREDENTIAL_PHRASES = [
    "verify your password", "enter your password", "confirm your password",
    "update your password", "verify your account", "confirm your account",
    "verify your identity", "enter your login", "sign in here",
    "login credentials", "your password", "reset your password",
]

PAYMENT_PHRASES = [
    "credit card number", "card details", "payment information",
    "billing details", "bank account details", "pay the fee",
    "shipping fee", "customs fee", "confirm your payment",
    "update your billing", "payment failed",
]

PRIZE_PHRASES = [
    "you have won", "congratulations", "claim your prize", "free gift",
    "you won", "gift card", "lottery", "claim your reward", "free iphone",
    "selected as a winner",
]

GENERIC_GREETINGS = [
    "dear customer", "dear user", "dear valued customer", "dear account holder",
    "dear sir/madam", "hello customer", "attention user",
]

URL_SHORTENERS = {
    "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly",
    "cutt.ly", "shorte.st", "tiny.cc", "rb.gy", "shorturl.at",
}

RISKY_ATTACHMENT_EXTS = {
    ".exe", ".scr", ".bat", ".cmd", ".vbs", ".js", ".jar", ".msi", ".ps1",
    ".zip", ".rar", ".iso", ".lnk", ".hta", ".com", ".pif",
}

# Macro-enabled Office files — a classic malware carrier.
MACRO_ATTACHMENT_EXTS = {".docm", ".xlsm", ".pptm"}

# Harmless-looking extensions a double-extension file pretends to be.
DOCUMENT_EXTS = {
    ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt",
    ".jpg", ".png", ".gif", ".csv",
}

FREE_MAIL_DOMAINS = {
    "gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "proton.me",
    "protonmail.com", "icloud.com", "aol.com", "mail.com",
}

# Brands (fictional sample brands + well-known real ones) mapped to the
# domain they really use. Used for typosquat / lookalike detection: a
# sender or link host that is one or two letters off one of these, or that
# smuggles the brand name into an unrelated domain, gets flagged.
KNOWN_BRAND_DOMAINS = {
    # Fictional brands from the built-in samples.
    "northbank": "northbank.example",
    "clouddesk": "clouddesk.example",
    "shopsphere": "shopsphere.example",
    "parcelpost": "parcelpost.example",
    "riverside": "riverside.example",
    # Well-known real brands phishers impersonate most.
    "paypal": "paypal.com",
    "amazon": "amazon.com",
    "apple": "apple.com",
    "microsoft": "microsoft.com",
    "google": "google.com",
    "chase": "chase.com",
    "netflix": "netflix.com",
    "facebook": "facebook.com",
    "instagram": "instagram.com",
}

# Fictional brands used in the samples, mapped to their real domain fragment.
KNOWN_BRANDS = {
    "northbank": "northbank",
    "clouddesk": "clouddesk",
    "shopsphere": "shopsphere",
    "parcelpost": "parcelpost",
    "riverside clinic": "riverside",
}

STOPWORDS = {
    "the", "and", "for", "you", "your", "are", "with", "this", "that",
    "have", "has", "will", "our", "from", "not", "but", "all", "can",
    "was", "were", "been", "its", "they", "them", "their", "his", "her",
    "she", "him", "who", "what", "when", "where", "how", "why", "into",
    "about", "after", "before", "over", "under", "out", "now", "please",
}

TOKEN_RE = re.compile(r"[a-z][a-z0-9']{2,}")
URL_RE = re.compile(r"https?://[^\s<>\")\]]+")
MD_LINK_RE = re.compile(r"\[([^\]]+)\]\((https?://[^)\s]+)\)")
HTML_LINK_RE = re.compile(
    r'<a\s[^>]*href=["\'](https?://[^"\']+)["\'][^>]*>(.*?)</a>',
    re.IGNORECASE | re.DOTALL,
)
ATTACHMENT_RE = re.compile(
    r"attachment:\s*([^\s(]+\.[a-z0-9]+)", re.IGNORECASE
)
DOMAIN_LIKE_RE = re.compile(r"^[\w-]+(?:\.[\w-]+)+(?:/\S*)?$")
EMAIL_RE = re.compile(r"[\w.+-]+@([\w-]+(?:\.[\w-]+)+)")


# ---------------------------------------------------------------------------
# Email parsing
# ---------------------------------------------------------------------------

# ---------------------------------------------------------------------------
# v4 — header analysis + HTML parsing
# ---------------------------------------------------------------------------

AUTH_RE = re.compile(r"\b(spf|dkim|dmarc)\s*=\s*([a-z]+)", re.IGNORECASE)

# Inline styles that make text invisible to a reader but visible to a
# filter: the classic word-stuffing trick.
HIDDEN_STYLE_RE = re.compile(
    r"display\s*:\s*none|visibility\s*:\s*hidden|"
    r"font-size\s*:\s*0(?:px|pt)?\b|color\s*:\s*(?:#fff(?:fff)?|white)\b",
    re.IGNORECASE,
)


def parse_authentication(headers: dict) -> dict:
    """SPF / DKIM / DMARC verdicts from Authentication-Results.

    Returns e.g. {"spf": "fail", "dkim": "pass", "dmarc": "fail"}; a check
    the header does not mention is simply absent. I never invent a verdict
    for a missing header: a pasted sample without one proves nothing.
    """
    raw = headers.get("authentication-results", "")
    return {m.group(1).lower(): m.group(2).lower() for m in AUTH_RE.finditer(raw)}


class _EmailHTMLParser(HTMLParser):
    """Pull links, forms and hidden text out of an HTML email body.

    A real parser instead of regex: attributes in any order, nested tags
    inside link text, and entity decoding all come for free.
    """

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.links: list[dict] = []
        self.forms: list[dict] = []
        self.hidden_text: list[str] = []
        self.visible_text: list[str] = []
        self.has_script_or_iframe = False
        self.meta_refresh = ""
        self._link: dict | None = None
        self._form: dict | None = None
        self._hidden_depth = 0

    def handle_starttag(self, tag, attrs):
        attr = {k.lower(): (v or "") for k, v in attrs}
        if HIDDEN_STYLE_RE.search(attr.get("style", "")):
            self._hidden_depth += 1
            attr["_hidden"] = "1"
        if tag in ("script", "iframe"):
            self.has_script_or_iframe = True
        elif tag == "meta" and attr.get("http-equiv", "").lower() == "refresh":
            self.meta_refresh = attr.get("content", "")
        elif tag == "a" and attr.get("href", "").lower().startswith(("http://", "https://")):
            self._link = {"url": attr["href"], "text_parts": []}
        elif tag == "form":
            self._form = {"action": attr.get("action", ""), "has_password": False}
        elif tag == "input" and self._form is not None:
            if attr.get("type", "").lower() == "password":
                self._form["has_password"] = True
        self._last_attr = attr

    def handle_endtag(self, tag):
        if tag == "a" and self._link is not None:
            text = " ".join("".join(self._link["text_parts"]).split())
            self.links.append({"text": text or self._link["url"], "url": self._link["url"]})
            self._link = None
        elif tag == "form" and self._form is not None:
            self.forms.append(self._form)
            self._form = None
        # Hidden depth is approximate (void elements aside); a closing tag
        # for a block that opened hidden brings us back. Clamp at zero.
        if self._hidden_depth and tag in ("div", "span", "p", "font", "td"):
            self._hidden_depth -= 1

    def handle_data(self, data):
        text = data.strip()
        if not text:
            return
        if self._link is not None:
            self._link["text_parts"].append(data)
        if self._hidden_depth:
            self.hidden_text.append(text)
        else:
            self.visible_text.append(text)


def parse_html(body: str) -> dict:
    """HTML facts about a body; is_html False for plain text."""
    if not re.search(r"<(html|body|div|p|a|form|table|span)\b", body, re.IGNORECASE):
        return {"is_html": False, "forms": [], "hidden_text": [],
                "has_script_or_iframe": False, "meta_refresh": "",
                "links": [], "visible_text": ""}
    parser = _EmailHTMLParser()
    parser.feed(body)
    parser.close()
    if parser._form is not None:  # unclosed form still counts
        parser.forms.append(parser._form)
    return {
        "is_html": True,
        "forms": parser.forms,
        "hidden_text": parser.hidden_text,
        "has_script_or_iframe": parser.has_script_or_iframe,
        "meta_refresh": parser.meta_refresh,
        "links": parser.links,
        "visible_text": " ".join(parser.visible_text),
    }


def parse_email(text: str) -> dict:
    """Split a plain-text email into headers, body, links and attachments."""
    header_block, _, body = text.partition("\n\n")
    headers: dict[str, str] = {}
    last_key = ""
    for line in header_block.splitlines():
        if line[:1] in (" ", "\t") and last_key:
            # Folded header: a continuation line belongs to the last header.
            headers[last_key] += " " + line.strip()
        elif ":" in line:
            key, _, value = line.partition(":")
            last_key = key.strip().lower()
            headers[last_key] = value.strip()

    html = parse_html(body)
    links = list(html["links"])
    for match in MD_LINK_RE.finditer(body):
        links.append({"text": match.group(1).strip(), "url": match.group(2)})
    seen_urls = {link["url"] for link in links}
    for match in URL_RE.finditer(body):
        url = match.group(0).rstrip(".,;!")
        if url not in seen_urls:
            links.append({"text": url, "url": url})
            seen_urls.add(url)

    attachments = ATTACHMENT_RE.findall(body)

    sender = headers.get("from", "")
    reply_to = headers.get("reply-to", "")

    def domain_of(address: str) -> str:
        match = EMAIL_RE.search(address)
        return match.group(1).lower() if match else ""

    message_id = headers.get("message-id", "")
    message_id_match = re.search(r"@([\w-]+(?:\.[\w-]+)+)", message_id)

    # Visible HTML text joins the body so words split by tags still score;
    # hidden text stays out of the model and is its own signal.
    scored_body = body.strip()
    if html["is_html"] and html["visible_text"]:
        scored_body = f"{scored_body}\n{html['visible_text']}"

    return {
        "from": sender,
        "from_domain": domain_of(sender),
        "reply_to": reply_to,
        "reply_to_domain": domain_of(reply_to),
        "subject": headers.get("subject", ""),
        "date": headers.get("date", ""),
        "body": scored_body,
        "links": links,
        "attachments": attachments,
        "headers": headers,
        "authentication": parse_authentication(headers),
        "return_path_domain": domain_of(headers.get("return-path", "")),
        "message_id_domain": (
            message_id_match.group(1).lower() if message_id_match else ""
        ),
        "html": html,
    }


# ---------------------------------------------------------------------------
# Naive Bayes word model (trained on the built-in fictional corpus)
# ---------------------------------------------------------------------------

def tokenize(text: str) -> list[str]:
    return [t for t in TOKEN_RE.findall(text.lower()) if t not in STOPWORDS]


class WordModel:
    """Bernoulli-style Naive Bayes over words, Laplace-smoothed."""

    def __init__(self, phishing_texts: list[str], legit_texts: list[str]) -> None:
        self.phish_counts: Counter = Counter()
        self.legit_counts: Counter = Counter()
        for text in phishing_texts:
            self.phish_counts.update(set(tokenize(text)))
        for text in legit_texts:
            self.legit_counts.update(set(tokenize(text)))
        self.n_phish = len(phishing_texts)
        self.n_legit = len(legit_texts)
        self.vocab = set(self.phish_counts) | set(self.legit_counts)

    def phishing_probability(self, text: str) -> tuple[float, list[str]]:
        """Return (probability 0..1 the text is phishing, top phishing words)."""
        words = set(tokenize(text))
        log_odds = math.log(self.n_phish / self.n_legit)  # equal priors
        word_scores: dict[str, float] = {}
        for word in words & self.vocab:
            p_word_given_phish = (self.phish_counts[word] + 1) / (
                self.n_phish + 2
            )
            p_word_given_legit = (self.legit_counts[word] + 1) / (
                self.n_legit + 2
            )
            score = math.log(p_word_given_phish / p_word_given_legit)
            log_odds += score
            word_scores[word] = score
        probability = 1.0 / (1.0 + math.exp(-log_odds))
        top_words = sorted(word_scores, key=word_scores.get, reverse=True)[:5]
        top_words = [w for w in top_words if word_scores[w] > 0]
        return probability, top_words

    def to_dict(self) -> dict:
        """Plain-data form of the model, for saving as JSON."""
        return {
            "format": "phishing-detector-model",
            "version": 1,
            "n_phish": self.n_phish,
            "n_legit": self.n_legit,
            "phish_counts": dict(self.phish_counts),
            "legit_counts": dict(self.legit_counts),
        }

    @classmethod
    def from_dict(cls, data: dict) -> "WordModel":
        """Rebuild a model from to_dict() output. Raises ValueError on bad data."""
        if not isinstance(data, dict) or data.get("format") != "phishing-detector-model":
            raise ValueError("not a phishing-detector model file")
        model = cls.__new__(cls)
        try:
            model.n_phish = int(data["n_phish"])
            model.n_legit = int(data["n_legit"])
            model.phish_counts = Counter(
                {str(k): int(v) for k, v in data["phish_counts"].items()}
            )
            model.legit_counts = Counter(
                {str(k): int(v) for k, v in data["legit_counts"].items()}
            )
        except (KeyError, TypeError, ValueError) as exc:
            raise ValueError(f"model file is missing or malformed: {exc}") from exc
        if model.n_phish <= 0 or model.n_legit <= 0:
            raise ValueError("model file has no training emails")
        model.vocab = set(model.phish_counts) | set(model.legit_counts)
        return model

    def save(self, path: str | Path) -> None:
        """Write the model as JSON. Plain counts only — loading it later
        can never run code, unlike pickle."""
        Path(path).write_text(
            json.dumps(self.to_dict(), indent=2, sort_keys=True),
            encoding="utf-8",
        )

    @classmethod
    def load(cls, path: str | Path) -> "WordModel":
        """Load a model saved with save(). Raises FileNotFoundError or
        ValueError (bad JSON or wrong shape) — the caller turns those into
        a clear exit-2 message."""
        try:
            data = json.loads(Path(path).read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            raise ValueError(f"model file is not valid JSON: {exc}") from exc
        return cls.from_dict(data)


MODEL = WordModel(PHISHING_TRAINING, LEGIT_TRAINING)


# ---------------------------------------------------------------------------
# v3 — training on your own examples + accuracy reports
# ---------------------------------------------------------------------------

def load_labeled_dir(path: str | Path) -> dict[str, list[tuple[str, str]]]:
    """Load a labeled folder: phishing/*.txt + legit/*.txt.

    Returns {"phishing": [(name, text), ...], "legit": [(name, text), ...]}.
    Non-.txt files are ignored. Raises FileNotFoundError if the folder is
    missing, ValueError if a subfolder is missing or a side has no emails —
    training or evaluating on an empty side would silently lie about the
    result, so that fails loudly instead.
    """
    root = Path(path)
    if not root.is_dir():
        raise FileNotFoundError(f"no such folder: {path}")
    labeled: dict[str, list[tuple[str, str]]] = {}
    for label in ("phishing", "legit"):
        side = root / label
        if not side.is_dir():
            raise ValueError(
                f"{root} needs a {label}/ subfolder of labeled emails"
            )
        emails = [
            (file.stem, file.read_text(encoding="utf-8"))
            for file in sorted(side.glob("*.txt"))
        ]
        if not emails:
            raise ValueError(f"{side} has no .txt emails in it")
        labeled[label] = emails
    return labeled


def build_model(
    extra_phishing: list[str], extra_legit: list[str]
) -> WordModel:
    """A model trained on the built-in corpus PLUS your examples.

    Your examples are added, never a replacement: the built-in corpus is
    what keeps the model useful when you only have a few of your own.
    """
    return WordModel(
        PHISHING_TRAINING + list(extra_phishing),
        LEGIT_TRAINING + list(extra_legit),
    )


def compute_metrics(
    rows: list[dict],
) -> dict:
    """Precision / recall / F1 / accuracy from evaluated rows.

    Each row carries expected ("phishing"/"legit") and predicted_phishing
    (True only on a PHISHING verdict — SUSPICIOUS counts as a miss on both
    sides, which is the honest, conservative call). A zero denominator
    means the metric is undefined, reported as 0.0 rather than crashing.
    """
    tp = sum(1 for r in rows if r["expected"] == "phishing" and r["predicted_phishing"])
    fp = sum(1 for r in rows if r["expected"] == "legit" and r["predicted_phishing"])
    tn = sum(1 for r in rows if r["expected"] == "legit" and not r["predicted_phishing"])
    fn = sum(1 for r in rows if r["expected"] == "phishing" and not r["predicted_phishing"])
    total = len(rows)
    accuracy = (tp + tn) / total if total else 0.0
    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = (
        2 * precision * recall / (precision + recall)
        if (precision + recall)
        else 0.0
    )
    return {
        "total": total,
        "true_positives": tp,
        "false_positives": fp,
        "true_negatives": tn,
        "false_negatives": fn,
        "suspicious": sum(1 for r in rows if r["verdict"] == "SUSPICIOUS"),
        "accuracy": accuracy,
        "precision": precision,
        "recall": recall,
        "f1": f1,
    }


def evaluate(
    model: WordModel, labeled: dict[str, list[tuple[str, str]]]
) -> dict:
    """Score every labeled email with a model and report how it did.

    Returns {"rows": [...], "metrics": {...}}. A row holds the file name,
    the true label, the score, the verdict, and whether the call was right.
    """
    rows = []
    for label in ("phishing", "legit"):
        for name, text in labeled[label]:
            report = analyze(text, model=model)
            rows.append({
                "name": name,
                "expected": label,
                "score": report["score"],
                "verdict": report["verdict"],
                "predicted_phishing": report["verdict"] == "PHISHING",
                "correct": (
                    (label == "phishing" and report["verdict"] == "PHISHING")
                    or (label == "legit" and report["verdict"] == "LEGITIMATE")
                ),
            })
    return {"rows": rows, "metrics": compute_metrics(rows)}


def format_evaluation(result: dict) -> str:
    """Plain-text accuracy report: confusion matrix, metrics, misses."""
    metrics = result["metrics"]
    lines = [
        "Accuracy report",
        "",
        "Confusion matrix (predicted PHISHING = score 70+):",
        f"  Real phishing, called phishing:     {metrics['true_positives']:>3}  (caught)",
        f"  Real phishing, missed:              {metrics['false_negatives']:>3}  (slipped through)",
        f"  Real legit, called phishing:        {metrics['false_positives']:>3}  (false alarms)",
        f"  Real legit, called legit:           {metrics['true_negatives']:>3}  (rightly cleared)",
        "",
        f"  Accuracy:  {metrics['accuracy'] * 100:5.1f}%  — of all emails, how many I got right",
        f"  Precision: {metrics['precision'] * 100:5.1f}%  — of the emails I called phishing, how many really were",
        f"  Recall:    {metrics['recall'] * 100:5.1f}%  — of the real phishing emails, how many I caught",
        f"  F1 score:  {metrics['f1'] * 100:5.1f}%  — precision and recall combined",
        f"  In the SUSPICIOUS band (40-69, counted as a miss): {metrics['suspicious']}",
        "",
        "Per email:",
    ]
    for row in result["rows"]:
        mark = "OK  " if row["correct"] else "MISS"
        lines.append(
            f"  {mark}  {row['name']:<38} expected {row['expected']:<8} "
            f"{row['score']:>3}/100 {row['verdict']}"
        )
    misses = [r for r in result["rows"] if not r["correct"]]
    if misses:
        lines.append("")
        lines.append("Misses to look at (train on more emails like these, or check the rules):")
        for row in misses:
            lines.append(
                f"  • {row['name']} — expected {row['expected']}, "
                f"scored {row['score']}/100 ({row['verdict']})"
            )
    return "\n".join(lines)


# ---------------------------------------------------------------------------
# Rule-based signals
# ---------------------------------------------------------------------------

def _find_phrases(text: str, phrases: list[str]) -> list[str]:
    lowered = text.lower()
    return [phrase for phrase in phrases if phrase in lowered]


def _domain_of_url(url: str) -> str:
    try:
        return urlparse(url).netloc.lower().split(":")[0]
    except ValueError:
        return ""


def _is_ip_host(host: str) -> bool:
    return bool(re.fullmatch(r"\d{1,3}(?:\.\d{1,3}){3}", host))


def _levenshtein(a: str, b: str) -> int:
    """Classic edit distance (insertions, deletions, substitutions)."""
    if a == b:
        return 0
    if not a:
        return len(b)
    if not b:
        return len(a)
    previous = list(range(len(b) + 1))
    for i, char_a in enumerate(a, 1):
        current = [i]
        for j, char_b in enumerate(b, 1):
            current.append(min(
                previous[j] + 1,
                current[j - 1] + 1,
                previous[j - 1] + (char_a != char_b),
            ))
        previous = current
    return previous[-1]


def _registrable_domain(host: str) -> str:
    """The last two labels of a host — the part someone actually registers."""
    labels = host.lower().rstrip(".").split(".")
    return ".".join(labels[-2:]) if len(labels) >= 2 else host.lower()


def lookalike_brand(host: str) -> tuple[str, str] | None:
    """Return (brand, reason) if a host impersonates a known brand's domain.

    Catches the three typosquatting tricks phishers use most: a domain one
    or two letters off the real one (northbnak, paypa1), a hyphen slipped
    into the brand name (north-bank), and the brand name smuggled into an
    unrelated domain (northbank-secure.example). An exact match with the
    brand's real domain is never flagged.
    """
    if not host:
        return None
    host = host.lower().rstrip(".")
    registrable = _registrable_domain(host)
    for brand, canonical in KNOWN_BRAND_DOMAINS.items():
        if registrable == canonical:
            return None
    for brand, canonical in KNOWN_BRAND_DOMAINS.items():
        first_label = registrable.split(".")[0]
        squashed = first_label.replace("-", "")
        max_distance = 1 if len(brand) <= 5 else 2
        if len(squashed) >= 5 and _levenshtein(squashed, brand) <= max_distance:
            return (
                brand,
                f"{registrable!r} is a letter or two off the real "
                f"{canonical!r}",
            )
        if brand in host:
            return (
                brand,
                f"uses {brand!r} inside {registrable!r}, not the real "
                f"{canonical!r}",
            )
    return None


def rule_signals(email: dict) -> list[dict]:
    """Return a list of triggered signals: {name, points, detail}."""
    signals: list[dict] = []
    body = email["body"]
    subject = email["subject"]
    full_text = f"{subject}\n{body}"

    urgency = _find_phrases(full_text, URGENCY_PHRASES)
    if urgency:
        signals.append({
            "name": "Urgent / threatening language",
            "points": 15,
            "detail": f"found: {', '.join(repr(u) for u in urgency[:3])}",
        })

    credentials = _find_phrases(full_text, CREDENTIAL_PHRASES)
    if credentials:
        signals.append({
            "name": "Asks for credentials or account verification",
            "points": 20,
            "detail": f"found: {', '.join(repr(c) for c in credentials[:3])}",
        })

    payment = _find_phrases(full_text, PAYMENT_PHRASES)
    if payment:
        signals.append({
            "name": "Asks for payment / card / bank details",
            "points": 15,
            "detail": f"found: {', '.join(repr(p) for p in payment[:3])}",
        })

    prize = _find_phrases(full_text, PRIZE_PHRASES)
    if prize:
        signals.append({
            "name": "Prize / free-gift lure",
            "points": 10,
            "detail": f"found: {', '.join(repr(p) for p in prize[:3])}",
        })

    greeting = _find_phrases(body, GENERIC_GREETINGS)
    if greeting:
        signals.append({
            "name": "Generic greeting instead of your name",
            "points": 5,
            "detail": f"found: {greeting[0]!r}",
        })

    # Sender checks
    if email["reply_to_domain"] and email["from_domain"]:
        if email["reply_to_domain"] != email["from_domain"]:
            signals.append({
                "name": "Reply-To domain differs from sender domain",
                "points": 20,
                "detail": (
                    f"From: {email['from_domain']}, "
                    f"Reply-To: {email['reply_to_domain']}"
                ),
            })

    display = email["from"].split("<")[0].strip().lower()
    for brand, fragment in KNOWN_BRANDS.items():
        if brand in display and fragment not in email["from_domain"]:
            signals.append({
                "name": "Display name claims a brand its domain does not match",
                "points": 10,
                "detail": (
                    f"display name says {brand!r} but sender domain is "
                    f"{email['from_domain'] or '(none)'}"
                ),
            })
            break

    if (
        email["from_domain"] in FREE_MAIL_DOMAINS
        and any(word in display for word in ("support", "security", "team", "service"))
    ):
        signals.append({
            "name": "Claims to be a company but sent from a free mailbox",
            "points": 10,
            "detail": f"sender domain is {email['from_domain']}",
        })

    # v2: lookalike (typosquat) sender domain — one or two letters off a
    # known brand, or the brand name smuggled into an unrelated domain.
    lookalike = lookalike_brand(email["from_domain"])
    if lookalike:
        brand, reason = lookalike
        signals.append({
            "name": "Sender domain looks like a well-known brand's (typosquat)",
            "points": 20,
            "detail": f"sender domain {reason}",
        })

    # Link checks — every link is checked on its own, so a second bad link
    # is not hidden behind the first one. Each signal fires at most once.
    seen_url_signals: set[str] = set()

    def add_url_signal(name: str, points: int, detail: str) -> None:
        if name not in seen_url_signals:
            seen_url_signals.add(name)
            signals.append({"name": name, "points": points, "detail": detail})

    for link in email["links"]:
        host = _domain_of_url(link["url"])
        text_domain = ""
        text_match = EMAIL_RE.search(link["text"]) or URL_RE.search(link["text"])
        if text_match:
            text_domain = _domain_of_url(text_match.group(0))
        if not text_domain and DOMAIN_LIKE_RE.match(link["text"].strip()):
            # Bare domain in the shown text, e.g. "northbank.example/verify"
            text_domain = link["text"].strip().lower().split("/")[0]
        if text_domain and text_domain != host:
            add_url_signal(
                "Link text shows a different destination than the real URL",
                15,
                f"text shows {text_domain!r}, link goes to {host!r}",
            )
        if host in URL_SHORTENERS:
            add_url_signal(
                "Link uses a URL shortener (destination hidden)",
                15,
                f"shortened link to {host}",
            )
        if _is_ip_host(host):
            add_url_signal(
                "Link points to a raw IP address, not a domain",
                15,
                f"link goes to {host}",
            )
        if host and len(host.split(".")) > 3:
            add_url_signal(
                "Link hides behind many subdomains",
                10,
                f"link goes to {host}",
            )
        # v2: punycode (xn--) or non-ASCII host — the classic homoglyph trick.
        if host and (
            any(label.startswith("xn--") for label in host.split("."))
            or any(ord(char) > 127 for char in host)
        ):
            add_url_signal(
                "Link uses a punycode / non-ASCII domain (lookalike trick)",
                10,
                f"link goes to {host}",
            )
        # v2: the @ trick — https://real-brand.example@attacker.example/
        # shows the brand in the address bar, but the browser goes to the
        # part after the @.
        netloc = urlparse(link["url"]).netloc
        if "@" in netloc:
            add_url_signal(
                "Link hides its real destination behind an @ sign",
                15,
                f"{link['url']!r} really goes to {host!r}",
            )
        # v2: percent-encoded host — https://%6eorthbank.example/ is not
        # the domain it looks like at a glance.
        if "%" in host:
            add_url_signal(
                "Link host is percent-encoded (disguised destination)",
                10,
                f"link goes to {host}",
            )
        # v2: lookalike link host.
        link_lookalike = lookalike_brand(host)
        if link_lookalike:
            brand, reason = link_lookalike
            add_url_signal(
                "Link host looks like a well-known brand's (typosquat)",
                15,
                f"link host {reason}",
            )

    # Attachment checks
    risky = [
        att for att in email["attachments"]
        if Path(att).suffix.lower() in RISKY_ATTACHMENT_EXTS
    ]
    if risky:
        signals.append({
            "name": "Unexpected risky attachment",
            "points": 15,
            "detail": f"attachment: {', '.join(risky)}",
        })

    # v2: double extension — invoice.pdf.exe is an executable wearing a
    # document's name; Windows hides the real extension by default.
    double_ext = []
    for att in email["attachments"]:
        path = Path(att)
        stem_suffix = Path(path.stem).suffix.lower()
        if (
            path.suffix.lower() in RISKY_ATTACHMENT_EXTS
            and stem_suffix in DOCUMENT_EXTS
        ):
            double_ext.append(att)
    if double_ext:
        signals.append({
            "name": "Double-extension attachment (document name, executable file)",
            "points": 20,
            "detail": f"attachment: {', '.join(double_ext)}",
        })

    # v2: macro-enabled Office files — .docm/.xlsm/.pptm can run code on open.
    macro = [
        att for att in email["attachments"]
        if Path(att).suffix.lower() in MACRO_ATTACHMENT_EXTS
    ]
    if macro:
        signals.append({
            "name": "Macro-enabled Office attachment (can run code on open)",
            "points": 15,
            "detail": f"attachment: {', '.join(macro)}",
        })

    # v2: the email hands over the password for a "protected" attachment —
    # a common way to smuggle malware past scanners.
    if email["attachments"] and (
        "password to open" in body.lower() or "the password is" in body.lower()
    ):
        signals.append({
            "name": "Password-protected attachment with the password in the email",
            "points": 10,
            "detail": "attachment password is handed over in the message body",
        })

    # v4: authentication verdicts the receiving server already computed.
    # Only a present fail scores; a missing header proves nothing.
    auth = email.get("authentication", {})
    auth_points = {
        ("spf", "fail"): 15, ("spf", "softfail"): 8,
        ("dkim", "fail"): 15,
        ("dmarc", "fail"): 20,
    }
    auth_names = {
        "spf": "SPF check failed (sender not authorised for this domain)",
        "dkim": "DKIM check failed (signature does not match the domain)",
        "dmarc": "DMARC check failed (From domain did not align)",
    }
    for check in ("spf", "dkim", "dmarc"):
        result = auth.get(check, "")
        points = auth_points.get((check, result), 0)
        if points:
            signals.append({
                "name": auth_names[check],
                "points": points,
                "detail": f"Authentication-Results says {check}={result}",
            })

    # v4: weak header hints. Mailing lists legitimately differ on both,
    # so these score far less than a Reply-To mismatch.
    if (
        email.get("return_path_domain")
        and email["from_domain"]
        and _registrable_domain(email["return_path_domain"])
        != _registrable_domain(email["from_domain"])
    ):
        signals.append({
            "name": "Return-Path domain differs from sender domain",
            "points": 10,
            "detail": (
                f"From: {email['from_domain']}, "
                f"Return-Path: {email['return_path_domain']}"
            ),
        })
    if (
        email.get("message_id_domain")
        and email["from_domain"]
        and _registrable_domain(email["message_id_domain"])
        != _registrable_domain(email["from_domain"])
    ):
        signals.append({
            "name": "Message-ID domain differs from sender domain",
            "points": 5,
            "detail": (
                f"From: {email['from_domain']}, "
                f"Message-ID: {email['message_id_domain']}"
            ),
        })

    # v4: HTML tricks a word model never sees.
    html = email.get("html", {})
    if html.get("is_html"):
        forms = html.get("forms", [])
        if any(form["has_password"] for form in forms):
            signals.append({
                "name": "HTML form in the email asks for a password",
                "points": 20,
                "detail": "real services do not collect passwords inside mail",
            })
        for form in forms:
            action_host = _domain_of_url(form["action"]) if form["action"] else ""
            if action_host and email["from_domain"] and (
                _registrable_domain(action_host)
                != _registrable_domain(email["from_domain"])
            ):
                signals.append({
                    "name": "HTML form posts to a different domain than the sender",
                    "points": 15,
                    "detail": (
                        f"form sends to {action_host}, "
                        f"sender is {email['from_domain']}"
                    ),
                })
                break
        if html.get("hidden_text"):
            signals.append({
                "name": "Hidden text in the HTML (invisible to readers)",
                "points": 10,
                "detail": (
                    f"{len(html['hidden_text'])} hidden block(s), e.g. "
                    f"{html['hidden_text'][0][:60]!r}"
                ),
            })
        if html.get("has_script_or_iframe"):
            signals.append({
                "name": "Script or iframe tag in the email HTML",
                "points": 15,
                "detail": "mail clients block these for a reason",
            })
        if html.get("meta_refresh"):
            signals.append({
                "name": "Meta refresh redirects away from the email",
                "points": 10,
                "detail": f"refresh: {html['meta_refresh'][:80]!r}",
            })

    return signals


# ---------------------------------------------------------------------------
# Scoring
# ---------------------------------------------------------------------------

def verdict_for(score: int) -> str:
    if score >= 70:
        return "PHISHING"
    if score >= 40:
        return "SUSPICIOUS"
    return "LEGITIMATE"


def analyze(text: str, model: WordModel | None = None) -> dict:
    """Score one email (raw text) and return the full report dict.

    model defaults to the built-in MODEL; pass a trained or loaded model
    to score with that one instead.
    """
    model = model or MODEL
    email = parse_email(text)
    full_text = f"{email['subject']}\n{email['body']}"
    model_prob, top_words = model.phishing_probability(full_text)
    model_score = round(model_prob * 100)

    signals = rule_signals(email)
    rule_score = min(100, sum(signal["points"] for signal in signals))

    score = round(0.5 * model_score + 0.5 * rule_score)
    return {
        "from": email["from"],
        "subject": email["subject"],
        "model_score": model_score,
        "model_top_words": top_words,
        "rule_score": rule_score,
        "signals": signals,
        "score": score,
        "verdict": verdict_for(score),
        "links": email["links"],
        "attachments": email["attachments"],
        "authentication": email["authentication"],
    }


# ---------------------------------------------------------------------------
# Reporting / CLI
# ---------------------------------------------------------------------------

def format_report(report: dict, source: str) -> str:
    lines = [
        f"From:    {report['from'] or '(none)'}",
        f"Subject: {report['subject'] or '(none)'}",
        f"Score:   {report['score']}/100 — {report['verdict']}",
        f"Model:   phishing probability {report['model_score']}% "
        f"(top words: {', '.join(report['model_top_words']) or 'none'})",
        f"Rules:   {report['rule_score']}/100 from "
        f"{len(report['signals'])} signal(s)",
        "Why:",
    ]
    if report.get("authentication"):
        verdicts = ", ".join(
            f"{check.upper()} {result}"
            for check, result in sorted(report["authentication"].items())
        )
        lines.insert(2, f"Auth:    {verdicts} (from Authentication-Results)")
    if report["signals"]:
        for signal in report["signals"]:
            lines.append(
                f"  • {signal['name']} (+{signal['points']}) — {signal['detail']}"
            )
    else:
        lines.append("  • No suspicious signals found.")
    if report["links"]:
        lines.append("Links:")
        for link in report["links"]:
            shown = f" (shown as {link['text']!r})" if link["text"] != link["url"] else ""
            lines.append(f"  • {link['url']}{shown}")
    if report["attachments"]:
        lines.append(f"Attachments: {', '.join(report['attachments'])}")
    return "\n".join(lines)


def samples_dir() -> Path:
    return Path(__file__).resolve().parent / "samples"


def load_sample(name: str) -> str:
    path = samples_dir() / f"{name}.txt"
    if not path.exists():
        raise FileNotFoundError(f"No sample named {name!r} in samples/")
    return path.read_text(encoding="utf-8")


def run_demo() -> int:
    print("Phishing Email Detector — demo on built-in fictional samples\n")
    rows = []
    for path in sorted(samples_dir().glob("*.txt")):
        report = analyze(path.read_text(encoding="utf-8"))
        rows.append((path.stem, report["score"], report["verdict"]))
        print(f"{path.name}")
        print(format_report(report, path.name))
        print()
    print("Summary:")
    for stem, score, verdict in rows:
        print(f"  {stem:<38} {score:>3}/100  {verdict}")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Score an email as phishing or legitimate (local ML, offline)."
    )
    parser.add_argument("file", nargs="?", help="Email file to analyze")
    parser.add_argument("--demo", action="store_true",
                        help="Score every built-in fictional sample")
    parser.add_argument("--sample", metavar="NAME",
                        help="Score one built-in sample by name (without .txt)")
    parser.add_argument("--list-samples", action="store_true",
                        help="List the built-in sample emails")
    parser.add_argument("--json", action="store_true",
                        help="Print the report as JSON")
    parser.add_argument("--model-info", action="store_true",
                        help="Show training-corpus stats and exit")
    parser.add_argument("--train", metavar="DIR",
                        help="Add labeled emails from DIR (phishing/ + legit/ "
                        "subfolders) to the model for this run")
    parser.add_argument("--save-model", metavar="FILE",
                        help="Save the current model (built-in + --train, if "
                        "given) as JSON, for --load-model later")
    parser.add_argument("--load-model", metavar="FILE",
                        help="Score with a model saved by --save-model, "
                        "instead of the built-in corpus")
    parser.add_argument("--evaluate", metavar="DIR",
                        help="Score every labeled email in DIR (phishing/ + "
                        "legit/ subfolders) and print an accuracy report "
                        "(precision / recall / F1)")
    parser.add_argument("--version", action="version", version=f"%(prog)s {VERSION}")
    args = parser.parse_args(argv)

    # Resolve which model this run scores with, and how to describe it.
    model = MODEL
    model_source = (
        f"built-in corpus ({MODEL.n_phish} phishing, {MODEL.n_legit} legitimate)"
    )
    if args.load_model and args.train:
        print("Error: --load-model and --train do not mix — pick one model "
              "source.", file=sys.stderr)
        return 2
    if args.load_model:
        try:
            model = WordModel.load(args.load_model)
        except (FileNotFoundError, ValueError, OSError) as exc:
            print(f"Error: cannot load model: {exc}", file=sys.stderr)
            return 2
        model_source = (
            f"loaded from {args.load_model} "
            f"({model.n_phish} phishing, {model.n_legit} legitimate)"
        )
    if args.train:
        try:
            labeled = load_labeled_dir(args.train)
        except (FileNotFoundError, ValueError, OSError) as exc:
            print(f"Error: cannot train: {exc}", file=sys.stderr)
            return 2
        model = build_model(
            [text for _, text in labeled["phishing"]],
            [text for _, text in labeled["legit"]],
        )
        model_source = (
            f"built-in corpus + {len(labeled['phishing'])} phishing and "
            f"{len(labeled['legit'])} legitimate examples from {args.train} "
            f"({model.n_phish} phishing, {model.n_legit} legitimate in total)"
        )

    if args.save_model:
        try:
            model.save(args.save_model)
        except OSError as exc:
            print(f"Error: cannot save model: {exc}", file=sys.stderr)
            return 2
        print(f"Model saved to {args.save_model} ({model_source})")
        # Saving the model was the whole job — nothing left to score.
        if not (args.file or args.demo or args.sample or args.list_samples):
            return 0

    if args.model_info:
        print(f"Phishing Email Detector {VERSION} — local Naive Bayes word model")
        print(f"  Training emails: {model.n_phish} phishing, {model.n_legit} legitimate")
        print(f"  Vocabulary: {len(model.vocab)} words")
        print(f"  Model source: {model_source}")
        print("  Training data: built-in fictional samples only, unless --train "
              "or --load-model was given. No network, no API key.")
        return 0

    if args.evaluate:
        try:
            eval_labeled = load_labeled_dir(args.evaluate)
        except (FileNotFoundError, ValueError, OSError) as exc:
            print(f"Error: cannot evaluate: {exc}", file=sys.stderr)
            return 2
        result = evaluate(model, eval_labeled)
        print(f"Phishing Email Detector {VERSION} — accuracy report for "
              f"{args.evaluate}")
        print(f"Model: {model_source}\n")
        print(format_evaluation(result))
        print()
        print("Tip: evaluate on emails the model has never seen. Scoring the "
              "same folder you trained on flatters the result — keep a "
              "separate test folder (like the built-in testset/) for honest "
              "numbers.")
        return 0 if result["metrics"]["accuracy"] >= 0.8 else 1

    if args.list_samples:
        for path in sorted(samples_dir().glob("*.txt")):
            print(path.stem)
        return 0

    if args.demo:
        return run_demo()

    if args.sample:
        try:
            text = load_sample(args.sample)
        except FileNotFoundError as exc:
            print(f"Error: {exc}", file=sys.stderr)
            return 2
        report = analyze(text, model=model)
        if args.json:
            print(json.dumps(report, indent=2))
        else:
            print(format_report(report, args.sample))
        return 0 if report["verdict"] == "LEGITIMATE" else 1

    if not args.file:
        parser.error("give an email file, --demo, or --sample NAME")

    path = Path(args.file)
    if not path.exists():
        print(f"Error: file not found: {args.file}", file=sys.stderr)
        return 2
    report = analyze(path.read_text(encoding="utf-8"), model=model)
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print(format_report(report, args.file))
    return 0 if report["verdict"] == "LEGITIMATE" else 1


if __name__ == "__main__":
    raise SystemExit(main())
