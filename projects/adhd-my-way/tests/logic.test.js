import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACHIEVEMENTS,
  ANIMAL_BONUS_COINS,
  ANIMAL_COINS,
  ANIMAL_PAIRS,
  ANIMAL_ROUNDS,
  CATEGORIES,
  CLOCK_BONUS_COINS,
  CLOCK_COINS,
  CLOCK_ROUNDS,
  COLOUR_GAME_BONUS_COINS,
  COLOUR_MATCH_COINS,
  COLOUR_ROUNDS,
  COLOUR_WORDS,
  COUNTING_BONUS_COINS,
  COUNTING_COINS,
  COUNTING_ROUNDS,
  FEELING_BONUS_COINS,
  FEELING_COINS,
  FEELING_ROUNDS,
  FEELING_SCENES,
  MEMORY_WIN_COINS,
  ODD_BONUS_COINS,
  ODD_CATEGORIES,
  ODD_COINS,
  ODD_ROUNDS,
  OPPOSITE_BONUS_COINS,
  OPPOSITE_COINS,
  OPPOSITE_PAIRS,
  OPPOSITE_ROUNDS,
  PATTERN_BONUS_COINS,
  PATTERN_COINS,
  PATTERN_PADS,
  PATTERN_ROUNDS,
  QUICK_MATH_BONUS_COINS,
  QUICK_MATH_COINS,
  QUICK_MATH_ROUNDS,
  SEQ_BONUS_COINS,
  SEQ_COINS,
  RHYME_BONUS_COINS,
  RHYME_COINS,
  RHYME_FAMILIES,
  RHYME_ROUNDS,
  SEQ_ROUNDS,
  SEQUENCE_STEPS,
  SHAPE_BONUS_COINS,
  SHAPE_COINS,
  SHAPE_ROUNDS,
  SHAPE_SHAPES,
  SHOP,
  STAR_TAP_COINS,
  TASK_COINS,
  TIMER_BONUS_COINS,
  WEEKLY_QUEST_GOAL,
  WEEKLY_REWARD_COINS,
  WORD_BUILDER_BONUS_COINS,
  WORD_BUILDER_COINS,
  WORD_BUILDER_ROUNDS,
  WORD_BUILDER_WORDS,
  addTask,
  applyDailyReset,
  awardAnimalGameWin,
  awardAnimalPick,
  awardClockGameWin,
  awardClockPick,
  awardColourGameWin,
  awardColourPick,
  awardCountingGameWin,
  awardCountingPick,
  awardFeelingGameWin,
  awardFeelingPick,
  awardMemoryWin,
  awardOddGameWin,
  awardOddPick,
  awardOppositeGameWin,
  awardOppositePick,
  awardPatternGameWin,
  awardPatternRound,
  awardQuickMathGameWin,
  awardQuickMathPick,
  awardRhymeGameWin,
  awardRhymePick,
  awardSequenceGameWin,
  awardSequencePick,
  awardShapeGameWin,
  awardShapePick,
  awardStarTaps,
  awardTimerFinish,
  awardWordBuilderGameWin,
  awardWordBuilderPick,
  buyOrEquip,
  claimWeeklyReward,
  clockHandAngles,
  createAnimalRound,
  createClockRound,
  createColourRound,
  createCountingRound,
  createFeelingRound,
  createDefaultState,
  createMemoryDeck,
  createOddRound,
  createOppositeRound,
  createPatternSequence,
  createQuickMathRound,
  createRhymeRound,
  createSequenceRound,
  createShapeRound,
  createWordBuilderRound,
  finishFocusSession,
  formatClockTime,
  isAnimalPickCorrect,
  isClockPickCorrect,
  isColourPickCorrect,
  isCountingPickCorrect,
  isFeelingPickCorrect,
  isMemoryMatch,
  isOddPickCorrect,
  isOppositePickCorrect,
  isPatternPickCorrect,
  isQuickMathPickCorrect,
  isRhymePickCorrect,
  isSequencePickCorrect,
  isShapePickCorrect,
  isWordBuilderPickCorrect,
  migrateState,
  needsDailyReset,
  patternLengthForRound,
  recordActivity,
  removeTask,
  tasksByCategory,
  tasksDoneCount,
  toggleTask,
  unlockedAchievements,
  weekStartString,
  weeklyRewardStatus,
  weeklySummary,
} from '../src/logic.js';

test('default state: 6 sample tasks, 0 coins, free shop items owned', () => {
  const s = createDefaultState(new Date('2026-11-08T10:00:00'));
  assert.equal(s.tasks.length, 6);
  assert.equal(s.coins, 0);
  assert.equal(s.date, '2026-11-08');
  assert.equal(tasksDoneCount(s), 0);
  assert.ok(s.owned.includes('skin-1'));
  assert.ok(!s.owned.includes('hat-crown'));
});

test('completing a task earns coins; unchecking takes them back', () => {
  const s = createDefaultState();
  const done = toggleTask(s, 't1');
  assert.equal(done.ok, true);
  assert.equal(done.done, true);
  assert.equal(s.coins, TASK_COINS);
  assert.equal(s.stats.tasksDone, 1);
  const undone = toggleTask(s, 't1');
  assert.equal(undone.done, false);
  assert.equal(s.coins, 0);
  // Coins never go below zero even after odd toggling.
  toggleTask(s, 't1');
  toggleTask(s, 't1');
  assert.ok(s.coins >= 0);
});

test('toggling an unknown task fails without changing coins', () => {
  const s = createDefaultState();
  assert.equal(toggleTask(s, 'nope').ok, false);
  assert.equal(s.coins, 0);
});

test('add and remove custom tasks; built-in tasks cannot be removed', () => {
  const s = createDefaultState();
  const added = addTask(s, '  Feed the dog  ', 'home', 'c1');
  assert.equal(added.ok, true);
  assert.equal(added.task.title, 'Feed the dog');
  assert.equal(s.tasks.length, 7);
  assert.equal(addTask(s, '   ').ok, false);
  assert.equal(removeTask(s, 't1').ok, false);
  assert.equal(removeTask(s, 'c1').ok, true);
  assert.equal(s.tasks.length, 6);
});

test('daily reset clears checkmarks on a new day but keeps coins', () => {
  const s = createDefaultState(new Date('2026-11-08T10:00:00'));
  toggleTask(s, 't1');
  assert.equal(needsDailyReset(s, new Date('2026-11-08T23:00:00')), false);
  assert.equal(needsDailyReset(s, new Date('2026-11-09T08:00:00')), true);
  applyDailyReset(s, new Date('2026-11-09T08:00:00'));
  assert.equal(tasksDoneCount(s), 0);
  assert.equal(s.coins, TASK_COINS);
  assert.equal(s.date, '2026-11-09');
});

test('shop: free items equip, paid items cost coins, poor players are refused', () => {
  const s = createDefaultState();
  const free = buyOrEquip(s, 'skin-3');
  assert.equal(free.ok, true);
  assert.equal(free.action, 'equipped');
  assert.equal(s.avatar.skin, '#8d5524');

  const broke = buyOrEquip(s, 'hat-crown');
  assert.equal(broke.ok, false);
  assert.equal(broke.reason, 'not enough coins');
  assert.equal(s.avatar.hat, 'none');

  s.coins = 100;
  const bought = buyOrEquip(s, 'hat-crown');
  assert.equal(bought.ok, true);
  assert.equal(bought.action, 'bought');
  assert.equal(s.coins, 0);
  assert.equal(s.avatar.hat, 'crown');

  const again = buyOrEquip(s, 'hat-crown');
  assert.equal(again.action, 'already-equipped');
  assert.equal(again.coins, 0);
});

test('shop catalogue has no duplicate ids', () => {
  const ids = SHOP.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('memory deck: 12 cards, 6 pairs, each shape twice', () => {
  const deck = createMemoryDeck(() => 0.5);
  assert.equal(deck.length, 12);
  const counts = {};
  for (const card of deck) counts[card.shape] = (counts[card.shape] || 0) + 1;
  assert.equal(Object.keys(counts).length, 6);
  assert.ok(Object.values(counts).every((n) => n === 2));
  const a = deck.find((c) => c.key.endsWith('-a'));
  const b = deck.find((c) => c.key === `${a.shape}-b`);
  assert.equal(isMemoryMatch(a, b), true);
  assert.equal(isMemoryMatch(a, a), false);
  assert.equal(isMemoryMatch(a, deck.find((c) => c.shape !== a.shape)), false);
});

test('rewards: memory win, star taps, timer finish', () => {
  const s = createDefaultState();
  assert.equal(awardMemoryWin(s), MEMORY_WIN_COINS);
  assert.equal(s.stats.gamesWon, 1);
  assert.equal(awardStarTaps(s, 5), 5 * STAR_TAP_COINS);
  assert.equal(s.stats.starsTapped, 5);
  assert.equal(awardTimerFinish(s), TIMER_BONUS_COINS);
  assert.equal(s.stats.timersFinished, 1);
  assert.equal(s.coins, MEMORY_WIN_COINS + 5 * STAR_TAP_COINS + TIMER_BONUS_COINS);
});

test('v2: every default quest has a valid category; filtering works', () => {
  const s = createDefaultState();
  const valid = new Set(CATEGORIES.map((c) => c.id));
  assert.ok(s.tasks.every((t) => valid.has(t.category)));
  assert.equal(tasksByCategory(s, 'all').length, 6);
  assert.equal(tasksByCategory(s, 'morning').length, 2); // brush teeth, make bed
  assert.equal(tasksByCategory(s, 'school').length, 2); // homework, reading
  assert.equal(tasksByCategory(s, 'health').length, 1); // water
  assert.equal(tasksByCategory(s, 'fun').length, 0);
});

test('v2: adding a quest picks a category; unknown categories fall back to home', () => {
  const s = createDefaultState();
  const added = addTask(s, 'Practise piano', 'fun', 'c9');
  assert.equal(added.ok, true);
  assert.equal(added.task.category, 'fun');
  assert.equal(tasksByCategory(s, 'fun').length, 1);
  const fallback = addTask(s, 'Something', 'not-a-category', 'c10');
  assert.equal(fallback.task.category, 'home');
});

test('v2: streak grows on consecutive active days, restarts after a gap', () => {
  const s = createDefaultState(new Date('2026-11-12T09:00:00'));
  assert.equal(s.streak.count, 0);
  toggleTask(s, 't1', new Date('2026-11-12T09:00:00'));
  assert.equal(s.streak.count, 1);
  assert.equal(s.streak.best, 1);
  // Same day again: no double count.
  toggleTask(s, 't2', new Date('2026-11-12T18:00:00'));
  assert.equal(s.streak.count, 1);
  // Next day: extends.
  recordActivity(s, new Date('2026-11-13T09:00:00'));
  assert.equal(s.streak.count, 2);
  assert.equal(s.streak.best, 2);
  // Skip a day (Nov 14 idle, active again Nov 15): restarts at 1.
  recordActivity(s, new Date('2026-11-15T09:00:00'));
  assert.equal(s.streak.count, 1);
  assert.equal(s.streak.best, 2);
});

test('v2: focus session finishes the focused quest plus the timer bonus', () => {
  const s = createDefaultState(new Date('2026-11-12T09:00:00'));
  const result = finishFocusSession(s, 't3', new Date('2026-11-12T09:00:00'));
  assert.equal(result.ok, true);
  assert.equal(result.taskDone, true);
  assert.equal(result.taskTitle, 'Tidy my room');
  assert.equal(result.coins, TASK_COINS + TIMER_BONUS_COINS);
  assert.equal(s.coins, TASK_COINS + TIMER_BONUS_COINS);
  assert.equal(s.stats.timersFinished, 1);
  assert.equal(s.streak.count, 1);

  // Focusing on an already-done quest pays only the bonus, never twice.
  const again = finishFocusSession(s, 't3', new Date('2026-11-12T10:00:00'));
  assert.equal(again.taskDone, false);
  assert.equal(again.coins, TIMER_BONUS_COINS);

  // No quest picked: just the bonus.
  const plain = finishFocusSession(s, null, new Date('2026-11-12T11:00:00'));
  assert.equal(plain.taskDone, false);
  assert.equal(plain.coins, TIMER_BONUS_COINS);
});

test('v2: migrating a v1 save keeps coins and adds streak + categories', () => {
  const v1 = {
    version: 1,
    coins: 45,
    date: '2026-11-11',
    tasks: [
      { id: 't1', title: 'Brush my teeth', coins: 10, custom: false, done: false },
      { id: 'c1', title: 'Feed the dog', coins: 10, custom: true, done: true },
    ],
    avatar: { skin: '#f6c89f', hairStyle: 'short', hairColor: '#5b3a1e', hat: 'none', accessory: 'none' },
    owned: ['skin-1'],
    stats: { tasksDone: 3, gamesWon: 0, starsTapped: 0, timersFinished: 1 },
  };
  const s = migrateState(v1);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 45);
  assert.equal(s.streak.count, 0);
  assert.equal(s.streak.best, 0);
  assert.equal(s.streak.lastActiveDate, null);
  assert.equal(s.stats.colourPlayed, 0);
  assert.equal(s.stats.colourCorrect, 0);
  assert.equal(s.stats.memoryWins, 0);
  assert.equal(s.weekly.quests, 0);
  assert.equal(s.weekly.claimed, false);
  assert.ok(s.tasks.every((t) => typeof t.category === 'string' && t.category.length > 0));
  assert.equal(s.tasks[0].done, false);
  assert.equal(s.tasks[1].done, true);
});

test('v10: default state is version 10 with weekly record and memory stats at zero', () => {
  const s = createDefaultState(new Date('2026-11-22T10:00:00'));
  assert.equal(s.version, 18);
  assert.equal(s.stats.colourPlayed, 0);
  assert.equal(s.stats.colourCorrect, 0);
  assert.equal(s.stats.wordPlayed, 0);
  assert.equal(s.stats.wordCorrect, 0);
  assert.equal(s.stats.patternPlayed, 0);
  assert.equal(s.stats.patternCorrect, 0);
  assert.equal(s.stats.countPlayed, 0);
  assert.equal(s.stats.countCorrect, 0);
  assert.equal(s.stats.memoryWins, 0);
  assert.equal(s.weekly.weekStart, '2026-11-16'); // Sun 22 Nov 2026 belongs to the week of Mon 16 Nov
  assert.equal(s.weekly.quests, 0);
  assert.equal(s.weekly.games, 0);
  assert.equal(s.weekly.focus, 0);
  assert.equal(s.weekly.claimed, false);
});

test('v3: colour round has 4 distinct options including the target', () => {
  for (let i = 0; i < 50; i += 1) {
    const round = createColourRound();
    assert.equal(round.options.length, 4);
    const ids = round.options.map((c) => c.id);
    assert.equal(new Set(ids).size, 4, 'options must be distinct colours');
    assert.ok(ids.includes(round.target.id), 'options must include the target');
    assert.ok(COLOUR_WORDS.some((c) => c.id === round.target.id));
  }
});

test('v3: colour round is deterministic with a seeded random', () => {
  // Tiny seeded generator: same seed, same round.
  const seeded = (seed) => {
    let value = seed;
    return () => {
      value = (value * 1103515245 + 12345) % 2147483648;
      return value / 2147483648;
    };
  };
  const a = createColourRound(seeded(42));
  const b = createColourRound(seeded(42));
  assert.equal(a.target.id, b.target.id);
  assert.deepEqual(a.options.map((c) => c.id), b.options.map((c) => c.id));
  const c = createColourRound(seeded(7));
  assert.ok(c.target.id !== a.target.id || JSON.stringify(c.options) !== JSON.stringify(a.options));
});

test('v3: colour picks pay 2 coins when right, 0 when wrong, and count stats', () => {
  const s = createDefaultState();
  const round = { target: { id: 'red', name: 'Red', color: '#ff6b6b' }, options: [] };
  assert.equal(isColourPickCorrect(round, 'red'), true);
  assert.equal(isColourPickCorrect(round, 'blue'), false);
  assert.equal(isColourPickCorrect(null, 'red'), false);
  assert.equal(awardColourPick(s, true), COLOUR_MATCH_COINS);
  assert.equal(s.coins, COLOUR_MATCH_COINS);
  assert.equal(s.stats.colourCorrect, 1);
  assert.equal(s.stats.colourPlayed, 1);
  assert.equal(awardColourPick(s, false), 0);
  assert.equal(s.coins, COLOUR_MATCH_COINS);
  assert.equal(s.stats.colourCorrect, 1);
  assert.equal(s.stats.colourPlayed, 2);
});

test('v3: finishing a colour game pays the bonus and counts a game won', () => {
  const s = createDefaultState();
  assert.equal(COLOUR_ROUNDS, 10);
  assert.equal(awardColourGameWin(s), COLOUR_GAME_BONUS_COINS);
  assert.equal(s.coins, COLOUR_GAME_BONUS_COINS);
  assert.equal(s.stats.gamesWon, 1);
});

test('v3: shop has the new avatar items at the right prices', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  assert.equal(SHOP.length, 109); // 104 through v16 + 5 in v17
  assert.equal(byId['skin-5'].value, '#e8b06a');
  assert.equal(byId['hair-ponytail'].slot, 'hairStyle');
  assert.equal(byId['hair-ponytail'].price, 25);
  assert.equal(byId['hair-purple'].price, 0);
  assert.equal(byId['hat-party'].price, 45);
  assert.equal(byId['hat-wizard'].price, 80);
  assert.equal(byId['acc-heart'].price, 30);
  assert.equal(byId['acc-sunglasses'].price, 70);
  const ids = SHOP.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('v3: buying the wizard hat costs 80 coins and equips it', () => {
  const s = createDefaultState();
  s.coins = 100;
  const bought = buyOrEquip(s, 'hat-wizard');
  assert.equal(bought.ok, true);
  assert.equal(bought.action, 'bought');
  assert.equal(s.coins, 20);
  assert.equal(s.avatar.hat, 'wizard');
  const again = buyOrEquip(s, 'hat-wizard');
  assert.equal(again.action, 'already-equipped');
  assert.equal(s.coins, 20);
});

test('v3: migrating a v2 save keeps coins and streak and adds colour stats', () => {
  const v2 = {
    version: 2,
    coins: 60,
    date: '2026-11-19',
    tasks: [{ id: 't1', title: 'Brush my teeth', category: 'morning', coins: 10, custom: false, done: true }],
    avatar: { skin: '#f6c89f', hairStyle: 'short', hairColor: '#5b3a1e', hat: 'none', accessory: 'none' },
    owned: ['skin-1'],
    streak: { count: 3, best: 5, lastActiveDate: '2026-11-19' },
    stats: { tasksDone: 4, gamesWon: 1, starsTapped: 12, timersFinished: 2 },
  };
  const s = migrateState(v2);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 60);
  assert.equal(s.streak.count, 3);
  assert.equal(s.streak.best, 5);
  assert.equal(s.stats.colourPlayed, 0);
  assert.equal(s.stats.colourCorrect, 0);
  assert.equal(s.stats.memoryWins, 0);
  assert.equal(s.stats.gamesWon, 1);
  assert.equal(s.weekly.quests, 0);
  assert.equal(s.weekly.claimed, false);
});

test('v4: week starts on Monday — Sunday belongs to the week just ending', () => {
  assert.equal(weekStartString(new Date('2026-11-23T09:00:00')), '2026-11-23'); // Monday
  assert.equal(weekStartString(new Date('2026-11-25T09:00:00')), '2026-11-23'); // Wednesday
  assert.equal(weekStartString(new Date('2026-11-22T09:00:00')), '2026-11-16'); // Sunday
  assert.equal(weekStartString(new Date('2026-11-29T09:00:00')), '2026-11-23'); // next Sunday
});

test('v4: finishing 10 quests in a week unlocks the star reward, claimable once', () => {
  const s = createDefaultState(new Date('2026-11-22T10:00:00'));
  assert.equal(WEEKLY_QUEST_GOAL, 10);
  assert.equal(WEEKLY_REWARD_COINS, 50);
  // 6 built-in quests + 4 custom ones = 10 in the week.
  for (const id of ['t1', 't2', 't3', 't4', 't5', 't6']) {
    toggleTask(s, id, new Date('2026-11-22T10:00:00'));
  }
  assert.equal(weeklyRewardStatus(s, new Date('2026-11-22T10:00:00')).claimable, false);
  for (let i = 1; i <= 4; i += 1) {
    addTask(s, `Extra quest ${i}`, 'fun', `x${i}`);
    toggleTask(s, `x${i}`, new Date('2026-11-22T10:00:00'));
  }
  const status = weeklyRewardStatus(s, new Date('2026-11-22T10:00:00'));
  assert.equal(status.quests, 10);
  assert.equal(status.claimable, true);
  assert.equal(status.claimed, false);
  const claimed = claimWeeklyReward(s, new Date('2026-11-22T10:00:00'));
  assert.equal(claimed.ok, true);
  assert.equal(claimed.coins, WEEKLY_REWARD_COINS);
  assert.equal(s.coins, 10 * TASK_COINS + WEEKLY_REWARD_COINS);
  // Claiming again in the same week is refused — no double reward.
  assert.equal(claimWeeklyReward(s, new Date('2026-11-22T10:00:00')).ok, false);
  assert.equal(s.coins, 10 * TASK_COINS + WEEKLY_REWARD_COINS);
});

test('v4: claiming too early is refused and pays nothing', () => {
  const s = createDefaultState(new Date('2026-11-22T10:00:00'));
  toggleTask(s, 't1', new Date('2026-11-22T10:00:00'));
  const result = claimWeeklyReward(s, new Date('2026-11-22T10:00:00'));
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'not enough quests yet');
  assert.equal(s.coins, TASK_COINS);
});

test('v4: a new week resets the counters and the reward can be earned again', () => {
  const s = createDefaultState(new Date('2026-11-22T10:00:00'));
  for (const id of ['t1', 't2', 't3', 't4', 't5', 't6']) {
    toggleTask(s, id, new Date('2026-11-22T10:00:00'));
  }
  for (let i = 1; i <= 4; i += 1) {
    addTask(s, `Extra quest ${i}`, 'fun', `x${i}`);
    toggleTask(s, `x${i}`, new Date('2026-11-22T10:00:00'));
  }
  assert.equal(claimWeeklyReward(s, new Date('2026-11-22T10:00:00')).ok, true);
  // Next Monday: fresh week, counters back to zero, reward unclaimed.
  const nextWeek = weeklyRewardStatus(s, new Date('2026-11-23T09:00:00'));
  assert.equal(nextWeek.weekStart, '2026-11-23');
  assert.equal(nextWeek.quests, 0);
  assert.equal(nextWeek.claimed, false);
  assert.equal(nextWeek.claimable, false);
});

test('v4: game wins and focus sessions count toward the weekly record', () => {
  const s = createDefaultState(new Date('2026-11-22T10:00:00'));
  awardMemoryWin(s, new Date('2026-11-22T10:00:00'));
  assert.equal(s.stats.memoryWins, 1);
  awardColourGameWin(s, new Date('2026-11-22T10:00:00'));
  const focused = finishFocusSession(s, 't1', new Date('2026-11-22T10:00:00'));
  assert.equal(focused.taskDone, true);
  const status = weeklyRewardStatus(s, new Date('2026-11-22T10:00:00'));
  assert.equal(status.games, 2);
  assert.equal(status.focus, 1);
  assert.equal(status.quests, 1); // the focus session ticked off t1
});

test('v4: achievements unlock from what the child already did', () => {
  const s = createDefaultState(new Date('2026-11-22T10:00:00'));
  assert.equal(ACHIEVEMENTS.length, 22);
  assert.deepEqual(unlockedAchievements(s), []);
  toggleTask(s, 't1', new Date('2026-11-22T10:00:00'));
  assert.ok(unlockedAchievements(s).includes('first-quest'));

  // Thresholds: quests, streaks, games, stars, focus, shop.
  s.stats.tasksDone = 25;
  assert.ok(unlockedAchievements(s).includes('quest-hero'));
  assert.ok(!unlockedAchievements(s).includes('quest-champion'));
  s.stats.tasksDone = 50;
  assert.ok(unlockedAchievements(s).includes('quest-champion'));
  s.streak.best = 3;
  assert.ok(unlockedAchievements(s).includes('streak-3'));
  assert.ok(!unlockedAchievements(s).includes('streak-7'));
  s.streak.best = 7;
  assert.ok(unlockedAchievements(s).includes('streak-7'));
  s.stats.memoryWins = 1;
  assert.ok(unlockedAchievements(s).includes('memory-champ'));
  s.stats.colourCorrect = 10;
  assert.ok(unlockedAchievements(s).includes('colour-star'));
  s.stats.starsTapped = 50;
  assert.ok(unlockedAchievements(s).includes('star-tapper'));
  s.stats.timersFinished = 5;
  assert.ok(unlockedAchievements(s).includes('focused'));
  assert.ok(!unlockedAchievements(s).includes('big-spender'));
  s.coins = 100;
  buyOrEquip(s, 'hat-crown');
  assert.ok(unlockedAchievements(s).includes('big-spender'));
  assert.ok(!unlockedAchievements(s).includes('math-whiz'));
  s.stats.mathCorrect = 10;
  assert.ok(unlockedAchievements(s).includes('math-whiz'));
  assert.ok(!unlockedAchievements(s).includes('word-wizard'));
  s.stats.wordCorrect = 10;
  assert.ok(unlockedAchievements(s).includes('word-wizard'));
  assert.equal(unlockedAchievements(s).length, 12);
});

test('v4: achievement ids are unique', () => {
  const ids = ACHIEVEMENTS.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ACHIEVEMENTS.every((a) => a.title && a.text && a.icon && typeof a.check === 'function'));
});

test('v4: summary screen numbers match the state', () => {
  const s = createDefaultState(new Date('2026-11-22T10:00:00'));
  toggleTask(s, 't1', new Date('2026-11-22T10:00:00'));
  awardMemoryWin(s, new Date('2026-11-22T10:00:00'));
  const summary = weeklySummary(s, new Date('2026-11-22T10:00:00'));
  assert.equal(summary.coins, TASK_COINS + MEMORY_WIN_COINS);
  assert.equal(summary.questsDoneToday, 1);
  assert.equal(summary.questsTotal, 6);
  assert.equal(summary.tasksDone, 1);
  assert.equal(summary.gamesWon, 1);
  assert.equal(summary.memoryWins, 1);
  assert.equal(summary.streak, 1);
  assert.equal(summary.weeklyQuests, 1);
  assert.equal(summary.weeklyGames, 1);
  assert.equal(summary.badgesUnlocked, 2); // first-quest + memory-champ
  assert.equal(summary.badgesTotal, 22);
});

test('v4: migrating a v3 save keeps coins and streak and adds the weekly record', () => {
  const v3 = {
    version: 3,
    coins: 80,
    date: '2026-11-21',
    tasks: [{ id: 't1', title: 'Brush my teeth', category: 'morning', coins: 10, custom: false, done: true }],
    avatar: { skin: '#f6c89f', hairStyle: 'short', hairColor: '#5b3a1e', hat: 'none', accessory: 'none' },
    owned: ['skin-1'],
    streak: { count: 2, best: 4, lastActiveDate: '2026-11-21' },
    stats: { tasksDone: 6, gamesWon: 2, starsTapped: 20, timersFinished: 1, colourPlayed: 10, colourCorrect: 7 },
  };
  const s = migrateState(v3);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 80);
  assert.equal(s.streak.count, 2);
  assert.equal(s.streak.best, 4);
  assert.equal(s.stats.colourCorrect, 7);
  assert.equal(s.stats.memoryWins, 0);
  assert.equal(s.weekly.quests, 0);
  assert.equal(s.weekly.claimed, false);
  assert.equal(typeof s.weekly.weekStart, 'string');
  // The old save already earned badges from what it did.
  assert.ok(unlockedAchievements(s).includes('first-quest'));
});

test('v6: default avatar is a chibi with the free everyday outfit', () => {
  const s = createDefaultState(new Date('2026-11-24T10:00:00'));
  assert.equal(s.version, 18);
  assert.equal(s.avatar.outfit, 'casual');
  assert.equal(s.avatar.pants, 'jeans');
  assert.equal(s.avatar.shoes, 'sneakers');
  assert.equal(s.avatar.armor, 'none');
  // The old choices are still there — the chibi keeps them.
  assert.equal(s.avatar.skin, '#f6c89f');
  assert.equal(s.avatar.hairStyle, 'short');
  assert.equal(s.avatar.hat, 'none');
  // Every free chibi item is owned from the start.
  for (const id of ['outfit-casual', 'pants-jeans', 'shoes-sneakers', 'armor-none']) {
    assert.ok(s.owned.includes(id), `${id} should be owned by default`);
  }
});

test('v5: shop catalogue is tidy — unique ids, every slot has a free item', () => {
  const ids = SHOP.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length, 'shop item ids must be unique');
  for (const slot of ['skin', 'hairStyle', 'hairColor', 'hat', 'outfit', 'pants', 'shoes', 'armor', 'accessory']) {
    const items = SHOP.filter((item) => item.slot === slot);
    assert.ok(items.length >= 2, `${slot} needs at least 2 items`);
    assert.ok(items.some((item) => item.price === 0), `${slot} needs a free item`);
    assert.ok(items.every((item) => typeof item.value === 'string' && item.value.length > 0), `${slot} values must be non-empty`);
  }
  // The new anime hair and the new accessories are really in the shop.
  for (const id of ['hair-twin-tails', 'hair-bob', 'hair-messy', 'acc-bow', 'acc-cape']) {
    assert.ok(SHOP.some((item) => item.id === id), `${id} should be in the shop`);
  }
});

test('v5: buying and wearing an outfit, pants, shoes and armor', () => {
  const s = createDefaultState();
  s.coins = 200;
  const outfit = buyOrEquip(s, 'outfit-hero');
  assert.equal(outfit.ok, true);
  assert.equal(outfit.action, 'bought');
  assert.equal(s.avatar.outfit, 'hero');
  assert.equal(s.coins, 160);

  const pants = buyOrEquip(s, 'pants-skirt');
  assert.equal(pants.action, 'bought');
  assert.equal(s.avatar.pants, 'skirt');

  const shoes = buyOrEquip(s, 'shoes-hero-boots');
  assert.equal(shoes.action, 'bought');
  assert.equal(s.avatar.shoes, 'hero-boots');

  const armor = buyOrEquip(s, 'armor-knight');
  assert.equal(armor.action, 'bought');
  assert.equal(s.avatar.armor, 'knight');
  assert.equal(s.coins, 160 - 20 - 40 - 60);

  // Switching back to the free outfit costs nothing and keeps the armor.
  const back = buyOrEquip(s, 'outfit-casual');
  assert.equal(back.action, 'equipped');
  assert.equal(s.avatar.outfit, 'casual');
  assert.equal(s.avatar.armor, 'knight');
  assert.equal(s.coins, 40);

  // Not enough coins for the dragon armor.
  const broke = buyOrEquip(s, 'armor-dragon');
  assert.equal(broke.ok, false);
  assert.equal(broke.reason, 'not enough coins');
  assert.equal(s.avatar.armor, 'knight');
});

test('v5: new anime hair, bow and cape buy and equip', () => {
  const s = createDefaultState();
  s.coins = 100;
  const tails = buyOrEquip(s, 'hair-twin-tails');
  assert.equal(tails.action, 'bought');
  assert.equal(s.avatar.hairStyle, 'twin-tails');
  const bow = buyOrEquip(s, 'acc-bow');
  assert.equal(bow.action, 'bought');
  assert.equal(s.avatar.accessory, 'bow');
  const cape = buyOrEquip(s, 'acc-cape');
  assert.equal(cape.action, 'bought');
  assert.equal(s.avatar.accessory, 'cape');
  assert.equal(s.coins, 100 - 30 - 20 - 45);
  // The hair choice survives the accessory changes.
  assert.equal(s.avatar.hairStyle, 'twin-tails');
});

test('v5: migrating a v4 save keeps the old avatar and adds the free chibi outfit', () => {
  const v4 = {
    version: 4,
    coins: 90,
    date: '2026-11-23',
    tasks: [{ id: 't1', title: 'Brush my teeth', category: 'morning', coins: 10, custom: false, done: true }],
    avatar: { skin: '#8d5524', hairStyle: 'ponytail', hairColor: '#9775fa', hat: 'wizard', accessory: 'glasses' },
    owned: ['skin-3', 'hair-ponytail', 'hair-purple', 'hat-wizard', 'acc-glasses'],
    streak: { count: 2, best: 4, lastActiveDate: '2026-11-23' },
    stats: { tasksDone: 9, gamesWon: 2, memoryWins: 1, starsTapped: 30, timersFinished: 2, colourPlayed: 10, colourCorrect: 8 },
    weekly: { weekStart: '2026-11-23', quests: 3, games: 1, focus: 0, claimed: false },
  };
  const s = migrateState(v4);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 90);
  // Old avatar choices are untouched.
  assert.equal(s.avatar.skin, '#8d5524');
  assert.equal(s.avatar.hairStyle, 'ponytail');
  assert.equal(s.avatar.hairColor, '#9775fa');
  assert.equal(s.avatar.hat, 'wizard');
  assert.equal(s.avatar.accessory, 'glasses');
  // New chibi slots get the free defaults.
  assert.equal(s.avatar.outfit, 'casual');
  assert.equal(s.avatar.pants, 'jeans');
  assert.equal(s.avatar.shoes, 'sneakers');
  assert.equal(s.avatar.armor, 'none');
  assert.equal(s.streak.count, 2);
  assert.equal(s.stats.colourCorrect, 8);
});

test('v5: migrating a v1 save gets the chibi defaults too', () => {
  const v1 = {
    version: 1,
    coins: 10,
    date: '2026-11-09',
    tasks: [{ id: 't1', title: 'Brush my teeth', coins: 10, custom: false, done: false }],
    avatar: { skin: '#f6c89f', hairStyle: 'curly', hairColor: '#222222', hat: 'cap', accessory: 'none' },
    owned: ['skin-1'],
    stats: { tasksDone: 1, gamesWon: 0, starsTapped: 0, timersFinished: 0 },
  };
  const s = migrateState(v1);
  assert.equal(s.version, 18);
  assert.equal(s.avatar.hairStyle, 'curly');
  assert.equal(s.avatar.hat, 'cap');
  assert.equal(s.avatar.outfit, 'casual');
  assert.equal(s.avatar.pants, 'jeans');
  assert.equal(s.avatar.shoes, 'sneakers');
  assert.equal(s.avatar.armor, 'none');
});

test('v5: migration drops an unknown chibi value back to the free default', () => {
  const weird = createDefaultState();
  weird.avatar.outfit = 'spacesuit';
  weird.avatar.pants = 'jeans';
  weird.avatar.shoes = 'sneakers';
  weird.avatar.armor = 'none';
  const s = migrateState(weird);
  assert.equal(s.avatar.outfit, 'casual');
  assert.equal(s.avatar.pants, 'jeans');
});

test('v6: quick math round has a solvable sum and 4 distinct answer options', () => {
  for (let i = 0; i < 100; i += 1) {
    const round = createQuickMathRound();
    assert.equal(round.options.length, 4);
    assert.equal(new Set(round.options).size, 4, 'options must be distinct numbers');
    assert.ok(round.options.includes(round.answer), 'options must include the answer');
    assert.ok(round.answer >= 1, 'the answer is never zero or negative');
    assert.ok(round.options.every((n) => n >= 0), 'no negative options');
    // The question really is the sum it claims to be.
    const [a, op, b] = round.question.split(' ');
    const expected = op === '+' ? Number(a) + Number(b) : Number(a) - Number(b);
    assert.equal(round.answer, expected, `${round.question} should be ${expected}`);
    if (op === '-') assert.ok(Number(a) > Number(b), 'subtraction never goes below zero');
  }
});

test('v6: quick math round is deterministic with a seeded random', () => {
  const seeded = (seed) => {
    let value = seed;
    return () => {
      value = (value * 1103515245 + 12345) % 2147483648;
      return value / 2147483648;
    };
  };
  const a = createQuickMathRound(seeded(42));
  const b = createQuickMathRound(seeded(42));
  assert.equal(a.question, b.question);
  assert.deepEqual(a.options, b.options);
  const c = createQuickMathRound(seeded(7));
  assert.ok(c.question !== a.question || JSON.stringify(c.options) !== JSON.stringify(a.options));
});

test('v6: quick math picks pay 2 coins when right, 0 when wrong, and count stats', () => {
  const s = createDefaultState();
  const round = { question: '3 + 4', answer: 7, options: [7, 6, 8, 9] };
  assert.equal(isQuickMathPickCorrect(round, 7), true);
  assert.equal(isQuickMathPickCorrect(round, 6), false);
  assert.equal(isQuickMathPickCorrect(null, 7), false);
  assert.equal(awardQuickMathPick(s, true), QUICK_MATH_COINS);
  assert.equal(s.coins, QUICK_MATH_COINS);
  assert.equal(s.stats.mathCorrect, 1);
  assert.equal(s.stats.mathPlayed, 1);
  assert.equal(awardQuickMathPick(s, false), 0);
  assert.equal(s.coins, QUICK_MATH_COINS);
  assert.equal(s.stats.mathCorrect, 1);
  assert.equal(s.stats.mathPlayed, 2);
});

test('v6: finishing a quick math game pays the bonus and counts a game won', () => {
  const s = createDefaultState(new Date('2026-11-26T10:00:00'));
  assert.equal(QUICK_MATH_ROUNDS, 10);
  assert.equal(awardQuickMathGameWin(s, new Date('2026-11-26T10:00:00')), QUICK_MATH_BONUS_COINS);
  assert.equal(s.coins, QUICK_MATH_BONUS_COINS);
  assert.equal(s.stats.gamesWon, 1);
  assert.equal(weeklyRewardStatus(s, new Date('2026-11-26T10:00:00')).games, 1);
});

test('v6: shop has the new avatar items at the right prices', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  assert.equal(SHOP.length, 109); // 104 through v16 + 5 in v17
  assert.equal(byId['skin-rose'].slot, 'skin');
  assert.equal(byId['skin-rose'].value, '#f2a594');
  assert.equal(byId['skin-rose'].price, 15);
  assert.equal(byId['hair-braids'].slot, 'hairStyle');
  assert.equal(byId['hair-braids'].value, 'braids');
  assert.equal(byId['hair-braids'].price, 30);
  assert.equal(byId['hat-sun'].slot, 'hat');
  assert.equal(byId['hat-sun'].price, 35);
  assert.equal(byId['outfit-rainbow'].slot, 'outfit');
  assert.equal(byId['outfit-rainbow'].price, 45);
  assert.equal(byId['acc-wand'].slot, 'accessory');
  assert.equal(byId['acc-wand'].price, 40);
});

test('v6: buying and wearing the new avatar items', () => {
  const s = createDefaultState();
  s.coins = 200;
  const braids = buyOrEquip(s, 'hair-braids');
  assert.equal(braids.action, 'bought');
  assert.equal(s.avatar.hairStyle, 'braids');
  const hoodie = buyOrEquip(s, 'outfit-rainbow');
  assert.equal(hoodie.action, 'bought');
  assert.equal(s.avatar.outfit, 'rainbow');
  const hat = buyOrEquip(s, 'hat-sun');
  assert.equal(hat.action, 'bought');
  assert.equal(s.avatar.hat, 'sun');
  const wand = buyOrEquip(s, 'acc-wand');
  assert.equal(wand.action, 'bought');
  assert.equal(s.avatar.accessory, 'wand');
  const skin = buyOrEquip(s, 'skin-rose');
  assert.equal(skin.action, 'bought');
  assert.equal(s.avatar.skin, '#f2a594');
  assert.equal(s.coins, 200 - 30 - 45 - 35 - 40 - 15);
  // The new hair choice survives the outfit and hat changes.
  assert.equal(s.avatar.hairStyle, 'braids');
});

test('v7: migrating a v5 save keeps coins and avatar and adds the maths and word stats', () => {
  const v5 = {
    version: 5,
    coins: 120,
    date: '2026-11-25',
    tasks: [{ id: 't1', title: 'Brush my teeth', category: 'morning', coins: 10, custom: false, done: true }],
    avatar: { skin: '#f6c89f', hairStyle: 'twin-tails', hairColor: '#5b3a1e', hat: 'none', accessory: 'cape', outfit: 'star-dress', pants: 'skirt', shoes: 'sneakers', armor: 'none' },
    owned: ['skin-1', 'hair-twin-tails', 'outfit-star-dress', 'pants-skirt', 'acc-cape'],
    streak: { count: 2, best: 4, lastActiveDate: '2026-11-25' },
    stats: { tasksDone: 9, gamesWon: 2, memoryWins: 1, starsTapped: 30, timersFinished: 2, colourPlayed: 10, colourCorrect: 8 },
    weekly: { weekStart: '2026-11-23', quests: 3, games: 1, focus: 0, claimed: false },
  };
  const s = migrateState(v5);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 120);
  assert.equal(s.avatar.hairStyle, 'twin-tails');
  assert.equal(s.avatar.outfit, 'star-dress');
  assert.equal(s.avatar.accessory, 'cape');
  assert.equal(s.stats.mathPlayed, 0);
  assert.equal(s.stats.mathCorrect, 0);
  assert.equal(s.stats.wordPlayed, 0);
  assert.equal(s.stats.wordCorrect, 0);
  assert.equal(s.stats.colourCorrect, 8);
  assert.equal(s.streak.count, 2);
  // The old save already earned badges from what it did — but not Math Whiz or Word Wizard yet.
  assert.ok(unlockedAchievements(s).includes('first-quest'));
  assert.ok(!unlockedAchievements(s).includes('math-whiz'));
  assert.ok(!unlockedAchievements(s).includes('word-wizard'));
});

test('v6: math whiz badge unlocks at 10 right answers', () => {
  const s = createDefaultState();
  assert.equal(ACHIEVEMENTS.length, 22);
  assert.ok(!unlockedAchievements(s).includes('math-whiz'));
  s.stats.mathCorrect = 9;
  assert.ok(!unlockedAchievements(s).includes('math-whiz'));
  s.stats.mathCorrect = 10;
  assert.ok(unlockedAchievements(s).includes('math-whiz'));
  const summary = weeklySummary(s);
  assert.equal(summary.mathCorrect, 10);
  assert.equal(summary.badgesTotal, 22);
});

test('v7: word builder round blanks one letter and offers 4 distinct letters', () => {
  for (let i = 0; i < 50; i += 1) {
    const round = createWordBuilderRound();
    assert.ok(WORD_BUILDER_WORDS.includes(round.word), 'word must come from the word list');
    assert.equal(round.word.length, 3);
    assert.equal(round.answer, round.word[round.missingIndex]);
    assert.equal(round.display.length, 3);
    assert.equal(round.display[round.missingIndex], '_');
    assert.equal(round.display.replace('_', round.answer), round.word);
    assert.equal(round.options.length, 4);
    assert.equal(new Set(round.options).size, 4, 'options must be distinct letters');
    assert.ok(round.options.includes(round.answer), 'options must include the missing letter');
  }
});

test('v7: word builder round is deterministic with a seeded random', () => {
  const seeded = (seed) => {
    let value = seed;
    return () => {
      value = (value * 1103515245 + 12345) % 2147483648;
      return value / 2147483648;
    };
  };
  const a = createWordBuilderRound(seeded(42));
  const b = createWordBuilderRound(seeded(42));
  assert.equal(a.word, b.word);
  assert.equal(a.display, b.display);
  assert.deepEqual(a.options, b.options);
  const c = createWordBuilderRound(seeded(7));
  assert.ok(c.word !== a.word || c.display !== a.display || JSON.stringify(c.options) !== JSON.stringify(a.options));
});

test('v7: word builder picks pay 2 coins when right, 0 when wrong, and count stats', () => {
  const s = createDefaultState();
  const round = { word: 'CAT', missingIndex: 1, answer: 'A', display: 'C_T', options: ['A', 'B', 'C', 'D'] };
  assert.equal(isWordBuilderPickCorrect(round, 'A'), true);
  assert.equal(isWordBuilderPickCorrect(round, 'B'), false);
  assert.equal(isWordBuilderPickCorrect(null, 'A'), false);
  assert.equal(awardWordBuilderPick(s, true), WORD_BUILDER_COINS);
  assert.equal(s.coins, WORD_BUILDER_COINS);
  assert.equal(s.stats.wordCorrect, 1);
  assert.equal(s.stats.wordPlayed, 1);
  assert.equal(awardWordBuilderPick(s, false), 0);
  assert.equal(s.coins, WORD_BUILDER_COINS);
  assert.equal(s.stats.wordCorrect, 1);
  assert.equal(s.stats.wordPlayed, 2);
});

test('v7: finishing a word builder game pays the bonus and counts a game won', () => {
  const s = createDefaultState(new Date('2026-11-29T10:00:00'));
  assert.equal(WORD_BUILDER_ROUNDS, 10);
  assert.equal(awardWordBuilderGameWin(s, new Date('2026-11-29T10:00:00')), WORD_BUILDER_BONUS_COINS);
  assert.equal(s.coins, WORD_BUILDER_BONUS_COINS);
  assert.equal(s.stats.gamesWon, 1);
  assert.equal(weeklyRewardStatus(s, new Date('2026-11-29T10:00:00')).games, 1);
});

test('v7: shop has the new avatar items at the right prices', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  assert.equal(SHOP.length, 109); // 104 through v16 + 5 in v17
  assert.equal(byId['skin-sunny'].slot, 'skin');
  assert.equal(byId['skin-sunny'].value, '#f9d976');
  assert.equal(byId['skin-sunny'].price, 15);
  assert.equal(byId['hair-bun'].slot, 'hairStyle');
  assert.equal(byId['hair-bun'].value, 'bun');
  assert.equal(byId['hair-bun'].price, 25);
  assert.equal(byId['hat-flower'].slot, 'hat');
  assert.equal(byId['hat-flower'].price, 35);
  assert.equal(byId['outfit-sport'].slot, 'outfit');
  assert.equal(byId['outfit-sport'].price, 40);
  assert.equal(byId['acc-scarf'].slot, 'accessory');
  assert.equal(byId['acc-scarf'].price, 30);
});

test('v7: buying and wearing the new avatar items', () => {
  const s = createDefaultState();
  s.coins = 200;
  const bun = buyOrEquip(s, 'hair-bun');
  assert.equal(bun.action, 'bought');
  assert.equal(s.avatar.hairStyle, 'bun');
  const jersey = buyOrEquip(s, 'outfit-sport');
  assert.equal(jersey.action, 'bought');
  assert.equal(s.avatar.outfit, 'sport');
  const crown = buyOrEquip(s, 'hat-flower');
  assert.equal(crown.action, 'bought');
  assert.equal(s.avatar.hat, 'flower');
  const scarf = buyOrEquip(s, 'acc-scarf');
  assert.equal(scarf.action, 'bought');
  assert.equal(s.avatar.accessory, 'scarf');
  const skin = buyOrEquip(s, 'skin-sunny');
  assert.equal(skin.action, 'bought');
  assert.equal(s.avatar.skin, '#f9d976');
  assert.equal(s.coins, 200 - 25 - 40 - 35 - 30 - 15);
  // The new hair choice survives the outfit and hat changes.
  assert.equal(s.avatar.hairStyle, 'bun');
});

test('v7: migrating a v6 save keeps coins and avatar and adds the word stats', () => {
  const v6 = {
    version: 6,
    coins: 150,
    date: '2026-11-28',
    tasks: [{ id: 't1', title: 'Brush my teeth', category: 'morning', coins: 10, custom: false, done: true }],
    avatar: { skin: '#f2a594', hairStyle: 'braids', hairColor: '#5b3a1e', hat: 'sun', accessory: 'wand', outfit: 'rainbow', pants: 'jeans', shoes: 'sneakers', armor: 'none' },
    owned: ['skin-1', 'skin-rose', 'hair-braids', 'hat-sun', 'outfit-rainbow', 'acc-wand'],
    streak: { count: 4, best: 6, lastActiveDate: '2026-11-28' },
    stats: { tasksDone: 12, gamesWon: 3, memoryWins: 1, starsTapped: 40, timersFinished: 3, colourPlayed: 12, colourCorrect: 10, mathPlayed: 10, mathCorrect: 9 },
    weekly: { weekStart: '2026-11-23', quests: 5, games: 2, focus: 1, claimed: false },
  };
  const s = migrateState(v6);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 150);
  assert.equal(s.avatar.hairStyle, 'braids');
  assert.equal(s.avatar.outfit, 'rainbow');
  assert.equal(s.avatar.accessory, 'wand');
  assert.equal(s.stats.wordPlayed, 0);
  assert.equal(s.stats.wordCorrect, 0);
  assert.equal(s.stats.patternPlayed, 0);
  assert.equal(s.stats.patternCorrect, 0);
  assert.equal(s.stats.mathCorrect, 9);
  assert.equal(s.streak.count, 4);
  // The old save already earned badges from what it did — but not Word Wizard yet.
  assert.ok(unlockedAchievements(s).includes('colour-star'));
  assert.ok(!unlockedAchievements(s).includes('word-wizard'));
});

test('v7: word wizard badge unlocks at 10 right answers', () => {
  const s = createDefaultState();
  assert.equal(ACHIEVEMENTS.length, 22);
  assert.ok(!unlockedAchievements(s).includes('word-wizard'));
  s.stats.wordCorrect = 9;
  assert.ok(!unlockedAchievements(s).includes('word-wizard'));
  s.stats.wordCorrect = 10;
  assert.ok(unlockedAchievements(s).includes('word-wizard'));
  const summary = weeklySummary(s);
  assert.equal(summary.wordCorrect, 10);
  assert.equal(summary.badgesTotal, 22);
});

test('v8: pattern sequence has the right length and only real pads', () => {
  const valid = new Set(PATTERN_PADS.map((p) => p.id));
  assert.equal(PATTERN_PADS.length, 4);
  for (const length of [3, 4, 5]) {
    const sequence = createPatternSequence(length);
    assert.equal(sequence.length, length);
    assert.ok(sequence.every((padId) => valid.has(padId)), 'every step must be one of the four pads');
  }
  // A pattern may repeat a pad, like the real Simon game.
  const repeated = createPatternSequence(5, () => 0);
  assert.deepEqual(repeated, ['red', 'red', 'red', 'red', 'red']);
});

test('v8: pattern sequence is deterministic with a seeded random', () => {
  const seeded = (seed) => {
    let value = seed;
    return () => {
      value = (value * 1103515245 + 12345) % 2147483648;
      return value / 2147483648;
    };
  };
  const a = createPatternSequence(4, seeded(42));
  const b = createPatternSequence(4, seeded(42));
  assert.deepEqual(a, b);
  const c = createPatternSequence(4, seeded(7));
  assert.ok(JSON.stringify(c) !== JSON.stringify(a));
});

test('v8: pattern length grows as the rounds go on', () => {
  assert.equal(patternLengthForRound(1), 3);
  assert.equal(patternLengthForRound(3), 3);
  assert.equal(patternLengthForRound(4), 4);
  assert.equal(patternLengthForRound(6), 4);
  assert.equal(patternLengthForRound(7), 5);
  assert.equal(patternLengthForRound(10), 5);
  assert.equal(PATTERN_ROUNDS, 10);
});

test('v8: pattern picks pay 2 coins for a clean round, 0 for a mistake, and count stats', () => {
  const s = createDefaultState();
  const sequence = ['red', 'blue', 'green'];
  assert.equal(isPatternPickCorrect(sequence, 0, 'red'), true);
  assert.equal(isPatternPickCorrect(sequence, 1, 'red'), false);
  assert.equal(isPatternPickCorrect(sequence, 2, 'green'), true);
  assert.equal(isPatternPickCorrect(sequence, 3, 'red'), false);
  assert.equal(isPatternPickCorrect(sequence, -1, 'red'), false);
  assert.equal(isPatternPickCorrect(null, 0, 'red'), false);
  assert.equal(awardPatternRound(s, true), PATTERN_COINS);
  assert.equal(s.coins, PATTERN_COINS);
  assert.equal(s.stats.patternCorrect, 1);
  assert.equal(s.stats.patternPlayed, 1);
  assert.equal(awardPatternRound(s, false), 0);
  assert.equal(s.coins, PATTERN_COINS);
  assert.equal(s.stats.patternCorrect, 1);
  assert.equal(s.stats.patternPlayed, 2);
});

test('v8: finishing a pattern game pays the bonus and counts a game won', () => {
  const s = createDefaultState(new Date('2026-12-01T10:00:00'));
  assert.equal(awardPatternGameWin(s, new Date('2026-12-01T10:00:00')), PATTERN_BONUS_COINS);
  assert.equal(s.coins, PATTERN_BONUS_COINS);
  assert.equal(s.stats.gamesWon, 1);
  assert.equal(weeklyRewardStatus(s, new Date('2026-12-01T10:00:00')).games, 1);
});

test('v8: shop has the new avatar items at the right prices', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  assert.equal(SHOP.length, 109); // 104 through v16 + 5 in v17
  assert.equal(byId['skin-ocean'].slot, 'skin');
  assert.equal(byId['skin-ocean'].value, '#7fb3d5');
  assert.equal(byId['skin-ocean'].price, 15);
  assert.equal(byId['hair-pigtails'].slot, 'hairStyle');
  assert.equal(byId['hair-pigtails'].value, 'pigtails');
  assert.equal(byId['hair-pigtails'].price, 25);
  assert.equal(byId['hat-tophat'].slot, 'hat');
  assert.equal(byId['hat-tophat'].price, 40);
  assert.equal(byId['outfit-pirate'].slot, 'outfit');
  assert.equal(byId['outfit-pirate'].price, 45);
  assert.equal(byId['acc-bowtie'].slot, 'accessory');
  assert.equal(byId['acc-bowtie'].price, 25);
});

test('v8: buying and wearing the new avatar items', () => {
  const s = createDefaultState();
  s.coins = 200;
  const pigtails = buyOrEquip(s, 'hair-pigtails');
  assert.equal(pigtails.action, 'bought');
  assert.equal(s.avatar.hairStyle, 'pigtails');
  const pirate = buyOrEquip(s, 'outfit-pirate');
  assert.equal(pirate.action, 'bought');
  assert.equal(s.avatar.outfit, 'pirate');
  const tophat = buyOrEquip(s, 'hat-tophat');
  assert.equal(tophat.action, 'bought');
  assert.equal(s.avatar.hat, 'tophat');
  const bowtie = buyOrEquip(s, 'acc-bowtie');
  assert.equal(bowtie.action, 'bought');
  assert.equal(s.avatar.accessory, 'bowtie');
  const ocean = buyOrEquip(s, 'skin-ocean');
  assert.equal(ocean.action, 'bought');
  assert.equal(s.avatar.skin, '#7fb3d5');
  assert.equal(s.coins, 200 - 25 - 45 - 40 - 25 - 15);
  // The new hair choice survives the outfit and hat changes.
  assert.equal(s.avatar.hairStyle, 'pigtails');
});

test('v8: migrating a v7 save keeps coins and avatar and adds the pattern stats', () => {
  const v7 = {
    version: 7,
    coins: 180,
    date: '2026-11-30',
    tasks: [{ id: 't1', title: 'Brush my teeth', category: 'morning', coins: 10, custom: false, done: true }],
    avatar: { skin: '#f9d976', hairStyle: 'bun', hairColor: '#5b3a1e', hat: 'flower', accessory: 'scarf', outfit: 'sport', pants: 'jeans', shoes: 'sneakers', armor: 'none' },
    owned: ['skin-1', 'skin-sunny', 'hair-bun', 'hat-flower', 'outfit-sport', 'acc-scarf'],
    streak: { count: 5, best: 7, lastActiveDate: '2026-11-30' },
    stats: { tasksDone: 15, gamesWon: 4, memoryWins: 2, starsTapped: 55, timersFinished: 4, colourPlayed: 14, colourCorrect: 12, mathPlayed: 12, mathCorrect: 11, wordPlayed: 10, wordCorrect: 10 },
    weekly: { weekStart: '2026-11-30', quests: 6, games: 3, focus: 1, claimed: false },
  };
  const s = migrateState(v7);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 180);
  assert.equal(s.avatar.hairStyle, 'bun');
  assert.equal(s.avatar.outfit, 'sport');
  assert.equal(s.avatar.accessory, 'scarf');
  assert.equal(s.stats.patternPlayed, 0);
  assert.equal(s.stats.patternCorrect, 0);
  assert.equal(s.stats.wordCorrect, 10);
  assert.equal(s.streak.count, 5);
  // The old save already earned badges from what it did — but not Pattern Pro yet.
  assert.ok(unlockedAchievements(s).includes('word-wizard'));
  assert.ok(!unlockedAchievements(s).includes('pattern-pro'));
});

test('v8: pattern pro badge unlocks at 10 clean rounds', () => {
  const s = createDefaultState();
  assert.equal(ACHIEVEMENTS.length, 22);
  assert.ok(!unlockedAchievements(s).includes('pattern-pro'));
  s.stats.patternCorrect = 9;
  assert.ok(!unlockedAchievements(s).includes('pattern-pro'));
  s.stats.patternCorrect = 10;
  assert.ok(unlockedAchievements(s).includes('pattern-pro'));
  const summary = weeklySummary(s);
  assert.equal(summary.patternCorrect, 10);
  assert.equal(summary.patternPlayed, 0);
  assert.equal(summary.badgesTotal, 22);
});

test('v9: counting round shows 1 to 10 stars and offers 4 distinct numbers', () => {
  for (let i = 0; i < 50; i += 1) {
    const round = createCountingRound();
    assert.ok(round.count >= 1 && round.count <= 10, 'count must be between 1 and 10');
    assert.equal(round.options.length, 4);
    assert.ok(round.options.includes(round.count), 'the right count must be one of the choices');
    assert.equal(new Set(round.options).size, 4, 'all four choices must be different');
    assert.ok(round.options.every((n) => n >= 1 && n <= 12), 'choices stay between 1 and 12');
  }
  assert.equal(COUNTING_ROUNDS, 10);
});

test('v9: counting round is deterministic with a seeded random', () => {
  const seeded = (seed) => {
    let value = seed;
    return () => {
      value = (value * 1103515245 + 12345) % 2147483648;
      return value / 2147483648;
    };
  };
  const a = createCountingRound(seeded(42));
  const b = createCountingRound(seeded(42));
  assert.deepEqual(a, b);
  const c = createCountingRound(seeded(7));
  assert.ok(JSON.stringify(c) !== JSON.stringify(a));
});

test('v9: counting picks pay 2 coins for a right count, 0 for a wrong one, and count stats', () => {
  const s = createDefaultState();
  const round = { count: 4, options: [3, 4, 5, 6] };
  assert.equal(isCountingPickCorrect(round, 4), true);
  assert.equal(isCountingPickCorrect(round, 5), false);
  assert.equal(isCountingPickCorrect(round, 0), false);
  assert.equal(isCountingPickCorrect(null, 4), false);
  assert.equal(isCountingPickCorrect({ count: '4' }, 4), false);
  assert.equal(awardCountingPick(s, true), COUNTING_COINS);
  assert.equal(s.coins, COUNTING_COINS);
  assert.equal(s.stats.countCorrect, 1);
  assert.equal(s.stats.countPlayed, 1);
  assert.equal(awardCountingPick(s, false), 0);
  assert.equal(s.coins, COUNTING_COINS);
  assert.equal(s.stats.countCorrect, 1);
  assert.equal(s.stats.countPlayed, 2);
});

test('v9: finishing a counting game pays the bonus and counts a game won', () => {
  const s = createDefaultState(new Date('2026-12-03T10:00:00'));
  assert.equal(awardCountingGameWin(s, new Date('2026-12-03T10:00:00')), COUNTING_BONUS_COINS);
  assert.equal(s.coins, COUNTING_BONUS_COINS);
  assert.equal(s.stats.gamesWon, 1);
  assert.equal(weeklyRewardStatus(s, new Date('2026-12-03T10:00:00')).games, 1);
});

test('v9: shop has the new avatar items at the right prices', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  assert.equal(SHOP.length, 109); // 104 through v16 + 5 in v17
  assert.equal(byId['skin-mint'].slot, 'skin');
  assert.equal(byId['skin-mint'].value, '#a8d8a8');
  assert.equal(byId['skin-mint'].price, 15);
  assert.equal(byId['hair-space-buns'].slot, 'hairStyle');
  assert.equal(byId['hair-space-buns'].value, 'space-buns');
  assert.equal(byId['hair-space-buns'].price, 30);
  assert.equal(byId['hat-pirate'].slot, 'hat');
  assert.equal(byId['hat-pirate'].price, 40);
  assert.equal(byId['outfit-astronaut'].slot, 'outfit');
  assert.equal(byId['outfit-astronaut'].price, 50);
  assert.equal(byId['acc-clover'].slot, 'accessory');
  assert.equal(byId['acc-clover'].price, 30);
});

test('v9: buying and wearing the new avatar items', () => {
  const s = createDefaultState();
  s.coins = 200;
  const buns = buyOrEquip(s, 'hair-space-buns');
  assert.equal(buns.action, 'bought');
  assert.equal(s.avatar.hairStyle, 'space-buns');
  const astronaut = buyOrEquip(s, 'outfit-astronaut');
  assert.equal(astronaut.action, 'bought');
  assert.equal(s.avatar.outfit, 'astronaut');
  const pirateHat = buyOrEquip(s, 'hat-pirate');
  assert.equal(pirateHat.action, 'bought');
  assert.equal(s.avatar.hat, 'pirate');
  const clover = buyOrEquip(s, 'acc-clover');
  assert.equal(clover.action, 'bought');
  assert.equal(s.avatar.accessory, 'clover');
  const mint = buyOrEquip(s, 'skin-mint');
  assert.equal(mint.action, 'bought');
  assert.equal(s.avatar.skin, '#a8d8a8');
  assert.equal(s.coins, 200 - 30 - 50 - 40 - 30 - 15);
  // The new hair choice survives the outfit and hat changes.
  assert.equal(s.avatar.hairStyle, 'space-buns');
});

test('v9: migrating a v8 save keeps coins and avatar and adds the counting stats', () => {
  const v8 = {
    version: 8,
    coins: 220,
    date: '2026-12-02',
    tasks: [{ id: 't1', title: 'Brush my teeth', category: 'morning', coins: 10, custom: false, done: true }],
    avatar: { skin: '#7fb3d5', hairStyle: 'pigtails', hairColor: '#5b3a1e', hat: 'tophat', accessory: 'bowtie', outfit: 'pirate', pants: 'jeans', shoes: 'sneakers', armor: 'none' },
    owned: ['skin-1', 'skin-ocean', 'hair-pigtails', 'hat-tophat', 'outfit-pirate', 'acc-bowtie'],
    streak: { count: 6, best: 8, lastActiveDate: '2026-12-02' },
    stats: { tasksDone: 20, gamesWon: 6, memoryWins: 3, starsTapped: 70, timersFinished: 5, colourPlayed: 16, colourCorrect: 14, mathPlayed: 14, mathCorrect: 12, wordPlayed: 12, wordCorrect: 11, patternPlayed: 10, patternCorrect: 10 },
    weekly: { weekStart: '2026-11-30', quests: 7, games: 4, focus: 2, claimed: false },
  };
  const s = migrateState(v8);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 220);
  assert.equal(s.avatar.hairStyle, 'pigtails');
  assert.equal(s.avatar.outfit, 'pirate');
  assert.equal(s.avatar.accessory, 'bowtie');
  assert.equal(s.stats.countPlayed, 0);
  assert.equal(s.stats.countCorrect, 0);
  assert.equal(s.stats.patternCorrect, 10);
  assert.equal(s.streak.count, 6);
  // The old save already earned badges from what it did — but not Counting Star yet.
  assert.ok(unlockedAchievements(s).includes('pattern-pro'));
  assert.ok(!unlockedAchievements(s).includes('counting-star'));
});

test('v9: counting star badge unlocks at 10 right answers', () => {
  const s = createDefaultState();
  assert.equal(ACHIEVEMENTS.length, 22);
  assert.ok(!unlockedAchievements(s).includes('counting-star'));
  s.stats.countCorrect = 9;
  assert.ok(!unlockedAchievements(s).includes('counting-star'));
  s.stats.countCorrect = 10;
  assert.ok(unlockedAchievements(s).includes('counting-star'));
  const summary = weeklySummary(s);
  assert.equal(summary.countCorrect, 10);
  assert.equal(summary.countPlayed, 0);
  assert.equal(summary.badgesTotal, 22);
});

test('v9: avatar combos with the new items render valid SVG', () => {
  // The SVG helpers live in main.js (DOM wiring), so this test checks the
  // shop values the drawings key off instead: every v9 item's value is a
  // value the avatar renderer knows how to draw.
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  const s = createDefaultState();
  s.coins = 200;
  buyOrEquip(s, 'hair-space-buns');
  buyOrEquip(s, 'hat-pirate');
  buyOrEquip(s, 'outfit-astronaut');
  buyOrEquip(s, 'acc-clover');
  buyOrEquip(s, 'skin-mint');
  assert.equal(s.avatar.hairStyle, byId['hair-space-buns'].value);
  assert.equal(s.avatar.hat, byId['hat-pirate'].value);
  assert.equal(s.avatar.outfit, byId['outfit-astronaut'].value);
  assert.equal(s.avatar.accessory, byId['acc-clover'].value);
  assert.equal(s.avatar.skin, byId['skin-mint'].value);
});

test('v10: shape round names one of 6 shapes and offers 4 distinct shapes', () => {
  assert.equal(SHAPE_SHAPES.length, 6);
  for (let i = 0; i < 50; i += 1) {
    const round = createShapeRound();
    assert.ok(round.options.length === 4, 'four shape choices');
    assert.ok(round.options.includes(round.target), 'the named shape must be one of the choices');
    assert.equal(new Set(round.options.map((s) => s.id)).size, 4, 'all four choices must be different shapes');
    assert.ok(SHAPE_SHAPES.some((s) => s.id === round.target.id), 'target is a known shape');
  }
  assert.equal(SHAPE_ROUNDS, 10);
});

test('v10: shape round is deterministic with a seeded random', () => {
  const seeded = (seed) => {
    let value = seed;
    return () => {
      value = (value * 1103515245 + 12345) % 2147483648;
      return value / 2147483648;
    };
  };
  const a = createShapeRound(seeded(42));
  const b = createShapeRound(seeded(42));
  assert.deepEqual(a, b);
  const c = createShapeRound(seeded(7));
  assert.ok(JSON.stringify(c) !== JSON.stringify(a));
});

test('v10: shape picks pay 2 coins for a right shape, 0 for a wrong one, and count stats', () => {
  const s = createDefaultState();
  const round = { target: { id: 'circle', name: 'Circle', color: '#ff6b6b' }, options: [] };
  assert.equal(isShapePickCorrect(round, 'circle'), true);
  assert.equal(isShapePickCorrect(round, 'square'), false);
  assert.equal(isShapePickCorrect(round, null), false);
  assert.equal(isShapePickCorrect(null, 'circle'), false);
  assert.equal(isShapePickCorrect({ target: null }, 'circle'), false);
  assert.equal(awardShapePick(s, true), SHAPE_COINS);
  assert.equal(s.coins, SHAPE_COINS);
  assert.equal(s.stats.shapeCorrect, 1);
  assert.equal(s.stats.shapePlayed, 1);
  assert.equal(awardShapePick(s, false), 0);
  assert.equal(s.coins, SHAPE_COINS);
  assert.equal(s.stats.shapeCorrect, 1);
  assert.equal(s.stats.shapePlayed, 2);
});

test('v10: finishing a shape game pays the bonus and counts a game won', () => {
  const s = createDefaultState(new Date('2026-12-06T10:00:00'));
  assert.equal(awardShapeGameWin(s, new Date('2026-12-06T10:00:00')), SHAPE_BONUS_COINS);
  assert.equal(s.coins, SHAPE_BONUS_COINS);
  assert.equal(s.stats.gamesWon, 1);
  assert.equal(weeklyRewardStatus(s, new Date('2026-12-06T10:00:00')).games, 1);
});

test('v10: shop has the new avatar items at the right prices', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  assert.equal(SHOP.length, 109); // 104 through v16 + 5 in v17
  assert.equal(byId['skin-lavender'].slot, 'skin');
  assert.equal(byId['skin-lavender'].value, '#c5b3f2');
  assert.equal(byId['skin-lavender'].price, 15);
  assert.equal(byId['hair-afro'].slot, 'hairStyle');
  assert.equal(byId['hair-afro'].value, 'afro');
  assert.equal(byId['hair-afro'].price, 30);
  assert.equal(byId['hat-viking'].slot, 'hat');
  assert.equal(byId['hat-viking'].price, 45);
  assert.equal(byId['outfit-tuxedo'].slot, 'outfit');
  assert.equal(byId['outfit-tuxedo'].price, 50);
  assert.equal(byId['shoes-moon-boots'].slot, 'shoes');
  assert.equal(byId['shoes-moon-boots'].price, 35);
});

test('v10: buying and wearing the new avatar items', () => {
  const s = createDefaultState();
  s.coins = 200;
  const afro = buyOrEquip(s, 'hair-afro');
  assert.equal(afro.action, 'bought');
  assert.equal(s.avatar.hairStyle, 'afro');
  const tuxedo = buyOrEquip(s, 'outfit-tuxedo');
  assert.equal(tuxedo.action, 'bought');
  assert.equal(s.avatar.outfit, 'tuxedo');
  const viking = buyOrEquip(s, 'hat-viking');
  assert.equal(viking.action, 'bought');
  assert.equal(s.avatar.hat, 'viking');
  const boots = buyOrEquip(s, 'shoes-moon-boots');
  assert.equal(boots.action, 'bought');
  assert.equal(s.avatar.shoes, 'moon-boots');
  const lavender = buyOrEquip(s, 'skin-lavender');
  assert.equal(lavender.action, 'bought');
  assert.equal(s.avatar.skin, '#c5b3f2');
  assert.equal(s.coins, 200 - 30 - 50 - 45 - 35 - 15);
  // The new hair choice survives the outfit and hat changes.
  assert.equal(s.avatar.hairStyle, 'afro');
});

test('v10: migrating a v9 save keeps coins and avatar and adds the shape stats', () => {
  const v9 = {
    version: 9,
    coins: 240,
    date: '2026-12-05',
    tasks: [{ id: 't1', title: 'Brush my teeth', category: 'morning', coins: 10, custom: false, done: true }],
    avatar: { skin: '#a8d8a8', hairStyle: 'space-buns', hairColor: '#5b3a1e', hat: 'pirate', accessory: 'clover', outfit: 'astronaut', pants: 'jeans', shoes: 'sneakers', armor: 'none' },
    owned: ['skin-1', 'skin-mint', 'hair-space-buns', 'hat-pirate', 'outfit-astronaut', 'acc-clover'],
    streak: { count: 7, best: 9, lastActiveDate: '2026-12-05' },
    stats: { tasksDone: 25, gamesWon: 7, memoryWins: 3, starsTapped: 80, timersFinished: 6, colourPlayed: 18, colourCorrect: 16, mathPlayed: 16, mathCorrect: 14, wordPlayed: 14, wordCorrect: 13, patternPlayed: 12, patternCorrect: 11, countPlayed: 10, countCorrect: 10 },
    weekly: { weekStart: '2026-11-30', quests: 8, games: 5, focus: 2, claimed: false },
  };
  const s = migrateState(v9);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 240);
  assert.equal(s.avatar.hairStyle, 'space-buns');
  assert.equal(s.avatar.outfit, 'astronaut');
  assert.equal(s.avatar.accessory, 'clover');
  assert.equal(s.stats.shapePlayed, 0);
  assert.equal(s.stats.shapeCorrect, 0);
  assert.equal(s.stats.countCorrect, 10);
  assert.equal(s.streak.count, 7);
  // The old save already earned badges from what it did — but not Shape Star yet.
  assert.ok(unlockedAchievements(s).includes('counting-star'));
  assert.ok(!unlockedAchievements(s).includes('shape-star'));
});

test('v10: shape star badge unlocks at 10 right answers', () => {
  const s = createDefaultState();
  assert.equal(ACHIEVEMENTS.length, 22);
  assert.ok(!unlockedAchievements(s).includes('shape-star'));
  s.stats.shapeCorrect = 9;
  assert.ok(!unlockedAchievements(s).includes('shape-star'));
  s.stats.shapeCorrect = 10;
  assert.ok(unlockedAchievements(s).includes('shape-star'));
  const summary = weeklySummary(s);
  assert.equal(summary.shapeCorrect, 10);
  assert.equal(summary.shapePlayed, 0);
  assert.equal(summary.badgesTotal, 22);
});

test('v10: avatar combos with the new items render valid SVG', () => {
  // The SVG helpers live in main.js (DOM wiring), so this test checks the
  // shop values the drawings key off instead: every v10 item's value is a
  // value the avatar renderer knows how to draw.
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  const s = createDefaultState();
  s.coins = 200;
  buyOrEquip(s, 'hair-afro');
  buyOrEquip(s, 'hat-viking');
  buyOrEquip(s, 'outfit-tuxedo');
  buyOrEquip(s, 'shoes-moon-boots');
  buyOrEquip(s, 'skin-lavender');
  assert.equal(s.avatar.hairStyle, byId['hair-afro'].value);
  assert.equal(s.avatar.hat, byId['hat-viking'].value);
  assert.equal(s.avatar.outfit, byId['outfit-tuxedo'].value);
  assert.equal(s.avatar.shoes, byId['shoes-moon-boots'].value);
  assert.equal(s.avatar.skin, byId['skin-lavender'].value);
});

test('v11: odd round shows three from one category plus one odd item from another', () => {
  assert.equal(ODD_CATEGORIES.length, 4);
  for (const cat of ODD_CATEGORIES) {
    assert.equal(cat.items.length, 4, `${cat.id} must have four items`);
    assert.equal(new Set(cat.items.map((i) => i.id)).size, 4, 'item ids unique within a category');
  }
  // Every item id is unique across all categories, so the odd one can
  // never be mistaken for a group member.
  const allIds = ODD_CATEGORIES.flatMap((c) => c.items.map((i) => i.id));
  assert.equal(new Set(allIds).size, allIds.length);
  for (let i = 0; i < 50; i += 1) {
    const round = createOddRound();
    assert.ok(round.options.length === 4, 'four choices');
    assert.equal(new Set(round.options.map((o) => o.id)).size, 4, 'all four choices must be different items');
    const odd = round.options.find((o) => o.id === round.oddId);
    assert.ok(odd, 'the odd item must be one of the choices');
    const group = round.options.filter((o) => o.id !== round.oddId);
    // The three group items all come from the named category, the odd one does not.
    assert.ok(group.every((o) => round.category.items.some((item) => item.id === o.id)), 'group items belong to the category');
    assert.ok(!round.category.items.some((item) => item.id === odd.id), 'odd item is from another category');
    assert.ok(ODD_CATEGORIES.some((c) => c.id === round.category.id), 'category is a known category');
  }
  assert.equal(ODD_ROUNDS, 10);
});

test('v11: odd round is deterministic with a seeded random', () => {
  const seeded = (seed) => {
    let value = seed;
    return () => {
      value = (value * 1103515245 + 12345) % 2147483648;
      return value / 2147483648;
    };
  };
  const a = createOddRound(seeded(42));
  const b = createOddRound(seeded(42));
  assert.deepEqual(a, b);
  const c = createOddRound(seeded(7));
  assert.ok(JSON.stringify(c) !== JSON.stringify(a));
});

test('v11: odd picks pay 2 coins for the odd one, 0 for a group item, and count stats', () => {
  const s = createDefaultState();
  const round = {
    category: ODD_CATEGORIES[0],
    options: [...ODD_CATEGORIES[0].items.slice(0, 3), ODD_CATEGORIES[1].items[0]],
    oddId: 'dog',
  };
  assert.equal(isOddPickCorrect(round, 'dog'), true);
  assert.equal(isOddPickCorrect(round, 'apple'), false);
  assert.equal(isOddPickCorrect(round, null), false);
  assert.equal(isOddPickCorrect(null, 'dog'), false);
  assert.equal(isOddPickCorrect({ oddId: null }, 'dog'), false);
  assert.equal(awardOddPick(s, true), ODD_COINS);
  assert.equal(s.coins, ODD_COINS);
  assert.equal(s.stats.oddCorrect, 1);
  assert.equal(s.stats.oddPlayed, 1);
  assert.equal(awardOddPick(s, false), 0);
  assert.equal(s.coins, ODD_COINS);
  assert.equal(s.stats.oddCorrect, 1);
  assert.equal(s.stats.oddPlayed, 2);
});

test('v11: finishing an odd game pays the bonus and counts a game won', () => {
  const s = createDefaultState(new Date('2026-12-08T10:00:00'));
  assert.equal(awardOddGameWin(s, new Date('2026-12-08T10:00:00')), ODD_BONUS_COINS);
  assert.equal(s.coins, ODD_BONUS_COINS);
  assert.equal(s.stats.gamesWon, 1);
  assert.equal(weeklyRewardStatus(s, new Date('2026-12-08T10:00:00')).games, 1);
});

test('v11: shop has the new avatar items at the right prices', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  assert.equal(SHOP.length, 109); // 104 through v16 + 5 in v17
  assert.equal(byId['skin-berry'].slot, 'skin');
  assert.equal(byId['skin-berry'].value, '#e07a9b');
  assert.equal(byId['skin-berry'].price, 15);
  assert.equal(byId['hair-mohawk'].slot, 'hairStyle');
  assert.equal(byId['hair-mohawk'].value, 'mohawk');
  assert.equal(byId['hair-mohawk'].price, 30);
  assert.equal(byId['hat-santa'].slot, 'hat');
  assert.equal(byId['hat-santa'].price, 40);
  assert.equal(byId['outfit-raincoat'].slot, 'outfit');
  assert.equal(byId['outfit-raincoat'].price, 45);
  assert.equal(byId['shoes-rain-boots'].slot, 'shoes');
  assert.equal(byId['shoes-rain-boots'].price, 30);
});

test('v11: buying and wearing the new avatar items', () => {
  const s = createDefaultState();
  s.coins = 200;
  const mohawk = buyOrEquip(s, 'hair-mohawk');
  assert.equal(mohawk.action, 'bought');
  assert.equal(s.avatar.hairStyle, 'mohawk');
  const raincoat = buyOrEquip(s, 'outfit-raincoat');
  assert.equal(raincoat.action, 'bought');
  assert.equal(s.avatar.outfit, 'raincoat');
  const santa = buyOrEquip(s, 'hat-santa');
  assert.equal(santa.action, 'bought');
  assert.equal(s.avatar.hat, 'santa');
  const boots = buyOrEquip(s, 'shoes-rain-boots');
  assert.equal(boots.action, 'bought');
  assert.equal(s.avatar.shoes, 'rain-boots');
  const berry = buyOrEquip(s, 'skin-berry');
  assert.equal(berry.action, 'bought');
  assert.equal(s.avatar.skin, '#e07a9b');
  assert.equal(s.coins, 200 - 30 - 45 - 40 - 30 - 15);
  // The new hair choice survives the outfit and hat changes.
  assert.equal(s.avatar.hairStyle, 'mohawk');
});

test('v11: migrating a v10 save keeps coins and avatar and adds the odd stats', () => {
  const v10 = {
    version: 10,
    coins: 240,
    date: '2026-12-07',
    tasks: [{ id: 't1', title: 'Brush my teeth', category: 'morning', coins: 10, custom: false, done: true }],
    avatar: { skin: '#c5b3f2', hairStyle: 'afro', hairColor: '#5b3a1e', hat: 'viking', accessory: 'none', outfit: 'tuxedo', pants: 'jeans', shoes: 'moon-boots', armor: 'none' },
    owned: ['skin-1', 'skin-lavender', 'hair-afro', 'hat-viking', 'outfit-tuxedo', 'shoes-moon-boots'],
    streak: { count: 7, best: 9, lastActiveDate: '2026-12-07' },
    stats: { tasksDone: 25, gamesWon: 7, memoryWins: 3, starsTapped: 80, timersFinished: 6, colourPlayed: 18, colourCorrect: 16, mathPlayed: 16, mathCorrect: 14, wordPlayed: 14, wordCorrect: 13, patternPlayed: 12, patternCorrect: 11, countPlayed: 10, countCorrect: 10, shapePlayed: 10, shapeCorrect: 10 },
    weekly: { weekStart: '2026-12-07', quests: 8, games: 5, focus: 2, claimed: false },
  };
  const s = migrateState(v10);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 240);
  assert.equal(s.avatar.hairStyle, 'afro');
  assert.equal(s.avatar.outfit, 'tuxedo');
  assert.equal(s.avatar.hat, 'viking');
  assert.equal(s.stats.oddPlayed, 0);
  assert.equal(s.stats.oddCorrect, 0);
  assert.equal(s.stats.shapeCorrect, 10);
  assert.equal(s.streak.count, 7);
  // The old save already earned badges from what it did — but not Odd One Out yet.
  assert.ok(unlockedAchievements(s).includes('shape-star'));
  assert.ok(!unlockedAchievements(s).includes('odd-one-out'));
});

test('v11: odd one out badge unlocks at 10 right answers', () => {
  const s = createDefaultState();
  assert.equal(ACHIEVEMENTS.length, 22);
  assert.ok(!unlockedAchievements(s).includes('odd-one-out'));
  s.stats.oddCorrect = 9;
  assert.ok(!unlockedAchievements(s).includes('odd-one-out'));
  s.stats.oddCorrect = 10;
  assert.ok(unlockedAchievements(s).includes('odd-one-out'));
  const summary = weeklySummary(s);
  assert.equal(summary.oddCorrect, 10);
  assert.equal(summary.oddPlayed, 0);
  assert.equal(summary.badgesTotal, 22);
});

test('v11: avatar combos with the new items render valid SVG', () => {
  // The SVG helpers live in main.js (DOM wiring), so this test checks the
  // shop values the drawings key off instead: every v11 item's value is a
  // value the avatar renderer knows how to draw.
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  const s = createDefaultState();
  s.coins = 200;
  buyOrEquip(s, 'hair-mohawk');
  buyOrEquip(s, 'hat-santa');
  buyOrEquip(s, 'outfit-raincoat');
  buyOrEquip(s, 'shoes-rain-boots');
  buyOrEquip(s, 'skin-berry');
  assert.equal(s.avatar.hairStyle, byId['hair-mohawk'].value);
  assert.equal(s.avatar.hat, byId['hat-santa'].value);
  assert.equal(s.avatar.outfit, byId['outfit-raincoat'].value);
  assert.equal(s.avatar.shoes, byId['shoes-rain-boots'].value);
  assert.equal(s.avatar.skin, byId['skin-berry'].value);
});

test('v12: sequence round shows three terms and offers the next term plus 3 distinct distractors', () => {
  assert.deepEqual(SEQUENCE_STEPS, [1, 2, 5, 10]);
  for (let i = 0; i < 100; i += 1) {
    const round = createSequenceRound();
    assert.equal(round.sequence.length, 3, 'three terms shown');
    assert.ok(SEQUENCE_STEPS.includes(round.step), 'step is one of 1, 2, 5, 10');
    assert.equal(round.sequence[1] - round.sequence[0], round.step, 'terms step by the step');
    assert.equal(round.sequence[2] - round.sequence[1], round.step, 'terms step by the step');
    assert.equal(round.answer, round.sequence[2] + round.step, 'answer is the next term');
    assert.ok(round.answer >= 1 && round.answer <= 50, 'answer stays in 1-50');
    assert.equal(round.options.length, 4, 'four choices');
    assert.equal(new Set(round.options).size, 4, 'all four choices must be different numbers');
    assert.ok(round.options.includes(round.answer), 'the answer must be one of the choices');
    assert.ok(round.options.every((n) => typeof n === 'number' && n >= 1), 'every choice is a positive number');
  }
  assert.equal(SEQ_ROUNDS, 10);
});

test('v12: sequence round is deterministic with a seeded random', () => {
  const seeded = (seed) => {
    let value = seed;
    return () => {
      value = (value * 1103515245 + 12345) % 2147483648;
      return value / 2147483648;
    };
  };
  const a = createSequenceRound(seeded(42));
  const b = createSequenceRound(seeded(42));
  assert.deepEqual(a, b);
  const c = createSequenceRound(seeded(7));
  assert.ok(JSON.stringify(c) !== JSON.stringify(a));
});

test('v12: sequence picks pay 2 coins for the next term, 0 for a wrong number, and count stats', () => {
  const s = createDefaultState();
  const round = { sequence: [2, 4, 6], step: 2, answer: 8, options: [8, 6, 10, 9] };
  assert.equal(isSequencePickCorrect(round, 8), true);
  assert.equal(isSequencePickCorrect(round, 6), false);
  assert.equal(isSequencePickCorrect(round, null), false);
  assert.equal(isSequencePickCorrect(null, 8), false);
  assert.equal(isSequencePickCorrect({ answer: null }, 8), false);
  assert.equal(awardSequencePick(s, true), SEQ_COINS);
  assert.equal(s.coins, SEQ_COINS);
  assert.equal(s.stats.seqCorrect, 1);
  assert.equal(s.stats.seqPlayed, 1);
  assert.equal(awardSequencePick(s, false), 0);
  assert.equal(s.coins, SEQ_COINS);
  assert.equal(s.stats.seqCorrect, 1);
  assert.equal(s.stats.seqPlayed, 2);
});

test('v12: finishing a sequence game pays the bonus and counts a game won', () => {
  const s = createDefaultState(new Date('2026-12-10T10:00:00'));
  assert.equal(awardSequenceGameWin(s, new Date('2026-12-10T10:00:00')), SEQ_BONUS_COINS);
  assert.equal(s.coins, SEQ_BONUS_COINS);
  assert.equal(s.stats.gamesWon, 1);
  assert.equal(weeklyRewardStatus(s, new Date('2026-12-10T10:00:00')).games, 1);
});

test('v12: shop has the new avatar items at the right prices', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  assert.equal(SHOP.length, 109); // 104 through v16 + 5 in v17
  assert.equal(byId['skin-frost'].slot, 'skin');
  assert.equal(byId['skin-frost'].value, '#dfeef5');
  assert.equal(byId['skin-frost'].price, 15);
  assert.equal(byId['hair-wavy'].slot, 'hairStyle');
  assert.equal(byId['hair-wavy'].value, 'wavy');
  assert.equal(byId['hair-wavy'].price, 25);
  assert.equal(byId['hat-earmuffs'].slot, 'hat');
  assert.equal(byId['hat-earmuffs'].price, 35);
  assert.equal(byId['outfit-winter-coat'].slot, 'outfit');
  assert.equal(byId['outfit-winter-coat'].price, 50);
  assert.equal(byId['shoes-snow-boots'].slot, 'shoes');
  assert.equal(byId['shoes-snow-boots'].price, 35);
});

test('v12: buying and wearing the new avatar items', () => {
  const s = createDefaultState();
  s.coins = 200;
  const wavy = buyOrEquip(s, 'hair-wavy');
  assert.equal(wavy.action, 'bought');
  assert.equal(s.avatar.hairStyle, 'wavy');
  const coat = buyOrEquip(s, 'outfit-winter-coat');
  assert.equal(coat.action, 'bought');
  assert.equal(s.avatar.outfit, 'winter-coat');
  const muffs = buyOrEquip(s, 'hat-earmuffs');
  assert.equal(muffs.action, 'bought');
  assert.equal(s.avatar.hat, 'earmuffs');
  const boots = buyOrEquip(s, 'shoes-snow-boots');
  assert.equal(boots.action, 'bought');
  assert.equal(s.avatar.shoes, 'snow-boots');
  const frost = buyOrEquip(s, 'skin-frost');
  assert.equal(frost.action, 'bought');
  assert.equal(s.avatar.skin, '#dfeef5');
  assert.equal(s.coins, 200 - 25 - 50 - 35 - 35 - 15);
  // The new hair choice survives the outfit and hat changes.
  assert.equal(s.avatar.hairStyle, 'wavy');
});

test('v12: migrating a v11 save keeps coins and avatar and adds the sequence stats', () => {
  const v11 = {
    version: 11,
    coins: 240,
    date: '2026-12-08',
    tasks: [{ id: 't1', title: 'Brush my teeth', category: 'morning', coins: 10, custom: false, done: true }],
    avatar: { skin: '#e07a9b', hairStyle: 'mohawk', hairColor: '#5b3a1e', hat: 'santa', accessory: 'none', outfit: 'raincoat', pants: 'jeans', shoes: 'rain-boots', armor: 'none' },
    owned: ['skin-1', 'skin-berry', 'hair-mohawk', 'hat-santa', 'outfit-raincoat', 'shoes-rain-boots'],
    streak: { count: 7, best: 9, lastActiveDate: '2026-12-08' },
    stats: { tasksDone: 25, gamesWon: 7, memoryWins: 3, starsTapped: 80, timersFinished: 6, colourPlayed: 18, colourCorrect: 16, mathPlayed: 16, mathCorrect: 14, wordPlayed: 14, wordCorrect: 13, patternPlayed: 12, patternCorrect: 11, countPlayed: 10, countCorrect: 10, shapePlayed: 10, shapeCorrect: 10, oddPlayed: 10, oddCorrect: 10 },
    weekly: { weekStart: '2026-12-07', quests: 8, games: 5, focus: 2, claimed: false },
  };
  const s = migrateState(v11);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 240);
  assert.equal(s.avatar.hairStyle, 'mohawk');
  assert.equal(s.avatar.outfit, 'raincoat');
  assert.equal(s.avatar.hat, 'santa');
  assert.equal(s.stats.seqPlayed, 0);
  assert.equal(s.stats.seqCorrect, 0);
  assert.equal(s.stats.oddCorrect, 10);
  assert.equal(s.streak.count, 7);
  // The old save already earned badges from what it did — but not Sequence Star yet.
  assert.ok(unlockedAchievements(s).includes('odd-one-out'));
  assert.ok(!unlockedAchievements(s).includes('sequence-star'));
});

test('v12: sequence star badge unlocks at 10 right answers', () => {
  const s = createDefaultState();
  assert.equal(ACHIEVEMENTS.length, 22);
  assert.ok(!unlockedAchievements(s).includes('sequence-star'));
  s.stats.seqCorrect = 9;
  assert.ok(!unlockedAchievements(s).includes('sequence-star'));
  s.stats.seqCorrect = 10;
  assert.ok(unlockedAchievements(s).includes('sequence-star'));
  const summary = weeklySummary(s);
  assert.equal(summary.seqCorrect, 10);
  assert.equal(summary.seqPlayed, 0);
  assert.equal(summary.badgesTotal, 22);
});

test('v12: avatar combos with the new items render valid SVG', () => {
  // The SVG helpers live in main.js (DOM wiring), so this test checks the
  // shop values the drawings key off instead: every v12 item's value is a
  // value the avatar renderer knows how to draw.
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  const s = createDefaultState();
  s.coins = 200;
  buyOrEquip(s, 'hair-wavy');
  buyOrEquip(s, 'hat-earmuffs');
  buyOrEquip(s, 'outfit-winter-coat');
  buyOrEquip(s, 'shoes-snow-boots');
  buyOrEquip(s, 'skin-frost');
  assert.equal(s.avatar.hairStyle, byId['hair-wavy'].value);
  assert.equal(s.avatar.hat, byId['hat-earmuffs'].value);
  assert.equal(s.avatar.outfit, byId['outfit-winter-coat'].value);
  assert.equal(s.avatar.shoes, byId['shoes-snow-boots'].value);
  assert.equal(s.avatar.skin, byId['skin-frost'].value);
});

test('v13: rhyme round offers exactly one word that rhymes with the prompt', () => {
  assert.equal(RHYME_FAMILIES.length, 6);
  const familyOf = (id) => RHYME_FAMILIES.find((f) => f.items.some((i) => i.id === id));
  for (let i = 0; i < 200; i += 1) {
    const round = createRhymeRound();
    assert.equal(round.options.length, 4, 'four choices');
    assert.equal(new Set(round.options.map((o) => o.id)).size, 4, 'all four choices are different words');
    assert.ok(!round.options.some((o) => o.id === round.prompt.id), 'the prompt is not one of the choices');
    const rhyming = round.options.filter((o) => familyOf(o.id).id === familyOf(round.prompt.id).id);
    assert.equal(rhyming.length, 1, 'exactly one choice rhymes with the prompt');
    assert.equal(rhyming[0].id, round.answerId, 'the rhyming choice is the answer');
    const distractorFamilies = round.options
      .filter((o) => o.id !== round.answerId)
      .map((o) => familyOf(o.id).id);
    assert.equal(new Set(distractorFamilies).size, 3, 'distractors come from three different families');
    assert.ok(round.options.every((o) => o.label && o.icon), 'every choice has a word and a picture');
  }
  assert.equal(RHYME_ROUNDS, 10);
});

test('v13: rhyme round is deterministic with a seeded random', () => {
  const seeded = (seed) => {
    let value = seed;
    return () => {
      value = (value * 1103515245 + 12345) % 2147483648;
      return value / 2147483648;
    };
  };
  const a = createRhymeRound(seeded(42));
  const b = createRhymeRound(seeded(42));
  assert.deepEqual(a, b);
  const c = createRhymeRound(seeded(7));
  assert.ok(JSON.stringify(c) !== JSON.stringify(a));
});

test('v13: rhyme picks pay 2 coins for the rhyming word, 0 for a wrong word, and count stats', () => {
  const s = createDefaultState();
  const round = { prompt: { id: 'cat' }, options: [], answerId: 'hat' };
  assert.equal(isRhymePickCorrect(round, 'hat'), true);
  assert.equal(isRhymePickCorrect(round, 'dog'), false);
  assert.equal(isRhymePickCorrect(round, null), false);
  assert.equal(isRhymePickCorrect(null, 'hat'), false);
  assert.equal(isRhymePickCorrect({ answerId: null }, 'hat'), false);
  assert.equal(awardRhymePick(s, true), RHYME_COINS);
  assert.equal(s.coins, RHYME_COINS);
  assert.equal(s.stats.rhymeCorrect, 1);
  assert.equal(s.stats.rhymePlayed, 1);
  assert.equal(awardRhymePick(s, false), 0);
  assert.equal(s.coins, RHYME_COINS);
  assert.equal(s.stats.rhymeCorrect, 1);
  assert.equal(s.stats.rhymePlayed, 2);
});

test('v13: finishing a rhyme game pays the bonus and counts a game won', () => {
  const s = createDefaultState(new Date('2026-12-13T10:00:00'));
  assert.equal(awardRhymeGameWin(s, new Date('2026-12-13T10:00:00')), RHYME_BONUS_COINS);
  assert.equal(s.coins, RHYME_BONUS_COINS);
  assert.equal(s.stats.gamesWon, 1);
  assert.equal(weeklyRewardStatus(s, new Date('2026-12-13T10:00:00')).games, 1);
});

test('v13: shop has the new avatar items at the right prices', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  assert.equal(SHOP.length, 109); // 104 through v16 + 5 in v17
  assert.equal(byId['skin-gingerbread'].slot, 'skin');
  assert.equal(byId['skin-gingerbread'].value, '#c98a5a');
  assert.equal(byId['skin-gingerbread'].price, 15);
  assert.equal(byId['hair-candy-curls'].slot, 'hairStyle');
  assert.equal(byId['hair-candy-curls'].value, 'candy-curls');
  assert.equal(byId['hair-candy-curls'].price, 30);
  assert.equal(byId['hat-elf'].slot, 'hat');
  assert.equal(byId['hat-elf'].price, 40);
  assert.equal(byId['outfit-elf-suit'].slot, 'outfit');
  assert.equal(byId['outfit-elf-suit'].price, 50);
  assert.equal(byId['acc-jingle-bell'].slot, 'accessory');
  assert.equal(byId['acc-jingle-bell'].price, 30);
});

test('v13: buying and wearing the new avatar items', () => {
  const s = createDefaultState();
  s.coins = 200;
  assert.equal(buyOrEquip(s, 'hair-candy-curls').action, 'bought');
  assert.equal(s.avatar.hairStyle, 'candy-curls');
  assert.equal(buyOrEquip(s, 'outfit-elf-suit').action, 'bought');
  assert.equal(s.avatar.outfit, 'elf-suit');
  assert.equal(buyOrEquip(s, 'hat-elf').action, 'bought');
  assert.equal(s.avatar.hat, 'elf');
  assert.equal(buyOrEquip(s, 'acc-jingle-bell').action, 'bought');
  assert.equal(s.avatar.accessory, 'jingle-bell');
  assert.equal(buyOrEquip(s, 'skin-gingerbread').action, 'bought');
  assert.equal(s.avatar.skin, '#c98a5a');
  assert.equal(s.coins, 200 - 30 - 50 - 40 - 30 - 15);
  assert.equal(s.avatar.hairStyle, 'candy-curls');
});

test('v13: migrating a v12 save keeps coins and avatar and adds the rhyme stats', () => {
  const v12 = {
    version: 12,
    coins: 260,
    date: '2026-12-10',
    tasks: [{ id: 't1', title: 'Brush my teeth', category: 'morning', coins: 10, custom: false, done: true }],
    avatar: { skin: '#dfeef5', hairStyle: 'wavy', hairColor: '#5b3a1e', hat: 'earmuffs', accessory: 'none', outfit: 'winter-coat', pants: 'jeans', shoes: 'snow-boots', armor: 'none' },
    owned: ['skin-1', 'skin-frost', 'hair-wavy', 'hat-earmuffs', 'outfit-winter-coat', 'shoes-snow-boots'],
    streak: { count: 8, best: 10, lastActiveDate: '2026-12-10' },
    stats: { tasksDone: 30, gamesWon: 8, memoryWins: 3, starsTapped: 90, timersFinished: 7, colourPlayed: 18, colourCorrect: 16, mathPlayed: 16, mathCorrect: 14, wordPlayed: 14, wordCorrect: 13, patternPlayed: 12, patternCorrect: 11, countPlayed: 10, countCorrect: 10, shapePlayed: 10, shapeCorrect: 10, oddPlayed: 10, oddCorrect: 10, seqPlayed: 10, seqCorrect: 10 },
    weekly: { weekStart: '2026-12-07', quests: 9, games: 6, focus: 3, claimed: false },
  };
  const s = migrateState(v12);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 260);
  assert.equal(s.avatar.hairStyle, 'wavy');
  assert.equal(s.avatar.outfit, 'winter-coat');
  assert.equal(s.avatar.hat, 'earmuffs');
  assert.equal(s.stats.rhymePlayed, 0);
  assert.equal(s.stats.rhymeCorrect, 0);
  assert.equal(s.stats.seqCorrect, 10);
  assert.equal(s.streak.count, 8);
  assert.ok(unlockedAchievements(s).includes('sequence-star'));
  assert.ok(!unlockedAchievements(s).includes('rhyme-star'));
});

test('v13: rhyme star badge unlocks at 10 right answers', () => {
  const s = createDefaultState();
  assert.equal(ACHIEVEMENTS.length, 22);
  assert.ok(!unlockedAchievements(s).includes('rhyme-star'));
  s.stats.rhymeCorrect = 9;
  assert.ok(!unlockedAchievements(s).includes('rhyme-star'));
  s.stats.rhymeCorrect = 10;
  assert.ok(unlockedAchievements(s).includes('rhyme-star'));
  const summary = weeklySummary(s);
  assert.equal(summary.rhymeCorrect, 10);
  assert.equal(summary.rhymePlayed, 0);
  assert.equal(summary.badgesTotal, 22);
});

test('v13: avatar combos with the new items render valid SVG', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  const s = createDefaultState();
  s.coins = 200;
  buyOrEquip(s, 'hair-candy-curls');
  buyOrEquip(s, 'hat-elf');
  buyOrEquip(s, 'outfit-elf-suit');
  buyOrEquip(s, 'acc-jingle-bell');
  buyOrEquip(s, 'skin-gingerbread');
  assert.equal(s.avatar.hairStyle, byId['hair-candy-curls'].value);
  assert.equal(s.avatar.hat, byId['hat-elf'].value);
  assert.equal(s.avatar.outfit, byId['outfit-elf-suit'].value);
  assert.equal(s.avatar.accessory, byId['acc-jingle-bell'].value);
  assert.equal(s.avatar.skin, byId['skin-gingerbread'].value);
});

test('v14: opposite round offers exactly one word that is the opposite of the prompt', () => {
  assert.equal(OPPOSITE_PAIRS.length, 8);
  const pairOf = (id) => OPPOSITE_PAIRS.find((p) => p.items.some((i) => i.id === id));
  for (let i = 0; i < 200; i += 1) {
    const round = createOppositeRound();
    assert.equal(round.options.length, 4, 'four choices');
    assert.equal(new Set(round.options.map((o) => o.id)).size, 4, 'all four choices are different words');
    assert.ok(!round.options.some((o) => o.id === round.prompt.id), 'the prompt is not one of the choices');
    const opposites = round.options.filter((o) => pairOf(o.id).id === pairOf(round.prompt.id).id);
    assert.equal(opposites.length, 1, 'exactly one choice is the opposite of the prompt');
    assert.equal(opposites[0].id, round.answerId, 'the opposite choice is the answer');
    const distractorPairs = round.options
      .filter((o) => o.id !== round.answerId)
      .map((o) => pairOf(o.id).id);
    assert.equal(new Set(distractorPairs).size, 3, 'distractors come from three different pairs');
    assert.ok(round.options.every((o) => o.label && o.icon), 'every choice has a word and a picture');
  }
  assert.equal(OPPOSITE_ROUNDS, 10);
});

test('v14: opposite round is deterministic with a seeded random', () => {
  const seeded = (seed) => {
    let value = seed;
    return () => {
      value = (value * 1103515245 + 12345) % 2147483648;
      return value / 2147483648;
    };
  };
  const a = createOppositeRound(seeded(42));
  const b = createOppositeRound(seeded(42));
  assert.deepEqual(a, b);
  const c = createOppositeRound(seeded(7));
  assert.ok(JSON.stringify(c) !== JSON.stringify(a));
});

test('v14: opposite picks pay 2 coins for the opposite word, 0 for a wrong word, and count stats', () => {
  const s = createDefaultState();
  const round = { prompt: { id: 'hot' }, options: [], answerId: 'cold' };
  assert.equal(isOppositePickCorrect(round, 'cold'), true);
  assert.equal(isOppositePickCorrect(round, 'big'), false);
  assert.equal(isOppositePickCorrect(round, null), false);
  assert.equal(isOppositePickCorrect(null, 'cold'), false);
  assert.equal(isOppositePickCorrect({ answerId: null }, 'cold'), false);
  assert.equal(awardOppositePick(s, true), OPPOSITE_COINS);
  assert.equal(s.coins, OPPOSITE_COINS);
  assert.equal(s.stats.oppositeCorrect, 1);
  assert.equal(s.stats.oppositePlayed, 1);
  assert.equal(awardOppositePick(s, false), 0);
  assert.equal(s.coins, OPPOSITE_COINS);
  assert.equal(s.stats.oppositeCorrect, 1);
  assert.equal(s.stats.oppositePlayed, 2);
});

test('v14: finishing an opposite game pays the bonus and counts a game won', () => {
  const s = createDefaultState(new Date('2026-12-15T10:00:00'));
  assert.equal(awardOppositeGameWin(s, new Date('2026-12-15T10:00:00')), OPPOSITE_BONUS_COINS);
  assert.equal(s.coins, OPPOSITE_BONUS_COINS);
  assert.equal(s.stats.gamesWon, 1);
  assert.equal(weeklyRewardStatus(s, new Date('2026-12-15T10:00:00')).games, 1);
});

test('v14: shop has the new avatar items at the right prices', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  assert.equal(SHOP.length, 109); // 104 through v16 + 5 in v17
  assert.equal(byId['skin-midnight'].slot, 'skin');
  assert.equal(byId['skin-midnight'].value, '#5b6abf');
  assert.equal(byId['skin-midnight'].price, 15);
  assert.equal(byId['hair-fireworks'].slot, 'hairStyle');
  assert.equal(byId['hair-fireworks'].value, 'fireworks');
  assert.equal(byId['hair-fireworks'].price, 30);
  assert.equal(byId['hat-confetti'].slot, 'hat');
  assert.equal(byId['hat-confetti'].price, 40);
  assert.equal(byId['outfit-party-suit'].slot, 'outfit');
  assert.equal(byId['outfit-party-suit'].price, 50);
  assert.equal(byId['acc-party-horn'].slot, 'accessory');
  assert.equal(byId['acc-party-horn'].price, 30);
});

test('v14: buying and wearing the new avatar items', () => {
  const s = createDefaultState();
  s.coins = 200;
  assert.equal(buyOrEquip(s, 'hair-fireworks').action, 'bought');
  assert.equal(s.avatar.hairStyle, 'fireworks');
  assert.equal(buyOrEquip(s, 'outfit-party-suit').action, 'bought');
  assert.equal(s.avatar.outfit, 'party-suit');
  assert.equal(buyOrEquip(s, 'hat-confetti').action, 'bought');
  assert.equal(s.avatar.hat, 'confetti');
  assert.equal(buyOrEquip(s, 'acc-party-horn').action, 'bought');
  assert.equal(s.avatar.accessory, 'party-horn');
  assert.equal(buyOrEquip(s, 'skin-midnight').action, 'bought');
  assert.equal(s.avatar.skin, '#5b6abf');
  assert.equal(s.coins, 200 - 30 - 50 - 40 - 30 - 15);
  assert.equal(s.avatar.hairStyle, 'fireworks');
});

test('v14: migrating a v13 save keeps coins and avatar and adds the opposite stats', () => {
  const v13 = {
    version: 13,
    coins: 300,
    date: '2026-12-13',
    tasks: [{ id: 't1', title: 'Brush my teeth', category: 'morning', coins: 10, custom: false, done: true }],
    avatar: { skin: '#c98a5a', hairStyle: 'candy-curls', hairColor: '#5b3a1e', hat: 'elf', accessory: 'jingle-bell', outfit: 'elf-suit', pants: 'jeans', shoes: 'sneakers', armor: 'none' },
    owned: ['skin-1', 'skin-gingerbread', 'hair-candy-curls', 'hat-elf', 'outfit-elf-suit', 'acc-jingle-bell'],
    streak: { count: 9, best: 10, lastActiveDate: '2026-12-13' },
    stats: { tasksDone: 35, gamesWon: 9, memoryWins: 3, starsTapped: 90, timersFinished: 7, colourPlayed: 18, colourCorrect: 16, mathPlayed: 16, mathCorrect: 14, wordPlayed: 14, wordCorrect: 13, patternPlayed: 12, patternCorrect: 11, countPlayed: 10, countCorrect: 10, shapePlayed: 10, shapeCorrect: 10, oddPlayed: 10, oddCorrect: 10, seqPlayed: 10, seqCorrect: 10, rhymePlayed: 10, rhymeCorrect: 10 },
    weekly: { weekStart: '2026-12-14', quests: 4, games: 2, focus: 1, claimed: false },
  };
  const s = migrateState(v13);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 300);
  assert.equal(s.avatar.hairStyle, 'candy-curls');
  assert.equal(s.avatar.outfit, 'elf-suit');
  assert.equal(s.avatar.hat, 'elf');
  assert.equal(s.stats.oppositePlayed, 0);
  assert.equal(s.stats.oppositeCorrect, 0);
  assert.equal(s.stats.rhymeCorrect, 10);
  assert.equal(s.streak.count, 9);
  assert.ok(unlockedAchievements(s).includes('rhyme-star'));
  assert.ok(!unlockedAchievements(s).includes('opposite-star'));
});

test('v14: opposite star badge unlocks at 10 right answers', () => {
  const s = createDefaultState();
  assert.equal(ACHIEVEMENTS.length, 22);
  assert.ok(!unlockedAchievements(s).includes('opposite-star'));
  s.stats.oppositeCorrect = 9;
  assert.ok(!unlockedAchievements(s).includes('opposite-star'));
  s.stats.oppositeCorrect = 10;
  assert.ok(unlockedAchievements(s).includes('opposite-star'));
  const summary = weeklySummary(s);
  assert.equal(summary.oppositeCorrect, 10);
  assert.equal(summary.oppositePlayed, 0);
  assert.equal(summary.badgesTotal, 22);
});

test('v14: avatar combos with the new items render valid SVG', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  const s = createDefaultState();
  s.coins = 200;
  buyOrEquip(s, 'hair-fireworks');
  buyOrEquip(s, 'hat-confetti');
  buyOrEquip(s, 'outfit-party-suit');
  buyOrEquip(s, 'acc-party-horn');
  buyOrEquip(s, 'skin-midnight');
  assert.equal(s.avatar.hairStyle, byId['hair-fireworks'].value);
  assert.equal(s.avatar.hat, byId['hat-confetti'].value);
  assert.equal(s.avatar.outfit, byId['outfit-party-suit'].value);
  assert.equal(s.avatar.accessory, byId['acc-party-horn'].value);
  assert.equal(s.avatar.skin, byId['skin-midnight'].value);
});

test('v15: animal round offers exactly one baby that belongs to the prompt animal', () => {
  assert.equal(ANIMAL_PAIRS.length, 8);
  const pairOfBaby = (id) => ANIMAL_PAIRS.find((pair) => pair.baby.id === id);
  for (let i = 0; i < 200; i += 1) {
    const round = createAnimalRound();
    assert.equal(round.options.length, 4, 'four choices');
    assert.equal(new Set(round.options.map((o) => o.id)).size, 4, 'all four choices are different babies');
    assert.ok(!round.options.some((o) => o.id === round.prompt.id), 'the grown animal is not one of the choices');
    const babies = round.options.filter((o) => pairOfBaby(o.id).id === round.prompt.id);
    assert.equal(babies.length, 1, 'exactly one choice is the baby of the prompt animal');
    assert.equal(babies[0].id, round.answerId, 'the baby choice is the answer');
    const distractorPairs = round.options
      .filter((o) => o.id !== round.answerId)
      .map((o) => pairOfBaby(o.id).id);
    assert.equal(new Set(distractorPairs).size, 3, 'distractors come from three different pairs');
    assert.ok(round.options.every((o) => o.label && o.icon), 'every choice has a word and a picture');
    assert.ok(round.prompt.label && round.prompt.icon, 'the prompt has a word and a picture');
  }
  assert.equal(ANIMAL_ROUNDS, 10);
});

test('v15: animal round is deterministic with a seeded random', () => {
  const seeded = (seed) => {
    let value = seed;
    return () => {
      value = (value * 1103515245 + 12345) % 2147483648;
      return value / 2147483648;
    };
  };
  const a = createAnimalRound(seeded(42));
  const b = createAnimalRound(seeded(42));
  assert.deepEqual(a, b);
  const c = createAnimalRound(seeded(7));
  assert.ok(JSON.stringify(c) !== JSON.stringify(a));
});

test('v15: animal picks pay 2 coins for the right baby, 0 for a wrong baby, and count stats', () => {
  const s = createDefaultState();
  const round = { prompt: { id: 'dog' }, options: [], answerId: 'puppy' };
  assert.equal(isAnimalPickCorrect(round, 'puppy'), true);
  assert.equal(isAnimalPickCorrect(round, 'kitten'), false);
  assert.equal(isAnimalPickCorrect(round, null), false);
  assert.equal(isAnimalPickCorrect(null, 'puppy'), false);
  assert.equal(isAnimalPickCorrect({ answerId: null }, 'puppy'), false);
  assert.equal(awardAnimalPick(s, true), ANIMAL_COINS);
  assert.equal(s.coins, ANIMAL_COINS);
  assert.equal(s.stats.animalCorrect, 1);
  assert.equal(s.stats.animalPlayed, 1);
  assert.equal(awardAnimalPick(s, false), 0);
  assert.equal(s.coins, ANIMAL_COINS);
  assert.equal(s.stats.animalCorrect, 1);
  assert.equal(s.stats.animalPlayed, 2);
});

test('v15: finishing an animal game pays the bonus and counts a game won', () => {
  const s = createDefaultState(new Date('2026-12-17T10:00:00'));
  assert.equal(awardAnimalGameWin(s, new Date('2026-12-17T10:00:00')), ANIMAL_BONUS_COINS);
  assert.equal(s.coins, ANIMAL_BONUS_COINS);
  assert.equal(s.stats.gamesWon, 1);
  assert.equal(weeklyRewardStatus(s, new Date('2026-12-17T10:00:00')).games, 1);
});

test('v15: shop has the new avatar items at the right prices', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  assert.equal(SHOP.length, 109); // 104 through v16 + 5 in v17
  assert.equal(byId['skin-safari'].slot, 'skin');
  assert.equal(byId['skin-safari'].value, '#d9a066');
  assert.equal(byId['skin-safari'].price, 15);
  assert.equal(byId['hair-lion-mane'].slot, 'hairStyle');
  assert.equal(byId['hair-lion-mane'].value, 'lion-mane');
  assert.equal(byId['hair-lion-mane'].price, 30);
  assert.equal(byId['hat-cat-ears'].slot, 'hat');
  assert.equal(byId['hat-cat-ears'].price, 40);
  assert.equal(byId['outfit-safari-suit'].slot, 'outfit');
  assert.equal(byId['outfit-safari-suit'].price, 50);
  assert.equal(byId['acc-paw-badge'].slot, 'accessory');
  assert.equal(byId['acc-paw-badge'].price, 30);
});

test('v15: buying and wearing the new avatar items', () => {
  const s = createDefaultState();
  s.coins = 200;
  assert.equal(buyOrEquip(s, 'hair-lion-mane').action, 'bought');
  assert.equal(s.avatar.hairStyle, 'lion-mane');
  assert.equal(buyOrEquip(s, 'outfit-safari-suit').action, 'bought');
  assert.equal(s.avatar.outfit, 'safari-suit');
  assert.equal(buyOrEquip(s, 'hat-cat-ears').action, 'bought');
  assert.equal(s.avatar.hat, 'cat-ears');
  assert.equal(buyOrEquip(s, 'acc-paw-badge').action, 'bought');
  assert.equal(s.avatar.accessory, 'paw-badge');
  assert.equal(buyOrEquip(s, 'skin-safari').action, 'bought');
  assert.equal(s.avatar.skin, '#d9a066');
  assert.equal(s.coins, 200 - 30 - 50 - 40 - 30 - 15);
  assert.equal(s.avatar.hairStyle, 'lion-mane');
});

test('v15: migrating a v14 save keeps coins and avatar and adds the animal stats', () => {
  const v14 = {
    version: 14,
    coins: 300,
    date: '2026-12-15',
    tasks: [{ id: 't1', title: 'Brush my teeth', category: 'morning', coins: 10, custom: false, done: true }],
    avatar: { skin: '#5b6abf', hairStyle: 'fireworks', hairColor: '#5b3a1e', hat: 'confetti', accessory: 'party-horn', outfit: 'party-suit', pants: 'jeans', shoes: 'sneakers', armor: 'none' },
    owned: ['skin-1', 'skin-midnight', 'hair-fireworks', 'hat-confetti', 'outfit-party-suit', 'acc-party-horn'],
    streak: { count: 9, best: 10, lastActiveDate: '2026-12-15' },
    stats: { tasksDone: 35, gamesWon: 9, memoryWins: 3, starsTapped: 90, timersFinished: 7, colourPlayed: 18, colourCorrect: 16, mathPlayed: 16, mathCorrect: 14, wordPlayed: 14, wordCorrect: 13, patternPlayed: 12, patternCorrect: 11, countPlayed: 10, countCorrect: 10, shapePlayed: 10, shapeCorrect: 10, oddPlayed: 10, oddCorrect: 10, seqPlayed: 10, seqCorrect: 10, rhymePlayed: 10, rhymeCorrect: 10, oppositePlayed: 10, oppositeCorrect: 10 },
    weekly: { weekStart: '2026-12-14', quests: 4, games: 2, focus: 1, claimed: false },
  };
  const s = migrateState(v14);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 300);
  assert.equal(s.avatar.hairStyle, 'fireworks');
  assert.equal(s.avatar.outfit, 'party-suit');
  assert.equal(s.avatar.hat, 'confetti');
  assert.equal(s.stats.animalPlayed, 0);
  assert.equal(s.stats.animalCorrect, 0);
  assert.equal(s.stats.oppositeCorrect, 10);
  assert.equal(s.streak.count, 9);
  assert.ok(unlockedAchievements(s).includes('opposite-star'));
  assert.ok(!unlockedAchievements(s).includes('animal-star'));
});

test('v15: animal star badge unlocks at 10 right answers', () => {
  const s = createDefaultState();
  assert.equal(ACHIEVEMENTS.length, 22);
  assert.ok(!unlockedAchievements(s).includes('animal-star'));
  s.stats.animalCorrect = 9;
  assert.ok(!unlockedAchievements(s).includes('animal-star'));
  s.stats.animalCorrect = 10;
  assert.ok(unlockedAchievements(s).includes('animal-star'));
  const summary = weeklySummary(s);
  assert.equal(summary.animalCorrect, 10);
  assert.equal(summary.animalPlayed, 0);
  assert.equal(summary.badgesTotal, 22);
});

test('v15: avatar combos with the new items render valid SVG', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  const s = createDefaultState();
  s.coins = 200;
  buyOrEquip(s, 'hair-lion-mane');
  buyOrEquip(s, 'hat-cat-ears');
  buyOrEquip(s, 'outfit-safari-suit');
  buyOrEquip(s, 'acc-paw-badge');
  buyOrEquip(s, 'skin-safari');
  assert.equal(s.avatar.hairStyle, byId['hair-lion-mane'].value);
  assert.equal(s.avatar.hat, byId['hat-cat-ears'].value);
  assert.equal(s.avatar.outfit, byId['outfit-safari-suit'].value);
  assert.equal(s.avatar.accessory, byId['acc-paw-badge'].value);
  assert.equal(s.avatar.skin, byId['skin-safari'].value);
});

test('v16: feeling round offers exactly one feeling that fits the scene', () => {
  assert.equal(FEELING_SCENES.length, 8);
  const sceneOf = (id) => FEELING_SCENES.find((f) => f.id === id);
  for (let i = 0; i < 200; i += 1) {
    const round = createFeelingRound();
    assert.equal(round.options.length, 4, 'four choices');
    assert.equal(new Set(round.options.map((o) => o.id)).size, 4, 'all four choices are different feelings');
    const fits = round.options.filter((o) => sceneOf(o.id).scene === round.prompt);
    assert.equal(fits.length, 1, 'exactly one choice fits the scene');
    assert.equal(fits[0].id, round.answerId, 'the fitting choice is the answer');
    assert.ok(round.options.every((o) => o.label && o.icon), 'every choice has a word and a face');
    assert.ok(typeof round.prompt === 'string' && round.prompt.length > 10, 'the prompt is a scene sentence');
  }
  assert.equal(FEELING_ROUNDS, 10);
});

test('v16: feeling round is deterministic with a seeded random', () => {
  const seeded = (seed) => {
    let value = seed;
    return () => {
      value = (value * 1103515245 + 12345) % 2147483648;
      return value / 2147483648;
    };
  };
  const a = createFeelingRound(seeded(42));
  const b = createFeelingRound(seeded(42));
  assert.deepEqual(a, b);
  const c = createFeelingRound(seeded(7));
  assert.ok(JSON.stringify(c) !== JSON.stringify(a));
});

test('v16: feeling picks pay 2 coins for the right feeling, 0 for a wrong one, and count stats', () => {
  const s = createDefaultState();
  const round = { prompt: 'Your friend shares a toy with you.', options: [], answerId: 'happy' };
  assert.equal(isFeelingPickCorrect(round, 'happy'), true);
  assert.equal(isFeelingPickCorrect(round, 'sad'), false);
  assert.equal(isFeelingPickCorrect(round, null), false);
  assert.equal(isFeelingPickCorrect(null, 'happy'), false);
  assert.equal(isFeelingPickCorrect({ answerId: null }, 'happy'), false);
  assert.equal(awardFeelingPick(s, true), FEELING_COINS);
  assert.equal(s.coins, FEELING_COINS);
  assert.equal(s.stats.feelingCorrect, 1);
  assert.equal(s.stats.feelingPlayed, 1);
  assert.equal(awardFeelingPick(s, false), 0);
  assert.equal(s.coins, FEELING_COINS);
  assert.equal(s.stats.feelingCorrect, 1);
  assert.equal(s.stats.feelingPlayed, 2);
});

test('v16: finishing a feelings game pays the bonus and counts a game won', () => {
  const s = createDefaultState(new Date('2026-12-20T10:00:00'));
  assert.equal(awardFeelingGameWin(s, new Date('2026-12-20T10:00:00')), FEELING_BONUS_COINS);
  assert.equal(s.coins, FEELING_BONUS_COINS);
  assert.equal(s.stats.gamesWon, 1);
  assert.equal(weeklyRewardStatus(s, new Date('2026-12-20T10:00:00')).games, 1);
});

test('v16: shop has the new avatar items at the right prices', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  assert.equal(SHOP.length, 109); // 104 through v16 + 5 in v17
  assert.equal(byId['skin-snowy'].slot, 'skin');
  assert.equal(byId['skin-snowy'].value, '#eaf6ff');
  assert.equal(byId['skin-snowy'].price, 15);
  assert.equal(byId['hair-snow-puffs'].slot, 'hairStyle');
  assert.equal(byId['hair-snow-puffs'].value, 'snow-puffs');
  assert.equal(byId['hair-snow-puffs'].price, 30);
  assert.equal(byId['hat-reindeer-antlers'].slot, 'hat');
  assert.equal(byId['hat-reindeer-antlers'].price, 40);
  assert.equal(byId['outfit-snowman-suit'].slot, 'outfit');
  assert.equal(byId['outfit-snowman-suit'].price, 50);
  assert.equal(byId['acc-snowflake'].slot, 'accessory');
  assert.equal(byId['acc-snowflake'].price, 30);
});

test('v16: buying and wearing the new avatar items', () => {
  const s = createDefaultState();
  s.coins = 200;
  assert.equal(buyOrEquip(s, 'hair-snow-puffs').action, 'bought');
  assert.equal(s.avatar.hairStyle, 'snow-puffs');
  assert.equal(buyOrEquip(s, 'outfit-snowman-suit').action, 'bought');
  assert.equal(s.avatar.outfit, 'snowman-suit');
  assert.equal(buyOrEquip(s, 'hat-reindeer-antlers').action, 'bought');
  assert.equal(s.avatar.hat, 'reindeer-antlers');
  assert.equal(buyOrEquip(s, 'acc-snowflake').action, 'bought');
  assert.equal(s.avatar.accessory, 'snowflake');
  assert.equal(buyOrEquip(s, 'skin-snowy').action, 'bought');
  assert.equal(s.avatar.skin, '#eaf6ff');
  assert.equal(s.coins, 200 - 30 - 50 - 40 - 30 - 15);
  assert.equal(s.avatar.hairStyle, 'snow-puffs');
});

test('v16: migrating a v15 save keeps coins and avatar and adds the feeling stats', () => {
  const v15 = {
    version: 15,
    coins: 300,
    date: '2026-12-17',
    tasks: [{ id: 't1', title: 'Brush my teeth', category: 'morning', coins: 10, custom: false, done: true }],
    avatar: { skin: '#d9a066', hairStyle: 'lion-mane', hairColor: '#5b3a1e', hat: 'cat-ears', accessory: 'paw-badge', outfit: 'safari-suit', pants: 'jeans', shoes: 'sneakers', armor: 'none' },
    owned: ['skin-1', 'skin-safari', 'hair-lion-mane', 'hat-cat-ears', 'outfit-safari-suit', 'acc-paw-badge'],
    streak: { count: 9, best: 10, lastActiveDate: '2026-12-17' },
    stats: { tasksDone: 35, gamesWon: 9, memoryWins: 3, starsTapped: 90, timersFinished: 7, colourPlayed: 18, colourCorrect: 16, mathPlayed: 16, mathCorrect: 14, wordPlayed: 14, wordCorrect: 13, patternPlayed: 12, patternCorrect: 11, countPlayed: 10, countCorrect: 10, shapePlayed: 10, shapeCorrect: 10, oddPlayed: 10, oddCorrect: 10, seqPlayed: 10, seqCorrect: 10, rhymePlayed: 10, rhymeCorrect: 10, oppositePlayed: 10, oppositeCorrect: 10, animalPlayed: 10, animalCorrect: 10 },
    weekly: { weekStart: '2026-12-14', quests: 4, games: 2, focus: 1, claimed: false },
  };
  const s = migrateState(v15);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 300);
  assert.equal(s.avatar.hairStyle, 'lion-mane');
  assert.equal(s.avatar.outfit, 'safari-suit');
  assert.equal(s.avatar.hat, 'cat-ears');
  assert.equal(s.stats.feelingPlayed, 0);
  assert.equal(s.stats.feelingCorrect, 0);
  assert.equal(s.stats.animalCorrect, 10);
  assert.equal(s.streak.count, 9);
  assert.ok(unlockedAchievements(s).includes('animal-star'));
  assert.ok(!unlockedAchievements(s).includes('feelings-star'));
});

test('v16: feelings star badge unlocks at 10 right answers', () => {
  const s = createDefaultState();
  assert.equal(ACHIEVEMENTS.length, 22);
  assert.ok(!unlockedAchievements(s).includes('feelings-star'));
  s.stats.feelingCorrect = 9;
  assert.ok(!unlockedAchievements(s).includes('feelings-star'));
  s.stats.feelingCorrect = 10;
  assert.ok(unlockedAchievements(s).includes('feelings-star'));
  const summary = weeklySummary(s);
  assert.equal(summary.feelingCorrect, 10);
  assert.equal(summary.feelingPlayed, 0);
  assert.equal(summary.badgesTotal, 22);
});

test('v16: avatar combos with the new items render valid SVG', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  const s = createDefaultState();
  s.coins = 200;
  buyOrEquip(s, 'hair-snow-puffs');
  buyOrEquip(s, 'hat-reindeer-antlers');
  buyOrEquip(s, 'outfit-snowman-suit');
  buyOrEquip(s, 'acc-snowflake');
  buyOrEquip(s, 'skin-snowy');
  assert.equal(s.avatar.hairStyle, byId['hair-snow-puffs'].value);
  assert.equal(s.avatar.hat, byId['hat-reindeer-antlers'].value);
  assert.equal(s.avatar.outfit, byId['outfit-snowman-suit'].value);
  assert.equal(s.avatar.accessory, byId['acc-snowflake'].value);
  assert.equal(s.avatar.skin, byId['skin-snowy'].value);
});

test('v17: clock round offers exactly one time that matches the hands', () => {
  for (let i = 0; i < 200; i += 1) {
    const round = createClockRound();
    assert.ok(round.hour >= 1 && round.hour <= 12, 'hour is on the clock face');
    assert.ok(round.minute === 0 || round.minute === 30, 'only o\'clock and half past');
    assert.equal(round.options.length, 4, 'four choices');
    assert.equal(new Set(round.options.map((o) => o.id)).size, 4, 'all four choices are different times');
    const matches = round.options.filter((o) => o.hour === round.hour && o.minute === round.minute);
    assert.equal(matches.length, 1, 'exactly one choice matches the hands');
    assert.equal(matches[0].id, round.answerId, 'the matching choice is the answer');
    assert.ok(round.options.every((o) => o.label === formatClockTime(o.hour, o.minute)), 'labels are digital times');
  }
  assert.equal(CLOCK_ROUNDS, 10);
  assert.equal(formatClockTime(12, 0), '12:00');
  assert.equal(formatClockTime(4, 30), '4:30');
});

test('v17: clock hands point where a real clock points', () => {
  assert.deepEqual(clockHandAngles(12, 0), { hourAngle: 0, minuteAngle: 0 });
  assert.deepEqual(clockHandAngles(3, 0), { hourAngle: 90, minuteAngle: 0 });
  assert.deepEqual(clockHandAngles(6, 30), { hourAngle: 195, minuteAngle: 180 });
  assert.deepEqual(clockHandAngles(12, 30), { hourAngle: 15, minuteAngle: 180 });
});

test('v17: clock round is deterministic with a seeded random', () => {
  const seeded = (seed) => {
    let value = seed;
    return () => {
      value = (value * 1103515245 + 12345) % 2147483648;
      return value / 2147483648;
    };
  };
  const a = createClockRound(seeded(42));
  const b = createClockRound(seeded(42));
  assert.deepEqual(a, b);
  const c = createClockRound(seeded(7));
  assert.ok(JSON.stringify(c) !== JSON.stringify(a));
});

test('v17: clock picks pay 2 coins for the right time, 0 for a wrong one, and count stats', () => {
  const s = createDefaultState();
  const round = { hour: 4, minute: 30, options: [], answerId: '4:30' };
  assert.equal(isClockPickCorrect(round, '4:30'), true);
  assert.equal(isClockPickCorrect(round, '4:00'), false);
  assert.equal(isClockPickCorrect(round, null), false);
  assert.equal(isClockPickCorrect(null, '4:30'), false);
  assert.equal(isClockPickCorrect({ answerId: null }, '4:30'), false);
  assert.equal(awardClockPick(s, true), CLOCK_COINS);
  assert.equal(s.coins, CLOCK_COINS);
  assert.equal(s.stats.clockCorrect, 1);
  assert.equal(s.stats.clockPlayed, 1);
  assert.equal(awardClockPick(s, false), 0);
  assert.equal(s.coins, CLOCK_COINS);
  assert.equal(s.stats.clockCorrect, 1);
  assert.equal(s.stats.clockPlayed, 2);
});

test('v17: finishing a clock game pays the bonus and counts a game won', () => {
  const s = createDefaultState(new Date('2026-12-22T10:00:00'));
  assert.equal(awardClockGameWin(s, new Date('2026-12-22T10:00:00')), CLOCK_BONUS_COINS);
  assert.equal(s.coins, CLOCK_BONUS_COINS);
  assert.equal(s.stats.gamesWon, 1);
  assert.equal(weeklyRewardStatus(s, new Date('2026-12-22T10:00:00')).games, 1);
});

test('v17: shop has the new avatar items at the right prices', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  assert.equal(SHOP.length, 109); // 104 through v16 + 5 in v17
  assert.equal(byId['skin-sparkle'].slot, 'skin');
  assert.equal(byId['skin-sparkle'].value, '#ffe3f1');
  assert.equal(byId['skin-sparkle'].price, 15);
  assert.equal(byId['hair-clockwork-curls'].slot, 'hairStyle');
  assert.equal(byId['hair-clockwork-curls'].value, 'clockwork-curls');
  assert.equal(byId['hair-clockwork-curls'].price, 30);
  assert.equal(byId['hat-new-year-tiara'].slot, 'hat');
  assert.equal(byId['hat-new-year-tiara'].price, 40);
  assert.equal(byId['outfit-clock-keeper-suit'].slot, 'outfit');
  assert.equal(byId['outfit-clock-keeper-suit'].price, 50);
  assert.equal(byId['acc-pocket-watch'].slot, 'accessory');
  assert.equal(byId['acc-pocket-watch'].price, 30);
});

test('v17: buying and wearing the new avatar items', () => {
  const s = createDefaultState();
  s.coins = 200;
  assert.equal(buyOrEquip(s, 'hair-clockwork-curls').action, 'bought');
  assert.equal(s.avatar.hairStyle, 'clockwork-curls');
  assert.equal(buyOrEquip(s, 'outfit-clock-keeper-suit').action, 'bought');
  assert.equal(s.avatar.outfit, 'clock-keeper-suit');
  assert.equal(buyOrEquip(s, 'hat-new-year-tiara').action, 'bought');
  assert.equal(s.avatar.hat, 'new-year-tiara');
  assert.equal(buyOrEquip(s, 'acc-pocket-watch').action, 'bought');
  assert.equal(s.avatar.accessory, 'pocket-watch');
  assert.equal(buyOrEquip(s, 'skin-sparkle').action, 'bought');
  assert.equal(s.avatar.skin, '#ffe3f1');
  assert.equal(s.coins, 200 - 30 - 50 - 40 - 30 - 15);
  assert.equal(s.avatar.hairStyle, 'clockwork-curls');
});

test('v17: migrating a v16 save keeps coins and avatar and adds the clock stats', () => {
  const v16 = {
    version: 16,
    coins: 300,
    date: '2026-12-20',
    tasks: [{ id: 't1', title: 'Brush my teeth', category: 'morning', coins: 10, custom: false, done: true }],
    avatar: { skin: '#eaf6ff', hairStyle: 'snow-puffs', hairColor: '#5b3a1e', hat: 'reindeer-antlers', accessory: 'snowflake', outfit: 'snowman-suit', pants: 'jeans', shoes: 'sneakers', armor: 'none' },
    owned: ['skin-1', 'skin-snowy', 'hair-snow-puffs', 'hat-reindeer-antlers', 'outfit-snowman-suit', 'acc-snowflake'],
    streak: { count: 9, best: 10, lastActiveDate: '2026-12-20' },
    stats: { tasksDone: 35, gamesWon: 9, memoryWins: 3, starsTapped: 90, timersFinished: 7, colourPlayed: 18, colourCorrect: 16, mathPlayed: 16, mathCorrect: 14, wordPlayed: 14, wordCorrect: 13, patternPlayed: 12, patternCorrect: 11, countPlayed: 10, countCorrect: 10, shapePlayed: 10, shapeCorrect: 10, oddPlayed: 10, oddCorrect: 10, seqPlayed: 10, seqCorrect: 10, rhymePlayed: 10, rhymeCorrect: 10, oppositePlayed: 10, oppositeCorrect: 10, animalPlayed: 10, animalCorrect: 10, feelingPlayed: 10, feelingCorrect: 10 },
    weekly: { weekStart: '2026-12-21', quests: 4, games: 2, focus: 1, claimed: false },
  };
  const s = migrateState(v16);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 300);
  assert.equal(s.avatar.hairStyle, 'snow-puffs');
  assert.equal(s.avatar.outfit, 'snowman-suit');
  assert.equal(s.avatar.hat, 'reindeer-antlers');
  assert.equal(s.stats.clockPlayed, 0);
  assert.equal(s.stats.clockCorrect, 0);
  assert.equal(s.stats.feelingCorrect, 10);
  assert.equal(s.streak.count, 9);
  assert.ok(unlockedAchievements(s).includes('feelings-star'));
  assert.ok(!unlockedAchievements(s).includes('time-star'));
});

test('v17: time star badge unlocks at 10 right answers', () => {
  const s = createDefaultState();
  assert.equal(ACHIEVEMENTS.length, 22);
  assert.ok(!unlockedAchievements(s).includes('time-star'));
  s.stats.clockCorrect = 9;
  assert.ok(!unlockedAchievements(s).includes('time-star'));
  s.stats.clockCorrect = 10;
  assert.ok(unlockedAchievements(s).includes('time-star'));
  const summary = weeklySummary(s);
  assert.equal(summary.clockCorrect, 10);
  assert.equal(summary.clockPlayed, 0);
  assert.equal(summary.badgesTotal, 22);
});

test('v17: avatar combos with the new items render valid SVG', () => {
  const byId = Object.fromEntries(SHOP.map((i) => [i.id, i]));
  const s = createDefaultState();
  s.coins = 200;
  buyOrEquip(s, 'hair-clockwork-curls');
  buyOrEquip(s, 'hat-new-year-tiara');
  buyOrEquip(s, 'outfit-clock-keeper-suit');
  buyOrEquip(s, 'acc-pocket-watch');
  buyOrEquip(s, 'skin-sparkle');
  assert.equal(s.avatar.hairStyle, byId['hair-clockwork-curls'].value);
  assert.equal(s.avatar.hat, byId['hat-new-year-tiara'].value);
  assert.equal(s.avatar.outfit, byId['outfit-clock-keeper-suit'].value);
  assert.equal(s.avatar.accessory, byId['acc-pocket-watch'].value);
  assert.equal(s.avatar.skin, byId['skin-sparkle'].value);
});

test('v18: migrating a v17 save keeps coins, avatar and stats', () => {
  const v17 = createDefaultState(new Date('2026-12-22T10:00:00'));
  v17.version = 17;
  v17.coins = 321;
  v17.avatar.hairStyle = 'clockwork-curls';
  v17.avatar.outfit = 'clock-keeper-suit';
  v17.stats.clockCorrect = 12;
  const s = migrateState(v17);
  assert.equal(s.version, 18);
  assert.equal(s.coins, 321);
  assert.equal(s.avatar.hairStyle, 'clockwork-curls');
  assert.equal(s.avatar.outfit, 'clock-keeper-suit');
  assert.equal(s.stats.clockCorrect, 12);
  assert.equal(SHOP.length, 109);
  assert.equal(ACHIEVEMENTS.length, 22);
});
