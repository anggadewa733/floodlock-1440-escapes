// Synthesized sound only: drips, clunks, surges, drains. No assets load.

let ctx = null;
let master = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.15;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || !master) return;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  env.gain.setValueAtTime(gain || 0.4, ctx.currentTime);
  env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(env);
  env.connect(master);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

function later(fn, ms) { setTimeout(fn, ms); }

export const sfx = {
  click: () => tone(700, 0.06, 'triangle', 0.28),
  keypad: () => tone(960, 0.07, 'square', 0.1),
  pickup: () => { tone(640, 0.1, 'triangle', 0.38); later(() => tone(980, 0.15, 'triangle', 0.38), 70); },
  unlock: () => { tone(210, 0.16, 'square', 0.24); later(() => tone(440, 0.24, 'triangle', 0.45), 110); },
  surge: () => tone(170, 0.55, 'sawtooth', 0.2, 72),
  drain: () => tone(540, 0.5, 'sine', 0.34, 175),
  dial: () => tone(330, 0.08, 'square', 0.16),
  win: () => [523, 659, 784, 1047].forEach((f, i) => later(() => tone(f, 0.36, 'triangle', 0.42), i * 130)),
  lose: () => tone(290, 0.95, 'sawtooth', 0.18, 88),
};
