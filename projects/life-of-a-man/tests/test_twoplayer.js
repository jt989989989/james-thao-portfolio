// Life of a Man v4 — tests for 2-player pass-and-play.
// Loads the game's inline script in a vm with a stub DOM + stub localStorage,
// then drives startTwo(), passTurn(), continueBtn(), death(), and the verdict.
// Run: node --test tests/test_twoplayer.js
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

test("startTwo creates two independent lives and sanitizes names", () => {
  const { ctx } = loadGame();
  ctx.startTwo(["  Duke  ", '<script>"x"</script>']);
  assert.equal(ctx.PLAYERS.length, 2);
  assert.equal(ctx.PLAYERS[0].pname, "Duke");
  assert.ok(!/[<>"]/.test(ctx.PLAYERS[1].pname), "name must be sanitized");
  assert.equal(ctx.CUR, 0);
  assert.equal(ctx.S, ctx.PLAYERS[0]);
  assert.equal(ctx.S.started, true, "player 1 picks a class first");
  assert.equal(ctx.PLAYERS[1].started, false, "player 2 waits for his turn");

  // Mutating one life never touches the other.
  ctx.PLAYERS[0].money = 99999;
  ctx.PLAYERS[0].age = 44;
  ctx.PLAYERS[0].log.push({ age: "AGE 44", title: "x", why: "y" });
  assert.equal(ctx.PLAYERS[1].money, 1200);
  assert.equal(ctx.PLAYERS[1].age, 18);
  assert.equal(ctx.PLAYERS[1].log.length, 0);
});

test("blank and duplicate names get safe defaults", () => {
  const { ctx } = loadGame();
  ctx.startTwo(["", ""]);
  assert.equal(ctx.PLAYERS[0].pname, "Player 1");
  assert.equal(ctx.PLAYERS[1].pname, "Player 2");
  ctx.startTwo(["Sam", "Sam"]);
  assert.equal(ctx.PLAYERS[0].pname, "Sam");
  assert.equal(ctx.PLAYERS[1].pname, "Sam (2)");
});

test("continue button passes the device and the handoff starts player 2", () => {
  const { ctx, elements } = loadGame();
  ctx.startTwo(["Duke", "Rex"]);
  ctx.continueBtn();
  assert.match(elements.get("actionArea").innerHTML, /Pass to Rex/);
  elements.get("contBtn").onclick();
  assert.equal(ctx.CUR, 1);
  assert.equal(ctx.S, ctx.PLAYERS[1]);
  assert.match(elements.get("stage").innerHTML, /Rex, you are up/);
  assert.match(elements.get("stage").innerHTML, /THE DUEL/);
  elements.get("readyBtn").onclick();
  assert.equal(ctx.PLAYERS[1].started, true, "player 2 picks his own class");
  assert.match(elements.get("actionArea").innerHTML, /class="choices"/);
  // And back again: player 1 resumes his own life, not player 2's.
  ctx.PLAYERS[1].money = 555;
  ctx.continueBtn();
  elements.get("contBtn").onclick();
  assert.equal(ctx.CUR, 0);
  assert.equal(ctx.S.money, 1200);
});

test("winner is happier man, then net worth, then age, then draw", () => {
  const { ctx } = loadGame();
  ctx.startTwo(["Duke", "Rex"]);
  const [a, b] = ctx.PLAYERS;
  a.hap = 70; b.hap = 60;
  assert.equal(ctx.winnerIndex(), 0);
  a.hap = 60; b.money = 50000;
  assert.equal(ctx.winnerIndex(), 1, "net worth breaks a happiness tie");
  b.money = 1200; b.dCredit = 5000;
  assert.equal(ctx.winnerIndex(), 0, "debt counts against net worth");
  b.dCredit = 0; a.age = 71; b.age = 82;
  assert.equal(ctx.winnerIndex(), 1, "age breaks a net-worth tie");
  a.age = 82;
  assert.equal(ctx.winnerIndex(), -1, "exact tie is a draw");
});

test("first death passes to the survivor, second death gives a verdict", () => {
  const { ctx, elements } = loadGame();
  ctx.startTwo(["Duke", "Rex"]);
  ctx.PLAYERS[0].hap = 80; ctx.PLAYERS[0].age = 75; ctx.PLAYERS[0].q = 4;
  ctx.PLAYERS[1].hap = 40;
  ctx.death();
  assert.equal(ctx.PLAYERS[0].over, true);
  assert.equal(ctx.PLAYERS[0].finalEnding, "A Life Well Lived");
  assert.match(elements.get("stage").innerHTML, /Duke/);
  assert.match(elements.get("actionArea").innerHTML, /Pass to Rex/);
  elements.get("passBtn").onclick();
  assert.equal(ctx.CUR, 1);
  elements.get("readyBtn").onclick();
  assert.equal(ctx.PLAYERS[1].started, true);
  // Survivor plays solo turns: continue goes back to the board, no passing.
  ctx.continueBtn();
  assert.match(elements.get("actionArea").innerHTML, /Back to the Board/);
  ctx.PLAYERS[1].age = 70; ctx.PLAYERS[1].q = 4;
  ctx.death();
  assert.match(elements.get("actionArea").innerHTML, /Final Verdict/);
  elements.get("verdictBtn").onclick();
  assert.match(elements.get("stage").innerHTML, /Duke wins the duel/);
  assert.match(elements.get("stage").innerHTML, /THE DUEL/);
  assert.equal(ctx.loadEndings().length, 2, "both endings collected");
  // Rematch keeps the names, resets the lives.
  elements.get("rematchBtn").onclick();
  assert.equal(ctx.PLAYERS[0].pname, "Duke");
  assert.equal(ctx.PLAYERS[0].over, false);
  assert.equal(ctx.PLAYERS[0].age, 18);
});

test("both tokens show on the board and the banner names the turn", () => {
  const { ctx, elements } = loadGame();
  ctx.startTwo(["Duke", "Rex"]);
  ctx.PLAYERS[1].started = true;
  ctx.PLAYERS[0].boardPos = 3;
  ctx.PLAYERS[1].boardPos = 17;
  ctx.render();
  const board = elements.get("boardGrid").innerHTML;
  assert.match(board, /🧍/);
  assert.match(board, /👤/);
  assert.match(elements.get("turnBanner").textContent, /Duke's turn/);
  assert.match(elements.get("turnBanner").textContent, /Rex/);
});

test("solo mode is unchanged: no players, class card, board continue", () => {
  const { ctx, elements } = loadGame();
  ctx.startSolo();
  assert.equal(ctx.PLAYERS, null);
  assert.equal(ctx.S.started, true);
  assert.match(elements.get("actionArea").innerHTML, /class="choices"/);
  ctx.continueBtn();
  assert.match(elements.get("actionArea").innerHTML, /Back to the Board/);
  assert.equal(ctx.scoreboardHtml(), "");
  ctx.S.age = 72; ctx.S.q = 4; ctx.S.hap = 65;
  ctx.death();
  assert.match(elements.get("actionArea").innerHTML, /Live Again/);
});
