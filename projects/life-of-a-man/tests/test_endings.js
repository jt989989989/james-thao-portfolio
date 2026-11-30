// Life of a Man v3 — tests for the endings table, branching paths, and gallery.
// Loads the game's inline script in a vm with a stub DOM + stub localStorage,
// then drives endingFor(), the path-lock choices, breakUp(), and death().
// Run: node --test tests/test_endings.js
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const test = require("node:test");
const assert = require("node:assert/strict");

function makeEl() {
  return {
    textContent: "", innerHTML: "", disabled: false, onclick: null,
    scrollTop: 0, style: {},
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
  // Syntax check happens here too: a bad script throws on compile.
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

function freshState(ctx, mutate) {
  ctx.S = ctx.fresh();
  if (mutate) mutate(ctx.S);
  return ctx.S;
}

test("script loads and exposes the v3 endings table", () => {
  const { ctx } = loadGame();
  assert.equal(ctx.ENDINGS.length, 14);
  const ids = ctx.ENDINGS.map((e) => e.id);
  assert.equal(new Set(ids).size, 14, "ending ids must be unique");
  assert.equal(ids[ids.length - 1], "cautionary");
  assert.equal(ctx.endingFor().id, "survived", "fresh state (hap 55) survives most of it");
  freshState(ctx, (s) => { s.hap = 20; });
  assert.equal(ctx.endingFor().id, "cautionary", "a broke-spirited nobody is the cautionary tale");
});

test("endingFor picks the sugar daddy ending first", () => {
  const { ctx } = loadGame();
  freshState(ctx, (s) => { s.sugar = true; s.divorces = 3; s.hap = 90; });
  assert.equal(ctx.endingFor().id, "sugar");
});

test("endingFor picks marriage speedrunner over divorced-and-broke", () => {
  const { ctx } = loadGame();
  freshState(ctx, (s) => { s.divorces = 3; s.money = -500; s.hap = 20; });
  assert.equal(ctx.endingFor().id, "speedrunner");
});

test("endingFor picks divorced-and-broke only when single and broke", () => {
  const { ctx } = loadGame();
  freshState(ctx, (s) => { s.divorces = 1; s.money = -500; s.hap = 30; });
  assert.equal(ctx.endingFor().id, "divorced-broke");
  // Same divorce, but rich and happy: not the broke ending.
  freshState(ctx, (s) => { s.divorces = 1; s.money = 50000; s.hap = 85; });
  assert.equal(ctx.endingFor().id, "well-lived");
  // Same divorce, comfortable and middling: survives, not broke.
  freshState(ctx, (s) => { s.divorces = 1; s.money = 20000; s.hap = 50; });
  assert.equal(ctx.endingFor().id, "survived");
});

test("endingFor picks the eternal bachelor only when never married", () => {
  const { ctx } = loadGame();
  freshState(ctx, (s) => { s.pathKey = "bachelor"; s.hap = 70; });
  assert.equal(ctx.endingFor().id, "bachelor");
  // A bachelor who later married is not the eternal bachelor.
  freshState(ctx, (s) => { s.pathKey = "bachelor"; s.married = true; s.marriages = 1; s.kids = 2; s.hap = 70; });
  assert.equal(ctx.endingFor().id, "family");
});

test("endingFor picks the family king for a married dad", () => {
  const { ctx } = loadGame();
  freshState(ctx, (s) => { s.married = true; s.kids = 2; s.hap = 70; });
  assert.equal(ctx.endingFor().id, "family");
  // Family path lock without the marriage does not count.
  freshState(ctx, (s) => { s.pathKey = "family"; s.married = false; s.hap = 70; });
  assert.equal(ctx.endingFor().id, "content");
});

test("endingFor picks veteran, stepdad, dog, and expat endings", () => {
  const { ctx } = loadGame();
  freshState(ctx, (s) => { s.military = true; s.hap = 60; });
  assert.equal(ctx.endingFor().id, "veteran");
  freshState(ctx, (s) => { s.stepdad = true; s.hap = 60; });
  assert.equal(ctx.endingFor().id, "stepdad");
  freshState(ctx, (s) => { s.flags.dog = true; s.hap = 55; });
  assert.equal(ctx.endingFor().id, "dog");
  freshState(ctx, (s) => { s.pathKey = "expat"; s.hap = 70; });
  assert.equal(ctx.endingFor().id, "expat");
});

test("endingFor happiness tiers and the broke fallback", () => {
  const { ctx } = loadGame();
  freshState(ctx, (s) => { s.hap = 85; });
  assert.equal(ctx.endingFor().id, "well-lived");
  freshState(ctx, (s) => { s.hap = 65; });
  assert.equal(ctx.endingFor().id, "content");
  freshState(ctx, (s) => { s.hap = 45; });
  assert.equal(ctx.endingFor().id, "survived");
  freshState(ctx, (s) => { s.hap = 20; s.money = -100; });
  assert.equal(ctx.endingFor().id, "broke");
  freshState(ctx, (s) => { s.hap = 20; s.money = 5000; });
  assert.equal(ctx.endingFor().id, "cautionary");
});

test("age-35 family choice locks the family path", () => {
  const { ctx } = loadGame();
  freshState(ctx, (s) => { s.gf = 1; s.partner = "Girlfriend"; s.kids = 1; });
  const choice = ctx.MILESTONES[35].choices[4];
  assert.match(choice.text, /family/i);
  choice.setup();
  assert.equal(ctx.S.pathKey, "family");
  assert.equal(ctx.S.path, "Family Man");
  assert.equal(ctx.S.kids, 2);
});

test("age-40 double-down locks the family path when married with kids", () => {
  const { ctx } = loadGame();
  freshState(ctx, (s) => { s.married = true; s.kids = 2; });
  const choice = ctx.MILESTONES[40].choices[4];
  choice.setup();
  assert.equal(ctx.S.pathKey, "family");
  assert.equal(ctx.S.path, "Family Man");
  // Single man picking the same choice locks nothing.
  freshState(ctx, (s) => { s.married = false; s.kids = 0; });
  ctx.MILESTONES[40].choices[4].setup();
  assert.equal(ctx.S.pathKey, null);
});

test("age-50 fork locks sugar, bachelor, and expat paths", () => {
  const { ctx } = loadGame();
  freshState(ctx, (s) => { s.married = false; s.gf = 0; });
  const fork = ctx.milestone50();
  fork.choices[0].setup();
  assert.equal(ctx.S.sugar, true);
  assert.equal(ctx.S.pathKey, "sugar");
  freshState(ctx, (s) => { s.married = false; s.gf = 0; });
  ctx.milestone50().choices[2].setup();
  assert.equal(ctx.S.pathKey, "bachelor");
  assert.equal(ctx.S.path, "Eternal Bachelor");
  freshState(ctx, (s) => { s.married = false; s.gf = 0; });
  ctx.milestone50().choices[4].setup();
  assert.equal(ctx.S.pathKey, "expat");
});

test("breakUp queues the divorce fork and clears the family path", () => {
  const { ctx } = loadGame();
  freshState(ctx, (s) => { s.married = true; s.pathKey = "family"; s.path = "Family Man"; s.kids = 2; });
  ctx.breakUp();
  assert.equal(ctx.S.married, false);
  assert.equal(ctx.S.divorces, 1);
  assert.equal(ctx.S.pathKey, null);
  assert.equal(ctx.S.pending, ctx.DIVORCE_FORK);
  // Rebuild-alone choice locks the divorced path.
  ctx.DIVORCE_FORK.choices[0].setup();
  assert.equal(ctx.S.pathKey, "divorced");
  assert.equal(ctx.S.path, "Divorced & rebuilding");
  // Jumping back into dating clears the lock.
  ctx.DIVORCE_FORK.choices[1].setup();
  assert.equal(ctx.S.pathKey, null);
});

test("gallery persists endings and never duplicates", () => {
  const { ctx, store } = loadGame();
  assert.deepEqual([...ctx.loadEndings()], []);
  assert.equal(ctx.unlockEnding("family"), true);
  assert.equal(ctx.unlockEnding("family"), false);
  assert.deepEqual([...ctx.loadEndings()], ["family"]);
  assert.deepEqual(JSON.parse(store[ctx.GALLERY_KEY]), ["family"]);
  // Unknown ids stored by an older build are filtered out.
  store[ctx.GALLERY_KEY] = JSON.stringify(["family", "bogus-ending"]);
  assert.deepEqual([...ctx.loadEndings()], ["family"]);
  const html = ctx.galleryHtml();
  assert.match(html, /ENDINGS UNLOCKED: 1 of 14/);
  assert.match(html, /The Family King/);
  assert.match(html, /\?\?\?/);
});

test("death unlocks the ending and shows the gallery", () => {
  const { ctx, elements } = loadGame();
  freshState(ctx, (s) => { s.married = true; s.kids = 2; s.hap = 70; s.age = 71; s.q = 4; });
  ctx.death();
  assert.deepEqual([...ctx.loadEndings()], ["family"]);
  const stage = elements.get("stage").innerHTML;
  assert.match(stage, /NEW ENDING UNLOCKED/);
  assert.match(stage, /The Family King/);
  assert.match(stage, /ENDINGS UNLOCKED: 1 of 14/);
  // A second life with the same ending is not "new".
  freshState(ctx, (s) => { s.married = true; s.kids = 1; s.hap = 65; s.age = 71; s.q = 4; });
  ctx.death();
  assert.deepEqual([...ctx.loadEndings()], ["family"]);
  assert.match(elements.get("stage").innerHTML, /already in your collection/);
});
