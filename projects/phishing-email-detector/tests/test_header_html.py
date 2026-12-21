"""v4 tests: header analysis (SPF/DKIM/DMARC) + HTML email parsing."""

import unittest

import phishing_detector as detector


def make_email(headers: str, body: str) -> str:
    return f"{headers}\n\n{body}"


BASE_HEADERS = (
    "From: ShopSphere Orders <orders@shopsphere.example>\n"
    "Subject: Your receipt\n"
    "Date: Mon, 21 Dec 2026 09:02:00 +0000"
)
BASE_BODY = "Hi Alex,\n\nThanks for your order. No action is needed.\n"


def signal_names(text: str) -> list[str]:
    return [s["name"] for s in detector.analyze(text)["signals"]]


class AuthenticationTests(unittest.TestCase):
    def test_parse_authentication_verdicts(self):
        headers = {
            "authentication-results": (
                "mx.example; spf=fail smtp.mailfrom=x.example; "
                "dkim=pass header.d=shopsphere.example; dmarc=fail"
            )
        }
        self.assertEqual(
            detector.parse_authentication(headers),
            {"spf": "fail", "dkim": "pass", "dmarc": "fail"},
        )

    def test_missing_auth_header_scores_nothing(self):
        report = detector.analyze(make_email(BASE_HEADERS, BASE_BODY))
        self.assertEqual(report["authentication"], {})
        self.assertFalse(any("check failed" in n for n in signal_names(
            make_email(BASE_HEADERS, BASE_BODY))))

    def test_all_pass_scores_nothing(self):
        headers = BASE_HEADERS + (
            "\nAuthentication-Results: mx.example; spf=pass; dkim=pass; "
            "dmarc=pass"
        )
        names = signal_names(make_email(headers, BASE_BODY))
        self.assertFalse(any("check failed" in n for n in names))

    def test_spf_fail_and_softfail_points(self):
        for result, points in (("fail", 15), ("softfail", 8)):
            headers = BASE_HEADERS + (
                f"\nAuthentication-Results: mx.example; spf={result}"
            )
            signals = detector.analyze(make_email(headers, BASE_BODY))["signals"]
            spf = [s for s in signals if s["name"].startswith("SPF")]
            self.assertEqual(len(spf), 1)
            self.assertEqual(spf[0]["points"], points)

    def test_dkim_and_dmarc_fail_points(self):
        headers = BASE_HEADERS + (
            "\nAuthentication-Results: mx.example; dkim=fail; dmarc=fail"
        )
        signals = detector.analyze(make_email(headers, BASE_BODY))["signals"]
        by_name = {s["name"]: s["points"] for s in signals}
        self.assertEqual(
            by_name["DKIM check failed (signature does not match the domain)"], 15)
        self.assertEqual(
            by_name["DMARC check failed (From domain did not align)"], 20)

    def test_folded_auth_header_is_unfolded(self):
        headers = BASE_HEADERS + (
            "\nAuthentication-Results: mx.example; spf=pass;\n"
            " dkim=fail header.d=shopsphere.example"
        )
        email = detector.parse_email(make_email(headers, BASE_BODY))
        self.assertEqual(email["authentication"],
                         {"spf": "pass", "dkim": "fail"})


class HeaderMismatchTests(unittest.TestCase):
    def test_return_path_mismatch_scores_10(self):
        headers = BASE_HEADERS + "\nReturn-Path: <bounce@mailer.example>"
        signals = detector.analyze(make_email(headers, BASE_BODY))["signals"]
        match = [s for s in signals if s["name"].startswith("Return-Path")]
        self.assertEqual(len(match), 1)
        self.assertEqual(match[0]["points"], 10)

    def test_return_path_subdomain_is_not_a_mismatch(self):
        headers = BASE_HEADERS + "\nReturn-Path: <bounce@mail.shopsphere.example>"
        names = signal_names(make_email(headers, BASE_BODY))
        self.assertFalse(any(n.startswith("Return-Path") for n in names))

    def test_message_id_mismatch_scores_5(self):
        headers = BASE_HEADERS + "\nMessage-ID: <abc123@mailer.example>"
        signals = detector.analyze(make_email(headers, BASE_BODY))["signals"]
        match = [s for s in signals if s["name"].startswith("Message-ID")]
        self.assertEqual(len(match), 1)
        self.assertEqual(match[0]["points"], 5)


class HtmlParsingTests(unittest.TestCase):
    def test_plain_text_is_not_html(self):
        html = detector.parse_html(BASE_BODY)
        self.assertFalse(html["is_html"])
        self.assertEqual(html["forms"], [])

    def test_link_text_and_url_extracted(self):
        html = detector.parse_html(
            '<p><a href="https://shopsphere.example/orders/1">'
            "View <b>your</b> order</a></p>"
        )
        self.assertTrue(html["is_html"])
        self.assertEqual(
            html["links"],
            [{"text": "View your order",
              "url": "https://shopsphere.example/orders/1"}],
        )

    def test_password_form_flagged(self):
        body = (
            '<html><body><form action="https://collect.example/x">'
            '<input type="password" name="pw"></form></body></html>'
        )
        names = signal_names(make_email(BASE_HEADERS, body))
        self.assertIn("HTML form in the email asks for a password", names)
        self.assertIn(
            "HTML form posts to a different domain than the sender", names)

    def test_same_domain_form_without_password_is_quiet(self):
        body = (
            '<html><body><form action="https://shopsphere.example/search">'
            '<input type="text" name="q"></form></body></html>'
        )
        names = signal_names(make_email(BASE_HEADERS, body))
        self.assertFalse(any("form" in n.lower() for n in names))

    def test_hidden_text_flagged_and_kept_out_of_visible(self):
        body = (
            '<html><body><p>Hello Alex</p>'
            '<div style="display:none">secret stuffed words</div>'
            "</body></html>"
        )
        html = detector.parse_html(body)
        self.assertEqual(html["hidden_text"], ["secret stuffed words"])
        self.assertNotIn("secret", html["visible_text"])
        names = signal_names(make_email(BASE_HEADERS, body))
        self.assertIn("Hidden text in the HTML (invisible to readers)", names)

    def test_white_on_white_and_zero_font_are_hidden(self):
        for style in ("color:#ffffff", "font-size:0px", "visibility:hidden"):
            html = detector.parse_html(
                f'<html><body><span style="{style}">stuffed</span>'
                "</body></html>"
            )
            self.assertEqual(html["hidden_text"], ["stuffed"], style)

    def test_script_and_meta_refresh_flagged(self):
        body = (
            '<html><head><meta http-equiv="refresh" '
            'content="0; url=https://collect.example"></head>'
            "<body><p>Hi</p><script>alert(1)</script></body></html>"
        )
        names = signal_names(make_email(BASE_HEADERS, body))
        self.assertIn("Script or iframe tag in the email HTML", names)
        self.assertIn("Meta refresh redirects away from the email", names)


class NewSampleTests(unittest.TestCase):
    def test_phishing_07_is_phishing_with_auth_signals(self):
        report = detector.analyze(
            detector.load_sample("phishing_07_auth_fail_html"))
        self.assertEqual(report["verdict"], "PHISHING")
        self.assertEqual(
            report["authentication"],
            {"spf": "fail", "dkim": "fail", "dmarc": "fail"},
        )

    def test_legit_06_authenticated_is_legitimate(self):
        report = detector.analyze(detector.load_sample("legit_06_authenticated"))
        self.assertEqual(report["verdict"], "LEGITIMATE")
        self.assertEqual(report["rule_score"], 0)
        self.assertEqual(
            report["authentication"],
            {"spf": "pass", "dkim": "pass", "dmarc": "pass"},
        )


if __name__ == "__main__":
    unittest.main()
