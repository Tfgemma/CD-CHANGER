/**
 * Small synthesized sounds (no audio files): button clicks, the changer
 * swapping CDs, the like sticker, and the booklet opening/closing.
 * Browsers only allow audio after a touch, so the first tap unlocks it.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
let noiseBuf: AudioBuffer | null = null;

export const setSoundsEnabled = (on: boolean) => {
  enabled = on;
};

const audio = () => {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
};

/** Call from a touch handler so later sounds (like a CD swap) are allowed */
export const unlockAudio = () => {
  audio();
};

const noise = (c: AudioContext) => {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  return src;
};

/** A short filtered noise burst: the basic "plastic" tick */
const tick = (c: AudioContext, at: number, freq: number, q: number, level: number, length: number) => {
  const src = noise(c);
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(level, at + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  src.connect(f).connect(g).connect(master!);
  src.start(at, Math.random() * 0.5);
  src.stop(at + length + 0.02);
};

/** Soft button click */
export const playClick = () => {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  tick(c, t, 3200, 1.2, 0.5, 0.035);
  tick(c, t + 0.012, 1400, 2, 0.18, 0.04);
};

/** The changer motor sliding a CD in, with the tray latching at both ends */
export const playSwap = () => {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const dur = 0.95;

  const osc = c.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(70, t);
  osc.frequency.linearRampToValueAtTime(135, t + dur * 0.45);
  osc.frequency.linearRampToValueAtTime(95, t + dur);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 520;
  lp.Q.value = 3;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.16, t + 0.08);
  g.gain.setValueAtTime(0.16, t + dur - 0.15);
  g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(lp).connect(g).connect(master!);
  osc.start(t);
  osc.stop(t + dur + 0.05);

  // belt hiss
  const n = noise(c);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1800;
  bp.Q.value = 0.8;
  const ng = c.createGain();
  ng.gain.setValueAtTime(0, t);
  ng.gain.linearRampToValueAtTime(0.05, t + 0.1);
  ng.gain.linearRampToValueAtTime(0, t + dur);
  n.connect(bp).connect(ng).connect(master!);
  n.start(t);
  n.stop(t + dur + 0.05);

  tick(c, t + 0.02, 2400, 3, 0.45, 0.05);
  tick(c, t + dur - 0.04, 1900, 3, 0.6, 0.07);
  tick(c, t + dur + 0.03, 3400, 2, 0.3, 0.04);
};

/** The holographic sticker getting slapped on the case */
export const playSlap = () => {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  // thump of a hand on the lid
  const o = c.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(190, t);
  o.frequency.exponentialRampToValueAtTime(70, t + 0.12);
  const g = c.createGain();
  g.gain.setValueAtTime(0.5, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + 0.2);
  // the sticker's snap
  tick(c, t, 2600, 0.7, 0.7, 0.06);
  // a bright little shimmer for the foil
  [1568, 2093, 2637].forEach((f, i) => {
    const s = c.createOscillator();
    s.type = "triangle";
    s.frequency.value = f;
    const sg = c.createGain();
    const at = t + 0.07 + i * 0.05;
    sg.gain.setValueAtTime(0, at);
    sg.gain.linearRampToValueAtTime(0.05, at + 0.01);
    sg.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
    s.connect(sg).connect(master!);
    s.start(at);
    s.stop(at + 0.4);
  });
};

/** Peeling the sticker off */
export const playPeel = () => {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const n = noise(c);
  const f = c.createBiquadFilter();
  f.type = "highpass";
  f.frequency.setValueAtTime(800, t);
  f.frequency.linearRampToValueAtTime(5000, t + 0.22);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.12, t + 0.05);
  g.gain.linearRampToValueAtTime(0, t + 0.24);
  n.connect(f).connect(g).connect(master!);
  n.start(t);
  n.stop(t + 0.3);
};

/** The case hinge opening (up) or closing (down) */
export const playHinge = (open: boolean) => {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  if (open) {
    tick(c, t, 2200, 4, 0.5, 0.05);
    tick(c, t + 0.09, 3000, 4, 0.35, 0.05);
  } else {
    tick(c, t, 3000, 4, 0.35, 0.05);
    tick(c, t + 0.07, 1700, 4, 0.6, 0.06);
  }
};
