# Scientific Calculator

**Use it live:** https://jt989989989.github.io/james-thao-portfolio/projects/scientific-calculator/

I built this scientific calculator to run in the browser. Open `index.html`, no build step or server needed.

I built it as a portfolio project. The interesting part is not the buttons, it is the expression parser in `calculator.js`: a recursive-descent parser that evaluates typed expressions without ever using `eval()`.

## What it does

- Full expressions with precedence: `2+3*4`, `(2+3)*4`, `2^3^2` (right-associative, so 512)
- Operators: `+ - * / % ^`, unary minus, parentheses, implicit multiplication (`2(3+4)`, `2pi`), factorial (`5!`)
- Functions: `sin cos tan asin acos atan sinh cosh tanh log ln sqrt cbrt abs exp floor ceil round`
- Permutations and combinations: `perm(n, k)` / `npr(n, k)` and `comb(n, k)` / `ncr(n, k)` — whole numbers with 0 &le; k &le; n (e.g. `perm(5, 2)` = 20, `comb(10, 3)` = 120)
- Constants: `pi`, `e`, and `Ans` (the last answer)
- DEG / RAD toggle for trig, memory keys (M+, M-, MR, MC), a history list you can click to reuse, and keyboard support (type an expression, Enter to calculate)
- A keyboard-shortcut help line under the display (Enter to calculate, Esc to clear, Backspace to delete a character, `?` to show or hide the help) — and `perm(`, `comb(`, `ceil(`, `round(`, `sinh(` keys on the pad
- Clear errors instead of crashing: divide by zero, `sqrt` of a negative, `log(0)`, mismatched parentheses, unknown names

## Run it

Open `index.html` in a browser, or try the parser from the command line:

```bash
node -e "const {calculate} = require('./calculator.js'); console.log(calculate('sin(30)', {angleMode:'deg'}))"
# 0.5
```

## Tests

```bash
node --test tests/calculator.test.js
```

7 test groups, all passing — arithmetic and precedence, implicit multiplication, trig in degrees and radians, Ans reuse, permutations and combinations, and clear errors.

## What's new — Dec 4, 2026 (v2)

I added permutations and combinations to the parser (`perm(n, k)`, `npr(n, k)`, `comb(n, k)`, `ncr(n, k)`), with clear errors when k is bigger than n or either value is not a whole number. The pad gained `perm(`, `comb(`, `ceil(`, `round(` and `sinh(` keys, and a keyboard-shortcut help line sits under the display so the shortcuts (Enter, Esc, Backspace, `?`) are visible without guessing.

## Skills shown

JavaScript, recursive-descent parsing / tokenizing, operator precedence and associativity, error handling, DOM UI with keyboard support, unit tests with Node's built-in test runner. No dependencies, no `eval()`.
