# SQL Detective

**How to play:** [jump to the steps](#how-to-play)

I built this fun SQL practice game: solve a mystery by writing real
SQL queries against a small fictional SQLite database. Two cases,
six clues each, and the culprit gives themselves away if you ask
the database the right questions.

## The cases

**Case 1: The Missing Mascot.** The Maplewood Mustangs' mascot
costume, "Captain Clover", vanished from the stadium locker room
on Friday night, between 9 PM and 11 PM. Five people were around.
One of them did it. This case teaches joins and WHERE filters.

**Case 2: The Golden Whisk (new in v2).** The Golden Whisk trophy
vanished from a culinary school pantry on Saturday evening,
between 6 PM and 8 PM. Six staff were in the building. This case
adds DISTINCT, BETWEEN, and GROUP BY with HAVING, COUNT, and SUM.

## How to play

```bash
python sql_detective.py            # case 1, the missing mascot
python sql_detective.py --case 2   # case 2, the Golden Whisk
python sql_detective.py --list-cases
```

Type a SQL query at the prompt and press Enter. Commands:

- `schema` — show the tables and their columns
- `hint` — get a nudge for the current clue
- `quit` — give up (the mascot will be very disappointed)

Each clue narrows the suspect list. Solve all six and the case
is closed.

```bash
# Watch a solution play out without typing anything
python sql_detective.py --demo
python sql_detective.py --case 2 --demo
```

## The database

Case 1:

| Table | What it holds |
|---|---|
| `suspects` | id, name, role, hair_color, has_locker_key, debt_dollars |
| `sightings` | id, suspect_id, location, day, hour (24-hour clock) |
| `alibis` | id, suspect_id, claim, verified (1 = someone confirmed it) |

Case 2:

| Table | What it holds |
|---|---|
| `staff` | id, name, role, shoe_size, glove_color, has_pantry_code |
| `badge_swipes` | id, staff_id, door, day, hour (24-hour clock) |
| `shift_notes` | id, staff_id, claim, verified (1 = someone confirmed it) |
| `supply_orders` | id, staff_id, item, cost_dollars |

## Case 1 clues (spoilers!)

1. Who was at the stadium on Friday night after 9 PM?
2. Of those, who had a locker-room key?
3. A red hair was found in the locker — who is left?
4. Whose alibi did nobody verify?
5. The costume turned up at a pawn shop — who owes more than $500?
6. Show the culprit's full record.

## Case 2 clues (spoilers!)

1. Who swiped the pantry door between 6 PM and 8 PM, each person once?
2. Who swiped it more than once that evening?
3. A blue glove fiber and a size 11 footprint: who is left?
4. Whose shift note did nobody verify?
5. Whose supply orders add up to more than $300?
6. Show the culprit's full record.

## Tests

```bash
python -m unittest discover -s tests -v
```

21 tests: both case databases build with all tables and rows,
every challenge solution in both cases returns its expected
answer, the checker accepts correct SQL (even lowercase), rejects
wrong answers, and handles broken SQL without crashing, and an
unknown case number is rejected plainly.

## Version

- v2.0.0 (Dec 25, 2026): second case, The Golden Whisk, with new
  tables and GROUP BY / HAVING / DISTINCT / BETWEEN clues, plus
  --case and --list-cases. Case 1 is unchanged and stays the default.
- v1: The Missing Mascot, six clues over suspects, sightings, alibis.

## Notes

- Python 3.10+, standard library only (`sqlite3`). No network, no
  files are written — the database lives in memory while you play.
- All people, places, and clues are fictional. No real data.
