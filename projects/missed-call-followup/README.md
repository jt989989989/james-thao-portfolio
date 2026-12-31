# Missed-Call Follow-Up

**How to run it:** [jump to the steps](#run-it)

I built this small Python CLI to turn a CSV of missed calls into a prioritized follow up queue with ready to send message drafts.

I built it as a portfolio project. It is a demo only: it writes text files, it does not send SMS, make calls, or connect to any CRM or phone system, and the sample data is fictional. No API keys or real customer data are included.

## What it does

- Reads `name,business,phone,missed_at,reason` from CSV
- Merges duplicate numbers, keeping the newest call and counting repeats
- Prioritizes newest first, then repeat callers, then "no answer" over "voicemail left"
- Drafts a short, personal follow up message per caller, with a STOP opt out line
- Picks an SMS template per business type from the business name: dental (book or move an appointment), home services (what needs fixing, quote visit), law (consultation time, no case details by text), or a general fallback when nothing matches. `--template` forces one type for every caller, and `--business-name` sets the sender name on every draft
- Shows each draft's character count and SMS segment estimate (160 characters for one segment, then 153 per segment), so a long draft is visible before anyone sends it
- Optionally writes the queue as CSV and the messages as Markdown

## Run it

```bash
python -m unittest discover -s tests -v
python followup.py sample_calls.csv
python followup.py sample_calls.csv --template dental
python followup.py sample_calls.csv --output queue.csv --messages messages.md
```

Expected output on the sample file: 4 unique numbers from 5 calls, Maria Lopez ranked #1 as a repeat caller with the dental template, then home services, law, and home services drafts. 14 unit tests cover template detection, forced templates, the repeat caller line, and segment counting.

## Skills shown

Python, CSV handling, sorting / prioritization logic, template selection, CLI design with `argparse`, unit tests, clear separation between data, ranking, and message drafting.

## Note

Phone numbers in the sample use the fictional `555-010-xxxx` range.
