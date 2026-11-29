// audio.js — tiny WebAudio bleeps: no audio files, nothing fetched.
// A thunk on placement, a crack on a breaking beam, a chime on a pass.
let ctx = null;

function audioCtx() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function blip(freq, dur = 0.08, type = 'triangle', gain = 0.08) {
  const ac = audioCtx();
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination);
  o.start();
  o.stop(ac.currentTime + dur);
}

export const sfx = {
  place() { blip(220, 0.07, 'triangle', 0.07); blip(330, 0.06, 'triangle', 0.05); },
  erase() { blip(140, 0.09, 'sawtooth', 0.05); },
  crack() { blip(90, 0.16, 'sawtooth', 0.12); blip(60, 0.2, 'square', 0.06); },
  gust() { blip(500, 0.25, 'sine', 0.05); },
  quake() { blip(55, 0.5, 'sawtooth', 0.12); },
  win() { [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, 0.18, 'triangle', 0.09), i * 120)); },
  lose() { [330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, 0.2, 'triangle', 0.07), i * 130)); },
};
