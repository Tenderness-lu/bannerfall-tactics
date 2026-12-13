// Battle state and rules: initiative order, Dijkstra movement with terrain
// costs, attack ranges, combat forecasts and resolution. No drawing here —
// render.js reads this state, input.js and ai.js change it through main.js.

import { COLS, ROWS, TERRAIN, CLASSES, ABILITIES, MAPS, DIFFICULTIES } from './config.js';
import { makeRng } from './random.js';

let nextId = 1;

export function makeUnit(classKey, x, y, difficulty, nameSuffix = '') {
  const c = CLASSES[classKey];
  const enemy = c.side === 'enemy';
  const hp = Math.round(c.hp * (enemy ? difficulty.hpMul : 1));
  return {
    id: nextId++,
    classKey,
    side: c.side,
    title: c.title,
    name: c.name + nameSuffix,
    x, y,
    hp, maxHp: hp,
    move: c.move,
    atk: Math.round(c.atk * (enemy ? difficulty.atkMul : 1)),
    def: c.def,
    skill: c.skill,
    speed: c.speed,
    min: c.min, max: c.max,
    weapon: c.weapon,
    ability: c.ability,
    cooldown: 0,
    guard: 0, // bonus defence from Shield Wall, cleared each round
    acted: false,
    moved: false,
    alive: true,
    // Animation-only fields (render.js): pixel offset, flash, fade.
    px: 0, py: 0, flash: 0, fade: 1, bobSeed: (x * 7 + y * 13) % 10,
  };
}

const ROMAN = ['', ' II', ' III', ' IV', ' V'];

export function newBattle(mapIndex, difficultyId, seed, carryHp = null) {
  const map = MAPS[mapIndex];
  const difficulty = DIFFICULTIES.find((d) => d.id === difficultyId) || DIFFICULTIES[1];
  const units = [];
  for (const [key, x, y] of map.heroes) {
    const u = makeUnit(key, x, y, difficulty);
    if (carryHp && carryHp[key] != null) u.hp = Math.max(1, Math.min(u.maxHp, carryHp[key]));
    units.push(u);
  }
  const seen = {};
  for (const [key, x, y] of map.enemies) {
    seen[key] = (seen[key] || 0) + 1;
    const suffix = map.enemies.filter(([k]) => k === key).length > 1 ? ROMAN[seen[key] - 1] : '';
    units.push(makeUnit(key, x, y, difficulty, suffix));
  }
  const state = {
    mapIndex, map, difficulty, units,
    round: 1,
    order: [],
    turnIndex: 0,
    log: [`${map.name} — ${map.objective}`],
    kills: 0,
    heroesDown: 0,
    over: null, // 'victory' | 'defeat'
    rng: makeRng(seed),
    seed,
  };
  rollInitiative(state);
  return state;
}

// Initiative: fastest first; ties broken by the battle RNG so the order is
// stable for a given seed but not identical every map.
export function rollInitiative(state) {
  const living = state.units.filter((u) => u.alive);
  state.order = living
    .map((u) => ({ id: u.id, roll: u.speed * 10 + state.rng.int(0, 9) }))
    .sort((a, b) => b.roll - a.roll)
    .map((e) => e.id);
  state.turnIndex = 0;
  for (const u of state.units) { u.acted = false; u.moved = false; u.guard = 0; }
}

export function unitById(state, id) {
  return state.units.find((u) => u.id === id) || null;
}

export function currentUnit(state) {
  while (state.turnIndex < state.order.length) {
    const u = unitById(state, state.order[state.turnIndex]);
    if (u && u.alive && !u.acted) return u;
    state.turnIndex++;
  }
  return null;
}

// Upcoming activations, current first — this is what the turn-order rail
// draws. Wraps into next round's likely order (same speeds, marked dim).
export function upcomingOrder(state, count = 9) {
  const out = [];
  for (let i = state.turnIndex; i < state.order.length && out.length < count; i++) {
    const u = unitById(state, state.order[i]);
    if (u && u.alive && !u.acted) out.push({ unit: u, nextRound: false });
  }
  if (out.length < count) {
    const rest = state.units.filter((u) => u.alive).sort((a, b) => b.speed - a.speed);
    for (const u of rest) {
      if (out.length >= count) break;
      out.push({ unit: u, nextRound: true });
    }
  }
  return out;
}

export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[state.map.grid[y][x]];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

// Dijkstra over the grid with terrain entry costs. Enemy-occupied tiles
// block passage entirely; allied tiles may be passed through but not
// stopped on. Returns a Map keyed "x,y" -> {x, y, cost, path:[{x,y}...]}.
export function reachableTiles(state, unit) {
  const startKey = `${unit.x},${unit.y}`;
  const best = new Map([[startKey, { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] }]]);
  const queue = [best.get(startKey)];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const tile = tileAt(state, nx, ny);
      if (!tile || tile.impassable) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + tile.move;
      if (cost > unit.move) continue;
      const key = `${nx},${ny}`;
      const prev = best.get(key);
      if (prev && prev.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
      best.set(key, node);
      queue.push(node);
    }
  }
  // Cannot end a move on an occupied tile (allied or otherwise).
  for (const [key, node] of [...best]) {
    if (key === startKey) continue;
    if (unitAt(state, node.x, node.y)) best.delete(key);
  }
  return best;
}

// Tiles a unit could strike from a given position, honouring the hill
// range bonus. Returns a Set of "x,y".
export function attackTilesFrom(state, unit, fromX = unit.x, fromY = unit.y) {
  const bonus = tileAt(state, fromX, fromY)?.rangeBonus || 0;
  const max = unit.max + bonus;
  const out = new Set();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = manhattan(fromX, fromY, x, y);
      if (d >= unit.min && d <= max) out.add(`${x},${y}`);
    }
  }
  return out;
}

export function inRange(state, attacker, target, fromX = attacker.x, fromY = attacker.y) {
  const bonus = tileAt(state, fromX, fromY)?.rangeBonus || 0;
  const d = manhattan(fromX, fromY, target.x, target.y);
  return d >= attacker.min && d <= attacker.max + bonus;
}

// The forecast panel's numbers: hit chance, damage if it lands, crit
// chance, and what the defender would do back. Pure — no RNG consumed.
export function forecast(state, attacker, defender, power = 1) {
  const defTile = tileAt(state, defender.x, defender.y);
  const atkTile = tileAt(state, attacker.x, attacker.y);
  let hit = 82 + (attacker.skill - defender.skill) * 2 - (defTile?.evade || 0);
  if (atkTile?.rangeBonus) hit += 8; // high ground steadies the shot
  hit = Math.max(35, Math.min(98, hit));
  const damage = Math.max(1, Math.round(attacker.atk * power) - defender.def - defender.guard - (defTile?.def || 0));
  const crit = Math.max(0, Math.min(30, 5 + (attacker.skill - defender.skill)));
  let counter = null;
  if (defender.alive && inRange(state, defender, attacker)) {
    const back = forecastNoCounter(state, defender, attacker);
    counter = { hit: back.hit, damage: back.damage, crit: back.crit };
  }
  return { hit, damage, crit, counter, kills: damage >= defender.hp };
}

function forecastNoCounter(state, attacker, defender) {
  const defTile = tileAt(state, defender.x, defender.y);
  const atkTile = tileAt(state, attacker.x, attacker.y);
  let hit = 82 + (attacker.skill - defender.skill) * 2 - (defTile?.evade || 0);
  if (atkTile?.rangeBonus) hit += 8;
  hit = Math.max(35, Math.min(98, hit));
  const damage = Math.max(1, attacker.atk - defender.def - defender.guard - (defTile?.def || 0));
  const crit = Math.max(0, Math.min(30, 5 + (attacker.skill - defender.skill)));
  return { hit, damage, crit };
}

// Resolve one strike. Returns an event describing what happened so main.js
// can animate it: {attacker, defender, hit, crit, damage, died, why}.
export function resolveStrike(state, attacker, defender, power = 1) {
  const f = forecast(state, attacker, defender, power);
  const hit = state.rng.chance(f.hit);
  const crit = hit && state.rng.chance(f.crit);
  let damage = 0;
  if (hit) {
    damage = crit ? Math.round(f.damage * 1.6) : f.damage;
    defender.hp -= damage;
    defender.flash = 1;
  }
  const died = hit && defender.hp <= 0;
  if (died) killUnit(state, defender);
  const defTile = tileAt(state, defender.x, defender.y);
  const why = !hit
    ? (defTile && defTile.evade >= 15 ? `lost in the ${defTile.name.toLowerCase()}` : 'wide of the mark')
    : crit ? 'a telling blow' : '';
  return { attacker, defender, hit, crit, damage, died, why, forecast: f };
}

export function killUnit(state, unit) {
  unit.hp = 0;
  unit.alive = false;
  if (unit.side === 'enemy') state.kills++;
  else state.heroesDown++;
  pushLog(state, `${unit.name} falls.`);
}

export function healUnit(state, target, amount) {
  const before = target.hp;
  target.hp = Math.min(target.maxHp, target.hp + amount);
  return target.hp - before;
}

export function pushLog(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function enemiesLeft(state) {
  return state.units.filter((u) => u.alive && u.side === 'enemy').length;
}

export function heroesLeft(state) {
  return state.units.filter((u) => u.alive && u.side === 'hero').length;
}

export function checkBattleEnd(state) {
  if (state.over) return state.over;
  if (enemiesLeft(state) === 0) state.over = 'victory';
  else if (heroesLeft(state) === 0) state.over = 'defeat';
  return state.over;
}

// Start-of-activation upkeep: cooldown ticks down, shrine stones heal.
export function beginActivation(state, unit) {
  if (unit.cooldown > 0) unit.cooldown--;
  const tile = tileAt(state, unit.x, unit.y);
  if (tile?.heal && unit.hp < unit.maxHp) {
    const healed = healUnit(state, unit, tile.heal);
    if (healed > 0) pushLog(state, `${unit.name} rests on the shrine stone (+${healed} HP).`);
    return healed;
  }
  return 0;
}

// Ability targeting helpers shared by input, AI and rendering.
export function abilityTiles(state, unit) {
  const ability = ABILITIES[unit.ability];
  if (!ability) return new Set();
  const out = new Set();
  if (ability.kind === 'aoe') {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const d = manhattan(unit.x, unit.y, x, y);
        if (d >= ability.min && d <= ability.max) out.add(`${x},${y}`);
      }
    }
  } else if (ability.kind === 'ally') {
    for (const u of state.units) {
      if (u.alive && u.side === unit.side && manhattan(unit.x, unit.y, u.x, u.y) <= ability.max) {
        out.add(`${u.x},${u.y}`);
      }
    }
  } else if (ability.kind === 'dash') {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const tile = tileAt(state, x, y);
        if (!tile || tile.impassable || unitAt(state, x, y)) continue;
        if (manhattan(unit.x, unit.y, x, y) <= ability.max) out.add(`${x},${y}`);
      }
    }
  }
  return out;
}

// Cross-shaped blast footprint (centre + orthogonal neighbours).
export function blastTiles(cx, cy, radius = 1) {
  const out = [{ x: cx, y: cy }];
  for (let r = 1; r <= radius; r++) {
    out.push({ x: cx + r, y: cy }, { x: cx - r, y: cy }, { x: cx, y: cy + r }, { x: cx, y: cy - r });
  }
  return out.filter((t) => t.x >= 0 && t.y >= 0 && t.x < COLS && t.y < ROWS);
}

export function ratingFor(state) {
  if (state.over !== 'victory') return 0;
  let stars = 1;
  if (state.heroesDown === 0) stars++;
  if (state.round <= 7) stars++;
  return stars;
}
