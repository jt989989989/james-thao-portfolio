import sys
import unittest
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from followup import (
    MissedCall,
    build_queue,
    detect_template,
    draft_message,
    load_calls,
    sms_segments,
)

SAMPLE = Path(__file__).resolve().parent.parent / "sample_calls.csv"


def call(name="Maria Lopez", business="Lopez Dental Care", count=1):
    return MissedCall(
        name=name,
        business=business,
        phone="555-010-1001",
        missed_at=datetime(2026, 11, 7, 10, 5),
        reason="no answer",
        count=count,
    )


class DetectTemplateTests(unittest.TestCase):
    def test_dental_keywords(self):
        self.assertEqual(detect_template("Lopez Dental Care"), "dental")
        self.assertEqual(detect_template("Bright Orthodontics"), "dental")

    def test_law_keywords(self):
        self.assertEqual(detect_template("Ruiz Law Office"), "law")
        self.assertEqual(detect_template("Smith Attorney at Law"), "law")

    def test_home_services_keywords(self):
        self.assertEqual(detect_template("Becker Plumbing"), "home-services")
        self.assertEqual(detect_template("Kim Home Services"), "home-services")
        self.assertEqual(detect_template("Apex Roofing"), "home-services")

    def test_unknown_business_is_general(self):
        self.assertEqual(detect_template("Corner Bakery"), "general")
        self.assertEqual(detect_template(""), "general")


class DraftMessageTests(unittest.TestCase):
    def test_auto_template_and_sender(self):
        used, text = draft_message(call())
        self.assertEqual(used, "dental")
        self.assertIn("this is Lopez Dental Care", text)
        self.assertIn("book or move an appointment", text)
        self.assertTrue(text.endswith("Reply STOP to opt out."))

    def test_forced_template_overrides_detection(self):
        used, text = draft_message(call(), template="law")
        self.assertEqual(used, "law")
        self.assertIn("do not text case details", text)

    def test_business_name_override(self):
        _, text = draft_message(call(), business_name="Bright Smiles")
        self.assertIn("this is Bright Smiles", text)

    def test_repeat_caller_line(self):
        _, once = draft_message(call(count=1))
        _, twice = draft_message(call(count=2))
        self.assertNotIn("a couple of times", once)
        self.assertIn("a couple of times", twice)

    def test_blank_name_and_business(self):
        used, text = draft_message(call(name="", business=""))
        self.assertEqual(used, "general")
        self.assertIn("Hi there, this is our office.", text)

    def test_drafts_are_plain_ascii(self):
        for business in ("Lopez Dental Care", "Ruiz Law Office",
                         "Becker Plumbing", "Corner Bakery"):
            _, text = draft_message(call(business=business, count=3))
            text.encode("ascii")  # raises if a draft gains a fancy character


class SmsSegmentTests(unittest.TestCase):
    def test_one_segment_up_to_160(self):
        self.assertEqual(sms_segments("x" * 160), 1)

    def test_two_segments_past_160(self):
        self.assertEqual(sms_segments("x" * 161), 2)
        self.assertEqual(sms_segments("x" * 306), 2)
        self.assertEqual(sms_segments("x" * 307), 3)


class QueueTests(unittest.TestCase):
    def test_sample_queue_templates_and_counts(self):
        queue = build_queue(load_calls(SAMPLE))
        self.assertEqual(len(queue), 4)
        self.assertEqual(queue[0]["name"], "Maria Lopez")
        self.assertEqual(queue[0]["times_called"], 2)
        self.assertEqual(
            [item["template"] for item in queue],
            ["dental", "home-services", "law", "home-services"],
        )
        for item in queue:
            self.assertEqual(item["message_chars"], len(item["message"]))
            self.assertEqual(item["sms_segments"], sms_segments(item["message"]))

    def test_forced_template_for_whole_queue(self):
        queue = build_queue(load_calls(SAMPLE), template="general")
        self.assertTrue(all(item["template"] == "general" for item in queue))


if __name__ == "__main__":
    unittest.main()
