# Printed Text Reader HUD — iPhone app

I read printed questions with your camera and work out the answer — right on your phone. Point the camera at a quiz question, and I read the question whole plus its printed A–D choices, pick the answer, and highlight it green on the camera with a one-line reason. No scrolling, no typing.

This is the native iPhone version of my web prototype. The web version reads with Tesseract in a browser, and that is the part that kept failing on photographed screens — garbled words, shifted boxes, missing choices. This app uses Apple's Vision framework instead, which reads photographed screens far better and gives me the exact position of every word, so the boxes land where the text actually is.

## What I do

- **Camera-first solving.** Live camera with a green scan frame. I read each question whole plus its printed choices, pick the answer, and highlight it green on the camera with a reason and an answer banner.
- **Maths, computed — never guessed.** Arithmetic (+ − × ÷), fractions, number words ("twelve divided by three"), "subtract 3 from 10", half/quarter of, and story problems (sharing equally, packing into groups, profit, speed, change from a bill). A worked answer that matches no printed choice is re-analysed against the choices instead of force-fit.
- **Multiple choice from my built-in bank.** About 90 general-knowledge questions and 230 cybersecurity questions (Security+ and CISSP domains), plus a Wikipedia lookup when a question is not in the bank. "NOT" questions pick the choice the reference does *not* back.
- **I match by the answer text, never the letter.** If the quiz shuffles Ho-Oh from C to B, my answer follows it to B.
- **Fill-in repair.** If the read comes back garbled ("Whig ib the rote Mhcramon…"), I swap the unrecognised words for the closest ones I know and show the filled-in question on the card ("FILLED IN AS: …"). A clean read is never rewritten.
- **Suggested answers.** When I cannot confirm an answer, I offer my best guess instead of nothing — amber chip on the camera banner and an amber dashed box on the suggested choice, tagged "SUGGESTED ANSWER — BEST GUESS, NOT CONFIRMED". A guess can never be mistaken for a confirmed green answer.
- **Tap to focus.** Turn it on, tap the question on the camera to read only a band around your tap (enlarged), then tap the middle of the choices to read only those. Works with a finger or a mouse. If a choices tap finds fewer than three choices, I retry it in black-and-white on my own.
- **Teach me.** Each card shows what I detected. Select lines in the "TEXT IT READ" box and mark them as the question or as the choices A–D, and I re-solve from your correction. Tap "Teach this answer" and I remember that answer for the question from now on — by its text, so shuffles still work.
- **Photo.** A screenshot of a quiz reads far cleaner than a photo of a screen. Use the Photo button to read one from your library.
- **Multi-question frames** split into one card per question.
- **Dark screens.** I detect a dark-mode quiz screen, invert it, and read the inverted copy if it reads better.
- **Burst frames.** Every scan grabs up to 3 frames and keeps the sharpest read; if the read was shaky, I say so.

Camera capture and OCR stay on this phone. Optional cloud reasoning is off by default and sends only the recognized question text and printed choices to a user-configured HTTPS gateway; camera images are never sent. Local math and the built-in banks are tried first. Cloud answers are always marked as suggestions, not verified facts. The separate cloud gateway must be deployed and protected before enabling this feature.

I am a prototype, not a full AI. My cybersecurity bank is study knowledge only — it is not a claim that I hold CISSP. I hold CompTIA Security+.

## Optional cloud reasoning (text only)

Cloud assistance is disabled by default. To use it:

1. Deploy the Worker in `../printed-text-reader-hud-cloud` using its README.
2. Configure the OpenAI API key as a server-side secret, select an API model ID in the Worker environment, set the allowed web origins, and configure the required rate-limit binding.
3. Copy the Worker HTTPS URL.
4. In the app, enable **Cloud help (recognized text only)** and paste the HTTPS endpoint.
5. Scan normally. Local math, fact-bank, dictionary and reference checks run first. Only unresolved questions are sent as text and choices.

The app never sends a camera frame, photo, image, or video to the cloud. Do not put an OpenAI API key in the app. Cloud answers are shown as suggestions because model confidence is not a calibrated probability. If the gateway is not configured or is unavailable, the app continues with local solving.

OpenAI API data is not used for model training by default, but abuse-monitoring logs may retain content for up to 30 days by default. Review current OpenAI data controls before sending sensitive text.

## How to open it in Xcode and run it on your iPhone

You need your MacBook Pro with Xcode installed (free from the App Store). No accounts, keys, or extra tools.

1. **Get the project onto your Mac.** Copy the whole `printed-text-reader-hud-ios` folder to your Mac (AirDrop, USB, or iCloud Drive — whichever you like).
2. **Open it.** Double-click `PrintedTextReaderHUD.xcodeproj`. Xcode opens with the project.
3. **Pick your team (one time).** In the left sidebar, click the top item, `PrintedTextReaderHUD` (the blue project icon). In the middle pane, make sure the `PrintedTextReaderHUD` target is selected, then click the **Signing & Capabilities** tab. Tick **Automatically manage signing**, then pick your Apple ID under **Team**. If your Apple ID is not there, click **Add Account…** and sign in with it. (A free Apple ID works for running it on your own iPhone.)
4. **Plug in your iPhone.** Connect it with a cable. Unlock it and tap **Trust** if it asks.
5. **Pick your iPhone as the run destination.** At the top of the Xcode window, next to the ▶ Run button, click the device menu (it may say "My Mac" or a simulator name) and choose your iPhone.
6. **Run it.** Click ▶ (or press ⌘R). The first time, your iPhone may ask you to trust the developer: go to **Settings → General → VPN & Device Management** on the iPhone, tap your Apple ID, and tap **Trust**.
7. **Use it.** Point the camera at a printed question and tap **Scan & solve**. Allow the camera when it asks.

That is all for local-only use. No API key or server is required unless you choose to enable optional cloud reasoning.

## How to use it

- **Scan & solve** — the main button. Hold the phone steady, fill the frame with the question and its choices, tap it.
- **Tap to focus** — turn it on first, then tap the question on the camera, then tap the middle of the choices. Tapping the camera without the toggle on does nothing — the toggle is what arms it.
- **Auto-scan** — scans again every couple of seconds while it is on.
- **Photo** — read a screenshot or a photo from your library. A screenshot reads cleanest.
- **Correcting a misread** — the text I read is in the "TEXT IT READ" box at the bottom. Fix a word or a digit there and tap **Re-solve from this text**. Or select lines in that box and tap **Mark selection as the question** or **Mark selection as choices A–D**.
- **Teaching an answer** — on any card, tap **Teach this answer**. I remember it for that question, matched by its text, so a shuffled retake still finds it.

## What was checked, and what was not

The solver — the part that works out answers — was tested on this machine against 40 checks, and all 40 pass: every one of James's confirmed quiz answers (12×6 → C·72, 1/4+1/4 → D·1/2, the runner, the candles, 782÷23, the theatre, the Pokémon questions, "Honest Abe" → D·Abraham Lincoln, residual risk → Senior management), the shuffle cases (Ho-Oh under B, Charizard under A), the fill-in repair (including the exact garbled read from his screenshot), and the Wikipedia fallback with a stubbed reference.

What was **not** checked here, and only you can check: the app has never run on a real iPhone yet. The camera, the live Vision read, the tap-to-focus reading, and the real Wikipedia call cannot be exercised from this machine — the Swift toolchain here is Linux, and UIKit, AVFoundation, and Vision do not exist on it. The iOS files were syntax-checked as far as this environment allows, but **the real test is opening the project in Xcode on your Mac and running it on your iPhone**. If Xcode reports an error on the first build, send me the exact message and I will fix it.

## Files

```
PrintedTextReaderHUD.xcodeproj/     the Xcode project (open this)
PrintedTextReaderHUD/
  PrintedTextReaderHUDApp.swift    app entry point
  Info.plist                       camera + photo permissions
  Assets.xcassets/                 app icon + accent colour
  Solver/                          the answer engine (pure Swift, tested)
    TextUtils.swift                normalising, numbers, regex, edit distance
    MathEngine.swift               safe maths parser, word maths, story problems
    TextSegmentation.swift         splitting frames into questions + choices
    FactBank.swift                 90 general + 232 cybersecurity facts
    FactSolver.swift               fact bank, definitions, vocabulary
    WikiLookup.swift               Wikipedia reference lookup + dictionary
    FillInRepair.swift             fill-in-the-blank repair for garbled reads
    Solver.swift                   the dispatch: maths → facts → vocabulary → web
  Vision/
    TextRecognizer.swift           Apple's Vision reader (on-device)
    RecognizedText.swift           lines + boxes + the desk-paper column filter
  Camera/
    CameraManager.swift            AVFoundation capture + burst frames
    CameraPreviewView.swift        live preview + overlay boxes + taps
  UI/
    ContentView.swift              main screen + scan flow + teach mode
    QuestionCardView.swift         one card per question
    SelectableTextView.swift       the read-text box with selection
PrintedTextReaderHUDTests/
  SolverTests.swift                the same ground-truth cases, as XCTest
```

## Pushed to GitHub — Nov 20, 2026

James asked me to push this to the portfolio repository on Nov 20, 2026. That push overrides the hold-off for this upload only — future updates still wait until he says they are working.

## If something goes wrong

- **Xcode says "Signing requires a development team"** — step 3 above. Pick your Apple ID under Team.
- **"Untrusted Developer" on the iPhone** — Settings → General → VPN & Device Management → tap your Apple ID → Trust.
- **The camera shows nothing** — check the app has camera permission (Settings → Text Reader HUD → Camera). The first run asks; if you tapped "Don't Allow", turn it on there.
- **A scan reads garbage** — use the Photo button with a screenshot instead of photographing the screen, or turn on Tap to focus and tap the question, then the choices. If a word is misread, fix it in the "TEXT IT READ" box and re-solve.
- **The answer is wrong** — check the "FILLED IN AS" line and the text box: if a number or a word was misread, fix it and re-solve, or tap "Teach this answer" once you know the right one.


## Camera recognition diagnostics and focus improvements

The camera overlay now exposes three separate recognition diagnostics after each read:

- **OCR confidence** is the mean confidence returned by Apple Vision for the recognized lines. It describes text recognition quality only; it is not a probability that the solved answer is correct.
- **Question detection** indicates whether a question-like stem was recognized before the first answer choice.
- **Choice count** reports the number of explicitly lettered choices detected.

When no question-mark or answer-label anchors are recognized, the text reader no longer automatically treats the entire frame as the preferred column. It conservatively ranks left-aligned text clusters by word count, recognition confidence, and centrality, selecting the strongest cluster when at least two lines align. If no credible cluster exists, it preserves the full OCR read so potentially useful text is not silently discarded; the diagnostics remain visible to show that the structure was not confirmed.

The camera starts with continuous autofocus and auto-exposure when supported. Taps on the preview are converted by AVCaptureVideoPreviewLayer into the camera device's focus coordinate space, while the separate metadata-coordinate conversion continues to drive OCR crop coordinates. This avoids mixing two coordinate systems in portrait orientation.

Regression coverage was added for dominant-column fallback and OCR confidence aggregation. A full Xcode build and physical-device test are still required to validate camera behavior, layout, and supported-device differences.

## Question capture quality gate

The camera pipeline now keeps OCR structure separate from answer solving:

- It groups question and answer anchors into the strongest horizontal column before passing text to the solver, reducing unrelated text from nearby columns.
- It counts A–E choices whether Vision returns them as separate rows or inline on one row.
- It recognizes common multiple-choice prompts such as “which of the following” and checks that detected choice labels form a contiguous sequence beginning with A.
- If a likely multiple-choice question has no readable options, or the labels show a gap, the answer engine is held and the HUD asks for another scan instead of guessing from a partial read.
- The full-frame scan uses the structural choice count to decide whether an enlarged choice-band OCR retry is worthwhile. Inline choices do not trigger a useless crop below the question row.

The OCR percentage remains the mean confidence reported by Apple Vision for recognized text lines. It is a text-recognition diagnostic, not a calibrated probability that the answer is correct.

These are heuristic layout and completeness checks. They need validation against a representative image set and real iPhone camera tests, especially for two-column worksheets, unlabeled choices, low-contrast text, and questions whose wording does not use common multiple-choice phrases. The app should not be described as fully accurate until those tests are completed.
