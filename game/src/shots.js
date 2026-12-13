// Screenshot staging (?shot=cover|title|forecast|ember&seed=…): builds
// exact board states so the four marketing screenshots are real renders of
// the game's own code, frozen mid-moment. Also handy for debugging.

import {
  newBattle, reachableTiles, attackTilesFrom, abilityTiles, blastTiles, forecast,
} from './state.js';

function place(state, classKey, x, y, hp = null, occurrence = 0) {
  const matches = state.units.filter((u) => u.classKey === classKey);
  const unit = matches[occurrence];
  if (!unit) return null;
  unit.x = x;
  unit.y = y;
  if (hp != null) unit.hp = hp;
  unit.acted = false;
  unit.moved = false;
  unit.fade = 1;
  return unit;
}

function setOrder(state, classKeys) {
  const used = new Set();
  const ids = [];
  for (const key of classKeys) {
    const unit = state.units.find((u) => u.classKey === key && u.alive && !used.has(u.id));
    if (unit) {
      used.add(unit.id);
      ids.push(unit.id);
    }
  }
  for (const unit of state.units) {
    if (unit.alive && !used.has(unit.id)) ids.push(unit.id);
  }
  state.order = ids;
  state.turnIndex = 0;
}

function stageBattle(G, mapIndex, round) {
  G.state = newBattle(mapIndex, 'standard', G.seed);
  G.state.round = round;
  G.screen = 'battle';
  G.ui.busy = false;
  G.ui.mode = 'idle';
  G.ui.dangerOn = false;
  G.ui.floaters = [];
  G.ui.particles = [];
  G.ui.projectiles = [];
  G.ui.banner = null;
  return G.state;
}

function showRanges(G, unit) {
  G.ui.inspect = unit;
  G.ui.reach = reachableTiles(G.state, unit);
  G.ui.attackSet = attackTilesFrom(G.state, unit);
}

export function applyShot(G, name) {
  if (name === 'title') {
    G.unlocked = 2;
    G.screen = 'title';
    G.state = newBattle(0, 'standard', G.seed);
    return;
  }

  if (name === 'forecast') {
    const s = stageBattle(G, 0, 2);
    const archer = place(s, 'archer', 4, 3, 18);
    place(s, 'knight', 5, 4, 29);
    place(s, 'rogue', 6, 3, 24);
    place(s, 'mage', 3, 5, 20);
    place(s, 'cleric', 3, 6, 21);
    const cultist = place(s, 'cultist', 7, 3, 13, 0);
    place(s, 'stinger', 8, 4, 17);
    place(s, 'husk', 8, 2, 20, 0);
    place(s, 'husk', 9, 6, 14, 1);
    place(s, 'cultist', 10, 5, 18, 1);
    place(s, 'acolyte', 11, 4, 19);
    place(s, 'husk', 8, 7, 20, 2);
    setOrder(s, ['archer', 'stinger', 'rogue', 'cultist', 'cleric', 'mage', 'husk', 'knight']);
    showRanges(G, archer);
    G.ui.mode = 'forecast';
    G.ui.forecast = { attacker: archer, defender: cultist, f: forecast(s, archer, cultist) };
    G.ui.inspect = cultist;
    G.ui.hover = { x: 7, y: 3 };
    s.log = [
      'Pell Quicksilver hits Stinger for 8.',
      'Ser Brannoc raises the Shield Wall (3 guarded).',
      'Wren Hallow takes aim at the Tide Cultist…',
    ];
    G.ui.hint = 'Confirm the strike, or cancel and choose again.';
    return;
  }

  if (name === 'ember') {
    const s = stageBattle(G, 1, 4);
    const mage = place(s, 'mage', 6, 4, 15);
    place(s, 'knight', 6, 3, 24);
    place(s, 'archer', 4, 2, 19);
    place(s, 'cleric', 5, 5, 24);
    place(s, 'rogue', 7, 5, 17);
    place(s, 'brute', 9, 4, 38);
    place(s, 'husk', 8, 4, 16, 0);
    place(s, 'cultist', 8, 3, 12, 0);
    place(s, 'stinger', 8, 6, 11);
    place(s, 'husk', 9, 7, 20, 1);
    place(s, 'cultist', 10, 6, 18, 1);
    place(s, 'acolyte', 11, 5, 19);
    setOrder(s, ['mage', 'stinger', 'rogue', 'cultist', 'cleric', 'archer', 'brute', 'knight']);
    showRanges(G, mage);
    G.ui.mode = 'ability';
    G.ui.abilitySet = abilityTiles(s, mage);
    G.ui.hover = { x: 8, y: 4 };
    G.ui.blastPreview = blastTiles(8, 4, 1);
    G.ui.floaters = [
      { x: 26 + 8 * 66 + 33, y: 74 + 4 * 66 + 6, str: '-11', color: '#ffd977', size: 26, life: 1, maxLife: 1.15 },
      { x: 26 + 7 * 66 + 33, y: 74 + 5 * 66 + 6, str: 'MISS', color: '#a9b4c4', size: 19, life: 1, maxLife: 1.15 },
    ];
    s.log = [
      'The Bell Brute slams the drowned bell!',
      'Pell Quicksilver hits Stinger for 6.',
      'Odile Vane gathers cinders over the ford…',
    ];
    G.ui.hint = 'Cinderfall: call down cinders on a cross of tiles (range 1–3) for 125% damage.  (Esc to cancel)';
    return;
  }

  // Default: the cover — mid-battle on the causeway, knight to act with
  // move range, attack reach, a path preview and the court arrayed east.
  const s = stageBattle(G, 0, 3);
  const knight = place(s, 'knight', 6, 4, 27);
  knight.guard = 3;
  place(s, 'rogue', 6, 3, 19);
  place(s, 'archer', 3, 3, 22);
  place(s, 'mage', 3, 5, 16);
  place(s, 'cleric', 4, 6, 24);
  place(s, 'stinger', 7, 4, 12);
  place(s, 'husk', 8, 3, 15, 0);
  place(s, 'cultist', 9, 3, 18, 0);
  place(s, 'husk', 8, 6, 20, 1);
  place(s, 'cultist', 10, 5, 11, 1);
  place(s, 'acolyte', 11, 4, 19);
  place(s, 'husk', 9, 7, 20, 2);
  setOrder(s, ['knight', 'rogue', 'stinger', 'archer', 'cultist', 'cleric', 'mage', 'husk']);
  showRanges(G, knight);
  const dest = G.ui.reach.get('7,3');
  if (dest) {
    G.ui.pathPreview = dest.path;
    G.ui.pathCost = dest.cost;
    G.ui.hover = { x: 7, y: 3 };
  }
  s.log = [
    'Wren Hallow hits Husk for 7.',
    'Tide Cultist hexes Odile Vane for 8.',
    'Ser Brannoc holds the causeway, shield raised.',
  ];
  G.ui.hint = 'Ser Brannoc to act — blue tiles move, red tiles strike. Q: Shield Wall.';
}
