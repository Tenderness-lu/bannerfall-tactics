// Bannerfall — The Sunken Court. Entry point and battle director:
// owns the game object, the animation queue, turn flow, player actions,
// enemy activations and the render loop.

import { BOARD, COLS, ROWS, ABILITIES, MAPS } from './config.js';
import {
  newBattle, currentUnit, reachableTiles, attackTilesFrom, abilityTiles,
  blastTiles, forecast, resolveStrike, healUnit, unitAt, tileAt, pushLog,
  checkBattleEnd, beginActivation, rollInitiative, inRange, killUnit,
} from './state.js';
import { planEnemyTurn, dangerTiles } from './ai.js';
import { drawBattle, tileCenter } from './render.js';
import { drawTitle, drawHelp, drawPause, drawEnd } from './screens.js';
import { attachInput } from './input.js';
import { initAudio, setMuted, sfx } from './audio.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261213;
const shotName = params.get('shot');

function loadSave() {
  try {
    return JSON.parse(localStorage.getItem('bannerfall-save') || '{}');
  } catch {
    return {};
  }
}
const save = loadSave();

const G = {
  screen: 'title',
  prevScreen: 'battle',
  mapIndex: 0,
  difficulty: 'standard',
  unlocked: Math.min(MAPS.length - 1, save.unlocked || 0),
  muted: !!save.muted,
  seed,
  frozen: !!shotName,
  time: 0,
  buttons: [],
  state: newBattle(0, 'standard', seed),
  ui: {
    mouse: { x: -10, y: -10 },
    hover: null,
    cursor: { x: 3, y: 4 },
    cursorVisible: false,
    mode: 'idle', // idle | moved | ability | forecast
    reach: null,
    attackSet: null,
    abilitySet: null,
    blastPreview: null,
    pathPreview: null,
    pathCost: null,
    forecast: null,
    inspect: null,
    busy: false,
    canUndo: false,
    preMove: null,
    dangerOn: false,
    dangerSet: null,
    hint: '',
    banner: null,
    floaters: [],
    particles: [],
    projectiles: [],
  },
};
setMuted(G.muted);

function persist() {
  try {
    localStorage.setItem('bannerfall-save', JSON.stringify({ unlocked: G.unlocked, muted: G.muted }));
  } catch { /* private mode: play on without saving */ }
}

// ------------------------------------------------------------- animation
const sleep = (ms) => new Promise((resolve) => {
  if (G.frozen) { resolve(); return; }
  setTimeout(resolve, ms);
});

function floater(x, y, str, color = '#ffffff', size = 24) {
  const { cx, cy } = tileCenter(x, y);
  G.ui.floaters.push({ x: cx, y: cy - 34, str, color, size, life: 1.15, maxLife: 1.15 });
}

function burst(x, y, color, count = 14, speed = 90) {
  const { cx, cy } = tileCenter(x, y);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const v = speed * (0.4 + Math.random() * 0.8);
    G.ui.particles.push({
      x: cx, y: cy - 8,
      vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 50,
      r: 2 + Math.random() * 3, color,
      life: 0.55 + Math.random() * 0.4, maxLife: 0.9,
    });
  }
}

function banner(text, sub = '', dur = 1.6) {
  G.ui.banner = { text, sub, at: G.time, dur };
  setTimeout(() => { if (G.ui.banner?.text === text) G.ui.banner = null; }, dur * 1000);
}

async function animateMove(unit, path) {
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1];
    const to = path[i];
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      unit.px = (to.x - from.x) * BOARD.tile * (s / steps - 1);
      unit.py = (to.y - from.y) * BOARD.tile * (s / steps - 1) - Math.sin((s / steps) * Math.PI) * 5;
      await sleep(18);
    }
    unit.x = to.x;
    unit.y = to.y;
    unit.px = 0;
    unit.py = 0;
    sfx.step();
  }
}

async function lunge(attacker, defender) {
  const dx = Math.sign(defender.x - attacker.x) * 16;
  const dy = Math.sign(defender.y - attacker.y) * 10;
  for (let s = 1; s <= 4; s++) {
    attacker.px = dx * (s / 4);
    attacker.py = dy * (s / 4);
    await sleep(22);
  }
  await sleep(60);
  for (let s = 3; s >= 0; s--) {
    attacker.px = dx * (s / 4);
    attacker.py = dy * (s / 4);
    await sleep(22);
  }
  attacker.px = 0;
  attacker.py = 0;
}

async function fireProjectile(attacker, defender, color, arc = 46) {
  const a = tileCenter(attacker.x, attacker.y);
  const b = tileCenter(defender.x, defender.y);
  const proj = {
    x0: a.cx, y0: a.cy - 18, x1: b.cx, y1: b.cy - 14,
    t: 0, dur: 0.34, arc, color,
  };
  G.ui.projectiles.push(proj);
  await sleep(360);
  G.ui.projectiles = G.ui.projectiles.filter((p) => p !== proj);
}

const RANGED = new Set(['archer', 'mage', 'cleric', 'cultist', 'acolyte']);

function strikeSound(unit) {
  if (unit.classKey === 'archer') sfx.bow();
  else if (RANGED.has(unit.classKey)) sfx.magic();
  else sfx.swing();
}

async function presentStrike(event) {
  const { attacker, defender } = event;
  if (event.hit) {
    if (event.crit) sfx.crit();
    else sfx.hit();
    floater(defender.x, defender.y,
      event.crit ? `${event.damage} CRIT!` : `${event.damage}`,
      event.crit ? '#ffd977' : defender.side === 'hero' ? '#ff9a8a' : '#ffffff',
      event.crit ? 30 : 25);
    burst(defender.x, defender.y, event.crit ? '#ffd977' : '#e8e2cc', event.crit ? 22 : 12);
    pushLog(G.state, `${attacker.name} hits ${defender.name} for ${event.damage}${event.crit ? ' (crit!)' : ''}.`);
  } else {
    sfx.miss();
    floater(defender.x, defender.y, 'MISS', '#a9b4c4', 20);
    pushLog(G.state, `${attacker.name} misses ${defender.name} — ${event.why}.`);
  }
  if (event.died) {
    sfx.death();
    burst(defender.x, defender.y, defender.side === 'hero' ? '#ffd977' : '#9fd0ff', 26, 120);
    await sleep(420);
    defender.fade = 0;
  } else {
    await sleep(300);
  }
  defender.flash = 0;
}

// One basic attack plus the defender's counterattack, fully presented.
async function doAttack(attacker, defender) {
  strikeSound(attacker);
  if (RANGED.has(attacker.classKey)) {
    await fireProjectile(attacker, defender,
      attacker.classKey === 'archer' ? '#e8f3c8' : '#ffb36b');
  } else {
    await lunge(attacker, defender);
  }
  const event = resolveStrike(G.state, attacker, defender);
  await presentStrike(event);

  if (defender.alive && attacker.alive && inRange(G.state, defender, attacker)
      && !checkBattleEnd(G.state)) {
    await sleep(180);
    pushLog(G.state, `${defender.name} counterattacks!`);
    strikeSound(defender);
    if (RANGED.has(defender.classKey)) {
      await fireProjectile(defender, attacker, '#c3d2ff');
    } else {
      await lunge(defender, attacker);
    }
    const counter = resolveStrike(G.state, defender, attacker);
    await presentStrike(counter);
  }
}

async function doBlast(caster, cx, cy, ability) {
  sfx.boom();
  const tiles = blastTiles(cx, cy, ability.radius);
  for (const tile of tiles) burst(tile.x, tile.y, '#ff9a4c', 16, 130);
  await sleep(260);
  const victims = tiles
    .map((tile) => unitAt(G.state, tile.x, tile.y))
    .filter((u) => u && u.id !== caster.id);
  for (const victim of victims) {
    const event = resolveStrike(G.state, caster, victim, ability.power);
    await presentStrike(event);
  }
  if (!victims.length) pushLog(G.state, `${caster.name}'s ${ability.name} scorches empty stone.`);
}

// ------------------------------------------------------------ turn flow
function refreshRanges() {
  const ui = G.ui;
  const unit = currentUnit(G.state);
  ui.reach = null;
  ui.attackSet = null;
  ui.abilitySet = null;
  ui.pathPreview = null;
  ui.pathCost = null;
  if (!unit || unit.side !== 'hero' || ui.busy || G.state.over) return;
  if (!unit.moved && ui.mode === 'idle') ui.reach = reachableTiles(G.state, unit);
  if (ui.mode === 'idle' || ui.mode === 'moved' || ui.mode === 'forecast') {
    ui.attackSet = attackTilesFrom(G.state, unit);
  }
  if (ui.mode === 'ability') ui.abilitySet = abilityTiles(G.state, unit);
  if (ui.dangerOn) ui.dangerSet = dangerTiles(G.state);
}

function setHint() {
  const unit = currentUnit(G.state);
  const ui = G.ui;
  if (G.state.over) { ui.hint = ''; return; }
  if (!unit) { ui.hint = ''; return; }
  if (unit.side === 'enemy') {
    ui.hint = `${unit.name} (${unit.title}) is acting…`;
  } else if (ui.mode === 'ability') {
    ui.hint = `${ABILITIES[unit.ability].name}: ${ABILITIES[unit.ability].text}  (Esc to cancel)`;
  } else if (ui.mode === 'forecast') {
    ui.hint = 'Confirm the strike, or cancel and choose again.';
  } else if (unit.moved) {
    ui.hint = `${unit.name}: click a red enemy to strike, Q for ${ABILITIES[unit.ability].name}, or E to wait.`;
  } else {
    ui.hint = `${unit.name} to act — blue tiles move, red tiles strike. Q: ${ABILITIES[unit.ability].name}.`;
  }
}

async function beginTurn() {
  const s = G.state;
  if (checkBattleEnd(s)) return finishBattle();
  let unit = currentUnit(s);
  if (!unit) {
    s.round++;
    rollInitiative(s);
    banner(`ROUND ${s.round}`, 'Initiative is rolled anew', 1.4);
    sfx.turn();
    pushLog(s, `— Round ${s.round} —`);
    await sleep(650);
    unit = currentUnit(s);
  }
  if (!unit) return;
  G.ui.inspect = unit;
  G.ui.mode = 'idle';
  G.ui.forecast = null;
  G.ui.canUndo = false;
  G.ui.preMove = null;
  const healed = beginActivation(s, unit);
  if (healed > 0) {
    floater(unit.x, unit.y, `+${healed}`, '#8ff0b0', 21);
    sfx.heal();
  }
  refreshRanges();
  setHint();
  if (unit.side === 'enemy') {
    G.ui.busy = true;
    refreshRanges();
    setHint();
    await sleep(420);
    await runEnemy(unit);
    G.ui.busy = false;
    await endActivation(unit);
  }
}

async function endActivation(unit) {
  unit.acted = true;
  G.state.turnIndex++;
  G.ui.mode = 'idle';
  G.ui.forecast = null;
  if (checkBattleEnd(G.state)) return finishBattle();
  await beginTurn();
}

async function finishBattle() {
  const s = G.state;
  G.ui.busy = true;
  refreshRanges();
  if (s.over === 'victory') {
    sfx.victory();
    banner('VICTORY', 'The court falls silent', 2.2);
    if (s.mapIndex + 1 > G.unlocked && s.mapIndex + 1 < MAPS.length) {
      G.unlocked = s.mapIndex + 1;
      persist();
    }
  } else {
    sfx.defeat();
    banner('DEFEAT', 'The banner falls', 2.2);
  }
  await sleep(1500);
  G.ui.busy = false;
  G.screen = 'end';
}

async function applyEmber(unit) {
  const tile = tileAt(G.state, unit.x, unit.y);
  if (tile?.burn && unit.alive) {
    unit.hp -= tile.burn;
    unit.flash = 1;
    floater(unit.x, unit.y, `-${tile.burn} ember`, '#ff9a4c', 19);
    pushLog(G.state, `${unit.name} is scorched by the ember crack (-${tile.burn}).`);
    sfx.hit();
    await sleep(320);
    unit.flash = 0;
    if (unit.hp <= 0) {
      killUnit(G.state, unit);
      sfx.death();
      await sleep(350);
      unit.fade = 0;
    }
  }
}

async function runEnemy(unit) {
  const s = G.state;
  const plan = planEnemyTurn(s, unit);
  if (plan.path.length > 1) {
    await animateMove(unit, plan.path);
    unit.moved = true;
    await applyEmber(unit);
    if (!unit.alive || checkBattleEnd(s)) return;
  }
  if (plan.type === 'attack' && plan.target.alive) {
    await doAttack(unit, plan.target);
  } else if (plan.type === 'heal' && plan.target.alive) {
    unit.cooldown = ABILITIES.mend.cooldown;
    const healed = healUnit(s, plan.target, ABILITIES.mend.heal);
    sfx.heal();
    floater(plan.target.x, plan.target.y, `+${healed}`, '#8ff0b0', 23);
    burst(plan.target.x, plan.target.y, '#8ff0b0', 12, 60);
    pushLog(s, `${unit.name} mends ${plan.target.name} (+${healed} HP).`);
    await sleep(520);
  } else if (plan.type === 'slam') {
    unit.cooldown = ABILITIES.slam.cooldown;
    pushLog(s, `${unit.name} slams the drowned bell!`);
    await doBlast(unit, unit.x, unit.y, ABILITIES.slam);
  } else if (plan.type === 'move') {
    pushLog(s, `${unit.name} advances.`);
    await sleep(220);
  } else {
    pushLog(s, `${unit.name} waits in the water.`);
    await sleep(300);
  }
}

function startBattle(mapIndex, carryHp = null) {
  G.mapIndex = mapIndex;
  G.state = newBattle(mapIndex, G.difficulty, G.seed + mapIndex * 7919, carryHp);
  G.ui.mode = 'idle';
  G.ui.busy = false;
  G.ui.dangerOn = false;
  G.ui.dangerSet = null;
  G.ui.floaters = [];
  G.ui.particles = [];
  G.ui.projectiles = [];
  G.screen = 'battle';
  banner(MAPS[mapIndex].name.toUpperCase(), MAPS[mapIndex].intro, 2.0);
  beginTurn();
}

// --------------------------------------------------------- player verbs
async function playerMove(unit, node) {
  G.ui.busy = true;
  G.ui.preMove = { x: unit.x, y: unit.y };
  G.ui.pathPreview = null;
  await animateMove(unit, node.path);
  unit.moved = true;
  G.ui.mode = 'moved';
  G.ui.canUndo = true;
  sfx.moveDone();
  await applyEmber(unit);
  G.ui.busy = false;
  if (!unit.alive || checkBattleEnd(G.state)) {
    G.ui.canUndo = false;
    return endActivation(unit);
  }
  refreshRanges();
  setHint();
}

async function playerAttack(unit, defender) {
  G.ui.busy = true;
  G.ui.mode = 'idle';
  G.ui.forecast = null;
  G.ui.canUndo = false;
  refreshRanges();
  await doAttack(unit, defender);
  G.ui.busy = false;
  await endActivation(unit);
}

async function playerAbility(unit, tile) {
  const ability = ABILITIES[unit.ability];
  G.ui.busy = true;
  if (ability.kind === 'dash') {
    // Shadowstep: vanish and reappear; the activation continues.
    burst(unit.x, unit.y, '#9fe8f2', 18, 80);
    sfx.dash();
    await sleep(240);
    unit.x = tile.x;
    unit.y = tile.y;
    unit.moved = true;
    unit.cooldown = ability.cooldown;
    burst(unit.x, unit.y, '#9fe8f2', 18, 80);
    pushLog(G.state, `${unit.name} shadowsteps across the court.`);
    G.ui.mode = 'moved';
    G.ui.canUndo = false;
    G.ui.busy = false;
    await applyEmber(unit);
    if (!unit.alive) return endActivation(unit);
    refreshRanges();
    setHint();
    return;
  }
  unit.cooldown = ability.cooldown;
  G.ui.mode = 'idle';
  G.ui.canUndo = false;
  refreshRanges();
  if (ability.kind === 'self') {
    sfx.shield();
    unit.guard = 3;
    let guarded = 1;
    for (const ally of G.state.units) {
      if (ally.alive && ally.side === 'hero' && ally.id !== unit.id
          && Math.abs(ally.x - unit.x) + Math.abs(ally.y - unit.y) === 1) {
        ally.guard = 3;
        guarded++;
        burst(ally.x, ally.y, '#7db4ff', 10, 55);
      }
    }
    burst(unit.x, unit.y, '#7db4ff', 16, 70);
    floater(unit.x, unit.y, 'SHIELD WALL', '#7db4ff', 20);
    pushLog(G.state, `${unit.name} raises the Shield Wall (${guarded} guarded).`);
    await sleep(560);
  } else if (ability.kind === 'ally') {
    const target = unitAt(G.state, tile.x, tile.y);
    const healed = healUnit(G.state, target, ability.heal);
    sfx.heal();
    floater(target.x, target.y, `+${healed}`, '#8ff0b0', 25);
    burst(target.x, target.y, '#8ff0b0', 16, 65);
    pushLog(G.state, `${unit.name} mends ${target.name} (+${healed} HP).`);
    await sleep(560);
  } else if (ability.kind === 'aoe') {
    pushLog(G.state, `${unit.name} unleashes ${ability.name}!`);
    if (unit.classKey === 'archer') sfx.bow();
    else sfx.magic();
    await fireProjectile(unit, { x: tile.x, y: tile.y }, '#ffb36b', 90);
    await doBlast(unit, tile.x, tile.y, ability);
  }
  G.ui.busy = false;
  await endActivation(unit);
}

// ------------------------------------------------------------- actions
function currentHero() {
  const unit = currentUnit(G.state);
  return unit && unit.side === 'hero' && !G.ui.busy && !G.state.over ? unit : null;
}

const actions = {
  anyInput() { initAudio(); },

  hover(tile) {
    const ui = G.ui;
    ui.hover = tile;
    ui.pathPreview = null;
    ui.pathCost = null;
    ui.blastPreview = null;
    if (!tile || G.screen !== 'battle') return;
    const unit = currentHero();
    if (!unit) return;
    if (ui.mode === 'idle' && ui.reach) {
      const node = ui.reach.get(`${tile.x},${tile.y}`);
      if (node && node.cost > 0) {
        ui.pathPreview = node.path;
        ui.pathCost = node.cost;
      }
    }
    if (ui.mode === 'ability') {
      const ability = ABILITIES[unit.ability];
      if (ability.kind === 'aoe' && ui.abilitySet?.has(`${tile.x},${tile.y}`)) {
        ui.blastPreview = blastTiles(tile.x, tile.y, ability.radius);
      }
    }
  },

  tileClick(x, y) {
    if (G.screen !== 'battle') return;
    const s = G.state;
    const ui = G.ui;
    const clicked = unitAt(s, x, y);
    const unit = currentHero();
    if (!unit) {
      if (clicked) ui.inspect = clicked;
      return;
    }

    if (ui.mode === 'ability') {
      if (ui.abilitySet?.has(`${x},${y}`)) {
        playerAbility(unit, { x, y });
      } else {
        sfx.denied();
      }
      return;
    }
    if (ui.mode === 'forecast') return;

    // Strike: an enemy inside the red reach opens the forecast.
    if (clicked && clicked.side === 'enemy' && ui.attackSet?.has(`${x},${y}`)) {
      ui.forecast = { attacker: unit, defender: clicked, f: forecast(s, unit, clicked) };
      ui.inspect = clicked;
      ui.mode = 'forecast';
      sfx.select();
      refreshRanges();
      setHint();
      return;
    }
    // Move: a blue tile.
    if (ui.mode === 'idle' && ui.reach?.has(`${x},${y}`)) {
      const node = ui.reach.get(`${x},${y}`);
      if (node.cost > 0) {
        playerMove(unit, node);
        return;
      }
    }
    // Otherwise inspect whatever stands there.
    if (clicked) {
      ui.inspect = clicked;
      sfx.select();
    }
  },

  cancel() {
    const ui = G.ui;
    if (G.screen === 'help' || G.screen === 'pause') {
      G.screen = G.prevScreen === 'title' ? 'title' : 'battle';
      return;
    }
    if (G.screen !== 'battle') return;
    if (ui.mode === 'forecast' || ui.mode === 'ability') {
      const unit = currentUnit(G.state);
      ui.mode = unit?.moved ? 'moved' : 'idle';
      ui.forecast = null;
      ui.inspect = unit;
      refreshRanges();
      setHint();
    } else if (!ui.busy) {
      G.prevScreen = 'battle';
      G.screen = 'pause';
    }
  },

  button(id) {
    const ui = G.ui;
    if (id === 'start') { sfx.turn(); startBattle(G.mapIndex); return; }
    if (id.startsWith('map-')) { G.mapIndex = Number(id.slice(4)); sfx.select(); return; }
    if (id.startsWith('diff-')) { G.difficulty = id.slice(5); sfx.select(); return; }
    if (id === 'help') { G.prevScreen = G.screen; G.screen = 'help'; return; }
    if (id === 'close-help') { G.screen = G.prevScreen; return; }
    if (id === 'mute') {
      G.muted = setMuted(!G.muted);
      persist();
      return;
    }
    if (id === 'pause') { G.prevScreen = 'battle'; G.screen = 'pause'; return; }
    if (id === 'resume') { G.screen = 'battle'; return; }
    if (id === 'restart' || id === 'replay') { startBattle(G.state.mapIndex); return; }
    if (id === 'quit-title') {
      G.screen = 'title';
      G.state = newBattle(G.mapIndex, G.difficulty, G.seed);
      return;
    }
    if (id === 'next-map') {
      const carry = {};
      for (const u of G.state.units) {
        if (u.side === 'hero') carry[u.classKey] = u.alive ? Math.min(u.maxHp, u.hp + Math.ceil(u.maxHp / 2)) : Math.ceil(u.maxHp / 2);
      }
      startBattle(G.state.mapIndex + 1, carry);
      return;
    }
    const unit = currentHero();
    if (id === 'confirm-attack' && unit && ui.forecast) {
      playerAttack(unit, ui.forecast.defender);
    } else if (id === 'cancel') {
      actions.cancel();
    } else if (id === 'wait' && unit) {
      pushLog(G.state, `${unit.name} waits, watching the water.`);
      ui.busy = true;
      sleep(200).then(() => { ui.busy = false; endActivation(unit); });
    } else if (id === 'undo' && unit && ui.canUndo && ui.preMove) {
      unit.x = ui.preMove.x;
      unit.y = ui.preMove.y;
      unit.moved = false;
      ui.mode = 'idle';
      ui.canUndo = false;
      ui.preMove = null;
      sfx.select();
      refreshRanges();
      setHint();
    } else if (id === 'ability' && unit) {
      actions.key('q');
    } else if (id === 'danger') {
      ui.dangerOn = !ui.dangerOn;
      ui.dangerSet = ui.dangerOn ? dangerTiles(G.state) : null;
      sfx.select();
    }
  },

  key(key) {
    const ui = G.ui;
    const lower = key.toLowerCase();
    if (lower === 'm') { actions.button('mute'); return; }
    if (key === 'Escape') { actions.cancel(); return; }
    if (G.screen === 'title') {
      if (key === 'Enter' || key === ' ') actions.button('start');
      if (lower === 'h') actions.button('help');
      return;
    }
    if (G.screen === 'help' || G.screen === 'pause') return;
    if (G.screen === 'end') {
      if (key === 'Enter') {
        const next = G.buttons.find((b) => b.id === 'next-map' && !b.disabled);
        actions.button(next ? 'next-map' : 'restart');
      }
      return;
    }
    // Battle keys.
    const dirs = {
      ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
      w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
    };
    if (key === 'd' || key === 'D') {
      // 'd' is both WASD-right and the danger toggle: arrows move, D toggles.
      if (key === 'D') { actions.button('danger'); return; }
    }
    if (dirs[key] || dirs[lower]) {
      const [dx, dy] = dirs[key] || dirs[lower];
      ui.cursor.x = Math.max(0, Math.min(COLS - 1, ui.cursor.x + dx));
      ui.cursor.y = Math.max(0, Math.min(ROWS - 1, ui.cursor.y + dy));
      ui.cursorVisible = true;
      actions.hover({ ...ui.cursor });
      return;
    }
    if (key === 'Enter' || key === ' ') {
      if (ui.mode === 'forecast') actions.button('confirm-attack');
      else actions.tileClick(ui.cursor.x, ui.cursor.y);
      return;
    }
    if (key === 'Tab') {
      const heroes = G.state.units.filter((u) => u.alive && u.side === 'hero');
      const idx = heroes.findIndex((u) => u.id === ui.inspect?.id);
      ui.inspect = heroes[(idx + 1) % heroes.length];
      ui.cursor = { x: ui.inspect.x, y: ui.inspect.y };
      sfx.select();
      return;
    }
    const unit = currentHero();
    if (lower === 'h') actions.button('help');
    else if (lower === 'e' && unit) actions.button('wait');
    else if (lower === 'u' && unit) actions.button('undo');
    else if (lower === 'q' && unit) {
      const ability = ABILITIES[unit.ability];
      if (unit.cooldown > 0) {
        sfx.denied();
        ui.hint = `${ability.name} is ready in ${unit.cooldown} activation${unit.cooldown > 1 ? 's' : ''}.`;
        return;
      }
      if (ability.kind === 'self') {
        playerAbility(unit, { x: unit.x, y: unit.y });
      } else {
        ui.mode = ui.mode === 'ability' ? (unit.moved ? 'moved' : 'idle') : 'ability';
        sfx.select();
        refreshRanges();
        setHint();
      }
    }
  },
};

// ------------------------------------------------------------------ boot
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

attachInput(canvas, G, actions);

if (shotName) {
  applyShot(G, shotName, { startBattle, refreshRanges, setHint });
} else {
  G.ui.inspect = currentUnit(G.state);
}

// Test/debug hook: lets the headless drive test read state and act.
window.__bannerfall = { G, actions, startBattle, currentUnit, refreshRanges, setHint };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!G.frozen && G.screen !== 'pause') {
    G.time += dt;
    const ui = G.ui;
    for (const f of ui.floaters) f.life -= dt;
    ui.floaters = ui.floaters.filter((f) => f.life > 0);
    for (const p of ui.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
    }
    ui.particles = ui.particles.filter((p) => p.life > 0);
    for (const proj of ui.projectiles) proj.t += dt;
    for (const unit of G.state.units) {
      if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt * 2.2);
    }
  }
  const t = G.frozen ? 2.0 : G.time;
  // Fit the 1280x800 logical stage into the window, letterboxed.
  const scale = Math.min(canvas.width / 1280, canvas.height / 800);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b0f16';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - 1280 * scale) / 2, (canvas.height - 800 * scale) / 2);
  if (G.screen === 'title') drawTitle(ctx, G, t);
  else if (G.screen === 'help') { G.buttons = []; drawHelp(ctx, G, t); }
  else if (G.screen === 'pause') { G.buttons = []; drawPause(ctx, G, t); }
  else if (G.screen === 'end') { G.buttons = []; drawEnd(ctx, G, t); }
  else drawBattle(ctx, G, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
