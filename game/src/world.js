// world.js — the challenges of TIMBERFALL: 12 bridge spans, 8 quake trials,
// plus the valley itself (cliffs, river, ground) and truss builders the
// presets and the "load example" button share.
import { makePoint, makeBeam, MATERIALS } from './physics.js';

export const GROUND_Y = 560;
export const WATER_Y = 660;
export const GRID = 20;

// 12 bridge spans. gap widens, budget tightens, wind and cart weight grow.
export const SPANS = [
  { name: 'First Planks',   gap: 180, budget: 420, cart: 2, wind: 0, quake: 0, hint: 'A short hop. Wood beams + a triangle hold it.' },
  { name: 'Creek Crossing', gap: 220, budget: 480, cart: 2, wind: 0, quake: 0, hint: 'Triangulate: triangles do not fold like squares.' },
  { name: 'Mossy Gap',      gap: 260, budget: 540, cart: 3, wind: 1, quake: 0, hint: 'Wind gusts start here. Low and wide beats tall.' },
  { name: 'Old Mill Run',   gap: 300, budget: 580, cart: 3, wind: 1, quake: 0, hint: 'The cart is heavier now. Double the deck beams.' },
  { name: 'Raven Ravine',   gap: 330, budget: 640, cart: 3, wind: 2, quake: 0, hint: 'Steel costs more but holds three times the strain.' },
  { name: 'Timber Gorge',   gap: 360, budget: 700, cart: 4, wind: 2, quake: 0, hint: 'Ropes from above: hang the deck, do not just prop it.' },
  { name: 'Howling Pass',   gap: 390, budget: 760, cart: 4, wind: 3, quake: 0, hint: 'Strong gusts. Anchor the deck low and tie it down.' },
  { name: 'Fallen Oak',     gap: 420, budget: 820, cart: 4, wind: 3, quake: 1, hint: 'A tremor shakes the anchors. Short beams survive.' },
  { name: 'Storm Chasm',    gap: 450, budget: 880, cart: 5, wind: 3, quake: 1, hint: 'Heavy cart, hard wind. Steel the middle third.' },
  { name: 'Eagle’s Leap',   gap: 480, budget: 940, cart: 5, wind: 3, quake: 2, hint: 'Nearly half a kilometre of air. Truss, truss, truss.' },
  { name: 'Thunder Rift',   gap: 510, budget: 1000, cart: 6, wind: 3, quake: 2, hint: 'Everything at once. Spend every coin on triangles.' },
  { name: 'Timberfall',     gap: 540, budget: 1100, cart: 6, wind: 3, quake: 2, hint: 'The final span. Build it like the valley depends on it.' },
];

// 8 quake trials. Build a tower to the line, then survive the shake.
export const QUAKES = [
  { name: 'Tremor I',   height: 200, intensity: 0.15, seconds: 6, hint: 'A wide base. The tower must reach the red line.' },
  { name: 'Tremor II',  height: 240, intensity: 0.22, seconds: 6, hint: 'Cross-brace every floor or it folds.' },
  { name: 'Tremor III', height: 280, intensity: 0.30, seconds: 7, hint: 'Steel the bottom two floors.' },
  { name: 'Tremor IV',  height: 300, intensity: 0.38, seconds: 7, hint: 'Ropes steady a tall tower — if they are taut.' },
  { name: 'Tremor V',   height: 330, intensity: 0.46, seconds: 8, hint: 'Heavy top, light base: the classic collapse.' },
  { name: 'Tremor VI',  height: 360, intensity: 0.55, seconds: 8, hint: 'Shake hard. Short beams, wide feet.' },
  { name: 'Tremor VII', height: 390, intensity: 0.65, seconds: 9, hint: 'Almost the full valley shake. Brace everything.' },
  { name: 'The Big One', height: 420, intensity: 0.78, seconds: 10, hint: 'Survive ten seconds of the Big One. Good luck.' },
];

export function spanGeometry(spanIndex) {
  const span = SPANS[spanIndex % SPANS.length];
  const gap = span.gap;
  const left = (1280 - gap) / 2;
  return { span, gap, left, right: left + gap };
}

// Ground height at x: cliff tops on both banks, nothing over the gap.
export function makeGround(spanIndex) {
  const { left, right } = spanGeometry(spanIndex);
  return (x) => {
    if (x < left || x > right) return GROUND_Y;
    return null; // the gap: fall to the river
  };
}

// Flat ground for quake trials and sandbox.
export function flatGround() {
  return () => GROUND_Y;
}

// Anchor studs pinned into each cliff edge, where beams may attach.
export function addSpanAnchors(world, spanIndex) {
  const { left, right } = spanGeometry(spanIndex);
  const anchors = [];
  for (const [x, y] of [[left - 40, GROUND_Y], [left, GROUND_Y], [left - 40, GROUND_Y - 60], [right, GROUND_Y], [right + 40, GROUND_Y], [right + 40, GROUND_Y - 60]]) {
    anchors.push(world.addPoint(makePoint(x, y, { pinned: true })));
  }
  return anchors;
}

// Build a truss bridge across the gap: the deck on top, the truss hanging
// BELOW it — so the load cart drives on a clear roadway and the triangles
// carry the load from underneath. (A truss above the deck would put its
// verticals right across the cart's path and wedge it at the first joint.)
// strength 1.0 = full truss; lower = deliberately weak (for the collapse shot).
export function buildTrussBridge(world, spanIndex, strength = 1.0) {
  const { left, right, gap } = spanGeometry(spanIndex);
  const deckY = GROUND_Y;
  const topY = GROUND_Y + 70;
  const joints = [];
  const step = 40;
  const n = Math.round(gap / step);
  for (let i = 0; i <= n; i++) {
    const x = left + (gap * i) / n;
    const a = world.addPoint(makePoint(x, deckY, { pinned: i === 0 || i === n }));
    const b = world.addPoint(makePoint(x, topY, {}));
    joints.push({ deck: a, top: b });
  }
  const beams = [];
  const add = (a, b, type) => {
    const beam = makeBeam(a, b, type);
    world.addBeam(beam);
    beams.push(beam);
    return beam;
  };
  for (let i = 0; i < n; i++) {
    add(joints[i].deck, joints[i + 1].deck, 'wood');
    add(joints[i].top, joints[i + 1].top, 'wood');
    add(joints[i].deck, joints[i].top, 'wood');
    add(joints[i].deck, joints[i + 1].top, 'wood');
    if (strength >= 1.0 || i % 2 === 0) add(joints[i].top, joints[i + 1].deck, 'wood');
  }
  // Weak bridges lose their middle diagonals — that is where they fold.
  if (strength < 1.0) {
    const mid = Math.floor(beams.length / 2);
    for (let k = -2; k <= 2; k++) {
      const b = beams[mid + k];
      if (b) b.broken = true;
    }
  }
  return { joints, beams };
}

// A tower for quake trials: stacked boxes with cross-bracing.
export function buildTower(world, cx, height, floors) {
  const baseY = GROUND_Y;
  const w = 90;
  const floorH = height / floors;
  const joints = [];
  for (let f = 0; f <= floors; f++) {
    const y = baseY - floorH * f;
    const l = world.addPoint(makePoint(cx - w / 2, y, { pinned: f === 0 }));
    const r = world.addPoint(makePoint(cx + w / 2, y, { pinned: f === 0 }));
    joints.push({ l, r });
  }
  const beams = [];
  const add = (a, b, type) => {
    const beam = makeBeam(a, b, type);
    world.addBeam(beam);
    beams.push(beam);
    return beam;
  };
  for (let f = 0; f < floors; f++) {
    add(joints[f].l, joints[f + 1].l, f < 2 ? 'steel' : 'wood');
    add(joints[f].r, joints[f + 1].r, f < 2 ? 'steel' : 'wood');
    add(joints[f].l, joints[f].r, 'plank');
    add(joints[f].l, joints[f + 1].r, 'wood');
    add(joints[f].r, joints[f + 1].l, 'wood');
  }
  return { joints, beams };
}

// The load cart: a heavy little timber wagon that drives across the deck.
export function buildCart(world, x, y, weight = 3) {
  const w = 46;
  const h = 26;
  const mass = 2 + weight;
  const pts = [
    world.addPoint(makePoint(x, y, { mass, radius: 6, kind: 'cart' })),
    world.addPoint(makePoint(x + w, y, { mass, radius: 6, kind: 'cart' })),
    world.addPoint(makePoint(x, y + h, { mass, radius: 7, kind: 'cart' })),
    world.addPoint(makePoint(x + w, y + h, { mass, radius: 7, kind: 'cart' })),
  ];
  for (const p of pts) world.addCollider(p);
  const beams = [];
  const add = (a, b) => {
    const beam = makeBeam(a, b, 'steel');
    beam.rest = Math.hypot(a.x - b.x, a.y - b.y);
    world.addBeam(beam);
    beams.push(beam);
    return beam;
  };
  add(pts[0], pts[1]); add(pts[2], pts[3]); add(pts[0], pts[2]);
  add(pts[1], pts[3]); add(pts[0], pts[3]); add(pts[1], pts[2]);
  return { points: pts, beams, mass };
}

export function beamCost(type, length) {
  const mat = MATERIALS[type] ?? MATERIALS.wood;
  return Math.max(1, Math.ceil(length / 20) * mat.cost);
}
