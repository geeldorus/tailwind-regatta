// Tiny WebAudio harbour band: engine hum tied to speed, item chime,
// gust whoosh, finish fanfare. No files, no network, M to mute.

let ctx = null, engineOsc = null, engineGain = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineGain = ctx.createGain();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch { ctx = null; }
}

export function engineSound(speedRatio, racing) {
  if (!ctx || !engineOsc) return;
  const target = muted || !racing ? 0 : 0.028 + speedRatio * 0.05;
  engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  engineOsc.frequency.setTargetAtTime(58 + speedRatio * 165, ctx.currentTime, 0.08);
}

function blip(freq, dur = 0.14, type = 'triangle', gain = 0.12, when = 0) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  const t = ctx.currentTime + when;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  pickup: () => { blip(880, 0.12); blip(1318, 0.16, 'triangle', 0.12, 0.08); },
  sail: () => blip(520, 0.1, 'sine', 0.1),
  boost: () => { blip(392, 0.2, 'sawtooth', 0.07); blip(784, 0.24, 'sawtooth', 0.07, 0.07); },
  spin: () => { blip(660, 0.3, 'square', 0.06); blip(440, 0.34, 'square', 0.06, 0.1); },
  lap: () => { blip(1046, 0.16); blip(1568, 0.2, 'triangle', 0.12, 0.1); },
  finish: () => [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.3, 'triangle', 0.14, i * 0.14)),
  count: () => blip(440, 0.12, 'sine', 0.12),
  go: () => blip(880, 0.34, 'sine', 0.16),
};

export function toggleMute() { muted = !muted; return muted; }
