// ADHD My Way — pure app logic (no DOM, no localStorage here, so it can be
// unit-tested with plain Node). main.js wires this up to Ionic + localStorage.

export const STORAGE_KEY = 'adhd-my-way-v1';

// Quest categories — v2. Every quest belongs to one, so a child (or a
// grown-up helping) can filter the list to just "morning" or "school".
export const CATEGORIES = [
  { id: 'morning', name: 'Morning', color: '#ffb703' },
  { id: 'school', name: 'School', color: '#4dabff' },
  { id: 'home', name: 'Home', color: '#51cf66' },
  { id: 'health', name: 'Health', color: '#ff6b6b' },
  { id: 'fun', name: 'Fun', color: '#9775fa' },
];

export function categoryById(id) {
  return CATEGORIES.find((c) => c.id === id) || null;
}

export function validCategory(id) {
  return categoryById(id) ? id : 'home';
}

export const TASK_COINS = 10; // coins earned for finishing one daily task
export const MEMORY_WIN_COINS = 20; // coins for winning Memory Match
export const STAR_TAP_COINS = 2; // coins per star tapped
export const TIMER_BONUS_COINS = 5; // coins for finishing a focus timer
export const COLOUR_MATCH_COINS = 2; // coins per correct Colour Match tap
export const COLOUR_GAME_BONUS_COINS = 10; // bonus for finishing all Colour Match rounds
export const COLOUR_ROUNDS = 10; // rounds in one Colour Match game
export const QUICK_MATH_COINS = 2; // coins per correct Quick Math answer
export const QUICK_MATH_BONUS_COINS = 10; // bonus for finishing all Quick Math rounds
export const QUICK_MATH_ROUNDS = 10; // rounds in one Quick Math game
export const WORD_BUILDER_COINS = 2; // coins per correct Word Builder letter
export const WORD_BUILDER_BONUS_COINS = 10; // bonus for finishing all Word Builder rounds
export const WORD_BUILDER_ROUNDS = 10; // rounds in one Word Builder game
export const PATTERN_COINS = 2; // coins for finishing a Pattern Power round with no mistake
export const PATTERN_BONUS_COINS = 10; // bonus for finishing all Pattern Power rounds
export const PATTERN_ROUNDS = 10; // rounds in one Pattern Power game
export const COUNTING_COINS = 2; // coins per correct Counting Stars answer
export const COUNTING_BONUS_COINS = 10; // bonus for finishing all Counting Stars rounds
export const COUNTING_ROUNDS = 10; // rounds in one Counting Stars game
export const SHAPE_COINS = 2; // coins per correct Shape Sorter tap
export const SHAPE_BONUS_COINS = 10; // bonus for finishing all Shape Sorter rounds
export const SHAPE_ROUNDS = 10; // rounds in one Shape Sorter game
export const ODD_COINS = 2; // coins per correct Odd One Out tap
export const ODD_BONUS_COINS = 10; // bonus for finishing all Odd One Out rounds
export const ODD_ROUNDS = 10; // rounds in one Odd One Out game
export const SEQ_COINS = 2; // coins per correct What's Next? answer
export const SEQ_BONUS_COINS = 10; // bonus for finishing all What's Next? rounds
export const SEQ_ROUNDS = 10; // rounds in one What's Next? game
export const RHYME_COINS = 2; // coins per correct Rhyme Time tap
export const RHYME_BONUS_COINS = 10; // bonus for finishing all Rhyme Time rounds
export const RHYME_ROUNDS = 10; // rounds in one Rhyme Time game
export const OPPOSITE_COINS = 2; // coins per correct Opposite Day tap
export const OPPOSITE_BONUS_COINS = 10; // bonus for finishing all Opposite Day rounds
export const OPPOSITE_ROUNDS = 10; // rounds in one Opposite Day game
export const ANIMAL_COINS = 2; // coins per correct Animal Babies tap
export const ANIMAL_BONUS_COINS = 10; // bonus for finishing all Animal Babies rounds
export const ANIMAL_ROUNDS = 10; // rounds in one Animal Babies game
export const FEELING_COINS = 2; // coins per correct Feelings Faces tap
export const FEELING_BONUS_COINS = 10; // bonus for finishing all Feelings Faces rounds
export const FEELING_ROUNDS = 10; // rounds in one Feelings Faces game
export const CLOCK_COINS = 2; // coins per correct Time Teller tap
export const CLOCK_BONUS_COINS = 10; // bonus for finishing all Time Teller rounds
export const CLOCK_ROUNDS = 10; // rounds in one Time Teller game

// What's Next? (v12): the steps a sequence can count by. Step 1 is
// counting on, step 2 is counting in twos, step 5 is counting in fives,
// step 10 is counting in tens — the counting patterns a child under 12
// meets at school.
export const SEQUENCE_STEPS = [1, 2, 5, 10];

// Pattern Power (v8): four big coloured pads. The game lights them up in
// a sequence and the child taps them back in the same order. Sequences
// start short and grow as the rounds go on.
export const PATTERN_PADS = [
  { id: 'red', name: 'Red', color: '#ff6b6b' },
  { id: 'blue', name: 'Blue', color: '#4dabff' },
  { id: 'green', name: 'Green', color: '#51cf66' },
  { id: 'yellow', name: 'Yellow', color: '#f2c94c' },
];

// How long the pattern is in a given round: 3 pads for rounds 1–3,
// 4 for rounds 4–6, 5 for rounds 7–10.
export function patternLengthForRound(round) {
  if (round <= 3) return 3;
  if (round <= 6) return 4;
  return 5;
}

// Word Builder (v7): simple three-letter words a child under 12 can
// sound out. One letter is blanked out and the child taps the missing
// letter from four big letter buttons.
export const WORD_BUILDER_WORDS = [
  'CAT', 'DOG', 'SUN', 'PIG', 'BUS', 'EGG', 'ANT', 'BEE', 'FOX', 'HEN',
  'COW', 'OWL', 'BAT', 'PEN', 'CUP', 'MAP', 'TOP', 'JAM', 'BED', 'RED',
];

// Odd One Out (v11): four categories a child under 12 knows — fruits,
// animals, vehicles and toys. Each round shows three items from one
// category and one odd item from another; the child taps the odd one out.
// Emoji are the pictures (Counting Stars already shows emoji, and the
// badges use them too), with a word label under each one so a child who
// does not recognise a picture can read the word instead.
export const ODD_CATEGORIES = [
  {
    id: 'fruits',
    name: 'Fruits',
    items: [
      { id: 'apple', label: 'Apple', icon: '🍎' },
      { id: 'banana', label: 'Banana', icon: '🍌' },
      { id: 'orange', label: 'Orange', icon: '🍊' },
      { id: 'grapes', label: 'Grapes', icon: '🍇' },
    ],
  },
  {
    id: 'animals',
    name: 'Animals',
    items: [
      { id: 'dog', label: 'Dog', icon: '🐶' },
      { id: 'cat', label: 'Cat', icon: '🐱' },
      { id: 'bird', label: 'Bird', icon: '🐦' },
      { id: 'fish', label: 'Fish', icon: '🐟' },
    ],
  },
  {
    id: 'vehicles',
    name: 'Vehicles',
    items: [
      { id: 'car', label: 'Car', icon: '🚗' },
      { id: 'bus', label: 'Bus', icon: '🚌' },
      { id: 'train', label: 'Train', icon: '🚂' },
      { id: 'plane', label: 'Plane', icon: '✈️' },
    ],
  },
  {
    id: 'toys',
    name: 'Toys',
    items: [
      { id: 'ball', label: 'Ball', icon: '⚽' },
      { id: 'teddy', label: 'Teddy', icon: '🧸' },
      { id: 'balloon', label: 'Balloon', icon: '🎈' },
      { id: 'dice', label: 'Dice', icon: '🎲' },
    ],
  },
];

// Rhyme Time (v13): six rhyme families a child under 12 can say out
// loud. Each round shows one pictured word and four options; exactly one
// option rhymes with it. Emoji are the pictures (the Odd One Out choice),
// with a word label under each one so the child can read or hear the word.
// The ee family includes Key with Bee and Tree on purpose: a rhyme is
// about the sound at the end, not the spelling.
export const RHYME_FAMILIES = [
  { id: 'at', items: [
    { id: 'cat', label: 'Cat', icon: '🐱' },
    { id: 'hat', label: 'Hat', icon: '🎩' },
    { id: 'bat', label: 'Bat', icon: '🦇' },
  ] },
  { id: 'og', items: [
    { id: 'dog', label: 'Dog', icon: '🐶' },
    { id: 'frog', label: 'Frog', icon: '🐸' },
    { id: 'log', label: 'Log', icon: '🪵' },
  ] },
  { id: 'ee', items: [
    { id: 'bee', label: 'Bee', icon: '🐝' },
    { id: 'tree', label: 'Tree', icon: '🌳' },
    { id: 'key', label: 'Key', icon: '🔑' },
  ] },
  { id: 'ake', items: [
    { id: 'cake', label: 'Cake', icon: '🍰' },
    { id: 'snake', label: 'Snake', icon: '🐍' },
    { id: 'lake', label: 'Lake', icon: '🏞️' },
  ] },
  { id: 'oon', items: [
    { id: 'moon', label: 'Moon', icon: '🌙' },
    { id: 'spoon', label: 'Spoon', icon: '🥄' },
    { id: 'balloon', label: 'Balloon', icon: '🎈' },
  ] },
  { id: 'ay', items: [
    { id: 'day', label: 'Day', icon: '☀️' },
    { id: 'tray', label: 'Tray', icon: '🍽️' },
    { id: 'play', label: 'Play', icon: '🛝' },
  ] },
];

// Opposite Day (v14): eight opposite pairs a child under 12 knows. Each
// round shows one pictured word and four options; exactly one option is
// its opposite. Emoji are the pictures (the Rhyme Time choice), with a
// word label under each one. Pairs are chosen so no distractor is also a
// fair opposite of the prompt.
export const OPPOSITE_PAIRS = [
  { id: 'temperature', items: [
    { id: 'hot', label: 'Hot', icon: '🔥' },
    { id: 'cold', label: 'Cold', icon: '❄️' },
  ] },
  { id: 'size', items: [
    { id: 'big', label: 'Big', icon: '🐘' },
    { id: 'small', label: 'Small', icon: '🐭' },
  ] },
  { id: 'direction', items: [
    { id: 'up', label: 'Up', icon: '⬆️' },
    { id: 'down', label: 'Down', icon: '⬇️' },
  ] },
  { id: 'time', items: [
    { id: 'day', label: 'Day', icon: '☀️' },
    { id: 'night', label: 'Night', icon: '🌙' },
  ] },
  { id: 'feeling', items: [
    { id: 'happy', label: 'Happy', icon: '😊' },
    { id: 'sad', label: 'Sad', icon: '😢' },
  ] },
  { id: 'speed', items: [
    { id: 'fast', label: 'Fast', icon: '🐇' },
    { id: 'slow', label: 'Slow', icon: '🐢' },
  ] },
  { id: 'water', items: [
    { id: 'wet', label: 'Wet', icon: '💧' },
    { id: 'dry', label: 'Dry', icon: '🏜️' },
  ] },
  { id: 'door', items: [
    { id: 'open', label: 'Open', icon: '🔓' },
    { id: 'closed', label: 'Closed', icon: '🔒' },
  ] },
];

// Animal Babies (v15): eight grown animals and their babies, names a
// child under 12 meets in picture books. Each round shows one grown
// animal and four baby options; exactly one option is that animal's
// baby. Emoji are the pictures (the Opposite Day choice), with a word
// label under each one. Baby names are chosen so no distractor is also
// a fair answer for the prompt.
export const ANIMAL_PAIRS = [
  { id: 'dog', adult: { id: 'dog', label: 'Dog', icon: '🐕' }, baby: { id: 'puppy', label: 'Puppy', icon: '🐶' } },
  { id: 'cat', adult: { id: 'cat', label: 'Cat', icon: '🐈' }, baby: { id: 'kitten', label: 'Kitten', icon: '🐱' } },
  { id: 'frog', adult: { id: 'frog', label: 'Frog', icon: '🐸' }, baby: { id: 'tadpole', label: 'Tadpole', icon: '🫧' } },
  { id: 'butterfly', adult: { id: 'butterfly', label: 'Butterfly', icon: '🦋' }, baby: { id: 'caterpillar', label: 'Caterpillar', icon: '🐛' } },
  { id: 'horse', adult: { id: 'horse', label: 'Horse', icon: '🐎' }, baby: { id: 'foal', label: 'Foal', icon: '🐴' } },
  { id: 'cow', adult: { id: 'cow', label: 'Cow', icon: '🐄' }, baby: { id: 'calf', label: 'Calf', icon: '🐮' } },
  { id: 'duck', adult: { id: 'duck', label: 'Duck', icon: '🦆' }, baby: { id: 'duckling', label: 'Duckling', icon: '🐥' } },
  { id: 'pig', adult: { id: 'pig', label: 'Pig', icon: '🐖' }, baby: { id: 'piglet', label: 'Piglet', icon: '🐷' } },
];

// Feelings Faces (v16): eight feelings a child under 12 meets every
// day, each with a short scene that goes with it. Each round shows one
// scene and four pictured feeling options; exactly one option is the
// feeling that fits the scene. Scenes are picked so no distractor is
// also a fair answer. Emoji are the pictures (the Animal Babies
// choice), with a word label under each one.
export const FEELING_SCENES = [
  { id: 'happy', label: 'Happy', icon: '😊', scene: 'Your friend shares a toy with you.' },
  { id: 'sad', label: 'Sad', icon: '😢', scene: 'Your ice cream falls on the ground.' },
  { id: 'angry', label: 'Angry', icon: '😠', scene: 'Someone knocks down the tower you built.' },
  { id: 'scared', label: 'Scared', icon: '😨', scene: 'Thunder bangs loudly in the dark.' },
  { id: 'surprised', label: 'Surprised', icon: '😲', scene: 'Your friends jump out and shout surprise at your party.' },
  { id: 'sleepy', label: 'Sleepy', icon: '😴', scene: 'It is way past bedtime and your eyes feel heavy.' },
  { id: 'silly', label: 'Silly', icon: '🤪', scene: 'You wear socks on your hands to make everyone laugh.' },
  { id: 'calm', label: 'Calm', icon: '😌', scene: 'You take slow deep breaths and your body feels quiet.' },
];

// Shape Sorter (v10): the shapes the child already knows from Memory
// Match, now by name. The game names one shape and the child taps it out
// of four big shape buttons.
export const SHAPE_SHAPES = [
  { id: 'circle', name: 'Circle', color: '#ff6b6b' },
  { id: 'square', name: 'Square', color: '#4dabff' },
  { id: 'triangle', name: 'Triangle', color: '#51cf66' },
  { id: 'diamond', name: 'Diamond', color: '#f2c94c' },
  { id: 'star', name: 'Star', color: '#9775fa' },
  { id: 'heart', name: 'Heart', color: '#ff8fab' },
];

// v4: weekly star reward — finish WEEKLY_QUEST_GOAL quests in one week
// (Monday to Sunday) and claim WEEKLY_REWARD_COINS once that week.
export const WEEKLY_QUEST_GOAL = 10;
export const WEEKLY_REWARD_COINS = 50;

// Colour Match (v3): read the colour word, tap the button in that colour.
// Words are the challenge — the word is shown in plain dark text, so a
// child has to read it, not just match the ink colour.
export const COLOUR_WORDS = [
  { id: 'red', name: 'Red', color: '#ff6b6b' },
  { id: 'blue', name: 'Blue', color: '#4dabff' },
  { id: 'green', name: 'Green', color: '#51cf66' },
  { id: 'yellow', name: 'Yellow', color: '#f2c94c' },
  { id: 'purple', name: 'Purple', color: '#9775fa' },
  { id: 'orange', name: 'Orange', color: '#fb8c00' },
  { id: 'pink', name: 'Pink', color: '#ff8fab' },
];

export const DEFAULT_TASKS = [
  { id: 't1', title: 'Brush my teeth', category: 'morning', coins: TASK_COINS, custom: false },
  { id: 't2', title: 'Do my homework', category: 'school', coins: TASK_COINS, custom: false },
  { id: 't3', title: 'Tidy my room', category: 'home', coins: TASK_COINS, custom: false },
  { id: 't4', title: 'Read for 10 minutes', category: 'school', coins: TASK_COINS, custom: false },
  { id: 't5', title: 'Make my bed', category: 'morning', coins: TASK_COINS, custom: false },
  { id: 't6', title: 'Drink a glass of water', category: 'health', coins: TASK_COINS, custom: false },
];

// Avatar shop catalogue. `slot` is which avatar part the item changes.
// Items with price 0 are free and owned from the start.
export const SHOP = [
  // Skins (free)
  { id: 'skin-1', slot: 'skin', name: 'Peachy', value: '#f6c89f', price: 0 },
  { id: 'skin-2', slot: 'skin', name: 'Honey', value: '#e0a878', price: 0 },
  { id: 'skin-3', slot: 'skin', name: 'Cocoa', value: '#8d5524', price: 0 },
  { id: 'skin-4', slot: 'skin', name: 'Cream', value: '#ffdbac', price: 0 },
  { id: 'skin-5', slot: 'skin', name: 'Golden', value: '#e8b06a', price: 0 },
  // Hair styles
  { id: 'hair-short', slot: 'hairStyle', name: 'Short hair', value: 'short', price: 0 },
  { id: 'hair-curly', slot: 'hairStyle', name: 'Curly hair', value: 'curly', price: 15 },
  { id: 'hair-spiky', slot: 'hairStyle', name: 'Spiky hair', value: 'spiky', price: 15 },
  { id: 'hair-long', slot: 'hairStyle', name: 'Long hair', value: 'long', price: 20 },
  { id: 'hair-ponytail', slot: 'hairStyle', name: 'Ponytail', value: 'ponytail', price: 25 },
  // v5: anime-style chibi hair — twin tails, a bob cut and a messy
  // anime mop with a little cowlick on top.
  { id: 'hair-twin-tails', slot: 'hairStyle', name: 'Twin Tails', value: 'twin-tails', price: 30 },
  { id: 'hair-bob', slot: 'hairStyle', name: 'Bob Cut', value: 'bob', price: 25 },
  { id: 'hair-messy', slot: 'hairStyle', name: 'Messy Anime', value: 'messy', price: 20 },
  // Hair colours (free)
  { id: 'hair-brown', slot: 'hairColor', name: 'Brown hair', value: '#5b3a1e', price: 0 },
  { id: 'hair-black', slot: 'hairColor', name: 'Black hair', value: '#222222', price: 0 },
  { id: 'hair-blonde', slot: 'hairColor', name: 'Blonde hair', value: '#f2c94c', price: 0 },
  { id: 'hair-red', slot: 'hairColor', name: 'Red hair', value: '#c0392b', price: 0 },
  { id: 'hair-purple', slot: 'hairColor', name: 'Purple hair', value: '#9775fa', price: 0 },
  // Hats
  { id: 'hat-none', slot: 'hat', name: 'No hat', value: 'none', price: 0 },
  { id: 'hat-cap', slot: 'hat', name: 'Red cap', value: 'cap', price: 30 },
  { id: 'hat-beanie', slot: 'hat', name: 'Blue beanie', value: 'beanie', price: 40 },
  { id: 'hat-party', slot: 'hat', name: 'Party hat', value: 'party', price: 45 },
  { id: 'hat-wizard', slot: 'hat', name: 'Wizard hat', value: 'wizard', price: 80 },
  { id: 'hat-crown', slot: 'hat', name: 'Gold crown', value: 'crown', price: 100 },
  // Accessories
  { id: 'acc-none', slot: 'accessory', name: 'No accessory', value: 'none', price: 0 },
  { id: 'acc-star', slot: 'accessory', name: 'Star badge', value: 'star', price: 25 },
  { id: 'acc-heart', slot: 'accessory', name: 'Heart badge', value: 'heart', price: 30 },
  { id: 'acc-glasses', slot: 'accessory', name: 'Cool glasses', value: 'glasses', price: 50 },
  { id: 'acc-headphones', slot: 'accessory', name: 'Headphones', value: 'headphones', price: 60 },
  { id: 'acc-sunglasses', slot: 'accessory', name: 'Sunglasses', value: 'sunglasses', price: 70 },
  // v5: a cute bow for the hair and a hero cape for the back.
  { id: 'acc-bow', slot: 'accessory', name: 'Cute Bow', value: 'bow', price: 20 },
  { id: 'acc-cape', slot: 'accessory', name: 'Hero Cape', value: 'cape', price: 45 },
  // v5: outfits — what the chibi wears on top.
  { id: 'outfit-casual', slot: 'outfit', name: 'Everyday Tee', value: 'casual', price: 0 },
  { id: 'outfit-hero', slot: 'outfit', name: 'Hero Suit', value: 'hero', price: 40 },
  { id: 'outfit-star-dress', slot: 'outfit', name: 'Star Dress', value: 'star-dress', price: 45 },
  { id: 'outfit-explorer', slot: 'outfit', name: 'Explorer Jacket', value: 'explorer', price: 50 },
  { id: 'outfit-pajamas', slot: 'outfit', name: 'Cosy Pajamas', value: 'pajamas', price: 25 },
  // v5: pants — jeans, shorts, a twirl skirt or star leggings.
  { id: 'pants-jeans', slot: 'pants', name: 'Jeans', value: 'jeans', price: 0 },
  { id: 'pants-shorts', slot: 'pants', name: 'Shorts', value: 'shorts', price: 15 },
  { id: 'pants-skirt', slot: 'pants', name: 'Twirl Skirt', value: 'skirt', price: 20 },
  { id: 'pants-leggings', slot: 'pants', name: 'Star Leggings', value: 'leggings', price: 25 },
  // v5: shoes — sneakers, boots, sandals or hero boots.
  { id: 'shoes-sneakers', slot: 'shoes', name: 'Sneakers', value: 'sneakers', price: 0 },
  { id: 'shoes-boots', slot: 'shoes', name: 'Adventure Boots', value: 'boots', price: 30 },
  { id: 'shoes-sandals', slot: 'shoes', name: 'Sunny Sandals', value: 'sandals', price: 15 },
  { id: 'shoes-hero-boots', slot: 'shoes', name: 'Hero Boots', value: 'hero-boots', price: 40 },
  // v5: armor — a shiny overlay worn over the outfit.
  { id: 'armor-none', slot: 'armor', name: 'No armor', value: 'none', price: 0 },
  { id: 'armor-knight', slot: 'armor', name: 'Knight Armor', value: 'knight', price: 60 },
  { id: 'armor-star', slot: 'armor', name: 'Star Armor', value: 'star', price: 70 },
  { id: 'armor-dragon', slot: 'armor', name: 'Dragon Armor', value: 'dragon', price: 80 },
  // v6: a rosy skin, braided hair, a sun hat, a rainbow hoodie and a star wand.
  { id: 'skin-rose', slot: 'skin', name: 'Rosy', value: '#f2a594', price: 15 },
  { id: 'hair-braids', slot: 'hairStyle', name: 'Braids', value: 'braids', price: 30 },
  { id: 'hat-sun', slot: 'hat', name: 'Sun Hat', value: 'sun', price: 35 },
  { id: 'outfit-rainbow', slot: 'outfit', name: 'Rainbow Hoodie', value: 'rainbow', price: 45 },
  { id: 'acc-wand', slot: 'accessory', name: 'Star Wand', value: 'wand', price: 40 },
  // v7: a sunny skin, a hair bun, a flower crown, a sports jersey and a cosy scarf.
  { id: 'skin-sunny', slot: 'skin', name: 'Sunny', value: '#f9d976', price: 15 },
  { id: 'hair-bun', slot: 'hairStyle', name: 'Hair Bun', value: 'bun', price: 25 },
  { id: 'hat-flower', slot: 'hat', name: 'Flower Crown', value: 'flower', price: 35 },
  { id: 'outfit-sport', slot: 'outfit', name: 'Sports Jersey', value: 'sport', price: 40 },
  { id: 'acc-scarf', slot: 'accessory', name: 'Cosy Scarf', value: 'scarf', price: 30 },
  // v8: an ocean skin, pigtails, a top hat, a pirate shirt and a bow tie.
  { id: 'skin-ocean', slot: 'skin', name: 'Ocean', value: '#7fb3d5', price: 15 },
  { id: 'hair-pigtails', slot: 'hairStyle', name: 'Pigtails', value: 'pigtails', price: 25 },
  { id: 'hat-tophat', slot: 'hat', name: 'Top Hat', value: 'tophat', price: 40 },
  { id: 'outfit-pirate', slot: 'outfit', name: 'Pirate Shirt', value: 'pirate', price: 45 },
  { id: 'acc-bowtie', slot: 'accessory', name: 'Bow Tie', value: 'bowtie', price: 25 },
  // v9: a mint skin, space buns, a pirate hat, an astronaut suit and a lucky clover.
  { id: 'skin-mint', slot: 'skin', name: 'Mint', value: '#a8d8a8', price: 15 },
  { id: 'hair-space-buns', slot: 'hairStyle', name: 'Space Buns', value: 'space-buns', price: 30 },
  { id: 'hat-pirate', slot: 'hat', name: 'Pirate Hat', value: 'pirate', price: 40 },
  { id: 'outfit-astronaut', slot: 'outfit', name: 'Astronaut Suit', value: 'astronaut', price: 50 },
  { id: 'acc-clover', slot: 'accessory', name: 'Lucky Clover', value: 'clover', price: 30 },
  // v10: a lavender skin, an afro, a viking helmet, a tuxedo and moon boots.
  { id: 'skin-lavender', slot: 'skin', name: 'Lavender', value: '#c5b3f2', price: 15 },
  { id: 'hair-afro', slot: 'hairStyle', name: 'Afro', value: 'afro', price: 30 },
  { id: 'hat-viking', slot: 'hat', name: 'Viking Helmet', value: 'viking', price: 45 },
  { id: 'outfit-tuxedo', slot: 'outfit', name: 'Tuxedo', value: 'tuxedo', price: 50 },
  { id: 'shoes-moon-boots', slot: 'shoes', name: 'Moon Boots', value: 'moon-boots', price: 35 },
  // v11: a berry skin, a mohawk, a santa hat, a raincoat and rain boots.
  { id: 'skin-berry', slot: 'skin', name: 'Berry', value: '#e07a9b', price: 15 },
  { id: 'hair-mohawk', slot: 'hairStyle', name: 'Mohawk', value: 'mohawk', price: 30 },
  { id: 'hat-santa', slot: 'hat', name: 'Santa Hat', value: 'santa', price: 40 },
  { id: 'outfit-raincoat', slot: 'outfit', name: 'Raincoat', value: 'raincoat', price: 45 },
  { id: 'shoes-rain-boots', slot: 'shoes', name: 'Rain Boots', value: 'rain-boots', price: 30 },
  // v12: a frost skin, wavy hair, earmuffs, a winter coat and snow boots.
  { id: 'skin-frost', slot: 'skin', name: 'Frost', value: '#dfeef5', price: 15 },
  { id: 'hair-wavy', slot: 'hairStyle', name: 'Wavy Hair', value: 'wavy', price: 25 },
  { id: 'hat-earmuffs', slot: 'hat', name: 'Earmuffs', value: 'earmuffs', price: 35 },
  { id: 'outfit-winter-coat', slot: 'outfit', name: 'Winter Coat', value: 'winter-coat', price: 50 },
  { id: 'shoes-snow-boots', slot: 'shoes', name: 'Snow Boots', value: 'snow-boots', price: 35 },
  // v13: a gingerbread skin, candy curls, an elf hat, an elf suit and a jingle bell.
  { id: 'skin-gingerbread', slot: 'skin', name: 'Gingerbread', value: '#c98a5a', price: 15 },
  { id: 'hair-candy-curls', slot: 'hairStyle', name: 'Candy Curls', value: 'candy-curls', price: 30 },
  { id: 'hat-elf', slot: 'hat', name: 'Elf Hat', value: 'elf', price: 40 },
  { id: 'outfit-elf-suit', slot: 'outfit', name: 'Elf Suit', value: 'elf-suit', price: 50 },
  { id: 'acc-jingle-bell', slot: 'accessory', name: 'Jingle Bell', value: 'jingle-bell', price: 30 },
  // v14: a midnight skin, fireworks hair, a confetti cap, a party suit and a party horn.
  { id: 'skin-midnight', slot: 'skin', name: 'Midnight', value: '#5b6abf', price: 15 },
  { id: 'hair-fireworks', slot: 'hairStyle', name: 'Fireworks Hair', value: 'fireworks', price: 30 },
  { id: 'hat-confetti', slot: 'hat', name: 'Confetti Cap', value: 'confetti', price: 40 },
  { id: 'outfit-party-suit', slot: 'outfit', name: 'Party Suit', value: 'party-suit', price: 50 },
  { id: 'acc-party-horn', slot: 'accessory', name: 'Party Horn', value: 'party-horn', price: 30 },
  // v15: a safari skin, a lion mane, cat ears, a safari suit and a paw badge.
  { id: 'skin-safari', slot: 'skin', name: 'Safari', value: '#d9a066', price: 15 },
  { id: 'hair-lion-mane', slot: 'hairStyle', name: 'Lion Mane', value: 'lion-mane', price: 30 },
  { id: 'hat-cat-ears', slot: 'hat', name: 'Cat Ears', value: 'cat-ears', price: 40 },
  { id: 'outfit-safari-suit', slot: 'outfit', name: 'Safari Suit', value: 'safari-suit', price: 50 },
  { id: 'acc-paw-badge', slot: 'accessory', name: 'Paw Badge', value: 'paw-badge', price: 30 },
  // v16: a snowy skin, snow puffs, reindeer antlers, a snowman suit and a snowflake.
  { id: 'skin-snowy', slot: 'skin', name: 'Snowy', value: '#eaf6ff', price: 15 },
  { id: 'hair-snow-puffs', slot: 'hairStyle', name: 'Snow Puffs', value: 'snow-puffs', price: 30 },
  { id: 'hat-reindeer-antlers', slot: 'hat', name: 'Reindeer Antlers', value: 'reindeer-antlers', price: 40 },
  { id: 'outfit-snowman-suit', slot: 'outfit', name: 'Snowman Suit', value: 'snowman-suit', price: 50 },
  { id: 'acc-snowflake', slot: 'accessory', name: 'Snowflake', value: 'snowflake', price: 30 },
  // v17: a sparkle skin, clockwork curls, a new year tiara, a clock keeper suit and a pocket watch.
  { id: 'skin-sparkle', slot: 'skin', name: 'Sparkle', value: '#ffe3f1', price: 15 },
  { id: 'hair-clockwork-curls', slot: 'hairStyle', name: 'Clockwork Curls', value: 'clockwork-curls', price: 30 },
  { id: 'hat-new-year-tiara', slot: 'hat', name: 'New Year Tiara', value: 'new-year-tiara', price: 40 },
  { id: 'outfit-clock-keeper-suit', slot: 'outfit', name: 'Clock Keeper Suit', value: 'clock-keeper-suit', price: 50 },
  { id: 'acc-pocket-watch', slot: 'accessory', name: 'Pocket Watch', value: 'pocket-watch', price: 30 },
];

export const MEMORY_SHAPES = [
  { id: 'circle', color: '#ff6b6b' },
  { id: 'square', color: '#4dabff' },
  { id: 'triangle', color: '#51cf66' },
  { id: 'diamond', color: '#f2c94c' },
  { id: 'star', color: '#9775fa' },
  { id: 'heart', color: '#ff8fab' },
];

export function todayString(date = new Date()) {
  // Local calendar day (getFullYear/getMonth/getDate), NOT toISOString —
  // toISOString is UTC, so in the evening it already said "tomorrow" and
  // the app reset the day's quests at 7pm local instead of midnight.
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function yesterdayString(date = new Date()) {
  return todayString(new Date(date.getTime() - 24 * 60 * 60 * 1000));
}

export function createDefaultState(date = new Date()) {
  return {
    version: 17,
    coins: 0,
    date: todayString(date),
    tasks: DEFAULT_TASKS.map((t) => ({ ...t, done: false })),
    avatar: {
      skin: '#f6c89f',
      hairStyle: 'short',
      hairColor: '#5b3a1e',
      hat: 'none',
      accessory: 'none',
      // v5: the chibi's outfit — top, bottom, shoes and an armor overlay.
      outfit: 'casual',
      pants: 'jeans',
      shoes: 'sneakers',
      armor: 'none',
    },
    owned: SHOP.filter((item) => item.price === 0).map((item) => item.id),
    // v2 streak: consecutive days with at least one quest finished.
    streak: { count: 0, best: 0, lastActiveDate: null },
    // v4 weekly record: quests / games / focus sessions this week, and
    // whether this week's star reward has been claimed yet.
    weekly: { weekStart: weekStartString(date), quests: 0, games: 0, focus: 0, claimed: false },
    stats: { tasksDone: 0, gamesWon: 0, memoryWins: 0, starsTapped: 0, timersFinished: 0, colourPlayed: 0, colourCorrect: 0, mathPlayed: 0, mathCorrect: 0, wordPlayed: 0, wordCorrect: 0, patternPlayed: 0, patternCorrect: 0, countPlayed: 0, countCorrect: 0, shapePlayed: 0, shapeCorrect: 0, oddPlayed: 0, oddCorrect: 0, seqPlayed: 0, seqCorrect: 0, rhymePlayed: 0, rhymeCorrect: 0, oppositePlayed: 0, oppositeCorrect: 0, animalPlayed: 0, animalCorrect: 0, feelingPlayed: 0, feelingCorrect: 0, clockPlayed: 0, clockCorrect: 0 },
  };
}

// Fill in any stats keys an older save is missing (v1/v2 saves have no
// colour stats; v3 saves have no memory-win count; v5 saves have no maths
// stats; v6 saves have no word stats; v7 saves have no pattern stats;
// v8 saves have no counting stats; v9 saves have no shape stats;
// v10 saves have no odd-one-out stats; v11 saves have no sequence stats;
// v12 saves have no rhyme stats; v13 saves have no opposite stats;
// v14 saves have no animal stats; v15 saves have no feeling stats;
// v16 saves have no clock stats);
// never wipes a count that is already there.
function ensureStats(state) {
  if (!state.stats || typeof state.stats !== 'object') {
    state.stats = { tasksDone: 0, gamesWon: 0, memoryWins: 0, starsTapped: 0, timersFinished: 0 };
  }
  for (const [key, fallback] of Object.entries({ tasksDone: 0, gamesWon: 0, memoryWins: 0, starsTapped: 0, timersFinished: 0, colourPlayed: 0, colourCorrect: 0, mathPlayed: 0, mathCorrect: 0, wordPlayed: 0, wordCorrect: 0, patternPlayed: 0, patternCorrect: 0, countPlayed: 0, countCorrect: 0, shapePlayed: 0, shapeCorrect: 0, oddPlayed: 0, oddCorrect: 0, seqPlayed: 0, seqCorrect: 0, rhymePlayed: 0, rhymeCorrect: 0, oppositePlayed: 0, oppositeCorrect: 0, animalPlayed: 0, animalCorrect: 0, feelingPlayed: 0, feelingCorrect: 0, clockPlayed: 0, clockCorrect: 0 })) {
    if (typeof state.stats[key] !== 'number') state.stats[key] = fallback;
  }
  return state.stats;
}

// Bring a saved v1/v2/v3/v4/v5/v6/v7/v8/v9/v10/v11/v12/v13/v14/v15/v16 state up to v17 without losing coins,
// quests or avatar: adds the streak record, a category for any quest that
// lacks one, the v3 colour-game stats, the v4 weekly record + memory-win
// count, the v5 chibi outfit slots (old avatars keep their hair, hat and
// accessory and get the free everyday outfit), the v6 maths stats, the v7
// word stats, the v8 pattern stats, the v9 counting stats, the v10
// shape stats, the v11 odd-one-out stats, the v12 sequence stats, the
// v13 rhyme stats, the v14 opposite stats, the v15 animal stats, and
// the v16 feeling stats, and the v17 clock stats.
export function migrateState(state) {
  if (!state || typeof state !== 'object') return createDefaultState();
  if (!state.avatar || typeof state.avatar !== 'object') {
    state.avatar = { skin: '#f6c89f', hairStyle: 'short', hairColor: '#5b3a1e', hat: 'none', accessory: 'none' };
  }
  // v5: fill any chibi slot an older save is missing; never overwrite a
  // choice the child already made, and drop a value the shop no longer
  // sells (e.g. a hand-edited save) back to the free default.
  for (const [slot, fallback] of Object.entries({ outfit: 'casual', pants: 'jeans', shoes: 'sneakers', armor: 'none' })) {
    if (!SHOP.some((item) => item.slot === slot && item.value === state.avatar[slot])) {
      state.avatar[slot] = fallback;
    }
  }
  for (const [slot, fallback] of Object.entries({ skin: '#f6c89f', hairStyle: 'short', hairColor: '#5b3a1e', hat: 'none', accessory: 'none' })) {
    if (typeof state.avatar[slot] !== 'string' || !state.avatar[slot]) state.avatar[slot] = fallback;
  }
  if (!state.streak || typeof state.streak !== 'object') {
    state.streak = { count: 0, best: 0, lastActiveDate: null };
  }
  if (typeof state.streak.count !== 'number') state.streak.count = 0;
  if (typeof state.streak.best !== 'number') state.streak.best = 0;
  if (Array.isArray(state.tasks)) {
    for (const task of state.tasks) {
      if (!categoryById(task.category)) task.category = validCategory(task.category);
    }
  }
  ensureStats(state);
  ensureWeekly(state);
  state.version = 17;
  return state;
}

// ---------- v4: weekly rewards ----------
// Weeks run Monday to Sunday. weekStartString returns the Monday of the
// week holding `date`, formatted in local time (not UTC, so the day never
// slips across midnight for a child in the evening).
export function weekStartString(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysSinceMonday = (d.getDay() + 6) % 7; // Monday -> 0, Sunday -> 6
  d.setDate(d.getDate() - daysSinceMonday);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

// Make sure state.weekly exists and belongs to this week; a new week
// starts with fresh counters and an unclaimed reward.
export function ensureWeekly(state, date = new Date()) {
  const weekStart = weekStartString(date);
  if (!state.weekly || typeof state.weekly !== 'object' || state.weekly.weekStart !== weekStart) {
    state.weekly = { weekStart, quests: 0, games: 0, focus: 0, claimed: false };
  }
  for (const key of ['quests', 'games', 'focus']) {
    if (typeof state.weekly[key] !== 'number') state.weekly[key] = 0;
  }
  if (typeof state.weekly.claimed !== 'boolean') state.weekly.claimed = false;
  return state.weekly;
}

function recordWeekly(state, kind, date = new Date()) {
  const weekly = ensureWeekly(state, date);
  if (kind === 'quests' || kind === 'games' || kind === 'focus') weekly[kind] += 1;
  return weekly;
}

// How the week is going: quests done vs the goal, and whether the star
// reward can be claimed right now.
export function weeklyRewardStatus(state, date = new Date()) {
  const weekly = ensureWeekly(state, date);
  return {
    weekStart: weekly.weekStart,
    quests: weekly.quests,
    games: weekly.games,
    focus: weekly.focus,
    goal: WEEKLY_QUEST_GOAL,
    claimed: weekly.claimed,
    claimable: !weekly.claimed && weekly.quests >= WEEKLY_QUEST_GOAL,
  };
}

// Claim this week's star reward: +WEEKLY_REWARD_COINS, once per week.
// Returns { ok, coins } or { ok: false, reason }.
export function claimWeeklyReward(state, date = new Date()) {
  const status = weeklyRewardStatus(state, date);
  if (status.claimed) return { ok: false, reason: 'already claimed this week' };
  if (!status.claimable) {
    return { ok: false, reason: 'not enough quests yet', quests: status.quests, goal: status.goal };
  }
  state.weekly.claimed = true;
  state.coins += WEEKLY_REWARD_COINS;
  return { ok: true, coins: WEEKLY_REWARD_COINS };
}

// Streak rule (kid-friendly): a day counts when at least one quest is
// finished that day. Finishing a quest on the day right after the last
// active day extends the streak; any longer gap restarts it at 1.
export function recordActivity(state, date = new Date()) {
  const today = todayString(date);
  const streak = state.streak || (state.streak = { count: 0, best: 0, lastActiveDate: null });
  if (streak.lastActiveDate === today) return streak;
  if (streak.lastActiveDate === yesterdayString(date)) {
    streak.count += 1;
  } else {
    streak.count = 1;
  }
  streak.lastActiveDate = today;
  if (streak.count > streak.best) streak.best = streak.count;
  return streak;
}

// ---------- v4: achievements ----------
// Badges a child earns for doing things in the app. Each one has a
// kid-friendly title, a one-line description, an icon, and a check that
// reads the state — no new data to store, so old saves earn badges from
// what they already did.
export const FREE_ITEM_COUNT = SHOP.filter((item) => item.price === 0).length;

export const ACHIEVEMENTS = [
  { id: 'first-quest', title: 'First Steps', icon: '👣', text: 'Finish your very first quest!', check: (s) => s.stats.tasksDone >= 1 },
  { id: 'quest-hero', title: 'Quest Hero', icon: '⚔️', text: 'Finish 25 quests in total!', check: (s) => s.stats.tasksDone >= 25 },
  { id: 'quest-champion', title: 'Quest Champion', icon: '🏆', text: 'Finish 50 quests in total!', check: (s) => s.stats.tasksDone >= 50 },
  { id: 'streak-3', title: 'On Fire', icon: '🔥', text: 'Keep a 3-day streak going!', check: (s) => (s.streak?.best || 0) >= 3 },
  { id: 'streak-7', title: 'Super Streak', icon: '🌟', text: 'Keep a 7-day streak going!', check: (s) => (s.streak?.best || 0) >= 7 },
  { id: 'memory-champ', title: 'Memory Champion', icon: '🧠', text: 'Win a game of Memory Match!', check: (s) => s.stats.memoryWins >= 1 },
  { id: 'colour-star', title: 'Colour Star', icon: '🎨', text: 'Get 10 Colour Match answers right!', check: (s) => s.stats.colourCorrect >= 10 },
  { id: 'math-whiz', title: 'Math Whiz', icon: '🔢', text: 'Get 10 Quick Math answers right!', check: (s) => s.stats.mathCorrect >= 10 },
  { id: 'word-wizard', title: 'Word Wizard', icon: '📖', text: 'Get 10 Word Builder answers right!', check: (s) => s.stats.wordCorrect >= 10 },
  { id: 'pattern-pro', title: 'Pattern Pro', icon: '🧩', text: 'Finish 10 Pattern Power rounds with no mistakes!', check: (s) => s.stats.patternCorrect >= 10 },
  { id: 'counting-star', title: 'Counting Star', icon: '✨', text: 'Get 10 Counting Stars answers right!', check: (s) => s.stats.countCorrect >= 10 },
  { id: 'shape-star', title: 'Shape Star', icon: '🔷', text: 'Get 10 Shape Sorter answers right!', check: (s) => s.stats.shapeCorrect >= 10 },
  { id: 'odd-one-out', title: 'Odd One Out', icon: '🔍', text: 'Spot 10 odd ones out!', check: (s) => s.stats.oddCorrect >= 10 },
  { id: 'sequence-star', title: 'Sequence Star', icon: '🧮', text: "Get 10 What's Next? answers right!", check: (s) => s.stats.seqCorrect >= 10 },
  { id: 'rhyme-star', title: 'Rhyme Star', icon: '🎵', text: 'Get 10 Rhyme Time answers right!', check: (s) => s.stats.rhymeCorrect >= 10 },
  { id: 'opposite-star', title: 'Opposite Star', icon: '🔀', text: 'Get 10 Opposite Day answers right!', check: (s) => s.stats.oppositeCorrect >= 10 },
  { id: 'animal-star', title: 'Animal Star', icon: '🐣', text: 'Get 10 Animal Babies answers right!', check: (s) => s.stats.animalCorrect >= 10 },
  { id: 'feelings-star', title: 'Feelings Star', icon: '💛', text: 'Get 10 Feelings Faces answers right!', check: (s) => s.stats.feelingCorrect >= 10 },
  { id: 'time-star', title: 'Time Star', icon: '🕰️', text: 'Get 10 Time Teller answers right!', check: (s) => s.stats.clockCorrect >= 10 },
  { id: 'star-tapper', title: 'Star Tapper', icon: '⭐', text: 'Tap 50 stars in Tap the Star!', check: (s) => s.stats.starsTapped >= 50 },
  { id: 'focused', title: 'Focused', icon: '⏱️', text: 'Finish 5 focus timer sessions!', check: (s) => s.stats.timersFinished >= 5 },
  { id: 'big-spender', title: 'Big Spender', icon: '🛍️', text: 'Buy your first avatar item from the shop!', check: (s) => s.owned.length > FREE_ITEM_COUNT },
];

// Ids of every badge the child has earned so far.
export function unlockedAchievements(state) {
  ensureStats(state);
  return ACHIEVEMENTS.filter((a) => {
    try {
      return a.check(state);
    } catch {
      return false;
    }
  }).map((a) => a.id);
}

// One-line summary of everything the child has done so far — the data
// behind the "My Stars" summary screen.
export function weeklySummary(state, date = new Date()) {
  ensureStats(state);
  const weekly = ensureWeekly(state, date);
  const unlocked = unlockedAchievements(state);
  return {
    coins: state.coins,
    questsDoneToday: tasksDoneCount(state),
    questsTotal: state.tasks.length,
    streak: state.streak?.count || 0,
    bestStreak: state.streak?.best || 0,
    tasksDone: state.stats.tasksDone,
    gamesWon: state.stats.gamesWon,
    memoryWins: state.stats.memoryWins,
    starsTapped: state.stats.starsTapped,
    timersFinished: state.stats.timersFinished,
    colourCorrect: state.stats.colourCorrect,
    colourPlayed: state.stats.colourPlayed,
    mathCorrect: state.stats.mathCorrect,
    mathPlayed: state.stats.mathPlayed,
    wordCorrect: state.stats.wordCorrect,
    wordPlayed: state.stats.wordPlayed,
    patternCorrect: state.stats.patternCorrect,
    patternPlayed: state.stats.patternPlayed,
    countCorrect: state.stats.countCorrect,
    countPlayed: state.stats.countPlayed,
    shapeCorrect: state.stats.shapeCorrect,
    shapePlayed: state.stats.shapePlayed,
    oddCorrect: state.stats.oddCorrect,
    oddPlayed: state.stats.oddPlayed,
    seqCorrect: state.stats.seqCorrect,
    seqPlayed: state.stats.seqPlayed,
    rhymeCorrect: state.stats.rhymeCorrect,
    rhymePlayed: state.stats.rhymePlayed,
    oppositeCorrect: state.stats.oppositeCorrect,
    oppositePlayed: state.stats.oppositePlayed,
    animalCorrect: state.stats.animalCorrect,
    animalPlayed: state.stats.animalPlayed,
    feelingCorrect: state.stats.feelingCorrect,
    feelingPlayed: state.stats.feelingPlayed,
    clockCorrect: state.stats.clockCorrect,
    clockPlayed: state.stats.clockPlayed,
    weeklyQuests: weekly.quests,
    weeklyGames: weekly.games,
    weeklyFocus: weekly.focus,
    badgesUnlocked: unlocked.length,
    badgesTotal: ACHIEVEMENTS.length,
  };
}

// Filter quests by category ('all' returns every quest).
export function tasksByCategory(state, category) {
  if (!category || category === 'all') return state.tasks;
  return state.tasks.filter((t) => t.category === category);
}

// A new day starts with a fresh, unchecked task list (coins stay).
export function needsDailyReset(state, date = new Date()) {
  return state.date !== todayString(date);
}

export function applyDailyReset(state, date = new Date()) {
  state.date = todayString(date);
  for (const task of state.tasks) task.done = false;
  return state;
}

export function findTask(state, id) {
  return state.tasks.find((t) => t.id === id);
}

// Checking a task off earns its coins; unchecking takes them back,
// so coins can never be farmed by toggling.
export function toggleTask(state, id, date = new Date()) {
  const task = findTask(state, id);
  if (!task) return { ok: false, reason: 'no such task' };
  task.done = !task.done;
  state.coins = Math.max(0, state.coins + (task.done ? task.coins : -task.coins));
  if (task.done) {
    state.stats.tasksDone += 1;
    recordWeekly(state, 'quests', date);
    recordActivity(state, date);
  }
  return { ok: true, done: task.done, coins: state.coins };
}

export function addTask(state, title, category = 'home', id = `c${Date.now()}`) {
  const clean = String(title || '').trim().slice(0, 60);
  if (!clean) return { ok: false, reason: 'empty title' };
  const task = { id, title: clean, category: validCategory(category), coins: TASK_COINS, custom: true, done: false };
  state.tasks.push(task);
  return { ok: true, task };
}

export function removeTask(state, id) {
  const task = findTask(state, id);
  if (!task) return { ok: false, reason: 'no such task' };
  if (!task.custom) return { ok: false, reason: 'built-in tasks cannot be removed' };
  state.tasks = state.tasks.filter((t) => t.id !== id);
  return { ok: true };
}

export function tasksDoneCount(state) {
  return state.tasks.filter((t) => t.done).length;
}

export function shopItem(id) {
  return SHOP.find((item) => item.id === id);
}

// Buy an item (spends coins) or equip an already-owned one.
// Returns { ok, action: 'bought' | 'equipped' | 'already-equipped', coins }.
export function buyOrEquip(state, id) {
  const item = shopItem(id);
  if (!item) return { ok: false, reason: 'no such item' };
  if (state.avatar[item.slot] === item.value) {
    return { ok: true, action: 'already-equipped', coins: state.coins };
  }
  let bought = false;
  if (!state.owned.includes(id)) {
    if (state.coins < item.price) {
      return { ok: false, reason: 'not enough coins', coins: state.coins, price: item.price };
    }
    state.coins -= item.price;
    state.owned.push(id);
    bought = true;
  }
  state.avatar[item.slot] = item.value;
  return { ok: true, action: bought ? 'bought' : 'equipped', coins: state.coins };
}

// Memory Match: a shuffled deck of 12 cards (6 shape pairs).
export function createMemoryDeck(random = Math.random) {
  const cards = MEMORY_SHAPES.flatMap((shape) => [
    { key: `${shape.id}-a`, shape: shape.id, color: shape.color },
    { key: `${shape.id}-b`, shape: shape.id, color: shape.color },
  ]);
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function isMemoryMatch(cardA, cardB) {
  return !!cardA && !!cardB && cardA.shape === cardB.shape && cardA.key !== cardB.key;
}

// Star-tap scoring: each tap is worth STAR_TAP_COINS.
export function awardStarTaps(state, taps) {
  const earned = Math.max(0, Math.floor(taps)) * STAR_TAP_COINS;
  state.coins += earned;
  state.stats.starsTapped += Math.max(0, Math.floor(taps));
  return earned;
}

export function awardMemoryWin(state, date = new Date()) {
  ensureStats(state);
  state.coins += MEMORY_WIN_COINS;
  state.stats.gamesWon += 1;
  state.stats.memoryWins += 1;
  recordWeekly(state, 'games', date);
  return MEMORY_WIN_COINS;
}

export function awardTimerFinish(state) {
  state.coins += TIMER_BONUS_COINS;
  state.stats.timersFinished += 1;
  return TIMER_BONUS_COINS;
}

// v2 per-quest focus: finishing a focus session earns the timer bonus,
// and if the session was focused on a quest that is still open, that
// quest is ticked off too (its coins included). Already-done quests
// are never paid twice.
export function finishFocusSession(state, taskId = null, date = new Date()) {
  let taskDone = false;
  let taskTitle = null;
  let taskCoins = 0;
  const task = taskId ? findTask(state, taskId) : null;
  if (task && !task.done) {
    task.done = true;
    state.coins += task.coins;
    state.stats.tasksDone += 1;
    recordWeekly(state, 'quests', date);
    recordActivity(state, date);
    taskDone = true;
    taskTitle = task.title;
    taskCoins = task.coins;
  }
  recordWeekly(state, 'focus', date);
  const bonus = awardTimerFinish(state);
  return { ok: true, coins: bonus + taskCoins, bonus, taskDone, taskTitle };
}

// ---------- v3: Colour Match ----------
// One round: a target colour word plus 4 colour buttons to choose from
// (the target plus 3 distractors, shuffled). The word is the challenge —
// the buttons are plain colours, so the child has to read the word.
export function createColourRound(random = Math.random) {
  const target = COLOUR_WORDS[Math.floor(random() * COLOUR_WORDS.length)];
  const others = COLOUR_WORDS.filter((c) => c.id !== target.id);
  for (let i = others.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const options = [target, ...others.slice(0, 3)];
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { target, options };
}

export function isColourPickCorrect(round, colourId) {
  return !!round && !!round.target && round.target.id === colourId;
}

// A correct tap earns COLOUR_MATCH_COINS; a wrong tap earns nothing.
// Every tap is counted, so the stats line can show how a child is doing.
export function awardColourPick(state, correct) {
  ensureStats(state);
  state.stats.colourPlayed += 1;
  if (!correct) return 0;
  state.stats.colourCorrect += 1;
  state.coins += COLOUR_MATCH_COINS;
  return COLOUR_MATCH_COINS;
}

// Finishing all COLOUR_ROUNDS rounds pays a bonus and counts as a game won.
export function awardColourGameWin(state, date = new Date()) {
  ensureStats(state);
  state.coins += COLOUR_GAME_BONUS_COINS;
  state.stats.gamesWon += 1;
  recordWeekly(state, 'games', date);
  return COLOUR_GAME_BONUS_COINS;
}

// ---------- v6: Quick Math ----------
// One round: a small sum to solve — addition (1–9 + 1–9) or subtraction
// with an answer that is never negative (take-away, never below zero),
// plus 4 big number buttons to choose from (the answer plus 3 close
// distractors, shuffled). Numbers stay small so a child under 12 can
// work them out in their head.
export function createQuickMathRound(random = Math.random) {
  const subtract = random() < 0.5;
  let a;
  let b;
  let answer;
  let question;
  if (subtract) {
    a = 2 + Math.floor(random() * 9); // 2–10
    b = 1 + Math.floor(random() * (a - 1)); // 1..a-1, so the answer is at least 1
    answer = a - b;
    question = `${a} - ${b}`;
  } else {
    a = 1 + Math.floor(random() * 9); // 1–9
    b = 1 + Math.floor(random() * 9); // 1–9
    answer = a + b;
    question = `${a} + ${b}`;
  }
  // Distractors: close to the answer (off by 1, 2 or 3, or 10 away),
  // never negative, never the answer twice, never repeated.
  const options = [answer];
  const offsets = [1, -1, 2, -2, 3, -3, 10, -10];
  for (let i = offsets.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [offsets[i], offsets[j]] = [offsets[j], offsets[i]];
  }
  for (const offset of offsets) {
    if (options.length >= 4) break;
    const candidate = answer + offset;
    if (candidate >= 0 && !options.includes(candidate)) options.push(candidate);
  }
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { question, answer, options };
}

export function isQuickMathPickCorrect(round, value) {
  return !!round && typeof round.answer === 'number' && value === round.answer;
}

// A correct answer earns QUICK_MATH_COINS; a wrong tap earns nothing.
// Every tap is counted, so the stats line can show how a child is doing.
export function awardQuickMathPick(state, correct) {
  ensureStats(state);
  state.stats.mathPlayed += 1;
  if (!correct) return 0;
  state.stats.mathCorrect += 1;
  state.coins += QUICK_MATH_COINS;
  return QUICK_MATH_COINS;
}

// Finishing all QUICK_MATH_ROUNDS rounds pays a bonus and counts as a game won.
export function awardQuickMathGameWin(state, date = new Date()) {
  ensureStats(state);
  state.coins += QUICK_MATH_BONUS_COINS;
  state.stats.gamesWon += 1;
  recordWeekly(state, 'games', date);
  return QUICK_MATH_BONUS_COINS;
}

// ---------- v7: Word Builder ----------
// One round: a simple three-letter word with one letter blanked out
// (C_T), plus 4 big letter buttons to choose from (the missing letter
// plus 3 other letters, shuffled). Words stay short so a child under 12
// can sound them out.
export function createWordBuilderRound(random = Math.random) {
  const word = WORD_BUILDER_WORDS[Math.floor(random() * WORD_BUILDER_WORDS.length)];
  const missingIndex = Math.floor(random() * word.length);
  const answer = word[missingIndex];
  const display = word.slice(0, missingIndex) + '_' + word.slice(missingIndex + 1);
  // Distractors: other letters of the alphabet, never the answer twice,
  // never repeated.
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((letter) => letter !== answer);
  for (let i = letters.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  const options = [answer, ...letters.slice(0, 3)];
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { word, missingIndex, answer, display, options };
}

export function isWordBuilderPickCorrect(round, letter) {
  return !!round && typeof round.answer === 'string' && letter === round.answer;
}

// A correct letter earns WORD_BUILDER_COINS; a wrong tap earns nothing.
// Every tap is counted, so the stats line can show how a child is doing.
export function awardWordBuilderPick(state, correct) {
  ensureStats(state);
  state.stats.wordPlayed += 1;
  if (!correct) return 0;
  state.stats.wordCorrect += 1;
  state.coins += WORD_BUILDER_COINS;
  return WORD_BUILDER_COINS;
}

// Finishing all WORD_BUILDER_ROUNDS rounds pays a bonus and counts as a game won.
export function awardWordBuilderGameWin(state, date = new Date()) {
  ensureStats(state);
  state.coins += WORD_BUILDER_BONUS_COINS;
  state.stats.gamesWon += 1;
  recordWeekly(state, 'games', date);
  return WORD_BUILDER_BONUS_COINS;
}

// ---------- v8: Pattern Power ----------
// One round: the game lights up PATTERN_PADS in a sequence of
// patternLengthForRound(round) pads, and the child taps the pads back in
// the same order. A pad may repeat inside one sequence, just like the
// real Simon game. Rounds get longer as the game goes on, so memory is
// the skill being practised — no reading or sums needed.
export function createPatternSequence(length, random = Math.random) {
  const sequence = [];
  for (let i = 0; i < length; i += 1) {
    sequence.push(PATTERN_PADS[Math.floor(random() * PATTERN_PADS.length)].id);
  }
  return sequence;
}

export function isPatternPickCorrect(sequence, position, padId) {
  return (
    Array.isArray(sequence) &&
    typeof position === 'number' &&
    position >= 0 &&
    position < sequence.length &&
    sequence[position] === padId
  );
}

// A round finished with no mistake earns PATTERN_COINS; a round with a
// wrong tap earns nothing. Every round is counted, so the stats line can
// show how a child is doing.
export function awardPatternRound(state, correct) {
  ensureStats(state);
  state.stats.patternPlayed += 1;
  if (!correct) return 0;
  state.stats.patternCorrect += 1;
  state.coins += PATTERN_COINS;
  return PATTERN_COINS;
}

// Finishing all PATTERN_ROUNDS rounds pays a bonus and counts as a game won.
export function awardPatternGameWin(state, date = new Date()) {
  ensureStats(state);
  state.coins += PATTERN_BONUS_COINS;
  state.stats.gamesWon += 1;
  recordWeekly(state, 'games', date);
  return PATTERN_BONUS_COINS;
}

// ---------- v9: Counting Stars ----------
// One round: a row of 1–10 stars to count, plus 4 big number buttons to
// choose from (the right count plus 3 close distractors, shuffled).
// Counting is the skill being practised — no reading or sums needed.
export function createCountingRound(random = Math.random) {
  const count = 1 + Math.floor(random() * 10); // 1–10 stars
  // Distractors: close to the count (off by 1, 2 or 3), never below 1,
  // never above 12, never the count twice, never repeated.
  const options = [count];
  const offsets = [1, -1, 2, -2, 3, -3];
  for (let i = offsets.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [offsets[i], offsets[j]] = [offsets[j], offsets[i]];
  }
  for (const offset of offsets) {
    if (options.length >= 4) break;
    const candidate = count + offset;
    if (candidate >= 1 && candidate <= 12 && !options.includes(candidate)) options.push(candidate);
  }
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { count, options };
}

export function isCountingPickCorrect(round, value) {
  return !!round && typeof round.count === 'number' && value === round.count;
}

// A correct count earns COUNTING_COINS; a wrong tap earns nothing.
// Every tap is counted, so the stats line can show how a child is doing.
export function awardCountingPick(state, correct) {
  ensureStats(state);
  state.stats.countPlayed += 1;
  if (!correct) return 0;
  state.stats.countCorrect += 1;
  state.coins += COUNTING_COINS;
  return COUNTING_COINS;
}

// Finishing all COUNTING_ROUNDS rounds pays a bonus and counts as a game won.
export function awardCountingGameWin(state, date = new Date()) {
  ensureStats(state);
  state.coins += COUNTING_BONUS_COINS;
  state.stats.gamesWon += 1;
  recordWeekly(state, 'games', date);
  return COUNTING_BONUS_COINS;
}

// ---------- v10: Shape Sorter ----------
// One round: a target shape name plus 4 big shape buttons to choose from
// (the target plus 3 other shapes, shuffled). The shapes are the ones the
// child already knows from Memory Match — this game teaches their names.
export function createShapeRound(random = Math.random) {
  const target = SHAPE_SHAPES[Math.floor(random() * SHAPE_SHAPES.length)];
  const others = SHAPE_SHAPES.filter((s) => s.id !== target.id);
  for (let i = others.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const options = [target, ...others.slice(0, 3)];
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { target, options };
}

export function isShapePickCorrect(round, shapeId) {
  return !!round && !!round.target && round.target.id === shapeId;
}

// A correct tap earns SHAPE_COINS; a wrong tap earns nothing.
// Every tap is counted, so the stats line can show how a child is doing.
export function awardShapePick(state, correct) {
  ensureStats(state);
  state.stats.shapePlayed += 1;
  if (!correct) return 0;
  state.stats.shapeCorrect += 1;
  state.coins += SHAPE_COINS;
  return SHAPE_COINS;
}

// Finishing all SHAPE_ROUNDS rounds pays a bonus and counts as a game won.
export function awardShapeGameWin(state, date = new Date()) {
  ensureStats(state);
  state.coins += SHAPE_BONUS_COINS;
  state.stats.gamesWon += 1;
  recordWeekly(state, 'games', date);
  return SHAPE_BONUS_COINS;
}

// ---------- v11: Odd One Out ----------
// One round: three items from one category plus one odd item from a
// different category, shuffled into four big buttons. The child taps the
// item that does not belong with the others — the skill being practised
// is sorting things into groups, not reading, counting or sums.
export function createOddRound(random = Math.random) {
  const category = ODD_CATEGORIES[Math.floor(random() * ODD_CATEGORIES.length)];
  const others = ODD_CATEGORIES.filter((c) => c.id !== category.id);
  const oddCategory = others[Math.floor(random() * others.length)];
  const oddItem = oddCategory.items[Math.floor(random() * oddCategory.items.length)];
  // Three distinct items from the target category, shuffled.
  const group = [...category.items];
  for (let i = group.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [group[i], group[j]] = [group[j], group[i]];
  }
  const options = [...group.slice(0, 3), oddItem];
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { category, options, oddId: oddItem.id };
}

export function isOddPickCorrect(round, itemId) {
  return !!round && typeof round.oddId === 'string' && itemId === round.oddId;
}

// A correct tap earns ODD_COINS; a wrong tap earns nothing.
// Every tap is counted, so the stats line can show how a child is doing.
export function awardOddPick(state, correct) {
  ensureStats(state);
  state.stats.oddPlayed += 1;
  if (!correct) return 0;
  state.stats.oddCorrect += 1;
  state.coins += ODD_COINS;
  return ODD_COINS;
}

// Finishing all ODD_ROUNDS rounds pays a bonus and counts as a game won.
export function awardOddGameWin(state, date = new Date()) {
  ensureStats(state);
  state.coins += ODD_BONUS_COINS;
  state.stats.gamesWon += 1;
  recordWeekly(state, 'games', date);
  return ODD_BONUS_COINS;
}

// ---------- v12: What's Next? ----------
// One round: three terms of a number sequence (start, start + step,
// start + 2 * step) and four big number buttons to choose from — the
// next term plus three close distractors, shuffled. The skill being
// practised is spotting the counting pattern, not adding up a sum: the
// steps are the ones a child under 12 meets at school (counting on,
// in twos, in fives, in tens). The start is always 1–20, so the answer
// never passes 50.
export function createSequenceRound(random = Math.random) {
  const step = SEQUENCE_STEPS[Math.floor(random() * SEQUENCE_STEPS.length)];
  const start = 1 + Math.floor(random() * 20); // 1–20
  const sequence = [start, start + step, start + 2 * step];
  const answer = start + 3 * step;
  // Distractors: close to the answer (a step or two away, or one away),
  // never below 1, never the answer twice, never repeated. The pool has
  // six candidates, so there are always at least three to pick from.
  const options = [answer];
  const offsets = [step, -step, 2 * step, -2 * step, 1, -1];
  for (let i = offsets.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [offsets[i], offsets[j]] = [offsets[j], offsets[i]];
  }
  for (const offset of offsets) {
    if (options.length >= 4) break;
    const candidate = answer + offset;
    if (candidate >= 1 && !options.includes(candidate)) options.push(candidate);
  }
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { sequence, step, answer, options };
}

export function isSequencePickCorrect(round, value) {
  return !!round && typeof round.answer === 'number' && value === round.answer;
}

// A correct answer earns SEQ_COINS; a wrong tap earns nothing.
// Every tap is counted, so the stats line can show how a child is doing.
export function awardSequencePick(state, correct) {
  ensureStats(state);
  state.stats.seqPlayed += 1;
  if (!correct) return 0;
  state.stats.seqCorrect += 1;
  state.coins += SEQ_COINS;
  return SEQ_COINS;
}

// Finishing all SEQ_ROUNDS rounds pays a bonus and counts as a game won.
export function awardSequenceGameWin(state, date = new Date()) {
  ensureStats(state);
  state.coins += SEQ_BONUS_COINS;
  state.stats.gamesWon += 1;
  recordWeekly(state, 'games', date);
  return SEQ_BONUS_COINS;
}

// ---------- v13: Rhyme Time ----------
// One round: a pictured prompt word plus four pictured options. Exactly
// one option is a different word from the prompt's rhyme family; the
// other three each come from a different family, so no distractor rhymes
// with the prompt. The skill being practised is hearing the sound at the
// end of a word, the phonics step after Word Builder.
export function createRhymeRound(random = Math.random) {
  const family = RHYME_FAMILIES[Math.floor(random() * RHYME_FAMILIES.length)];
  const prompt = family.items[Math.floor(random() * family.items.length)];
  const rhymes = family.items.filter((item) => item.id !== prompt.id);
  const answer = rhymes[Math.floor(random() * rhymes.length)];
  // One distractor each from three different other families, shuffled.
  const others = RHYME_FAMILIES.filter((f) => f.id !== family.id);
  for (let i = others.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const distractors = others
    .slice(0, 3)
    .map((f) => f.items[Math.floor(random() * f.items.length)]);
  const options = [answer, ...distractors];
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { prompt, options, answerId: answer.id };
}

export function isRhymePickCorrect(round, itemId) {
  return !!round && typeof round.answerId === 'string' && itemId === round.answerId;
}

// A correct tap earns RHYME_COINS; a wrong tap earns nothing.
// Every tap is counted, so the stats line can show how a child is doing.
export function awardRhymePick(state, correct) {
  ensureStats(state);
  state.stats.rhymePlayed += 1;
  if (!correct) return 0;
  state.stats.rhymeCorrect += 1;
  state.coins += RHYME_COINS;
  return RHYME_COINS;
}

// Finishing all RHYME_ROUNDS rounds pays a bonus and counts as a game won.
export function awardRhymeGameWin(state, date = new Date()) {
  ensureStats(state);
  state.coins += RHYME_BONUS_COINS;
  state.stats.gamesWon += 1;
  recordWeekly(state, 'games', date);
  return RHYME_BONUS_COINS;
}

// ---------- v14: Opposite Day ----------
// One round: a pictured prompt word plus four pictured options. Exactly
// one option is the other side of the prompt's opposite pair; the other
// three each come from a different pair, so none of them is also a fair
// opposite. The skill being practised is vocabulary: knowing that words
// come in opposite pairs like hot and cold.
export function createOppositeRound(random = Math.random) {
  const pair = OPPOSITE_PAIRS[Math.floor(random() * OPPOSITE_PAIRS.length)];
  const promptIndex = Math.floor(random() * pair.items.length);
  const prompt = pair.items[promptIndex];
  const answer = pair.items[1 - promptIndex];
  // One distractor each from three different other pairs, shuffled.
  const others = OPPOSITE_PAIRS.filter((p) => p.id !== pair.id);
  for (let i = others.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const distractors = others
    .slice(0, 3)
    .map((p) => p.items[Math.floor(random() * p.items.length)]);
  const options = [answer, ...distractors];
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { prompt, options, answerId: answer.id };
}

export function isOppositePickCorrect(round, itemId) {
  return !!round && typeof round.answerId === 'string' && itemId === round.answerId;
}

// A correct tap earns OPPOSITE_COINS; a wrong tap earns nothing.
// Every tap is counted, so the stats line can show how a child is doing.
export function awardOppositePick(state, correct) {
  ensureStats(state);
  state.stats.oppositePlayed += 1;
  if (!correct) return 0;
  state.stats.oppositeCorrect += 1;
  state.coins += OPPOSITE_COINS;
  return OPPOSITE_COINS;
}

// Finishing all OPPOSITE_ROUNDS rounds pays a bonus and counts as a game won.
export function awardOppositeGameWin(state, date = new Date()) {
  ensureStats(state);
  state.coins += OPPOSITE_BONUS_COINS;
  state.stats.gamesWon += 1;
  recordWeekly(state, 'games', date);
  return OPPOSITE_BONUS_COINS;
}

// ---------- v15: Animal Babies ----------
// One round: a pictured grown animal plus four pictured baby options.
// Exactly one option is that animal's baby; the other three each come
// from a different pair, so none of them is also a fair answer. The
// skill being practised is nature vocabulary: knowing that a baby dog
// is a puppy and a baby frog is a tadpole.
export function createAnimalRound(random = Math.random) {
  const pair = ANIMAL_PAIRS[Math.floor(random() * ANIMAL_PAIRS.length)];
  const prompt = pair.adult;
  const answer = pair.baby;
  // One distractor baby each from three different other pairs, shuffled.
  const others = ANIMAL_PAIRS.filter((p) => p.id !== pair.id);
  for (let i = others.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const distractors = others.slice(0, 3).map((p) => p.baby);
  const options = [answer, ...distractors];
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { prompt, options, answerId: answer.id };
}

export function isAnimalPickCorrect(round, itemId) {
  return !!round && typeof round.answerId === 'string' && itemId === round.answerId;
}

// A correct tap earns ANIMAL_COINS; a wrong tap earns nothing.
// Every tap is counted, so the stats line can show how a child is doing.
export function awardAnimalPick(state, correct) {
  ensureStats(state);
  state.stats.animalPlayed += 1;
  if (!correct) return 0;
  state.stats.animalCorrect += 1;
  state.coins += ANIMAL_COINS;
  return ANIMAL_COINS;
}

// Finishing all ANIMAL_ROUNDS rounds pays a bonus and counts as a game won.
export function awardAnimalGameWin(state, date = new Date()) {
  ensureStats(state);
  state.coins += ANIMAL_BONUS_COINS;
  state.stats.gamesWon += 1;
  recordWeekly(state, 'games', date);
  return ANIMAL_BONUS_COINS;
}

// ---------- v16: Feelings Faces ----------
// One round: a short everyday scene plus four pictured feeling options.
// Exactly one option is the feeling that fits the scene; the other
// three are different feelings, so none of them is also a fair answer.
// The skill being practised is emotional vocabulary: naming how a
// moment would make you feel.
export function createFeelingRound(random = Math.random) {
  const entry = FEELING_SCENES[Math.floor(random() * FEELING_SCENES.length)];
  const answer = { id: entry.id, label: entry.label, icon: entry.icon };
  // Three distractor feelings from the other scenes, shuffled.
  const others = FEELING_SCENES.filter((f) => f.id !== entry.id);
  for (let i = others.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const distractors = others.slice(0, 3).map((f) => ({ id: f.id, label: f.label, icon: f.icon }));
  const options = [answer, ...distractors];
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { prompt: entry.scene, options, answerId: answer.id };
}

export function isFeelingPickCorrect(round, itemId) {
  return !!round && typeof round.answerId === 'string' && itemId === round.answerId;
}

// A correct tap earns FEELING_COINS; a wrong tap earns nothing.
// Every tap is counted, so the stats line can show how a child is doing.
export function awardFeelingPick(state, correct) {
  ensureStats(state);
  state.stats.feelingPlayed += 1;
  if (!correct) return 0;
  state.stats.feelingCorrect += 1;
  state.coins += FEELING_COINS;
  return FEELING_COINS;
}

// Finishing all FEELING_ROUNDS rounds pays a bonus and counts as a game won.
export function awardFeelingGameWin(state, date = new Date()) {
  ensureStats(state);
  state.coins += FEELING_BONUS_COINS;
  state.stats.gamesWon += 1;
  recordWeekly(state, 'games', date);
  return FEELING_BONUS_COINS;
}

// ---------- v17: Time Teller ----------
// One round: an analog clock showing o'clock or half past, plus four
// digital time options. Exactly one option matches the hands; the three
// wrong options model the mistakes children make (minutes flipped, the
// next hour, the hour before), so none of them is also a fair answer.
// The skill being practised is reading a clock: the short hand tells the
// hour and the long hand tells the minutes.
export function formatClockTime(hour, minute) {
  return `${hour}:${String(minute).padStart(2, '0')}`;
}

// Where the hands point, in degrees clockwise from 12. The hour hand
// creeps halfway toward the next number at half past, the way a real
// clock moves, so the drawing and the answer always agree.
export function clockHandAngles(hour, minute) {
  return {
    hourAngle: ((hour % 12) + minute / 60) * 30,
    minuteAngle: minute * 6,
  };
}

function clockOption(hour, minute) {
  return { id: formatClockTime(hour, minute), label: formatClockTime(hour, minute), hour, minute };
}

export function createClockRound(random = Math.random) {
  const hour = 1 + Math.floor(random() * 12);
  const minute = random() < 0.5 ? 0 : 30;
  const nextHour = hour === 12 ? 1 : hour + 1;
  const prevHour = hour === 1 ? 12 : hour - 1;
  const options = [
    clockOption(hour, minute),
    clockOption(hour, minute === 0 ? 30 : 0),
    clockOption(nextHour, minute),
    clockOption(prevHour, minute),
  ];
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { hour, minute, options, answerId: formatClockTime(hour, minute) };
}

export function isClockPickCorrect(round, itemId) {
  return !!round && typeof round.answerId === 'string' && itemId === round.answerId;
}

// A correct tap earns CLOCK_COINS; a wrong tap earns nothing.
// Every tap is counted, so the stats line can show how a child is doing.
export function awardClockPick(state, correct) {
  ensureStats(state);
  state.stats.clockPlayed += 1;
  if (!correct) return 0;
  state.stats.clockCorrect += 1;
  state.coins += CLOCK_COINS;
  return CLOCK_COINS;
}

// Finishing all CLOCK_ROUNDS rounds pays a bonus and counts as a game won.
export function awardClockGameWin(state, date = new Date()) {
  ensureStats(state);
  state.coins += CLOCK_BONUS_COINS;
  state.stats.gamesWon += 1;
  recordWeekly(state, 'games', date);
  return CLOCK_BONUS_COINS;
}
