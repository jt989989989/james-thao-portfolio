#!/usr/bin/env python3
"""Local Chatbot — a simple offline chatbot (AI project #2).

Answers questions about my portfolio and my business,
All Stars Automations, from a built-in knowledge base. It matches your
question to an intent with plain keyword matching — no API key, no
network calls, no model download, no data leaves your machine.

Usage:
    python chatbot.py            # interactive chat loop
    python chatbot.py --demo     # run the sample questions and print Q&A
"""

import argparse
import re
import sys

BOOKING_LINK = "https://www.allstarsai.us/#booking"
WEBSITE = "https://www.allstarsai.us/"
GITHUB = "https://github.com/jt989989989/james-thao-portfolio"
LINKEDIN = "https://www.linkedin.com/in/jamesss42/"

# Each intent: the phrases/keywords that trigger it, and the answer.
# Answers use only the facts in this knowledge base — pricing is never
# invented; it is always "custom per business, book an assessment".
INTENTS = [
    {
        "name": "greeting",
        "patterns": ["hello", "hi", "hey", "good morning", "good afternoon",
                     "good evening"],
        "answer": (
            "Hi! I'm a small offline demo chatbot for All Stars Automations "
            "and my portfolio. Ask me about the business, the "
            "services, booking, pricing, GitHub projects, or me — "
            "or type 'help' to see everything I can answer."
        ),
    },
    {
        "name": "identity",
        "patterns": ["what are you", "your name",
                     "are you ai", "are you a bot"],
        "answer": (
            "I'm a simple rule-based chatbot — keyword matching over a "
            "built-in knowledge base, no API key and no network calls. I "
            "answer questions about All Stars Automations and my "
            "GitHub portfolio. I'm a portfolio demo, not a full AI assistant."
        ),
    },
    {
        "name": "services",
        "patterns": ["what do you do", "services", "what services",
                     "what can you do", "offer", "what does all stars do",
                     "all stars", "automation"],
        "answer": (
            "All Stars Automations builds AI automation for small "
            "businesses: AI voice receptionists, SMS and chat, appointment "
            "booking, CRM, and workflow automation. The idea is to capture "
            "lost opportunities, convert more prospects, and cut repetitive "
            "work. Website: " + WEBSITE
        ),
    },
    {
        "name": "booking",
        "patterns": ["book", "booking", "schedule", "assessment",
                     "appointment", "sign up", "get started",
                     "start", "consult"],
        "answer": (
            "You can book a free Systems Assessment here: " + BOOKING_LINK
            + " — pick a time and I will walk through where your "
            "business is losing revenue or wasting time on manual work."
        ),
    },
    {
        "name": "pricing",
        "patterns": ["price", "pricing", "cost", "how much", "charge",
                     "fees", "expensive", "rates"],
        "answer": (
            "Pricing is custom for each business — it depends on what "
            "systems you need, so there is no fixed price list. Book a "
            "free Systems Assessment and you'll get an itemized proposal: "
            + BOOKING_LINK
        ),
    },
    {
        "name": "github",
        "patterns": ["github", "git hub", "repo", "repository", "code",
                     "source code"],
        "answer": (
            "My GitHub portfolio is here: " + GITHUB + " — 24 projects "
            "including ADHD My Way, Orbit Hop, Life of a Man, SOC Log "
            "Analyzer, Phishing Email Detector, SQL Detective, the Port "
            "Scanner, and the Local Chatbot. Ask me about any of them by name."
        ),
    },
    {
        "name": "adhd",
        "patterns": ["adhd"],
        "answer": (
            "ADHD My Way is an Ionic app for children under 12: daily tasks "
            "earn coins, coins buy avatar customizations, plus mini games "
            "like Memory Match. Everything stays on the device — no "
            "accounts, no analytics, no network calls."
        ),
    },
    {
        "name": "orbit_hop",
        "patterns": ["orbit hop", "orbit"],
        "answer": (
            "Orbit Hop is a playable browser game: hop between orbit rings "
            "to dodge debris and chase a high score. JavaScript and HTML5 "
            "Canvas, plain shapes and flat colours."
        ),
    },
    {
        "name": "life_of_a_man",
        "patterns": ["life of a man"],
        "answer": (
            "Life of a Man is a satire browser board game: roll one die around "
            "a 20-square board that fills the screen, a lap is a year, with quarterly "
            "choices, debt, marriage, midlife crises, and a tombstone "
            "ending. Happiness is the main score."
        ),
    },
    {
        "name": "soc_log",
        "patterns": ["soc", "log analyzer", "log analyser"],
        "answer": (
            "The SOC Log Analyzer is a Python CLI that parses auth logs and "
            "flags brute force, password spraying, distributed brute force, "
            "success-after-failure, unusual-hours, and new-IP logins — "
            "a defensive security tool from my SOC background."
        ),
    },
    {
        "name": "phishing",
        "patterns": ["phishing"],
        "answer": (
            "The Phishing Email Detector is a local ML tool (offline, no API "
            "key): it scores an email 0–100 as legitimate, suspicious, or "
            "phishing and explains why — urgent language, credential "
            "requests, Reply-To mismatches, deceptive links, and more."
        ),
    },
    {
        "name": "sql_detective",
        "patterns": ["sql detective"],
        "answer": (
            "SQL Detective is a fun SQL practice game with two cases, the "
            "missing mascot and the Golden Whisk trophy theft: write real SQL queries against fictional "
            "SQLite database, with hints and a checker."
        ),
    },
# Project deep dives: one intent per project, so naming a project
    # always beats the general projects list.
    {"name": "jelly_stack", "patterns": ["jelly stack", "jelly"],
     "answer": "Jelly Stack is my physics stacking game: drop soft jelly blocks and build a tower that stays standing. JavaScript with Matter.js physics."},
    {"name": "flappy_bird", "patterns": ["flappy bird", "flappy"],
     "answer": "My Flappy Bird Clone is a tap to flap browser game through pipe gaps, plain shapes and flat colours, no copied art, best score saved on the device."},
    {"name": "snake", "patterns": ["snake game", "snake"],
     "answer": "My Snake game: swipe or use arrow keys to steer, eat the red squares to grow and speed up, best score saved. Plain shapes, no copied art."},
    {"name": "missed_call", "patterns": ["missed call", "follow up"],
     "answer": "Missed-Call Follow-Up is my Python CLI that turns a missed call CSV into a prioritized follow-up queue with message drafts, so no caller waits forgotten."},
    {"name": "calculator", "patterns": ["scientific calculator", "calculator"],
     "answer": "My Scientific Calculator runs in the browser: full expressions, trig, logs, factorial, permutations and combinations, history and memory, and no eval() anywhere."},
    {"name": "lead_generator", "patterns": ["lead generator", "lead gen", "leads"],
     "answer": "My Lead Generator finds small business leads from Google Maps data through the official Places API, scores and dedupes them into a CSV, filters by rating and open-now status, and prints a top 10 summary."},
    {"name": "password_checker", "patterns": ["password strength", "password checker", "check my password"],
     "answer": "My Password Strength Checker scores a password 0 to 100 and explains why: length, variety, common words, patterns. It runs locally and never sends or saves a password."},
    {"name": "secret_scanner", "patterns": ["secret scanner", "leaked secret", "secrets in my code"],
     "answer": "My Secret Scanner sweeps a codebase for leaked secrets: AWS keys, tokens, JWTs, private keys, .env secrets, high-entropy strings. It reports file, line, rule and severity, with a --min-severity filter for CI."},
    {"name": "recon_scanner", "patterns": ["recon scanner", "recon", "subdomain"],
     "answer": "My Recon Scanner is passive only: subdomains from Certificate Transparency, DNS liveness, security header and TLS grades, plus SPF and DMARC email authentication grades so spoofable domains stand out."},
    {"name": "sql_injection", "patterns": ["sql injection", "injection lab"],
     "answer": "My SQL Injection Lab is a local only teaching lab: classic payloads and a UNION demo against a deliberately vulnerable login, then the same attacks failing against parameterized queries. Never test injection on systems you do not own."},
    {"name": "port_scanner", "patterns": ["port scanner", "port scan", "open ports"],
     "answer": "My Port Scanner is a threaded TCP and UDP scanner for lab targets only, IPv4 and IPv6, with banner grabbing and a JSON report. It refuses public targets unless you pass --i-have-permission, because scanning is only for systems you own or may test."},
    {"name": "cloud_posture", "patterns": ["cloud security", "posture checker", "aws account score"],
     "answer": "My Cloud Security Posture Checker scores an AWS account 0 to 100: public buckets, users without MFA, old keys, root risks, open security groups, missing CloudTrail. Demo, snapshot and live read-only modes."},
    {"name": "hud", "patterns": ["printed text", "text reader", "hud", "smart glasses"],
     "answer": "My Printed Text Reader HUD is my lazy person problem solver: point a camera at printed text and get the answer in a heads-up panel. It solves simple math and a few cybersecurity questions, and I rebuilt it as a native iPhone app too."},
    {"name": "expense_tracker", "patterns": ["expense tracker", "expense"],
     "answer": "My Expense Tracker CLI is my first Swift project: add expenses, list them, totals by category and month, saved to a local JSON file, money handled as Decimal so totals stay exact."},
    {"name": "excel_automator", "patterns": ["excel report", "spreadsheet", "excel automator"],
     "answer": "My Excel Report Automator turns messy spreadsheet exports into clean workbooks: dedupe, blank row removal, date cleanup, formatted sheets, and pivot summaries I compute with pandas."},
    {"name": "financial_modeling", "patterns": ["financial modeling", "financial model", "dcf"],
     "answer": "My Financial Modeling Lab is how I taught myself financial modeling: a linked three-statement model, DCF valuation and 2026 to 2030 forecast for a fictional coffee company, every number a live Excel formula."},
    {"name": "chatbot_self", "patterns": ["local chatbot", "this chatbot", "how do you work"],
     "answer": "That is me. I match your question to an intent with plain keyword scoring over a built-in knowledge base. No API key, no network, nothing leaves your machine. Small and honest about it."},
    {
        "name": "challenge",
        "patterns": ["100 day", "challenge", "coding streak",
                     "every day", "daily project"],
        "answer": (
            "I am running a 100 day programming challenge: one real "
            "improvement to an existing portfolio project every day, "
            "restarted November 20, 2026, with Day 100 on February 27, "
            "2027. Depth over volume: each day a project gets a bigger "
            "feature, more tests, or better docs, and the version goes "
            "in the log. This chatbot upgrade is one of those days."
        ),
    },
    {
        "name": "thanks",
        "patterns": ["thank you", "thanks", "nice work", "good job"],
        "answer": (
            "Any time. If you want the human version of me, book a free "
            "Systems Assessment: " + BOOKING_LINK
        ),
    },
    {
        "name": "how_are_you",
        "patterns": ["how are you", "hows it going", "how is it going"],
        "answer": (
            "Running locally and feeling deterministic, thanks. Ask me "
            "about my projects, the 100 day challenge, or booking."
        ),
    },
    {
        "name": "joke",
        "patterns": ["joke", "make me laugh", "something funny"],
        "answer": (
            "Why do programmers mix up Halloween and Christmas? Because "
            "OCT 31 equals DEC 25. I have exactly one joke and that was it."
        ),
    },
    {
        "name": "projects",
        "patterns": ["project", "projects", "built", "portfolio", "work"],
        "answer": (
            "My portfolio has 24 projects: ADHD My Way, Orbit Hop, "
            "Jelly Stack, Life of a Man, Flappy Bird Clone, Snake, SOC Log "
            "Analyzer, Missed-Call Follow-Up, Scientific Calculator, Lead "
            "Generator, Password Strength Checker, Secret Scanner, Recon "
            "Scanner, SQL Detective, SQL Injection Lab, Phishing Email "
            "Detector, Port Scanner, Cloud Security Posture Checker, the "
            "Printed Text Reader HUD and its iPhone app, the Local Chatbot, "
            "Expense Tracker CLI, Excel Report Automator, and Financial "
            "Modeling Lab. Ask about any one by name, or see them all at "
            + GITHUB
        ),
    },
    {
        "name": "about_james",
        "patterns": ["who is james", "about james", "james thao",
                     "tell me about james", "your boss", "the owner",
                     "founder", "who are you", "about you",
                     "tell me about yourself"],
        "answer": (
            "I'm James Thao, Director of All Stars Automations. I hold "
            "CompTIA Security+ and a B.S. in Computer Science from the "
            "University of Wisconsin, with a background in cloud security, "
            "vehicle cybersecurity, and IT support."
        ),
    },
    {
        "name": "linkedin",
        "patterns": ["linkedin"],
        "answer": "I'm on LinkedIn at " + LINKEDIN,
    },
    {
        "name": "website",
        "patterns": ["website", "site", "web address", "web site",
                     "homepage"],
        "answer": "The All Stars Automations website is " + WEBSITE,
    },
    {
        "name": "contact",
        "patterns": ["contact", "reach", "email", "phone", "call",
                     "get in touch", "talk to"],
        "answer": (
            "The fastest way to reach me is to book a free Systems "
            "Assessment: " + BOOKING_LINK + " — or find me on LinkedIn at "
            + LINKEDIN + " and see my work at " + GITHUB
        ),
    },
    {
        "name": "help",
        "patterns": ["help", "what can i ask", "options", "topics",
                     "commands", "what do you know"],
        "answer": (
            "I can answer questions about:\n"
            "  - the business and services ('What do you do?')\n"
            "  - booking ('How do I book?')\n"
            "  - pricing ('How much does it cost?')\n"
            "  - GitHub and projects ('Show me your GitHub')\n"
            "  - individual projects ('Tell me about the Port Scanner')\n"
            "  - the 100 day challenge ('What is the 100 day challenge?')\n"
            "  - me ('Who are you?')\n"
            "  - contact and LinkedIn\n"
            "Type 'quit' to leave."
        ),
    },
]

FALLBACK = (
    "I'm not sure about that yet — I'm a small offline demo bot and I only "
    "know about All Stars Automations, my portfolio, and booking. "
    "Type 'help' to see what I can answer."
)

DEMO_QUESTIONS = [
    "What do you do?",
    "How do I book?",
    "How much does it cost?",
    "Show me your GitHub",
    "What projects have you built?",
    "Tell me about ADHD My Way",
    "Tell me about the Port Scanner",
    "What is the 100 day challenge?",
    "Who are you?",
    "How can I contact you?",
]


def _normalize(text):
    """Lowercase and strip punctuation so matching ignores case and noise."""
    text = text.lower()
    text = re.sub(r"[^a-z0-9 ]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _pattern_matches(pattern, normalized, words):
    """Check one pattern against a normalized question.

    Multi-word patterns match on whole-word boundaries (so "what are you"
    never matches inside "what are your rates"). Single-word patterns
    match whole words, or words starting with the pattern when the
    pattern is at least 4 letters long (so "book" matches "booking" but
    a short word like "hi" never matches inside "this" or "which").
    """
    if " " in pattern:
        return (" " + pattern + " ") in (" " + normalized + " ")
    if len(pattern) >= 4:
        return any(w == pattern or w.startswith(pattern) for w in words)
    return pattern in words


def match_intent(text):
    """Return the name of the best-matching intent, or None.

    Scores each intent by the patterns that appear in the normalized
    question, weighted by pattern length in words, so a specific
    two-word project name beats a general one-word topic. The highest
    score wins, ties go to the first intent listed.
    """
    normalized = _normalize(text)
    if not normalized:
        return None
    words = normalized.split()
    best_name = None
    best_score = 0
    for intent in INTENTS:
        score = sum(len(p.split()) for p in intent["patterns"]
                    if _pattern_matches(p, normalized, words))
        if score > best_score:
            best_score = score
            best_name = intent["name"]
    return best_name


def answer(question):
    """Answer one question from the knowledge base."""
    name = match_intent(question)
    if name is None:
        return FALLBACK
    for intent in INTENTS:
        if intent["name"] == name:
            return intent["answer"]
    return FALLBACK


def run_demo():
    """Print the sample questions with their answers."""
    print("Local Chatbot — demo (offline, no API key)\n")
    for question in DEMO_QUESTIONS:
        print("You: " + question)
        print("Bot: " + answer(question))
        print()


def chat_loop():
    """Interactive chat: type a question, 'help' for topics, 'quit' to exit."""
    print("Local Chatbot — offline demo for All Stars Automations.")
    print("Ask me about the business, booking, pricing, GitHub, or me.")
    print("Type 'help' for topics, 'quit' to leave.\n")
    while True:
        try:
            question = input("You: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nBot: Goodbye!")
            return
        if not question:
            continue
        if _normalize(question) in ("quit", "exit", "bye", "goodbye"):
            print("Bot: Goodbye! Book a Systems Assessment at " + BOOKING_LINK)
            return
        print("Bot: " + answer(question) + "\n")


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Local Chatbot — offline demo chatbot (no API key).")
    parser.add_argument("--demo", action="store_true",
                        help="run the sample questions and print Q&A")
    args = parser.parse_args(argv)
    if args.demo:
        run_demo()
    else:
        chat_loop()
    return 0


if __name__ == "__main__":
    sys.exit(main())
