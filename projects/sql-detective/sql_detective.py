"""SQL Detective — my game where you solve a small mystery by writing real SQL queries.

I built two cases. Case 1: the Maplewood Mustangs' mascot costume,
"Captain Clover", vanished from the stadium locker room on Friday
night. Case 2: the Golden Whisk trophy vanished from a culinary
school pantry on Saturday evening. In each case the only witness is
a small SQLite database. Ask it the right questions, in SQL, and
the culprit gives themselves away.

How to play
------------
Run the game, then type a SQL query at the prompt and press Enter.
Useful commands (type them instead of a query):

    schema   show the tables and their columns
    hint     get a nudge for the current clue
    quit     give up (the mascot will be very disappointed)

Python 3.10+, standard library only (sqlite3). No network, no files
are written — the database lives in memory while you play.

    python sql_detective.py              # play case 1, the missing mascot
    python sql_detective.py --case 2     # play case 2, the Golden Whisk
    python sql_detective.py --list-cases # show both cases
    python sql_detective.py --demo       # watch a solution play out
    python sql_detective.py --case 2 --demo
"""

import sqlite3
import sys

INTRO = """
=====================================
        SQL DETECTIVE
=====================================
The case: the Maplewood Mustangs' mascot costume, "Captain Clover",
vanished from the stadium locker room on Friday night, between 9 PM
and 11 PM. Five people had reason to be around. One of them did it.

You are the junior detective. Your only witness is a small database:
suspects, sightings, and alibis. Ask it the right questions — in SQL —
and the culprit gives themselves away.

Commands: type a SQL query, or 'schema' to see the tables,
'hint' for a nudge, 'quit' to give up.
"""

WIN_MESSAGE = """
*** CASE CLOSED ***

Pete Porter, the janitor, took the costume to pay off an $850 debt —
and the pawn shop ticket in his locker says the mascot head was next.
Captain Clover is back on the sidelines, and Maplewood can cheer again.

You solved it with nothing but SQL. Nice detective work.
"""

# ---------------------------------------------------------------------------
# The case file: fictional people, places, and clues. No real data.
# ---------------------------------------------------------------------------

SUSPECTS = [
    # (id, name, role, hair_color, has_locker_key, debt_dollars)
    (1, "Dana Doyle", "Head Coach", "brown", 1, 0),
    (2, "Pete Porter", "Janitor", "red", 1, 850),
    (3, "Samira Shah", "Ticket Seller", "black", 0, 0),
    (4, "Gus Green", "Groundskeeper", "blond", 1, 120),
    (5, "Lila Lane", "Mascot Performer", "red", 0, 0),
]

SIGHTINGS = [
    # (id, suspect_id, location, day, hour) — hour is a 24-hour clock
    (1, 1, "Stadium parking lot", "Friday", 21),
    (2, 2, "Stadium locker room hallway", "Friday", 22),
    (3, 5, "Stadium field", "Friday", 21),
    (4, 3, "Ticket booth", "Friday", 14),
    (5, 4, "Stadium field", "Friday", 7),
]

ALIBIS = [
    # (id, suspect_id, claim, verified) — verified = 1 means someone confirmed it
    (1, 1, "On the phone with the league office, 9:30-10:30 PM", 1),
    (2, 2, "Home watching TV all night", 0),
    (3, 3, "Worked the ticket booth until 6 PM, then home", 1),
    (4, 4, "Asleep by 9 PM", 0),
    (5, 5, "At the diner with her sister until 10:45 PM", 1),
]

CHALLENGES = [
    {
        "title": "Clue 1 — Who was at the stadium?",
        "story": (
            "The costume disappeared from the locker room between 9 PM and "
            "11 PM on Friday. Start by finding everyone who was seen at the "
            "stadium that night after 9 PM."
        ),
        "hint": (
            "Join suspects to sightings on suspect_id, then filter with "
            "WHERE location LIKE 'Stadium%' AND day = 'Friday' AND hour >= 21. "
            "You only need the name."
        ),
        "solution": (
            "SELECT s.name FROM suspects s "
            "JOIN sightings g ON g.suspect_id = s.id "
            "WHERE g.location LIKE 'Stadium%' AND g.day = 'Friday' AND g.hour >= 21"
        ),
        "expected": [("Dana Doyle",), ("Lila Lane",), ("Pete Porter",)],
    },
    {
        "title": "Clue 2 — Who had a key?",
        "story": (
            "The locker room door was locked, not forced — so the thief had "
            "a key. Of the people at the stadium that night, who has a "
            "locker-room key?"
        ),
        "hint": (
            "Same join as Clue 1, and add AND s.has_locker_key = 1. "
            "has_locker_key is 1 for yes, 0 for no."
        ),
        "solution": (
            "SELECT s.name FROM suspects s "
            "JOIN sightings g ON g.suspect_id = s.id "
            "WHERE g.location LIKE 'Stadium%' AND g.day = 'Friday' "
            "AND g.hour >= 21 AND s.has_locker_key = 1"
        ),
        "expected": [("Dana Doyle",), ("Pete Porter",)],
    },
    {
        "title": "Clue 3 — A red hair in the locker",
        "story": (
            "The lab found a single red hair in the empty locker. Of the "
            "key holders from Clue 2, who has red hair?"
        ),
        "hint": (
            "Keep the filters from Clue 2 and add AND s.hair_color = 'red'."
        ),
        "solution": (
            "SELECT s.name FROM suspects s "
            "JOIN sightings g ON g.suspect_id = s.id "
            "WHERE g.location LIKE 'Stadium%' AND g.day = 'Friday' "
            "AND g.hour >= 21 AND s.has_locker_key = 1 AND s.hair_color = 'red'"
        ),
        "expected": [("Pete Porter",)],
    },
    {
        "title": "Clue 4 — Check the alibis",
        "story": (
            "The chief wants every alibi checked. Whose alibi did nobody "
            "verify?"
        ),
        "hint": (
            "Join suspects to alibis on suspect_id and filter "
            "WHERE a.verified = 0. verified is 1 when someone confirmed "
            "the alibi, 0 when nobody did."
        ),
        "solution": (
            "SELECT s.name FROM suspects s "
            "JOIN alibis a ON a.suspect_id = s.id WHERE a.verified = 0"
        ),
        "expected": [("Gus Green",), ("Pete Porter",)],
    },
    {
        "title": "Clue 5 — Follow the money",
        "story": (
            "A pawn shop across town just sold a suspiciously familiar "
            "mascot head. The thief needed cash fast — who owes more than "
            "$500?"
        ),
        "hint": (
            "This one needs no join: SELECT name FROM suspects "
            "WHERE debt_dollars > 500."
        ),
        "solution": "SELECT name FROM suspects WHERE debt_dollars > 500",
        "expected": [("Pete Porter",)],
    },
    {
        "title": "Clue 6 — Name the culprit",
        "story": (
            "The evidence points to one person. Bring up their full record "
            "from the suspects table so the chief can make the arrest."
        ),
        "hint": (
            "SELECT * FROM suspects WHERE name = '...' — put the name you "
            "have pieced together inside the quotes."
        ),
        "solution": "SELECT * FROM suspects WHERE name = 'Pete Porter'",
        "expected": [(2, "Pete Porter", "Janitor", "red", 1, 850)],
    },
]



# ---------------------------------------------------------------------------
# Case 2: The Case of the Golden Whisk. New tables, new SQL skills:
# DISTINCT, BETWEEN, GROUP BY with HAVING, COUNT, and SUM.
# ---------------------------------------------------------------------------

INTRO_2 = """
=====================================
        SQL DETECTIVE
        Case 2: The Golden Whisk
=====================================
The case: the Golden Whisk, Harborview Culinary School's prized
trophy, vanished from the locked pantry on Saturday evening,
between 6 PM and 8 PM. Six staff were in the building. One of
them took it.

Your witnesses are badge swipes, shift notes, and supply orders.
Ask the database the right questions, in SQL, and the culprit
gives themselves away.

Commands: type a SQL query, or 'schema' to see the tables,
'hint' for a nudge, 'quit' to give up.
"""

WIN_MESSAGE_2 = """
*** CASE CLOSED ***

Omar Ruiz, the sous chef, took the Golden Whisk to sell it and
cover the gold leaf and saffron he had been quietly ordering on
the school account. The trophy is back on its shelf, and the
pantry code has been changed.

You solved it with nothing but SQL. Nice detective work.
"""

STAFF = [
    # (id, name, role, shoe_size, glove_color, has_pantry_code)
    (1, "Maya Chen", "Head Chef", 8, "white", 1),
    (2, "Omar Ruiz", "Sous Chef", 11, "blue", 1),
    (3, "Nina Park", "Baker", 7, "white", 0),
    (4, "Leo Brooks", "Dishwasher", 11, "black", 1),
    (5, "Rosa Diaz", "Instructor", 9, "blue", 0),
    (6, "Eli Ford", "Night Guard", 12, "black", 1),
]

BADGE_SWIPES = [
    # (id, staff_id, door, day, hour) - hour is a 24-hour clock
    (1, 1, "Pantry", "Saturday", 18),
    (2, 2, "Pantry", "Saturday", 18),
    (3, 2, "Pantry", "Saturday", 19),
    (4, 4, "Pantry", "Saturday", 19),
    (5, 4, "Pantry", "Saturday", 20),
    (6, 3, "Pantry", "Saturday", 17),
    (7, 5, "Classroom", "Saturday", 19),
    (8, 6, "Pantry", "Saturday", 21),
    (9, 1, "Office", "Saturday", 20),
]

SHIFT_NOTES = [
    # (id, staff_id, claim, verified) - verified = 1 means someone confirmed it
    (1, 1, "Tasting menu review with two instructors, 6 to 8 PM", 1),
    (2, 2, "Prepping stock alone in the back kitchen", 0),
    (3, 3, "Left at 5:30 PM, signed out at the front desk", 1),
    (4, 4, "Washing pans with the evening class nearby", 1),
    (5, 5, "Teaching the knife skills class, 6 to 8 PM", 1),
    (6, 6, "Patrolling the parking lot", 0),
]

SUPPLY_ORDERS = [
    # (id, staff_id, item, cost_dollars)
    (1, 2, "Gold leaf sheets", 180),
    (2, 2, "Saffron threads", 240),
    (3, 1, "Olive oil case", 95),
    (4, 3, "Flour sacks", 60),
    (5, 4, "Dish soap case", 45),
    (6, 5, "Knife set", 150),
    (7, 1, "Herb bundle", 30),
]

CHALLENGES_2 = [
    {
        "title": "Clue 1 - Who opened the pantry?",
        "story": (
            "The trophy vanished from the locked pantry on Saturday "
            "between 6 PM and 8 PM. Who swiped a badge at the pantry "
            "door in that window? Each person only once, please."
        ),
        "hint": (
            "Join staff to badge_swipes on staff_id, filter with "
            "WHERE b.door = 'Pantry' AND b.day = 'Saturday' AND "
            "b.hour BETWEEN 18 AND 20, and use SELECT DISTINCT so "
            "repeat swipes do not repeat names."
        ),
        "solution": (
            "SELECT DISTINCT s.name FROM staff s "
            "JOIN badge_swipes b ON b.staff_id = s.id "
            "WHERE b.door = 'Pantry' AND b.day = 'Saturday' "
            "AND b.hour BETWEEN 18 AND 20"
        ),
        "expected": [("Leo Brooks",), ("Maya Chen",), ("Omar Ruiz",)],
    },
    {
        "title": "Clue 2 - Who kept coming back?",
        "story": (
            "The thief needed two trips: one to check the coast was "
            "clear, one to take the trophy. Who swiped the pantry "
            "door more than once on Saturday evening?"
        ),
        "hint": (
            "Group the swipes by person and keep only groups with "
            "more than one swipe: GROUP BY s.name HAVING COUNT(*) > 1, "
            "with the same door, day, and hour filters as Clue 1."
        ),
        "solution": (
            "SELECT s.name FROM staff s "
            "JOIN badge_swipes b ON b.staff_id = s.id "
            "WHERE b.door = 'Pantry' AND b.day = 'Saturday' "
            "AND b.hour BETWEEN 18 AND 20 "
            "GROUP BY s.name HAVING COUNT(*) > 1"
        ),
        "expected": [("Leo Brooks",), ("Omar Ruiz",)],
    },
    {
        "title": "Clue 3 - A blue glove fiber",
        "story": (
            "Forensics found a blue glove fiber on the empty trophy "
            "shelf, and a size 11 flour footprint beside it. Of the "
            "repeat visitors from Clue 2, who wears blue gloves and "
            "size 11 shoes?"
        ),
        "hint": (
            "Keep the Clue 2 query and add AND s.glove_color = 'blue' "
            "AND s.shoe_size = 11 to the WHERE clause."
        ),
        "solution": (
            "SELECT s.name FROM staff s "
            "JOIN badge_swipes b ON b.staff_id = s.id "
            "WHERE b.door = 'Pantry' AND b.day = 'Saturday' "
            "AND b.hour BETWEEN 18 AND 20 "
            "AND s.glove_color = 'blue' AND s.shoe_size = 11 "
            "GROUP BY s.name HAVING COUNT(*) > 1"
        ),
        "expected": [("Omar Ruiz",)],
    },
    {
        "title": "Clue 4 - Check the shift notes",
        "story": (
            "The head chef wants every story checked. Whose shift "
            "note did nobody verify?"
        ),
        "hint": (
            "Join staff to shift_notes on staff_id and filter "
            "WHERE n.verified = 0."
        ),
        "solution": (
            "SELECT s.name FROM staff s "
            "JOIN shift_notes n ON n.staff_id = s.id WHERE n.verified = 0"
        ),
        "expected": [("Eli Ford",), ("Omar Ruiz",)],
    },
    {
        "title": "Clue 5 - Follow the supply orders",
        "story": (
            "Someone has been ordering pricey ingredients on the "
            "school account and pocketing the difference. Whose "
            "supply orders add up to more than $300 in total?"
        ),
        "hint": (
            "Join staff to supply_orders, GROUP BY s.name, and keep "
            "groups where SUM(o.cost_dollars) > 300 with HAVING."
        ),
        "solution": (
            "SELECT s.name FROM staff s "
            "JOIN supply_orders o ON o.staff_id = s.id "
            "GROUP BY s.name HAVING SUM(o.cost_dollars) > 300"
        ),
        "expected": [("Omar Ruiz",)],
    },
    {
        "title": "Clue 6 - Name the culprit",
        "story": (
            "The evidence points to one person. Bring up their full "
            "record from the staff table so the head chef can act."
        ),
        "hint": (
            "SELECT * FROM staff WHERE name = '...' - put the name "
            "you have pieced together inside the quotes."
        ),
        "solution": "SELECT * FROM staff WHERE name = 'Omar Ruiz'",
        "expected": [(2, "Omar Ruiz", "Sous Chef", 11, "blue", 1)],
    },
]

# One registry for both cases. Each case carries everything the game
# loop needs, so play and demo never hardcode a single mystery.
CASES = {
    1: {
        "title": "Case 1: The Missing Mascot",
        "intro": INTRO,
        "win_message": WIN_MESSAGE,
        "challenges": CHALLENGES,
        "tables": {
            "suspects": (
                """CREATE TABLE suspects (
                       id INTEGER PRIMARY KEY,
                       name TEXT NOT NULL,
                       role TEXT NOT NULL,
                       hair_color TEXT NOT NULL,
                       has_locker_key INTEGER NOT NULL,
                       debt_dollars INTEGER NOT NULL
                   )""",
                SUSPECTS,
            ),
            "sightings": (
                """CREATE TABLE sightings (
                       id INTEGER PRIMARY KEY,
                       suspect_id INTEGER NOT NULL,
                       location TEXT NOT NULL,
                       day TEXT NOT NULL,
                       hour INTEGER NOT NULL,
                       FOREIGN KEY (suspect_id) REFERENCES suspects (id)
                   )""",
                SIGHTINGS,
            ),
            "alibis": (
                """CREATE TABLE alibis (
                       id INTEGER PRIMARY KEY,
                       suspect_id INTEGER NOT NULL,
                       claim TEXT NOT NULL,
                       verified INTEGER NOT NULL,
                       FOREIGN KEY (suspect_id) REFERENCES suspects (id)
                   )""",
                ALIBIS,
            ),
        },
    },
    2: {
        "title": "Case 2: The Golden Whisk",
        "intro": INTRO_2,
        "win_message": WIN_MESSAGE_2,
        "challenges": CHALLENGES_2,
        "tables": {
            "staff": (
                """CREATE TABLE staff (
                       id INTEGER PRIMARY KEY,
                       name TEXT NOT NULL,
                       role TEXT NOT NULL,
                       shoe_size INTEGER NOT NULL,
                       glove_color TEXT NOT NULL,
                       has_pantry_code INTEGER NOT NULL
                   )""",
                STAFF,
            ),
            "badge_swipes": (
                """CREATE TABLE badge_swipes (
                       id INTEGER PRIMARY KEY,
                       staff_id INTEGER NOT NULL,
                       door TEXT NOT NULL,
                       day TEXT NOT NULL,
                       hour INTEGER NOT NULL,
                       FOREIGN KEY (staff_id) REFERENCES staff (id)
                   )""",
                BADGE_SWIPES,
            ),
            "shift_notes": (
                """CREATE TABLE shift_notes (
                       id INTEGER PRIMARY KEY,
                       staff_id INTEGER NOT NULL,
                       claim TEXT NOT NULL,
                       verified INTEGER NOT NULL,
                       FOREIGN KEY (staff_id) REFERENCES staff (id)
                   )""",
                SHIFT_NOTES,
            ),
            "supply_orders": (
                """CREATE TABLE supply_orders (
                       id INTEGER PRIMARY KEY,
                       staff_id INTEGER NOT NULL,
                       item TEXT NOT NULL,
                       cost_dollars INTEGER NOT NULL,
                       FOREIGN KEY (staff_id) REFERENCES staff (id)
                   )""",
                SUPPLY_ORDERS,
            ),
        },
    },
}


def get_case(case_id=1):
    """Return one case by number, or raise ValueError naming the valid ones."""
    if case_id not in CASES:
        valid = ", ".join(str(number) for number in sorted(CASES))
        raise ValueError(f"Unknown case {case_id}. Valid cases: {valid}.")
    return CASES[case_id]


def list_cases():
    """One line per case, for --list-cases."""
    return [f"{number}: {CASES[number]['title']}" for number in sorted(CASES)]


def build_database(case_id=1):
    """Create the in-memory database for one case and fill it with its file."""
    case = get_case(case_id)
    conn = sqlite3.connect(":memory:")
    for create_sql, rows in case["tables"].values():
        conn.execute(create_sql)
    for table, (_create_sql, rows) in case["tables"].items():
        placeholders = ", ".join("?" * len(rows[0]))
        conn.executemany(f"INSERT INTO {table} VALUES ({placeholders})", rows)
    conn.commit()
    return conn


def list_tables(conn):
    """Names of the tables in the case database, in alphabetical order."""
    rows = conn.execute(
        "SELECT name FROM sqlite_master "
        "WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    ).fetchall()
    return [row[0] for row in rows]


def schema_text(conn):
    """The CREATE TABLE statements for the case database, as text."""
    rows = conn.execute(
        "SELECT sql FROM sqlite_master "
        "WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    ).fetchall()
    return "\n".join(row[0] + ";" for row in rows)


def normalize(rows):
    """Turn query results into a sorted list of string tuples for comparison."""
    return sorted(tuple(str(value) for value in row) for row in rows)


def check_answer(conn, challenge, sql):
    """Run the player's SQL and compare it with the expected answer.

    Returns (ok, message). Bad SQL is a wrong answer, not a crash.
    """
    try:
        rows = conn.execute(sql).fetchall()
    except sqlite3.Error as exc:
        return False, f"That query did not run: {exc}"
    if normalize(rows) == normalize(challenge["expected"]):
        return True, "Correct!"
    if not rows:
        return False, "That query ran but returned no rows — try a different filter."
    shown = ", ".join(" / ".join(row) for row in normalize(rows)[:5])
    return False, f"Not quite — that returned: {shown}. Check the clue and try again."


def play(case_id=1):
    """The interactive game: one clue at a time until the case is closed."""
    case = get_case(case_id)
    conn = build_database(case_id)
    print(case["intro"])
    for challenge in case["challenges"]:
        print(f"\n{challenge['title']}\n{challenge['story']}\n")
        while True:
            answer = input("SQL> ").strip()
            if not answer:
                continue
            command = answer.lower()
            if command == "quit":
                print("\nCase left unsolved... the mascot is still missing.")
                return
            if command == "hint":
                print(f"\nHint: {challenge['hint']}\n")
                continue
            if command == "schema":
                print(f"\n{schema_text(conn)}\n")
                continue
            ok, message = check_answer(conn, challenge, answer)
            print(message)
            if ok:
                break
    print(case["win_message"])


def run_demo(case_id=1):
    """Play the solution through, printing each query and its result."""
    case = get_case(case_id)
    conn = build_database(case_id)
    print(case["intro"])
    for challenge in case["challenges"]:
        print(f"\n{challenge['title']}\n{challenge['story']}\n")
        print(f"Query: {challenge['solution']}")
        rows = conn.execute(challenge["solution"]).fetchall()
        for row in rows:
            print("  " + " | ".join(str(value) for value in row))
        print("Correct!")
    print(case["win_message"])


def main(argv=None):
    if argv is None:
        argv = sys.argv[1:]
    case_id = 1
    if "--case" in argv:
        index = argv.index("--case")
        if index + 1 >= len(argv):
            print("Missing case number after --case. Valid cases: "
                  + ", ".join(str(n) for n in sorted(CASES)) + ".")
            return 2
        try:
            case_id = int(argv[index + 1])
        except ValueError:
            print(f"Case number must be a number, got {argv[index + 1]!r}.")
            return 2
    if "--list-cases" in argv:
        for line in list_cases():
            print(line)
        return 0
    try:
        get_case(case_id)
    except ValueError as exc:
        print(exc)
        return 2
    if "--demo" in argv:
        run_demo(case_id)
    else:
        try:
            play(case_id)
        except (EOFError, KeyboardInterrupt):
            print("\nCase left unsolved... the evidence goes cold.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
