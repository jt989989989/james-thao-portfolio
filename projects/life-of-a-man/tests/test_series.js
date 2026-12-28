// Life of a Man v6 tests: best of three duel series + narrator roasts.
// Run: node --test tests/test_series.js
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const test = require("node:test");
const assert = require("node:assert/strict");

function makeEl() {
  return { textContent: "", innerHTML: "", disabled: false, onclick: null,
    value: "", scrollTop: 0, style: {}, querySelectorAll: () => [],
    getAttribute: () => "0", classList: { add: () => {}, remove: () => {} } };
}
function loadGame() {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const code = html.slice(html.indexOf("<script>") + 8, html.lastIndexOf("</script>"));
  const elements = new Map(); const store = {};
  const sandbox = { console,
    document: { getElementById: (id) => { if (!elements.has(id)) elements.set(id, makeEl()); return elements.get(id); },
      querySelectorAll: () => [] },
    localStorage: { getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } } };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  new vm.Script(code, { filename: "life-of-a-man.js" }).runInContext(sandbox);
  return { ctx: sandbox, elements, store };
}
function killBoth(ctx, hapA, hapB) {
  ctx.PLAYERS[0].hap = hapA; ctx.PLAYERS[1].hap = hapB;
  ctx.PLAYERS[0].over = true; ctx.PLAYERS[1].over = true;
  ctx.finalVerdict();
}

test("new duel starts a fresh series at game 1", () => {
  const { ctx } = loadGame();
  ctx.startTwo(["Duke", "Rex"]);
  assert.deepEqual([...ctx.SERIES.wins], [0, 0]);
  assert.equal(ctx.SERIES.game, 1);
  assert.match(ctx.scoreboardHtml(), /BEST OF THREE/);
  assert.match(ctx.scoreboardHtml(), /Duke 0 — 0 Rex/);
});

test("verdict scores the life once, even if called twice", () => {
  const { ctx, elements } = loadGame();
  ctx.startTwo(["Duke", "Rex"]);
  killBoth(ctx, 80, 40);
  ctx.finalVerdict();
  assert.deepEqual([...ctx.SERIES.wins], [1, 0]);
  assert.match(elements.get("stage").innerHTML, /Duke 1 — 0 Rex/);
  assert.match(elements.get("actionArea").innerHTML, /Game 2 of the Series/);
});

test("rematch keeps the series, second win crowns a champion, next rematch wipes it", () => {
  const { ctx, elements } = loadGame();
  ctx.startTwo(["Duke", "Rex"]);
  killBoth(ctx, 80, 40);
  elements.get("rematchBtn").onclick();
  assert.equal(ctx.SERIES.game, 2);
  assert.deepEqual([...ctx.SERIES.wins], [1, 0]);
  assert.equal(ctx.PLAYERS[0].age, 18);
  killBoth(ctx, 75, 30);
  assert.equal(ctx.seriesChampion(), 0);
  assert.match(elements.get("stage").innerHTML, /SERIES CHAMPION: Duke/);
  assert.match(elements.get("actionArea").innerHTML, /New Series/);
  elements.get("rematchBtn").onclick();
  assert.deepEqual([...ctx.SERIES.wins], [0, 0]);
  assert.equal(ctx.SERIES.game, 1);
});

test("a draw scores for nobody and the series rolls on", () => {
  const { ctx } = loadGame();
  ctx.startTwo(["Duke", "Rex"]);
  ctx.PLAYERS[0].age = ctx.PLAYERS[1].age = 80;
  killBoth(ctx, 50, 50);
  assert.deepEqual([...ctx.SERIES.wins], [0, 0]);
  assert.equal(ctx.SERIES.draws, 1);
  assert.equal(ctx.seriesChampion(), -1);
});

test("series survives the autosave and a refresh", () => {
  const { ctx } = loadGame();
  ctx.startTwo(["Duke", "Rex"]);
  ctx.SERIES.wins = [1, 0]; ctx.SERIES.game = 2;
  ctx.PLAYERS[0].log.push({ age: "AGE 18", title: "x", why: "y" });
  ctx.saveGame();
  const saved = ctx.loadSave();
  assert.deepEqual([...saved.series.wins], [1, 0]);
  ctx.SERIES = null;
  assert.equal(ctx.continueSave(), true);
  assert.deepEqual([...ctx.SERIES.wins], [1, 0]);
  assert.equal(ctx.SERIES.game, 2);
});

test("roast names the leader and the loser, solo clears the series", () => {
  const { ctx } = loadGame();
  ctx.startTwo(["Duke", "Rex"]);
  ctx.PLAYERS[1].started = true;
  ctx.PLAYERS[0].hap = 90; ctx.PLAYERS[1].hap = 40; ctx.PLAYERS[1].dCredit = 30000;
  const roast = ctx.duelRoast();
  assert.match(roast, /Duke is up 50 happiness/);
  assert.match(roast, /Rex/);
  ctx.PLAYERS[0].hap = 52; ctx.PLAYERS[1].hap = 50;
  assert.match(ctx.duelRoast(), /ahead by only 2 happiness/);
  ctx.startSolo();
  assert.equal(ctx.SERIES, null);
  assert.equal(ctx.duelRoast(), "");
});
