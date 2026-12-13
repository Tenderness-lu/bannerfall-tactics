// Mouse and keyboard input. Translates raw events into game actions:
// tile clicks, hovers, button presses and named keys. main.js decides
// what each action means in the current mode.

import { BOARD, COLS, ROWS } from './config.js';

export function attachInput(canvas, G, actions) {
  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 800,
    };
  };

  const tileAtPoint = (p) => {
    const tx = Math.floor((p.x - BOARD.x) / BOARD.tile);
    const ty = Math.floor((p.y - BOARD.y) / BOARD.tile);
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return null;
    return { x: tx, y: ty };
  };

  canvas.addEventListener('mousemove', (event) => {
    const p = toLogical(event);
    G.ui.mouse = p;
    G.ui.cursorVisible = false;
    actions.hover(tileAtPoint(p));
  });

  canvas.addEventListener('mousedown', (event) => {
    const p = toLogical(event);
    G.ui.mouse = p;
    actions.anyInput();
    if (event.button === 2) {
      actions.cancel();
      return;
    }
    if (event.button !== 0) return;
    // Buttons first: they are drawn over the board and rail.
    for (let i = G.buttons.length - 1; i >= 0; i--) {
      const b = G.buttons[i];
      if (!b.disabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        actions.button(b.id);
        return;
      }
    }
    const tile = tileAtPoint(p);
    if (tile) actions.tileClick(tile.x, tile.y);
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(key)) {
      event.preventDefault();
    }
    if (event.repeat && !key.startsWith('Arrow')) return;
    actions.anyInput();
    actions.key(key);
  });
}
