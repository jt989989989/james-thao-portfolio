# Printed Text Reader HUD, Browser Build

**[Open the Printed Text Reader HUD](https://raw.githack.com/jt989989989/james-thao-portfolio/printed-text-reader-web-preview/projects/printed-text-reader-hud-web/index.html)**

I built this browser version so I can test my reading glasses HUD idea on a phone or computer camera without Xcode. I point the camera at a printed question, tap Scan, and the page reads the question and choices, solves it, and shows the answer with a short explanation.

## How I use it

1. I open the link above over HTTPS.
2. I tap Start camera and allow camera access.
3. I point the camera at a printed practice question.
4. I tap Scan question and read the result.

## How it works

- The page captures a centered crop from the camera, with a full frame option.
- On device OCR with Tesseract.js reads the text first.
- My Cloudflare Worker backend then sends the camera crop to a free Workers AI vision model, which reads the image itself, treats the OCR as a noisy hint, reconstructs the question and choices, and solves it.
- The result shows the question, choices, answer, explanation, and confidence, and flags uncertainty instead of guessing silently.

## Privacy and limitations

- A scan sends the camera crop to my Worker for AI reading. Nothing is scanned until I tap Scan.
- The browser downloads the Tesseract.js library and English OCR language data from jsDelivr when first used.
- Browser OCR is not equivalent to Apple's Vision framework, so results and speed may differ from my native iOS build.
- iOS Safari requires HTTPS and camera permission. If camera access fails, I check Safari's website camera permission and reload.
- The first scan can take longer while the OCR engine initializes.

## Native app

My production direction remains the Swift and iOS app in `projects/printed-text-reader-hud-ios`. This browser build lets me test the idea anywhere without Xcode.
