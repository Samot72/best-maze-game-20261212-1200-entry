// audio.js — tiny WebAudio reef sounds: bubble steps, pearl chimes, the
// beacon bell. No files, no network; starts on the first key or click.

let ctx = null;
let muted = false;

export function wakeAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  step() { tone(320 + Math.random() * 60, 0.07, 'sine', 0.05, 520); },
  bump() { tone(140, 0.09, 'triangle', 0.08, 90); },
  pearl(n) { tone(660 + n * 160, 0.22, 'sine', 0.12); tone(990 + n * 160, 0.3, 'sine', 0.07); },
  current() { tone(240, 0.28, 'sawtooth', 0.04, 620); },
  sting() { tone(880, 0.3, 'square', 0.06, 220); },
  gateOpen() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sine', 0.11), i * 110)); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.12), i * 130)); },
  flood() { tone(400, 0.8, 'sine', 0.1, 80); },
};
