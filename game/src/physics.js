// physics.js — TIMBERFALL's own verlet physics engine.
// Points with previous positions, beams as distance constraints that snap
// under strain, ropes that only pull, balls that collide with beams.
// No library: every number below is tuned by hand in this file.
export const GRAVITY = 1500; // px / s^2
export const WORLD_W = 1280;
export const WORLD_H = 720;

export const MATERIALS = {
  wood:  { cost: 4,  breakStrain: 0.055, stiff: 1.0,  color: '#8a5a2b', dark: '#6b4420', width: 7 },
  steel: { cost: 10, breakStrain: 0.11,  stiff: 1.0,  color: '#7d8aa0', dark: '#5b6779', width: 5 },
  plank: { cost: 3,  breakStrain: 0.04,  stiff: 0.9,  color: '#b98a4a', dark: '#96692f', width: 9 },
  rope:  { cost: 2,  breakStrain: 0.16,  stiff: 0.6,  color: '#d8c08a', dark: '#b39a5e', width: 2 },
};

export function makePoint(x, y, opts = {}) {
  return {
    x, y, ox: x, oy: y,
    pinned: !!opts.pinned,
    mass: opts.mass ?? 1,
    radius: opts.radius ?? 4,
    kind: opts.kind ?? 'joint', // joint | ball | crate | cart
    dead: false,
  };
}

export function makeBeam(a, b, type) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return {
    a, b, type,
    rest: Math.hypot(dx, dy),
    strain: 0,
    stress: 0, // 0..1, fraction of breaking strain — drives the colour
    broken: false,
    overFrames: 0,
  };
}

export function makeRope(a, b) {
  return { a, b, rest: Math.hypot(a.x - b.x, a.y - b.y), type: 'rope' };
}

export class World {
  constructor() {
    this.points = [];
    this.beams = [];
    this.ropes = [];
    this.balls = []; // loose round weights: points with radius + collide
    this.colliders = []; // points that rest on beams: balls + cart corners
    this.particles = [];
    this.wind = 0; // current horizontal wind force, px/s^2
    this.windTarget = 0;
    this.quake = 0; // 0..1 shake strength right now
    this.time = 0;
    this.brokenCount = 0;
    this.splashes = 0;
  }

  addPoint(p) { this.points.push(p); return p; }
  addBeam(b) { this.beams.push(b); return b; }
  addRope(r) { this.ropes.push(r); return r; }

  spawnBall(x, y, r = 14, mass = 3) {
    const p = makePoint(x, y, { mass, radius: r, kind: 'ball' });
    this.points.push(p);
    this.balls.push(p);
    this.colliders.push(p);
    return p;
  }

  // A point that rests on beams instead of falling through them (cart corners).
  addCollider(p) {
    this.colliders.push(p);
    return p;
  }

  burst(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * 260;
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120,
        life: 0.5 + Math.random() * 0.7, max: 1, size: 2 + Math.random() * 4, color,
      });
    }
    if (this.particles.length > 600) this.particles.splice(0, this.particles.length - 600);
  }

  // One fixed step. dt in seconds. ground: function(x) -> ground top y, or null for gap.
  step(dt, ground, waterY) {
    this.time += dt;
    // Wind gusts wander toward their target.
    this.wind += (this.windTarget - this.wind) * Math.min(1, dt * 1.5);
    // Quake shake as a horizontal acceleration, px/s^2, jittering each step.
    const shakeX = this.quake > 0 ? (Math.random() - 0.5) * this.quake * 1600 : 0;

    for (const p of this.points) {
      if (p.dead || p.pinned) continue;
      const vx = (p.x - p.ox) * 0.995;
      const vy = (p.y - p.oy) * 0.995;
      p.ox = p.x; p.oy = p.y;
      // Verlet: position += velocity + acceleration * dt^2.
      p.x += vx + (this.wind / p.mass + shakeX) * dt * dt;
      p.y += vy + GRAVITY * dt * dt;
    }

    // Solve constraints several passes: beams hold, ropes only pull.
    const passes = 10;
    for (let it = 0; it < passes; it++) {
      for (const b of this.beams) {
        if (b.broken) continue;
        solveBeam(b);
      }
      for (const r of this.ropes) solveRope(r);
    }

    // Strain + breaking, measured after solving.
    for (const b of this.beams) {
      if (b.broken) continue;
      const len = Math.hypot(b.a.x - b.b.x, b.a.y - b.b.y);
      const mat = MATERIALS[b.type] ?? MATERIALS.wood;
      b.strain = Math.abs(len - b.rest) / b.rest;
      b.stress = Math.min(1, b.strain / mat.breakStrain);
      if (b.strain > mat.breakStrain) {
        b.overFrames++;
        if (b.overFrames >= 2) {
          b.broken = true;
          this.brokenCount++;
          const mx = (b.a.x + b.b.x) / 2;
          const my = (b.a.y + b.b.y) / 2;
          this.burst(mx, my, 14, mat.color);
        }
      } else {
        b.overFrames = 0;
      }
    }

    // Balls and cart corners rest on beams: push them out of any beam
    // segment they sink into (never their own beams).
    for (const c of this.colliders) {
      if (c.dead) continue;
      for (const b of this.beams) {
        if (b.broken || b.a === c || b.b === c) continue;
        collidePointSegment(c, b.a, b.b);
      }
    }

    // Ground + water. The ground is a cliff-top surface: only catch a
    // point that was above it last step and is falling onto it. A point
    // already below the surface (the truss hanging under the deck, at the
    // cliff edge) is in the air over the gap, not on the ground — pushing
    // it up to the surface would teleport the whole truss.
    for (const p of this.points) {
      if (p.dead || p.pinned) continue;
      const g = ground ? ground(p.x) : null;
      if (g !== null && p.y + p.radius > g && p.oy + p.radius <= g) {
        p.y = g - p.radius;
        // friction on the ground: damp horizontal drift
        p.ox = p.x - (p.x - p.ox) * 0.6;
      }
      if (waterY !== undefined && p.y > waterY) {
        if (!p.splash) {
          p.splash = true;
          this.splashes++;
          this.burst(p.x, waterY, 10, '#7fc4e8');
        }
        // sink slowly, heavy drag in water
        p.oy = p.y - (p.y - p.oy) * 0.2;
        p.ox = p.x - (p.x - p.ox) * 0.2;
        if (p.y > waterY + 90) p.dead = true;
      }
    }

    // Particles.
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.vy += GRAVITY * 0.4 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    this.beams = this.beams.filter((b) => !b.broken || b.a && b.b);
  }

  // Worst stress among live beams, 0..1. The stability meter reads this.
  maxStress() {
    let m = 0;
    for (const b of this.beams) if (!b.broken) m = Math.max(m, b.stress);
    return m;
  }

  liveBeamCount() {
    return this.beams.filter((b) => !b.broken).length;
  }
}

function solveBeam(b) {
  const dx = b.b.x - b.a.x;
  const dy = b.b.y - b.a.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const diff = (dist - b.rest) / dist;
  const mat = MATERIALS[b.type] ?? MATERIALS.wood;
  const k = 0.5 * mat.stiff;
  const wa = b.a.pinned ? 0 : 1 / b.a.mass;
  const wb = b.b.pinned ? 0 : 1 / b.b.mass;
  const sum = wa + wb;
  if (sum === 0) return;
  const fa = (wa / sum) * k;
  const fb = (wb / sum) * k;
  b.a.x += dx * diff * fa;
  b.a.y += dy * diff * fa;
  b.b.x -= dx * diff * fb;
  b.b.y -= dy * diff * fb;
}

function solveRope(r) {
  const dx = r.b.x - r.a.x;
  const dy = r.b.y - r.a.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  if (dist <= r.rest) return; // slack rope does nothing
  const diff = (dist - r.rest) / dist;
  const wa = r.a.pinned ? 0 : 1 / r.a.mass;
  const wb = r.b.pinned ? 0 : 1 / r.b.mass;
  const sum = wa + wb;
  if (sum === 0) return;
  r.a.x += dx * diff * 0.5 * (wa / sum) * 2 * 0.5;
  r.a.y += dy * diff * 0.5 * (wa / sum) * 2 * 0.5;
  r.b.x -= dx * diff * 0.5 * (wb / sum) * 2 * 0.5;
  r.b.y -= dy * diff * 0.5 * (wb / sum) * 2 * 0.5;
}

function collidePointSegment(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 0.0001;
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + dx * t;
  const cy = a.y + dy * t;
  const px = p.x - cx;
  const py = p.y - cy;
  const d = Math.hypot(px, py) || 0.0001;
  const minD = p.radius + 3;
  if (d < minD) {
    const push = (minD - d) / d;
    if (!p.pinned) {
      p.x += px * push;
      p.y += py * push;
    }
    // The load presses back: a weight resting on a beam pushes its ends
    // down a little, so the deck visibly sags under the cart — but only a
    // little, or the cart digs its own pothole and stalls.
    if (py < 0) {
      const load = -py * push * 0.06;
      if (!a.pinned) a.y += load * 0.5;
      if (!b.pinned) b.y += load * 0.5;
    }
  }
}
