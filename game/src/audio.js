// Synthesised WebAudio: sword swings, bow twangs, cinder booms, a soft
// court-drone pad underneath. No audio files, no network. Everything is
// created lazily on the first user gesture so browsers stay happy.

let ctx = null;
let master = null;
let muted = false;
let padNodes = null;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startPad();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() { return muted; }

function tone({ freq = 440, end = null, type = 'sine', dur = 0.15, gain = 0.2, delay = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.2, gain = 0.2, freq = 1200, q = 0.8, delay = 0, sweepTo = null }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// A low two-note drone with a slow filter swell — the drowned court's
// organ, heard through water.
function startPad() {
  if (!ctx || padNodes) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const oscs = [73.4, 110, 146.8].map((f, i) => {
    const osc = ctx.createOscillator();
    osc.type = i === 2 ? 'triangle' : 'sine';
    osc.frequency.value = f;
    osc.detune.value = i * 4 - 4;
    osc.connect(filter);
    osc.start();
    return osc;
  });
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 160;
  lfo.connect(lfoGain).connect(filter.frequency);
  lfo.start();
  filter.connect(gain).connect(master);
  padNodes = { oscs, gain };
}

export const sfx = {
  select() { tone({ freq: 660, end: 880, type: 'triangle', dur: 0.08, gain: 0.08 }); },
  step() { noise({ dur: 0.07, gain: 0.05, freq: 500, q: 0.6 }); },
  moveDone() { tone({ freq: 392, type: 'triangle', dur: 0.09, gain: 0.07 }); },
  swing() { noise({ dur: 0.16, gain: 0.16, freq: 2600, sweepTo: 700, q: 1.4 }); },
  bow() {
    tone({ freq: 180, end: 90, type: 'triangle', dur: 0.12, gain: 0.14 });
    noise({ dur: 0.22, gain: 0.1, freq: 3200, sweepTo: 1400, q: 2 });
  },
  magic() {
    tone({ freq: 880, end: 1760, type: 'sine', dur: 0.28, gain: 0.1 });
    tone({ freq: 1320, end: 660, type: 'triangle', dur: 0.3, gain: 0.07, delay: 0.05 });
  },
  hit() {
    noise({ dur: 0.14, gain: 0.24, freq: 900, q: 0.7 });
    tone({ freq: 160, end: 70, type: 'square', dur: 0.14, gain: 0.1 });
  },
  crit() {
    noise({ dur: 0.25, gain: 0.3, freq: 1600, sweepTo: 400, q: 0.9 });
    tone({ freq: 1200, end: 2400, type: 'sawtooth', dur: 0.18, gain: 0.06 });
    tone({ freq: 90, end: 45, type: 'sine', dur: 0.35, gain: 0.3 });
  },
  miss() { noise({ dur: 0.18, gain: 0.09, freq: 2000, sweepTo: 900, q: 2.5 }); },
  boom() {
    noise({ dur: 0.55, gain: 0.34, freq: 300, sweepTo: 80, q: 0.5 });
    tone({ freq: 70, end: 34, type: 'sine', dur: 0.6, gain: 0.36 });
  },
  heal() {
    [523, 659, 784].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.32, gain: 0.09, delay: i * 0.09 }));
  },
  shield() {
    tone({ freq: 220, end: 220, type: 'triangle', dur: 0.4, gain: 0.14 });
    tone({ freq: 330, type: 'sine', dur: 0.4, gain: 0.1, delay: 0.04 });
  },
  dash() { noise({ dur: 0.3, gain: 0.12, freq: 600, sweepTo: 3400, q: 3 }); },
  death() {
    tone({ freq: 320, end: 60, type: 'sawtooth', dur: 0.55, gain: 0.1 });
    noise({ dur: 0.4, gain: 0.12, freq: 500, sweepTo: 120, q: 0.8 });
  },
  turn() { tone({ freq: 494, type: 'triangle', dur: 0.1, gain: 0.07 }); },
  denied() { tone({ freq: 196, end: 147, type: 'square', dur: 0.14, gain: 0.07 }); },
  victory() {
    [392, 523, 659, 784, 1046].forEach((f, i) =>
      tone({ freq: f, type: 'triangle', dur: 0.55, gain: 0.13, delay: i * 0.13 }));
  },
  defeat() {
    [392, 370, 311, 233].forEach((f, i) =>
      tone({ freq: f, type: 'triangle', dur: 0.7, gain: 0.12, delay: i * 0.22 }));
  },
};
