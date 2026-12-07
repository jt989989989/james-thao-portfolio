"""Tests for the Phishing Email Detector v3: trainable model + accuracy report.

Run from the project folder:
    python -m unittest discover -s tests -v
"""

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from phishing_detector import (  # noqa: E402
    MODEL,
    WordModel,
    build_model,
    compute_metrics,
    evaluate,
    format_evaluation,
    load_labeled_dir,
    main,
)

PROJECT = Path(__file__).resolve().parent.parent
TESTSET = PROJECT / "testset"


def make_labeled_dir(base: Path, phishing: dict, legit: dict) -> Path:
    """Build a labeled folder under base from {filename: text} maps."""
    for label, files in (("phishing", phishing), ("legit", legit)):
        side = base / label
        side.mkdir(parents=True, exist_ok=True)
        for name, text in files.items():
            (side / name).write_text(text, encoding="utf-8")
    return base


class TestLoadLabeledDir(unittest.TestCase):
    def test_loads_shipped_testset(self):
        labeled = load_labeled_dir(TESTSET)
        self.assertEqual(len(labeled["phishing"]), 4)
        self.assertEqual(len(labeled["legit"]), 4)
        self.assertEqual(
            [name for name, _ in labeled["phishing"]],
            [
                "test_phishing_01_gift_card",
                "test_phishing_02_account_verify",
                "test_phishing_03_invoice",
                "test_phishing_04_password_reset",
            ],
        )

    def test_missing_folder_raises(self):
        with self.assertRaises(FileNotFoundError):
            load_labeled_dir(PROJECT / "no_such_folder")

    def test_missing_subfolder_raises(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "phishing").mkdir()
            (root / "phishing" / "a.txt").write_text("hello", encoding="utf-8")
            with self.assertRaises(ValueError):
                load_labeled_dir(root)

    def test_empty_side_raises(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = make_labeled_dir(
                Path(tmp), {"a.txt": "phish"}, {}
            )
            with self.assertRaises(ValueError):
                load_labeled_dir(root)

    def test_non_txt_files_ignored(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = make_labeled_dir(
                Path(tmp),
                {"a.txt": "phish", "notes.md": "not an email"},
                {"b.txt": "legit", "photo.png": "not an email"},
            )
            labeled = load_labeled_dir(root)
            self.assertEqual(len(labeled["phishing"]), 1)
            self.assertEqual(len(labeled["legit"]), 1)


class TestModelPersistence(unittest.TestCase):
    def test_save_load_round_trip_keeps_predictions(self):
        probe = (
            "URGENT verify your password immediately or your account will "
            "be suspended within 24 hours"
        )
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "model.json"
            MODEL.save(path)
            loaded = WordModel.load(path)
        self.assertEqual(loaded.n_phish, MODEL.n_phish)
        self.assertEqual(loaded.n_legit, MODEL.n_legit)
        self.assertEqual(loaded.vocab, MODEL.vocab)
        self.assertEqual(
            loaded.phishing_probability(probe),
            MODEL.phishing_probability(probe),
        )

    def test_saved_model_is_plain_json_with_format_marker(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "model.json"
            MODEL.save(path)
            data = json.loads(path.read_text(encoding="utf-8"))
        self.assertEqual(data["format"], "phishing-detector-model")
        self.assertEqual(data["n_phish"], 10)
        self.assertEqual(data["n_legit"], 10)

    def test_load_bad_json_raises(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "model.json"
            path.write_text("{not json", encoding="utf-8")
            with self.assertRaises(ValueError):
                WordModel.load(path)

    def test_load_wrong_shape_raises(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "model.json"
            path.write_text(json.dumps({"foo": 1}), encoding="utf-8")
            with self.assertRaises(ValueError):
                WordModel.load(path)

    def test_load_missing_file_raises(self):
        with self.assertRaises(FileNotFoundError):
            WordModel.load(PROJECT / "no_such_model.json")


class TestTrain(unittest.TestCase):
    NOVEL_PHISHING = (
        "Your cryptowallet backup phrase is needed to restore your vault. "
        "Enter your 12-word recovery phrase now or your funds will be "
        "locked forever."
    )

    def test_training_on_new_phrasing_raises_its_probability(self):
        before, _ = MODEL.phishing_probability(self.NOVEL_PHISHING)
        trained = build_model([self.NOVEL_PHISHING], [])
        after, _ = trained.phishing_probability(self.NOVEL_PHISHING)
        self.assertGreater(after, before)
        self.assertGreater(after, 0.8)

    def test_build_model_counts_include_extras(self):
        trained = build_model(["phish one", "phish two"], ["legit one"])
        self.assertEqual(trained.n_phish, 12)
        self.assertEqual(trained.n_legit, 11)

    def test_training_does_not_change_the_global_model(self):
        build_model([self.NOVEL_PHISHING], [])
        self.assertEqual(MODEL.n_phish, 10)
        self.assertEqual(MODEL.n_legit, 10)


class TestComputeMetrics(unittest.TestCase):
    def test_known_confusion_case(self):
        rows = [
            {"expected": "phishing", "predicted_phishing": True, "verdict": "PHISHING"},
            {"expected": "phishing", "predicted_phishing": True, "verdict": "PHISHING"},
            {"expected": "phishing", "predicted_phishing": False, "verdict": "LEGITIMATE"},
            {"expected": "legit", "predicted_phishing": True, "verdict": "PHISHING"},
            {"expected": "legit", "predicted_phishing": False, "verdict": "LEGITIMATE"},
            {"expected": "legit", "predicted_phishing": False, "verdict": "LEGITIMATE"},
            {"expected": "legit", "predicted_phishing": False, "verdict": "LEGITIMATE"},
        ]
        metrics = compute_metrics(rows)
        # tp=2, fp=1, tn=3, fn=1 out of 7
        self.assertEqual(metrics["total"], 7)
        self.assertEqual(metrics["true_positives"], 2)
        self.assertEqual(metrics["false_positives"], 1)
        self.assertEqual(metrics["true_negatives"], 3)
        self.assertEqual(metrics["false_negatives"], 1)
        self.assertAlmostEqual(metrics["accuracy"], 5 / 7)
        self.assertAlmostEqual(metrics["precision"], 2 / 3)
        self.assertAlmostEqual(metrics["recall"], 2 / 3)
        self.assertAlmostEqual(metrics["f1"], 2 / 3)

    def test_empty_rows_do_not_crash(self):
        metrics = compute_metrics([])
        self.assertEqual(metrics["total"], 0)
        self.assertEqual(metrics["accuracy"], 0.0)
        self.assertEqual(metrics["precision"], 0.0)
        self.assertEqual(metrics["recall"], 0.0)
        self.assertEqual(metrics["f1"], 0.0)

    def test_no_predicted_phishing_means_zero_precision(self):
        rows = [
            {"expected": "phishing", "predicted_phishing": False, "verdict": "LEGITIMATE"},
            {"expected": "legit", "predicted_phishing": False, "verdict": "LEGITIMATE"},
        ]
        metrics = compute_metrics(rows)
        self.assertEqual(metrics["precision"], 0.0)
        self.assertEqual(metrics["recall"], 0.0)
        self.assertEqual(metrics["accuracy"], 0.5)


class TestEvaluate(unittest.TestCase):
    def test_evaluate_testset_structure(self):
        result = evaluate(MODEL, load_labeled_dir(TESTSET))
        self.assertEqual(len(result["rows"]), 8)
        metrics = result["metrics"]
        self.assertEqual(metrics["total"], 8)
        self.assertEqual(
            metrics["true_positives"] + metrics["false_positives"]
            + metrics["true_negatives"] + metrics["false_negatives"],
            8,
        )
        self.assertGreaterEqual(metrics["accuracy"], 0.0)
        self.assertLessEqual(metrics["accuracy"], 1.0)
        self.assertEqual(
            metrics["suspicious"],
            sum(1 for r in result["rows"] if r["verdict"] == "SUSPICIOUS"),
        )

    def test_evaluate_testset_accuracy(self):
        # The held-out testset is fair, not trick mail: the built-in model
        # should catch at least 7 of the 8.
        result = evaluate(MODEL, load_labeled_dir(TESTSET))
        self.assertGreaterEqual(result["metrics"]["accuracy"], 0.875)
        self.assertEqual(result["metrics"]["false_positives"], 0)

    def test_evaluate_reports_every_miss_by_name(self):
        result = evaluate(MODEL, load_labeled_dir(TESTSET))
        text = format_evaluation(result)
        self.assertIn("Accuracy report", text)
        self.assertIn("Confusion matrix", text)
        self.assertIn("Accuracy:", text)
        self.assertIn("Precision:", text)
        self.assertIn("Recall:", text)
        self.assertIn("F1 score:", text)
        for row in result["rows"]:
            self.assertIn(row["name"], text)

    def test_evaluate_after_training_on_testset_improves_it(self):
        # Training on the very set you evaluate flatters the result — the
        # CLI warns about it — but the mechanics must still hold: accuracy
        # after training on the testset is at least as good as before.
        labeled = load_labeled_dir(TESTSET)
        before = evaluate(MODEL, labeled)
        trained = build_model(
            [text for _, text in labeled["phishing"]],
            [text for _, text in labeled["legit"]],
        )
        after = evaluate(trained, labeled)
        self.assertGreaterEqual(
            after["metrics"]["accuracy"], before["metrics"]["accuracy"]
        )


class TestEvaluateCLI(unittest.TestCase):
    def test_evaluate_bad_folder_exits_2(self):
        self.assertEqual(main(["--evaluate", "no_such_folder"]), 2)

    def test_train_bad_folder_exits_2(self):
        self.assertEqual(main(["--train", "no_such_folder"]), 2)

    def test_load_model_and_train_conflict_exits_2(self):
        self.assertEqual(
            main(["--train", str(TESTSET), "--load-model", "model.json"]), 2
        )

    def test_load_missing_model_exits_2(self):
        self.assertEqual(main(["--load-model", "no_such_model.json"]), 2)

    def test_train_save_load_evaluate_round_trip(self):
        with tempfile.TemporaryDirectory() as tmp:
            model_path = Path(tmp) / "my_model.json"
            self.assertEqual(
                main(["--train", str(TESTSET), "--save-model", str(model_path)]),
                0,
            )
            self.assertTrue(model_path.exists())
            saved = json.loads(model_path.read_text(encoding="utf-8"))
            self.assertEqual(saved["n_phish"], 14)
            self.assertEqual(saved["n_legit"], 14)
            # Scoring with the saved model on the same folder exits 0:
            # accuracy on its own training set is high by construction.
            self.assertEqual(
                main(["--load-model", str(model_path),
                      "--evaluate", str(TESTSET)]),
                0,
            )

    def test_evaluate_exit_code_matches_accuracy(self):
        result = evaluate(MODEL, load_labeled_dir(TESTSET))
        expected = 0 if result["metrics"]["accuracy"] >= 0.8 else 1
        self.assertEqual(main(["--evaluate", str(TESTSET)]), expected)


if __name__ == "__main__":
    unittest.main()
