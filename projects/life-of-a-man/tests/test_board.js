// Life of a Man v5 — tests for the Monopoly style board.
// One lap back to Start equals one year. One die. Yearly money settlement.
// Run: node --test tests/test_board.js
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const test = require("node:test");
const assert = require("node:assert/strict");

function makeEl() {
  return {
    textContent: "", innerHTML: "", disabled: false, onclick: null,
    value: "", scrollTop: 0, style: {},
    querySelectorAll: () => [],
    getAttribute: () => "0",
    classList: { add: () => {}, remove: () => {} },
  };
}

function loadGame() {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const start = html.indexOf("<script>") + "<script>".length;
  const end = html.lastIndexOf("</script>");
  const code = html.slice(start, end);
  const script = new vm.Script(code, { filename: "life-of-a-man.js" });

  const elements = new Map();
  const store = {};
  const sandbox = {
    console,
    setTimeout: (fn) => { fn(); return 0; },
    setInterval: (fn) => { for (let i = 0; i < 7; i++) fn(); return 1; },
    clearInterval: () => {},
    document: {
      getElementById: (id) => {
        if (!elements.has(id)) elements.set(id, makeEl());
        return elements.get(id);
      },
      querySelectorAll: () => [],
    },
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  script.runInContext(sandbox);
  return { ctx: sandbox, elements, store };
}

function readyLife(ctx, age) {
  ctx.S = ctx.fresh();
  ctx.S.started = true;
  ctx.S.age = age;
  ctx.S.milestonesDone = { 18: true, 25: true, 30: true, 35: true, 40: true, 45: true, 50: true, 55: true, 60: true };
  ctx.PLAYERS = null;
  ctx.CUR = 0;
  return ctx.S;
}

test("board is a 20 square perimeter with Start at the bottom right corner", () => {
  const { ctx } = loadGame();
  assert.equal(ctx.BOARD.length, 20);
  assert.equal(ctx.BOARD[0].n, "START");
  assert.equal(ctx.BOARD_POS.length, 20);
  assert.deepEqual([...ctx.BOARD_POS[0]], [6, 6], "Start sits bottom right, Monopoly style");
  const cells = new Set(ctx.BOARD_POS.map((p) => p[0] + "," + p[1]));
  assert.equal(cells.size, 20, "every square has its own cell");
  for (const [r, c] of ctx.BOARD_POS) {
    assert.ok(r === 1 || r === 6 || c === 1 || c === 6, "squares stay on the perimeter");
  }
});

test("getting back to Start ages him exactly one year", () => {
  const { ctx } = loadGame();
  const S = readyLife(ctx, 30);
  S.boardPos = 18;
  ctx.LAST_ROLL = 4;
  ctx.stepToken(4); // 19, START, 1, 2
  assert.equal(S.boardPos, 2);
  assert.equal(S.age, 31, "one lap past Start is one year");
  assert.equal(S.laps, 1);
});

test("landing exactly on Start also counts as the year", () => {
  const { ctx } = loadGame();
  const S = readyLife(ctx, 30);
  S.boardPos = 18;
  ctx.LAST_ROLL = 2;
  ctx.stepToken(2); // 19, START
  assert.equal(S.boardPos, 0);
  assert.equal(S.age, 31);
  assert.equal(S.laps, 1);
});

test("a roll that does not reach Start does not age him", () => {
  const { ctx } = loadGame();
  const S = readyLife(ctx, 30);
  S.boardPos = 2;
  ctx.LAST_ROLL = 3;
  ctx.stepToken(3);
  assert.equal(S.boardPos, 5);
  assert.equal(S.age, 30, "no lap, no birthday");
  assert.equal(S.laps, 0);
});

test("the year settles a full year of pay and living costs", () => {
  const { ctx } = loadGame();
  const S = readyLife(ctx, 40);
  S.salary = 50000;
  S.money = 0;
  const notes = ctx.yearTick();
  assert.match(notes, /Paycheck for the year/);
  assert.match(notes, /Rent or mortgage, bills, food and gas/);
  assert.ok(S.money > 0, "a working year ends ahead, got " + S.money);
});

test("one die moves him 1 to 6 squares", () => {
  const { ctx } = loadGame();
  const S = readyLife(ctx, 30);
  for (let i = 0; i < 40; i++) {
    S.boardPos = 0; S.age = 30; S.laps = 0; S.over = false;
    ctx.rollDice();
    assert.ok(ctx.LAST_ROLL >= 1 && ctx.LAST_ROLL <= 6, "one die in range, got " + ctx.LAST_ROLL);
    assert.equal(S.boardPos, ctx.LAST_ROLL % 20);
    assert.equal(S.age, 30, "first roll from Start cannot complete a lap");
  }
});

test("the page has one die and one popup card over a full screen board", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.equal((html.match(/class="die"/g) || []).length, 1, "exactly one die element");
  assert.ok(!html.includes('id="die2"'), "no second die");
  assert.ok(!/two dice/i.test(html), "no two dice copy");
  assert.match(html, /id="gamePopup"/, "single message popup exists");
  assert.match(html, /v6\.1/, "version bumped");
});

test("death by age lands the birthday after his death age", () => {
  const { ctx } = loadGame();
  const S = readyLife(ctx, 80);
  S.deathAge = 80;
  S.health = 90;
  assert.equal(ctx.isDead(), false, "alive through his death age year");
  S.age = 81;
  assert.equal(ctx.isDead(), true);
  assert.ok(S.cause.length > 0, "cause of death is written");
});

test("rendered board shows color bands and places Start in its corner", () => {
  const { ctx, elements } = loadGame();
  readyLife(ctx, 30);
  ctx.renderBoard();
  const html = elements.get("boardGrid").innerHTML;
  assert.match(html, /class="band"/);
  assert.match(html, /grid-row:6;grid-column:6/);
  assert.match(html, /START/);
});
