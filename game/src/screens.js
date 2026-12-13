// Title, help, pause and battle-end screens, drawn over the live board so
// the game is always visible behind its menus.

import { MAPS, DIFFICULTIES, PALETTE, CLASSES, HERO_ORDER } from './config.js';
import { panel, text, button, wrapText, drawBattle } from './render.js';
import { drawUnit } from './art.js';
import { ratingFor, heroesLeft } from './state.js';

function dim(ctx, alpha = 0.55) {
  ctx.fillStyle = `rgba(8,11,18,${alpha})`;
  ctx.fillRect(0, 0, 1280, 800);
}

export function drawTitle(ctx, G, t) {
  drawBattle(ctx, G, t);
  G.buttons = [];
  dim(ctx, 0.52);

  const x = 90;
  const y = 64;
  const w = 700;
  const h = 672;
  panel(ctx, x, y, w, h, 'rgba(16,22,34,0.94)');

  text(ctx, 'BANNERFALL', x + w / 2, y + 62, { size: 64, align: 'center', weight: 800, color: PALETTE.gold });
  text(ctx, '—  T H E   S U N K E N   C O U R T  —', x + w / 2, y + 104, {
    size: 17, align: 'center', color: PALETTE.parchment, weight: 700,
  });
  wrapText(ctx,
    'Five heroes. One drowned court. Every unit acts in initiative order — ' +
    'use the causeway, the pines and the broken steps, or the water takes you too.',
    x + 56, y + 140, w - 112, 24, { size: 16, color: PALETTE.muted, align: 'left' });

  // The five heroes, named.
  HERO_ORDER.forEach((key, i) => {
    const cx = x + 92 + i * 132;
    const fake = { classKey: key, side: 'hero', bobSeed: i * 2, guard: 0 };
    drawUnit(ctx, fake, cx, y + 232, 30, { t });
    text(ctx, CLASSES[key].name.split(' ').pop(), cx, y + 282, { size: 14.5, align: 'center', weight: 800 });
    text(ctx, CLASSES[key].title, cx, y + 302, { size: 12.5, align: 'center', color: PALETTE.muted });
  });

  const steps = [
    ['1', 'Blue tiles are your move, red tiles your reach. Click to move — terrain costs points.'],
    ['2', 'Click a red enemy to see the forecast: hit %, damage, and what hits you back.'],
    ['3', 'Watch the turn-order rail. Fast units strike first; plan around the Stingers.'],
    ['4', 'Abilities (Q) turn fights: Shield Wall, Sky Volley, Cinderfall, Mend, Shadowstep.'],
  ];
  steps.forEach(([num, line], i) => {
    const sy = y + 342 + i * 34;
    ctx.fillStyle = '#8a6a24';
    ctx.beginPath();
    ctx.arc(x + 66, sy, 13, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, num, x + 66, sy + 1, { size: 14, align: 'center', weight: 800, color: '#fff3d0' });
    text(ctx, line, x + 92, sy, { size: 15 });
  });

  // Map select (locked maps stay visible but disabled).
  text(ctx, 'CAMPAIGN', x + 56, y + 500, { size: 14, weight: 800, color: PALETTE.gold });
  MAPS.forEach((map, i) => {
    const locked = i > G.unlocked;
    const selected = G.mapIndex === i;
    button(ctx, G, `map-${i}`, x + 56 + i * 202, y + 518, 192, 44,
      locked ? `🔒 ${map.name.split('. ')[1]}` : map.name,
      { disabled: locked, accent: selected, size: 14.5 });
  });

  text(ctx, 'DIFFICULTY', x + 56, y + 592, { size: 14, weight: 800, color: PALETTE.gold });
  DIFFICULTIES.forEach((d, i) => {
    button(ctx, G, `diff-${d.id}`, x + 56 + i * 140, y + 610, 130, 38, d.name,
      { accent: G.difficulty === d.id, size: 14.5 });
  });
  button(ctx, G, 'start', x + w - 236, y + 602, 180, 54, '▶  To battle', { accent: true, size: 19 });
  text(ctx, 'Keyboard + mouse · H help · M mute', x + 56, y + h - 14, {
    size: 12, color: PALETTE.muted,
  });
}

export function drawHelp(ctx, G, t) {
  drawBattle(ctx, G, t);
  G.buttons = [];
  dim(ctx, 0.62);
  const x = 240;
  const y = 70;
  const w = 800;
  const h = 660;
  panel(ctx, x, y, w, h, 'rgba(16,22,34,0.96)');
  text(ctx, 'How to command the banner', x + w / 2, y + 44, {
    size: 30, align: 'center', weight: 800, color: PALETTE.gold,
  });

  const sections = [
    ['The turn', 'Units act one at a time in initiative order (speed + a roll), shown on the ' +
      'right rail. On a hero’s activation: move once, then attack, use an ability, or Wait. ' +
      'You may also attack first and skip moving. Undo (U) takes back a move before you act.'],
    ['Terrain decides', 'Pines cost 2 to enter and give +2 defence / +15 evade. Ruins give +3 ' +
      'defence. Broken steps give +1 range and steadier shots. Water blocks; causeways cross ' +
      'it. Shrine stones heal 4 HP each activation. Ember cracks burn for 3.'],
    ['Forecasts', 'Clicking a red enemy shows hit %, damage, crit chance and the counterattack ' +
      'before you commit. Archers cannot shoot adjacent foes — keep a screen in front of Wren.'],
    ['Abilities (Q)', 'Shield Wall guards Brannoc and neighbours. Sky Volley and Cinderfall ' +
      'blast a cross of tiles (friends included!). Mend restores 14 HP. Shadowstep teleports ' +
      'Pell up to 4 tiles and still lets him strike. Cooldowns tick on each activation.'],
    ['The court', 'Husks shamble, Stingers hunt your soft heroes, Cultists hex from range 3, ' +
      'Acolytes mend their friends — kill them early. The Bell Brute slams everyone adjacent. ' +
      'Press D to see every tile the court can threaten next round.'],
  ];
  let cy = y + 84;
  for (const [title, body] of sections) {
    text(ctx, title, x + 48, cy, { size: 17, weight: 800, color: '#ffe9b0' });
    cy = wrapText(ctx, body, x + 48, cy + 26, w - 96, 21, { size: 14.5, color: PALETTE.parchment }) + 14;
  }

  const keys = [
    'Click — select / move / target', 'Arrows or WASD — cursor', 'Enter / Space — confirm',
    'Tab — inspect next hero', 'Q — ability', 'E — wait', 'U — undo move',
    'D — danger overlay', 'H — help', 'M — mute', 'Esc — cancel / pause',
  ];
  text(ctx, keys.join('   ·   '), x + w / 2, y + h - 58, { size: 13, align: 'center', color: PALETTE.muted });
  button(ctx, G, 'close-help', x + w / 2 - 90, y + h - 44, 180, 36, 'Back  (Esc)', { accent: true });
}

export function drawPause(ctx, G, t) {
  drawBattle(ctx, G, t);
  G.buttons = [];
  dim(ctx, 0.6);
  const x = 440;
  const y = 220;
  const w = 400;
  const h = 340;
  panel(ctx, x, y, w, h, 'rgba(16,22,34,0.96)');
  text(ctx, 'PAUSED', x + w / 2, y + 56, { size: 38, align: 'center', weight: 800, color: PALETTE.gold });
  text(ctx, G.state.map.name, x + w / 2, y + 96, { size: 16, align: 'center', color: PALETTE.muted });
  button(ctx, G, 'resume', x + 70, y + 130, w - 140, 48, 'Resume', { accent: true, size: 17 });
  button(ctx, G, 'restart', x + 70, y + 190, w - 140, 44, 'Restart this map', { size: 16 });
  button(ctx, G, 'quit-title', x + 70, y + 246, w - 140, 44, 'Abandon to title', { size: 16 });
}

export function drawEnd(ctx, G, t) {
  const s = G.state;
  drawBattle(ctx, G, t);
  G.buttons = [];
  dim(ctx, 0.5);
  const victory = s.over === 'victory';
  const x = 340;
  const y = 150;
  const w = 600;
  const h = 470;
  panel(ctx, x, y, w, h, 'rgba(16,22,34,0.95)');
  text(ctx, victory ? 'THE COURT FALLS SILENT' : 'THE BANNER FALLS', x + w / 2, y + 58, {
    size: 36, align: 'center', weight: 800, color: victory ? PALETTE.gold : '#ff9a8a',
  });
  text(ctx, victory
    ? `${s.map.name} is yours. The water settles.`
    : 'The court keeps its own. The water closes over the banner.',
  x + w / 2, y + 96, { size: 16, align: 'center', color: PALETTE.muted });

  if (victory) {
    const stars = ratingFor(s);
    for (let i = 0; i < 3; i++) {
      text(ctx, i < stars ? '★' : '☆', x + w / 2 + (i - 1) * 64, y + 150, {
        size: 52, align: 'center', color: i < stars ? PALETTE.gold : '#5a6478',
      });
    }
  }

  const rows = [
    ['Rounds fought', `${s.round}`],
    ['Enemies routed', `${s.kills}`],
    ['Heroes standing', `${heroesLeft(s)} / 5`],
    ['Difficulty', s.difficulty.name],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 212 + i * 34;
    text(ctx, label, x + 150, ry, { size: 16, color: PALETTE.muted });
    text(ctx, value, x + w - 150, ry, { size: 17, align: 'right', weight: 800 });
  });

  // Survivors (or the fallen) along the bottom of the panel.
  const heroes = s.units.filter((u) => u.side === 'hero');
  heroes.forEach((unit, i) => {
    const cx = x + 110 + i * 96;
    ctx.save();
    if (!unit.alive) ctx.globalAlpha = 0.35;
    drawUnit(ctx, unit, cx, y + 344, 26, { t });
    ctx.restore();
    text(ctx, unit.alive ? `${unit.hp} HP` : 'fallen', cx, y + 384, {
      size: 12.5, align: 'center', color: unit.alive ? '#9fe8ae' : '#ff9a8a',
    });
  });

  const hasNext = victory && s.mapIndex < MAPS.length - 1;
  if (hasNext) {
    button(ctx, G, 'next-map', x + 60, y + h - 64, 220, 48, `▶ ${MAPS[s.mapIndex + 1].name.split('. ')[1]}`, { accent: true, size: 16 });
    button(ctx, G, 'replay', x + 300, y + h - 64, 150, 48, 'Replay', { size: 16 });
    button(ctx, G, 'quit-title', x + 466, y + h - 64, 110, 48, 'Title', { size: 16 });
  } else if (victory) {
    text(ctx, 'The campaign is complete — the court is yours.', x + w / 2, y + h - 88, {
      size: 16, align: 'center', color: '#ffe9b0', weight: 700,
    });
    button(ctx, G, 'replay', x + 130, y + h - 64, 160, 48, 'Replay map', { accent: true, size: 16 });
    button(ctx, G, 'quit-title', x + 310, y + h - 64, 160, 48, 'Title', { size: 16 });
  } else {
    button(ctx, G, 'restart', x + 130, y + h - 64, 160, 48, 'Try again', { accent: true, size: 16 });
    button(ctx, G, 'quit-title', x + 310, y + h - 64, 160, 48, 'Title', { size: 16 });
  }
}
