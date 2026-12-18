# Printed Text Reader HUD — AI backend

I built this Cloudflare Worker so my HUD can send one camera crop plus OCR text and get a structured answer back. It reads the image with the free Cloudflare Workers AI vision model through the AI binding, reconstructs the question, solves it, and returns answer and explanation data. The OpenAI key secret stays as a fallback if the binding is absent.

## Deploy

1. Create a Cloudflare account and install Wrangler locally: npm install -g wrangler
2. From this folder, run: wrangler login
3. The AI binding in wrangler.toml enables the free Workers AI vision model. First use of that model needs the Meta license agreed once for the account. Optional fallback: add the OpenAI key as an encrypted Worker secret: wrangler secret put OPENAI_API_KEY
4. Deploy: wrangler deploy
5. Copy the deployed Worker URL ending in .workers.dev.
6. In projects/printed-text-reader-hud-web/index.html, replace the placeholder AI_ENDPOINT with the deployed URL plus /analyze, then commit the browser file.

Optional: set OPENAI_MODEL as a Worker variable. Default: gpt-4.1-mini. Set ALLOWED_ORIGIN to the exact origin hosting the browser page if it changes from https://raw.githack.com.

## Request

POST JSON: { "image": "data:image/jpeg;base64,...", "ocrText": "..." }

The API key is read only by the Worker. It is never sent to the browser. The Worker does not store the image or OCR text and sends store:false to the Responses API.

## Important

This is a prototype backend. Add Cloudflare rate limiting and usage monitoring before public release; CORS is not authentication. AI confidence fields are model estimates, not statistically calibrated probabilities. The browser calls this endpoint only after a manual Scan action produces a likely question. There is no continuous AI polling.
