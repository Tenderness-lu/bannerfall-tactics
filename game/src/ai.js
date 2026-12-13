// Enemy AI: each court unit scores every tile it can reach by the best
// strike available from there, then by safety and progress toward the
// heroes. Acolytes mend instead of striking when a friend is bleeding;
// the Bell Brute slams when heroes crowd it. Plans are plain data —
// main.js animates them step by step.

import {
  reachableTiles, attackTilesFrom, forecast, unitAt, tileAt, manhattan,
} from './state.js';
import { ABILITIES } from './config.js';

function heroesOf(state) {
  return state.units.filter((u) => u.alive && u.side === 'hero');
}

function alliesOf(state, unit) {
  return state.units.filter((u) => u.alive && u.side === unit.side);
}

// Expected value of striking `target` from (x, y), with a finishing bonus
// and a preference for soft targets (archers and mages die first).
function strikeValue(state, unit, target, fromX, fromY) {
  const ghost = { ...unit, x: fromX, y: fromY };
  const f = forecast(state, ghost, target);
  let value = (f.hit / 100) * Math.min(f.damage, target.hp);
  if (f.damage >= target.hp) value += 14; // secure the kill
  value += (target.maxHp - target.hp) * 0.12; // finish the wounded
  if (target.classKey === 'archer' || target.classKey === 'mage') value += 2.5;
  if (target.classKey === 'cleric') value += 2;
  // Counterattacks hurt; a kill that eats a counter is worth less.
  if (f.counter && f.damage < target.hp) value -= (f.counter.hit / 100) * f.counter.damage * 0.45;
  return value;
}

function tileSafety(state, unit, x, y) {
  const tile = tileAt(state, x, y);
  let safety = (tile?.def || 0) * 1.4 + (tile?.evade || 0) * 0.05;
  if (tile?.burn) safety -= 6;
  // Standing where three heroes can hit you is worse than cover is good.
  let threats = 0;
  for (const hero of heroesOf(state)) {
    const reach = hero.move + hero.max;
    if (manhattan(hero.x, hero.y, x, y) <= reach) threats++;
  }
  safety -= Math.max(0, threats - 1) * 1.8;
  // Ranged units keep their distance; melee units want contact.
  const nearest = Math.min(...heroesOf(state).map((h) => manhattan(h.x, h.y, x, y)));
  if (unit.min >= 2 && nearest <= 1) safety -= 5;
  return safety;
}

// Plan one enemy activation. Returns one of:
// {type:'heal', path, target} {type:'slam', path} {type:'attack', path, target}
// {type:'move', path} {type:'wait', path:[start]}
export function planEnemyTurn(state, unit) {
  const reach = reachableTiles(state, unit);
  const heroes = heroesOf(state);
  if (!heroes.length) return { type: 'wait', path: [{ x: unit.x, y: unit.y }] };

  // Acolyte: mend the most wounded ally in range of any reachable tile.
  if (unit.ability === 'mend' && unit.cooldown === 0) {
    const ability = ABILITIES.mend;
    let best = null;
    for (const node of reach.values()) {
      for (const ally of alliesOf(state, unit)) {
        if (ally.hp >= ally.maxHp - 4) continue;
        if (manhattan(node.x, node.y, ally.x, ally.y) > ability.max) continue;
        const missing = ally.maxHp - ally.hp;
        const score = missing - node.cost * 0.3;
        if (!best || score > best.score) best = { score, node, target: ally };
      }
    }
    if (best) return { type: 'heal', path: best.node.path, target: best.target };
  }

  // Bell Brute: slam when two or more heroes stand adjacent after moving.
  if (unit.ability === 'slam' && unit.cooldown === 0) {
    let best = null;
    for (const node of reach.values()) {
      const adjacent = heroes.filter((h) => manhattan(node.x, node.y, h.x, h.y) === 1);
      if (adjacent.length >= 2) {
        const score = adjacent.length * 10 - node.cost;
        if (!best || score > best.score) best = { score, node };
      }
    }
    if (best) return { type: 'slam', path: best.node.path };
  }

  // Otherwise: best strike from any reachable tile, else advance.
  let bestAttack = null;
  let bestAdvance = null;
  for (const node of reach.values()) {
    const tiles = attackTilesFrom(state, unit, node.x, node.y);
    for (const hero of heroes) {
      if (!tiles.has(`${hero.x},${hero.y}`)) continue;
      const value = strikeValue(state, unit, hero, node.x, node.y)
        + tileSafety(state, unit, node.x, node.y) * 0.6
        - node.cost * 0.15;
      if (!bestAttack || value > bestAttack.value) {
        bestAttack = { value, node, target: hero };
      }
    }
    const nearest = Math.min(...heroes.map((h) => manhattan(h.x, h.y, node.x, node.y)));
    // Ranged units stop at their preferred band instead of closing in.
    const ideal = unit.min >= 2 ? 3 : 1;
    const advanceScore = -Math.abs(nearest - ideal) * 2.2
      + tileSafety(state, unit, node.x, node.y)
      - node.cost * 0.1
      + state.rng.range(0, 0.6);
    if (!bestAdvance || advanceScore > bestAdvance.score) {
      bestAdvance = { score: advanceScore, node };
    }
  }

  if (bestAttack && bestAttack.value > 0.5) {
    return { type: 'attack', path: bestAttack.node.path, target: bestAttack.target };
  }
  if (bestAdvance && (bestAdvance.node.x !== unit.x || bestAdvance.node.y !== unit.y)) {
    // Only advance if it actually closes distance or finds cover.
    const here = Math.min(...heroes.map((h) => manhattan(h.x, h.y, unit.x, unit.y)));
    const there = Math.min(...heroes.map((h) => manhattan(h.x, h.y, bestAdvance.node.x, bestAdvance.node.y)));
    if (there < here || bestAdvance.score > 2) {
      return { type: 'move', path: bestAdvance.node.path };
    }
  }
  return { type: 'wait', path: [{ x: unit.x, y: unit.y }] };
}

// Where a hero could be struck from next round — used for the danger
// overlay toggle (key D) so positioning decisions are informed.
export function dangerTiles(state) {
  const danger = new Set();
  for (const enemy of state.units) {
    if (!enemy.alive || enemy.side !== 'enemy') continue;
    const reach = reachableTiles(state, enemy);
    for (const node of reach.values()) {
      for (const key of attackTilesFrom(state, enemy, node.x, node.y)) danger.add(key);
    }
  }
  return danger;
}

export { unitAt };
