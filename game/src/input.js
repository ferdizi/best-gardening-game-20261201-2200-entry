// Petalbrook — mouse and keyboard. One job: turn browser events into game
// coordinates and key actions. Hit-testing lives in render.js; dispatch lives
// in main.js.
import { CANVAS_W, CANVAS_H } from './config.js';

export function canvasPoint(event, canvas) {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * CANVAS_W;
  const y = ((event.clientY - rect.top) / rect.height) * CANVAS_H;
  return { x, y, inside: x >= 0 && x <= CANVAS_W && y >= 0 && y <= CANVAS_H };
}

export function attachInput(canvas, handlers) {
  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPoint(event, canvas);
    handlers.onMove(p.x, p.y, p.inside);
  });
  canvas.addEventListener('pointerleave', () => {
    handlers.onMove(-1, -1, false);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = canvasPoint(event, canvas);
    handlers.onPointer(p.x, p.y);
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ') {
      event.preventDefault();
      handlers.onKey('endday');
    } else if (key >= '1' && key <= '4') {
      handlers.onKey(`seed${Number(key) - 1}`);
    } else if (key === 'm') {
      handlers.onKey('mute');
    } else if (key === 'h') {
      handlers.onKey('help');
    } else if (key === 'r') {
      handlers.onKey('refill');
    }
  });
}
