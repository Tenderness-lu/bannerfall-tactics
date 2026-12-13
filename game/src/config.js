// Bannerfall — static game data: terrain, unit classes, abilities and the
// three campaign maps. Everything the rules need that never changes at run
// time lives here; state.js turns it into a living battle.

export const COLS = 12;
export const ROWS = 9;

// Board geometry on the 1280x800 logical canvas. The right rail holds the
// turn order, the selected unit card and the forecast panel.
export const BOARD = { x: 26, y: 74, tile: 66 };
BOARD.w = COLS * BOARD.tile;
BOARD.h = ROWS * BOARD.tile;
export const RAIL = { x: BOARD.x + BOARD.w + 18, w: 1280 - (BOARD.x + BOARD.w + 18) - 22 };

// Terrain: move = movement points to enter, def = damage soaked,
// evade = hit chance subtracted from attackers, rangeBonus extends the
// attack range of a unit standing here (hills), heal restores HP at the
// start of the unit's activation (the old shrine stones).
export const TERRAIN = {
  '.': { name: 'Flagstones', move: 1, def: 0, evade: 0, blurb: 'Open ground. No cover.' },
  ',': { name: 'Mossy Court', move: 1, def: 0, evade: 5, blurb: 'Slick moss. +5 evade.' },
  F: { name: 'Drowned Pines', move: 2, def: 2, evade: 15, blurb: 'Move cost 2. +2 defence, +15 evade.' },
  H: { name: 'Broken Steps', move: 2, def: 1, evade: 10, rangeBonus: 1, blurb: 'Move cost 2. +1 range, +1 defence, +10 evade.' },
  R: { name: 'Sunken Ruins', move: 1, def: 3, evade: 10, blurb: 'Fallen columns. +3 defence, +10 evade.' },
  '~': { name: 'Black Water', move: 99, def: 0, evade: 0, impassable: true, blurb: 'Impassable. The court drowned here.' },
  B: { name: 'Causeway', move: 1, def: 0, evade: 0, blurb: 'A stone causeway over the water.' },
  M: { name: 'Silt Marsh', move: 3, def: 0, evade: 10, blurb: 'Move cost 3. +10 evade, no cover.' },
  S: { name: 'Shrine Stone', move: 1, def: 2, evade: 0, heal: 4, blurb: 'Heals 4 HP each activation. +2 defence.' },
  L: { name: 'Ember Crack', move: 1, def: 0, evade: 0, burn: 3, blurb: 'Hot ground: 3 damage when you end a move here.' },
};

// Abilities: kind decides targeting. 'self' fires at once, 'aoe' paints a
// blast on a chosen tile, 'ally' picks a friendly unit, 'dash' teleports.
export const ABILITIES = {
  shieldwall: {
    name: 'Shield Wall', kind: 'self', cooldown: 3, icon: 'shield',
    text: 'You and adjacent allies gain +3 defence until the round ends.',
  },
  volley: {
    name: 'Sky Volley', kind: 'aoe', cooldown: 3, icon: 'arrows', min: 2, max: 4, radius: 1, power: 0.75,
    text: 'Rain arrows on a cross of tiles (range 2–4) for 75% damage.',
  },
  cinderfall: {
    name: 'Cinderfall', kind: 'aoe', cooldown: 4, icon: 'flame', min: 1, max: 3, radius: 1, power: 1.25,
    text: 'Call down cinders on a cross of tiles (range 1–3) for 125% damage.',
  },
  mend: {
    name: 'Mend', kind: 'ally', cooldown: 2, icon: 'cross', min: 0, max: 3, heal: 14,
    text: 'Restore 14 HP to an ally within 3 tiles.',
  },
  shadowstep: {
    name: 'Shadowstep', kind: 'dash', cooldown: 3, icon: 'moon', max: 4,
    text: 'Slip through shadow to any tile within 4. You may still attack.',
  },
  slam: {
    name: 'Court Slam', kind: 'aoe', cooldown: 3, icon: 'fist', min: 0, max: 0, radius: 1, power: 0.8,
    text: 'Slam the ground: every adjacent tile takes 80% damage.',
  },
};

// Unit classes. Heroes first, then the Sunken Court. `weapon` names the
// basic attack; range is Manhattan distance, min..max.
export const CLASSES = {
  knight: {
    side: 'hero', title: 'Knight', name: 'Ser Brannoc', hp: 34, move: 4, atk: 11, def: 5,
    skill: 8, speed: 5, min: 1, max: 1, weapon: 'Oathblade', ability: 'shieldwall',
    color: '#d9a441', dark: '#7a5514', accent: '#f4e3b2',
    blurb: 'A wall with a sword. Holds the causeway so others do not have to.',
  },
  archer: {
    side: 'hero', title: 'Archer', name: 'Wren Hallow', hp: 22, move: 5, atk: 10, def: 2,
    skill: 12, speed: 9, min: 2, max: 3, weapon: 'Yew Longbow', ability: 'volley',
    color: '#4fae62', dark: '#245c33', accent: '#d8f3c8',
    blurb: 'Deadly at two or three tiles. Useless with an enemy in her face.',
  },
  mage: {
    side: 'hero', title: 'Mage', name: 'Odile Vane', hp: 20, move: 4, atk: 13, def: 1,
    skill: 10, speed: 6, min: 1, max: 2, weapon: 'Cinder Bolt', ability: 'cinderfall',
    color: '#9a5fd0', dark: '#4c2a72', accent: '#ecd9ff',
    blurb: 'Glass cannon of the banner. Keep her behind Brannoc.',
  },
  cleric: {
    side: 'hero', title: 'Cleric', name: 'Mother Sefa', hp: 24, move: 4, atk: 8, def: 3,
    skill: 9, speed: 7, min: 1, max: 2, weapon: 'Dawn Smite', ability: 'mend',
    color: '#e8e3d3', dark: '#8a7f5c', accent: '#ffd977',
    blurb: 'Mends wounds and smites husks with the same steady hand.',
  },
  rogue: {
    side: 'hero', title: 'Rogue', name: 'Pell Quicksilver', hp: 24, move: 6, atk: 10, def: 2,
    skill: 13, speed: 11, min: 1, max: 1, weapon: 'Twin Fangs', ability: 'shadowstep',
    color: '#3fa7b8', dark: '#1d5561', accent: '#c8f2f7',
    blurb: 'Fastest blade on the field. Strikes first, explains later.',
  },
  husk: {
    side: 'enemy', title: 'Drowned Husk', name: 'Husk', hp: 20, move: 4, atk: 9, def: 2,
    skill: 6, speed: 4, min: 1, max: 1, weapon: 'Rust Hook', ability: null,
    color: '#5d7a6a', dark: '#2c4036', accent: '#b9d6c2',
    blurb: 'A courtier who never left the water.',
  },
  stinger: {
    side: 'enemy', title: 'Reed Stinger', name: 'Stinger', hp: 17, move: 6, atk: 9, def: 1,
    skill: 10, speed: 10, min: 1, max: 1, weapon: 'Reed Knife', ability: null,
    color: '#b8a13f', dark: '#66581c', accent: '#f7ecc0',
    blurb: 'Quick, spiteful, and fond of your archer.',
  },
  cultist: {
    side: 'enemy', title: 'Tide Cultist', name: 'Cultist', hp: 18, move: 4, atk: 11, def: 1,
    skill: 9, speed: 6, min: 1, max: 3, weapon: 'Tide Hex', ability: null,
    color: '#4a5fa5', dark: '#26325e', accent: '#c3d2ff',
    blurb: 'Chants the water higher, one hex at a time.',
  },
  acolyte: {
    side: 'enemy', title: 'Pale Acolyte', name: 'Acolyte', hp: 19, move: 4, atk: 7, def: 2,
    skill: 8, speed: 7, min: 1, max: 2, weapon: 'Pale Brand', ability: 'mend',
    color: '#cfd6dd', dark: '#6d7885', accent: '#ffffff',
    blurb: 'Stitches the court back together. Kill her early.',
  },
  brute: {
    side: 'enemy', title: 'The Bell Brute', name: 'Bell Brute', hp: 46, move: 3, atk: 14, def: 4,
    skill: 7, speed: 3, min: 1, max: 1, weapon: 'Drowned Bell', ability: 'slam', boss: true,
    color: '#a5453f', dark: '#5c211d', accent: '#ffc9b0',
    blurb: 'It rings when it walks. The court answers.',
  },
};

export const HERO_ORDER = ['knight', 'archer', 'mage', 'cleric', 'rogue'];

// Campaign maps. Rows are 12 wide, 9 tall. heroes/enemies list class keys
// with start tiles; enemy names get roman numerals when a class repeats.
export const MAPS = [
  {
    id: 'court',
    name: 'I. The Sunken Court',
    objective: 'Rout the Sunken Court — defeat every enemy.',
    intro: 'The causeway is the only dry road in. Hold it, then take the ruins.',
    theme: { sky: '#16202b', plain: '#5d7350', plainAlt: '#546a48', water: '#1d4e5e', waterHi: '#2e7d94', stone: '#8d8a7c', glow: '#ffd977' },
    grid: [
      'FF..,~~..R..',
      'F....~~.RR.H',
      '....F~~...H.',
      '..,F.BB..F..',
      '....FBB.RR.S',
      '..,,.~~..R..',
      '.F...~~F....',
      'FF.H.~~..H.F',
      '....M~~..,FF',
    ],
    heroes: [
      ['knight', 3, 4], ['archer', 1, 3], ['mage', 1, 5], ['cleric', 2, 6], ['rogue', 3, 2],
    ],
    enemies: [
      ['husk', 8, 2], ['husk', 9, 6], ['stinger', 7, 4], ['cultist', 10, 3],
      ['cultist', 10, 5], ['acolyte', 11, 4], ['husk', 8, 7],
    ],
  },
  {
    id: 'ember',
    name: 'II. The Ember Ford',
    objective: 'Cross the ford and break the Bell Brute’s guard.',
    intro: 'Cracked earth, hot underfoot. The Brute waits on the far bank.',
    theme: { sky: '#241612', plain: '#7a5b3d', plainAlt: '#6f5236', water: '#7a2e16', waterHi: '#c25a24', stone: '#9a7d63', glow: '#ffb36b' },
    grid: [
      '..H..~~..F..',
      '.FF..~~.RR..',
      '....L~~...H.',
      '..,.LBB..F..',
      '.H...BB.RR..',
      '....L~~..S..',
      '.F.L.~~F....',
      '..H..~~..H.F',
      '....M~~..,..',
    ],
    heroes: [
      ['knight', 3, 4], ['archer', 1, 2], ['mage', 1, 6], ['cleric', 2, 5], ['rogue', 3, 3],
    ],
    enemies: [
      ['stinger', 7, 2], ['husk', 8, 5], ['cultist', 10, 2], ['husk', 9, 7],
      ['acolyte', 11, 5], ['cultist', 10, 6], ['brute', 9, 4],
    ],
  },
  {
    id: 'throne',
    name: 'III. The Drowned Throne',
    objective: 'End the court. Defeat the Bell Brute and its choir.',
    intro: 'Every column remembers a name. Make sure yours is the last one standing.',
    theme: { sky: '#101827', plain: '#4d5d73', plainAlt: '#44546a', water: '#173a5e', waterHi: '#2b6ea8', stone: '#93a0b4', glow: '#bcd8ff' },
    grid: [
      'R..F....F..R',
      '.RR..~~..RR.',
      '....H~~H....',
      '.F...BB...F.',
      '..R..SS..R..',
      '.F...BB...F.',
      '....H~~H....',
      '.RR..~~..RR.',
      'R..F....F..R',
    ],
    heroes: [
      ['knight', 4, 4], ['archer', 2, 3], ['mage', 2, 5], ['cleric', 3, 6], ['rogue', 4, 2],
    ],
    enemies: [
      ['cultist', 9, 2], ['cultist', 9, 6], ['stinger', 8, 4], ['husk', 7, 1],
      ['husk', 7, 7], ['acolyte', 10, 4], ['brute', 9, 4], ['stinger', 10, 7],
    ],
  },
];

export const DIFFICULTIES = [
  { id: 'story', name: 'Story', hpMul: 0.85, atkMul: 0.85, blurb: 'A gentler court.' },
  { id: 'standard', name: 'Standard', hpMul: 1, atkMul: 1, blurb: 'The intended fight.' },
  { id: 'hard', name: 'Hard', hpMul: 1.2, atkMul: 1.15, blurb: 'The water is hungry.' },
];

export const PALETTE = {
  ink: '#141a24',
  panel: 'rgba(18,24,36,0.92)',
  panelEdge: '#c9a44f',
  parchment: '#f2e6c8',
  muted: '#a9b4c4',
  moveBlue: 'rgba(64,140,255,0.42)',
  moveEdge: '#7db4ff',
  dangerRed: 'rgba(255,70,60,0.40)',
  dangerEdge: '#ff8a7a',
  healGreen: 'rgba(90,220,140,0.42)',
  gold: '#ffd977',
};
