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
    question_type: { type: "string", enum: ["text", "math", "mixed", "unknown"] },
    math_expression: { type: "string" },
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
  required: ["question", "question_type", "math_expression", "choices", "answer", "answer_label", "explanation", "answer_source", "confidence", "question_confidence", "complete", "uncertainty"]
};

const INSTRUCTIONS = [
  "You are the question-reading and solving engine for a camera HUD.",
  "Read the supplied camera image yourself. Treat OCR text as a noisy hint, not ground truth.",
  "Reconstruct the most likely exact question and all visible answer choices. Correct obvious OCR spelling and character errors, join wrapped lines, and preserve the question meaning. If there are mathematical symbols, preserve the exact expression and structure: fractions, exponents, roots, subscripts, superscripts, parentheses, matrices, inequalities, units, and operators. Never flatten a fraction or guess an ambiguous symbol. Set question_type to math for predominantly mathematical questions, mixed for text plus math, text for ordinary prose, or unknown when unclear. Put a faithful plain-text/LaTeX-style transcription of the key equation in math_expression; otherwise use an empty string.",
  "Do not invent missing words or answer choices. If key wording is unreadable or multiple interpretations remain plausible, set complete to false, answer_source to uncertain, leave answer empty, and explain what is missing in uncertainty.",
  "If the image contains several questions, analyze only the question crop sent to you; never combine text or answer choices from neighboring questions. Solve it yourself first, checking arithmetic carefully, before looking at the choices. For math, show the key calculation or transformation in the explanation and independently verify the result. Then match your solved answer to the choice with exactly that text and use its label. Never pick a label whose text differs from your solved answer. If the question is sufficiently clear, solve it independently. If choices are present, select the best matching choice and set answer_source to choice. If no choices are visible, generate a concise direct answer and set answer_source to generated.",
  "Give a short useful explanation. Confidence and question_confidence are estimates from 0 to 100. Lower them when image quality, wording, or context is uncertain.",
  "Reply with ONLY one JSON object, no markdown fences, with exactly these fields:",
  '{"question":"string","question_type":"text|math|mixed|unknown","math_expression":"string","choices":[{"label":"A","text":"string"}],"answer":"string","answer_label":"A or null","explanation":"string","answer_source":"choice or generated or uncertain","confidence":0,"question_confidence":0,"complete":true,"uncertainty":"string"}'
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
      question_type: ["text", "math", "mixed", "unknown"].includes(obj.question_type) ? obj.question_type : "unknown",
      math_expression: String(obj.math_expression || ""),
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


async function detectQuestionRegions(env, image, ocrText) {
  if (!env.AI) throw new Error("Question-region detection requires the Cloudflare Workers AI binding.");
  const prompt = [
    "You are a visual document-layout detector for a question-reading camera.",
    "Inspect the entire image and locate each distinct question block. A block includes the complete question stem and only its own answer choices, equations, diagrams, and labels.",
    "Do not merge neighboring questions. Exclude unrelated paragraphs, page headers, page numbers, and answer choices belonging to another question.",
    "Mathematics counts as a question even when OCR cannot read its symbols. Include the full equation and all necessary context.",
    "Reply with only valid JSON, no reasoning, no steps, no markdown. Your first character must be { and your last character must be }. Exact shape: {\"regions\":[{\"x\":0,\"y\":0,\"width\":1000,\"height\":500,\"preview\":\"short question identifier\",\"confidence\":85}]}",
    "Coordinates are normalized integers from 0 to 1000 relative to the supplied image, with origin at top-left. Boxes must include the full question AND all of its answer choices below it, so height must extend past the last choice line, never stop at the question stem. Estimate y and height from the actual vertical position in the image: a question halfway down the image has y near 500. Return at most 6 regions in reading order. If no complete question is visible, return {\"regions\":[]}.",
    "OCR hint (may be wrong or incomplete): " + String(ocrText || "").slice(0, 5000)
  ].join(" ");
  const input = {
    messages: [
      { role: "system", content: prompt },
      { role: "user", content: [{ type: "image_url", image_url: { url: image } }, { type: "text", text: "Find and box the question regions in this image." }] }
    ],
    max_tokens: 900,
    temperature: 0
  };
  let response;
  try {
    response = await env.AI.run(FREE_MODEL, input);
  } catch (error) {
    if (!/agreement|license|5016/i.test(error?.message || String(error))) throw error;
    await env.AI.run(FREE_MODEL, { prompt: "agree" });
    response = await env.AI.run(FREE_MODEL, input);
  }
  const raw = extractText(response);
  const cleaned = String(raw).replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  if (start < 0) throw new Error("The vision model could not return question regions.");
  let depth = 0, end = -1, inString = false, escaped = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) { end = i; break; }
  }
  if (end <= start) throw new Error("The vision model could not return question regions.");
  let parsed;
  try {
    parsed = JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    try {
      parsed = JSON.parse(cleaned.slice(start, end + 1).replace(/,\s*([}\]])/g, "$1"));
    } catch {
      throw new Error("The vision model returned unreadable regions. Raw reply: " + cleaned.slice(0, 600));
    }
  }
  const regions = Array.isArray(parsed.regions) ? parsed.regions.slice(0, 6).map(r => ({
    x: Math.max(0, Math.min(1000, Number(r.x) || 0)),
    y: Math.max(0, Math.min(1000, Number(r.y) || 0)),
    width: Math.max(1, Math.min(1000, Number(r.width) || 1)),
    height: Math.max(1, Math.min(1000, Number(r.height) || 1)),
    preview: String(r.preview || "Question region"),
    confidence: Math.max(0, Math.min(100, Number(r.confidence) || 0))
  })).filter(r => r.x + r.width <= 1005 && r.y + r.height <= 1005) : [];
  regions.sort((a, b) => a.y - b.y);
  for (let i = 0; i < regions.length; i++) {
    const nextY = i + 1 < regions.length ? regions[i + 1].y : 1000;
    const wanted = Math.min(nextY, regions[i].y + Math.max(regions[i].height, 220));
    regions[i].height = Math.max(regions[i].height, Math.min(1000 - regions[i].y, wanted - regions[i].y));
  }
  return { regions };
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
    const pathname = new URL(request.url).pathname;
    if (pathname !== "/analyze" && pathname !== "/detect") return json({ error: "Not found." }, 404, headers);
    if (request.method !== "POST") return json({ error: "Use POST." }, 405, headers);
    if (!env.AI && !env.OPENAI_API_KEY) return json({ error: "Server has no AI binding and no OPENAI_API_KEY secret." }, 503, headers);

    try {
      const body = await request.json();
      const image = body.image;
      const ocrText = typeof body.ocrText === "string" ? body.ocrText.slice(0, 7000) : "";
      if (typeof image !== "string" || !/^data:image\/(jpeg|png|webp);base64,/.test(image)) return json({ error: "A JPEG, PNG, or WebP image data URL is required." }, 400, headers);
      if (image.length > 7000000) return json({ error: "Image is too large. Move closer or reduce image detail." }, 413, headers);

      if (pathname === "/detect") {
        let detection = await detectQuestionRegions(env, image, ocrText);
        if (!detection.regions.length) detection = await detectQuestionRegions(env, image, ocrText);
        return json({ ...detection, engine: "cloudflare-workers-ai-vision" }, 200, headers);
      }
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
