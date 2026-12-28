# Life of a Man

**Play it live:** https://jt989989989.github.io/james-thao-portfolio/projects/life-of-a-man/

I built this satire board game life sim so I could watch a man ruin his own
life one year at a time: ages 18 to death, every lap around the board a bad
decision waiting to happen. My purpose was a game that is funny because it
is true. Roll one die, walk my 20 square Monopoly style board, and pick
your way through college, jobs, dating, marriage, kids, debt, and midlife
crises. Every time you get back to Start, another year of your life is done.
Happiness is the main score; money and stress just feed into it. The game
ends when you die, with a tombstone and a full summary of the life you lived.

This is a parody. The jokes are deliberately as offensive as possible —
satire of modern men's lifestyle is the whole point.

## How to play

Open the game in your browser (see the demo link on the repo's main README,
or open `index.html`):

1. **Roll one die** — your token walks around the board, Monopoly style.
2. **Land on a square** — Payday, Life Choice, Chance, Joy, or Debt.
3. **Pick a choice on the popup** — or tap the narrator icon on the board,
   type anything, and the snarky narrator will decide what happens.
4. **Get back to Start** — you turn a year older and the year settles up:
   paycheck, rent or mortgage, bills, kids, alimony, and debt payments.
5. **Watch your stats** — 😄 happiness, 💰 money, 🤯 stress, 💳 credit, plus
   age, debt, and relationships. Happiness is what your ending is scored on.
6. **Die** — at the end of your life you get a tombstone with your life
   summary, best and worst moments, ending title, and epitaph.

## The systems

- **20 square Monopoly style board** — one die, moving token, color banded squares, die and roll button in the middle of the board. One lap back to Start equals one year.
- **Yearly money settlement and debt system** — college loans, credit
  cards, car loans, and mortgages settle once a year when you pass Start.
  Money grows slowly; debt grows fast.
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

## v5 — Board edition (Dec 17, 2026)

I rebuilt the game to be easier to read and play, like a real board game:

- **Monopoly style board** — 20 squares around the edge of a square board,
  Start in the bottom right corner, color bands on every square, both
  player tokens on the board, and the dice plus roll button in the middle.
- **One lap equals one year** — get back to Start and you turn a year
  older. The year settles up in one short summary: paycheck, living costs,
  family costs, and debt payments with interest. No more quarterly ledger
  dumping numbers on every roll.
- **Two dice** — like Monopoly. A life now runs about 60 to 180 rolls
  depending on how badly you play it.
- **Easier to read** — one column, big card text, big choice buttons, four
  main stats up top. Character sheet, story log, narrator box, and how to
  play live in folded sections below the card.
- **Faster turns** — solo play goes roll, choice, roll again, with no extra
  continue screen in between. One optional free move before each roll.
- **Tests** — `node --test tests/test_board.js` (8 tests: board shape,
  lap equals one year, landing on Start, no lap no birthday, yearly
  settlement, one die range, death by age, board rendering), plus the
  v3 and v4 suites. 29 of 29 pass. I also simulated hundreds of full
  lives headlessly to check pacing: sensible play reaches old age, dumb
  play dies young and broke, as it should.

## v5.1 — Autosave (Dec 17, 2026)

Your life in progress now saves automatically after every move on the same
device. Close the tab, refresh, or come back tomorrow and the start screen
offers **Continue Your Saved Life** with your age, happiness, and money.
Starting a new life replaces the saved one, and dying clears it. Two player
duels save both lives and whose turn it is. Five new tests cover saving,
restoring after a refresh, wiping on a new game, clearing on death, and
the two player save. 34 of 34 tests pass.

## v5.2 — One screen play (Dec 17, 2026)

No more scrolling down to read the card or tap your options. On a phone the
board stays on top and the card plus choice buttons live in a fixed sheet
at the bottom of the screen, always visible. Card text scrolls inside its
own box while the options stay pinned. On wide screens the board sticks on
the left and the card sits beside it.

## v6 — Best of three duel series (Dec 28, 2026)

One death no longer ends the rivalry. Two player duels are now a best of
three series: win a whole life by dying happier, and the first man to win
two lives takes the series and the crown. The scoreboard always shows the
series score, draws score for nobody, and the rematch button rolls straight
into the next game. After a champion is crowned, the next rematch wipes the
score and starts a fresh series with the same names. The series rides in
the autosave, so closing the tab mid series keeps the score.

The narrator also roasts both men out loud now. Every pass screen and the
final verdict compare your happiness, net worth, and debt, name who is
winning, and explain exactly how the other man is embarrassing himself.
Tone unchanged: as offensive as possible, no softening.

Tests: `node --test tests/test_series.js` (6 tests: fresh series, verdict
scores once, champion and wipe, draws, autosave restore, roasts), plus the
v3, v4, and v5 suites. 40 of 40 pass.

## Notes

- Single self-contained HTML file — no build step, no dependencies, no
  network calls. Everything runs in the browser.
- Board only layout built for phones first: the board fills the screen and
  every message pops up on top of it.
- All characters, events, and jokes are fictional satire.

## v6.1 — Board only, one die (Dec 28, 2026)

I played v6 and it was messy: the board plus a card panel under it looked
double carded, and starting meant scrolling. So now the board is the whole
screen and the only thing on it. There is one die in the middle, 1 to 6,
with the roll button, free move icons, and a one line status. Every
message, starting class pick, event card, result, pass screen, tombstone,
and verdict pops up on top of the board, one card at a time. When it is
time to roll the popup goes away and only the board shows. Stats, narrator,
story, help, and the ending gallery live behind the small icon buttons in
the middle of the board. No scrolling to start or play. One die means more
rolls per life than the old pair, which is the honest price of a cleaner
board.

Tests: 41 of 41 pass, including one die range over repeated rolls and a
page check for exactly one die and one popup.
