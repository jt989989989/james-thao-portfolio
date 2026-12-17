// Life of a Man v5.1 — autosave tests.
// The life in progress survives a refresh. New game wipes the save.
// Run: node --test tests/test_save.js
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

function loadGame(store) {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const start = html.indexOf("<script>") + "<script>".length;
  const end = html.lastIndexOf("</script>");
  const code = html.slice(start, end);
  const elements = new Map();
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
  new vm.Script(code, { filename: "life-of-a-man.js" }).runInContext(sandbox);
  return { ctx: sandbox, elements };
}

function livedLife(ctx, age) {
  ctx.S = ctx.fresh();
  ctx.S.started = true;
  ctx.S.age = age;
  ctx.S.money = 42000;
  ctx.S.hap = 71;
  ctx.S.boardPos = 13;
  ctx.S.laps = age - 18;
  ctx.S.log.push({ age: "AGE " + age, title: "Test chapter", why: "because" });
  ctx.PLAYERS = null;
  ctx.CUR = 0;
  ctx.PHASE = "board";
}

test("render autosaves the life in progress", () => {
  const store = {};
  const { ctx } = loadGame(store);
  livedLife(ctx, 34);
  ctx.render();
  const saved = ctx.loadSave();
  assert.ok(saved, "save exists");
  assert.equal(saved.solo.age, 34);
  assert.equal(saved.solo.money, 42000);
  assert.equal(saved.solo.boardPos, 13);
});

test("a fresh page load offers continue and restores the life", () => {
  const store = {};
  const first = loadGame(store);
  livedLife(first.ctx, 41);
  first.ctx.render();

  const second = loadGame(store); // simulates refresh
  const act = second.elements.get("actionArea");
  assert.match(act.innerHTML, /Continue Your Saved Life/);
  assert.match(act.innerHTML, /Age 41/);
  assert.equal(second.ctx.continueSave(), true);
  assert.equal(second.ctx.S.age, 41);
  assert.equal(second.ctx.S.money, 42000);
  assert.equal(second.ctx.S.hap, 71);
  assert.equal(second.ctx.S.boardPos, 13);
});

test("starting a new life wipes the old save", () => {
  const store = {};
  const { ctx } = loadGame(store);
  livedLife(ctx, 50);
  ctx.render();
  assert.ok(ctx.loadSave());
  ctx.startSolo();
  assert.equal(ctx.loadSave(), null);
  assert.equal(ctx.S.age, 18);
});

test("death clears the solo save", () => {
  const store = {};
  const { ctx } = loadGame(store);
  livedLife(ctx, 80);
  ctx.render();
  assert.ok(ctx.loadSave());
  ctx.death();
  assert.equal(ctx.loadSave(), null);
});

test("two player save keeps both lives and whose turn it is", () => {
  const store = {};
  const { ctx } = loadGame(store);
  ctx.PLAYERS = [ctx.fresh(), ctx.fresh()];
  ctx.PLAYERS[0].pname = "Alpha";
  ctx.PLAYERS[1].pname = "Beta";
  for (const p of ctx.PLAYERS) {
    p.started = true;
    p.log.push({ age: "AGE 18", title: "Started", why: "born" });
  }
  ctx.PLAYERS[0].age = 30;
  ctx.PLAYERS[1].age = 27;
  ctx.CUR = 1;
  ctx.S = ctx.PLAYERS[1];
  ctx.PHASE = "pass";
  ctx.render();

  const second = loadGame(store);
  assert.equal(second.ctx.continueSave(), true);
  assert.equal(second.ctx.PLAYERS[0].age, 30);
  assert.equal(second.ctx.PLAYERS[1].age, 27);
  assert.equal(second.ctx.CUR, 1);
  assert.equal(second.ctx.S.pname, "Beta");
});
