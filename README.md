# James Thao — Portfolio Projects

Hi, I'm James Thao — a technologist driven by curiosity and a love of building things that work beautifully. My work spans games, programming, security, AI, and more — the places where creativity meets engineering: playful systems, resilient software, and intelligent tools that solve real problems. I believe the best technology feels alive — crafted with care, tested in the open, and made to be explored. A revolutionary at heart, I'm here to build what comes next.

**Portfolio website:** https://jt989989989.github.io/james-thao-portfolio/ — my full portfolio site, with playable games and my work experience.

This repository is my project index for programming and IT roles. Each project is finished, runnable, and documented — start with the README in its folder.

## Projects

| Project | What it is | Stack | Best for |
|---|---|---|---|
| [Printed Text Reader HUD (prototype)](projects/printed-text-reader-hud/) | My heads up problem solver. You know the saying, give a tough job to a lazy person and see how they solve it. Well, this tool is meant to do that: point a camera at printed text and get the answer in a heads-up panel — it can solve simple math problems and a few cybersecurity questions, with the picked answer highlighted and explained | JavaScript, HTML5, no dependencies | Front-end / problem-solving |
| [Printed Text Reader HUD — iPhone app](projects/printed-text-reader-hud-ios/) | I rebuilt my camera problem-solver as a native iPhone app — Apple's Vision reads photographed screens far better than the web version, so the boxes land where the text actually is; same solver, tap to focus, teach mode, and Wikipedia fallback | Swift, Vision, AVFoundation, SwiftUI | Mobile / iOS / problem-solving |
| [Orbit Hop](projects/orbit-hop/) | My playable browser game: hop between orbits, dodge hazards, chase a high score | JavaScript, HTML5 Canvas | Game dev / front-end |
| [Jelly Stack](projects/jelly-stack/) | My playable physics stacking game: drop soft jelly blocks, build a stable tower | JavaScript, Matter.js | Game dev / front-end |
| [Life of a Man](projects/life-of-a-man/) | My satire board game life sim. Roll one die around a 20 square Monopoly style board that fills the whole screen, and every lap back to Start is another year of your life, ages 18 to death: debt, marriage, kids, midlife crises, and a tombstone ending. Happiness is the main score. v6.1 board only edition, every message a popup on the board, 2 player pass and play best of three duel series on one device (happier corpse wins the life, first to two lives takes the series, narrator roasts the loser), branching life paths, and a 14 ending collection | JavaScript, HTML5, no dependencies | Game dev / front-end |
| [Flappy Bird Clone](projects/flappy-bird/) | My playable Flappy Bird style game: tap to flap through the pipes, chase the high score; plain shapes and flat colours, no copied art | JavaScript, HTML5 Canvas | Game dev / front-end |
| [Snake](projects/snake/) | My playable Snake game: swipe or arrow keys to steer, eat the red squares to grow and speed up, best score saved; plain shapes and flat colours, no copied art | JavaScript, HTML5 Canvas | Game dev / front-end |
| [SOC Log Analyzer](projects/soc-log-analyzer/) | My CLI that parses auth logs and flags brute-force attempts, password spraying (one IP failing once or twice each against many users), distributed brute force (many IPs each failing once or twice against one user), success-after-failure logins, logins outside normal hours, and logins from IPs new to that user (checked against a known-IP list; v8 adds severity filtering across every output plus a per-user daily rollup) | Python (stdlib only) | SOC / security / IT |
| [Missed-Call Follow-Up](projects/missed-call-followup/) | My CLI that turns a missed call CSV into a prioritized follow-up queue with per business type SMS drafts (dental, home services, law, general) | Python (stdlib only) | Automation / IT |
| [Scientific Calculator](projects/scientific-calculator/) | My scientific calculator in the browser: full expressions, trig, logs, factorial, permutations and combinations, history, memory | JavaScript, no dependencies, no `eval()` | Front-end / algorithms |
| [Lead Generator](projects/lead-generator/) | My CLI that finds small business leads from Google Maps data via the official Places API — scores and dedupes them into a CSV, filters by rating range and open-now status, and prints a top-10 summary | Python (stdlib only) | Automation / data / sales ops |
| [Password Strength Checker](projects/password-strength-checker/) | My defensive CLI that scores a password 0–100 and explains why — length, variety, common words, patterns — and since v2 generates passphrases from a 256-word list with the secrets module, stating the true entropy (8 bits per word); runs locally, never sends or saves a password | Python (stdlib only) | Security / defensive |
| [Secret Scanner](projects/secret-scanner/) | My defensive CLI for scanning a codebase for leaked secrets — AWS keys, GitHub/Slack tokens, JWTs, private keys, Stripe keys, passwords, .env secrets, high-entropy strings; reports file, line, rule, and severity, with a --min-severity CI filter (v2) | Python (stdlib only) | Security / defensive |
| [Recon Scanner](projects/recon-scanner/) | My passive recon CLI: finds subdomains from Certificate Transparency (crt.sh), checks DNS liveness, grades security headers + TLS, and grades SPF/DMARC email authentication so I can spot spoofable domains; public data and normal requests only | Python (stdlib only) | Security / bug bounty |
| [SQL Detective](projects/sql-detective/) | My fun SQL practice game with two cases: solve the missing mascot and the Golden Whisk trophy theft by writing real SQL queries against fictional SQLite databases; hints and a checker included | Python (stdlib only, sqlite3) | SQL / databases / games |
| [SQL Injection Lab](projects/sql-injection-lab/) | My educational local only lab: try classic injection payloads against a deliberately vulnerable login, then a UNION demo where a directory search leaks passwords and a whole other table, and see parameterized queries stop both; spot-it and fix-it guide included | Python (stdlib only, sqlite3) | Security / defensive |
| [Phishing Email Detector](projects/phishing-email-detector/) | My local ML email classifier: Naive Bayes word model trained on built-in fictional samples plus rule signals (urgency, credential requests, Reply-To mismatch, deceptive links, risky attachments); v2 adds typosquat-domain detection, deeper suspicious-URL checks (punycode, @ trick, percent-encoded hosts) and attachment-risk checks (double extensions, macro files, password in the email); v3 makes the model trainable on your own labeled emails (`--train`, `--save-model` / `--load-model`) and adds an accuracy report (`--evaluate`: confusion matrix + precision / recall / F1) with a held-out testset scoring 8/8; v4 adds header analysis (SPF / DKIM / DMARC verdicts from Authentication-Results, Return-Path and Message-ID mismatches) and real HTML parsing (password forms, hidden text, script/iframe, meta refresh); scores an email 0–100 and explains why | Python (stdlib only) | Security / AI / defensive |
| [Port Scanner](projects/port-scanner/) | My threaded TCP/UDP port scanner for lab targets only, IPv4 and IPv6 — TCP scans the top 100 most common ports by default (or a range/list with `--ports`) and prints open/closed with a scan rate; `--udp` scans the 20 common UDP ports and reports open / closed / open|filtered honestly; `--banner` grabs each open TCP port's greeting and guesses the service running there; `--json` writes a JSON report and `--diff` compares a sweep against a previous report (new, vanished and still open ports, never calling an unscanned port new); `--timing` presets and `--threads` trade speed against politeness; a hostname must resolve to lab addresses only and the scan is pinned to the checked address; refuses public targets unless `--i-have-permission` is given | Python (stdlib only) | Security / offensive lab |
| [Cloud Security Posture Checker](projects/cloud-security-posture-checker/) | My defensive CLI that scores an AWS account 0–100 — public S3 buckets, users without MFA, old/unused keys, root risks, open security groups, missing CloudTrail, public/unencrypted databases; demo, snapshot, and live boto3 modes, read-only | Python (stdlib only; boto3 for live mode) | Security / cloud |
| [ADHD My Way](projects/adhd-my-way/) | My Ionic app for children under 12: daily quests earn coins, coins buy avatar customisations, plus Memory Match, Tap the Star, Colour Match, Quick Math and Word Builder mini games; v2 adds quest groups, per-quest focus timer and daily streaks; v3 adds the Colour Match game and more avatar shop items; v4 adds a weekly star reward (50 coins for 10 quests in a week), 10 earnable badges and a "My Stars" summary screen; v5 turns the avatar into an anime-style chibi with outfits, pants, shoes, armor, anime hair and a hero cape; v5.1 gives it a proper anime face (gradient irises, lash lines, fringe bangs) and fixes the daily reset to local midnight; v6 adds the Quick Math mini game, a Math Whiz badge (11 badges total) and 5 more avatar shop items (Braids, Sun Hat, Rainbow Hoodie, Star Wand, Rosy skin — 54 items); v7 adds the Word Builder mini game, a Word Wizard badge (12 badges total) and 5 more avatar shop items (Hair Bun, Flower Crown, Sports Jersey, Cosy Scarf, Sunny skin — 59 items); everything stays on the device; v8 adds the Pattern Power mini game, a Pattern Pro badge (13 badges total) and 5 more avatar shop items (Pigtails, Top Hat, Pirate Shirt, Bow Tie, Ocean skin, 64 items); v9 adds the Counting Stars mini game, a Counting Star badge (14 badges total) and 5 more avatar shop items (Space Buns, Pirate Hat, Astronaut Suit, Lucky Clover, Mint skin, 69 items); v10 adds the Shape Sorter mini game, a Shape Star badge (15 badges total) and 5 more avatar shop items (Afro, Viking Helmet, Tuxedo, Moon Boots, Lavender skin, 74 items); v11 adds the Odd One Out mini game, an Odd One Out badge (16 badges total) and 5 more avatar shop items (Mohawk, Santa Hat, Raincoat, Rain Boots, Berry skin, 79 items); v12 adds the What's Next? mini game (spot the counting pattern, tap the next number), a Sequence Star badge (17 badges total) and 5 more avatar shop items (Wavy Hair, Earmuffs, Winter Coat, Snow Boots, Frost skin, 84 items); v13 adds the Rhyme Time mini game (tap the pictured word that rhymes), a Rhyme Star badge (18 badges total) and 5 more avatar shop items (Candy Curls, Elf Hat, Elf Suit, Jingle Bell, Gingerbread skin, 89 items); v14 adds the Opposite Day mini game (tap the pictured word that means the opposite), an Opposite Star badge (19 badges total) and 5 more avatar shop items (Fireworks Hair, Confetti Cap, Party Suit, Party Horn, Midnight skin, 94 items); v15 adds the Animal Babies mini game (tap the baby of the pictured grown animal), an Animal Star badge (20 badges total) and 5 more avatar shop items (Lion Mane, Cat Ears, Safari Suit, Paw Badge, Safari skin, 99 items); v16 adds the Feelings Faces mini game (read a short scene, tap how you would feel), a Feelings Star badge (21 badges total) and 5 more avatar shop items (Snow Puffs, Reindeer Antlers, Snowman Suit, Snowflake, Snowy skin, 104 items); v17 adds the Time Teller mini game (read my analog clock at o'clock and half past, tap the matching digital time), a Time Star badge (22 badges total) and 5 more avatar shop items (Clockwork Curls, New Year Tiara, Clock Keeper Suit, Pocket Watch, Sparkle skin, 109 items); v18 redraws my chibi properly anime (heart shaped face, layered bangs with side locks and shine, sparkly eyes, shaded body) and gives the app a starry sky look | Ionic 8, Capacitor 7, Vite, JavaScript | Mobile / front-end |
| [Local Chatbot](projects/local-chatbot/) | My simple offline chatbot: keyword/intent matching over a built-in knowledge base about All Stars Automations and my portfolio; answers services, booking, pricing (never invents a price), a deep dive on every one of my 24 projects by name, my 100 day challenge, and contact; v2 adds the deep dives, challenge FAQ, and small talk; demo mode included | Python (stdlib only) | AI / automation |
| [Expense Tracker CLI](projects/expense-tracker/) | My Swift CLI expense tracker: add expenses, list them, totals by category and month; data persists to a local JSON file; money as Decimal for exact totals; demo mode with fictional samples | Swift 6.4.1, Swift Package Manager | Tools / finance |
| [Excel Report Automator](projects/excel-report-automator/) | I turn messy spreadsheet exports into clean, presentation-ready workbooks — dedupe, blank-row removal, whitespace and date cleanup, formatted sheets, and pivot summaries I compute with pandas (not native Excel PivotTables); demo mode included | Python, openpyxl + pandas | Tools / Excel |
| [Financial Modeling Lab](projects/financial-modeling-lab/) | I built this to learn financial modeling by actually building one — a linked three-statement model, DCF valuation, and 2026–2030 forecast for a fictional coffee company, every number a live Excel formula | Python, openpyxl | Finance / Excel |

## How to run them

Games and calculator — open the project's `index.html` in a browser. No build step, no server needed.

```bash
# Orbit Hop
open projects/orbit-hop/index.html

# Jelly Stack
open projects/jelly-stack/index.html

# Life of a Man
open projects/life-of-a-man/index.html

# Flappy Bird Clone
open projects/flappy-bird/index.html

# Snake
open projects/snake/index.html

# Scientific Calculator
open projects/scientific-calculator/index.html

# Printed Text Reader HUD (prototype)
open projects/printed-text-reader-hud/index.html
# Camera needs HTTPS (GitHub Pages provides it); or try the 4 built-in samples with no camera
```

Calculator tests — Node.js only, no extra packages:

```bash
cd projects/scientific-calculator
node --test tests/calculator.test.js
```

ADHD My Way — 146 unit tests; web build served from www/:

```bash
cd projects/adhd-my-way
npm install
npm test
npm run build
# Demo: open www/index.html, or serve it — e.g. npx vite preview
```

Python tools — Python 3.10+ only, no extra packages to install.

```bash
# SOC Log Analyzer — 73 unit tests, 1 brute-force + 1 password-spraying + 1 distributed brute-force finding + 3 unusual-hours logins + 3 new-IP logins on the sample log (v7: --distributed-ips 5 --distributed-window-minutes 60; v6: --spray-users 5 --spray-window-minutes 60; v8: --min-severity high --user-rollup; v5: --csv findings.csv --daily-summary)
cd projects/soc-log-analyzer
python -m unittest discover -s tests -v
python log_analyzer.py sample_auth.log --csv findings.csv --daily-summary

# Missed-Call Follow-Up — 14 unit tests; 4 unique numbers from 5 sample calls (v2: --template auto/dental/home-services/law/general)
cd ../missed-call-followup
python -m unittest discover -s tests -v
python followup.py sample_calls.csv

# Lead Generator — 16 unit tests; demo yields 7 leads from 9 sample places (v2: --max-rating / --open-now filters + top-10 summary)
cd ../lead-generator
python -m unittest discover -s tests -v
python lead_generator.py --demo
# Live search (needs GOOGLE_PLACES_API_KEY, see the project's README):
# python lead_generator.py plumbers --location "Alpena, MI" --max-results 25

# Password Strength Checker — 17 unit tests; demo checks built-in examples only
cd ../password-strength-checker
python -m unittest discover -s tests -v
python password_checker.py --demo
python password_checker.py --generate --words 8

# Secret Scanner — 29 unit tests; demo scan of samples/ finds 10 secrets
cd ../secret-scanner
python -m unittest discover -s tests -v
python secret_scanner.py samples/

# Recon Scanner — 25 unit tests; offline demo finds 6 subdomains, grades headers D, SPF/DMARC ok
# python recon_scanner.py example.com --email-only   # SPF/DMARC spoofing check only
cd ../recon-scanner
python -m unittest discover -s tests -v
python recon_scanner.py --demo
# Live recon (only on domains you own or that are in scope):
# python recon_scanner.py example.com

# SQL Detective — 21 unit tests; two cases, solve each mystery with SQL
cd ../sql-detective
python -m unittest discover -s tests -v
python sql_detective.py --demo
python sql_detective.py --case 2 --demo
# Play it yourself: python sql_detective.py  (or --case 2)

# SQL Injection Lab — 24 unit tests; login bypass + UNION leak vs parameterized fix; local demo only, no network
cd ../sql-injection-lab
python -m unittest discover -s tests -v
python sql_injection_lab.py --demo
# Interactive menu: python sql_injection_lab.py

# Phishing Email Detector — 82 unit tests; demo scores 7 phishing samples
# 78–100/100 (PHISHING) and 6 legit samples 0–14/100 (LEGITIMATE);
# --evaluate testset scores 8/8 (100% accuracy, precision, recall)
cd ../phishing-email-detector
python -m unittest discover -s tests -v
python phishing_detector.py --demo
python phishing_detector.py --evaluate testset
# Score one email: python phishing_detector.py samples/phishing_01_account_locked.txt

# Local Chatbot — 20 unit tests; offline, no API key, no network
cd ../local-chatbot
python -m unittest discover -s tests -v
python chatbot.py --demo
# Interactive chat: python chatbot.py

# Port Scanner — 120 unit tests; lab targets only, no brute force or exploits
cd ../port-scanner
python -m unittest discover -s tests -v
python port_scanner.py --demo
# Scan localhost: python port_scanner.py 127.0.0.1 --ports 22,80,443
# Fast sweep: python port_scanner.py 127.0.0.1 --ports 1-1024 --timing fast
# UDP scan: python port_scanner.py 127.0.0.1 --udp
# Guess services: python port_scanner.py 127.0.0.1 --banner
# JSON report: python port_scanner.py 127.0.0.1 --json scan.json
# IPv6 lab target: python port_scanner.py ::1 --banner
# Scan diff: python port_scanner.py 127.0.0.1 --diff yesterday.json --json today.json

# Cloud Security Posture Checker — 21 unit tests; demo scores 0/100 (Grade F) on purpose
cd ../cloud-security-posture-checker
python -m unittest discover -s tests -v
python cloud_posture.py --demo
# Score a snapshot you exported yourself: python cloud_posture.py --input my-account.json
# Live read-only scan (needs boto3): pip install -r requirements.txt && python cloud_posture.py --live

# Expense Tracker CLI — 14 unit tests; Swift 6.4.1, no network, no API key
cd ../expense-tracker
swift test
swift run expense-tracker --demo
# Add an expense: swift run expense-tracker add 12.50 --category Food --note "Lunch"

# Excel Report Automator — 13 unit tests; needs openpyxl + pandas
cd ../excel-report-automator
pip install -r requirements.txt
python -m unittest discover -s tests -v
python excel_report_automator.py --demo
# Clean a file: python excel_report_automator.py messy.xlsx --pivot-rows Category --pivot-cols Month --pivot-values Amount

# Financial Modeling Lab — 5 unit tests; builds a linked three-statement + DCF workbook
cd ../financial-modeling-lab
pip install -r requirements.txt
python -m unittest discover -s tests -v
python financial_model.py --verify
```

## Notes

- All sample data is fictional: documentation IPs (`203.0.113.x`, `198.51.100.x`, `192.0.2.x`) and fictional `555-010-xxxx` phone numbers.
- No secrets, credentials, API keys, or real customer / employer data are in this repo.
- The Python tools are portfolio demos. They do not claim production use at any employer.
- Orbit Hop also has a Facebook Instant Games build; the copy here runs in a normal browser, and the Facebook SDK script in it is inert outside Facebook.

## Contact

- LinkedIn: linkedin.com/in/jamesss42/
- Portfolio site: coming soon — link will be added here once published
