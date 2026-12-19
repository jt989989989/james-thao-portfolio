// Printed Text Reader HUD AI backend.
// Free path first: Cloudflare Workers AI vision model through the AI binding.
// The OpenAI key secret stays in place as a fallback if the binding is absent.

const FREE_MODEL = "@cf/meta/llama-4-scout-17b-16e-instruct";
const FALLBACK_MODEL = "@cf/meta/llama-3.2-11b-vision-instruct";
const DEFAULT_ORIGINS = [
  "https://raw.githack.com",
  "https://rawcdn.githack.com",
  "https://jt989989989.github.io"
];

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

const INSTRUCTIONS = [
  "You are the question-reading and solving engine for a camera HUD.",
  "Read the supplied camera image yourself. Treat OCR text as a noisy hint, not ground truth.",
  "Reconstruct the most likely exact question and all visible answer choices. Correct obvious OCR spelling and character errors, join wrapped lines, and preserve the question meaning.",
  "Do not invent missing words or answer choices. If key wording is unreadable or multiple interpretations remain plausible, set complete to false, answer_source to uncertain, leave answer empty, and explain what is missing in uncertainty.",
  "Solve it yourself first, checking arithmetic carefully, before looking at the choices. Then match your solved answer to the choice with exactly that text and use its label. Never pick a label whose text differs from your solved answer. If the question is sufficiently clear, solve it independently. If choices are present, select the best matching choice and set answer_source to choice. If no choices are visible, generate a concise direct answer and set answer_source to generated.",
  "Give a short useful explanation. Confidence and question_confidence are estimates from 0 to 100. Lower them when image quality, wording, or context is uncertain.",
  "Reply with ONLY one JSON object, no markdown fences, with exactly these fields:",
  '{"question":"string","choices":[{"label":"A","text":"string"}],"answer":"string","answer_label":"A or null","explanation":"string","answer_source":"choice or generated or uncertain","confidence":0,"question_confidence":0,"complete":true,"uncertainty":"string"}'
].join(" ");

function json(data, status, headers) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });
}

function allowedOrigins(env) {
  const raw = env.ALLOWED_ORIGIN || DEFAULT_ORIGINS.join(",");
  return raw.split(",").map(s => s.trim()).filter(Boolean);
}

function parseResult(text) {
  if (!text) return null;
  const cleaned = String(text).replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const obj = JSON.parse(cleaned.slice(start, end + 1));
    return {
      question: String(obj.question || ""),
      choices: Array.isArray(obj.choices) ? obj.choices.map(c => ({ label: String(c.label || ""), text: String(c.text || "") })) : [],
      answer: String(obj.answer || ""),
      answer_label: obj.answer_label && String(obj.answer_label) !== "null" ? String(obj.answer_label) : null,
      explanation: String(obj.explanation || ""),
      answer_source: ["choice", "generated", "uncertain"].includes(obj.answer_source) ? obj.answer_source : "uncertain",
      confidence: Number(obj.confidence) || 0,
      question_confidence: Number(obj.question_confidence) || 0,
      complete: obj.complete !== false,
      uncertainty: String(obj.uncertainty || "")
    };
  } catch {
    return null;
  }
}

function imageBytes(dataUrl) {
  const base64 = String(dataUrl).split(",")[1] || "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return [...bytes];
}

function extractText(value) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  const direct = value.response ?? value.result?.response ?? value.choices?.[0]?.message?.content ?? value.choices?.[0]?.text ?? value.output_text ?? value.text;
  if (typeof direct === "string") return direct;
  if (direct && typeof direct === "object") return JSON.stringify(direct);
  return JSON.stringify(value);
}

async function runFreeModel(env, image, ocrText) {
  try {
    return await runFreeModelOnce(env, image, ocrText);
  } catch (error) {
    const message = error?.message || String(error || "");
    if (!/agreement|license|5016/i.test(message)) throw error;
    // First use on an account: agree to the Meta license once, then retry.
    await env.AI.run(FREE_MODEL, { prompt: "agree" });
    return runFreeModelOnce(env, image, ocrText);
  }
}

async function runFreeModelOnce(env, image, ocrText) {
  const userText = "OCR text (may contain mistakes or omissions):\n" + ocrText + "\n\nRead the image and reconstruct and solve the question. Reply with only the JSON object.";
  let response;
  try {
    response = await env.AI.run(FREE_MODEL, {
      messages: [
        { role: "system", content: INSTRUCTIONS },
        { role: "user", content: [
          { type: "text", text: userText },
          { type: "image_url", image_url: { url: image } }
        ] }
      ],
      max_tokens: 1200
    });
  } catch (error) {
    const message = error?.message || String(error || "");
    if (/agreement|license|5016/i.test(message)) throw error;
    response = await env.AI.run(FALLBACK_MODEL, {
      messages: [
        { role: "system", content: INSTRUCTIONS },
        { role: "user", content: userText }
      ],
      image: imageBytes(image),
      max_tokens: 1200
    });
  }
  const text = extractText(response);
  const result = parseResult(text);
  if (!result) throw new Error("The free vision model returned no readable result. Raw reply: " + String(text).slice(0, 600));
  const match = result.choices.find(c => c.text.trim().toLowerCase() === result.answer.trim().toLowerCase());
  if (match) { result.answer_label = match.label; result.answer_source = "choice"; }
  return result;
}

async function runOpenAI(env, image, ocrText) {
  const apiResponse = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { "Authorization": "Bearer " + env.OPENAI_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env.OPENAI_MODEL || "gpt-4.1-mini",
      store: false,
      instructions: INSTRUCTIONS,
      input: [{
        role: "user",
        content: [
          { type: "input_text", text: "OCR text (may contain mistakes or omissions):\n" + ocrText + "\n\nRead the image and reconstruct and solve the question." },
          { type: "input_image", image_url: image, detail: "high" }
        ]
      }],
      text: { format: { type: "json_schema", name: "printed_text_reader_result", strict: true, schema } },
      max_output_tokens: 1200
    })
  });
  const apiData = await apiResponse.json();
  if (!apiResponse.ok) throw new Error(apiData?.error?.message || "The AI provider request failed.");
  const outputText = (apiData.output || []).flatMap(item => item.content || []).filter(item => item.type === "output_text").map(item => item.text).join("");
  const result = parseResult(outputText);
  if (!result) throw new Error("The AI returned no readable result.");
  return result;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const origins = allowedOrigins(env);
    const allowAll = origins.includes("*");
    const corsOrigin = allowAll ? "*" : (origins.includes(origin) ? origin : origins[0]);
    const headers = {
      "Access-Control-Allow-Origin": corsOrigin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (origin && !allowAll && !origins.includes(origin)) return json({ error: "Origin not allowed." }, 403, headers);
    if (new URL(request.url).pathname !== "/analyze") return json({ error: "Not found." }, 404, headers);
    if (request.method !== "POST") return json({ error: "Use POST." }, 405, headers);
    if (!env.AI && !env.OPENAI_API_KEY) return json({ error: "Server has no AI binding and no OPENAI_API_KEY secret." }, 503, headers);

    try {
      const body = await request.json();
      const image = body.image;
      const ocrText = typeof body.ocrText === "string" ? body.ocrText.slice(0, 7000) : "";
      if (typeof image !== "string" || !/^data:image\/(jpeg|png|webp);base64,/.test(image)) return json({ error: "A JPEG, PNG, or WebP image data URL is required." }, 400, headers);
      if (image.length > 7000000) return json({ error: "Image is too large. Move closer or reduce image detail." }, 413, headers);

      const result = env.AI ? await runFreeModel(env, image, ocrText) : await runOpenAI(env, image, ocrText);
      return json({ result, engine: env.AI ? "cloudflare-workers-ai" : "openai" }, 200, headers);
    } catch (error) {
      const message = error?.message || "Unexpected backend error.";
      if (/agreement|license|5016/i.test(message)) {
        return json({ error: "The free vision model needs the Meta license agreed once for this Cloudflare account before first use." }, 403, headers);
      }
      return json({ error: message }, 500, headers);
    }
  }
};
