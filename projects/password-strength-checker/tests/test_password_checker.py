"""Unit tests for the Password Strength Checker. Run: python -m unittest discover -s tests -v"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from password_checker import (  # noqa: E402
    COMMON_WORDS,
    PASSPHRASE_WORDS,
    analyze_password,
    generate_passphrase,
    main,
    rating_for,
)


class TestRatings(unittest.TestCase):
    def test_rating_bands(self):
        self.assertEqual(rating_for(0), "Very Weak")
        self.assertEqual(rating_for(25), "Weak")
        self.assertEqual(rating_for(50), "Fair")
        self.assertEqual(rating_for(70), "Strong")
        self.assertEqual(rating_for(90), "Very Strong")


class TestScoring(unittest.TestCase):
    def test_common_password_scores_zero(self):
        self.assertEqual(analyze_password("password")["score"], 0)
        self.assertEqual(analyze_password("123456")["score"], 0)

    def test_empty_password(self):
        result = analyze_password("")
        self.assertEqual(result["score"], 0)
        self.assertEqual(result["rating"], "Very Weak")

    def test_long_passphrase_beats_short_complex(self):
        passphrase = analyze_password("correct horse battery staple")
        short = analyze_password("Tr0ub4dor&3")
        self.assertGreater(passphrase["score"], short["score"])
        self.assertEqual(passphrase["rating"], "Strong")

    def test_long_random_password_is_very_strong(self):
        result = analyze_password("J7#kP9!mQ2$vX8@wL4&zT1a")
        self.assertEqual(result["score"], 80)
        self.assertEqual(result["rating"], "Very Strong")

    def test_sequence_is_penalized(self):
        with_seq = analyze_password("Abcdefgh1234!")
        # Same length/variety without a sequence scores higher.
        without_seq = analyze_password("Akdjehfi1934!")
        self.assertLess(with_seq["score"], without_seq["score"])
        self.assertTrue(any("sequence" in issue for issue in with_seq["issues"]))

    def test_username_is_flagged(self):
        result = analyze_password("JamesThao2026!", username="JamesThao")
        self.assertTrue(any("username" in issue for issue in result["issues"]))

    def test_repeated_characters_are_penalized(self):
        result = analyze_password("Aaaabbbb1234!")
        self.assertTrue(any("repeated" in issue for issue in result["issues"]))


class TestPassphraseGenerator(unittest.TestCase):
    def test_wordlist_is_256_unique_lowercase_words(self):
        self.assertEqual(len(PASSPHRASE_WORDS), 256)
        self.assertEqual(len(set(PASSPHRASE_WORDS)), 256)
        self.assertTrue(all(word.islower() and word.isalpha()
                            for word in PASSPHRASE_WORDS))

    def test_wordlist_has_no_common_password_words(self):
        for word in PASSPHRASE_WORDS:
            self.assertFalse(any(common in word for common in COMMON_WORDS), word)

    def test_entropy_is_eight_bits_per_word(self):
        pick_first = lambda words: words[0]  # noqa: E731
        self.assertEqual(
            generate_passphrase(6, choice=pick_first)["entropy_bits"], 48.0)
        self.assertEqual(
            generate_passphrase(8, choice=pick_first)["entropy_bits"], 64.0)

    def test_generated_phrase_uses_wordlist_and_separator(self):
        picks = iter(["anchor", "berry", "candle", "dune", "ember", "fjord"])
        result = generate_passphrase(6, separator=".", choice=lambda words: next(picks))
        self.assertEqual(result["passphrase"], "anchor.berry.candle.dune.ember.fjord")
        self.assertEqual(result["word_count"], 6)

    def test_capitalize_and_add_number(self):
        result = generate_passphrase(
            4, capitalize=True, add_number=True,
            choice=lambda words: "anchor", randbelow=lambda n: 7)
        self.assertEqual(result["passphrase"], "Anchor-Anchor-Anchor-Anchor-07")

    def test_word_count_bounds_are_enforced(self):
        with self.assertRaises(ValueError):
            generate_passphrase(3)
        with self.assertRaises(ValueError):
            generate_passphrase(11)

    def test_default_generator_scores_strong(self):
        # Any 6-word phrase from this list is long with a separator,
        # so the checker half of the tool rates it Strong or better.
        for _ in range(25):
            result = generate_passphrase(6)
            self.assertGreaterEqual(result["score"], 60)
            self.assertEqual(len(result["passphrase"].split("-")), 6)

    def test_cli_rejects_out_of_range_words(self):
        with self.assertRaises(SystemExit) as caught:
            main(["--generate", "--words", "3"])
        self.assertEqual(caught.exception.code, 2)

    def test_cli_rejects_out_of_range_count(self):
        with self.assertRaises(SystemExit) as caught:
            main(["--generate", "--count", "21"])
        self.assertEqual(caught.exception.code, 2)


if __name__ == "__main__":
    unittest.main()
