# SQL Injection Lab

**How to run it:** [jump to the steps](#how-to-run-it)

I built this educational demo of SQL injection, and the fix, on a local
database with four fake users. Try classic payloads against a
deliberately vulnerable login, watch the bypass happen, then run
the same payloads against the parameterized version and watch them
fail. Version 2 adds the worse half of injection: a UNION demo where
a directory search that only meant to show username and role leaks
every password, then a whole other table. A "how to spot it / how
to fix it" guide is built in.

> **LOCAL DEMO ONLY — never test injection against any real
> website, app, or system you do not own or have explicit
> permission to test.** This is defensive education, not an attack
> tool: no network calls, no real targets, no credential stuffing,
> no brute force.

## How it works

The vulnerable login builds its query by gluing user input into
the SQL string:

```python
query = f"SELECT ... WHERE username = '{username}' AND password = '{password}'"
```

The database cannot tell where the developer's SQL ends and the
input begins, so a crafted username rewrites the query. The fixed
login uses placeholders instead:

```python
conn.execute("... WHERE username = ? AND password = ?", (username, password))
```

The placeholders are filled in by the database driver, so input is
always treated as data — never as code.

### The UNION leak (v2)

The directory search has the same flaw in a different shape. It only
ever meant to show two columns:

```python
query = f"SELECT username, role FROM users WHERE username LIKE '%{term}%'"
```

A UNION payload bolts a second SELECT onto that query. Each demo
payload starts with a term that matches nobody, so every row on
screen came from the UNION half:

| Search term | What leaks |
|---|---|
| `zzz' UNION SELECT NULL, NULL --` | Two NULLs — the search shows two columns. This is the probe an attacker runs first, because UNION needs the same column count on both sides. |
| `zzz' UNION SELECT username, password FROM users --` | Every password, riding out in the role column's place. |
| `zzz' UNION SELECT name, value FROM lab_secrets --` | A table the page never touches — a fake flag and a fake backup code. |

The safe search binds the term as a parameter and escapes LIKE
wildcards, so the whole payload is one plain search string that
matches nobody, and a typed `%` stays a literal percent sign
instead of matching every user.

## How to run it

```bash
# Run every payload against both versions, side by side
python sql_injection_lab.py --demo

# Interactive menu — try your own logins and searches
python sql_injection_lab.py
```

Try these payloads as the username (the demo walks you through them):

| Payload | What it does |
|---|---|
| `' OR '1'='1` | Always-true condition — logs in as every user at once |
| `admin' --` | Comments out the password check — logs in as admin |
| `' OR 1=1 --` | Always-true, with the rest of the query commented out |

Then try the UNION payloads from the table above in the vulnerable
directory search (menu option 4), and the same terms in the safe
search (option 5).

## How to spot it / how to fix it

- **Spot it:** code that builds SQL with f-strings, `+`, or `%`
  formatting around user input; a single quote (`'`) typed into a
  login or search box changing the page or causing a database
  error; database errors leaking onto the page; search results
  showing data the page never meant to display.
- **Fix it:** parameterized queries (placeholders). That is the
  fix, and it stops the login bypass and the UNION leak alike.
  Validate input and limit database permissions as well, but
  never rely on blocking "bad words" — attackers always find
  another spelling.
- **Passwords:** never store them in plain text — hash them. This
  demo stores plain-text passwords only because it is a tiny local
  demo; real apps must not.

## Tests

```bash
python -m unittest discover -s tests -v
```

24 tests: the demo data loads (four fake users, admin included);
the vulnerable login works for real credentials, fails for wrong
ones, and is bypassed by every payload; the parameterized login
still works for real credentials and blocks every payload; the
directory search behaves the same on both versions for normal
terms; every UNION payload leaks from the vulnerable search and
returns nothing from the safe one; a wrong column count errors;
LIKE wildcards are literal in the safe search; and the guide
names the fix.

## Notes

- Python 3.10+, standard library only (`sqlite3`). No network.
- All users, passwords, and secrets are fictional demo data.
- The vulnerable login and search exist on purpose, in this demo
  only, so the bypass and the leak can be seen and understood.
  Never write code this way in real apps.

## Version history

- v2.0.0 — UNION based injection demo: vulnerable vs safe directory
  search, column count probe, password leak, cross table leak,
  LIKE wildcard escaping, 24 tests.
- v1.0.0 — login bypass vs parameterized fix, spot it / fix it
  guide, 13 tests.
