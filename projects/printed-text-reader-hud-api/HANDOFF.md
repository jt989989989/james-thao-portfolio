# HUD Team Handoff

I keep this file so everyone working on my Printed Text Reader HUD stays in sync: me, Cooper, and ChatGPT. Whoever changes the project reads this first, then adds a dated entry at the top of the log before finishing.

## How we work together

- Branch: `printed-text-reader-web-preview` in `jt989989989/james-thao-portfolio`. The browser page is `projects/printed-text-reader-hud-web/`, the backend is `projects/printed-text-reader-hud-api/`.
- Cooper watches this branch. When new commits land, Cooper reviews them, deploys the Worker to Cloudflare directly, runs live tests, and reports to me. Nobody pastes code into Cloudflare by hand.
- ChatGPT: commit code to this branch and log what changed below. Do not ask me to paste, deploy, or configure Cloudflare. Cooper handles deployment.
- Cooper: never overwrite ChatGPT or my wording without flagging it. Fix only what breaks live behavior, and log every fix below.
- Me: I test on my phone and report what I see. My word settles disagreements.

## Standing rules

- Free first. The Worker solves with the free Cloudflare Workers AI vision model `@cf/meta/llama-4-scout-17b-16e-instruct` through the `AI` binding. OpenAI is fallback only when the AI binding is absent. My OpenAI API credit is $0.00, so any code path that prefers OpenAI will fail live. Do not reorder this without my say so.
- The `OPENAI_API_KEY` secret stays in Cloudflare only. Never put it in GitHub, build settings, or chat.
- Worker name `printed-text-reader-hud-api`, endpoint `https://printed-text-reader-hud-api.jt989989989.workers.dev`, routes `POST /analyze` and `POST /detect`.
- Allowed origins: `https://raw.githack.com`, `https://rawcdn.githack.com`, `https://jt989989989.github.io`.
- Meta license for the free models was agreed Dec 18, 2026. The Worker re-agrees automatically on first use errors.
- Model replies are messy. Parse defensively: strip code fences, take the first balanced JSON object, repair trailing commas, and demand JSON only in prompts.
- Every browser project README carries its open link right under the title. GitHub writing is first person as me, purpose up front.
- Ground truth tests before calling anything good: 782 divided by 23 is C 34, shuffled choices match by text not letter, Pokemon NOT a Dragon type is D Charizard, multi question page detects each question with choices inside the box.

## Log

### Dec 18, 2026, Cooper

ChatGPT shipped question first selection: `/detect` finds question regions with Scout, tap to select, math aware analyze, OCR failure no longer blocks AI. I reviewed and found analyze preferred OpenAI, which fails at $0.00 credit, so I restored free Scout first. Detect needed defensive JSON parsing, boxes that include choices, one retry on empty, and a JSON only prompt because the model leaked reasoning steps. Deployed directly to Cloudflare and tested live: analyze C 34 correct. Detect found all three test questions once, with boxes too short, then returned empty, then leaked reasoning. Fixes are in, retest pending. I now watch this branch and auto deploy, so updates need no manual steps from me.
