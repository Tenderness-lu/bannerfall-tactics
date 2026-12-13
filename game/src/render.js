// Rendering the battle: board, terrain, range overlays, path preview,
// units, floating combat text, the turn-order rail, unit card, forecast
// panel and HUD. Buttons are registered into G.buttons as they are drawn
// so input.js can hit-test exactly what the player sees.

import { BOARD, RAIL, COLS, ROWS, PALETTE, ABILITIES, CLASSES } from './config.js';
import { drawTile, drawUnit, drawUnitPlate, roundRect } from './art.js';
import { currentUnit, upcomingOrder, tileAt, unitAt, enemiesLeft, heroesLeft } from './state.js';

export function tileCenter(x, y) {
  return { cx: BOARD.x + x * BOARD.tile + BOARD.tile / 2, cy: BOARD.y + y * BOARD.tile + BOARD.tile / 2 };
}

export function panel(ctx, x, y, w, h, fill = PALETTE.panel) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, x + 3, y + 5, w, h, 12);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(201,164,79,0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 9);
  ctx.stroke();
}

export function text(ctx, str, x, y, { size = 15, color = PALETTE.parchment, align = 'left', weight = 600, font = 'Georgia, serif', alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function wrapText(ctx, str, x, y, maxWidth, lineHeight, opts = {}) {
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    ctx.font = `${opts.weight || 600} ${opts.size || 15}px ${opts.font || 'Georgia, serif'}`;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, cy, opts);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) text(ctx, line, x, cy, opts);
  return cy + lineHeight;
}

export function button(ctx, G, id, x, y, w, h, label, { disabled = false, accent = false, size = 15 } = {}) {
  const hovered = G.ui.mouse.x >= x && G.ui.mouse.x <= x + w && G.ui.mouse.y >= y && G.ui.mouse.y <= y + h;
  ctx.fillStyle = disabled ? 'rgba(60,66,80,0.85)' : accent ? '#8a6a24' : hovered ? '#2c3a52' : '#1d2739';
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = disabled ? '#4a5064' : accent ? PALETTE.gold : PALETTE.panelEdge;
  ctx.lineWidth = hovered && !disabled ? 2.2 : 1.4;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, {
    size, align: 'center', color: disabled ? '#8a93a5' : PALETTE.parchment, weight: 700,
  });
  G.buttons.push({ id, x, y, w, h, disabled });
}

function drawBackground(ctx, G, t) {
  const theme = G.state.map.theme;
  const grad = ctx.createLinearGradient(0, 0, 0, 800);
  grad.addColorStop(0, theme.sky);
  grad.addColorStop(1, '#0b0f16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 800);
  // Distant drowned towers silhouettes.
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  const towers = [[40, 210], [150, 150], [1090, 190], [1190, 130], [980, 240]];
  for (const [tx, th] of towers) {
    ctx.fillRect(tx, 800 - th, 54, th);
    ctx.beginPath();
    ctx.moveTo(tx - 6, 800 - th);
    ctx.lineTo(tx + 27, 800 - th - 42);
    ctx.lineTo(tx + 60, 800 - th);
    ctx.closePath();
    ctx.fill();
  }
  void t;
}

function drawTopBar(ctx, G) {
  const s = G.state;
  panel(ctx, 16, 10, 1248, 52);
  text(ctx, 'BANNERFALL', 34, 37, { size: 21, weight: 800, color: PALETTE.gold });
  text(ctx, s.map.name, 196, 37, { size: 16, color: PALETTE.parchment });
  // Objective, centred.
  text(ctx, s.map.objective, 640, 37, { size: 15.5, align: 'center', color: '#ffe9b0' });
  const left = enemiesLeft(s);
  text(ctx, `Round ${s.round}`, 1010, 37, { size: 16, align: 'right', weight: 700 });
  text(ctx, `Enemies ${left}`, 1128, 37, { size: 16, align: 'right', weight: 700, color: '#ff9a8a' });
  text(ctx, `Heroes ${heroesLeft(s)}/5`, 1246, 37, { size: 16, align: 'right', weight: 700, color: '#9fe8ae' });
}

export function drawBoard(ctx, G, t, { overlays = true } = {}) {
  const s = G.state;
  const ui = G.ui;
  // Board frame.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, BOARD.x - 8, BOARD.y - 6, BOARD.w + 16, BOARD.h + 18, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  roundRect(ctx, BOARD.x, BOARD.y, BOARD.w, BOARD.h, 8);
  ctx.clip();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      drawTile(ctx, s.map.grid[y][x], BOARD.x + x * BOARD.tile, BOARD.y + y * BOARD.tile, BOARD.tile, x, y, s.map.theme, t);
    }
  }

  if (overlays) drawOverlays(ctx, G, t);

  // Units, back row first so front tokens overlap naturally.
  const sorted = s.units.filter((u) => u.fade > 0).sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    const { cx, cy } = tileCenter(unit.x, unit.y);
    const r = CLASSES[unit.classKey].boss ? 34 : 27.5;
    ctx.save();
    ctx.globalAlpha = unit.fade;
    const current = currentUnit(s);
    if (current && unit.id === current.id && !s.over) {
      const pulse = 0.65 + Math.sin(t * 4) * 0.3;
      ctx.strokeStyle = `rgba(255,217,119,${pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx + unit.px, cy + unit.py + r * 0.92, r * 1.02, r * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Bouncing chevron over the acting unit.
      ctx.fillStyle = PALETTE.gold;
      const chy = cy + unit.py - r - 16 + Math.sin(t * 4) * 3;
      ctx.beginPath();
      ctx.moveTo(cx + unit.px - 8, chy);
      ctx.lineTo(cx + unit.px + 8, chy);
      ctx.lineTo(cx + unit.px, chy + 9);
      ctx.closePath();
      ctx.fill();
    }
    drawUnit(ctx, unit, cx + unit.px, cy + unit.py, r, {
      t, flash: unit.flash, dim: unit.acted && unit.alive,
    });
    if (unit.alive) drawUnitPlate(ctx, unit, cx + unit.px, cy + unit.py, r);
    ctx.restore();
  }

  drawEffects(ctx, G, t);
  ctx.restore();
}

function tileRect(ctx, x, y, inset = 2) {
  roundRect(ctx, BOARD.x + x * BOARD.tile + inset, BOARD.y + y * BOARD.tile + inset,
    BOARD.tile - inset * 2, BOARD.tile - inset * 2, 7);
}

function drawOverlays(ctx, G, t) {
  const s = G.state;
  const ui = G.ui;

  if (ui.dangerOn && ui.dangerSet) {
    ctx.fillStyle = 'rgba(255,60,50,0.16)';
    for (const key of ui.dangerSet) {
      const [x, y] = key.split(',').map(Number);
      ctx.fillRect(BOARD.x + x * BOARD.tile, BOARD.y + y * BOARD.tile, BOARD.tile, BOARD.tile);
    }
  }

  // Movement range (blue) — the heart of the cover screenshot.
  if (ui.reach && (ui.mode === 'idle' || ui.mode === 'forecast')) {
    for (const node of ui.reach.values()) {
      if (node.cost === 0) continue;
      ctx.fillStyle = PALETTE.moveBlue;
      tileRect(ctx, node.x, node.y);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125,180,255,0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  // Attack range: faint wash everywhere, strong red on enemy tiles.
  if (ui.attackSet && (ui.mode === 'idle' || ui.mode === 'moved' || ui.mode === 'forecast')) {
    for (const key of ui.attackSet) {
      const [x, y] = key.split(',').map(Number);
      const occupant = unitAt(s, x, y);
      const hostile = occupant && occupant.side === 'enemy';
      ctx.fillStyle = hostile ? 'rgba(255,60,45,0.55)' : 'rgba(255,90,70,0.15)';
      tileRect(ctx, x, y, hostile ? 2 : 5);
      ctx.fill();
      if (hostile) {
        ctx.strokeStyle = PALETTE.dangerEdge;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        // Crosshair corners.
        const px = BOARD.x + x * BOARD.tile;
        const py = BOARD.y + y * BOARD.tile;
        ctx.strokeStyle = '#ffe2dc';
        ctx.lineWidth = 2.4;
        for (const [ox, oy, dx, dy] of [[4, 4, 1, 1], [BOARD.tile - 4, 4, -1, 1], [4, BOARD.tile - 4, 1, -1], [BOARD.tile - 4, BOARD.tile - 4, -1, -1]]) {
          ctx.beginPath();
          ctx.moveTo(px + ox + dx * 10, py + oy);
          ctx.lineTo(px + ox, py + oy);
          ctx.lineTo(px + ox, py + oy + dy * 10);
          ctx.stroke();
        }
      }
    }
  }

  // Ability targeting wash + blast footprint under the cursor.
  if (ui.mode === 'ability' && ui.abilitySet) {
    const ability = ABILITIES[currentUnit(s)?.ability];
    for (const key of ui.abilitySet) {
      const [x, y] = key.split(',').map(Number);
      ctx.fillStyle = ability?.kind === 'ally' ? PALETTE.healGreen : 'rgba(255,170,60,0.20)';
      tileRect(ctx, x, y);
      ctx.fill();
      ctx.strokeStyle = ability?.kind === 'ally' ? '#8ff0b0' : '#ffc36b';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    if (ui.hover && ui.abilitySet.has(`${ui.hover.x},${ui.hover.y}`) && ability?.kind === 'aoe') {
      for (const tile of ui.blastPreview || []) {
        ctx.fillStyle = 'rgba(255,55,30,0.62)';
        tileRect(ctx, tile.x, tile.y, 1);
        ctx.fill();
        ctx.strokeStyle = '#ffd9a0';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
    }
  }

  // Path preview to the hovered destination.
  if (ui.pathPreview && ui.pathPreview.length > 1) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.setLineDash([1, 11]);
    ctx.beginPath();
    ui.pathPreview.forEach((p, i) => {
      const { cx, cy } = tileCenter(p.x, p.y);
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const end = ui.pathPreview[ui.pathPreview.length - 1];
    const { cx, cy } = tileCenter(end.x, end.y);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.stroke();
    if (ui.pathCost != null) {
      ctx.fillStyle = 'rgba(10,14,22,0.85)';
      roundRect(ctx, cx - 26, cy - 40, 52, 20, 6);
      ctx.fill();
      text(ctx, `${ui.pathCost} move`, cx, cy - 29, { size: 12.5, align: 'center', weight: 700 });
    }
  }

  // Hover + keyboard cursor.
  if (ui.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.2;
    tileRect(ctx, ui.hover.x, ui.hover.y, 1);
    ctx.stroke();
  }
  if (ui.cursorVisible && ui.cursor) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.6;
    tileRect(ctx, ui.cursor.x, ui.cursor.y, 3);
    ctx.stroke();
  }
  void t;
}

function drawEffects(ctx, G, t) {
  const ui = G.ui;
  for (const p of ui.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const proj of ui.projectiles) {
    const k = Math.min(1, proj.t / proj.dur);
    const x = proj.x0 + (proj.x1 - proj.x0) * k;
    const y = proj.y0 + (proj.y1 - proj.y0) * k - Math.sin(k * Math.PI) * proj.arc;
    ctx.strokeStyle = proj.color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const k2 = Math.max(0, k - 0.08);
    const x2 = proj.x0 + (proj.x1 - proj.x0) * k2;
    const y2 = proj.y0 + (proj.y1 - proj.y0) * k2 - Math.sin(k2 * Math.PI) * proj.arc;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const f of ui.floaters) {
    const age = f.maxLife - f.life;
    const rise = age * 34;
    ctx.save();
    ctx.globalAlpha = Math.min(1, f.life / 0.45);
    ctx.font = `800 ${f.size}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(8,10,16,0.85)';
    ctx.strokeText(f.str, f.x, f.y - rise);
    ctx.fillStyle = f.color;
    ctx.fillText(f.str, f.x, f.y - rise);
    ctx.restore();
  }
  void t;
}

// ------------------------------------------------------------ right rail
function drawTurnOrder(ctx, G, t) {
  const s = G.state;
  const x = RAIL.x;
  const y = BOARD.y;
  const h = 274;
  panel(ctx, x, y, RAIL.w, h);
  text(ctx, 'TURN ORDER', x + 18, y + 24, { size: 16, weight: 800, color: PALETTE.gold });
  text(ctx, `Round ${s.round}`, x + RAIL.w - 18, y + 24, { size: 14, align: 'right', color: PALETTE.muted });

  const upcoming = upcomingOrder(s, 7);
  let cy = y + 44;
  let labelledNext = false;
  upcoming.forEach((entry, i) => {
    const unit = entry.unit;
    if (entry.nextRound && !labelledNext) {
      labelledNext = true;
      text(ctx, '— next round —', x + RAIL.w / 2, cy + 4, { size: 12, align: 'center', color: PALETTE.muted });
      cy += 18;
    }
    const rowH = 29;
    const isCurrent = i === 0 && !entry.nextRound;
    if (isCurrent) {
      ctx.fillStyle = 'rgba(255,217,119,0.16)';
      roundRect(ctx, x + 8, cy - 2, RAIL.w - 16, rowH, 8);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.save();
    if (entry.nextRound) ctx.globalAlpha = 0.5;
    drawUnit(ctx, unit, x + 34, cy + rowH / 2 - 2, 13, { t, dim: false });
    const label = unit.side === 'hero' ? unit.name : `${unit.name} · ${unit.title}`;
    text(ctx, label, x + 58, cy + rowH / 2, {
      size: 14.5, weight: isCurrent ? 800 : 600,
      color: unit.side === 'hero' ? PALETTE.parchment : '#ffb3a6',
    });
    // Mini HP bar.
    const bw = 74;
    const bx = x + RAIL.w - bw - 52;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, bx, cy + rowH / 2 - 4, bw, 8, 4);
    ctx.fill();
    ctx.fillStyle = unit.side === 'hero' ? '#57c96b' : '#e05252';
    roundRect(ctx, bx, cy + rowH / 2 - 4, Math.max(3, bw * (unit.hp / unit.maxHp)), 8, 4);
    ctx.fill();
    text(ctx, `${unit.hp}`, x + RAIL.w - 18, cy + rowH / 2, { size: 13, align: 'right', weight: 700 });
    if (isCurrent) text(ctx, '▶', x + 16, cy + rowH / 2, { size: 13, color: PALETTE.gold, align: 'center' });
    ctx.restore();
    cy += rowH + 1.5;
  });
  return y + h;
}

function statChip(ctx, x, y, label, value) {
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  roundRect(ctx, x, y, 62, 40, 8);
  ctx.fill();
  text(ctx, label, x + 31, y + 11, { size: 10.5, align: 'center', color: PALETTE.muted, weight: 700 });
  text(ctx, value, x + 31, y + 28, { size: 16, align: 'center', weight: 800 });
}

function drawUnitCard(ctx, G, top, t) {
  const s = G.state;
  const ui = G.ui;
  const unit = ui.inspect || currentUnit(s);
  const x = RAIL.x;
  const h = 180;
  panel(ctx, x, top + 10, RAIL.w, h);
  if (!unit) return top + 10 + h;
  const c = CLASSES[unit.classKey];
  const isCurrent = currentUnit(s)?.id === unit.id;

  drawUnit(ctx, unit, x + 44, top + 52, 30, { t });
  text(ctx, unit.name, x + 86, top + 36, { size: 19, weight: 800 });
  text(ctx, `${unit.title}${isCurrent ? ' · acting now' : ''}${unit.acted ? ' · done' : ''}`,
    x + 86, top + 58, { size: 13.5, color: isCurrent ? PALETTE.gold : PALETTE.muted });
  // HP bar.
  const bw = RAIL.w - 104;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x + 86, top + 70, bw, 11, 5);
  ctx.fill();
  ctx.fillStyle = unit.side === 'hero' ? '#57c96b' : '#e05252';
  roundRect(ctx, x + 86, top + 70, Math.max(4, bw * (unit.hp / unit.maxHp)), 11, 5);
  ctx.fill();
  text(ctx, `${unit.hp} / ${unit.maxHp} HP`, x + 86 + bw / 2, top + 76, { size: 11.5, align: 'center', weight: 800 });

  const stats = [
    ['MOVE', `${unit.move}`], ['ATK', `${unit.atk}`], ['DEF', `${unit.def + unit.guard}`],
    ['SKILL', `${unit.skill}`], ['SPEED', `${unit.speed}`],
    ['RANGE', unit.min === unit.max ? `${unit.max}` : `${unit.min}–${unit.max}`],
  ];
  stats.forEach(([label, value], i) => {
    statChip(ctx, x + 14 + i * 66, top + 90, label, value);
  });

  text(ctx, unit.weapon, x + 16, top + 142, { size: 14.5, weight: 700, color: '#ffe9b0' });
  const tile = tileAt(s, unit.x, unit.y);
  text(ctx, `on ${tile.name}`, x + RAIL.w - 16, top + 142, { size: 13, align: 'right', color: PALETTE.muted });

  if (unit.ability) {
    const ability = ABILITIES[unit.ability];
    const ready = unit.cooldown === 0;
    const canUse = isCurrent && unit.side === 'hero' && ready && !ui.busy && ui.mode !== 'ability';
    button(ctx, G, 'ability', x + 14, top + 152, RAIL.w - 28, 32,
      ready ? `✦ ${ability.name}  (Q)` : `✦ ${ability.name} — ready in ${unit.cooldown}`,
      { disabled: !canUse, accent: canUse, size: 15 });
  } else {
    text(ctx, c.blurb, x + 16, top + 166, { size: 12.5, color: PALETTE.muted });
  }
  return top + 10 + h;
}

function drawForecast(ctx, G, top) {
  const ui = G.ui;
  const x = RAIL.x;
  const h = 126;
  panel(ctx, x, top + 10, RAIL.w, h, 'rgba(38,24,24,0.95)');
  const { attacker, defender, f } = ui.forecast;
  text(ctx, 'ATTACK FORECAST', x + 18, top + 27, { size: 15, weight: 800, color: '#ffb3a6' });
  text(ctx, `${attacker.name} → ${defender.name}`, x + 18, top + 48, { size: 16.5, weight: 700 });
  const rows = [
    ['Hit', `${f.hit}%`],
    ['Damage', `${f.damage}${f.kills ? '  — lethal!' : ''}`],
    ['Crit', `${f.crit}% (×1.6)`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = top + 68 + i * 18;
    text(ctx, label, x + 18, ry, { size: 14, color: PALETTE.muted });
    text(ctx, value, x + 104, ry, { size: 15, weight: 800, color: f.kills && i === 1 ? '#ff8a7a' : PALETTE.parchment });
  });
  if (f.counter) {
    text(ctx, 'Counter', x + 18, top + 122, { size: 14, color: PALETTE.muted });
    text(ctx, `${f.counter.hit}% · ${f.counter.damage} dmg`, x + 104, top + 122, { size: 15, weight: 700, color: '#ffb3a6' });
  } else {
    text(ctx, 'No counterattack', x + 18, top + 122, { size: 14, color: '#9fe8ae' });
  }
  button(ctx, G, 'confirm-attack', x + RAIL.w - 172, top + 56, 156, 36, 'Strike!  (Enter)', { accent: true });
  button(ctx, G, 'cancel', x + RAIL.w - 172, top + 98, 156, 30, 'Cancel  (Esc)', {});
  return top + 10 + h;
}

function drawTerrainBox(ctx, G, top) {
  const ui = G.ui;
  const x = RAIL.x;
  const focus = ui.hover || (ui.inspect ? { x: ui.inspect.x, y: ui.inspect.y } : null);
  const h = 126;
  panel(ctx, x, top + 10, RAIL.w, h);
  if (focus) {
    const tile = tileAt(G.state, focus.x, focus.y);
    const occupant = unitAt(G.state, focus.x, focus.y);
    text(ctx, tile.name, x + 16, top + 30, { size: 15.5, weight: 800, color: '#ffe9b0' });
    if (occupant) {
      text(ctx, occupant.name, x + RAIL.w - 16, top + 30, { size: 13.5, align: 'right', color: PALETTE.muted });
    }
    text(ctx, tile.blurb, x + 16, top + 54, { size: 13, color: PALETTE.muted });
  } else {
    text(ctx, 'Hover a tile for terrain', x + 16, top + 42, { size: 13.5, color: PALETTE.muted });
  }
  // Standing terrain legend: cover is the game, so it stays on screen.
  const legend = [
    ['#35704a', 'Pines +2 def'], ['#8d8a7c', 'Ruins +3 def'],
    ['#b8a888', 'Steps +1 range'], ['#2e7d94', 'Water blocks'],
    ['#ffd977', 'Shrine heals 4'], ['#ff7a3c', 'Ember burns 3'],
  ];
  legend.forEach(([color, label], i) => {
    const lx = x + 16 + (i % 3) * 138;
    const ly = top + 82 + Math.floor(i / 3) * 28;
    ctx.fillStyle = color;
    roundRect(ctx, lx, ly - 8, 16, 16, 4);
    ctx.fill();
    text(ctx, label, lx + 22, ly, { size: 12.5, color: PALETTE.muted });
  });
  return top + 10 + h;
}

function drawBottomStrip(ctx, G) {
  const s = G.state;
  const ui = G.ui;
  const y = BOARD.y + BOARD.h + 16;
  panel(ctx, 16, y, BOARD.w + 20, 92);
  const lines = s.log.slice(-3);
  lines.forEach((line, i) => {
    text(ctx, line, 34, y + 20 + i * 20, {
      size: 14, color: i === lines.length - 1 ? PALETTE.parchment : PALETTE.muted,
      alpha: 0.55 + i * 0.22,
    });
  });
  text(ctx, ui.hint || '', 34, y + 80, { size: 13.5, color: PALETTE.gold, weight: 700 });

  // Action buttons under the rail.
  const bx = RAIL.x;
  const current = currentUnit(s);
  const heroTurn = current && current.side === 'hero' && !ui.busy && !s.over;
  button(ctx, G, 'wait', bx, y, 132, 42, 'Wait  (E)', { disabled: !heroTurn, accent: heroTurn });
  button(ctx, G, 'undo', bx + 142, y, 132, 42, 'Undo  (U)', { disabled: !(heroTurn && ui.canUndo) });
  button(ctx, G, 'danger', bx + 284, y, RAIL.w - 284, 42, ui.dangerOn ? 'Danger ✓' : 'Danger (D)', { accent: ui.dangerOn });
  button(ctx, G, 'help', bx, y + 50, 132, 42, 'Help  (H)', {});
  button(ctx, G, 'mute', bx + 142, y + 50, 132, 42, G.muted ? 'Unmute (M)' : 'Mute  (M)', {});
  button(ctx, G, 'pause', bx + 284, y + 50, RAIL.w - 284, 42, 'Pause (Esc)', {});
}

function drawBanner(ctx, G, t) {
  const banner = G.ui.banner;
  if (!banner) return;
  const age = t - banner.at;
  const alpha = age < 0.25 ? age / 0.25 : age > banner.dur - 0.4 ? Math.max(0, (banner.dur - age) / 0.4) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(10,14,22,0.72)';
  ctx.fillRect(0, 330, 1280, 118);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(0, 330, 1280, 2);
  ctx.fillRect(0, 446, 1280, 2);
  text(ctx, banner.text, 640, 378, { size: 44, align: 'center', weight: 800, color: PALETTE.parchment });
  if (banner.sub) text(ctx, banner.sub, 640, 420, { size: 18, align: 'center', color: '#ffe9b0' });
  ctx.restore();
}

export function drawBattle(ctx, G, t) {
  G.buttons = [];
  drawBackground(ctx, G, t);
  drawTopBar(ctx, G);
  drawBoard(ctx, G, t);
  let top = drawTurnOrder(ctx, G, t);
  top = drawUnitCard(ctx, G, top, t);
  if (G.ui.mode === 'forecast' && G.ui.forecast) {
    // Forecast overlays the terrain box area without reflowing the rail.
    drawForecast(ctx, G, top);
  } else {
    drawTerrainBox(ctx, G, top);
  }
  drawBottomStrip(ctx, G);
  drawBanner(ctx, G, t);
}
