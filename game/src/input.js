// input.js — mouse + keyboard + toolbar. One tool at a time; every tool is
// a button in the toolbar AND a number key, so the game plays either way.
import { GRID } from './world.js';

export const TOOLS = [
  { id: 'wood',  label: 'Wood Beam',  key: '1', cost: '4 / 20px' },
  { id: 'steel', label: 'Steel Beam', key: '2', cost: '10 / 20px' },
  { id: 'plank', label: 'Plank',      key: '3', cost: '3 / 20px' },
  { id: 'rope',  label: 'Rope',       key: '4', cost: '2 / 20px' },
  { id: 'ball',  label: 'Weight Ball', key: '5', cost: '20 each' },
  { id: 'erase', label: 'Eraser',     key: '6', cost: 'free' },
  { id: 'wind',  label: 'Wind Gust',  key: '7', cost: 'free' },
  { id: 'quake', label: 'Quake!',     key: '8', cost: 'free' },
];

export function snap(v) {
  return Math.round(v / GRID) * GRID;
}

// Nearest joint within snap range, or a fresh snapped grid point.
export function pickPoint(world, x, y) {
  let best = null;
  let bestD = 26;
  for (const p of world.points) {
    if (p.dead || p.kind !== 'joint') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { best = p; bestD = d; }
  }
  if (best) return best;
  return { x: snap(x), y: snap(y), fresh: true };
}

export function bindKeyboard(game) {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    const tool = TOOLS.find((t) => t.key === e.key);
    if (tool) { game.selectTool(tool.id); return; }
    if (k === ' ') { e.preventDefault(); game.toggleTest(); }
    else if (k === 'r') { game.loadExample(); }
    else if (k === 'delete' || k === 'backspace') { game.clearBuild(); }
    else if (k === 'g') { game.gust(); }
    else if (k === 'q') { game.shake(); }
    else if (k === 'n') { game.nextChallenge(); }
  });
}

export function bindPointer(canvas, game) {
  let dragging = false;
  let start = null;

  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  };

  canvas.addEventListener('pointerdown', (e) => {
    const p = pos(e);
    const tool = game.tool;
    if (tool === 'ball') { game.dropBall(p.x, p.y); return; }
    if (tool === 'wind') { game.gust(p.x > 640 ? 1 : -1); return; }
    if (tool === 'quake') { game.shake(); return; }
    if (tool === 'erase') { game.eraseAt(p.x, p.y); return; }
    dragging = true;
    start = pickPoint(game.world, p.x, p.y);
    game.setDragStart(start, p);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging || !start) return;
    const p = pos(e);
    game.setDragGhost(start, p);
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!dragging || !start) return;
    const p = pos(e);
    const end = pickPoint(game.world, p.x, p.y);
    game.placeBeam(start, end);
    dragging = false;
    start = null;
    game.setDragGhost(null, null);
  });

  canvas.addEventListener('pointerleave', () => {
    dragging = false;
    start = null;
    game.setDragGhost(null, null);
  });
}
