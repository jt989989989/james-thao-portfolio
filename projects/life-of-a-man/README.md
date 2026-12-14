# Life of a Man

I built this satire board-game life sim so I could watch a man ruin his own
life one quarter at a time: ages 18 to death, every quarter a bad decision
waiting to happen. My purpose was a game that is funny because it is true —
roll the dice, move around my 40-square Board of Life, and pick your way
through college, jobs, dating, marriage, kids, debt, and midlife crises.
Happiness is the main score; money and stress just feed into it. The game
ends when you die, with a tombstone and a full summary of the life you lived.

This is a parody. The jokes are deliberately as offensive as possible —
satire of modern men's lifestyle is the whole point.

## How to play

Open the game in your browser (see the demo link on the repo's main README,
or open `index.html`):

1. **Roll the dice** — your token moves around the board.
2. **Land on a square** — Payday, Life Choice, Chance, Joy, or Debt.
3. **Every quarter, pick one of at least 5 choices** — or type anything into
   the "What do you do?" box and the snarky narrator will decide what happens.
4. **Watch your stats** — 😄 happiness, 💰 money, 🤯 stress, 💳 credit, plus
   age, debt, and relationships. Happiness is what your ending is scored on.
5. **Die** — at the end of your life you get a tombstone with your life
   summary, best and worst moments, ending title, and epitaph.

## The systems

- **40-square Board of Life** — dice, moving token, quarterly turns.
- **Quarterly ledger and debt system** — college loans, credit cards, car
  loans, and mortgages. Money grows slowly; debt grows fast.
- **Life branches** — military enlistment (with the girlfriend-cheats-while-
  deployed chain and the wife-spends-your-deployment-money reckoning),
  marriage, kids, divorce, and age forks at 30, 35, 40, 45, 50, and 55 —
  including the sugar daddy path at 50 if you reach it with no wife or
  girlfriend.
- **Chance events** — good and bad: divorce, credit score −50, a death in
  the family (grief, but maybe an inheritance), lottery wins, layoffs,
  surprise bills.
- **Happiness moments** — hunting, off-roading, and fishing with the boys.
  The counterweight to all the misery.
- **The narrator** — a snarky, D&D-style storyteller who narrates your life
  as you play and writes your epitaph. It runs entirely offline in the
  browser (a keyword storyteller engine, no API key, no network calls).
- **Multiple endings** — family man, divorced and broke, sugar daddy,
  bachelor forever, and more, scored by final happiness.

## v3 — Branching paths & multiple endings (Nov 30, 2026)

- **14 endings, one per life path** — The Family King, Divorced & Broke,
  The Sugar Daddy, The Eternal Bachelor, Marriage Speedrunner, The Veteran
  Who Made It, Stepdad of the Year, At Least He Got the Dog, The Expat,
  A Life Well Lived, The Content Man, He Survived Most Of It, Broke To The
  End, and The Cautionary Tale. Your ending is picked from your actual life
  at death, in priority order.
- **Branching paths** — choices lock in a path: go all-in on family at 35,
  double down on family at 40, or take the sugar daddy / bachelor / expat
  fork at 50. A divorce opens a fork of its own: rebuild alone, date again,
  vanish with the boys, monk mode, or feel sorry for yourself properly.
  Remarrying clears the divorced path.
- **Ending gallery** — every ending you unlock is saved on your device and
  shown on the start screen (locked ones show as ???). Die differently to
  collect all 14.
- **Tests** — `node --test tests/test_endings.js` (14 tests: ending
  priority, path locks, divorce fork, gallery persistence, full death flow).

## v4 — 2-player pass-and-play (Dec 14, 2026)

- **Two men, one board, one device** — pick 2 Players on the start screen
  (names optional), and each of you lives a whole separate life: your own
  age, money, debt, partner, kids, story log, and token on the board.
- **Turns alternate** — free move, roll, resolve your card, then the game
  tells you to pass the device. A handoff screen and a live scoreboard
  (happiness, cash, net worth for both men) keep the duel honest.
- **Happier corpse wins** — final happiness decides it, net worth breaks a
  happiness tie, age lived breaks a net-worth tie, and an exact tie is a
  draw. If one man dies first, the survivor keeps playing solo turns until
  his own tombstone, then the final verdict names the winner. Rematch
  keeps the names and resets both lives.
- **Solo mode is unchanged** — same flow, same 14 endings, same gallery.
- **Tests** — `node --test tests/test_twoplayer.js` (7 tests: independent
  lives, name handling, pass/handoff flow, winner tiebreaks, first-death
  pass, verdict, both tokens, solo regression), plus the 14 v3 ending
  tests in `tests/test_endings.js`. 21 of 21 pass.

## Notes

- Single self-contained HTML file — no build step, no dependencies, no
  network calls. Everything runs in the browser.
- Single-screen layout (100dvh, no page scroll); all stats and the story
  panel fit on one screen.
- All characters, events, and jokes are fictional satire.
