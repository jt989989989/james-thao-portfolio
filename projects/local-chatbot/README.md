# Local Chatbot

**How to run it:** [jump to the steps](#run-it)

I built this simple offline chatbot in Python, standard library only. It answers
questions about All Stars Automations and my GitHub portfolio
from a built-in knowledge base, using plain keyword/intent matching.

No API key, no network calls, no model download, no data leaves your
machine. It is a portfolio demo of the kind of chatbot All Stars
Automations builds for small businesses — just a small, local version.

## What it knows

- The business and its services (AI voice receptionists, SMS/chat,
  appointment booking, CRM, workflow automation)
- How to book a free Systems Assessment
- Pricing: always custom per business — the bot never invents a price,
  it points to the booking link for an itemized proposal
- The GitHub portfolio and a deep dive on every one of my 24 projects:
  name any of them (Port Scanner, Secret Scanner, Jelly Stack, Financial
  Modeling Lab, and the rest) and I explain what it does (v2)
- My 100 day programming challenge, one improvement a day (v2)
- A little small talk: thanks, how are you, and exactly one joke (v2)
- About me (Director, All Stars Automations; CompTIA Security+;
  B.S. Computer Science, University of Wisconsin)
- Contact and LinkedIn

## Run it

Python 3.10+, no packages to install.

```bash
# Interactive chat — type a question, 'help' for topics, 'quit' to leave
python chatbot.py

# Run the sample questions and print the Q&A
python chatbot.py --demo
```

## How it works

Your question is lowercased and stripped of punctuation, then scored
against each intent's keyword patterns, weighted by pattern length in
words so a specific project name beats a general topic. The highest
score wins, ties go to the first intent listed. Short words like "hi" only match whole words
(so "this" never triggers the greeting), while longer words also match
their prefixes ("book" matches "booking"). Anything with no match gets a
friendly fallback that points you to `help`.

## Tests

```bash
python -m unittest discover -s tests -v
```

20 tests: intent matching including phrasings and case/punctuation
variations, pricing never inventing a price, project answers, the
fallback for unknown questions, project deep dives, the challenge FAQ, small talk, current links and project count, demo mode, and a check that the code
imports no networking modules at all.
