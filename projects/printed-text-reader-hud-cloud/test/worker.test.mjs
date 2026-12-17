import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const env = {
  ALLOWED_ORIGINS: "https://hud.example.test",
  OPENAI_API_KEY: "test-key",
  OPENAI_MODEL: "test-model",
  HUD_RATE_LIMITER: { limit: async () => ({ success: true }) }
};

function request(body, origin = "https://hud.example.test") {
  return new Request("https://worker.example.test/solve", {
    method: "POST",
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      "CF-Connecting-IP": "192.0.2.10"
    },
    body: JSON.stringify(body)
  });
}

test("returns a structured answer and sends text only upstream", async () => {
  const originalFetch = globalThis.fetch;
  let upstreamBody;
  globalThis.fetch = async (_url, init) => {
    upstreamBody = JSON.parse(init.body);
    return new Response(JSON.stringify({
      status: "completed",
      output_text: JSON.stringify({
        status: "solved",
        answer_text: "SSH",
        answer_letter: "B",
        rationale: "SSH encrypts remote login.",
        confidence: 0.92
      })
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const response = await worker.fetch(request({
      question: "Which protocol provides secure remote login?",
      options: [{ letter: "A", text: "Telnet" }, { letter: "B", text: "SSH" }]
    }), env);
    const answer = await response.json();
    assert.equal(response.status, 200);
    assert.equal(answer.answer_letter, "B");
    assert.equal(upstreamBody.store, false);
    const submitted = JSON.parse(upstreamBody.input);
    assert.deepEqual(Object.keys(submitted).sort(), ["options", "question"]);
    assert.equal(submitted.options[1].text, "SSH");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects image or other non-text request fields", async () => {
  const response = await worker.fetch(request({ question: "What is this?", image: "data:image/png;base64,abc" }), env);
  assert.equal(response.status, 400);
});

test("rejects origins outside the allowlist", async () => {
  const response = await worker.fetch(request({ question: "What is 2+2?", options: [] }, "https://attacker.example"), env);
  assert.equal(response.status, 403);
});

test("fails closed when rate limiting is not configured", async () => {
  const unprotected = { ...env, HUD_RATE_LIMITER: undefined };
  const response = await worker.fetch(request({ question: "What is 2+2?", options: [] }), unprotected);
  assert.equal(response.status, 503);
});
