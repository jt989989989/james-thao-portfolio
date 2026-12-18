const schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    question: { type: "string" },
    choices: { type: "array", items: { type: "object", additionalProperties: false, properties: { label: { type: "string" }, text: { type: "string" } }, required: ["label", "text"] } },
    answer: { type: "string" },
    answer_label: { type: ["string", "null"] },
    explanation: { type: "string" },
    answer_source: { type: "string", enum: ["choice", "generated", "uncertain"] },
    confidence: { type: "number" },
    question_confidence: { type: "number" },
    complete: { type: "boolean" },
    uncertainty: { type: "string" }
  },
  required: ["question", "choices", "answer", "answer_label", "explanation", "answer_source", "confidence", "question_confidence", "complete", "uncertainty"]
};

function json(data, status, headers) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = env.ALLOWED_ORIGIN || "https://raw.githack.com";
    const headers = {
      "Access-Control-Allow-Origin": allowedOrigin === "*" ? "*" : allowedOrigin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (origin && allowedOrigin !== "*" && origin !== allowedOrigin) return json({ error: "Origin not allowed." }, 403, headers);
    if (new URL(request.url).pathname !== "/analyze") return json({ error: "Not found." }, 404, headers);
    if (request.method !== "POST") return json({ error: "Use POST." }, 405, headers);
    if (!env.OPENAI_API_KEY) return json({ error: "Server is missing its OPENAI_API_KEY secret." }, 503, headers);

    try {
      const body = await request.json();
      const image = body.image;
      const ocrText = typeof body.ocrText === "string" ? body.ocrText.slice(0, 7000) : "";
      if (typeof image !== "string" || !/^data:image\/(jpeg|png|webp);base64,/.test(image)) return json({ error: "A JPEG, PNG, or WebP image data URL is required." }, 400, headers);
      if (image.length > 7000000) return json({ error: "Image is too large. Move closer or reduce image detail." }, 413, headers);

      const instructions = [
        "You are the question-reading and solving engine for a camera HUD.",
        "Read the supplied camera image yourself. Treat OCR text as a noisy hint, not ground truth.",
        "Reconstruct the most likely exact question and all visible answer choices. Correct obvious OCR spelling/character errors, join wrapped lines, and preserve the question's meaning.",
        "Do not invent missing words or answer choices. If key wording is unreadable or multiple interpretations remain plausible, set complete=false, answer_source='uncertain', leave answer empty, and explain what is missing.",
        "If the question is sufficiently clear, solve it independently. If choices are present, select the best matching choice and set answer_source='choice'. If no choices are visible, generate a concise direct answer and set answer_source='generated'.",
        "Give a short, useful explanation. Confidence and question_confidence are your estimates from 0 to 100, not calibrated probabilities. Lower confidence when image quality, wording, or context is uncertain.",
        "Return only the required structured fields. Never claim certainty unsupported by the image or your reasoning."
      ].join(" ");

      const apiResponse = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { "Authorization": "Bearer " + env.OPENAI_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: env.OPENAI_MODEL || "gpt-4.1-mini",
          store: false,
          instructions,
          input: [{
            role: "user",
            content: [
              { type: "input_text", text: "OCR text (may contain mistakes or omissions):\n" + ocrText + "\n\nRead the image and reconstruct/solve the question." },
              { type: "input_image", image_url: image, detail: "high" }
            ]
          }],
          text: { format: { type: "json_schema", name: "printed_text_reader_result", strict: true, schema } },
          max_output_tokens: 1200
        })
      });

      const apiData = await apiResponse.json();
      if (!apiResponse.ok) return json({ error: apiData?.error?.message || "The AI provider request failed." }, 502, headers);
      const outputText = (apiData.output || []).flatMap(item => item.content || []).filter(item => item.type === "output_text").map(item => item.text).join("");
      if (!outputText) return json({ error: "The AI returned no readable result." }, 502, headers);
      return json({ result: JSON.parse(outputText) }, 200, headers);
    } catch (error) {
      return json({ error: error?.message || "Unexpected backend error." }, 500, headers);
    }
  }
};
