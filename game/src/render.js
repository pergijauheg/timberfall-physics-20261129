// render.js — draws the valley. Everything is canvas vector art, no images:
// a timber valley with a river, cliffs, sky, and beams that glow green to
// red as their strain grows, so the player reads stress at a glance.
import { GROUND_Y, WATER_Y } from './world.js';
import { MATERIALS } from './physics.js';

function skyGradient(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#8fc7e8');
  g.addColorStop(0.55, '#cfe8f2');
  g.addColorStop(1, '#f2e3b8');
  return g;
}

// Stress 0..1 -> beam colour: calm green, warm amber, danger red.
export function stressColor(stress, base) {
  if (stress < 0.45) return base;
  if (stress < 0.75) return '#d9931e';
  return '#d63a1e';
}

export function drawScene(ctx, state) {
  const { world, mode, spanIndex, quakeIndex } = state;
  const shake = world.quake * 10;
  const sx = (Math.random() - 0.5) * shake;
  const sy = (Math.random() - 0.5) * shake;
  ctx.save();
  ctx.translate(sx, sy);

  // Sky, sun, drifting clouds.
  ctx.fillStyle = skyGradient(ctx);
  ctx.fillRect(-20, -20, 1320, 760);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(1120, 90, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const c of state.clouds) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 70, 22, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + 40, c.y + 8, 50, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant pine ridge.
  ctx.fillStyle = '#7fae8a';
  ctx.beginPath();
  ctx.moveTo(-20, 480);
  for (let x = -20; x <= 1300; x += 90) ctx.lineTo(x + 45, 400 + ((x * 7) % 40));
  ctx.lineTo(1300, 480); ctx.lineTo(1300, 560); ctx.lineTo(-20, 560); ctx.closePath(); ctx.fill();
  drawPines(ctx, state);

  // Cliffs / ground.
  drawGround(ctx, state);

  // River at the bottom of the gap.
  ctx.fillStyle = '#5fa8d0';
  ctx.fillRect(-20, WATER_Y, 1320, 80);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 5; i++) {
    const rx = ((state.time * 40 + i * 260) % 1340) - 30;
    ctx.fillRect(rx, WATER_Y + 12 + (i % 3) * 14, 60, 3);
  }

  // Quake target line.
  if (mode === 'quake') {
    const q = state.quakes[quakeIndex];
    const lineY = GROUND_Y - q.height;
    ctx.strokeStyle = '#d63a1e';
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(420, lineY); ctx.lineTo(860, lineY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#d63a1e';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('REACH THIS LINE — ' + q.name.toUpperCase(), 430, lineY - 10);
  }

  // Ropes first (under beams), then beams, joints, balls, cart.
  for (const r of world.ropes) {
    ctx.strokeStyle = '#d8c08a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(r.a.x, r.a.y); ctx.lineTo(r.b.x, r.b.y); ctx.stroke();
  }
  for (const b of world.beams) {
    if (b.broken) continue;
    const mat = MATERIALS[b.type] ?? MATERIALS.wood;
    ctx.strokeStyle = stressColor(b.stress, mat.color);
    ctx.lineWidth = mat.width;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(b.a.x, b.a.y); ctx.lineTo(b.b.x, b.b.y); ctx.stroke();
    // Wood grain: a darker centre line.
    if (b.type === 'wood' || b.type === 'plank') {
      ctx.strokeStyle = mat.dark;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(b.a.x, b.a.y); ctx.lineTo(b.b.x, b.b.y); ctx.stroke();
    }
  }
  for (const p of world.points) {
    if (p.dead || p.kind !== 'joint') continue;
    ctx.fillStyle = p.pinned ? '#3d2c17' : '#e8d9b0';
    ctx.strokeStyle = '#3d2c17';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.pinned ? 7 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  for (const ball of world.balls) {
    if (ball.dead) continue;
    ctx.fillStyle = '#5b4a68';
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(ball.x - 4, ball.y - 5, 4, 0, Math.PI * 2); ctx.fill();
  }

  // The cart, drawn as a timber wagon over its four points.
  if (state.cart) drawCart(ctx, state.cart);

  // Particles: wood chips and dust.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  // Wind streaks.
  if (Math.abs(world.wind) > 30) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    const dir = world.wind > 0 ? 1 : -1;
    for (let i = 0; i < 8; i++) {
      const y = 120 + i * 55 + ((state.time * 90) % 55);
      const x = ((state.time * 220 * dir + i * 173) % 1400) - 60;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 46 * dir, y); ctx.stroke();
    }
  }

  // Ghost preview while placing a beam.
  if (state.ghost) {
    ctx.strokeStyle = 'rgba(40,90,40,0.85)';
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(state.ghost.x1, state.ghost.y1); ctx.lineTo(state.ghost.x2, state.ghost.y2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#2c5a2c';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(state.ghost.label, state.ghost.x2 + 8, state.ghost.y2 - 8);
  }

  ctx.restore();
}

function drawPines(ctx, state) {
  ctx.fillStyle = '#4e7d54';
  for (const t of state.trees) {
    ctx.beginPath();
    ctx.moveTo(t.x, t.y - 46);
    ctx.lineTo(t.x - 18, t.y); ctx.lineTo(t.x + 18, t.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d3a1e';
    ctx.fillRect(t.x - 3, t.y, 6, 12);
    ctx.fillStyle = '#4e7d54';
  }
}

function drawGround(ctx, state) {
  const { mode, spanIndex } = state;
  ctx.fillStyle = '#6f9a55';
  if (mode === 'quake' || mode === 'sandbox') {
    ctx.fillRect(-20, GROUND_Y, 1320, 200);
    ctx.fillStyle = '#5d3a1e';
    ctx.fillRect(-20, GROUND_Y, 1320, 10);
    return;
  }
  const { left, right } = state.spanGeo;
  // Left bank.
  ctx.fillRect(-20, GROUND_Y, left + 20, 200);
  ctx.fillRect(right, GROUND_Y, 1300 - right, 200);
  // Cliff faces: rocky brown down to the river.
  ctx.fillStyle = '#8a6a44';
  ctx.beginPath();
  ctx.moveTo(left - 6, GROUND_Y); ctx.lineTo(left + 26, WATER_Y + 60);
  ctx.lineTo(left - 30, WATER_Y + 60); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(right + 6, GROUND_Y); ctx.lineTo(right - 26, WATER_Y + 60);
  ctx.lineTo(right + 30, WATER_Y + 60); ctx.closePath(); ctx.fill();
  // Grass lip on each bank.
  ctx.fillStyle = '#6f9a55';
  ctx.fillRect(-20, GROUND_Y - 6, left + 20, 10);
  ctx.fillRect(right, GROUND_Y - 6, 1300 - right, 10);
  // Anchor studs.
  ctx.fillStyle = '#3d2c17';
  for (const p of state.anchors) {
    ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCart(ctx, cart) {
  const [a, b, c, d] = cart.points;
  ctx.fillStyle = '#7a4a22';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.lineTo(c.x, c.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8b64c';
  const cx = (a.x + b.x + c.x + d.x) / 4;
  const cy = (a.y + b.y + c.y + d.y) / 4;
  ctx.beginPath(); ctx.arc(cx, cy - 4, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3d2c17';
  ctx.beginPath(); ctx.arc(c.x, c.y, 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(d.x, d.y, 8, 0, Math.PI * 2); ctx.fill();
}
