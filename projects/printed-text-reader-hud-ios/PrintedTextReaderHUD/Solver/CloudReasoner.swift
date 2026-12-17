import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

public struct CloudAnswer: Codable, Sendable {
    public let status: String
    public let answer_text: String
    public let answer_letter: String
    public let rationale: String
    public let confidence: Double
}

public struct CloudReasoner: Sendable {
    public init() {}

    /// Sends OCR text only. This client has no image, pixel-buffer, or
    /// camera-frame parameter by design.
    public func answer(endpoint: String, question: String, options: [ChoiceOption]) async throws -> CloudAnswer {
        guard let url = URL(string: endpoint),
              url.scheme?.lowercased() == "https",
              url.host != nil else {
            throw CloudReasonerError.invalidEndpoint
        }
        let cleanQuestion = question.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleanQuestion.isEmpty, cleanQuestion.count <= 5000 else {
            throw CloudReasonerError.invalidQuestion
        }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.timeoutInterval = 20
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        let payload = CloudRequest(
            question: cleanQuestion,
            options: options.map { CloudOption(letter: $0.letter, text: $0.text) }
        )
        request.httpBody = try JSONEncoder().encode(payload)

        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw CloudReasonerError.invalidResponse
        }
        guard (200..<300).contains(http.statusCode) else {
            throw CloudReasonerError.server(http.statusCode)
        }
        let decoded = try JSONDecoder().decode(CloudAnswer.self, from: data)
        guard ["solved", "uncertain"].contains(decoded.status),
              decoded.confidence.isFinite else {
            throw CloudReasonerError.invalidResponse
        }
        return CloudAnswer(status: decoded.status,
                           answer_text: decoded.answer_text,
                           answer_letter: decoded.answer_letter,
                           rationale: decoded.rationale,
                           confidence: min(1, max(0, decoded.confidence)))
    }
}

private struct CloudRequest: Encodable {
    let question: String
    let options: [CloudOption]
}
private struct CloudOption: Encodable {
    let letter: String
    let text: String
}

public enum CloudReasonerError: LocalizedError {
    case invalidEndpoint, invalidQuestion, invalidResponse, server(Int)
    public var errorDescription: String? {
        switch self {
        case .invalidEndpoint: return "Enter a valid HTTPS cloud endpoint."
        case .invalidQuestion: return "There is no readable question text to send."
        case .invalidResponse: return "The cloud service returned an invalid response."
        case .server(let code): return "Cloud service error (HTTP \(code))."
        }
    }
}
