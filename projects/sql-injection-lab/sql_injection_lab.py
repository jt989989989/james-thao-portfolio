"""SQL Injection Lab — my local lab to see the bypass, then see the fix.

A tiny local demo that shows, side by side, how SQL injection works
and how parameterized queries stop it. Everything runs against a
fake in-memory database with four made-up users. No network, no real
targets, no real data.

Two demos live here:
  1. The login bypass — crafted input rewrites a yes/no login check.
  2. The UNION leak (v2) — crafted input in a directory search reads
     columns, then a whole other table, that the page never meant
     to show. Same fix stops both.

LOCAL DEMO ONLY — never test injection against any real website, app,
or system you do not own or have explicit permission to test.

    python sql_injection_lab.py           # interactive menu
    python sql_injection_lab.py --demo    # run every payload, both demos
"""

import sqlite3
import sys

VERSION = "2.0.0"

USERS = [
    # (id, username, password, role) — fake demo accounts only.
    (1, "admin", "dragon99", "admin"),
    (2, "molly", "sunshine7", "member"),
    (3, "zoe", "purple42", "member"),
    (4, "ben", "qwerty123", "member"),
]

LAB_SECRETS = [
    # (name, value) — fictional rows in a table the search page was
    # never meant to reach. The UNION demo pulls them out anyway.
    ("demo_flag", "FLAG{local_lab_only}"),
    ("backup_code", "0000-FAKE"),
]

# Classic injection payloads, typed in as the username (and password).
# Each one is tried against the vulnerable login and the safe login.
PAYLOADS = [
    ("Classic always-true", "' OR '1'='1", "' OR '1'='1"),
    ("Comment out the password check", "admin' --", "does-not-matter"),
    ("Always-true with a comment", "' OR 1=1 --", "x"),
]

# UNION payloads, typed into the directory search. Each one starts
# with a term that matches nobody ("zzz"), so the first SELECT
# returns nothing and every row on screen came from the UNION half —
# the leak cannot be mistaken for a normal search result.
UNION_PAYLOADS = [
    (
        "Probe the column count",
        "zzz' UNION SELECT NULL, NULL --",
        "Two NULLs come back, so the search shows two columns. "
        "An attacker probes like this first: UNION only works when "
        "both sides return the same number of columns.",
    ),
    (
        "Steal the passwords",
        "zzz' UNION SELECT username, password FROM users --",
        "The search was only ever meant to show username and role. "
        "The password column rides out in the role column's place.",
    ),
    (
        "Reach another table",
        "zzz' UNION SELECT name, value FROM lab_secrets --",
        "Nothing stops the second SELECT at the users table. A "
        "table the page never touches leaks through the same hole.",
    ),
]

BANNER = """
=====================================
      SQL INJECTION LAB
=====================================
A local demo with four fake users. Try the payloads against the
vulnerable code, then against the fixed code — same input, very
different result.

LOCAL DEMO ONLY — never test injection against any real website,
app, or system you do not own or have explicit permission to test.
"""


def create_demo_db():
    """Build the fake database (in memory, gone when the program ends)."""
    conn = sqlite3.connect(":memory:")
    conn.execute(
        """CREATE TABLE users (
               id INTEGER PRIMARY KEY,
               username TEXT NOT NULL UNIQUE,
               password TEXT NOT NULL,
               role TEXT NOT NULL
           )"""
    )
    conn.executemany("INSERT INTO users VALUES (?, ?, ?, ?)", USERS)
    conn.execute(
        """CREATE TABLE lab_secrets (
               name TEXT NOT NULL,
               value TEXT NOT NULL
           )"""
    )
    conn.executemany("INSERT INTO lab_secrets VALUES (?, ?)", LAB_SECRETS)
    conn.commit()
    return conn


def vulnerable_login(conn, username, password):
    """The BAD way: user input glued straight into the SQL string.

    The database cannot tell where the developer's SQL ends and the
    attacker's input begins, so crafted input rewrites the query.
    This login exists on purpose, in this demo only, so the bypass
    can be seen and understood. Never write a login this way.
    """
    query = (
        "SELECT id, username, role FROM users "
        f"WHERE username = '{username}' AND password = '{password}'"
    )
    return conn.execute(query).fetchall()


def safe_login(conn, username, password):
    """The GOOD way: parameterized query — input is data, never code.

    The ? placeholders are filled in by the database driver, so even
    a payload full of quotes is treated as a plain (wrong) username.
    """
    return conn.execute(
        "SELECT id, username, role FROM users WHERE username = ? AND password = ?",
        (username, password),
    ).fetchall()


def vulnerable_search(conn, term):
    """The BAD way again: a directory search that glues input in.

    It only ever meant to show username and role. Because the term
    lands inside the SQL string, a UNION payload can bolt a second
    SELECT onto the query and read whatever it likes.
    """
    query = (
        "SELECT username, role FROM users "
        f"WHERE username LIKE '%{term}%'"
    )
    return conn.execute(query).fetchall()


def safe_search(conn, term):
    """The GOOD way: the term is bound as data, wildcards escaped.

    Binding alone stops the UNION — the whole payload is one plain
    search string. Escaping %, _ and the escape character itself
    also keeps a typed % from acting as a match-everything wildcard.
    """
    escaped = (
        term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    )
    return conn.execute(
        "SELECT username, role FROM users "
        "WHERE username LIKE ? ESCAPE '\\'",
        (f"%{escaped}%",),
    ).fetchall()


def try_login(login_fn, conn, username, password):
    """Run a login attempt; a broken query comes back as an error string."""
    try:
        return login_fn(conn, username, password)
    except sqlite3.Error as exc:
        return f"Database error: {exc}"


def try_search(search_fn, conn, term):
    """Run a search; a broken query comes back as an error string.

    The error matters: a wrong column count in a UNION probe raises
    one, and that error is exactly what an attacker learns from.
    """
    try:
        return search_fn(conn, term)
    except sqlite3.Error as exc:
        return f"Database error: {exc}"


def union_results(conn):
    """Run every UNION payload on both searches, as structured rows."""
    return [
        {
            "name": name,
            "term": term,
            "lesson": lesson,
            "vulnerable": try_search(vulnerable_search, conn, term),
            "safe": try_search(safe_search, conn, term),
        }
        for name, term, lesson in UNION_PAYLOADS
    ]


def spot_and_fix_text():
    """How to spot injection in code, and how to fix it."""
    return """
HOW TO SPOT IT
  * The code builds SQL by gluing user input into the query string —
    f-strings, + concatenation, or % formatting with user input.
  * Typing a single quote (') into a login or search box changes the
    page or triggers a database error.
  * Database error messages leak onto the page.
  * A login succeeds with a strange username such as ' OR '1'='1.
  * Search results show data the page never meant to display —
    that is a UNION payload reading extra columns or other tables.

HOW TO FIX IT
  * Use parameterized queries (placeholders like ?) — the database
    treats input as data, never as code. This is the fix; the rest
    is a bonus. It stops the login bypass and the UNION leak alike,
    because the payload never becomes SQL at all.
  * Validate input with allow-lists and length limits, but never rely
    on blocking "bad words" — attackers always find another spelling.
  * Give the database account the fewest permissions it needs
    (read-only where possible), so even a successful injection
    reaches as little as possible.
  * Log failed logins and strange input; alert on repeated attempts.
  * Never store passwords in plain text — hash them. This demo stores
    plain-text passwords only because it is a tiny local demo; real
    apps must not.
"""


def run_payloads(conn):
    """Run every login payload against both logins and print the results."""
    for name, username, password in PAYLOADS:
        print(f"\nPayload: {name}  (username={username!r})")
        print(f"  Vulnerable login: {try_login(vulnerable_login, conn, username, password)}")
        print(f"  Safe login:       {try_login(safe_login, conn, username, password)}")


def run_union_payloads(conn):
    """Run every UNION payload against both searches and print the leak."""
    for result in union_results(conn):
        print(f"\nUNION payload: {result['name']}  (search={result['term']!r})")
        print(f"  Vulnerable search: {result['vulnerable']}")
        print(f"  Safe search:       {result['safe']}")
        print(f"  {result['lesson']}")


def run_demo():
    """The full walkthrough: login bypass, then the UNION leak, then the guide."""
    conn = create_demo_db()
    print(BANNER)
    print("First, a normal login — molly / sunshine7:")
    print(f"  Vulnerable login: {try_login(vulnerable_login, conn, 'molly', 'sunshine7')}")
    print(f"  Safe login:       {try_login(safe_login, conn, 'molly', 'sunshine7')}")
    print("\nNow the login payloads. Watch what each login returns:")
    run_payloads(conn)
    print("\nNext, the directory search. A normal search for 'mo':")
    print(f"  Vulnerable search: {try_search(vulnerable_search, conn, 'mo')}")
    print(f"  Safe search:       {try_search(safe_search, conn, 'mo')}")
    print("\nNow the UNION payloads. The search only meant to show")
    print("username and role — watch what else comes back:")
    run_union_payloads(conn)
    print(spot_and_fix_text())
    print("Remember: local demo only. Never test injection against a")
    print("real website, app, or system you do not own or have")
    print("explicit permission to test.")


def play():
    """Interactive menu — try the logins and searches yourself."""
    conn = create_demo_db()
    print(BANNER)
    while True:
        print("\n1. Try the VULNERABLE login yourself")
        print("2. Try the SAFE login yourself")
        print("3. Run all login payloads side by side")
        print("4. Try the VULNERABLE directory search yourself")
        print("5. Try the SAFE directory search yourself")
        print("6. Run all UNION payloads side by side")
        print("7. How to spot it / how to fix it")
        print("8. Quit")
        choice = input("Choose 1-8: ").strip()
        if choice == "1":
            username = input("Username: ")
            password = input("Password: ")
            result = try_login(vulnerable_login, conn, username, password)
            print(f"Vulnerable login returned: {result}")
            if isinstance(result, list) and result:
                print("Logged in! Now try the same input on the safe login (option 2).")
        elif choice == "2":
            username = input("Username: ")
            password = input("Password: ")
            result = try_login(safe_login, conn, username, password)
            print(f"Safe login returned: {result}")
            if result == []:
                print("No match — the input was treated as a plain username, not code.")
        elif choice == "3":
            run_payloads(conn)
        elif choice == "4":
            term = input("Search usernames for: ")
            result = try_search(vulnerable_search, conn, term)
            print(f"Vulnerable search returned: {result}")
            print("Try a UNION payload from option 6 in here.")
        elif choice == "5":
            term = input("Search usernames for: ")
            result = try_search(safe_search, conn, term)
            print(f"Safe search returned: {result}")
            if result == []:
                print("No match — the input was treated as plain text, not code.")
        elif choice == "6":
            run_union_payloads(conn)
        elif choice == "7":
            print(spot_and_fix_text())
        elif choice == "8":
            print("Lab closed. Remember: local demo only.")
            return
        else:
            print("Please choose 1-8.")


def main(argv=None):
    if argv is None:
        argv = sys.argv[1:]
    if "--demo" in argv:
        run_demo()
    else:
        try:
            play()
        except (EOFError, KeyboardInterrupt):
            print("\nLab closed. Remember: local demo only.")


if __name__ == "__main__":
    main()
