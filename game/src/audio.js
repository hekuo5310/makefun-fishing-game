// Synthesised sound: no audio files, everything is oscillators and filtered
// noise made on the spot — plops, splashes, reel clicks and a soft dusk pad.
let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startPad();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, filterFreq, gain = 0.25, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(filterFreq, t);
  filter.frequency.exponentialRampToValueAtTime(120, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t);
}

function startPad() {
  // Two slow detuned triangles under everything: the evening itself.
  for (const [freq, gain] of [[196, 0.018], [294, 0.012], [392, 0.008]]) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    g.gain.value = gain;
    lfo.frequency.value = 0.07 + freq / 4000;
    lfoGain.gain.value = gain * 0.6;
    lfo.connect(lfoGain).connect(g.gain);
    osc.connect(g).connect(master);
    osc.start();
    lfo.start();
  }
}

export const sfx = {
  cast() { noise(0.35, 2400, 0.12); tone(620, 0.3, 'sine', 0.05, 180); },
  plop() { tone(340, 0.18, 'sine', 0.22, 90); noise(0.22, 900, 0.18); },
  nibble() { tone(880, 0.07, 'sine', 0.08); },
  bite() { tone(1180, 0.12, 'square', 0.06); tone(1560, 0.16, 'sine', 0.14, null, 0.05); noise(0.3, 1400, 0.2); },
  hook() { noise(0.25, 1800, 0.22); tone(520, 0.2, 'triangle', 0.16, 880); },
  reelClick() { tone(1900 + Math.random() * 500, 0.03, 'square', 0.025); },
  splash() { noise(0.45, 1100, 0.28); },
  snap() { noise(0.12, 3200, 0.3); tone(1400, 0.25, 'sawtooth', 0.08, 200); },
  caught(rarity) {
    const base = [523, 659, 784, 1047];
    base.forEach((f, i) => tone(f, 0.34, 'triangle', 0.16, null, i * 0.09));
    if (rarity >= 4) [1319, 1568].forEach((f, i) => tone(f, 0.5, 'sine', 0.14, null, 0.38 + i * 0.12));
    noise(0.5, 800, 0.16);
  },
  coin() { tone(1568, 0.09, 'square', 0.05); tone(2093, 0.22, 'square', 0.05, null, 0.07); },
  denied() { tone(220, 0.18, 'square', 0.07, 180); },
};
