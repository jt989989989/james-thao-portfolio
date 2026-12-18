# Printed Text Reader HUD — cloud reasoning gateway

This Worker is the **text-only** cloud adapter. It accepts OCR text and optional printed choices; it never accepts image or binary fields. It calls the OpenAI Responses API from the server so the API key is never embedded in the browser or iPhone app.

## Required configuration

Set Worker secrets/variables:

- `OPENAI_API_KEY` — secret containing your OpenAI API key.
- `OPENAI_MODEL` — an API model ID enabled for your account that supports the Responses API and Structured Outputs. For the current flagship reasoning model, use `gpt-6.3-astra`; model selection remains server-side so it can be changed without rebuilding either client. API access and billing are separate from a ChatGPT subscription.
- `ALLOWED_ORIGINS` — comma-separated exact browser origins allowed to call the endpoint. Include the deployed web app origin(s). Native iOS requests may omit Origin.

In Cloudflare Worker settings, add a **Rate limiting** binding named `HUD_RATE_LIMITER`, keyed by the incoming IP address, with a conservative starting limit such as 20 requests per minute. The Worker deliberately returns 503 if the binding is missing; do not remove this fail-closed check for a public deployment.

## Deploy

1. Create a Cloudflare Worker and paste `src/index.js`, or deploy this folder with Wrangler.
2. Add the secrets and variables above.
3. Add the rate-limit binding.
4. Set the exact web origin allowlist.
5. Deploy and copy the Worker HTTPS URL.
6. Paste that URL into the HUD's Cloud endpoint setting and explicitly enable cloud assistance.

Do not put the OpenAI key in HTML, JavaScript delivered to browsers, Swift source, app settings, or GitHub.

## Request

```json
{
  "question": "Which protocol provides secure remote login?",
  "options": [
    { "letter": "A", "text": "Telnet" },
    { "letter": "B", "text": "SSH" }
  ]
}
```

No images, base64, file uploads, or camera frames are accepted.

## Response

```json
{
  "status": "solved",
  "answer_text": "SSH",
  "answer_letter": "B",
  "rationale": "SSH encrypts the remote session; Telnet sends it in plaintext.",
  "confidence": 0.94
}
```

Confidence is a model estimate and is not calibrated. The client must label cloud answers as suggestions and preserve the local OCR text so the user can correct it.

## Privacy notes

The Worker sends only the OCR question and choices to OpenAI. It sets `store: false`. OpenAI API data is not used for model training by default, but abuse-monitoring logs may retain content for up to 30 days by default; review the current data controls and account settings before enabling the feature for sensitive material.

## Local tests

Run the gateway validation tests with Node.js 20 or newer:

```sh
npm test
```

The tests cover the structured response path, the text-only request contract, origin allowlisting, and fail-closed rate-limit configuration.
