// RecognizedText.swift
// What the reader saw: lines of text with their positions in the frame.
// Positions are normalised 0...1 with the origin at the TOP-LEFT, so
// the camera overlay, the question box and the choice boxes all speak
// the same coordinates. Pure Swift — no Vision types here — so the
// layout rules can be tested anywhere.
//
// The key rule: the reader returns every word inside the frame,
// including papers on the desk beside the phone. I rebuild the read
// from the words' positions and keep only the column the question and
// its choice rows sit in, so desk print and symbol scraps never reach
// the text box, the question, or the on-camera boxes.

import Foundation

/// A box in the frame, normalised 0...1, origin top-left.
public struct TextBox: Sendable, Equatable {
    public var x0: Double
    public var y0: Double
    public var x1: Double
    public var y1: Double

    public init(x0: Double, y0: Double, x1: Double, y1: Double) {
        self.x0 = x0; self.y0 = y0; self.x1 = x1; self.y1 = y1
    }

    public var width: Double { x1 - x0 }
    public var height: Double { y1 - y0 }
    public var centerX: Double { (x0 + x1) / 2 }
    public var centerY: Double { (y0 + y1) / 2 }

    public func union(_ other: TextBox) -> TextBox {
        TextBox(x0: min(x0, other.x0), y0: min(y0, other.y0),
                x1: max(x1, other.x1), y1: max(y1, other.y1))
    }

    public func insetBy(dx: Double, dy: Double) -> TextBox {
        TextBox(x0: max(0, x0 - dx), y0: max(0, y0 - dy),
                x1: min(1, x1 + dx), y1: min(1, y1 + dy))
    }
}

/// One line the reader found, with its position and confidence.
public struct RecognizedLine: Sendable {
    public let text: String
    public let box: TextBox
    public let confidence: Float
    public init(text: String, box: TextBox, confidence: Float) {
        self.text = text; self.box = box; self.confidence = confidence
    }
}

/// A whole read of one frame (or one cropped band).
public struct RecognizedText: Sendable {
    public let lines: [RecognizedLine]

    public init(lines: [RecognizedLine]) { self.lines = lines }

    /// The read as plain text, one line per row, top to bottom.
    public var text: String {
        lines.sorted { $0.box.centerY < $1.box.centerY }
            .map { $0.text }.joined(separator: "\n")
    }

    /// How good this read is: average confidence weighted by words,
    /// plus a bonus when it carries choices and a question mark. Used
    /// to pick the sharpest frame out of a burst.
    public func qualityScore() -> Double {
        guard !lines.isEmpty else { return 0 }
        let words = lines.reduce(0) { $0 + $1.text.split(separator: " ").count }
        let avgConf = lines.reduce(0.0) { $0 + Double($1.confidence) } / Double(lines.count)
        var score = avgConf * Double(words)
        let choiceLines = lines.filter { isChoiceLine($0.text) }.count
        if choiceLines >= 3 { score += 10 }
        if lines.contains(where: { $0.text.contains("?") }) { score += 2 }
        return score
    }

    /// Keep only the column the question and choices sit in. The column
    /// is defined by the lettered choice lines (and the question line);
    /// anything whose centre sits outside it — desk papers, symbol
    /// scraps — is dropped. With no anchors, the read is returned as-is.
    public func mainColumn() -> RecognizedText {
        let anchors = lines.filter { isChoiceLine($0.text) || isQuestionLine($0.text) }
        if !anchors.isEmpty {
            // Select one horizontal anchor cluster instead of allowing a
            // question in one column and choices in another to widen the
            // crop across the entire camera frame.
            var selectedAnchors: [RecognizedLine] = []
            var selectedScore = -Double.infinity
            for seed in anchors {
                let cluster = anchors.filter { abs($0.box.x0 - seed.box.x0) <= 0.22 }
                let choices = cluster.filter { isChoiceLine($0.text) }.count
                let words = cluster.reduce(0) { $0 + $1.text.split(separator: " ").count }
                let confidence = cluster.reduce(0.0) { $0 + Double($1.confidence) } / Double(cluster.count)
                let score = Double(cluster.count) + Double(choices) * 2.5
                    + Double(words) * 0.08 + confidence * 0.5
                if score > selectedScore {
                    selectedScore = score
                    selectedAnchors = cluster
                }
            }
            var lo = selectedAnchors.map { $0.box.x0 }.min() ?? 0
            var hi = selectedAnchors.map { $0.box.x1 }.max() ?? 1
            lo = max(0, lo - 0.07)
            hi = min(1, hi + 0.07)
            let kept = lines.filter { line in
                guard line.box.centerX >= lo && line.box.centerX <= hi else { return false }
                let trimmed = line.text.trimmingCharacters(in: .whitespaces)
                if trimmed.count < 2 && line.confidence < 0.6 { return false }
                return true
            }
            return RecognizedText(lines: kept)
        }

        // No question-mark or A/B/C/D anchors were recognized. Do not
        // silently return the whole camera frame: select the strongest
        // left-aligned text column as a conservative fallback.
        guard lines.count > 1 else { return self }
        var best: [RecognizedLine] = []
        var bestScore = -Double.infinity
        for edge in lines.map({ $0.box.x0 }) {
            let cluster = lines.filter { abs($0.box.x0 - edge) <= 0.14 }
            guard cluster.count >= 2 else { continue }
            let words = cluster.reduce(0) { $0 + $1.text.split(separator: " ").count }
            let confidence = cluster.reduce(0.0) { $0 + Double($1.confidence) } / Double(cluster.count)
            let center = cluster.map { $0.box.centerX }.reduce(0, +) / Double(cluster.count)
            let centrality = 1.0 - min(1.0, abs(center - 0.5) * 1.5)
            let score = Double(words) * confidence + Double(cluster.count) * 0.35 + centrality * 0.5
            if score > bestScore { bestScore = score; best = cluster }
        }
        // If no aligned column can be established, preserve the original
        // read rather than silently deleting a short one-line question.
        return RecognizedText(lines: best.count >= 2 ? best : lines)
    }

    /// Mean Vision recognition confidence. This is text-recognition confidence,
    /// not a calibrated probability that the extracted answer is correct.
    public var ocrConfidencePercent: Int? {
        guard !lines.isEmpty else { return nil }
        let mean = lines.reduce(0.0) { $0 + Double($1.confidence) } / Double(lines.count)
        return Int((mean * 100).rounded())
    }

    /// Unique A–E labels found both as separate OCR rows and inline
    /// on a single row (common in compact quiz interfaces).
    public var choiceLabels: [String] {
        var labels = Set(choiceBoxes().map { $0.letter })
        let inlinePattern = #"(?:^|\s)\(?([A-Ea-e])\s*[\)\.\:\-]\s+\S"#
        for line in lines {
            for match in allMatchRanges(inlinePattern, in: line.text) {
                if match.captures.indices.contains(1) {
                    labels.insert(match.captures[1].uppercased())
                }
            }
        }
        return labels.sorted()
    }

    public var detectedChoiceCount: Int { choiceLabels.count }

    /// A conservative structural check. It accepts two-choice questions,
    /// but flags missing starting labels or gaps such as A, B, D.
    public var choiceSequenceIsComplete: Bool {
        let labels = choiceLabels
        guard !labels.isEmpty else { return true }
        let expected = Array(["A", "B", "C", "D", "E"].prefix(labels.count))
        return labels == expected
    }

    public var likelyMultipleChoice: Bool {
        let stem = lines.sorted { $0.box.centerY < $1.box.centerY }
            .prefix { !isChoiceLine($0.text) }
            .map(\.text).joined(separator: " ")
        return regexContains(#"\b(which of the following|select one|choose one|multiple[- ]choice|best answer|correct option)\b"#,
                             in: stem, options: [.caseInsensitive])
    }

    public var hasIncompleteChoices: Bool {
        if likelyMultipleChoice && choiceLabels.count < 2 { return true }
        return !choiceLabels.isEmpty && (choiceLabels.count < 2 || !choiceSequenceIsComplete)
    }

    public var hasQuestionStem: Bool {
        let sorted = lines.sorted { $0.box.centerY < $1.box.centerY }
        let stemLines = sorted.prefix { !isChoiceLine($0.text) }
        guard !stemLines.isEmpty else { return false }
        if stemLines.contains(where: { isQuestionLine($0.text) }) { return true }
        let stemText = stemLines.map(\.text).joined(separator: " ")
        return choiceBoxes().count >= 2 && stemText.trimmingCharacters(in: .whitespaces).count >= 12
    }

    /// The box covering the question's lines — the stem lines before
    /// the first choice line — for the amber QUESTION box on camera.
    public func stemBox() -> TextBox? {
        let sorted = lines.sorted { $0.box.centerY < $1.box.centerY }
        var stem: [RecognizedLine] = []
        for line in sorted {
            if isChoiceLine(line.text) { break }
            stem.append(line)
        }
        guard !stem.isEmpty else { return nil }
        return stem.map { $0.box }.reduce(stem[0].box) { $0.union($1) }
    }

    /// The box of the choice whose text matches `answerText` (by text,
    /// never by letter), or the choice under `letter` as a fallback.
    public func optionBox(letter: String, answerText: String?) -> TextBox? {
        let sorted = lines.sorted { $0.box.centerY < $1.box.centerY }
        if let answerText = answerText, !answerText.isEmpty {
            let norm = normText(answerText)
            // Full text match first.
            for line in sorted where isChoiceLine(line.text) {
                if normText(choiceText(of: line.text)) == norm { return line.box }
            }
            // Then a strong token match.
            let aToks = Set(norm.split(separator: " ").map(String.init).filter { $0.count >= 3 })
            if !aToks.isEmpty {
                var best: (TextBox, Int)?
                for line in sorted where isChoiceLine(line.text) {
                    let toks = Set(normText(choiceText(of: line.text)).split(separator: " ").map(String.init))
                    let hits = aToks.intersection(toks).count
                    if hits == aToks.count && (best == nil || hits > best!.1) { best = (line.box, hits) }
                }
                if let best = best { return best.0 }
            }
        }
        for line in sorted where choiceLetter(of: line.text) == letter.uppercased() {
            return line.box
        }
        return nil
    }

    /// The boxes of every choice found, in letter order.
    public func choiceBoxes() -> [(letter: String, box: TextBox)] {
        lines.filter { isChoiceLine($0.text) }
            .compactMap { line -> (String, TextBox)? in
                guard let l = choiceLetter(of: line.text) else { return nil }
                return (l, line.box)
            }
            .sorted { $0.0 < $1.0 }
    }

    // MARK: - Line shapes

    private func isChoiceLine(_ text: String) -> Bool {
        regexContains(#"^\s*\(?[A-Ea-e]\s*[\)\.\:\-]\s*\S"#, in: text)
    }

    private func isQuestionLine(_ text: String) -> Bool {
        text.contains("?")
            || regexContains(#"^\s*(?:question\s*)?\d{1,3}\s*[\)\.\:]\s+\S"#, in: text, options: [.caseInsensitive])
            || regexContains(#"^\s*(what|which|who|whom|whose|where|when|why|how|find|calculate|determine|identify|select|choose|name|define)\b"#,
                             in: text, options: [.caseInsensitive])
    }

    private func choiceLetter(of text: String) -> String? {
        firstMatch(#"^\s*\(?([A-Ea-e])\s*[\)\.\:\-]"#, in: text).map { $0[1].uppercased() }
    }

    private func choiceText(of text: String) -> String {
        if let m = firstMatch(#"^\s*\(?[A-Ea-e]\s*[\)\.\:\-]\s*(.+)$"#, in: text) { return m[1] }
        return text
    }
}
