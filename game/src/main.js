// main.js — TIMBERFALL: build bridges and towers from timber, then test
// them against gravity, wind, the load cart and earthquakes. The game loop,
// the challenge state (12 spans, 8 quake trials, sandbox) and the HUD live
// here; physics lives in physics.js, levels in world.js, art in render.js.
import { World, makePoint, makeBeam, makeRope, GRAVITY } from './physics.js';
import { SPANS, QUAKES, GROUND_Y, WATER_Y, spanGeometry, makeGround, flatGround, addSpanAnchors, buildTrussBridge, buildTower, buildCart, beamCost } from './world.js';
import { drawScene } from './render.js';
import { TOOLS, bindKeyboard, bindPointer } from './input.js';
import { sfx } from './audio.js';

const W = 1280;
const H = 720;
const STEP = 1 / 60;

// Deterministic scenery so screenshots are stable run to run.
function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mode = 'span'; // span | quake | sandbox
    this.spanIndex = 0;
    this.quakeIndex = 0;
    this.tool = 'wood';
    this.testing = false;
    this.result = null; // null | 'pass' | 'fail'
    this.message = '';
    this.score = 0;
    this.spansCleared = 0;
    this.spent = 0;
    this.time = 0;
    this.testTime = 0;
    this.quakeTime = 0;
    this.ghost = null;
    this.cart = null;
    this.anchors = [];
    this.spanGeo = spanGeometry(0);
    this.quakes = QUAKES;
    this.clouds = [];
    this.trees = [];
    const rnd = mulberry(20261129);
    for (let i = 0; i < 6; i++) this.clouds.push({ x: rnd() * 1280, y: 50 + rnd() * 130, s: 0.7 + rnd() * 0.6 });
    for (let i = 0; i < 14; i++) this.trees.push({ x: 20 + rnd() * 1240, y: GROUND_Y - 2 });
    this.world = new World();
    this.startChallenge();
  }

  get budget() {
    if (this.mode === 'sandbox') return 5000;
    if (this.mode === 'quake') return 900;
    return SPANS[this.spanIndex].budget;
  }
  get remaining() { return Math.max(0, this.budget - this.spent); }

  currentName() {
    if (this.mode === 'span') return `Span ${this.spanIndex + 1}/12 — ${SPANS[this.spanIndex].name}`;
    if (this.mode === 'quake') return `Quake Trial ${this.quakeIndex + 1}/8 — ${QUAKES[this.quakeIndex].name}`;
    return 'Sandbox — free build';
  }

  currentHint() {
    if (this.mode === 'span') return SPANS[this.spanIndex].hint;
    if (this.mode === 'quake') return QUAKES[this.quakeIndex].hint;
    return 'Build anything. Balls, crates and wind are free to play with.';
  }

  startChallenge() {
    this.world = new World();
    this.cart = null;
    this.testing = false;
    this.result = null;
    this.spent = 0;
    this.testTime = 0;
    this.quakeTime = 0;
    this.ghost = null;
    if (this.mode === 'span') {
      this.spanGeo = spanGeometry(this.spanIndex);
      this.ground = makeGround(this.spanIndex);
      this.anchors = addSpanAnchors(this.world, this.spanIndex);
      this.world.windTarget = SPANS[this.spanIndex].wind * 90;
    } else {
      this.ground = flatGround();
      this.anchors = [];
      this.spanGeo = spanGeometry(0);
      this.world.windTarget = this.mode === 'sandbox' ? 60 : 0;
    }
    this.message = this.currentHint();
    this.updateHud();
  }

  selectTool(id) {
    this.tool = id;
    this.updateHud();
  }

  setMode(mode) {
    this.mode = mode;
    this.spanIndex = 0;
    this.quakeIndex = 0;
    this.startChallenge();
  }

  nextChallenge() {
    if (this.mode === 'span') this.spanIndex = (this.spanIndex + 1) % SPANS.length;
    else if (this.mode === 'quake') this.quakeIndex = (this.quakeIndex + 1) % QUAKES.length;
    this.startChallenge();
  }

  // --- building -----------------------------------------------------------
  placeBeam(start, end) {
    if (this.testing) return;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.hypot(dx, dy);
    if (len < 20 || len > 260) { this.message = 'Beams run 20–260 px. Drag a shorter span.'; this.updateHud(); return; }
    const type = this.tool === 'rope' ? 'rope' : this.tool;
    if (!['wood', 'steel', 'plank', 'rope'].includes(type)) return;
    const cost = beamCost(type, len);
    if (cost > this.remaining) { this.message = `Not enough budget — that ${type} costs $${cost}, you have $${this.remaining}.`; this.updateHud(); return; }
    const a = start.fresh ? this.world.addPoint(makePoint(start.x, start.y, {})) : start;
    const b = end.fresh ? this.world.addPoint(makePoint(end.x, end.y, {})) : end;
    if (a === b) return;
    if (type === 'rope') this.world.addRope(makeRope(a, b));
    else this.world.addBeam(makeBeam(a, b, type));
    this.spent += cost;
    sfx.place();
    this.message = `${type} placed — $${cost}. ${this.currentHint()}`;
    this.updateHud();
  }

  eraseAt(x, y) {
    let best = null;
    let bestD = 22;
    for (const b of this.world.beams) {
      if (b.broken) continue;
      const mx = (b.a.x + b.b.x) / 2;
      const my = (b.a.y + b.b.y) / 2;
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) { best = b; bestD = d; }
    }
    if (best) {
      best.broken = true;
      this.spent = Math.max(0, this.spent - Math.floor(beamCost(best.type, best.rest) / 2));
      sfx.erase();
      this.message = 'Beam removed — half refunded.';
    }
    this.updateHud();
  }

  dropBall(x, y) {
    if (this.testing) return;
    if (this.remaining < 20) { this.message = 'Not enough budget for a weight ball ($20).'; this.updateHud(); return; }
    this.world.spawnBall(x, y, 14, 3);
    this.spent += 20;
    sfx.place();
    this.updateHud();
  }

  clearBuild() {
    if (this.testing) return;
    this.startChallenge();
    this.message = 'Cleared. Build again — triangles hold, squares fold.';
    this.updateHud();
  }

  loadExample() {
    if (this.testing || this.mode !== 'span') return;
    const { beams } = buildTrussBridge(this.world, this.spanIndex, 1.0);
    const cost = beams.reduce((s, b) => s + beamCost(b.type, b.rest), 0);
    if (cost > this.remaining) {
      // Undo: the example does not fit this span's budget.
      for (const b of beams) b.broken = true;
      this.message = `The example truss costs $${cost} — over your $${this.remaining} budget. Build lighter.`;
    } else {
      this.spent += cost;
      this.message = 'Example truss loaded. Press TEST (Space) to send the cart across.';
    }
    sfx.place();
    this.updateHud();
  }

  // --- testing ------------------------------------------------------------
  toggleTest() {
    if (this.testing) { this.stopTest('Test stopped. Keep building.'); return; }
    if (this.mode === 'span') {
      const { left } = this.spanGeo;
      this.cart = buildCart(this.world, left - 90, GROUND_Y - 40, SPANS[this.spanIndex].cart);
      this.message = 'Cart rolling! If it reaches the far bank, the span is yours.';
    } else if (this.mode === 'quake') {
      const q = QUAKES[this.quakeIndex];
      this.world.quake = q.intensity;
      this.message = `${q.name}: survive ${q.seconds}s of shaking!`;
      sfx.quake();
    } else {
      this.message = 'Sandbox test: gravity, wind and balls are live. Space to stop.';
    }
    this.testing = true;
    this.testTime = 0;
    this.quakeTime = 0;
    this.result = null;
    this.updateHud();
  }

  stopTest(msg) {
    this.testing = false;
    this.world.quake = 0;
    this.world.windTarget = this.mode === 'span' ? SPANS[this.spanIndex].wind * 90 : 60;
    if (msg) this.message = msg;
    this.updateHud();
  }

  gust(dir = 1) {
    this.world.windTarget = 420 * dir;
    setTimeout(() => { if (!this.testing) this.world.windTarget = this.mode === 'span' ? SPANS[this.spanIndex].wind * 90 : 60; }, 1600);
    sfx.gust();
    this.message = dir > 0 ? 'Wind gust → blowing right!' : 'Wind gust ← blowing left!';
    this.updateHud();
  }

  shake() {
    if (this.mode !== 'quake' && !this.testing) { this.message = 'Quakes live in Quake Trials — switch mode above.'; this.updateHud(); return; }
    this.world.quake = Math.max(this.world.quake, 0.55);
    sfx.quake();
    this.message = 'The ground shakes!';
    this.updateHud();
  }

  pass() {
    this.result = 'pass';
    const bonus = this.remaining;
    this.score += 100 + bonus;
    if (this.mode === 'span') this.spansCleared = Math.max(this.spansCleared, this.spanIndex + 1);
    sfx.win();
    this.testing = false;
    this.world.quake = 0;
    this.message = `CLEARED! +${100 + bonus} points (${this.remaining} budget left). Press N for the next challenge.`;
    this.updateHud();
  }

  fail(reason) {
    this.result = 'fail';
    sfx.lose();
    this.testing = false;
    this.world.quake = 0;
    this.message = `${reason} Press Space to rebuild and try again.`;
    this.updateHud();
  }

  step(dt) {
    this.time += dt;
    for (const c of this.clouds) {
      c.x += dt * (6 + this.world.wind * 0.02);
      if (c.x > 1360) c.x = -90;
    }
    if (!this.testing) {
      // Idle sway: let the world settle gently so build mode feels alive.
      this.world.step(dt, this.ground, WATER_Y);
      return;
    }
    this.testTime += dt;
    // Drive the cart: give its points a steady rightward velocity.
    if (this.cart) {
      for (const p of this.cart.points) {
        if (!p.dead) p.ox = p.x - 3.4;
      }
    }
    const before = this.world.brokenCount;
    this.world.step(dt, this.ground, WATER_Y);
    if (this.world.brokenCount > before) sfx.crack();
    if (this.mode === 'span' && this.cart) {
      const pts = this.cart.points.filter((p) => !p.dead);
      if (pts.length === 0 || pts.every((p) => p.y > WATER_Y - 10)) {
        this.fail('The cart went swimming. The bridge gave way.');
        return;
      }
      const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      if (cx > this.spanGeo.right + 40) { this.pass(); return; }
      if (this.testTime > 30) { this.fail('The cart never made it across in 30 seconds.'); return; }
    }
    if (this.mode === 'quake') {
      this.quakeTime += dt;
      const q = QUAKES[this.quakeIndex];
      this.world.quake = q.intensity * (0.85 + 0.3 * Math.sin(this.time * 2.2));
      const topY = Math.min(...this.world.points.filter((p) => !p.dead && p.kind === 'joint').map((p) => p.y));
      if (this.world.brokenCount > 10 || topY > GROUND_Y - 40) {
        this.fail('The tower came down in the quake.');
        return;
      }
      if (this.quakeTime >= q.seconds) { this.pass(); return; }
    }
    if (this.mode === 'sandbox' && this.testTime > 60) this.stopTest('Sandbox test over — build something else.');
  }

  setDragStart(start, p) { this.dragStart = start; }
  setDragGhost(start, p) {
    if (!start || !p) { this.ghost = null; return; }
    const len = Math.hypot(p.x - start.x, p.y - start.y);
    const type = this.tool === 'rope' ? 'rope' : this.tool;
    this.ghost = { x1: start.x, y1: start.y, x2: p.x, y2: p.y, label: `${type} · ${Math.round(len)}px · $${beamCost(type, len)}` };
  }

  // --- HUD ----------------------------------------------------------------
  updateHud() {
    const $ = (id) => document.getElementById(id);
    const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
    set('hud-title', 'TIMBERFALL');
    set('hud-challenge', this.currentName());
    set('hud-budget', `$${this.remaining} / $${this.budget}`);
    set('hud-score', `Score ${this.score} · Spans ${this.spansCleared}/12`);
    set('hud-hint', this.message);
    set('hud-mode', this.mode === 'span' ? 'BRIDGE SPANS' : this.mode === 'quake' ? 'QUAKE TRIALS' : 'SANDBOX');
    const stability = Math.round((1 - this.world.maxStress()) * 100);
    set('hud-stability', `Stability ${stability}%`);
    const bar = $('stability-bar');
    if (bar) { bar.style.width = `${stability}%`; bar.style.background = stability > 60 ? '#4caf50' : stability > 30 ? '#e8a13c' : '#d63a1e'; }
    const wind = $('hud-wind');
    if (wind) wind.textContent = `Wind ${this.world.windTarget > 200 ? '→→ strong' : this.world.windTarget > 50 ? '→ breeze' : this.world.windTarget < -50 ? '← breeze' : 'calm'}`;
    for (const t of TOOLS) {
      const b = $(`tool-${t.id}`);
      if (b) b.classList.toggle('active', this.tool === t.id);
    }
    const testBtn = $('btn-test');
    if (testBtn) testBtn.textContent = this.testing ? 'STOP TEST' : 'TEST  (Space)';
    const banner = $('result-banner');
    if (banner) {
      banner.style.display = this.result ? 'block' : 'none';
      banner.textContent = this.result === 'pass' ? '★ SPAN CLEARED ★' : this.result === 'fail' ? '✕ COLLAPSED — REBUILD!' : '';
      banner.className = this.result === 'pass' ? 'pass' : 'fail';
    }
  }

  frame() {
    this.step(STEP);
    drawScene(this.ctx, this);
    this.updateHud();
  }

  run() {
    const loop = () => { this.frame(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
}

// --- boot -----------------------------------------------------------------
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const game = new Game(canvas);
window.__timberfall = game;

for (const t of TOOLS) {
  const b = document.getElementById(`tool-${t.id}`);
  if (b) b.addEventListener('click', () => game.selectTool(t.id));
}
const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
on('btn-test', () => game.toggleTest());
on('btn-example', () => game.loadExample());
on('btn-clear', () => game.clearBuild());
on('btn-next', () => game.nextChallenge());
on('mode-span', () => { game.setMode('span'); syncModeButtons(); });
on('mode-quake', () => { game.setMode('quake'); syncModeButtons(); });
on('mode-sandbox', () => { game.setMode('sandbox'); syncModeButtons(); });
function syncModeButtons() {
  for (const m of ['span', 'quake', 'sandbox']) {
    const b = document.getElementById(`mode-${m}`);
    if (b) b.classList.toggle('active', game.mode === m);
  }
}

bindKeyboard(game);
bindPointer(canvas, game);

const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(game, shot);
syncModeButtons();
game.updateHud();
game.run();
