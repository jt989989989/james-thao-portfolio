# Printed Text Reader HUD — Browser Test Build

This is a temporary Safari/browser test harness for the native iOS project. It is intended to let the developer test the iPhone rear camera, printed-text OCR, question-stem detection, multiple-choice extraction, and OCR confidence before building the native app in Xcode.

## Open on iPhone

Once this branch is hosted over HTTPS, open the deployed `index.html` in Safari and tap **Start camera**. Allow camera access, point the rear camera at a printed practice question, then tap **Scan question**.

## What it tests

- Rear-camera access through `getUserMedia`
- A centered question-region crop, with a full-frame option
- On-device OCR using Tesseract.js
- Basic question-stem and A–E choice extraction
- OCR confidence and incomplete-capture warnings
- Full OCR transcription for diagnosing missed text

## Privacy and limitations

- Camera frames are processed locally in the browser and are not uploaded by this page.
- The browser downloads the Tesseract.js library and English OCR language data from jsDelivr when first used.
- This is an OCR/perception test only. It does not yet connect to the native app's solver or generate answers.
- Browser OCR is not equivalent to Apple's Vision framework. Results and speed may differ from the native iOS build.
- iOS Safari requires HTTPS and camera permission. If camera access fails, check Safari's website camera permission and reload.
- The first scan can take longer while the OCR engine initializes.

## Native app

The production direction remains the Swift/iOS app in `projects/printed-text-reader-hud-ios`. This browser build is separate so it can be tested without Xcode.
