// ADHD My Way — Ionic app wiring.
// All data lives in localStorage on this device only. No accounts, no
// analytics, no network calls. See src/logic.js for the testable rules.
import { defineCustomElements } from '@ionic/core/loader';
import './style.css';
import {
  ACHIEVEMENTS,
  ANIMAL_BONUS_COINS,
  ANIMAL_ROUNDS,
  CATEGORIES,
  CLOCK_BONUS_COINS,
  CLOCK_ROUNDS,
  COLOUR_GAME_BONUS_COINS,
  COLOUR_ROUNDS,
  COUNTING_BONUS_COINS,
  COUNTING_ROUNDS,
  FEELING_BONUS_COINS,
  FEELING_ROUNDS,
  MEMORY_WIN_COINS,
  ODD_BONUS_COINS,
  ODD_ROUNDS,
  OPPOSITE_BONUS_COINS,
  OPPOSITE_ROUNDS,
  PATTERN_BONUS_COINS,
  PATTERN_ROUNDS,
  QUICK_MATH_BONUS_COINS,
  QUICK_MATH_ROUNDS,
  RHYME_BONUS_COINS,
  RHYME_ROUNDS,
  SEQ_BONUS_COINS,
  SEQ_ROUNDS,
  SHAPE_BONUS_COINS,
  SHAPE_ROUNDS,
  SHOP,
  STAR_TAP_COINS,
  STORAGE_KEY,
  WEEKLY_QUEST_GOAL,
  WEEKLY_REWARD_COINS,
  WORD_BUILDER_BONUS_COINS,
  WORD_BUILDER_ROUNDS,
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
  awardRhymeGameWin,
  awardRhymePick,
  awardQuickMathGameWin,
  awardQuickMathPick,
  awardSequenceGameWin,
  awardSequencePick,
  awardShapeGameWin,
  awardShapePick,
  awardWordBuilderGameWin,
  awardWordBuilderPick,
  buyOrEquip,
  categoryById,
  clockHandAngles,
  claimWeeklyReward,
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
  removeTask,
  tasksByCategory,
  tasksDoneCount,
  toggleTask,
  unlockedAchievements,
  weeklyRewardStatus,
  weeklySummary,
} from './logic.js';

defineCustomElements(window);

// ---------- state ----------
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || (parsed.version !== 1 && parsed.version !== 2 && parsed.version !== 3 && parsed.version !== 4 && parsed.version !== 5 && parsed.version !== 6 && parsed.version !== 7 && parsed.version !== 8 && parsed.version !== 9 && parsed.version !== 10 && parsed.version !== 11 && parsed.version !== 12 && parsed.version !== 13 && parsed.version !== 14 && parsed.version !== 15 && parsed.version !== 16 && parsed.version !== 17 && parsed.version !== 18) || !Array.isArray(parsed.tasks)) {
      return createDefaultState();
    }
    // v1/v2/v3 saves keep working: newer fields (streak, categories,
    // colour stats, weekly record, memory wins, maths stats, word stats,
    // pattern stats, counting stats, shape stats, odd-one-out stats,
    // sequence stats, rhyme stats, opposite stats, animal stats, feeling
    // stats, clock stats) are filled
    // in by migrateState.
    const state = migrateState(parsed);
    if (needsDailyReset(state)) applyDailyReset(state);
    return state;
  } catch {
    return createDefaultState();
  }
}

let state = loadState();

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable (private mode): the app still works
    // for this session, it just won't remember between visits.
  }
}

// ---------- helpers ----------
const $ = (sel) => document.querySelector(sel);

async function toast(message, color = 'success') {
  const el = document.createElement('ion-toast');
  el.message = message;
  el.duration = 2500;
  el.position = 'bottom';
  el.color = color;
  document.body.appendChild(el);
  await el.present();
  el.addEventListener('ionToastDidDismiss', () => el.remove(), { once: true });
}

function renderCoins() {
  document.querySelectorAll('.coin-count').forEach((el) => {
    el.textContent = String(state.coins);
  });
}

// ---------- avatar ----------
// The chibi (v5, redrawn v18): a heart shaped anime face with a small
// pointed chin, layered hair with side locks and shine, and a small
// shaded body. The stage stays 200 by 260 and eye centres stay at
// (77, 84) and (123, 84), so every shop item still fits where it did.
// Fringe strands falling onto the forehead — the anime cue the plain
// hair cap was missing. Tops tuck under the hair cap (same colour, so no
// seam); tips stop above the eyes.
function bangsSvg(color) {
  // v18: layered jagged bangs with uneven anime points, face framing side
  // locks, a shine band, dark strand lines and a cowlick. Every hairstyle
  // gets these through here, so the whole shop gets the new look at once.
  return `<path d="M50 58 Q43 90 54 110 L65 100 Q58 78 63 56 Z" fill="${color}"/><path d="M150 58 Q157 90 146 110 L135 100 Q142 78 137 56 Z" fill="${color}"/><path d="M52 68 L64 42 L75 70 L87 40 L100 68 L113 40 L125 70 L136 42 L148 68 Q148 32 100 29 Q52 32 52 68 Z" fill="${color}"/><path d="M63 38 Q84 25 112 29" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.32"/><path d="M70 44 Q88 35 106 37" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" opacity="0.28"/><path d="M66 50 Q72 58 74 66 M100 48 Q100 57 100 64 M134 50 Q128 58 126 66" fill="none" stroke="#000000" stroke-width="2" stroke-linecap="round" opacity="0.16"/><path d="M100 26 Q97 7 116 4 Q104 12 107 25" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`;
}

function hairSvg(style, color) {
  let base;
  switch (style) {
    case 'curly':
      base = `<circle cx="58" cy="46" r="18" fill="${color}"/><circle cx="78" cy="30" r="20" fill="${color}"/><circle cx="100" cy="26" r="20" fill="${color}"/><circle cx="122" cy="30" r="20" fill="${color}"/><circle cx="142" cy="46" r="18" fill="${color}"/><circle cx="48" cy="72" r="14" fill="${color}"/><circle cx="152" cy="72" r="14" fill="${color}"/>`;
      break;
    case 'spiky':
      // Short cap plus separate spike triangles on top. (The old single
      // zigzag path self-intersected — its valleys dipped below the bottom
      // curve — so the middle of the hair never filled and the head looked
      // bald. Separate triangles can't do that.)
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><path d="M56 36 L66 12 L78 36 Z M78 34 L90 8 L102 34 Z M98 32 L110 6 L122 32 Z M120 34 L132 12 L144 34 Z M140 36 L150 16 L158 36 Z" fill="${color}"/>`;
      break;
    case 'long':
      base = `<path d="M46 92 Q42 22 100 20 Q158 22 154 92 L154 172 L138 172 L138 96 Q138 52 100 50 Q62 52 62 96 L62 172 L46 172 Z" fill="${color}"/>`;
      break;
    case 'ponytail':
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><ellipse cx="160" cy="142" rx="13" ry="36" fill="${color}"/><rect x="150" y="94" width="20" height="9" rx="4" fill="#f2c94c"/>`;
      break;
    case 'twin-tails':
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><ellipse cx="38" cy="142" rx="13" ry="38" fill="${color}"/><ellipse cx="162" cy="142" rx="13" ry="38" fill="${color}"/><rect x="28" y="94" width="20" height="9" rx="4" fill="#ff6b9d"/><rect x="152" y="94" width="20" height="9" rx="4" fill="#ff6b9d"/>`;
      break;
    case 'bob':
      base = `<path d="M44 96 Q40 20 100 18 Q160 20 156 96 L156 122 L138 122 L138 94 Q138 50 100 48 Q62 50 62 94 L62 122 L44 122 Z" fill="${color}"/>`;
      break;
    case 'messy':
      // Same fix as spiky: short cap plus separate uneven triangles, then
      // the cowlick flick on top.
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><path d="M54 38 L62 14 L74 38 Z M76 36 L86 10 L98 36 Z M96 34 L108 6 L120 34 Z M118 36 L130 12 L142 36 Z M138 38 L148 16 L158 38 Z" fill="${color}"/><path d="M100 30 Q96 12 110 6" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`;
      break;
    case 'braids':
      // v6: the same cap, with two thin braided tails tied with bands.
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><ellipse cx="40" cy="140" rx="9" ry="34" fill="${color}"/><ellipse cx="160" cy="140" rx="9" ry="34" fill="${color}"/><rect x="31" y="96" width="18" height="8" rx="4" fill="#ff6b9d"/><rect x="151" y="96" width="18" height="8" rx="4" fill="#ff6b9d"/><rect x="31" y="128" width="18" height="8" rx="4" fill="#ff6b9d"/><rect x="151" y="128" width="18" height="8" rx="4" fill="#ff6b9d"/>`;
      break;
    case 'bun':
      // v7: the same cap, with a round bun tied up on top.
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><circle cx="100" cy="14" r="18" fill="${color}"/><path d="M84 8 Q100 -2 116 8" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`;
      break;
    case 'pigtails':
      // v8: the same cap, with two short puffs tied low on the sides.
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><ellipse cx="42" cy="112" rx="11" ry="20" fill="${color}"/><ellipse cx="158" cy="112" rx="11" ry="20" fill="${color}"/><rect x="34" y="88" width="16" height="8" rx="4" fill="#ff6b9d"/><rect x="150" y="88" width="16" height="8" rx="4" fill="#ff6b9d"/>`;
      break;
    case 'space-buns':
      // v9: the same cap, with two round buns riding high on top.
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><circle cx="56" cy="16" r="15" fill="${color}"/><circle cx="144" cy="16" r="15" fill="${color}"/><path d="M44 10 Q56 0 68 10" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"/><path d="M132 10 Q144 0 156 10" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`;
      break;
    case 'afro':
      // v10: the same cap, with a big round puff of curls on top.
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><circle cx="52" cy="34" r="17" fill="${color}"/><circle cx="74" cy="20" r="19" fill="${color}"/><circle cx="100" cy="14" r="20" fill="${color}"/><circle cx="126" cy="20" r="19" fill="${color}"/><circle cx="148" cy="34" r="17" fill="${color}"/>`;
      break;
    case 'mohawk':
      // v11: the same cap, with a tall fin running down the middle.
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><path d="M92 26 L100 2 L108 26 Z" fill="${color}"/><path d="M88 28 L96 8 L104 28 Z" fill="${color}" opacity="0.85"/>`;
      break;
    case 'wavy':
      // v12: the same cap, with soft waves sweeping across the forehead.
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><path d="M52 58 Q66 40 82 52 Q96 62 112 50 Q128 40 146 54" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"/><path d="M58 62 Q74 50 90 60 Q106 68 122 58 Q134 50 144 60" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round"/>`;
      break;
    case 'candy-curls':
      // v13: the same cap, with round candy curls down both sides.
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><circle cx="44" cy="86" r="13" fill="${color}"/><circle cx="40" cy="112" r="12" fill="${color}"/><circle cx="44" cy="138" r="11" fill="${color}"/><circle cx="156" cy="86" r="13" fill="${color}"/><circle cx="160" cy="112" r="12" fill="${color}"/><circle cx="156" cy="138" r="11" fill="${color}"/><circle cx="44" cy="86" r="5" fill="#e63946"/><circle cx="156" cy="86" r="5" fill="#e63946"/>`;
      break;
    case 'fireworks':
      // v14: the same cap, with spiky bursts and coloured sparks on top.
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><path d="M58 34 L68 10 L80 34 Z M84 30 L96 4 L108 30 Z M110 30 L122 8 L134 32 Z" fill="${color}"/><circle cx="68" cy="14" r="4" fill="#ff6b6b"/><circle cx="96" cy="8" r="4" fill="#f2c94c"/><circle cx="124" cy="14" r="4" fill="#4dabff"/><circle cx="82" cy="22" r="3" fill="#51cf66"/><circle cx="112" cy="20" r="3" fill="#ff8fab"/>`;
      break;
    case 'lion-mane':
      // v15: the same cap, with a big round lion mane around the face.
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><circle cx="46" cy="52" r="16" fill="${color}"/><circle cx="40" cy="84" r="15" fill="${color}"/><circle cx="48" cy="114" r="14" fill="${color}"/><circle cx="154" cy="52" r="16" fill="${color}"/><circle cx="160" cy="84" r="15" fill="${color}"/><circle cx="152" cy="114" r="14" fill="${color}"/><circle cx="70" cy="24" r="15" fill="${color}"/><circle cx="100" cy="16" r="16" fill="${color}"/><circle cx="130" cy="24" r="15" fill="${color}"/>`;
      break;
    case 'snow-puffs':
      // v16: the same cap, with round white snow puffs down both sides.
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><circle cx="44" cy="84" r="14" fill="#ffffff" stroke="#bcd9f2" stroke-width="2"/><circle cx="40" cy="112" r="12" fill="#ffffff" stroke="#bcd9f2" stroke-width="2"/><circle cx="156" cy="84" r="14" fill="#ffffff" stroke="#bcd9f2" stroke-width="2"/><circle cx="160" cy="112" r="12" fill="#ffffff" stroke="#bcd9f2" stroke-width="2"/><circle cx="44" cy="84" r="4" fill="#4dabff"/><circle cx="156" cy="84" r="4" fill="#4dabff"/>`;
      break;
    case 'clockwork-curls':
      // v17: the same cap, with springy curls and little gold gear dots.
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/><circle cx="44" cy="84" r="13" fill="${color}"/><circle cx="40" cy="112" r="12" fill="${color}"/><circle cx="156" cy="84" r="13" fill="${color}"/><circle cx="160" cy="112" r="12" fill="${color}"/><circle cx="44" cy="84" r="5" fill="#f2c94c" stroke="#b8860b" stroke-width="1.5"/><circle cx="156" cy="84" r="5" fill="#f2c94c" stroke="#b8860b" stroke-width="1.5"/><circle cx="40" cy="112" r="3.5" fill="#f2c94c"/><circle cx="160" cy="112" r="3.5" fill="#f2c94c"/>`;
      break;
    default: // short
      base = `<path d="M46 90 Q42 22 100 20 Q158 22 154 90 Q142 50 100 48 Q58 50 46 90 Z" fill="${color}"/>`;
  }
  return base + bangsSvg(color);
}

function hatSvg(hat) {
  switch (hat) {
    case 'cap':
      return `<path d="M50 48 Q52 14 100 12 Q148 14 150 48 L150 54 L50 54 Z" fill="#e63946"/><rect x="42" y="50" width="116" height="9" rx="4" fill="#c1121f"/>`;
    case 'beanie':
      return `<path d="M54 52 Q52 14 100 12 Q148 14 146 52 L146 58 L54 58 Z" fill="#4dabff"/><rect x="52" y="50" width="96" height="12" rx="6" fill="#2f6fb2"/><circle cx="100" cy="12" r="8" fill="#ffffff"/>`;
    case 'party':
      return `<path d="M78 40 L100 4 L122 40 Z" fill="#ff6b6b"/><circle cx="100" cy="4" r="5" fill="#f2c94c"/><circle cx="92" cy="28" r="3" fill="#ffffff"/><circle cx="108" cy="32" r="3" fill="#4dabff"/>`;
    case 'wizard':
      return `<path d="M62 42 L100 2 L138 42 Z" fill="#9775fa"/><rect x="52" y="38" width="96" height="10" rx="5" fill="#6a3fb5"/><circle cx="100" cy="24" r="5" fill="#f2c94c"/>`;
    case 'crown':
      return `<path d="M58 50 L58 20 L80 36 L100 16 L120 36 L142 20 L142 50 Z" fill="#f2c94c" stroke="#b8860b" stroke-width="2"/>`;
    case 'sun':
      // v6: a wide-brimmed sun hat — a dome plus a brim that shades the face.
      return `<path d="M58 44 Q60 12 100 10 Q140 12 142 44 Z" fill="#f2c94c"/><ellipse cx="100" cy="46" rx="58" ry="10" fill="#e8b93a"/><rect x="58" y="36" width="84" height="8" rx="4" fill="#ff6b6b"/>`;
    case 'flower':
      // v7: a flower crown — little flowers strung across the hairline.
      return `<circle cx="62" cy="40" r="8" fill="#ff8fab"/><circle cx="62" cy="40" r="3" fill="#f2c94c"/><circle cx="82" cy="30" r="8" fill="#ffffff"/><circle cx="82" cy="30" r="3" fill="#f2c94c"/><circle cx="100" cy="26" r="8" fill="#ff8fab"/><circle cx="100" cy="26" r="3" fill="#f2c94c"/><circle cx="118" cy="30" r="8" fill="#ffffff"/><circle cx="118" cy="30" r="3" fill="#f2c94c"/><circle cx="138" cy="40" r="8" fill="#ff8fab"/><circle cx="138" cy="40" r="3" fill="#f2c94c"/>`;
    case 'tophat':
      // v8: a tall black top hat with a brim and a gold band.
      return `<rect x="72" y="6" width="56" height="38" rx="4" fill="#222222"/><rect x="56" y="40" width="88" height="9" rx="4" fill="#222222"/><rect x="72" y="34" width="56" height="8" fill="#f2c94c"/>`;
    case 'pirate':
      // v9: a pirate tricorn — a wide three-cornered hat with a gold trim.
      return `<path d="M34 52 Q48 6 100 6 Q152 6 166 52 Q140 38 100 38 Q60 38 34 52 Z" fill="#222222"/><path d="M40 46 Q100 26 160 46" fill="none" stroke="#f2c94c" stroke-width="3"/><circle cx="100" cy="26" r="5" fill="#e63946"/>`;
    case 'viking':
      // v10: a viking helmet — a grey dome with two curved horns.
      return `<path d="M56 48 Q56 12 100 12 Q144 12 144 48 L144 54 L56 54 Z" fill="#b8c4cc" stroke="#7f8c8d" stroke-width="2"/><path d="M60 34 Q36 26 34 6 Q56 12 64 28 Z" fill="#f5f5f5" stroke="#b8c4cc" stroke-width="2"/><path d="M140 34 Q164 26 166 6 Q144 12 136 28 Z" fill="#f5f5f5" stroke="#b8c4cc" stroke-width="2"/><rect x="56" y="46" width="88" height="8" rx="4" fill="#7f8c8d"/>`;
    case 'santa':
      // v11: a santa hat — a red floppy cone with a white trim and pompom.
      return `<path d="M56 46 Q58 10 100 8 Q142 10 144 46 Z" fill="#e63946"/><path d="M128 12 Q158 8 164 34 Q150 40 140 30 Q132 18 128 12 Z" fill="#e63946"/><circle cx="164" cy="34" r="8" fill="#ffffff"/><rect x="52" y="44" width="96" height="12" rx="6" fill="#ffffff"/>`;
    case 'earmuffs':
      // v12: fluffy earmuffs — a band over the head with two warm ear covers.
      return `<path d="M48 44 Q50 8 100 6 Q150 8 152 44" fill="none" stroke="#4dabff" stroke-width="8" stroke-linecap="round"/><circle cx="48" cy="72" r="16" fill="#ff8fab" stroke="#e75480" stroke-width="2"/><circle cx="152" cy="72" r="16" fill="#ff8fab" stroke="#e75480" stroke-width="2"/>`;
    case 'elf':
      // v13: a green elf hat, a pointed cone tipped over with a gold bell.
      return `<path d="M56 48 Q62 8 108 6 Q96 22 112 30 Q140 24 146 48 Z" fill="#2e7d32"/><circle cx="112" cy="30" r="7" fill="#f2c94c" stroke="#b8860b" stroke-width="1.5"/><rect x="52" y="44" width="96" height="12" rx="6" fill="#e63946"/>`;
    case 'confetti':
      // v14: a party cap covered in confetti dots, with a gold pompom.
      return `<path d="M56 48 Q58 12 100 10 Q142 12 144 48 Z" fill="#9775fa"/><circle cx="78" cy="28" r="4" fill="#ff6b6b"/><circle cx="100" cy="20" r="4" fill="#f2c94c"/><circle cx="122" cy="30" r="4" fill="#51cf66"/><circle cx="88" cy="38" r="3" fill="#4dabff"/><circle cx="114" cy="40" r="3" fill="#ff8fab"/><circle cx="100" cy="8" r="7" fill="#f2c94c"/><rect x="52" y="44" width="96" height="11" rx="5" fill="#6a3fb5"/>`;
    case 'cat-ears':
      // v15: cat ears on a headband, with pink inner ears.
      return `<path d="M52 44 Q54 10 100 8 Q146 10 148 44" fill="none" stroke="#222222" stroke-width="7" stroke-linecap="round"/><path d="M56 34 L62 6 L84 24 Z" fill="#222222"/><path d="M144 34 L138 6 L116 24 Z" fill="#222222"/><path d="M62 28 L66 14 L78 24 Z" fill="#ff8fab"/><path d="M138 28 L134 14 L122 24 Z" fill="#ff8fab"/>`;
    case 'reindeer-antlers':
      // v16: reindeer antlers on a headband, with little branches.
      return `<path d="M52 44 Q54 10 100 8 Q146 10 148 44" fill="none" stroke="#8d5524" stroke-width="7" stroke-linecap="round"/><path d="M62 26 Q48 14 46 2 M56 18 Q44 16 38 8 M60 22 Q52 8 56 0" fill="none" stroke="#8d5524" stroke-width="5" stroke-linecap="round"/><path d="M138 26 Q152 14 154 2 M144 18 Q156 16 162 8 M140 22 Q148 8 144 0" fill="none" stroke="#8d5524" stroke-width="4" stroke-linecap="round"/>`;
    case 'new-year-tiara':
      // v17: a gold tiara with three points and a star in the middle.
      return `<path d="M62 46 Q100 30 138 46 L134 34 L118 44 L100 24 L82 44 L66 34 Z" fill="#f2c94c" stroke="#b8860b" stroke-width="2"/><circle cx="100" cy="20" r="5" fill="#ff8fab"/><circle cx="72" cy="32" r="3.5" fill="#4dabff"/><circle cx="128" cy="32" r="3.5" fill="#51cf66"/>`;
    default:
      return '';
  }
}

function accessorySvg(acc) {
  switch (acc) {
    case 'glasses':
      return `<circle cx="80" cy="78" r="15" fill="none" stroke="#222" stroke-width="4"/><circle cx="120" cy="78" r="15" fill="none" stroke="#222" stroke-width="4"/><line x1="95" y1="78" x2="105" y2="78" stroke="#222" stroke-width="4"/>`;
    case 'sunglasses':
      return `<circle cx="80" cy="78" r="15" fill="#222"/><circle cx="120" cy="78" r="15" fill="#222"/><line x1="95" y1="78" x2="105" y2="78" stroke="#222" stroke-width="4"/><circle cx="74" cy="72" r="4" fill="#ffffff"/><circle cx="114" cy="72" r="4" fill="#ffffff"/>`;
    case 'heart':
      return `<path d="M122 170 C112 162 108 154 114 150 C118 148 122 152 122 156 C122 152 126 148 130 150 C136 154 132 162 122 170 Z" fill="#ff6b6b" stroke="#c0392b" stroke-width="1"/>`;
    case 'star':
      return `<path d="M122 148 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1 Z" fill="#f2c94c" stroke="#b8860b" stroke-width="1"/>`;
    case 'headphones':
      return `<path d="M50 84 Q50 12 100 12 Q150 12 150 84" fill="none" stroke="#1e88e5" stroke-width="10"/><rect x="40" y="74" width="18" height="30" rx="8" fill="#1e88e5"/><rect x="142" y="74" width="18" height="30" rx="8" fill="#1e88e5"/>`;
    case 'bow':
      return `<path d="M146 44 L128 30 L128 58 Z" fill="#ff6b9d"/><path d="M146 44 L164 30 L164 58 Z" fill="#ff6b9d"/><circle cx="146" cy="44" r="6" fill="#e63946"/>`;
    case 'wand':
      // v6: a star wand held out to the side — a stick with a golden star.
      return `<line x1="152" y1="196" x2="172" y2="158" stroke="#8d5524" stroke-width="5" stroke-linecap="round"/><path d="M172 138 l4.5 9 10 1.5 -7.5 7 2 10 -9 -5 -9 5 2 -10 -7.5 -7 10 -1.5 Z" fill="#f2c94c" stroke="#b8860b" stroke-width="1"/>`;
    case 'scarf':
      // v7: a cosy scarf — a band around the neck with a tail over the chest.
      return `<rect x="80" y="118" width="40" height="14" rx="7" fill="#e63946"/><rect x="106" y="128" width="14" height="38" rx="6" fill="#e63946"/><rect x="106" y="158" width="14" height="6" fill="#f2c94c"/>`;
    case 'bowtie':
      // v8: a little bow tie at the neck.
      return `<path d="M100 124 L84 114 L84 134 Z" fill="#e63946"/><path d="M100 124 L116 114 L116 134 Z" fill="#e63946"/><circle cx="100" cy="124" r="5" fill="#c1121f"/>`;
    case 'clover':
      // v9: a lucky four-leaf clover badge on the chest.
      return `<circle cx="116" cy="162" r="6" fill="#51cf66"/><circle cx="128" cy="162" r="6" fill="#51cf66"/><circle cx="116" cy="174" r="6" fill="#51cf66"/><circle cx="128" cy="174" r="6" fill="#51cf66"/><path d="M122 178 Q122 188 116 192" fill="none" stroke="#2e7d32" stroke-width="2.5" stroke-linecap="round"/>`;
    case 'jingle-bell':
      // v13: a gold jingle bell on the chest, with its little slit and dot.
      return `<circle cx="122" cy="164" r="11" fill="#f2c94c" stroke="#b8860b" stroke-width="2"/><path d="M113 168 Q122 164 131 168" fill="none" stroke="#b8860b" stroke-width="2"/><circle cx="122" cy="171" r="2.5" fill="#b8860b"/><rect x="118" y="150" width="8" height="5" rx="2" fill="#e63946"/>`;
    case 'party-horn':
      // v14: a party horn held out to the side, with a curl of streamers.
      return `<path d="M146 196 L176 168 L182 182 L154 204 Z" fill="#ff6b6b"/><path d="M176 168 Q190 156 184 144 Q196 150 192 164" fill="none" stroke="#f2c94c" stroke-width="3" stroke-linecap="round"/><circle cx="184" cy="142" r="3.5" fill="#4dabff"/><circle cx="194" cy="166" r="3" fill="#51cf66"/>`;
    case 'paw-badge':
      // v15: a paw print badge on the chest, one big pad and four toes.
      return `<ellipse cx="122" cy="172" rx="9" ry="7" fill="#8d5524"/><circle cx="110" cy="160" r="4" fill="#8d5524"/><circle cx="118" cy="155" r="4" fill="#8d5524"/><circle cx="127" cy="155" r="4" fill="#8d5524"/><circle cx="134" cy="160" r="4" fill="#8d5524"/>`;
    case 'snowflake':
      // v16: a six armed snowflake badge on the chest.
      return `<g stroke="#4dabff" stroke-width="3" stroke-linecap="round"><line x1="122" y1="150" x2="122" y2="178"/><line x1="110" y1="157" x2="134" y2="171"/><line x1="134" y1="157" x2="110" y2="171"/><path d="M117 154 L122 159 L127 154" fill="none"/><path d="M117 174 L122 169 L127 174" fill="none"/></g><circle cx="122" cy="164" r="3" fill="#4dabff"/>`;
    case 'pocket-watch':
      // v17: a gold pocket watch on a chain, hanging on the chest.
      return `<path d="M104 132 Q122 146 122 154" fill="none" stroke="#b8860b" stroke-width="2.5" stroke-dasharray="3 3"/><circle cx="122" cy="168" r="13" fill="#ffffff" stroke="#b8860b" stroke-width="3"/><line x1="122" y1="168" x2="122" y2="159" stroke="#222222" stroke-width="2.5" stroke-linecap="round"/><line x1="122" y1="168" x2="129" y2="168" stroke="#222222" stroke-width="2.5" stroke-linecap="round"/><circle cx="122" cy="168" r="2" fill="#222222"/><rect x="118" y="150" width="8" height="6" rx="2" fill="#f2c94c" stroke="#b8860b" stroke-width="1"/>`;
    default: // 'cape' is drawn behind the body, not here; 'none' draws nothing
      return '';
  }
}

// The cape flows behind the whole body, so it is drawn first.
function capeSvg() {
  return `<path d="M66 128 Q100 120 134 128 L150 250 L50 250 Z" fill="#e63946"/><circle cx="70" cy="132" r="5" fill="#f2c94c"/><circle cx="130" cy="132" r="5" fill="#f2c94c"/>`;
}

function outfitSvg(outfit) {
  switch (outfit) {
    case 'hero':
      return `<rect x="68" y="130" width="64" height="66" rx="18" fill="#1e88e5"/><path d="M100 148 l3.5 8 9 1 -6.5 6 1.5 9 -8 -4.5 -8 4.5 1.5 -9 -6.5 -6 9 -1 Z" fill="#f2c94c"/><rect x="68" y="186" width="64" height="8" fill="#c1121f"/>`;
    case 'star-dress':
      return `<path d="M70 132 Q100 124 130 132 L142 210 Q100 218 58 210 Z" fill="#ff8fab"/><circle cx="84" cy="160" r="3" fill="#ffffff"/><circle cx="116" cy="176" r="3" fill="#ffffff"/><circle cx="96" cy="192" r="2.5" fill="#ffffff"/><rect x="66" y="170" width="68" height="6" fill="#e75480"/>`;
    case 'explorer':
      return `<rect x="68" y="130" width="64" height="66" rx="18" fill="#b08968"/><line x1="100" y1="134" x2="100" y2="196" stroke="#8d6e4a" stroke-width="3"/><rect x="76" y="160" width="16" height="14" rx="3" fill="#8d6e4a"/><rect x="108" y="160" width="16" height="14" rx="3" fill="#8d6e4a"/>`;
    case 'pajamas':
      return `<rect x="68" y="130" width="64" height="66" rx="18" fill="#9775fa"/><line x1="72" y1="146" x2="128" y2="146" stroke="#ffffff" stroke-width="4" opacity="0.6"/><line x1="72" y1="162" x2="128" y2="162" stroke="#ffffff" stroke-width="4" opacity="0.6"/><line x1="72" y1="178" x2="128" y2="178" stroke="#ffffff" stroke-width="4" opacity="0.6"/><line x1="72" y1="192" x2="128" y2="192" stroke="#ffffff" stroke-width="4" opacity="0.6"/>`;
    case 'rainbow':
      // v6: a rainbow hoodie — a cosy hoodie with rainbow stripes.
      return `<rect x="68" y="130" width="64" height="66" rx="18" fill="#ff6b6b"/><line x1="68" y1="146" x2="132" y2="146" stroke="#fb8c00" stroke-width="6"/><line x1="68" y1="158" x2="132" y2="158" stroke="#f2c94c" stroke-width="6"/><line x1="68" y1="170" x2="132" y2="170" stroke="#51cf66" stroke-width="6"/><line x1="68" y1="182" x2="132" y2="182" stroke="#4dabff" stroke-width="6"/><path d="M86 130 Q100 118 114 130" fill="none" stroke="#e63946" stroke-width="4"/>`;
    case 'sport':
      // v7: a sports jersey — a striped top with a big number 7.
      return `<rect x="68" y="130" width="64" height="66" rx="18" fill="#51cf66"/><rect x="68" y="148" width="64" height="8" fill="#ffffff"/><rect x="68" y="168" width="64" height="8" fill="#ffffff"/><text x="100" y="196" text-anchor="middle" font-size="26" font-weight="bold" fill="#ffffff">7</text>`;
    case 'pirate':
      // v8: a pirate shirt — navy with white stripes and a gold coin button.
      return `<rect x="68" y="130" width="64" height="66" rx="18" fill="#2b3a55"/><rect x="68" y="146" width="64" height="8" fill="#ffffff"/><rect x="68" y="166" width="64" height="8" fill="#ffffff"/><rect x="68" y="186" width="64" height="8" fill="#ffffff"/><circle cx="100" cy="156" r="6" fill="#f2c94c" stroke="#b8860b" stroke-width="1.5"/>`;
    case 'astronaut':
      // v9: an astronaut suit — white with a grey chest panel and coloured buttons.
      return `<rect x="68" y="130" width="64" height="66" rx="18" fill="#f5f5f5" stroke="#b8c4cc" stroke-width="2"/><rect x="82" y="142" width="36" height="26" rx="6" fill="#b8c4cc"/><circle cx="92" cy="152" r="3.5" fill="#e63946"/><circle cx="104" cy="152" r="3.5" fill="#51cf66"/><circle cx="110" cy="162" r="3.5" fill="#4dabff"/><line x1="100" y1="168" x2="100" y2="196" stroke="#b8c4cc" stroke-width="3"/>`;
    case 'tuxedo':
      // v10: a smart tuxedo — black jacket, white shirt front, gold buttons.
      return `<rect x="68" y="130" width="64" height="66" rx="18" fill="#222222"/><path d="M90 130 L100 158 L110 130 L110 196 L90 196 Z" fill="#ffffff"/><circle cx="100" cy="150" r="3" fill="#f2c94c"/><circle cx="100" cy="168" r="3" fill="#f2c94c"/><circle cx="100" cy="186" r="3" fill="#f2c94c"/>`;
    case 'raincoat':
      // v11: a sunny yellow raincoat — hood arc, white buttons, a belt line.
      return `<rect x="68" y="130" width="64" height="66" rx="18" fill="#f2c94c"/><path d="M86 130 Q100 118 114 130" fill="none" stroke="#e8b93a" stroke-width="4"/><circle cx="100" cy="150" r="3.5" fill="#ffffff"/><circle cx="100" cy="168" r="3.5" fill="#ffffff"/><circle cx="100" cy="186" r="3.5" fill="#ffffff"/><rect x="68" y="188" width="64" height="6" fill="#e8b93a"/>`;
    case 'winter-coat':
      // v12: a puffy winter coat — thick body, fur-trimmed collar and cuffs.
      return `<rect x="66" y="128" width="68" height="68" rx="20" fill="#e63946"/><path d="M84 128 Q100 116 116 128 L116 140 Q100 132 84 140 Z" fill="#ffffff"/><rect x="66" y="148" width="68" height="6" fill="#ffffff" opacity="0.7"/><rect x="66" y="166" width="68" height="6" fill="#ffffff" opacity="0.7"/><circle cx="100" cy="158" r="3.5" fill="#ffffff"/><circle cx="100" cy="178" r="3.5" fill="#ffffff"/>`;
    case 'elf-suit':
      // v13: a green elf tunic with a gold belt and white collar points.
      return `<rect x="68" y="130" width="64" height="66" rx="18" fill="#2e7d32"/><path d="M78 130 L88 144 L98 130 L108 144 L118 130 L118 138 L108 150 L98 138 L88 150 L78 138 Z" fill="#ffffff"/><rect x="68" y="172" width="64" height="10" fill="#222222"/><rect x="92" y="170" width="16" height="14" rx="3" fill="none" stroke="#f2c94c" stroke-width="3"/><circle cx="100" cy="158" r="3.5" fill="#f2c94c"/>`;
    case 'party-suit':
      // v14: a party suit — a purple jacket with confetti dots and a gold star.
      return `<rect x="68" y="130" width="64" height="66" rx="18" fill="#6a3fb5"/><circle cx="84" cy="148" r="3.5" fill="#ff6b6b"/><circle cx="116" cy="144" r="3.5" fill="#51cf66"/><circle cx="88" cy="182" r="3.5" fill="#4dabff"/><circle cx="118" cy="186" r="3.5" fill="#ff8fab"/><path d="M100 156 l3.5 8 9 1 -6.5 6 1.5 9 -8 -4.5 -8 4.5 1.5 -9 -6.5 -6 9 -1 Z" fill="#f2c94c"/><rect x="68" y="190" width="64" height="6" fill="#f2c94c"/>`;
    case 'safari-suit':
      // v15: a khaki safari suit with big pockets and a brown belt.
      return `<rect x="68" y="130" width="64" height="66" rx="18" fill="#c9b458"/><line x1="100" y1="134" x2="100" y2="196" stroke="#a08c3a" stroke-width="3"/><rect x="76" y="146" width="16" height="14" rx="3" fill="#a08c3a"/><rect x="108" y="146" width="16" height="14" rx="3" fill="#a08c3a"/><rect x="68" y="178" width="64" height="9" fill="#8d5524"/><rect x="93" y="176" width="14" height="13" rx="3" fill="none" stroke="#f2c94c" stroke-width="3"/>`;
    case 'snowman-suit':
      // v16: a snowman suit, white with coal buttons and a red scarf stripe.
      return `<rect x="68" y="130" width="64" height="66" rx="18" fill="#ffffff" stroke="#bcd9f2" stroke-width="2"/><rect x="68" y="132" width="64" height="12" fill="#e63946"/><rect x="112" y="144" width="12" height="26" rx="5" fill="#e63946"/><circle cx="100" cy="158" r="4" fill="#222222"/><circle cx="100" cy="174" r="4" fill="#222222"/><circle cx="100" cy="190" r="4" fill="#222222"/>`;
    case 'clock-keeper-suit':
      // v17: a teal clock keeper suit with a clock face on the chest.
      return `<rect x="68" y="130" width="64" height="66" rx="18" fill="#0f766e"/><circle cx="100" cy="164" r="18" fill="#ffffff" stroke="#f2c94c" stroke-width="3"/><line x1="100" y1="164" x2="100" y2="153" stroke="#222222" stroke-width="3" stroke-linecap="round"/><line x1="100" y1="164" x2="109" y2="164" stroke="#222222" stroke-width="3" stroke-linecap="round"/><circle cx="100" cy="164" r="2.5" fill="#222222"/><rect x="68" y="188" width="64" height="6" fill="#f2c94c"/>`;
    default: // casual — an everyday tee
      return `<rect x="68" y="130" width="64" height="66" rx="18" fill="#4dabff"/><path d="M88 130 Q100 140 112 130" fill="none" stroke="#2f6fb2" stroke-width="3"/>`;
  }
}

// Legs are skin first; the pants choice covers them (shorts leave the
// lower legs bare, the skirt flares over the top of them).
function pantsSvg(pants, skin) {
  const legs = `<rect x="78" y="196" width="18" height="34" rx="6" fill="${skin}"/><rect x="104" y="196" width="18" height="34" rx="6" fill="${skin}"/>`;
  switch (pants) {
    case 'shorts':
      return legs + `<rect x="78" y="196" width="18" height="18" rx="5" fill="#c9a227"/><rect x="104" y="196" width="18" height="18" rx="5" fill="#c9a227"/>`;
    case 'skirt':
      return legs + `<path d="M66 194 L134 194 L144 224 L56 224 Z" fill="#ff8fab"/><rect x="66" y="192" width="68" height="8" fill="#e75480"/>`;
    case 'leggings':
      return legs + `<rect x="78" y="196" width="18" height="34" rx="6" fill="#9775fa"/><rect x="104" y="196" width="18" height="34" rx="6" fill="#9775fa"/><circle cx="87" cy="214" r="2.5" fill="#ffffff"/><circle cx="113" cy="222" r="2.5" fill="#ffffff"/>`;
    default: // jeans
      return legs + `<rect x="78" y="196" width="18" height="34" rx="6" fill="#4a6fa5"/><rect x="104" y="196" width="18" height="34" rx="6" fill="#4a6fa5"/><line x1="82" y1="200" x2="82" y2="226" stroke="#2f4a6e" stroke-width="2"/><line x1="108" y1="200" x2="108" y2="226" stroke="#2f4a6e" stroke-width="2"/>`;
  }
}

function shoesSvg(shoes) {
  switch (shoes) {
    case 'boots':
      return `<rect x="76" y="216" width="22" height="26" rx="6" fill="#8d5524"/><rect x="102" y="216" width="22" height="26" rx="6" fill="#8d5524"/><rect x="76" y="216" width="22" height="6" fill="#5b3a1e"/><rect x="102" y="216" width="22" height="6" fill="#5b3a1e"/>`;
    case 'sandals':
      return `<rect x="74" y="232" width="26" height="8" rx="4" fill="#d2a679"/><rect x="100" y="232" width="26" height="8" rx="4" fill="#d2a679"/><line x1="80" y1="232" x2="94" y2="226" stroke="#8d5524" stroke-width="2"/><line x1="106" y1="232" x2="120" y2="226" stroke="#8d5524" stroke-width="2"/>`;
    case 'hero-boots':
      return `<rect x="76" y="216" width="22" height="26" rx="6" fill="#1e88e5"/><rect x="102" y="216" width="22" height="26" rx="6" fill="#1e88e5"/><rect x="76" y="216" width="22" height="6" fill="#f2c94c"/><rect x="102" y="216" width="22" height="6" fill="#f2c94c"/>`;
    case 'moon-boots':
      // v10: chunky silver moon boots — big rounded boots with a gold stripe.
      return `<rect x="74" y="212" width="26" height="30" rx="10" fill="#cfd8dc" stroke="#90a4ae" stroke-width="2"/><rect x="100" y="212" width="26" height="30" rx="10" fill="#cfd8dc" stroke="#90a4ae" stroke-width="2"/><rect x="74" y="222" width="26" height="5" fill="#f2c94c"/><rect x="100" y="222" width="26" height="5" fill="#f2c94c"/>`;
    case 'rain-boots':
      // v11: sunny yellow rain boots to match the raincoat — chunky with a white stripe.
      return `<rect x="74" y="212" width="26" height="30" rx="10" fill="#f2c94c" stroke="#e8b93a" stroke-width="2"/><rect x="100" y="212" width="26" height="30" rx="10" fill="#f2c94c" stroke="#e8b93a" stroke-width="2"/><rect x="74" y="222" width="26" height="5" fill="#ffffff"/><rect x="100" y="222" width="26" height="5" fill="#ffffff"/>`;
    case 'snow-boots':
      // v12: chunky white snow boots with a fluffy fur trim on top.
      return `<rect x="74" y="212" width="26" height="30" rx="10" fill="#f5f5f5" stroke="#b8c4cc" stroke-width="2"/><rect x="100" y="212" width="26" height="30" rx="10" fill="#f5f5f5" stroke="#b8c4cc" stroke-width="2"/><rect x="74" y="212" width="26" height="8" rx="4" fill="#ffffff" stroke="#cfd8dc" stroke-width="1"/><rect x="100" y="212" width="26" height="8" rx="4" fill="#ffffff" stroke="#cfd8dc" stroke-width="1"/><rect x="74" y="228" width="26" height="5" fill="#4dabff"/><rect x="100" y="228" width="26" height="5" fill="#4dabff"/>`;
    default: // sneakers
      return `<rect x="74" y="228" width="26" height="14" rx="7" fill="#ffffff" stroke="#dfe6e9" stroke-width="1"/><rect x="100" y="228" width="26" height="14" rx="7" fill="#ffffff" stroke="#dfe6e9" stroke-width="1"/><rect x="74" y="232" width="26" height="4" fill="#e63946"/><rect x="100" y="232" width="26" height="4" fill="#e63946"/>`;
  }
}

// Armor is a shiny overlay: shoulder pads plus a chest plate, worn over
// the outfit. 'none' draws nothing.
function armorSvg(armor) {
  const colors = {
    knight: { main: '#b8c4cc', edge: '#7f8c8d', plate: '#cfd8dc' },
    star: { main: '#f2c94c', edge: '#b8860b', plate: '#ffe066' },
    dragon: { main: '#2e7d32', edge: '#1b5e20', plate: '#43a047' },
  }[armor];
  if (!colors) return '';
  const emblem =
    armor === 'star'
      ? `<path d="M100 152 l3 7 8 1 -6 5 1.5 8 -6.5 -4 -6.5 4 1.5 -8 -6 -5 8 -1 Z" fill="#b8860b"/>`
      : armor === 'dragon'
        ? `<path d="M88 168 Q94 158 100 168 Q106 158 112 168" fill="none" stroke="#1b5e20" stroke-width="2.5"/>`
        : `<circle cx="88" cy="154" r="2.5" fill="#7f8c8d"/><circle cx="112" cy="154" r="2.5" fill="#7f8c8d"/><circle cx="88" cy="172" r="2.5" fill="#7f8c8d"/><circle cx="112" cy="172" r="2.5" fill="#7f8c8d"/>`;
  return `<circle cx="68" cy="136" r="13" fill="${colors.main}" stroke="${colors.edge}" stroke-width="2"/><circle cx="132" cy="136" r="13" fill="${colors.main}" stroke="${colors.edge}" stroke-width="2"/><rect x="80" y="142" width="40" height="40" rx="10" fill="${colors.plate}" stroke="${colors.edge}" stroke-width="2"/>${emblem}`;
}

// Big anime eyes: large gradient irises with big sparkle highlights, a
// thick upper lash line with flicks at the outer corners, a tiny nose dot,
// blush and a small open smile — the chibi face.
function faceSvg() {
  return `
    <defs>
      <radialGradient id="irisGrad" cx="50%" cy="30%" r="72%">
        <stop offset="0%" stop-color="#f2c063"/>
        <stop offset="45%" stop-color="#b57a35"/>
        <stop offset="100%" stop-color="#5d3a1a"/>
      </radialGradient>
    </defs>
    <ellipse cx="58" cy="98" rx="9" ry="14" fill="#e88ca0" opacity="0.16"/>
    <ellipse cx="142" cy="98" rx="9" ry="14" fill="#e88ca0" opacity="0.16"/>
    <path d="M65 63 Q77 57 89 62" fill="none" stroke="#6b4423" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
    <path d="M111 62 Q123 57 135 63" fill="none" stroke="#6b4423" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
    <ellipse cx="77" cy="84" rx="14" ry="19" fill="#ffffff"/>
    <ellipse cx="123" cy="84" rx="14" ry="19" fill="#ffffff"/>
    <ellipse cx="77" cy="86" rx="9.5" ry="13.5" fill="url(#irisGrad)" stroke="#3a2415" stroke-width="1.5"/>
    <ellipse cx="123" cy="86" rx="9.5" ry="13.5" fill="url(#irisGrad)" stroke="#3a2415" stroke-width="1.5"/>
    <ellipse cx="77" cy="94" rx="6" ry="4.5" fill="#ffd98a" opacity="0.55"/>
    <ellipse cx="123" cy="94" rx="6" ry="4.5" fill="#ffd98a" opacity="0.55"/>
    <ellipse cx="77" cy="88" rx="4.6" ry="7.5" fill="#241812"/>
    <ellipse cx="123" cy="88" rx="4.6" ry="7.5" fill="#241812"/>
    <path d="M72 72 l1.8 4.2 4.2 1.8 -4.2 1.8 -1.8 4.2 -1.8 -4.2 -4.2 -1.8 4.2 -1.8 Z" fill="#ffffff"/>
    <path d="M118 72 l1.8 4.2 4.2 1.8 -4.2 1.8 -1.8 4.2 -1.8 -4.2 -4.2 -1.8 4.2 -1.8 Z" fill="#ffffff"/>
    <circle cx="82" cy="93" r="2.2" fill="#ffffff"/>
    <circle cx="128" cy="93" r="2.2" fill="#ffffff"/>
    <path d="M63 76 Q77 58 91 76" fill="none" stroke="#241812" stroke-width="5" stroke-linecap="round"/>
    <path d="M109 76 Q123 58 137 76" fill="none" stroke="#241812" stroke-width="5" stroke-linecap="round"/>
    <path d="M63 76 L56 70 M67 69 L62 62 M137 76 L144 70 M133 69 L138 62" stroke="#241812" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M68 99 L65 103 M132 99 L135 103" stroke="#241812" stroke-width="2.5" stroke-linecap="round" opacity="0.7"/>
    <path d="M99 99 Q101 101 99 103" fill="none" stroke="#d98e5f" stroke-width="2" stroke-linecap="round"/>
    <g stroke="#ff8fab" stroke-width="2.4" stroke-linecap="round" opacity="0.75">
      <path d="M58 98 L68 103 M60 104 L69 108 M132 103 L142 98 M131 108 L140 104"/>
    </g>
    <ellipse cx="65" cy="103" rx="10" ry="5" fill="#ff9aa2" opacity="0.45"/>
    <ellipse cx="135" cy="103" rx="10" ry="5" fill="#ff9aa2" opacity="0.45"/>
    <path d="M90 108 Q100 121 110 108 Q100 112 90 108 Z" fill="#a94438"/>
    <path d="M95 113 Q100 117 105 113 Q100 111 95 113 Z" fill="#ff8fab"/>`;
}

function avatarSvg() {
  const a = state.avatar;
  const sparkle = (x, y, r, fill) =>
    `<path d="M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z" fill="${fill}" opacity="0.85"/>`;
  return `
  <svg viewBox="0 0 200 260" role="img" aria-label="Your avatar" class="avatar-svg">
    <defs>
      <clipPath id="outfitShade"><rect x="62" y="126" width="76" height="74" rx="20"/></clipPath>
    </defs>
    <ellipse cx="100" cy="250" rx="54" ry="7" fill="#2b2118" opacity="0.14"/>
    ${sparkle(26, 46, 9, '#f2c94c')}
    ${sparkle(174, 60, 7, '#ff8fab')}
    ${sparkle(22, 152, 6, '#4dabff')}
    ${sparkle(178, 178, 8, '#f2c94c')}
    ${a.accessory === 'cape' ? capeSvg() : ''}
    ${pantsSvg(a.pants, a.skin)}
    ${shoesSvg(a.shoes)}
    ${outfitSvg(a.outfit)}
    <g clip-path="url(#outfitShade)">
      <path d="M70 126 L84 126 Q76 164 82 200 L66 200 Z" fill="#ffffff" opacity="0.16"/>
      <path d="M118 126 L138 126 L138 200 L116 200 Q124 164 118 126 Z" fill="#000000" opacity="0.08"/>
    </g>
    <path d="M72 138 Q53 148 54 176 Q55 193 65 192 Q74 191 75 168 L77 144 Z" fill="${a.skin}" stroke="rgba(91,58,30,0.25)" stroke-width="2"/>
    <path d="M128 138 Q147 148 146 176 Q145 193 135 192 Q126 191 125 168 L123 144 Z" fill="${a.skin}" stroke="rgba(91,58,30,0.25)" stroke-width="2"/>
    <circle cx="64" cy="190" r="8" fill="${a.skin}" stroke="rgba(91,58,30,0.25)" stroke-width="2"/>
    <circle cx="136" cy="190" r="8" fill="${a.skin}" stroke="rgba(91,58,30,0.25)" stroke-width="2"/>
    ${armorSvg(a.armor)}
    <rect x="92" y="116" width="16" height="16" rx="5" fill="${a.skin}"/>
    <ellipse cx="100" cy="129" rx="17" ry="6" fill="#000000" opacity="0.12"/>
    <ellipse cx="47" cy="82" rx="8" ry="11" fill="${a.skin}" stroke="rgba(91,58,30,0.2)" stroke-width="2"/>
    <ellipse cx="153" cy="82" rx="8" ry="11" fill="${a.skin}" stroke="rgba(91,58,30,0.2)" stroke-width="2"/>
    <ellipse cx="47" cy="82" rx="3.5" ry="6" fill="#e88ca0" opacity="0.45"/>
    <ellipse cx="153" cy="82" rx="3.5" ry="6" fill="#e88ca0" opacity="0.45"/>
    <path d="M100 22 C133 22 153 45 153 77 C153 105 133 125 100 131 C67 125 47 105 47 77 C47 45 67 22 100 22 Z" fill="${a.skin}" stroke="rgba(91,58,30,0.22)" stroke-width="2"/>
    ${faceSvg()}
    ${hairSvg(a.hairStyle, a.hairColor)}
    ${hatSvg(a.hat)}
    ${accessorySvg(a.accessory)}
  </svg>`;
}

function renderAvatar() {
  $('#avatar-preview').innerHTML = avatarSvg();
}

function renderShop() {
  const slots = [
    ['skin', 'Skin colour'],
    ['hairStyle', 'Hair style'],
    ['hairColor', 'Hair colour'],
    ['hat', 'Hats'],
    ['outfit', 'Outfits'],
    ['pants', 'Pants'],
    ['shoes', 'Shoes'],
    ['armor', 'Armor'],
    ['accessory', 'Accessories'],
  ];
  $('#shop').innerHTML = slots
    .map(([slot, label]) => {
      const items = SHOP.filter((i) => i.slot === slot);
      const buttons = items
        .map((item) => {
          const owned = state.owned.includes(item.id);
          const equipped = state.avatar[slot] === item.value;
          const swatch =
            slot === 'skin' || slot === 'hairColor'
              ? `<span class="swatch" style="background:${item.value}"></span>`
              : '';
          const tag = equipped ? 'Wearing it!' : owned ? `Wear it` : `${item.price} coins`;
          return `<ion-button class="shop-item" data-item="${item.id}" fill="${equipped ? 'solid' : 'outline'}" color="${equipped ? 'success' : 'primary'}">${swatch}${item.name}<br><small>${tag}</small></ion-button>`;
        })
        .join('');
      return `<h3>${label}</h3><div class="shop-row">${buttons}</div>`;
    })
    .join('');

  document.querySelectorAll('.shop-item').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const before = unlockedAchievements(state);
      const result = buyOrEquip(state, btn.dataset.item);
      if (!result.ok) {
        await toast(`You need ${result.price} coins for that — finish a quest!`, 'warning');
        return;
      }
      save();
      renderCoins();
      renderAvatar();
      renderShop();
      renderStars();
      announceNewBadges(before);
      if (result.action === 'bought') {
        await toast(`You bought it! Looking great!`, 'success');
      }
    });
  });
}

// ---------- quests ----------
let activeCategory = 'all'; // filter only — not saved, resets to "all" each visit

function renderCategoryFilters() {
  const wrap = $('#category-filters');
  const chips = [{ id: 'all', name: 'All', color: '#636e72' }, ...CATEGORIES];
  wrap.innerHTML = '';
  for (const cat of chips) {
    const chip = document.createElement('ion-chip');
    chip.textContent = cat.name;
    chip.color = activeCategory === cat.id ? 'primary' : 'medium';
    chip.setAttribute('outline', activeCategory === cat.id ? 'false' : 'true');
    chip.addEventListener('click', () => {
      activeCategory = cat.id;
      renderCategoryFilters();
      renderTasks();
    });
    wrap.append(chip);
  }
}

function renderTasks() {
  const list = $('#task-list');
  list.innerHTML = '';
  const visible = tasksByCategory(state, activeCategory);
  if (visible.length === 0) {
    const empty = document.createElement('ion-item');
    empty.innerHTML = '<ion-label><p>No quests in this group yet — add one below!</p></ion-label>';
    list.append(empty);
  }
  for (const task of visible) {
    const item = document.createElement('ion-item');
    const checkbox = document.createElement('ion-checkbox');
    checkbox.setAttribute('slot', 'start');
    checkbox.checked = task.done;
    checkbox.setAttribute('aria-label', task.title);
    checkbox.addEventListener('ionChange', async () => {
      const before = unlockedAchievements(state);
      const result = toggleTask(state, task.id);
      save();
      renderCoins();
      renderTasks();
      renderProgress();
      renderStars();
      announceNewBadges(before);
      if (result.done) {
        const streak = state.streak.count;
        await toast(`Nice work! +${task.coins} coins!${streak > 1 ? ` 🔥 ${streak}-day streak!` : ''}`, 'success');
      }
    });
    const label = document.createElement('ion-label');
    const cat = categoryById(task.category);
    label.innerHTML = `<h2>${escapeHtml(task.title)}</h2><p>+${task.coins} coins · ${cat ? cat.name : 'Home'}</p>`;
    if (task.done) label.classList.add('task-done');
    item.append(checkbox, label);
    // Focus on this quest: the timer counts down for this one quest.
    if (!task.done) {
      const focus = document.createElement('ion-button');
      focus.setAttribute('slot', 'end');
      focus.setAttribute('fill', 'outline');
      focus.setAttribute('size', 'small');
      focus.setAttribute('color', timer.taskId === task.id ? 'success' : 'tertiary');
      focus.textContent = timer.taskId === task.id ? 'Focusing ✓' : 'Focus';
      focus.setAttribute('aria-label', `Focus on ${task.title}`);
      focus.addEventListener('click', () => {
        timer.taskId = task.id;
        renderTasks();
        renderTimer();
        document.querySelector('#timer-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      item.append(focus);
    }
    if (task.custom) {
      const del = document.createElement('ion-button');
      del.setAttribute('slot', 'end');
      del.setAttribute('fill', 'clear');
      del.setAttribute('color', 'medium');
      del.textContent = '✕';
      del.setAttribute('aria-label', `Remove ${task.title}`);
      del.addEventListener('click', () => {
        if (timer.taskId === task.id) timer.taskId = null;
        removeTask(state, task.id);
        save();
        renderTasks();
        renderProgress();
        renderTimer();
      });
      item.append(del);
    }
    list.append(item);
  }
  renderProgress();
}

function renderProgress() {
  const done = tasksDoneCount(state);
  const total = state.tasks.length;
  $('#progress-label').textContent = `${done} of ${total} quests done today`;
  $('#progress-bar').value = total ? done / total : 0;
  const streak = state.streak || { count: 0, best: 0 };
  $('#streak-line').textContent =
    streak.count > 0
      ? `🔥 ${streak.count}-day streak!${streak.best > streak.count ? ` Best: ${streak.best} days.` : ' Keep it going tomorrow!'}`
      : 'Finish a quest today to start your streak! 🔥';
  $('#stats-line').textContent =
    `Quests finished: ${state.stats.tasksDone} · Games won: ${state.stats.gamesWon} · Stars tapped: ${state.stats.starsTapped} · Focus sessions: ${state.stats.timersFinished} · Colour Match right: ${state.stats.colourCorrect || 0} of ${state.stats.colourPlayed || 0} · Quick Math right: ${state.stats.mathCorrect || 0} of ${state.stats.mathPlayed || 0} · Word Builder right: ${state.stats.wordCorrect || 0} of ${state.stats.wordPlayed || 0} · Pattern Power right: ${state.stats.patternCorrect || 0} of ${state.stats.patternPlayed || 0} · Counting Stars right: ${state.stats.countCorrect || 0} of ${state.stats.countPlayed || 0} · Shape Sorter right: ${state.stats.shapeCorrect || 0} of ${state.stats.shapePlayed || 0} · Odd One Out right: ${state.stats.oddCorrect || 0} of ${state.stats.oddPlayed || 0} · What's Next? right: ${state.stats.seqCorrect || 0} of ${state.stats.seqPlayed || 0} · Rhyme Time right: ${state.stats.rhymeCorrect || 0} of ${state.stats.rhymePlayed || 0} · Opposite Day right: ${state.stats.oppositeCorrect || 0} of ${state.stats.oppositePlayed || 0} · Animal Babies right: ${state.stats.animalCorrect || 0} of ${state.stats.animalPlayed || 0} · Feelings Faces right: ${state.stats.feelingCorrect || 0} of ${state.stats.feelingPlayed || 0} · Time Teller right: ${state.stats.clockCorrect || 0} of ${state.stats.clockPlayed || 0}`;
}

// ---------- v4: weekly rewards, achievements, summary ----------
// Snapshot the unlocked badges before an action, then celebrate any
// badge the action just earned.
function announceNewBadges(before) {
  const now = unlockedAchievements(state);
  for (const id of now) {
    if (before.includes(id)) continue;
    const badge = ACHIEVEMENTS.find((a) => a.id === id);
    if (badge) toast(`New badge! ${badge.icon} ${badge.title} — ${badge.text}`, 'success');
  }
}

// The "My Stars" tab: this week's reward progress, the badge wall, and
// a summary of everything the child has done so far.
function renderStars() {
  const status = weeklyRewardStatus(state);
  const summary = weeklySummary(state);
  $('#weekly-line').textContent = status.claimed
    ? `You claimed your ${WEEKLY_REWARD_COINS}-coin star reward this week! Come back next week for a new one.`
    : status.claimable
      ? `You did it! ${status.quests} of ${WEEKLY_QUEST_GOAL} quests this week — tap below to claim your ${WEEKLY_REWARD_COINS}-coin star reward!`
      : `Finish ${WEEKLY_QUEST_GOAL} quests this week to earn a ${WEEKLY_REWARD_COINS}-coin star reward!`;
  $('#weekly-progress-label').textContent = `${status.quests} of ${WEEKLY_QUEST_GOAL} quests this week`;
  $('#weekly-progress-bar').value = Math.min(1, status.quests / WEEKLY_QUEST_GOAL);
  const claimBtn = $('#weekly-claim-btn');
  claimBtn.disabled = !status.claimable;
  claimBtn.textContent = status.claimed
    ? 'Reward claimed! ⭐'
    : `Claim my ${WEEKLY_REWARD_COINS} coins! ⭐`;
  const unlocked = unlockedAchievements(state);
  $('#achievements-grid').innerHTML = ACHIEVEMENTS.map((badge) => {
    const got = unlocked.includes(badge.id);
    return `<div class="badge ${got ? 'badge-unlocked' : 'badge-locked'}" aria-label="${got ? 'Earned: ' : 'Not yet earned: '}${badge.title}">
      <span class="badge-icon">${got ? badge.icon : '🔒'}</span>
      <span class="badge-title">${badge.title}</span>
      <span class="badge-text">${badge.text}</span>
    </div>`;
  }).join('');
  $('#achievements-line').textContent = `${summary.badgesUnlocked} of ${summary.badgesTotal} badges earned — keep going!`;
  $('#summary-line').innerHTML =
    `Quests finished: <b>${summary.tasksDone}</b> · Games won: <b>${summary.gamesWon}</b> (Memory Match: <b>${summary.memoryWins}</b>)<br>` +
    `Stars tapped: <b>${summary.starsTapped}</b> · Focus sessions: <b>${summary.timersFinished}</b><br>` +
    `Colour Match right: <b>${summary.colourCorrect}</b> of <b>${summary.colourPlayed}</b> · Quick Math right: <b>${summary.mathCorrect}</b> of <b>${summary.mathPlayed}</b> · Word Builder right: <b>${summary.wordCorrect}</b> of <b>${summary.wordPlayed}</b> · Pattern Power right: <b>${summary.patternCorrect}</b> of <b>${summary.patternPlayed}</b> · Counting Stars right: <b>${summary.countCorrect}</b> of <b>${summary.countPlayed}</b> · Shape Sorter right: <b>${summary.shapeCorrect}</b> of <b>${summary.shapePlayed}</b> · Odd One Out right: <b>${summary.oddCorrect}</b> of <b>${summary.oddPlayed}</b> · What's Next? right: <b>${summary.seqCorrect}</b> of <b>${summary.seqPlayed}</b> · Rhyme Time right: <b>${summary.rhymeCorrect}</b> of <b>${summary.rhymePlayed}</b> · Opposite Day right: <b>${summary.oppositeCorrect}</b> of <b>${summary.oppositePlayed}</b> · Animal Babies right: <b>${summary.animalCorrect}</b> of <b>${summary.animalPlayed}</b> · Feelings Faces right: <b>${summary.feelingCorrect}</b> of <b>${summary.feelingPlayed}</b> · Time Teller right: <b>${summary.clockCorrect}</b> of <b>${summary.clockPlayed}</b> · Best streak: <b>${summary.bestStreak} days</b><br>` +
    `This week: <b>${summary.weeklyQuests}</b> quests · <b>${summary.weeklyGames}</b> games won · <b>${summary.weeklyFocus}</b> focus sessions`;
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

// ---------- focus timer ----------
// v2: the timer can focus on one chosen quest. Finishing the session
// ticks that quest off (its coins included) plus the +5 focus bonus.
const timer = { total: 600, left: 600, running: false, handle: null, taskId: null };

function focusedTask() {
  return timer.taskId ? state.tasks.find((t) => t.id === timer.taskId) || null : null;
}

function renderTimer() {
  const mins = Math.floor(timer.left / 60);
  const secs = String(timer.left % 60).padStart(2, '0');
  $('#timer-label').textContent = `${mins}:${secs}`;
  $('#timer-bar').value = timer.total ? 1 - timer.left / timer.total : 0;
  $('#timer-toggle').textContent = timer.running ? 'Pause' : 'Start';
  const task = focusedTask();
  $('#timer-focus-line').textContent = task
    ? `Focusing on: ${task.title} — finish the timer and this quest is done!`
    : 'No quest picked — tap Focus on a quest, or just focus on anything!';
}

function stopTimer() {
  if (timer.handle) clearInterval(timer.handle);
  timer.handle = null;
  timer.running = false;
}

// ---------- memory match ----------
const memory = { deck: [], flipped: [], matched: new Set(), lock: false, moves: 0 };

function renderMemory() {
  const grid = $('#memory-grid');
  grid.innerHTML = '';
  memory.deck.forEach((card, index) => {
    const el = document.createElement('button');
    el.className = 'memory-card';
    el.type = 'button';
    el.setAttribute('aria-label', `Memory card ${index + 1}`);
    const faceUp = memory.flipped.includes(index) || memory.matched.has(index);
    if (faceUp) {
      el.classList.add('face-up');
      el.innerHTML = `<span class="shape shape-${card.shape}" style="background:${card.color}"></span>`;
    } else {
      el.textContent = '?';
    }
    el.addEventListener('click', () => flipMemory(index));
    grid.append(el);
  });
  $('#memory-status').textContent =
    memory.matched.size === memory.deck.length && memory.deck.length > 0
      ? `You did it in ${memory.moves} tries! +${MEMORY_WIN_COINS} coins!`
      : `Pairs found: ${memory.matched.size / 2} of ${memory.deck.length / 2}`;
}

function flipMemory(index) {
  if (memory.lock || memory.flipped.includes(index) || memory.matched.has(index)) return;
  memory.flipped.push(index);
  if (memory.flipped.length === 2) {
    memory.moves += 1;
    const [a, b] = memory.flipped;
    if (isMemoryMatch(memory.deck[a], memory.deck[b])) {
      memory.matched.add(a);
      memory.matched.add(b);
      memory.flipped = [];
      renderMemory();
      if (memory.matched.size === memory.deck.length) {
        const before = unlockedAchievements(state);
        awardMemoryWin(state);
        save();
        renderCoins();
        renderProgress();
        renderStars();
        announceNewBadges(before);
        toast(`Memory champion! +${MEMORY_WIN_COINS} coins!`, 'success');
      }
    } else {
      memory.lock = true;
      renderMemory();
      setTimeout(() => {
        memory.flipped = [];
        memory.lock = false;
        renderMemory();
      }, 900);
    }
  }
  renderMemory();
}

// ---------- tap the star ----------
const starGame = { running: false, taps: 0, left: 30, moveHandle: null, tickHandle: null };

function placeStar() {
  const area = $('#star-area');
  const star = $('#star-target');
  const maxX = area.clientWidth - 72;
  const maxY = area.clientHeight - 72;
  star.style.left = `${Math.max(0, Math.floor(Math.random() * maxX))}px`;
  star.style.top = `${Math.max(0, Math.floor(Math.random() * maxY))}px`;
}

function endStarGame() {
  starGame.running = false;
  clearInterval(starGame.moveHandle);
  clearInterval(starGame.tickHandle);
  $('#star-target').style.display = 'none';
  $('#star-start').textContent = 'Play again';
  // Coins were already added live (+2 per tap); here we only record the
  // stats and report the total — do NOT award them a second time.
  const before = unlockedAchievements(state);
  state.stats.starsTapped += starGame.taps;
  const earned = starGame.taps * STAR_TAP_COINS;
  save();
  renderCoins();
  renderProgress();
  renderStars();
  announceNewBadges(before);
  toast(`You tapped ${starGame.taps} stars and earned ${earned} coins!`, 'success');
}

// ---------- colour match ----------
// v3: read the colour word, tap the button in that colour. 10 rounds;
// +2 coins per right tap, +10 bonus for finishing the game.
const colourGame = { playing: false, round: 0, correct: 0, current: null };

function renderColour() {
  const target = $('#colour-target');
  const options = $('#colour-options');
  const status = $('#colour-status');
  if (!colourGame.playing) {
    target.textContent = 'Press Start and match the colour!';
    options.innerHTML = '';
    status.textContent = `${COLOUR_ROUNDS} rounds · +2 coins for every right tap · finish all ${COLOUR_ROUNDS} for a +${COLOUR_GAME_BONUS_COINS} bonus!`;
    $('#colour-start').textContent = 'Start game';
    return;
  }
  target.textContent = `Tap the ${colourGame.current.target.name.toUpperCase()} button!`;
  options.innerHTML = '';
  for (const colour of colourGame.current.options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'colour-btn';
    btn.style.background = colour.color;
    btn.setAttribute('aria-label', `${colour.name} button`);
    btn.addEventListener('click', () => pickColour(colour.id));
    options.append(btn);
  }
  status.textContent = `Round ${colourGame.round} of ${COLOUR_ROUNDS} · ${colourGame.correct} right so far`;
  $('#colour-start').textContent = 'Playing…';
}

function pickColour(id) {
  if (!colourGame.playing || !colourGame.current) return;
  const right = isColourPickCorrect(colourGame.current, id);
  awardColourPick(state, right);
  if (right) colourGame.correct += 1;
  save();
  renderCoins();
  if (colourGame.round >= COLOUR_ROUNDS) {
    colourGame.playing = false;
    const before = unlockedAchievements(state);
    const bonus = awardColourGameWin(state);
    save();
    renderCoins();
    renderProgress();
    renderStars();
    announceNewBadges(before);
    renderColour();
    toast(`Colour Match done! ${colourGame.correct} of ${COLOUR_ROUNDS} right — +${bonus} bonus coins!`, 'success');
    return;
  }
  colourGame.round += 1;
  colourGame.current = createColourRound();
  renderColour();
}

// ---------- quick math ----------
// v6: solve a small sum, tap the right answer. 10 rounds;
// +2 coins per right answer, +10 bonus for finishing the game.
const mathGame = { playing: false, round: 0, correct: 0, current: null };

function renderMath() {
  const question = $('#math-question');
  const options = $('#math-options');
  const status = $('#math-status');
  if (!mathGame.playing) {
    question.textContent = 'Press Start and solve the sums!';
    options.innerHTML = '';
    status.textContent = `${QUICK_MATH_ROUNDS} rounds · +2 coins for every right answer · finish all ${QUICK_MATH_ROUNDS} for a +${QUICK_MATH_BONUS_COINS} bonus!`;
    $('#math-start').textContent = 'Start game';
    return;
  }
  question.textContent = `What is ${mathGame.current.question}?`;
  options.innerHTML = '';
  for (const value of mathGame.current.options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'math-btn';
    btn.textContent = String(value);
    btn.setAttribute('aria-label', `Answer ${value}`);
    btn.addEventListener('click', () => pickMath(value));
    options.append(btn);
  }
  status.textContent = `Round ${mathGame.round} of ${QUICK_MATH_ROUNDS} · ${mathGame.correct} right so far`;
  $('#math-start').textContent = 'Playing…';
}

function pickMath(value) {
  if (!mathGame.playing || !mathGame.current) return;
  const right = isQuickMathPickCorrect(mathGame.current, value);
  awardQuickMathPick(state, right);
  if (right) mathGame.correct += 1;
  save();
  renderCoins();
  if (mathGame.round >= QUICK_MATH_ROUNDS) {
    mathGame.playing = false;
    const before = unlockedAchievements(state);
    const bonus = awardQuickMathGameWin(state);
    save();
    renderCoins();
    renderProgress();
    renderStars();
    announceNewBadges(before);
    renderMath();
    toast(`Quick Math done! ${mathGame.correct} of ${QUICK_MATH_ROUNDS} right — +${bonus} bonus coins!`, 'success');
    return;
  }
  mathGame.round += 1;
  mathGame.current = createQuickMathRound();
  renderMath();
}

// ---------- word builder ----------
// v7: sound out a simple word, tap the missing letter. 10 rounds;
// +2 coins per right letter, +10 bonus for finishing the game.
const wordGame = { playing: false, round: 0, correct: 0, current: null };

function renderWord() {
  const question = $('#word-question');
  const options = $('#word-options');
  const status = $('#word-status');
  if (!wordGame.playing) {
    question.textContent = 'Press Start and finish the words!';
    options.innerHTML = '';
    status.textContent = `${WORD_BUILDER_ROUNDS} rounds · +2 coins for every right letter · finish all ${WORD_BUILDER_ROUNDS} for a +${WORD_BUILDER_BONUS_COINS} bonus!`;
    $('#word-start').textContent = 'Start game';
    return;
  }
  question.textContent = `Which letter is missing? ${wordGame.current.display}`;
  options.innerHTML = '';
  for (const letter of wordGame.current.options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'word-btn';
    btn.textContent = letter;
    btn.setAttribute('aria-label', `Letter ${letter}`);
    btn.addEventListener('click', () => pickWord(letter));
    options.append(btn);
  }
  status.textContent = `Round ${wordGame.round} of ${WORD_BUILDER_ROUNDS} · ${wordGame.correct} right so far`;
  $('#word-start').textContent = 'Playing…';
}

function pickWord(letter) {
  if (!wordGame.playing || !wordGame.current) return;
  const right = isWordBuilderPickCorrect(wordGame.current, letter);
  awardWordBuilderPick(state, right);
  if (right) wordGame.correct += 1;
  save();
  renderCoins();
  if (wordGame.round >= WORD_BUILDER_ROUNDS) {
    wordGame.playing = false;
    const before = unlockedAchievements(state);
    const bonus = awardWordBuilderGameWin(state);
    save();
    renderCoins();
    renderProgress();
    renderStars();
    announceNewBadges(before);
    renderWord();
    toast(`Word Builder done! ${wordGame.correct} of ${WORD_BUILDER_ROUNDS} right — +${bonus} bonus coins!`, 'success');
    return;
  }
  wordGame.round += 1;
  wordGame.current = createWordBuilderRound();
  renderWord();
}

// ---------- pattern power ----------
// v8: watch the coloured pads light up in a sequence, then tap them back
// in the same order. 10 rounds; the pattern grows from 3 pads to 5 as the
// game goes on. A round finished with no mistake is +2 coins; finishing
// all 10 rounds is a +10 bonus.
const patternGame = { playing: false, round: 0, correct: 0, sequence: [], position: 0, showing: false, timers: [] };

function clearPatternTimers() {
  for (const handle of patternGame.timers) clearTimeout(handle);
  patternGame.timers = [];
}

function lightPad(padId, on) {
  const pad = document.querySelector(`.pattern-pad[data-pad="${padId}"]`);
  if (pad) pad.classList.toggle('lit', on);
}

// Play the round's sequence back, one pad at a time. Taps are ignored
// while the pattern is showing, so a child can't tap ahead by accident.
function showPatternSequence() {
  patternGame.showing = true;
  patternGame.position = 0;
  renderPattern();
  patternGame.sequence.forEach((padId, index) => {
    patternGame.timers.push(setTimeout(() => lightPad(padId, true), 700 * index + 400));
    patternGame.timers.push(setTimeout(() => lightPad(padId, false), 700 * index + 950));
  });
  patternGame.timers.push(setTimeout(() => {
    patternGame.showing = false;
    renderPattern();
  }, 700 * patternGame.sequence.length + 500));
}

function renderPattern() {
  const question = $('#pattern-question');
  const pads = $('#pattern-pads');
  const status = $('#pattern-status');
  if (!patternGame.playing) {
    question.textContent = 'Press Start and watch the pattern!';
    pads.innerHTML = '';
    status.textContent = `${PATTERN_ROUNDS} rounds · +2 coins for every round with no mistakes · finish all ${PATTERN_ROUNDS} for a +${PATTERN_BONUS_COINS} bonus!`;
    $('#pattern-start').textContent = 'Start game';
    return;
  }
  question.textContent = patternGame.showing
    ? 'Watch the pattern…'
    : `Your turn — tap the pads in the same order! (${patternGame.position} of ${patternGame.sequence.length} tapped)`;
  pads.innerHTML = '';
  for (const pad of [{ id: 'red', color: '#ff6b6b' }, { id: 'blue', color: '#4dabff' }, { id: 'green', color: '#51cf66' }, { id: 'yellow', color: '#f2c94c' }]) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pattern-pad';
    btn.style.background = pad.color;
    btn.dataset.pad = pad.id;
    btn.setAttribute('aria-label', `${pad.id} pad`);
    btn.addEventListener('click', () => pickPattern(pad.id));
    pads.append(btn);
  }
  status.textContent = `Round ${patternGame.round} of ${PATTERN_ROUNDS} · ${patternGame.correct} rounds with no mistakes so far`;
  $('#pattern-start').textContent = 'Playing…';
}

function pickPattern(padId) {
  if (!patternGame.playing || patternGame.showing) return;
  // Flash the tapped pad so the child sees what they pressed.
  lightPad(padId, true);
  setTimeout(() => lightPad(padId, false), 250);
  const right = isPatternPickCorrect(patternGame.sequence, patternGame.position, padId);
  if (!right) {
    awardPatternRound(state, false);
    save();
    renderCoins();
    toast('Oops! That was not the pattern — watch the next one!', 'warning');
    advancePatternRound();
    return;
  }
  patternGame.position += 1;
  if (patternGame.position >= patternGame.sequence.length) {
    awardPatternRound(state, true);
    patternGame.correct += 1;
    save();
    renderCoins();
    advancePatternRound();
    return;
  }
  renderPattern();
}

function advancePatternRound() {
  if (patternGame.round >= PATTERN_ROUNDS) {
    clearPatternTimers();
    patternGame.playing = false;
    const before = unlockedAchievements(state);
    const bonus = awardPatternGameWin(state);
    save();
    renderCoins();
    renderProgress();
    renderStars();
    announceNewBadges(before);
    renderPattern();
    toast(`Pattern Power done! ${patternGame.correct} of ${PATTERN_ROUNDS} rounds with no mistakes — +${bonus} bonus coins!`, 'success');
    return;
  }
  patternGame.round += 1;
  patternGame.sequence = createPatternSequence(patternLengthForRound(patternGame.round));
  showPatternSequence();
}

// ---------- counting stars ----------
// v9: count the stars shown, tap the right number. 10 rounds;
// +2 coins per right count, +10 bonus for finishing the game.
const countGame = { playing: false, round: 0, correct: 0, current: null };

function renderCounting() {
  const question = $('#count-question');
  const stars = $('#count-stars');
  const options = $('#count-options');
  const status = $('#count-status');
  if (!countGame.playing) {
    question.textContent = 'Press Start and count the stars!';
    stars.textContent = '⭐⭐⭐';
    options.innerHTML = '';
    status.textContent = `${COUNTING_ROUNDS} rounds · +2 coins for every right count · finish all ${COUNTING_ROUNDS} for a +${COUNTING_BONUS_COINS} bonus!`;
    $('#count-start').textContent = 'Start game';
    return;
  }
  question.textContent = 'How many stars do you see?';
  stars.textContent = '⭐'.repeat(countGame.current.count);
  options.innerHTML = '';
  for (const value of countGame.current.options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'count-btn';
    btn.textContent = String(value);
    btn.setAttribute('aria-label', `Count ${value}`);
    btn.addEventListener('click', () => pickCount(value));
    options.append(btn);
  }
  status.textContent = `Round ${countGame.round} of ${COUNTING_ROUNDS} · ${countGame.correct} right so far`;
  $('#count-start').textContent = 'Playing…';
}

function pickCount(value) {
  if (!countGame.playing || !countGame.current) return;
  const right = isCountingPickCorrect(countGame.current, value);
  awardCountingPick(state, right);
  if (right) countGame.correct += 1;
  save();
  renderCoins();
  if (countGame.round >= COUNTING_ROUNDS) {
    countGame.playing = false;
    const before = unlockedAchievements(state);
    const bonus = awardCountingGameWin(state);
    save();
    renderCoins();
    renderProgress();
    renderStars();
    announceNewBadges(before);
    renderCounting();
    toast(`Counting Stars done! ${countGame.correct} of ${COUNTING_ROUNDS} right — +${bonus} bonus coins!`, 'success');
    return;
  }
  countGame.round += 1;
  countGame.current = createCountingRound();
  renderCounting();
}

// ---------- shape sorter ----------
// v10: read the shape name, tap the matching shape. 10 rounds;
// +2 coins per right tap, +10 bonus for finishing the game.
const shapeGame = { playing: false, round: 0, correct: 0, current: null };

// One shape drawn big enough to tap — a plain SVG shape in its colour.
function shapeSvg(shape) {
  const c = shape.color;
  switch (shape.id) {
    case 'circle':
      return `<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="24" fill="${c}"/></svg>`;
    case 'square':
      return `<svg viewBox="0 0 60 60" aria-hidden="true"><rect x="8" y="8" width="44" height="44" rx="6" fill="${c}"/></svg>`;
    case 'triangle':
      return `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M30 8 L54 52 L6 52 Z" fill="${c}"/></svg>`;
    case 'diamond':
      return `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M30 6 L54 30 L30 54 L6 30 Z" fill="${c}"/></svg>`;
    case 'star':
      return `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M30 6 l7 16 17 1 -13 11 4 17 -15 -9 -15 9 4 -17 -13 -11 17 -1 Z" fill="${c}"/></svg>`;
    case 'heart':
      return `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M30 52 C10 36 8 18 20 12 C26 9 30 14 30 18 C30 14 34 9 40 12 C52 18 50 36 30 52 Z" fill="${c}"/></svg>`;
    default:
      return '';
  }
}

function renderShape() {
  const question = $('#shape-question');
  const options = $('#shape-options');
  const status = $('#shape-status');
  if (!shapeGame.playing) {
    question.textContent = 'Press Start and find the shapes!';
    options.innerHTML = '';
    status.textContent = `${SHAPE_ROUNDS} rounds · +2 coins for every right shape · finish all ${SHAPE_ROUNDS} for a +${SHAPE_BONUS_COINS} bonus!`;
    $('#shape-start').textContent = 'Start game';
    return;
  }
  question.textContent = `Find the ${shapeGame.current.target.name}!`;
  options.innerHTML = '';
  for (const shape of shapeGame.current.options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shape-btn';
    btn.innerHTML = shapeSvg(shape);
    btn.setAttribute('aria-label', shape.name);
    btn.addEventListener('click', () => pickShape(shape.id));
    options.append(btn);
  }
  status.textContent = `Round ${shapeGame.round} of ${SHAPE_ROUNDS} · ${shapeGame.correct} right so far`;
  $('#shape-start').textContent = 'Playing…';
}

function pickShape(shapeId) {
  if (!shapeGame.playing || !shapeGame.current) return;
  const right = isShapePickCorrect(shapeGame.current, shapeId);
  awardShapePick(state, right);
  if (right) shapeGame.correct += 1;
  save();
  renderCoins();
  if (shapeGame.round >= SHAPE_ROUNDS) {
    shapeGame.playing = false;
    const before = unlockedAchievements(state);
    const bonus = awardShapeGameWin(state);
    save();
    renderCoins();
    renderProgress();
    renderStars();
    announceNewBadges(before);
    renderShape();
    toast(`Shape Sorter done! ${shapeGame.correct} of ${SHAPE_ROUNDS} right — +${bonus} bonus coins!`, 'success');
    return;
  }
  shapeGame.round += 1;
  shapeGame.current = createShapeRound();
  renderShape();
}

// ---------- odd one out ----------
// v11: three things from one group plus one that does not belong. 10 rounds;
// +2 coins per right tap, +10 bonus for finishing the game.
const oddGame = { playing: false, round: 0, correct: 0, current: null };

function renderOdd() {
  const question = $('#odd-question');
  const options = $('#odd-options');
  const status = $('#odd-status');
  if (!oddGame.playing) {
    question.textContent = 'Press Start and spot the odd one out!';
    options.innerHTML = '';
    status.textContent = `${ODD_ROUNDS} rounds · +2 coins for every odd one spotted · finish all ${ODD_ROUNDS} for a +${ODD_BONUS_COINS} bonus!`;
    $('#odd-start').textContent = 'Start game';
    return;
  }
  question.textContent = 'Which one does not belong?';
  options.innerHTML = '';
  for (const item of oddGame.current.options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'odd-btn';
    btn.innerHTML = `<span class="odd-icon">${item.icon}</span><span class="odd-label">${item.label}</span>`;
    btn.setAttribute('aria-label', item.label);
    btn.addEventListener('click', () => pickOdd(item.id));
    options.append(btn);
  }
  status.textContent = `Round ${oddGame.round} of ${ODD_ROUNDS} · ${oddGame.correct} right so far`;
  $('#odd-start').textContent = 'Playing…';
}

function pickOdd(itemId) {
  if (!oddGame.playing || !oddGame.current) return;
  const right = isOddPickCorrect(oddGame.current, itemId);
  awardOddPick(state, right);
  if (right) oddGame.correct += 1;
  save();
  renderCoins();
  if (oddGame.round >= ODD_ROUNDS) {
    oddGame.playing = false;
    const before = unlockedAchievements(state);
    const bonus = awardOddGameWin(state);
    save();
    renderCoins();
    renderProgress();
    renderStars();
    announceNewBadges(before);
    renderOdd();
    toast(`Odd One Out done! ${oddGame.correct} of ${ODD_ROUNDS} right — +${bonus} bonus coins!`, 'success');
    return;
  }
  oddGame.round += 1;
  oddGame.current = createOddRound();
  renderOdd();
}

// ---------- what's next? ----------
// v12: a number sequence with one term missing — spot the counting
// pattern and tap what comes next. 10 rounds; +2 coins per right
// answer, +10 bonus for finishing the game.
const seqGame = { playing: false, round: 0, correct: 0, current: null };

function renderSeq() {
  const question = $('#seq-question');
  const sequenceEl = $('#seq-sequence');
  const options = $('#seq-options');
  const status = $('#seq-status');
  if (!seqGame.playing) {
    question.textContent = 'Press Start and work out what comes next!';
    sequenceEl.textContent = '';
    options.innerHTML = '';
    status.textContent = `${SEQ_ROUNDS} rounds · +2 coins for every right answer · finish all ${SEQ_ROUNDS} for a +${SEQ_BONUS_COINS} bonus!`;
    $('#seq-start').textContent = 'Start game';
    return;
  }
  question.textContent = 'What comes next?';
  sequenceEl.textContent = `${seqGame.current.sequence.join(', ')}, ?`;
  options.innerHTML = '';
  for (const value of seqGame.current.options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seq-btn';
    btn.textContent = String(value);
    btn.setAttribute('aria-label', String(value));
    btn.addEventListener('click', () => pickSeq(value));
    options.append(btn);
  }
  status.textContent = `Round ${seqGame.round} of ${SEQ_ROUNDS} · ${seqGame.correct} right so far`;
  $('#seq-start').textContent = 'Playing…';
}

function pickSeq(value) {
  if (!seqGame.playing || !seqGame.current) return;
  const right = isSequencePickCorrect(seqGame.current, value);
  awardSequencePick(state, right);
  if (right) seqGame.correct += 1;
  save();
  renderCoins();
  if (seqGame.round >= SEQ_ROUNDS) {
    seqGame.playing = false;
    const before = unlockedAchievements(state);
    const bonus = awardSequenceGameWin(state);
    save();
    renderCoins();
    renderProgress();
    renderStars();
    announceNewBadges(before);
    renderSeq();
    toast(`What's Next? done! ${seqGame.correct} of ${SEQ_ROUNDS} right — +${bonus} bonus coins!`, 'success');
    return;
  }
  seqGame.round += 1;
  seqGame.current = createSequenceRound();
  renderSeq();
}

// ---------- rhyme time ----------
// v13: a pictured word plus four pictured options, exactly one of which
// rhymes with it. 10 rounds; +2 coins per right tap, +10 bonus for
// finishing the game.
const rhymeGame = { playing: false, round: 0, correct: 0, current: null };

function renderRhyme() {
  const question = $('#rhyme-question');
  const promptEl = $('#rhyme-prompt');
  const options = $('#rhyme-options');
  const status = $('#rhyme-status');
  if (!rhymeGame.playing) {
    question.textContent = 'Press Start and find the word that rhymes!';
    promptEl.textContent = '';
    options.innerHTML = '';
    status.textContent = `${RHYME_ROUNDS} rounds · +2 coins for every rhyme found · finish all ${RHYME_ROUNDS} for a +${RHYME_BONUS_COINS} bonus!`;
    $('#rhyme-start').textContent = 'Start game';
    return;
  }
  question.textContent = 'Which word rhymes with this one?';
  promptEl.innerHTML = `<span class="rhyme-icon">${rhymeGame.current.prompt.icon}</span> ${rhymeGame.current.prompt.label}`;
  options.innerHTML = '';
  for (const item of rhymeGame.current.options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rhyme-btn';
    btn.innerHTML = `<span class="rhyme-icon">${item.icon}</span><span class="rhyme-label">${item.label}</span>`;
    btn.setAttribute('aria-label', item.label);
    btn.addEventListener('click', () => pickRhyme(item.id));
    options.append(btn);
  }
  status.textContent = `Round ${rhymeGame.round} of ${RHYME_ROUNDS} · ${rhymeGame.correct} right so far`;
  $('#rhyme-start').textContent = 'Playing…';
}

function pickRhyme(itemId) {
  if (!rhymeGame.playing || !rhymeGame.current) return;
  const right = isRhymePickCorrect(rhymeGame.current, itemId);
  awardRhymePick(state, right);
  if (right) rhymeGame.correct += 1;
  save();
  renderCoins();
  if (rhymeGame.round >= RHYME_ROUNDS) {
    rhymeGame.playing = false;
    const before = unlockedAchievements(state);
    const bonus = awardRhymeGameWin(state);
    save();
    renderCoins();
    renderProgress();
    renderStars();
    announceNewBadges(before);
    renderRhyme();
    toast(`Rhyme Time done! ${rhymeGame.correct} of ${RHYME_ROUNDS} right — +${bonus} bonus coins!`, 'success');
    return;
  }
  rhymeGame.round += 1;
  rhymeGame.current = createRhymeRound();
  renderRhyme();
}

// ---------- opposite day ----------
// v14: a pictured word plus four pictured options, exactly one of which
// is its opposite. 10 rounds; +2 coins per right tap, +10 bonus for
// finishing the game.
const oppositeGame = { playing: false, round: 0, correct: 0, current: null };

function renderOpposite() {
  const question = $('#opposite-question');
  const promptEl = $('#opposite-prompt');
  const options = $('#opposite-options');
  const status = $('#opposite-status');
  if (!oppositeGame.playing) {
    question.textContent = 'Press Start and find the opposite word!';
    promptEl.textContent = '';
    options.innerHTML = '';
    status.textContent = `${OPPOSITE_ROUNDS} rounds · +2 coins for every opposite found · finish all ${OPPOSITE_ROUNDS} for a +${OPPOSITE_BONUS_COINS} bonus!`;
    $('#opposite-start').textContent = 'Start game';
    return;
  }
  question.textContent = 'Which word is the opposite?';
  promptEl.innerHTML = `<span class="opposite-icon">${oppositeGame.current.prompt.icon}</span> ${oppositeGame.current.prompt.label}`;
  options.innerHTML = '';
  for (const item of oppositeGame.current.options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'opposite-btn';
    btn.innerHTML = `<span class="opposite-icon">${item.icon}</span><span class="opposite-label">${item.label}</span>`;
    btn.setAttribute('aria-label', item.label);
    btn.addEventListener('click', () => pickOpposite(item.id));
    options.append(btn);
  }
  status.textContent = `Round ${oppositeGame.round} of ${OPPOSITE_ROUNDS} · ${oppositeGame.correct} right so far`;
  $('#opposite-start').textContent = 'Playing…';
}

function pickOpposite(itemId) {
  if (!oppositeGame.playing || !oppositeGame.current) return;
  const right = isOppositePickCorrect(oppositeGame.current, itemId);
  awardOppositePick(state, right);
  if (right) oppositeGame.correct += 1;
  save();
  renderCoins();
  if (oppositeGame.round >= OPPOSITE_ROUNDS) {
    oppositeGame.playing = false;
    const before = unlockedAchievements(state);
    const bonus = awardOppositeGameWin(state);
    save();
    renderCoins();
    renderProgress();
    renderStars();
    announceNewBadges(before);
    renderOpposite();
    toast(`Opposite Day done! ${oppositeGame.correct} of ${OPPOSITE_ROUNDS} right — +${bonus} bonus coins!`, 'success');
    return;
  }
  oppositeGame.round += 1;
  oppositeGame.current = createOppositeRound();
  renderOpposite();
}


// ---------- animal babies ----------
// v15: a pictured grown animal plus four pictured baby options, exactly
// one of which is its baby. 10 rounds; +2 coins per right tap, +10 bonus for
// finishing the game.
const animalGame = { playing: false, round: 0, correct: 0, current: null };

function renderAnimal() {
  const question = $('#animal-question');
  const promptEl = $('#animal-prompt');
  const options = $('#animal-options');
  const status = $('#animal-status');
  if (!animalGame.playing) {
    question.textContent = 'Press Start and find the baby animal!';
    promptEl.textContent = '';
    options.innerHTML = '';
    status.textContent = `${ANIMAL_ROUNDS} rounds · +2 coins for every baby found · finish all ${ANIMAL_ROUNDS} for a +${ANIMAL_BONUS_COINS} bonus!`;
    $('#animal-start').textContent = 'Start game';
    return;
  }
  question.textContent = 'Which one is the baby?';
  promptEl.innerHTML = `<span class="animal-icon">${animalGame.current.prompt.icon}</span> ${animalGame.current.prompt.label}`;
  options.innerHTML = '';
  for (const item of animalGame.current.options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'animal-btn';
    btn.innerHTML = `<span class="animal-icon">${item.icon}</span><span class="animal-label">${item.label}</span>`;
    btn.setAttribute('aria-label', item.label);
    btn.addEventListener('click', () => pickAnimal(item.id));
    options.append(btn);
  }
  status.textContent = `Round ${animalGame.round} of ${ANIMAL_ROUNDS} · ${animalGame.correct} right so far`;
  $('#animal-start').textContent = 'Playing…';
}

function pickAnimal(itemId) {
  if (!animalGame.playing || !animalGame.current) return;
  const right = isAnimalPickCorrect(animalGame.current, itemId);
  awardAnimalPick(state, right);
  if (right) animalGame.correct += 1;
  save();
  renderCoins();
  if (animalGame.round >= ANIMAL_ROUNDS) {
    animalGame.playing = false;
    const before = unlockedAchievements(state);
    const bonus = awardAnimalGameWin(state);
    save();
    renderCoins();
    renderProgress();
    renderStars();
    announceNewBadges(before);
    renderAnimal();
    toast(`Animal Babies done! ${animalGame.correct} of ${ANIMAL_ROUNDS} right — +${bonus} bonus coins!`, 'success');
    return;
  }
  animalGame.round += 1;
  animalGame.current = createAnimalRound();
  renderAnimal();
}



// ---------- feelings faces ----------
// v16: a short everyday scene plus four pictured feeling options, exactly
// one of which fits the scene. 10 rounds; +2 coins per right tap, +10 bonus
// for finishing the game.
const feelingGame = { playing: false, round: 0, correct: 0, current: null };

function renderFeeling() {
  const question = $('#feeling-question');
  const promptEl = $('#feeling-prompt');
  const options = $('#feeling-options');
  const status = $('#feeling-status');
  if (!feelingGame.playing) {
    question.textContent = 'Press Start and name the feeling!';
    promptEl.textContent = '';
    options.innerHTML = '';
    status.textContent = `${FEELING_ROUNDS} rounds · +2 coins for every feeling named · finish all ${FEELING_ROUNDS} for a +${FEELING_BONUS_COINS} bonus!`;
    $('#feeling-start').textContent = 'Start game';
    return;
  }
  question.textContent = 'How would you feel?';
  promptEl.textContent = feelingGame.current.prompt;
  options.innerHTML = '';
  for (const item of feelingGame.current.options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'feeling-btn';
    btn.innerHTML = `<span class="feeling-icon">${item.icon}</span><span class="feeling-label">${item.label}</span>`;
    btn.setAttribute('aria-label', item.label);
    btn.addEventListener('click', () => pickFeeling(item.id));
    options.append(btn);
  }
  status.textContent = `Round ${feelingGame.round} of ${FEELING_ROUNDS} · ${feelingGame.correct} right so far`;
  $('#feeling-start').textContent = 'Playing…';
}

function pickFeeling(itemId) {
  if (!feelingGame.playing || !feelingGame.current) return;
  const right = isFeelingPickCorrect(feelingGame.current, itemId);
  awardFeelingPick(state, right);
  if (right) feelingGame.correct += 1;
  save();
  renderCoins();
  if (feelingGame.round >= FEELING_ROUNDS) {
    feelingGame.playing = false;
    const before = unlockedAchievements(state);
    const bonus = awardFeelingGameWin(state);
    save();
    renderCoins();
    renderProgress();
    renderStars();
    announceNewBadges(before);
    renderFeeling();
    toast(`Feelings Faces done! ${feelingGame.correct} of ${FEELING_ROUNDS} right — +${bonus} bonus coins!`, 'success');
    return;
  }
  feelingGame.round += 1;
  feelingGame.current = createFeelingRound();
  renderFeeling();
}


// ---------- time teller ----------
// v17: an analog clock showing o'clock or half past, plus four digital
// time options, exactly one of which matches the hands. 10 rounds; +2
// coins per right tap, +10 bonus for finishing the game.
const clockGame = { playing: false, round: 0, correct: 0, current: null };

// The clock face: 12, 3, 6 and 9 as numbers, ticks for the rest, a short
// thick hour hand and a long minute hand. Angles come from logic.js, so
// the hour hand creeps halfway at half past just like a real clock.
function clockFaceSvg(hour, minute) {
  const { hourAngle, minuteAngle } = clockHandAngles(hour, minute);
  let ticks = '';
  for (let i = 0; i < 12; i += 1) {
    if (i % 3 === 0) continue;
    ticks += `<line x1="60" y1="10" x2="60" y2="17" stroke="#90a4ae" stroke-width="3" stroke-linecap="round" transform="rotate(${i * 30} 60 60)"/>`;
  }
  return `<svg viewBox="0 0 120 120" class="clock-face" role="img" aria-label="A clock">`
    + `<circle cx="60" cy="60" r="56" fill="#ffffff" stroke="#0f766e" stroke-width="5"/>`
    + ticks
    + `<text x="60" y="26" text-anchor="middle" font-size="15" font-weight="bold" fill="#333333">12</text>`
    + `<text x="98" y="65" text-anchor="middle" font-size="15" font-weight="bold" fill="#333333">3</text>`
    + `<text x="60" y="105" text-anchor="middle" font-size="15" font-weight="bold" fill="#333333">6</text>`
    + `<text x="22" y="65" text-anchor="middle" font-size="15" font-weight="bold" fill="#333333">9</text>`
    + `<line x1="60" y1="60" x2="60" y2="34" stroke="#e63946" stroke-width="7" stroke-linecap="round" transform="rotate(${hourAngle} 60 60)"/>`
    + `<line x1="60" y1="60" x2="60" y2="18" stroke="#1e88e5" stroke-width="4" stroke-linecap="round" transform="rotate(${minuteAngle} 60 60)"/>`
    + `<circle cx="60" cy="60" r="5" fill="#333333"/></svg>`;
}

function renderClock() {
  const question = $('#clock-question');
  const promptEl = $('#clock-prompt');
  const options = $('#clock-options');
  const status = $('#clock-status');
  if (!clockGame.playing) {
    question.textContent = 'Press Start and tell the time!';
    promptEl.innerHTML = '';
    options.innerHTML = '';
    status.textContent = `${CLOCK_ROUNDS} rounds · +2 coins for every time told · finish all ${CLOCK_ROUNDS} for a +${CLOCK_BONUS_COINS} bonus!`;
    $('#clock-start').textContent = 'Start game';
    return;
  }
  question.textContent = 'What time is it?';
  promptEl.innerHTML = clockFaceSvg(clockGame.current.hour, clockGame.current.minute);
  options.innerHTML = '';
  for (const item of clockGame.current.options) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'clock-btn';
    btn.innerHTML = `<span class="clock-label">${item.label}</span>`;
    btn.setAttribute('aria-label', item.label);
    btn.addEventListener('click', () => pickClock(item.id));
    options.append(btn);
  }
  status.textContent = `Round ${clockGame.round} of ${CLOCK_ROUNDS} · ${clockGame.correct} right so far`;
  $('#clock-start').textContent = 'Playing…';
}

function pickClock(itemId) {
  if (!clockGame.playing || !clockGame.current) return;
  const right = isClockPickCorrect(clockGame.current, itemId);
  awardClockPick(state, right);
  if (right) clockGame.correct += 1;
  save();
  renderCoins();
  if (clockGame.round >= CLOCK_ROUNDS) {
    clockGame.playing = false;
    const before = unlockedAchievements(state);
    const bonus = awardClockGameWin(state);
    save();
    renderCoins();
    renderProgress();
    renderStars();
    announceNewBadges(before);
    renderClock();
    toast(`Time Teller done! ${clockGame.correct} of ${CLOCK_ROUNDS} right — +${bonus} bonus coins!`, 'success');
    return;
  }
  clockGame.round += 1;
  clockGame.current = createClockRound();
  renderClock();
}


// ---------- wire up ----------
function init() {
  renderCoins();
  renderCategoryFilters();
  renderTasks();
  renderAvatar();
  renderShop();
  renderStars();

  // Weekly star reward: claim the coins once the week's quest goal is met.
  $('#weekly-claim-btn').addEventListener('click', async () => {
    const result = claimWeeklyReward(state);
    if (!result.ok) {
      await toast(
        result.reason === 'already claimed this week'
          ? 'You already claimed this week\'s reward — come back next week!'
          : `Finish ${WEEKLY_QUEST_GOAL} quests this week to claim the reward!`,
        'warning',
      );
      return;
    }
    save();
    renderCoins();
    renderStars();
    await toast(`Star reward claimed! +${result.coins} coins! ⭐`, 'success');
  });

  // Add a custom quest, in the chosen category.
  const categorySelect = $('#new-task-category');
  for (const cat of CATEGORIES) {
    const opt = document.createElement('ion-select-option');
    opt.value = cat.id;
    opt.textContent = cat.name;
    categorySelect.append(opt);
  }
  categorySelect.value = 'home';
  $('#add-task-btn').addEventListener('click', async () => {
    const input = $('#new-task-input');
    const result = addTask(state, input.value, categorySelect.value);
    if (!result.ok) {
      await toast('Type a quest first!', 'warning');
      return;
    }
    input.value = '';
    save();
    renderTasks();
  });
  $('#new-task-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') $('#add-task-btn').click();
  });

  // Focus timer.
  document.querySelectorAll('.timer-length').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopTimer();
      timer.total = Number(btn.dataset.minutes) * 60;
      timer.left = timer.total;
      renderTimer();
    });
  });
  $('#timer-toggle').addEventListener('click', () => {
    if (timer.running) {
      stopTimer();
    } else {
      if (timer.left <= 0) timer.left = timer.total;
      timer.running = true;
      timer.handle = setInterval(() => {
        timer.left -= 1;
        if (timer.left <= 0) {
          stopTimer();
          timer.left = 0;
          const before = unlockedAchievements(state);
          const result = finishFocusSession(state, timer.taskId);
          timer.taskId = null;
          save();
          renderCoins();
          renderTasks();
          renderProgress();
          renderStars();
          announceNewBadges(before);
          renderTimer();
          toast(
            result.taskDone
              ? `Focus time done! "${result.taskTitle}" is finished — +${result.coins} coins!`
              : `Focus time done! +${result.coins} coins!`,
            'success',
          );
        }
        renderTimer();
      }, 1000);
    }
    renderTimer();
  });
  $('#timer-reset').addEventListener('click', () => {
    stopTimer();
    timer.left = timer.total;
    renderTimer();
  });
  renderTimer();

  // Memory Match.
  const newMemoryGame = () => {
    memory.deck = createMemoryDeck();
    memory.flipped = [];
    memory.matched = new Set();
    memory.lock = false;
    memory.moves = 0;
    renderMemory();
  };
  newMemoryGame();
  $('#memory-again').addEventListener('click', newMemoryGame);

  // Tap the Star.
  $('#star-start').addEventListener('click', () => {
    if (starGame.running) return;
    starGame.running = true;
    starGame.taps = 0;
    starGame.left = 30;
    $('#star-score').textContent = 'Stars tapped: 0 · 30s left';
    $('#star-target').style.display = 'block';
    $('#star-start').textContent = 'Playing…';
    placeStar();
    starGame.moveHandle = setInterval(placeStar, 750);
    starGame.tickHandle = setInterval(() => {
      starGame.left -= 1;
      $('#star-score').textContent = `Stars tapped: ${starGame.taps} · ${starGame.left}s left`;
      if (starGame.left <= 0) endStarGame();
    }, 1000);
  });
  $('#star-target').addEventListener('click', () => {
    if (!starGame.running) return;
    starGame.taps += 1;
    state.coins += STAR_TAP_COINS; // instant feedback: +2 coins per tap, live on the chip
    save();
    renderCoins();
    $('#star-score').textContent = `Stars tapped: ${starGame.taps} · ${starGame.left}s left`;
    placeStar();
  });

  // Colour Match.
  $('#colour-start').addEventListener('click', () => {
    if (colourGame.playing) return;
    colourGame.playing = true;
    colourGame.round = 1;
    colourGame.correct = 0;
    colourGame.current = createColourRound();
    renderColour();
  });
  renderColour();

  // Quick Math.
  $('#math-start').addEventListener('click', () => {
    if (mathGame.playing) return;
    mathGame.playing = true;
    mathGame.round = 1;
    mathGame.correct = 0;
    mathGame.current = createQuickMathRound();
    renderMath();
  });
  renderMath();

  // Word Builder.
  $('#word-start').addEventListener('click', () => {
    if (wordGame.playing) return;
    wordGame.playing = true;
    wordGame.round = 1;
    wordGame.correct = 0;
    wordGame.current = createWordBuilderRound();
    renderWord();
  });
  renderWord();

  // Pattern Power.
  $('#pattern-start').addEventListener('click', () => {
    if (patternGame.playing) return;
    clearPatternTimers();
    patternGame.playing = true;
    patternGame.round = 1;
    patternGame.correct = 0;
    patternGame.sequence = createPatternSequence(patternLengthForRound(1));
    showPatternSequence();
  });
  renderPattern();

  // Counting Stars.
  $('#count-start').addEventListener('click', () => {
    if (countGame.playing) return;
    countGame.playing = true;
    countGame.round = 1;
    countGame.correct = 0;
    countGame.current = createCountingRound();
    renderCounting();
  });
  renderCounting();

  // Shape Sorter.
  $('#shape-start').addEventListener('click', () => {
    if (shapeGame.playing) return;
    shapeGame.playing = true;
    shapeGame.round = 1;
    shapeGame.correct = 0;
    shapeGame.current = createShapeRound();
    renderShape();
  });
  renderShape();

  // Odd One Out.
  $('#odd-start').addEventListener('click', () => {
    if (oddGame.playing) return;
    oddGame.playing = true;
    oddGame.round = 1;
    oddGame.correct = 0;
    oddGame.current = createOddRound();
    renderOdd();
  });
  renderOdd();

  // What's Next?
  $('#seq-start').addEventListener('click', () => {
    if (seqGame.playing) return;
    seqGame.playing = true;
    seqGame.round = 1;
    seqGame.correct = 0;
    seqGame.current = createSequenceRound();
    renderSeq();
  });
  renderSeq();

  // Rhyme Time.
  $('#rhyme-start').addEventListener('click', () => {
    if (rhymeGame.playing) return;
    rhymeGame.playing = true;
    rhymeGame.round = 1;
    rhymeGame.correct = 0;
    rhymeGame.current = createRhymeRound();
    renderRhyme();
  });
  renderRhyme();

  // Opposite Day.
  $('#opposite-start').addEventListener('click', () => {
    if (oppositeGame.playing) return;
    oppositeGame.playing = true;
    oppositeGame.round = 1;
    oppositeGame.correct = 0;
    oppositeGame.current = createOppositeRound();
    renderOpposite();
  });
  renderOpposite();

  // Animal Babies.
  $('#animal-start').addEventListener('click', () => {
    if (animalGame.playing) return;
    animalGame.playing = true;
    animalGame.round = 1;
    animalGame.correct = 0;
    animalGame.current = createAnimalRound();
    renderAnimal();
  });
  renderAnimal();

  // Feelings Faces.
  $('#feeling-start').addEventListener('click', () => {
    if (feelingGame.playing) return;
    feelingGame.playing = true;
    feelingGame.round = 1;
    feelingGame.correct = 0;
    feelingGame.current = createFeelingRound();
    renderFeeling();
  });
  renderFeeling();

  // Time Teller.
  $('#clock-start').addEventListener('click', () => {
    if (clockGame.playing) return;
    clockGame.playing = true;
    clockGame.round = 1;
    clockGame.correct = 0;
    clockGame.current = createClockRound();
    renderClock();
  });
  renderClock();

  // Reset everything (two taps to confirm, so little fingers can't do it by accident).
  let resetArmed = false;
  $('#reset-btn').addEventListener('click', async () => {
    if (!resetArmed) {
      resetArmed = true;
      $('#reset-btn').textContent = 'Tap again to confirm reset';
      setTimeout(() => {
        resetArmed = false;
        $('#reset-btn').textContent = 'Reset everything';
      }, 4000);
      return;
    }
    state = createDefaultState();
    save();
    renderCoins();
    renderTasks();
    renderAvatar();
    renderShop();
    renderStars();
    $('#reset-btn').textContent = 'Reset everything';
    resetArmed = false;
    await toast('All fresh! Have fun!', 'success');
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
