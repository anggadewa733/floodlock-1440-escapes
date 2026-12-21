// Synthesized sound: drips, clunks, surges. No assets, no network.

let ctx = null;
let master = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
  } catch { ctx = null; }
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.5, slideTo = null) {
  if (!ctx || !master) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(g).connect(master);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

export const sfx = {
  click: () => tone(720, 0.06, 'triangle', 0.3),
  keypad: () => tone(980, 0.07, 'square', 0.12),
  pickup: () => { tone(660, 0.1, 'triangle', 0.4); setTimeout(() => tone(990, 0.14, 'triangle', 0.4), 70); },
  unlock: () => { tone(220, 0.16, 'square', 0.25); setTimeout(() => tone(440, 0.22, 'triangle', 0.45), 110); },
  surge: () => tone(160, 0.55, 'sawtooth', 0.22, 70),
  drain: () => tone(520, 0.5, 'sine', 0.35, 180),
  dial: () => tone(340, 0.08, 'square', 0.18),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.45), i * 130)),
  lose: () => tone(300, 0.9, 'sawtooth', 0.2, 90),
  drip: () => tone(1400, 0.09, 'sine', 0.1, 700),
};
