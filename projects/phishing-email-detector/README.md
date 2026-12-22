# Phishing Email Detector

**How to run it:** [jump to the steps](#run-it)

I built this local, offline email phishing classifier in Python, standard library only.
It scores an email as **LEGITIMATE / SUSPICIOUS / PHISHING** (0–100) and
explains every point in the score, so you can see *why* it flagged something.

## How it works

Two layers, both running entirely on your machine — no network calls, no API
key, no data leaves the device:

1. **A Naive Bayes word model**, trained at start-up on built-in fictional
   sample emails (10 phishing, 10 legitimate). It returns a phishing
   probability from the words in the message.
2. **Rule-based signals** a word model alone would miss:
   - urgent / threatening language ("account will be suspended", "within 24 hours")
   - credential or payment requests ("verify your password", "credit card number")
   - prize / free-gift lures ("you have won", "claim your prize")
   - generic greetings ("Dear Customer") instead of your name
   - a Reply-To address whose domain differs from the sender's
   - a display name claiming a brand its domain does not match
   - a company address sent from a free mailbox (Gmail, Yahoo, …)
   - link text showing a different destination than the real URL
   - URL shorteners and links to raw IP addresses
   - risky attachments (.exe, .zip, .scr, …)

3. **v2 — lookalike domains, deeper URLs, riskier attachments**:
   - **Typosquat detection**: I compare the sender domain and every link
     host against well-known brands (my fictional sample brands plus
     PayPal, Amazon, Apple, Microsoft, Google, Chase, Netflix, Facebook,
     Instagram) and flag domains one or two letters off the real one
     (`northbnak`, `paypa1`), a hyphen slipped into the brand
     (`north-bank`), or the brand name smuggled into an unrelated domain
     (`northbank-secure.example`). An exact match with the brand's real
     domain never fires.
   - **Suspicious URLs, checked per link** (v1 stopped at the first bad
     link, so a second one hid behind it): punycode / non-ASCII hosts
     (`xn--…`), the `@` trick (`https://real-brand.example@attacker.example/`),
     percent-encoded hosts, links hiding behind many subdomains.
   - **Attachment risk**: double extensions (`invoice.pdf.exe` — an
     executable wearing a document's name), macro-enabled Office files
     (`.docm`, `.xlsm`, `.pptm`), and password-protected attachments
     where the email hands over the password itself.

4. **v3 — train it on your own mail and measure it**:
   - **Trainable model**: put your own labeled emails in a folder —
     `phishing/` and `legit/` subfolders of plain-text files — and
     `--train` adds them to the built-in corpus. The model is saved as
     plain JSON (`--save-model`), so loading it later (`--load-model`)
     can never run code.
   - **Accuracy report**: `--evaluate` scores every labeled email in a
     folder and prints a confusion matrix plus accuracy, precision,
     recall and F1 — in plain words, so the numbers mean something:
     precision is "of the emails I called phishing, how many really
     were", recall is "of the real phishing emails, how many I caught".
     A file only counts as predicted-phishing on a PHISHING verdict
     (70+); SUSPICIOUS counts as a miss on both sides, which is the
     honest, conservative call.
   - **Held-out test set**: `testset/` holds 4 phishing + 4 legit
     fictional emails the model has never been trained on, so
     `--evaluate testset` is a real check, not a re-test of training
     data. The built-in model scores **8/8 on it — 100% accuracy,
     precision and recall, no false alarms**. That is a tiny test set,
     so read it as "the model works on mail like this", not as a
     guarantee.

5. **v4 — header analysis and real HTML parsing** (new in this version):
   - **Authentication verdicts**: I read the SPF / DKIM / DMARC results
     the receiving server already stamped into `Authentication-Results`
     (folded header lines included). A present fail scores — DMARC fail
     most, at 20, because it means the From domain itself did not align —
     while a missing header scores nothing: a pasted sample without one
     proves nothing, and I never invent a verdict.
   - **Weak header hints**: a `Return-Path` domain that differs from the
     sender scores 10 and a `Message-ID` domain that differs scores 5.
     Mailing lists legitimately differ on both, so these stay small
     next to the Reply-To mismatch at 20.
   - **HTML parsed properly** with the standard library parser instead
     of regex: links with their visible text, forms (a password field
     inside an email scores 20 — real services do not collect passwords
     in mail — and a form posting to another domain scores 15), hidden
     text (`display:none`, white on white, zero-size font: invisible to
     readers, stuffed in to fool filters), script/iframe tags, and meta
     refresh redirects. Visible HTML text joins the body for scoring;
     hidden text stays out of the word model and is its own signal.

The final score blends the model and the rules 50/50. Verdict bands:
**0–39 LEGITIMATE, 40–69 SUSPICIOUS, 70–100 PHISHING.**

## Run it

Python 3.10+ only, no packages to install.

```bash
# Score one email file
python phishing_detector.py samples/phishing_01_account_locked.txt

# Score every built-in sample and print a summary table
python phishing_detector.py --demo

# Score one built-in sample by name
python phishing_detector.py --sample phishing_02_prize_winner

# Machine-readable output
python phishing_detector.py samples/legit_01_order_confirmation.txt --json

# See the training-corpus stats
python phishing_detector.py --model-info

# Train on your own labeled emails (a folder with phishing/ + legit/ subfolders)
python phishing_detector.py --train my_emails --save-model my_model.json

# Score with a saved model instead of the built-in corpus
python phishing_detector.py --load-model my_model.json samples/phishing_01_account_locked.txt

# Accuracy report on a labeled folder — confusion matrix + precision / recall / F1
# (exits 0 when accuracy is 80% or better, else 1)
python phishing_detector.py --evaluate testset
```

Exit code is `0` for LEGITIMATE and `1` for SUSPICIOUS / PHISHING (demo
mode always exits `0`).

Email files are plain text with simple headers (`From` / `Reply-To` /
`Subject` / `Date`, plus optional `Return-Path` / `Message-ID` /
`Authentication-Results`), a blank line, then the body — plain text or
HTML. Attachment lines look
like `Attachment: invoice.zip (184 KB)`.

## Demo results

```text
legit_01_order_confirmation             0/100  LEGITIMATE
legit_02_team_meeting                   0/100  LEGITIMATE
legit_03_newsletter                     0/100  LEGITIMATE
legit_04_bank_statement                 0/100  LEGITIMATE
legit_05_ticket_resolved                7/100  LEGITIMATE
legit_06_authenticated                 14/100  LEGITIMATE
phishing_01_account_locked            100/100  PHISHING
phishing_02_prize_winner               78/100  PHISHING
phishing_03_invoice_attachment         92/100  PHISHING
phishing_04_password_reset            100/100  PHISHING
phishing_05_typosquat_domain           90/100  PHISHING
phishing_06_macro_attachment          100/100  PHISHING
phishing_07_auth_fail_html            100/100  PHISHING
```

New in v2: `phishing_05` is a typosquat sender (`northbnak.example`) with
a punycode link; `phishing_06` carries a double-extension attachment
(`invoice.pdf.exe`), a macro-enabled `.docm`, and the password to open
them in the body. `legit_05` is a genuine support-ticket reply with a
subdomain link (`help.clouddesk.example`) — it stays LEGITIMATE, so the
new checks do not cry wolf on real mail.

New in v3: `testset/` holds 8 held-out fictional emails (4 phishing, 4
legit) the model was never trained on. The built-in model scores **8/8 —
100% accuracy, precision and recall, no false alarms** on it:

```text
$ python phishing_detector.py --evaluate testset
  Real phishing, called phishing:     4  (caught)
  Real phishing, missed:              0  (slipped through)
  Real legit, called phishing:        0  (false alarms)
  Real legit, called legit:           4  (rightly cleared)

  Accuracy:  100.0%  — of all emails, how many I got right
  Precision: 100.0%  — of the emails I called phishing, how many really were
  Recall:    100.0%  — of the real phishing emails, how many I caught
  F1 score:  100.0%  — precision and recall combined
```

New in v4: `phishing_07` fails SPF, DKIM and DMARC, sends its bounces
to another domain, hides stuffed text in the HTML, and collects a
password in a form posting off-domain — 100/100. `legit_06` passes all
three authentication checks with matching Return-Path and Message-ID
and a plain HTML link, and stays LEGITIMATE with zero rule points, so
the new checks do not cry wolf on authenticated mail.

Two things to keep in mind: the test set is small (8 emails), so 100%
means "works on mail like this", not "never misses". And always evaluate
on emails the model has never seen — scoring the same folder you trained
on flatters the result, which is why the tool prints that warning.

## Tests

```bash
python -m unittest discover -s tests -v
```

82 unit tests: parsing, every rule signal, the word model, verdict bands,
lookalike-domain detection (edit distance, hyphen tricks, brand smuggled
into an unrelated domain), suspicious-URL checks (punycode, @ trick,
percent-encoded host, subdomains, per-link coverage), attachment-risk
checks (double extension, macro files, password hint), all 13
built-in samples classified as expected, plus v3: labeled-folder loading
(valid / missing / empty / non-txt files), model save/load round trip
(JSON format marker, bad JSON, wrong shape), training on new phrasing,
accuracy metrics on a hand-built confusion case, the held-out testset
(8/8), and the `--train` / `--save-model` / `--load-model` / `--evaluate`
CLI (bad paths, conflicting flags, exit codes), plus v4: authentication
verdict parsing (pass / fail / softfail / missing / folded headers),
Return-Path and Message-ID mismatches (subdomains excused), and HTML
parsing (link text, password and off-domain forms, hidden text in all
its styles, script and meta refresh) with the two new samples.

## Safety note

This is a portfolio demo and a learning tool, not a substitute for a real
email security gateway. All training data and samples are fictional
(brands like Northbank and CloudDesk, `.example` domains) — no real emails
or personal data are included. A low score never proves an email is safe;
a high score means stop and verify through a known-good channel (type the
site address yourself, or call the number on the back of your card).

## Roadmap

- **v2** (Mon Nov 23, 2026) — DONE: lookalike-domain detection
  (typosquatting) + suspicious-URL + attachment-risk checks. 38 tests,
  11 samples (6 phishing, 5 legit).
- **v3** (Mon Dec 7, 2026) — DONE: trainable model — add your own
  labeled examples (`--train`, `--save-model` / `--load-model` as JSON),
  accuracy report (`--evaluate`: confusion matrix + precision / recall /
  F1, plain-word explanations), and a held-out `testset/` (4 phishing +
  4 legit) scoring 8/8 with the built-in model. 64 tests.
- **v4** (Mon Dec 21, 2026) — DONE: header analysis (SPF / DKIM / DMARC
  verdicts from Authentication-Results, Return-Path and Message-ID
  mismatches) + HTML email parsing (password forms, hidden text,
  script/iframe, meta refresh). 82 tests, 13 samples (7 phishing,
  6 legit).
- **v5+**: batch scanning a folder of emails + report export
