// All artwork is drawn with canvas paths at run time: terrain tiles with
// pines, columns, water and ember cracks, and unit tokens whose silhouette
// tells the class at a glance (plumed helm, hood and bow, pointed hat,
// halo mitre, mask and daggers; husks, cultists and the Bell Brute).

import { CLASSES } from './config.js';
import { tileHash } from './random.js';

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

// One terrain tile. `t` is seconds for water shimmer and ember pulse;
// frozen in screenshot mode so staged scenes are stable.
export function drawTile(ctx, ch, x, y, size, gx, gy, theme, t) {
  const h1 = tileHash(gx, gy, 1);
  const h2 = tileHash(gx, gy, 2);
  const h3 = tileHash(gx, gy, 3);
  const base = (gx + gy) % 2 === 0 ? theme.plain : theme.plainAlt;

  if (ch === '~') {
    const grad = ctx.createLinearGradient(x, y, x, y + size);
    grad.addColorStop(0, theme.waterHi);
    grad.addColorStop(1, theme.water);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const wy = y + size * (0.25 + i * 0.26) + Math.sin(t * 1.4 + gx * 1.7 + i * 2.1) * 2;
      ctx.beginPath();
      ctx.moveTo(x + 6 + h2 * 10, wy);
      ctx.quadraticCurveTo(x + size * 0.5, wy - 4, x + size - 8 - h3 * 10, wy);
      ctx.stroke();
    }
    return;
  }

  ctx.fillStyle = base;
  ctx.fillRect(x, y, size, size);
  // Stone flecks and worn flagstone seams.
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  ctx.fillRect(x + h1 * size * 0.7, y + h2 * size * 0.8, 7, 3);
  ctx.fillRect(x + h3 * size * 0.8, y + h1 * size * 0.6, 5, 2.5);
  ctx.strokeStyle = 'rgba(0,0,0,0.13)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
  // Grass tufts and worn stones so open ground is not a flat wash.
  ctx.strokeStyle = 'rgba(30,60,35,0.45)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) {
    const tx = x + 10 + tileHash(gx, gy, 40 + i) * (size - 20);
    const ty = y + size - 8 - tileHash(gx, gy, 50 + i) * (size - 22);
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx - 3, ty - 7);
    ctx.moveTo(tx + 3, ty);
    ctx.lineTo(tx + 4, ty - 8);
    ctx.moveTo(tx + 6, ty);
    ctx.lineTo(tx + 9, ty - 6);
    ctx.stroke();
  }
  if (h3 > 0.72) {
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.ellipse(x + size * (0.3 + h1 * 0.4), y + size * (0.35 + h2 * 0.3), 9, 5, h1 * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (ch === ',') {
    ctx.fillStyle = 'rgba(90,160,110,0.5)';
    for (let i = 0; i < 5; i++) {
      const mx = x + 8 + tileHash(gx, gy, 10 + i) * (size - 16);
      const my = y + 8 + tileHash(gx, gy, 20 + i) * (size - 16);
      ctx.beginPath();
      ctx.ellipse(mx, my, 6, 3.4, h1 * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (ch === 'F') {
    drawPine(ctx, x + size * 0.34, y + size * 0.78, size * 0.62, h1);
    drawPine(ctx, x + size * 0.68, y + size * 0.84, size * 0.5, h2);
    drawPine(ctx, x + size * 0.52, y + size * 0.6, size * 0.42, h3);
  } else if (ch === 'H') {
    // Broken steps climbing to a plateau.
    ctx.fillStyle = shade(theme.stone, -26);
    ctx.fillRect(x + 4, y + size - 16, size - 8, 12);
    ctx.fillStyle = shade(theme.stone, -10);
    ctx.fillRect(x + 9, y + size - 27, size - 18, 12);
    ctx.fillStyle = shade(theme.stone, 8);
    ctx.fillRect(x + 15, y + 8, size - 30, size - 36);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.strokeRect(x + 15.5, y + 8.5, size - 31, size - 37);
    ctx.beginPath();
    ctx.moveTo(x + 20 + h1 * 18, y + 12);
    ctx.lineTo(x + 26 + h2 * 14, y + 26);
    ctx.stroke();
  } else if (ch === 'R') {
    drawColumn(ctx, x + size * 0.3, y + size * 0.82, size * 0.55, theme);
    drawColumn(ctx, x + size * 0.72, y + size * 0.86, size * 0.38, theme);
    ctx.fillStyle = shade(theme.stone, -14);
    ctx.save();
    ctx.translate(x + size * 0.55, y + size * 0.8);
    ctx.rotate(0.5 + h1 * 0.4);
    ctx.fillRect(-14, -4, 28, 8);
    ctx.restore();
  } else if (ch === 'B') {
    ctx.fillStyle = shade(theme.stone, 4);
    ctx.fillRect(x, y + 5, size, size - 10);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + 6); ctx.lineTo(x + size, y + 6);
    ctx.moveTo(x, y + size - 6); ctx.lineTo(x + size, y + size - 6);
    ctx.stroke();
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x + (size / 4) * i, y + 7);
      ctx.lineTo(x + (size / 4) * i, y + size - 7);
      ctx.stroke();
    }
    ctx.fillStyle = shade(theme.stone, -30);
    ctx.fillRect(x + 3, y + 1, 5, 8);
    ctx.fillRect(x + size - 8, y + size - 9, 5, 8);
  } else if (ch === 'M') {
    ctx.fillStyle = 'rgba(70,84,58,0.75)';
    ctx.beginPath();
    ctx.ellipse(x + size / 2, y + size / 2, size * 0.42, size * 0.3, h1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,190,130,0.8)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const rx = x + 12 + tileHash(gx, gy, 30 + i) * (size - 24);
      ctx.beginPath();
      ctx.moveTo(rx, y + size - 12);
      ctx.quadraticCurveTo(rx + 3, y + size * 0.55, rx + 6, y + size * 0.42);
      ctx.stroke();
    }
  } else if (ch === 'S') {
    ctx.fillStyle = shade(theme.stone, 16);
    ctx.beginPath();
    ctx.ellipse(x + size / 2, y + size / 2 + 6, size * 0.36, size * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.glow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x + size / 2, y + size / 2 + 6, size * 0.3, size * 0.19, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Little shrine lantern.
    ctx.fillStyle = '#3a3428';
    ctx.fillRect(x + size / 2 - 2, y + 10, 4, 18);
    const flicker = 0.75 + Math.sin(t * 5 + gx) * 0.25;
    ctx.fillStyle = `rgba(255,210,110,${flicker})`;
    ctx.beginPath();
    ctx.arc(x + size / 2, y + 9, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (ch === 'L') {
    ctx.fillStyle = 'rgba(40,22,16,0.55)';
    ctx.fillRect(x + 3, y + 3, size - 6, size - 6);
    const pulse = 0.6 + Math.sin(t * 3 + gx * 2 + gy) * 0.4;
    ctx.strokeStyle = `rgba(255,${Math.round(110 + pulse * 60)},40,${0.55 + pulse * 0.4})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + size * (0.3 + h1 * 0.3));
    ctx.lineTo(x + size * 0.42, y + size * 0.5);
    ctx.lineTo(x + size * 0.6, y + size * (0.3 + h2 * 0.3));
    ctx.lineTo(x + size - 8, y + size * 0.62);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + size * 0.42, y + size * 0.5);
    ctx.lineTo(x + size * 0.5, y + size - 9);
    ctx.stroke();
  }
}

function drawPine(ctx, cx, baseY, height, seed) {
  ctx.fillStyle = '#4a3520';
  ctx.fillRect(cx - 2, baseY - height * 0.16, 4, height * 0.16);
  const greens = ['#2e5d3a', '#35704a', '#3f8555'];
  for (let i = 0; i < 3; i++) {
    const w = height * (0.62 - i * 0.16);
    const yBase = baseY - height * (0.12 + i * 0.27);
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, yBase);
    ctx.lineTo(cx + (seed - 0.5) * 4, yBase - height * 0.42);
    ctx.lineTo(cx + w / 2, yBase);
    ctx.closePath();
    ctx.fill();
  }
}

function drawColumn(ctx, cx, baseY, height, theme) {
  const w = 11;
  ctx.fillStyle = shade(theme.stone, -6);
  ctx.fillRect(cx - w / 2, baseY - height, w, height);
  ctx.fillStyle = shade(theme.stone, 14);
  ctx.fillRect(cx - w / 2 - 2.5, baseY - height - 5, w + 5, 6);
  ctx.fillRect(cx - w / 2 - 2.5, baseY - 4, w + 5, 5);
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 2, baseY - height + 3);
  ctx.lineTo(cx - 2, baseY - 6);
  ctx.moveTo(cx + 2.5, baseY - height + 3);
  ctx.lineTo(cx + 2.5, baseY - 6);
  ctx.stroke();
  ctx.fillStyle = 'rgba(90,160,110,0.55)';
  ctx.beginPath();
  ctx.ellipse(cx + 3, baseY - height * 0.55, 4.5, 7, 0.4, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------- units
// A unit token centred on (cx, cy) with radius r. `opts`: facing (1/-1),
// t for idle bob, flash 0..1 white hit-flash, dim for already-acted.
export function drawUnit(ctx, unit, cx, cy, r, opts = {}) {
  const c = CLASSES[unit.classKey];
  const facing = opts.facing || (unit.side === 'hero' ? 1 : -1);
  const bob = Math.sin((opts.t || 0) * 2.4 + unit.bobSeed) * r * 0.045;
  const y = cy + bob;

  // Ground shadow + team ring.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.92, r * 0.78, r * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = unit.side === 'hero' ? 'rgba(255,217,119,0.9)' : 'rgba(255,96,80,0.9)';
  ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.92, r * 0.8, r * 0.28, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.translate(cx, y);
  ctx.scale(facing, 1);
  if (opts.dim) ctx.globalAlpha = 0.55;
  const s = r / 26; // authored at r=26
  ctx.scale(s, s);
  ctx.lineJoin = 'round';

  const body = (color, dark) => {
    // Cloak / robe: a bell from shoulders to hem.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-13, 22);
    ctx.quadraticCurveTo(-15, -2, -8, -12);
    ctx.lineTo(8, -12);
    ctx.quadraticCurveTo(15, -2, 13, 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(2, -12);
    ctx.lineTo(8, -12);
    ctx.quadraticCurveTo(15, -2, 13, 22);
    ctx.lineTo(4, 22);
    ctx.closePath();
    ctx.fill();
  };
  const head = (skin = '#e8c39a') => {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0, -17, 7.5, 0, Math.PI * 2);
    ctx.fill();
  };
  const eyes = (color = '#22252e') => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(2.6, -17, 1.15, 0, Math.PI * 2);
    ctx.arc(6.4, -17, 1.15, 0, Math.PI * 2);
    ctx.fill();
  };

  switch (unit.classKey) {
    case 'knight': {
      body(c.color, c.dark);
      // Tower shield on the front arm.
      ctx.fillStyle = '#8d8a7c';
      roundRect(ctx, 7, -8, 13, 26, 4);
      ctx.fill();
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.moveTo(13.5, -4); ctx.lineTo(17, 4); ctx.lineTo(13.5, 14); ctx.lineTo(10, 4);
      ctx.closePath(); ctx.fill();
      // Sword raised behind.
      ctx.strokeStyle = '#d7dde8';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-10, 2); ctx.lineTo(-19, -16); ctx.stroke();
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-13, -2); ctx.lineTo(-7, 5); ctx.stroke();
      // Plumed helm.
      head('#c8ccd4');
      ctx.fillStyle = '#aeb4c0';
      ctx.beginPath(); ctx.arc(0, -18, 8.4, Math.PI, 0); ctx.fill();
      ctx.fillRect(-8.4, -18, 16.8, 3);
      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.moveTo(-2, -26);
      ctx.quadraticCurveTo(8, -32, 15, -24);
      ctx.quadraticCurveTo(6, -25, 1, -21);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#22252e';
      ctx.fillRect(1, -17.5, 7, 2);
      break;
    }
    case 'archer': {
      body(c.color, c.dark);
      // Bow held forward, string drawn.
      ctx.strokeStyle = '#6d4a26';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(12, -4, 17, -1.25, 1.25);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240,240,230,0.85)';
      ctx.lineWidth = 1.2;
      const bx = 12 + Math.cos(1.25) * 17;
      const by = Math.sin(1.25) * 17;
      ctx.beginPath();
      ctx.moveTo(bx, -4 - by); ctx.lineTo(4, -4); ctx.lineTo(bx, -4 + by);
      ctx.stroke();
      ctx.strokeStyle = '#d7dde8';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(2, -4); ctx.lineTo(24, -4); ctx.stroke();
      // Quiver on the back.
      ctx.fillStyle = '#6d4a26';
      ctx.save(); ctx.translate(-10, -2); ctx.rotate(0.5);
      ctx.fillRect(-3, -12, 6, 18); ctx.restore();
      head();
      // Hood.
      ctx.fillStyle = c.dark;
      ctx.beginPath();
      ctx.arc(-0.5, -18, 9, Math.PI * 0.85, Math.PI * 2.05);
      ctx.quadraticCurveTo(6, -12, 2, -10);
      ctx.quadraticCurveTo(-8, -10, -9.5, -16);
      ctx.closePath(); ctx.fill();
      eyes();
      break;
    }
    case 'mage': {
      body(c.color, c.dark);
      // Staff with a cinder orb.
      ctx.strokeStyle = '#4a3520';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(13, 20); ctx.lineTo(17, -20); ctx.stroke();
      const glow = 0.7 + Math.sin((opts.t || 0) * 4 + unit.bobSeed) * 0.3;
      ctx.fillStyle = `rgba(255,140,60,${glow})`;
      ctx.beginPath(); ctx.arc(17.5, -24, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd9a0';
      ctx.beginPath(); ctx.arc(17.5, -24, 2.4, 0, Math.PI * 2); ctx.fill();
      head();
      // Pointed hat, bent tip.
      ctx.fillStyle = c.dark;
      ctx.beginPath();
      ctx.moveTo(-10, -21);
      ctx.quadraticCurveTo(-2, -38, 10, -40);
      ctx.quadraticCurveTo(4, -30, 9, -21);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.ellipse(0, -21, 12, 3.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.accent;
      ctx.beginPath(); ctx.arc(-3, -30, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(2, -25, 1.3, 0, Math.PI * 2); ctx.fill();
      eyes();
      // Beard.
      ctx.fillStyle = '#d8d2c4';
      ctx.beginPath();
      ctx.moveTo(-4, -12); ctx.lineTo(7, -12); ctx.lineTo(2, 0);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'cleric': {
      body(c.color, c.dark);
      // Sun-disc staff.
      ctx.strokeStyle = '#8a7f5c';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(13, 20); ctx.lineTo(15, -14); ctx.stroke();
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(15, -20, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = c.accent;
      ctx.beginPath(); ctx.arc(15, -20, 2.2, 0, Math.PI * 2); ctx.fill();
      head();
      // Mitre with a gold band + halo ring.
      ctx.strokeStyle = 'rgba(255,217,119,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, -29, 9, 3, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#f4efe0';
      ctx.beginPath();
      ctx.moveTo(-7, -20); ctx.lineTo(0, -33); ctx.lineTo(7, -20);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = c.accent;
      ctx.fillRect(-7, -22, 14, 3);
      eyes();
      break;
    }
    case 'rogue': {
      body(c.color, c.dark);
      // Two daggers, one high one low.
      ctx.strokeStyle = '#d7dde8';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(10, -2); ctx.lineTo(21, -11); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9, 10); ctx.lineTo(19, 15); ctx.stroke();
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(7, 1); ctx.lineTo(11, -4); ctx.stroke();
      head();
      // Mask + swept hair.
      ctx.fillStyle = c.dark;
      ctx.beginPath(); ctx.arc(0, -19, 8.6, Math.PI * 0.95, Math.PI * 2.02); ctx.fill();
      ctx.fillRect(-1, -16.5, 9.5, 5);
      ctx.fillStyle = '#e8f6f8';
      ctx.beginPath();
      ctx.arc(3, -17.5, 1.2, 0, Math.PI * 2);
      ctx.arc(6.6, -17.5, 1.2, 0, Math.PI * 2);
      ctx.fill();
      // Scarf tail.
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.moveTo(-6, -11);
      ctx.quadraticCurveTo(-18, -8 + Math.sin((opts.t || 0) * 3) * 2, -20, 2);
      ctx.quadraticCurveTo(-12, 0, -7, -5);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'husk': {
      body(c.color, c.dark);
      // Rust hook.
      ctx.strokeStyle = '#7a5a3a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(10, 8); ctx.lineTo(18, -8);
      ctx.quadraticCurveTo(23, -14, 17, -16);
      ctx.stroke();
      head('#9db8a4');
      // Lank wet hair.
      ctx.fillStyle = '#2c4036';
      ctx.beginPath(); ctx.arc(0, -19, 8.6, Math.PI * 0.9, Math.PI * 2.05); ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(-7 + i * 4, -19, 2.4, 9 + (i % 2) * 4);
      }
      eyes('#d8ffe2');
      // Tattered hem.
      ctx.fillStyle = c.dark;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-12 + i * 7, 22); ctx.lineTo(-8.5 + i * 7, 15); ctx.lineTo(-5 + i * 7, 22);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'stinger': {
      body(c.color, c.dark);
      ctx.strokeStyle = '#e8e2cc';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(22, -6); ctx.stroke();
      head('#d9b98a');
      // Reed crest.
      ctx.strokeStyle = '#8a9a4a';
      ctx.lineWidth = 2.2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 3, -24);
        ctx.quadraticCurveTo(i * 6, -33, i * 9, -34);
        ctx.stroke();
      }
      ctx.fillStyle = c.dark;
      ctx.beginPath(); ctx.arc(0, -19, 8.4, Math.PI, 0); ctx.fill();
      eyes();
      break;
    }
    case 'cultist': {
      body(c.color, c.dark);
      // Tide orb between raised hands.
      const pulse = 0.65 + Math.sin((opts.t || 0) * 3.4 + unit.bobSeed) * 0.35;
      ctx.fillStyle = `rgba(90,170,255,${pulse})`;
      ctx.beginPath(); ctx.arc(15, -12, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dff0ff';
      ctx.beginPath(); ctx.arc(15, -12, 2.2, 0, Math.PI * 2); ctx.fill();
      head('#c9b8a8');
      // Deep hood, face in shadow.
      ctx.fillStyle = c.dark;
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.quadraticCurveTo(-12, -28, 0, -30);
      ctx.quadraticCurveTo(12, -28, 10, -8);
      ctx.quadraticCurveTo(4, -13, -4, -13);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#141a2e';
      ctx.beginPath(); ctx.ellipse(2, -18, 5.5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      eyes('#9fd0ff');
      break;
    }
    case 'acolyte': {
      body(c.color, c.dark);
      // Pale brand: a small white flame on a rod.
      ctx.strokeStyle = '#6d7885';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(12, 18); ctx.lineTo(14, -12); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.moveTo(14, -22);
      ctx.quadraticCurveTo(19, -15, 14, -11);
      ctx.quadraticCurveTo(9, -15, 14, -22);
      ctx.fill();
      head('#e3d5c8');
      ctx.fillStyle = '#eef1f4';
      ctx.beginPath();
      ctx.moveTo(-8, -14);
      ctx.quadraticCurveTo(-9, -29, 0, -30);
      ctx.quadraticCurveTo(9, -29, 8, -14);
      ctx.quadraticCurveTo(3, -18, -3, -18);
      ctx.closePath(); ctx.fill();
      eyes('#5a6a7a');
      break;
    }
    case 'brute': {
      // Broader body, drawn bigger via the caller's radius.
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.moveTo(-17, 24);
      ctx.quadraticCurveTo(-20, -4, -11, -14);
      ctx.lineTo(11, -14);
      ctx.quadraticCurveTo(20, -4, 17, 24);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = c.dark;
      ctx.beginPath();
      ctx.moveTo(3, -14); ctx.lineTo(11, -14);
      ctx.quadraticCurveTo(20, -4, 17, 24); ctx.lineTo(5, 24);
      ctx.closePath(); ctx.fill();
      // The drowned bell itself, swung like a mace.
      ctx.strokeStyle = '#5c4a2a';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(12, 6); ctx.lineTo(20, -10); ctx.stroke();
      ctx.fillStyle = '#b08d3f';
      ctx.beginPath();
      ctx.moveTo(13, -8);
      ctx.quadraticCurveTo(14, -24, 21, -25);
      ctx.quadraticCurveTo(28, -24, 29, -8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8a6c2a';
      ctx.fillRect(12, -9, 18, 4);
      ctx.beginPath(); ctx.arc(21, -4, 3, 0, Math.PI * 2); ctx.fill();
      head('#c8a888');
      // Horned helm.
      ctx.fillStyle = '#4a4f58';
      ctx.beginPath(); ctx.arc(0, -18, 9.4, Math.PI, 0); ctx.fill();
      ctx.fillRect(-9.4, -18, 18.8, 3.4);
      ctx.strokeStyle = '#d8cfb8';
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(-8, -22); ctx.quadraticCurveTo(-16, -26, -17, -33); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -22); ctx.quadraticCurveTo(16, -26, 17, -33); ctx.stroke();
      eyes('#ffb36b');
      break;
    }
    default: {
      body(c.color, c.dark);
      head();
      eyes();
    }
  }

  if (opts.flash > 0) {
    ctx.globalAlpha = Math.min(1, opts.flash) * 0.85;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, -4, 17, 27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Guard shield pip.
  if (unit.guard > 0) {
    ctx.fillStyle = '#7db4ff';
    ctx.strokeStyle = '#eaf3ff';
    ctx.lineWidth = 1.4;
    const gx = cx + r * 0.72;
    const gy = cy - r * 0.72;
    ctx.beginPath();
    ctx.moveTo(gx, gy - 7);
    ctx.lineTo(gx + 6, gy - 4);
    ctx.lineTo(gx + 6, gy + 2);
    ctx.quadraticCurveTo(gx + 6, gy + 7, gx, gy + 9);
    ctx.quadraticCurveTo(gx - 6, gy + 7, gx - 6, gy + 2);
    ctx.lineTo(gx - 6, gy - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

// HP bar + name plate under a board token.
export function drawUnitPlate(ctx, unit, cx, cy, r) {
  const w = r * 2.1;
  const x = cx - w / 2;
  const y = cy + r * 1.08;
  ctx.fillStyle = 'rgba(10,14,22,0.78)';
  roundRect(ctx, x - 2, y - 2, w + 4, 13, 4);
  ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = unit.side === 'hero' ? '#57c96b' : '#e05252';
  if (frac < 0.32) ctx.fillStyle = '#f0a13c';
  roundRect(ctx, x, y, Math.max(3, w * frac), 5, 2.5);
  ctx.fill();
  ctx.fillStyle = '#f2e6c8';
  ctx.font = '600 9.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${unit.hp}`, cx, y + 10.5);
}
