#!/usr/bin/env python3
"""Tests for the Local Chatbot — intent matching, answers, demo, offline."""

import ast
import io
import os
import sys
import unittest
from contextlib import redirect_stdout

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import chatbot


class TestIntentMatching(unittest.TestCase):
    def test_services_variations(self):
        for question in ("What do you do?", "what services do you offer",
                         "SERVICES", "what can you do"):
            self.assertEqual(chatbot.match_intent(question), "services")

    def test_booking_variations(self):
        for question in ("How do I book?", "book an assessment",
                         "I want to schedule a call"):
            self.assertEqual(chatbot.match_intent(question), "booking")

    def test_pricing_never_invents_a_price(self):
        for question in ("How much does it cost?", "price", "what are your rates?"):
            reply = chatbot.answer(question)
            self.assertIn("custom", reply.lower())
            self.assertIn(chatbot.BOOKING_LINK, reply)
            self.assertNotIn("$", reply)
            self.assertNotRegex(reply, r"\d+\s*(dollars|usd|/month|per month)")

    def test_github(self):
        reply = chatbot.answer("show me your github")
        self.assertEqual(chatbot.match_intent("show me your github"), "github")
        self.assertIn(chatbot.GITHUB, reply)

    def test_projects_lists_them(self):
        reply = chatbot.answer("what projects have you built?")
        self.assertEqual(chatbot.match_intent("what projects have you built?"),
                         "projects")
        for name in ("ADHD My Way", "Orbit Hop", "Life of a Man",
                     "Phishing Email Detector"):
            self.assertIn(name, reply)

    def test_specific_project(self):
        reply = chatbot.answer("Tell me about ADHD My Way")
        self.assertEqual(chatbot.match_intent("Tell me about ADHD My Way"),
                         "adhd")
        self.assertIn("Ionic", reply)

    def test_about_james(self):
        for question in ("Who is James?", "Who are you?",
                         "Tell me about yourself"):
            reply = chatbot.answer(question)
            self.assertEqual(chatbot.match_intent(question), "about_james")
            self.assertIn("I'm James Thao", reply)
            self.assertIn("CompTIA Security+", reply)
            self.assertIn("University of Wisconsin", reply)
            self.assertNotIn("He holds", reply)

    def test_contact(self):
        reply = chatbot.answer("How can I contact you?")
        self.assertEqual(chatbot.match_intent("How can I contact you?"),
                         "contact")
        self.assertIn(chatbot.BOOKING_LINK, reply)

    def test_fallback_for_unknown_questions(self):
        for question in ("What is the weather?",
                         "Who won the game last night?"):
            self.assertIsNone(chatbot.match_intent(question))
            self.assertEqual(chatbot.answer(question), chatbot.FALLBACK)

    def test_greeting_and_help(self):
        self.assertEqual(chatbot.match_intent("Hello!"), "greeting")
        self.assertIn("booking", chatbot.answer("help").lower())

    def test_case_and_punctuation_do_not_matter(self):
        self.assertEqual(chatbot.match_intent("WHAT DO YOU DO?!"), "services")
        self.assertEqual(chatbot.match_intent("  Book... please?  "), "booking")
        self.assertIsNone(chatbot.match_intent(""))
        self.assertIsNone(chatbot.match_intent("   "))

    def test_project_deep_dives(self):
        cases = {
            "Tell me about the Port Scanner": "port_scanner",
            "What is Jelly Stack?": "jelly_stack",
            "Tell me about the Secret Scanner": "secret_scanner",
            "How does the SQL Injection Lab work?": "sql_injection",
            "Tell me about the Expense Tracker": "expense_tracker",
            "What is the Financial Modeling Lab?": "financial_modeling",
            "Tell me about the Printed Text Reader HUD": "hud",
            "What about the missed call tool?": "missed_call",
        }
        for question, intent in cases.items():
            self.assertEqual(chatbot.match_intent(question), intent, question)

    def test_deep_dive_beats_projects_list(self):
        self.assertEqual(
            chatbot.match_intent("Which of your projects is the Port Scanner?"),
            "port_scanner")

    def test_challenge_faq(self):
        reply = chatbot.answer("What is the 100 day challenge?")
        self.assertEqual(chatbot.match_intent("What is the 100 day challenge?"),
                         "challenge")
        self.assertIn("February 27, 2027", reply)
        self.assertIn("improvement", reply)

    def test_small_talk(self):
        self.assertEqual(chatbot.match_intent("Thank you!"), "thanks")
        self.assertEqual(chatbot.match_intent("How are you?"), "how_are_you")
        self.assertEqual(chatbot.match_intent("Tell me a joke"), "joke")
        self.assertIn("OCT 31", chatbot.answer("Tell me a joke"))

    def test_links_use_us_domain_and_current_count(self):
        self.assertIn("allstarsai.us", chatbot.BOOKING_LINK)
        self.assertNotIn("xyz", chatbot.BOOKING_LINK + chatbot.WEBSITE)
        self.assertIn("24 projects", chatbot.answer("what projects have you built?"))

    def test_every_project_has_a_deep_dive_or_listing(self):
        listing = chatbot.answer("what projects have you built?")
        for name in ("Jelly Stack", "Snake", "Port Scanner",
                     "Cloud Security Posture Checker", "Financial Modeling Lab"):
            self.assertIn(name, listing)


class TestDemoAndOffline(unittest.TestCase):
    def test_demo_runs_all_questions(self):
        buffer = io.StringIO()
        with redirect_stdout(buffer):
            chatbot.run_demo()
        output = buffer.getvalue()
        for question in chatbot.DEMO_QUESTIONS:
            self.assertIn(question, output)
        self.assertNotIn(chatbot.FALLBACK, output)

    def test_no_network_imports(self):
        """The chatbot must never touch the network: no socket/urllib/etc."""
        banned = {"socket", "urllib", "urllib.request", "urllib.parse",
                  "http", "http.client", "requests", "ssl", "smtplib"}
        path = os.path.join(os.path.dirname(os.path.dirname(
            os.path.abspath(__file__))), "chatbot.py")
        tree = ast.parse(open(path, encoding="utf-8").read())
        imported = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                imported.update(a.name.split(".")[0] for a in node.names)
            elif isinstance(node, ast.ImportFrom) and node.module:
                imported.add(node.module.split(".")[0])
        self.assertEqual(imported & banned, set())

    def test_answers_cite_real_links(self):
        self.assertIn(chatbot.WEBSITE, chatbot.answer("website"))
        self.assertIn(chatbot.LINKEDIN, chatbot.answer("linkedin"))


if __name__ == "__main__":
    unittest.main()
