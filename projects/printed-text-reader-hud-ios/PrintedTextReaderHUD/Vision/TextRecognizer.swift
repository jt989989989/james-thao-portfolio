// TextRecognizer.swift
// On-device visual text recognition using Apple's Vision framework.
// The recognizer preserves word/line positions for HUD overlays and
// uses a confidence-driven multi-pass strategy when the first read is
// weak. No camera image leaves the device.

import Foundation
import Vision
import CoreImage

public final class TextRecognizer {
    private let ciContext = CIContext()

    public init() {}

    /// Read one image with Vision. Accurate recognition is the default;
    /// language correction can be disabled for a retry where preserving
    /// operators, abbreviations, identifiers and technical tokens matters.
    public func recognize(_ cgImage: CGImage) async -> RecognizedText {
        await recognize(cgImage, languageCorrection: true)
    }

    private func recognize(_ cgImage: CGImage, languageCorrection: Bool) async -> RecognizedText {
        await Task.detached(priority: .userInitiated) {
            let request = VNRecognizeTextRequest()
            request.recognitionLevel = .accurate
            request.usesLanguageCorrection = languageCorrection
            request.recognitionLanguages = ["en-US"]
            // Include smaller print commonly found in answer choices and
            // photographed screens. Vision uses this as a lower text-height
            // threshold, not as a promise that every tiny glyph is readable.
            request.minimumTextHeight = 0.004

            let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
            do {
                try handler.perform([request])
            } catch {
                return RecognizedText(lines: [])
            }

            let lines: [RecognizedLine] = (request.results ?? []).compactMap { result in
                guard let observation = result as? VNRecognizedTextObservation,
                      let candidate = observation.topCandidates(1).first else { return nil }
                let bounds = observation.boundingBox
                // Vision's origin is bottom-left; HUD coordinates are top-left.
                let box = TextBox(x0: Double(bounds.minX), y0: Double(1 - bounds.maxY),
                                  x1: Double(bounds.maxX), y1: Double(1 - bounds.minY))
                return RecognizedLine(text: candidate.string, box: box,
                                      confidence: observation.confidence)
            }
            return RecognizedText(lines: lines)
        }.value
    }

    /// Read once, then spend extra recognition work only when the first
    /// result looks incomplete or weak. This avoids multiplying latency
    /// on already-clear frames while giving difficult frames alternate
    /// image preparation and language-model settings.
    public func recognizeWithPolarityRetry(_ cgImage: CGImage) async -> RecognizedText {
        let normal = await recognize(cgImage)
        let normalColumn = normal.mainColumn()
        let normalScore = normalColumn.qualityScore()
        let choiceCount = normalColumn.choiceBoxes().count

        // A strong, structurally complete read needs no extra passes.
        let needsRetry = normalScore < 18 || (choiceCount > 0 && choiceCount < 3)
        guard needsRetry else { return normal }

        var candidates: [RecognizedText] = [normal]

        // Contrast + luminance sharpening helps low-contrast print, mild
        // blur and screen captures without changing the source frame.
        if let enhanced = enhancedImage(cgImage) {
            candidates.append(await recognize(enhanced))
        }

        // Language correction can turn symbols, product names and technical
        // vocabulary into ordinary words. Compare a no-correction pass too.
        candidates.append(await recognize(cgImage, languageCorrection: false))

        // Dark interfaces sometimes read better after polarity inversion.
        if meanLuminance(of: cgImage) < 0.48,
           let inverted = invertedImage(cgImage) {
            candidates.append(await recognize(inverted))
        }

        // Rank the question's main column, not unrelated text elsewhere in
        // the frame. Keep the complete winning read so existing layout logic
        // can still apply its own column filtering and coordinate mapping.
        return candidates.max {
            $0.mainColumn().qualityScore() < $1.mainColumn().qualityScore()
        } ?? normal
    }

    /// Read only a band of the image (tap to focus, or the choice rows
    /// on their own), enlarged, with every box mapped back into frame
    /// coordinates so the camera overlay still lands in the right place.
    public func recognizeBand(_ cgImage: CGImage, band: TextBox) async -> RecognizedText {
        let w = cgImage.width, h = cgImage.height
        let rect = CGRect(x: Int(band.x0 * Double(w)), y: Int((1 - band.y1) * Double(h)),
                          width: max(1, Int(band.width * Double(w))),
                          height: max(1, Int(band.height * Double(h))))
        guard let cropped = cgImage.cropping(to: rect) else { return RecognizedText(lines: []) }
        let read = await recognizeWithPolarityRetry(cropped)
        return mapBand(read, band: band)
    }

    /// The same band, in black-and-white with boosted contrast — the
    /// retry when a choices band comes back with fewer than three
    /// choices (white text on dark pills reads better this way).
    public func recognizeBandBlackAndWhite(_ cgImage: CGImage, band: TextBox) async -> RecognizedText {
        let w = cgImage.width, h = cgImage.height
        let rect = CGRect(x: Int(band.x0 * Double(w)), y: Int((1 - band.y1) * Double(h)),
                          width: max(1, Int(band.width * Double(w))),
                          height: max(1, Int(band.height * Double(h))))
        guard let cropped = cgImage.cropping(to: rect) else { return RecognizedText(lines: []) }
        let ci = CIImage(cgImage: cropped)
        guard let bw = CIFilter(name: "CIColorControls", parameters: [
            kCIInputImageKey: ci,
            kCIInputSaturationKey: 0,
            kCIInputContrastKey: 1.35,
            kCIInputBrightnessKey: 0.05
        ])?.outputImage,
        let bwCG = ciContext.createCGImage(bw, from: bw.extent) else {
            return await recognizeBand(cgImage, band: band)
        }
        let read = await recognizeWithPolarityRetry(bwCG)
        return mapBand(read, band: band)
    }

    private func mapBand(_ read: RecognizedText, band: TextBox) -> RecognizedText {
        let mapped = read.lines.map { line in
            let b = line.box
            return RecognizedLine(
                text: line.text,
                box: TextBox(x0: band.x0 + b.x0 * band.width,
                             y0: band.y0 + b.y0 * band.height,
                             x1: band.x0 + b.x1 * band.width,
                             y1: band.y0 + b.y1 * band.height),
                confidence: line.confidence)
        }
        return RecognizedText(lines: mapped)
    }

    // MARK: - Image helpers

    /// Build a separate contrast/sharpness candidate. The original camera
    /// image is never modified and all processing remains on-device.
    private func enhancedImage(_ cgImage: CGImage) -> CGImage? {
        let input = CIImage(cgImage: cgImage)
        guard let adjusted = CIFilter(name: "CIColorControls", parameters: [
            kCIInputImageKey: input,
            kCIInputSaturationKey: 0,
            kCIInputContrastKey: 1.18,
            kCIInputBrightnessKey: 0.01
        ])?.outputImage,
        let sharpened = CIFilter(name: "CISharpenLuminance", parameters: [
            kCIInputImageKey: adjusted,
            kCIInputSharpnessKey: 0.35
        ])?.outputImage else { return nil }
        return ciContext.createCGImage(sharpened, from: sharpened.extent)
    }

    private func meanLuminance(of cgImage: CGImage) -> Double {
        let ci = CIImage(cgImage: cgImage)
        guard let filter = CIFilter(name: "CIAreaAverage", parameters: [
            kCIInputImageKey: ci,
            kCIInputExtentKey: CIVector(cgRect: ci.extent)
        ]), let out = filter.outputImage else { return 0.5 }
        var pixel = [UInt8](repeating: 0, count: 4)
        pixel.withUnsafeMutableBytes { buffer in
            guard let address = buffer.baseAddress else { return }
            ciContext.render(out, toBitmap: address, rowBytes: 4,
                             bounds: CGRect(x: 0, y: 0, width: 1, height: 1),
                             format: .RGBA8, colorSpace: CGColorSpaceCreateDeviceRGB())
        }
        return Double(pixel[0]) / 255 * 0.299 + Double(pixel[1]) / 255 * 0.587 + Double(pixel[2]) / 255 * 0.114
    }

    private func invertedImage(_ cgImage: CGImage) -> CGImage? {
        let ci = CIImage(cgImage: cgImage)
        guard let inverted = CIFilter(name: "CIColorInvert", parameters: [
            kCIInputImageKey: ci
        ])?.outputImage else { return nil }
        return ciContext.createCGImage(inverted, from: inverted.extent)
    }
}
