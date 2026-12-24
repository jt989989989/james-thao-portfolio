# ADHD My Way

**Play it live:** https://jt989989989.github.io/james-thao-portfolio/projects/adhd-my-way/www/

![ADHD My Way logo](public/logo.svg)

My first project during my internship as a software engineer touched up with modern skills. Originally built on Ionic 4 framework. Now updated with Ionic 8 framework.

I keep building it as an **Ionic** mobile app that helps children under 12 focus on their daily tasks — with
coins, a customisable avatar, and mini games to keep it fun.

**Try it live:** https://jt989989989.github.io/james-thao-portfolio/projects/adhd-my-way/www/ — the built app in `www/`. (The folder's `index.html` is the Vite source entry, not the runnable app — opening the folder URL without `/www/` shows unstyled text because its script path doesn't resolve on GitHub Pages.)

> **Day 1 of the 100-day programming challenge** (8 Nov 2026). v1 launch.
> Roadmap: v2 focus timer + task categories + streaks (done) · v3 new mini game
> (Colour Match) + more avatar items (done, 20 Nov 2026) · v4 weekly rewards /
> achievements + summary screen (done, 22 Nov 2026) · v5 anime-style chibi
> avatar (done, 24 Nov 2026) · v5.1 proper anime face (done, 24 Nov 2026) ·
> v6 Quick Math mini game + 5 more avatar items + Math Whiz badge (done,
> 26 Nov 2026) · v7 Word Builder mini game + 5 more avatar items + Word
> Wizard badge (done, 29 Nov 2026) · v8 Pattern Power mini game + 5 more
> avatar items + Pattern Pro badge (done, 1 Dec 2026) · v9 Counting Stars
> mini game + 5 more avatar items + Counting Star badge (done, 3 Dec 2026) · v10 Shape Sorter
> mini game + 5 more avatar items + Shape Star badge (done, 6 Dec 2026) · v11 Odd One Out
> mini game + 5 more avatar items + Odd One Out badge (done, 8 Dec 2026) · v12 What's Next?
> mini game + 5 more avatar items + Sequence Star badge (done, 10 Dec 2026) · v13 Rhyme Time
> mini game + 5 more avatar items + Rhyme Star badge (done, 13 Dec 2026) · v14 Opposite Day
> mini game + 5 more avatar items + Opposite Star badge (done, 15 Dec 2026) · v15 Animal Babies
> mini game + 5 more avatar items + Animal Star badge (done, 17 Dec 2026) ·
> v16 Feelings Faces mini game + 5 more avatar items + Feelings Star badge
> (done, 20 Dec 2026) · v17 Time Teller mini game + 5 more avatar items +
> Time Star badge (done, 22 Dec 2026) · v18 anime chibi aesthetics pass
> (done, 24 Dec 2026).
>
> **Update (8 Nov 2026)** — phone-friendly layout (the app now sits in a
> centred phone-width column on wide screens, with bigger tap targets) and
> the official ADHD My Way logo, shown in the app header and above.
>
> **Update — v2 (12 Nov 2026, Day 5 of the challenge)** — per-quest focus
> timer (tap Focus on a quest and finishing the timer ticks that quest off),
> quest categories (Morning / School / Home / Health / Fun, with filter
> chips and a group picker when adding a quest), and daily streaks (a day
> counts when at least one quest is finished; the best streak is tracked).
> Saved v1 data carries over — coins, quests and avatar are kept.
>
> **Update — v3 (20 Nov 2026, Day 1 of the restarted challenge)** — a third
> mini game, **Colour Match** (read the colour word, tap the button in that
> colour — 10 rounds, +2 coins per right tap, +10 bonus for finishing), and
> more avatar shop items (Golden skin, ponytail hair, purple hair, party hat,
> wizard hat, heart badge, sunglasses). Saved v1/v2 data carries over —
> coins, quests, avatar and streaks are kept, and the new colour stats start
> at zero.
>
> **Update — v4 (22 Nov 2026, Day 3 of the restarted challenge)** — a new
> **My Stars** tab: a **weekly star reward** (finish 10 quests in one week,
> Monday to Sunday, and claim 50 bonus coins — once per week), **10
> achievements** to earn (First Steps, Quest Hero, Quest Champion, On Fire,
> Super Streak, Memory Champion, Colour Star, Star Tapper, Focused, Big
> Spender — a toast celebrates each new badge as it is earned), and a
> **summary screen** with everything done so far (quests, games, stars
> tapped, focus sessions, Colour Match score, best streak, this week's
> totals). Saved v1/v2/v3 data carries over — coins, quests, avatar,
> streaks and stats are kept, and badges are earned from what was already
> done.
>
> **Update — v5 (24 Nov 2026, Day 5 of the restarted challenge)** — the
> avatar is now an **anime-style chibi**: a big head with sparkly eyes and
> blush, and a small body you can dress up — **outfits** (Everyday Tee,
> Hero Suit, Star Dress, Explorer Jacket, Cosy Pajamas), **pants** (Jeans,
> Shorts, Twirl Skirt, Star Leggings), **shoes** (Sneakers, Adventure Boots,
> Sunny Sandals, Hero Boots) and **armor** worn over the outfit (Knight,
> Star and Dragon Armor, with shoulder pads and a chest plate), plus new
> **anime hair** (Twin Tails, Bob Cut, Messy Anime with a cowlick) and new
> accessories (a Cute Bow and a Hero Cape). The shop now has 49 items.
> Saved v1–v4 data carries over — coins, quests, avatar choices and streaks
> are kept, and old avatars get the free everyday outfit.
>
> **Update — v5.1 (24 Nov 2026, same day)** — the face is now properly
> anime: bigger eyes with a gradient brown iris, big sparkle highlights, a
> thick upper lash line with flicks, fringe bangs on the forehead for every
> hairstyle, and a small open smile. (v5's eyes were plain white ovals with
> dark pupils and the hair was a flat bowl — it read as a generic cartoon
> kid.) Also fixed the spiky and messy hair shapes, whose old zigzag path
> self-intersected and left the middle of the head bald, and fixed the
> daily-reset date: it used UTC, so quests reset at 7pm local instead of
> midnight — it now uses the local calendar day.
>
> **Update — v6 (26 Nov 2026, Day 7 of the restarted challenge)** — a fourth
> mini game, **Quick Math**: solve a small sum (adding up to 9 + 9, or a
> take-away that never goes below zero), then tap the right answer out of 4
> big number buttons — 10 rounds, **+2 coins** per right answer and a **+10
> coin** bonus for finishing. A new **Math Whiz** badge joins the wall (get
> 10 Quick Math answers right), so there are now 11 badges, and the summary
> screen shows the Quick Math score too. Five more shop items: Braids hair,
> a Sun Hat, a Rainbow Hoodie, a Star Wand and a Rosy skin — the shop now
> has 54 items. Saved v1–v5 data carries over — coins, quests, avatar
> choices and streaks are kept, and the maths stats start at zero.
>
> **Update — v7 (29 Nov 2026, Day 10 of the restarted challenge)** — a fifth
> mini game, **Word Builder**: sound out a simple three-letter word with one
> letter missing (C_T), then tap the missing letter out of 4 big letter
> buttons — 10 rounds, **+2 coins** per right letter and a **+10 coin**
> bonus for finishing. A new **Word Wizard** badge joins the wall (get 10
> Word Builder answers right), so there are now 12 badges, and the summary
> screen shows the Word Builder score too. Five more shop items: a Hair Bun,
> a Flower Crown, a Sports Jersey, a Cosy Scarf and a Sunny skin — the shop
> now has 59 items. Saved v1–v6 data carries over — coins, quests, avatar
> choices and streaks are kept, and the word stats start at zero.
>
> **Update v8 (1 Dec 2026, Day 12 of the restarted challenge)** — a sixth
> mini game, **Pattern Power**: watch four coloured pads light up in a
> pattern, then tap them back in the same order. 10 rounds, with the
> pattern growing from 3 pads to 5 as the game goes on, **+2 coins** for
> every round with no mistakes and a **+10 coin** bonus for finishing. A
> new **Pattern Pro** badge joins the wall (finish 10 rounds with no
> mistakes), so there are now 13 badges, and the summary screen shows the
> Pattern Power score too. Five more shop items: Pigtails, a Top Hat, a
> Pirate Shirt, a Bow Tie and an Ocean skin. The shop now has 64 items.
> Saved v1 to v7 data carries over, coins, quests, avatar choices and
> streaks are kept, and the pattern stats start at zero.
>
> **Update v9 (3 Dec 2026, Day 14 of the restarted challenge)** — a seventh
> mini game, **Counting Stars**: count the stars on screen (1 to 10), then
> tap the right number out of 4 big number buttons. 10 rounds, **+2 coins**
> per right count and a **+10 coin** bonus for finishing. A new **Counting
> Star** badge joins the wall (get 10 Counting Stars answers right), so
> there are now 14 badges, and the summary screen shows the Counting Stars
> score too. Five more shop items: Space Buns hair, a Pirate Hat, an
> Astronaut Suit, a Lucky Clover badge and a Mint skin. The shop now has 69
> items. Saved v1 to v8 data carries over, coins, quests, avatar choices
> and streaks are kept, and the counting stats start at zero.
>
> **Update v10 (6 Dec 2026, Day 17 of the restarted challenge)** — an eighth
> mini game, **Shape Sorter**: read the shape name (Circle, Square,
> Triangle, Diamond, Star or Heart — the shapes from Memory Match), then tap
> the matching shape out of 4 big shape buttons. 10 rounds, **+2 coins**
> per right shape and a **+10 coin** bonus for finishing. A new **Shape
> Star** badge joins the wall (get 10 Shape Sorter answers right), so
> there are now 15 badges, and the summary screen shows the Shape Sorter
> score too. Five more shop items: an Afro, a Viking Helmet, a Tuxedo,
> Moon Boots and a Lavender skin. The shop now has 74 items. Saved v1 to
> v9 data carries over, coins, quests, avatar choices and streaks are kept,
> and the shape stats start at zero.
>
> **Update v11 (8 Dec 2026, Day 19 of the restarted challenge)** — a ninth
> mini game, **Odd One Out**: three things from one group (fruits, animals,
> vehicles or toys) plus one that does not belong — spot the odd one out
> from 4 big picture buttons. 10 rounds, **+2 coins** per right tap and a
> **+10 coin** bonus for finishing. A new **Odd One Out** badge joins the
> wall (spot 10 odd ones out), so there are now 16 badges, and the summary
> screen shows the Odd One Out score too. Five more shop items: a Mohawk, a
> Santa Hat, a Raincoat, Rain Boots and a Berry skin. The shop now has 79
> items. Saved v1 to v10 data carries over, coins, quests, avatar choices
> and streaks are kept, and the odd-one-out stats start at zero.
>
> **Update v12 (10 Dec 2026, Day 21 of the restarted challenge)** — a tenth
> mini game, **What's Next?**: a number sequence (2, 4, 6, ?) and the child
> taps the number that comes next out of 4 big number buttons. Steps are
> counting on, in twos, in fives and in tens; the answer never passes 50.
> 10 rounds, **+2 coins** per right answer and a **+10 coin** bonus for
> finishing. A new **Sequence Star** badge joins the wall (get 10 What's
> Next? answers right), so there are now 17 badges, and the summary screen
> shows the What's Next? score too. Five more shop items: Wavy Hair,
> Earmuffs, a Winter Coat, Snow Boots and a Frost skin. The shop now has 84
> items. Saved v1 to v11 data carries over, coins, quests, avatar choices
> and streaks are kept, and the sequence stats start at zero.

> **Update v13 (13 Dec 2026, Day 24 of the restarted challenge)** — an
> eleventh mini game, **Rhyme Time**: say the pictured word out loud, then
> tap the pictured word that rhymes with it out of 4 big picture buttons.
> Six rhyme families (cat/hat/bat, dog/frog/log, bee/tree/key,
> cake/snake/lake, moon/spoon/balloon, day/tray/play), and exactly one
> option rhymes every round. 10 rounds, **+2 coins** per right tap and a
> **+10 coin** bonus for finishing. A new **Rhyme Star** badge joins the
> wall (get 10 Rhyme Time answers right), so there are now 18 badges, and
> the summary screen shows the Rhyme Time score too. Five more shop items:
> Candy Curls, an Elf Hat, an Elf Suit, a Jingle Bell and a Gingerbread
> skin. The shop now has 89 items. Saved v1 to v12 data carries over,
> coins, quests, avatar choices and streaks are kept, and the rhyme stats
> start at zero.
>
> **Update v14 (15 Dec 2026, Day 26 of the restarted challenge)** — a
> twelfth mini game, **Opposite Day**: look at the pictured word, then tap
> the pictured word that means the opposite out of 4 big picture buttons.
> Eight opposite pairs (hot/cold, big/small, up/down, day/night,
> happy/sad, fast/slow, wet/dry, open/closed), and exactly one option is
> the opposite every round. 10 rounds, **+2 coins** per right tap and a
> **+10 coin** bonus for finishing. A new **Opposite Star** badge joins
> the wall (get 10 Opposite Day answers right), so there are now 19
> badges, and the summary screen shows the Opposite Day score too. Five
> more shop items: Fireworks Hair, a Confetti Cap, a Party Suit, a Party
> Horn and a Midnight skin. The shop now has 94 items. Saved v1 to v13
> data carries over, coins, quests, avatar choices and streaks are kept,
> and the opposite stats start at zero.

> **Update v15 (17 Dec 2026, Day 28 of the restarted challenge)** — a
> thirteenth mini game, **Animal Babies**: look at the pictured grown
> animal, then tap its baby out of 4 big picture buttons. Eight animal
> pairs (dog/puppy, cat/kitten, frog/tadpole, butterfly/caterpillar,
> horse/foal, cow/calf, duck/duckling, pig/piglet), and exactly one
> option is the right baby every round. 10 rounds, **+2 coins** per right
> tap and a **+10 coin** bonus for finishing. A new **Animal Star** badge
> joins the wall (get 10 Animal Babies answers right), so there are now
> 20 badges, and the summary screen shows the Animal Babies score too.
> Five more shop items: a Lion Mane, Cat Ears, a Safari Suit, a Paw Badge
> and a Safari skin. The shop now has 99 items. Saved v1 to v14 data
> carries over, coins, quests, avatar choices and streaks are kept, and
> the animal stats start at zero.
>
> **Update v16 (20 Dec 2026, Day 31 of the restarted challenge)** — a
> fourteenth mini game, **Feelings Faces**: read a short everyday scene,
> then tap how you would feel out of 4 big face buttons. Eight feelings
> (happy, sad, angry, scared, surprised, sleepy, silly, calm), each with
> its own scene, and exactly one option fits the scene every round. 10
> rounds, **+2 coins** per right tap and a **+10 coin** bonus for
> finishing. A new **Feelings Star** badge joins the wall (get 10
> Feelings Faces answers right), so there are now 21 badges, and the
> summary screen shows the Feelings Faces score too. Five more shop
> items: Snow Puffs, Reindeer Antlers, a Snowman Suit, a Snowflake and a
> Snowy skin. The shop now has 104 items. Saved v1 to v15 data carries
> over, coins, quests, avatar choices and streaks are kept, and the
> feeling stats start at zero.
>
> **Update v17 (22 Dec 2026, Day 33 of the restarted challenge)** — a
> fifteenth mini game, **Time Teller**: look at my analog clock, then tap
> the digital time that matches the hands out of 4. Only o'clock and half
> past for now, the two readings a child learns first, and the short hour
> hand creeps halfway toward the next number at half past just like a real
> clock. The wrong options are the mistakes children actually make: the
> minutes flipped, the next hour, and the hour before. 10 rounds, **+2
> coins** per right tap and a **+10 coin** bonus for finishing. A new
> **Time Star** badge joins the wall (get 10 Time Teller answers right),
> so there are now 22 badges, and the summary screen shows the Time
> Teller score too. Five more shop items: Clockwork Curls, a New Year
> Tiara, a Clock Keeper Suit, a Pocket Watch and a Sparkle skin. The shop
> now has 109 items. Saved v1 to v16 data carries over, coins, quests,
> avatar choices and streaks are kept, and the clock stats start at zero.
>
> **Update v18 (24 Dec 2026, Day 35 of the restarted challenge)** — my
> aesthetics pass. I redrew my chibi so it looks properly anime: a heart
> shaped face with a small pointed chin, bigger sparkly eyes with star
> highlights, layered jagged bangs with side locks and a shine band on
> every hairstyle, a cowlick, blush marks, outlined arms with little
> hands, soft shading on the outfit, sparkles and a ground shadow. The
> app around it got the same treatment, with a gradient header, a starry
> sky background, chunkier cards and a starry stage the avatar gently
> bobs on. Every shop item still fits, all 109 of them, and saved v1 to
> v17 data carries over with coins, quests, avatar choices and streaks
> kept.

## What it does

- **Daily quests** — a simple checklist (brush teeth, homework, tidy room, read
  10 minutes…). Ticking one off earns **10 coins**. Kids can add their own quests
  (choosing a group: Morning, School, Home, Health or Fun). The list resets each
  morning; coins stay.
- **Quest groups** — every quest belongs to a group, and filter chips above the
  list show just one group at a time (e.g. only the morning routine).
- **Daily streaks** — a day counts when at least one quest is finished. The app
  shows the current streak and the best streak so far; missing a day restarts it.
- **Focus timer** — pick a quest to focus on (tap **Focus** next to it), choose
  5 / 10 / 15 minutes, and press start. Finishing the timer ticks that quest off
  (+10 coins) and adds a **+5 coin** focus bonus. It also works with no quest picked.
- **Avatar shop** — coins buy avatar customisations for my anime-style
  chibi: skin colours (including an Ocean skin, a Mint skin, a Lavender skin, a Frost skin, a Gingerbread skin, a Midnight skin, a Safari skin and a Snowy skin and a Sparkle skin), hair styles and colours (including Twin Tails, a Bob
  Cut and Messy Anime hair, plus Braids, Pigtails, Space Buns, an Afro, a Mohawk, Wavy Hair, Candy Curls, Fireworks Hair, a Lion Mane, Snow Puffs and Clockwork Curls), hats (cap, beanie, party hat, wizard hat, gold
  crown, a Sun Hat, a Flower Crown, a Top Hat, a Pirate Hat, a Viking Helmet, a Santa Hat, Earmuffs, an Elf Hat, a Confetti Cap, Cat Ears, Reindeer Antlers and a New Year Tiara), outfits (Hero Suit, Star Dress, Explorer Jacket, Cosy Pajamas,
  a Rainbow Hoodie, a Sports Jersey, a Pirate Shirt, an Astronaut Suit, a Tuxedo, a Raincoat, a Winter Coat, an Elf Suit, a Party Suit, a Safari Suit, a Snowman Suit and a Clock Keeper Suit),
  pants (Jeans, Shorts, Twirl Skirt, Star Leggings), shoes (Sneakers,
  Adventure Boots, Sunny Sandals, Hero Boots, Moon Boots, Rain Boots and Snow Boots), armor worn over the outfit
  (Knight, Star and Dragon Armor) and accessories (star badge, heart badge,
  glasses, sunglasses, headphones, a cute bow, a hero cape, a star wand, a
  cosy scarf, a bow tie, a lucky clover, a jingle bell, a party horn, a paw badge, a snowflake and a pocket watch). The chibi
  is drawn from plain shapes and colours.
- **Mini games** (all earn coins):
  - **Memory Match** — flip cards, find all 6 shape pairs, win **20 coins**.
  - **Tap the Star** — tap the star as many times as you can in 30 seconds,
    **+2 coins** per tap.
  - **Colour Match** — read the colour word, then tap the button in that colour.
    10 rounds, **+2 coins** per right tap and a **+10 coin** bonus for finishing.
  - **Quick Math** — solve a small sum, then tap the right answer out of 4.
    10 rounds, **+2 coins** per right answer and a **+10 coin** bonus for finishing.
  - **Word Builder** — sound out a simple three-letter word with one letter
    missing, then tap the missing letter out of 4. 10 rounds, **+2 coins**
    per right letter and a **+10 coin** bonus for finishing.
  - **Pattern Power** — watch four coloured pads light up in a pattern, then
    tap them back in the same order. 10 rounds, **+2 coins** for every round
    with no mistakes and a **+10 coin** bonus for finishing.
  - **Counting Stars** — count the stars on screen (1 to 10), then tap the
    right number out of 4. 10 rounds, **+2 coins** per right count and a
    **+10 coin** bonus for finishing.
  - **Shape Sorter** — read the shape name, then tap the matching shape out
    of 4 big shape buttons. 10 rounds, **+2 coins** per right shape and a
    **+10 coin** bonus for finishing.
  - **Odd One Out** — three things from one group plus one that does not
    belong; spot the odd one out from 4 big picture buttons. 10 rounds,
    **+2 coins** per right tap and a **+10 coin** bonus for finishing.
  - **What's Next?** — spot the counting pattern in a number sequence
    (2, 4, 6, ?) and tap the number that comes next out of 4. 10 rounds,
    **+2 coins** per right answer and a **+10 coin** bonus for finishing.
  - **Rhyme Time** — say the pictured word out loud, then tap the pictured
    word that rhymes with it out of 4. 10 rounds, **+2 coins** per right
    tap and a **+10 coin** bonus for finishing.
  - **Opposite Day** — look at the pictured word, then tap the pictured
    word that means the opposite out of 4. 10 rounds, **+2 coins** per
    right tap and a **+10 coin** bonus for finishing.
  - **Animal Babies** — look at the pictured grown animal, then tap its
    baby out of 4. 10 rounds, **+2 coins** per right tap and a **+10
    coin** bonus for finishing.
  - **Feelings Faces** — read a short everyday scene, then tap how you
    would feel out of 4. 10 rounds, **+2 coins** per right tap and a
    **+10 coin** bonus for finishing.
  - **Time Teller** — look at the analog clock (o'clock and half past),
    then tap the digital time that matches the hands out of 4. 10 rounds,
    **+2 coins** per right tap and a **+10 coin** bonus for finishing.
- **Weekly star reward** — finish 10 quests in one week (Monday to Sunday)
  and claim **50 bonus coins** from the My Stars tab. The reward can only be
  claimed once per week, and a new week starts fresh.
- **Achievements** — 22 badges to earn by playing: finishing quests, keeping
  streaks, winning games, tapping stars, focusing, solving sums, spelling words,
  remembering patterns, counting stars, sorting shapes, spotting the odd one out, spotting number patterns, finding rhymes, finding opposites, naming animal babies, naming feelings, telling the time, and buying a shop item.
  A toast celebrates each new badge the moment it is earned.
- **Summary screen** — the My Stars tab shows everything done so far: quests
  finished, games won, stars tapped, focus sessions, Colour Match score, Quick Math
  score, Word Builder score, Pattern Power score, Counting Stars score, Shape Sorter score, Odd One Out score, What's Next? score, Rhyme Time score, Opposite Day score, Animal Babies score, Feelings Faces score, Time Teller score, best
  streak, and this week's totals.
- **Everything persists on the device** via `localStorage` — coins, quests,
  avatar and shop purchases survive closing the app.

## Privacy — built for children under 12

- **No accounts, no sign-in, no ads, no analytics, no network calls.**
- All data stays in `localStorage` on the device; nothing leaves it.
- Sample quests only — no real children's data anywhere in the app.

## Stack

- [Ionic Framework 8](https://ionicframework.com/) (`ion-app`, `ion-tabs`,
  `ion-content`, `ion-card`, `ion-list`, `ion-checkbox`, `ion-button`, …) —
  real Ionic web components, bundled locally with Vite (no CDN at runtime).
- [Capacitor 7](https://capacitorjs.com/) config included (`capacitor.config.json`)
  so the same code can be wrapped as a native app later.
- Vanilla JavaScript + Vite. Game/task/shop rules live in `src/logic.js`
  (pure functions, unit-tested with Node's built-in test runner).

## Run it

```bash
npm install

# Development server (hot reload)
npm run dev

# Production web build -> www/ (the runnable app — the live URL is
# .../projects/adhd-my-way/www/; the folder's index.html is the Vite source
# entry and does NOT boot on GitHub Pages)
npm run build

# Preview the production build
npm run preview

# Or simply open the built app
open www/index.html
```

## Tests

```bash
npm test
# 146 tests: task coins, daily reset, shop purchases, memory deck, rewards,
# quest categories, daily streaks, per-quest focus sessions, v1/v2/v3/v4/v5/v6/v7/v8/v9/v10/v11 save
# migration, colour-match rounds and rewards, v3 shop items, weekly reward
# (goal, claim-once, week rollover), achievements, summary screen, v5 chibi
# avatar (new slots, shop catalogue, buy/equip, v4/v1 migration), v6 quick
# math rounds and rewards, v6 shop items, v5 save migration, math whiz badge,
# v7 word builder rounds and rewards, v7 shop items, v6 save migration, word
# wizard badge, v8 pattern power rounds and rewards, v8 shop items, v7 save
# migration, pattern pro badge, v9 counting stars rounds and rewards, v9 shop
# items, v8 save migration, counting star badge, v10 shape sorter rounds and
# rewards, v10 shop items, v9 save migration, shape star badge, v11 odd one out
# rounds and rewards, v11 shop items, v10 save migration, odd one out badge,
# v12 what's next rounds and rewards, v12 shop items, v11 save migration,
# sequence star badge, v13 rhyme time rounds and rewards, v13 shop items,
# v12 save migration, rhyme star badge, v14 opposite day rounds and
# rewards, v14 shop items, v13 save migration, opposite star badge,
# v15 animal babies rounds and rewards, v15 shop items, v14 save migration,
# animal star badge, v16 feelings faces rounds and rewards, v16 shop items,
# v15 save migration, feelings star badge, v17 time teller rounds, clock
# hand angles and rewards, v17 shop items, v16 save migration, time star badge,
# v17 save migration
```

## Project structure

```
adhd-my-way/
├── index.html            # Ionic shell: 4 tabs (Quests / Games / My Stars / Avatar)
├── package.json          # Ionic + Capacitor deps, Vite build, npm test
├── capacitor.config.json # Capacitor app id / name / webDir
├── ionic.config.json     # Ionic project type
├── vite.config.js        # relative base so it works under GitHub Pages
├── public/               # official logo files (logo.svg, logo-star.svg)
├── src/
│   ├── main.js           # Ionic wiring: tabs, timer, games, shop, storage
│   ├── logic.js          # pure rules (coins, tasks, shop, decks) — tested
│   └── style.css         # bright, simple, kid-friendly styling
├── tests/
│   └── logic.test.js     # 146 Node tests for src/logic.js
└── www/                  # production build output (built by running npm run build)
```

## License

MIT — portfolio demo project.
