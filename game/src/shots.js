// shots.js — deterministic screenshot presets. ?shot=bridge|collapse|build|quake
// builds a scene and pre-simulates fixed physics steps at load, so a
// headless screenshot captures the game mid-action, every run the same.
import { buildTrussBridge, buildTower, spanGeometry, GROUND_Y } from './world.js';

const STEP = 1 / 60;

function runSteps(game, n, until) {
  for (let i = 0; i < n; i++) {
    game.step(STEP);
    if (until && until()) break;
  }
}

export function applyShot(game, name) {
  if (name === 'bridge') {
    // Span 4, full truss, cart halfway across the deck.
    game.mode = 'span';
    game.spanIndex = 3;
    game.startChallenge();
    buildTrussBridge(game.world, 3, 1.0);
    game.toggleTest();
    const { left, right } = spanGeometry(3);
    const mid = (left + right) / 2;
    runSteps(game, 400, () => {
      if (!game.cart) return true;
      const cx = game.cart.points.reduce((s, p) => s + p.x, 0) / game.cart.points.length;
      return cx >= mid;
    });
    game.message = 'Span 4 — Old Mill Run. The cart is crossing!';
  } else if (name === 'collapse') {
    // Span 6, a weak truss: the middle gives way under the cart.
    game.mode = 'span';
    game.spanIndex = 5;
    game.startChallenge();
    buildTrussBridge(game.world, 5, 0.45);
    game.toggleTest();
    // Stop as soon as the middle starts to give way, while the cart is
    // still on the bridge — later the cart sinks out of frame.
    runSteps(game, 420, () => game.world.brokenCount >= 3);
    game.message = 'Span 6 — Timber Gorge. The middle folded — rebuild it stronger!';
  } else if (name === 'build') {
    // Span 2 in build mode: a whole truss stands, and the ghost preview
    // shows the next diagonal being placed under the deck.
    game.mode = 'span';
    game.spanIndex = 1;
    game.startChallenge();
    buildTrussBridge(game.world, 1, 1.0);
    const { left } = spanGeometry(1);
    game.selectTool('wood');
    game.ghost = { x1: left + 120, y1: GROUND_Y, x2: left + 170, y2: GROUND_Y + 70, label: 'wood · 86px · $20' };
    runSteps(game, 30, null);
    game.message = 'Build mode: drag from joint to joint. Triangles hold — squares fold.';
  } else if (name === 'quake') {
    // Quake trial 5: a tower mid-shake, dust in the air.
    game.mode = 'quake';
    game.quakeIndex = 4;
    game.startChallenge();
    buildTower(game.world, 640, 330, 6);
    game.toggleTest();
    runSteps(game, 200, null);
    game.message = 'Quake Trial 5 — Tremor V. Hold the tower up for 8 seconds!';
  }
  game.updateHud();
}

export const SHOT_NAMES = ['bridge', 'collapse', 'build', 'quake'];
