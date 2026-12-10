// DCMJ sound: every sound is synthesised with Web Audio (no audio files).
// Browsers only allow audio after a real click/key/tap, so nothing plays
// until unlock() runs from one; the room bed then fades in for whatever
// stage we're in. Muting persists in localStorage.

const KEY = 'dcmj-sound';
let ctx = null, master = null, bus = null, verb = null;
// storage can throw (blocked site data / some in-app browsers): never let that break the page
const loadMute = () => { try { return localStorage.getItem(KEY) === 'off'; } catch { return false; } };
const saveMute = (m) => { try { localStorage.setItem(KEY, m ? 'off' : 'on'); } catch {} };
let muted = loadMute();
let room = null, roomMode = 'intro', tuneNode = null, lastTick = 0;
const listeners = new Set();

const now = () => ctx.currentTime;

function noiseBuffer(seconds = 2, kind = 'white') {
  const len = Math.floor(ctx.sampleRate * seconds), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'pink') { b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048; d[i] = (b0 + b1 + b2) * 2.2; }
    else d[i] = w;
  }
  return b;
}
let WHITE = null, PINK = null;

function makeVerb() {
  // short "small room" reverb from a decaying noise impulse
  const len = Math.floor(ctx.sampleRate * 1.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  const cv = ctx.createConvolver(); cv.buffer = ir; const g = ctx.createGain(); g.gain.value = 0.22; cv.connect(g); g.connect(bus); return cv;
}

function env(g, t, a, peak, d, end = 0.0001) {
  g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d);
}
function osc(type, f, t, dur, peak, { a = 0.005, to = null, dest = bus, wet = false, detune = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  env(g, t, a, peak, dur); o.connect(g); g.connect(dest); if (wet) g.connect(verb);
  o.start(t); o.stop(t + a + dur + 0.05); return o;
}
function burst(t, dur, peak, { type = 'bandpass', f = 2000, q = 1, to = null, buf = WHITE, dest = bus, wet = false } = {}) {
  const s = ctx.createBufferSource(); s.buffer = buf; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain(); env(g, t, 0.003, peak, dur); s.connect(fl); fl.connect(g); g.connect(dest); if (wet) g.connect(verb);
  s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
}

// ---------- ambience: the room is silent; at the screen there's a barely-there CRT whine.
function startRoom() {
  if (room) return;
  const out = ctx.createGain(); out.gain.value = 0; out.connect(bus);
  const whine = ctx.createOscillator(); whine.frequency.value = 15734; const whG = ctx.createGain(); whG.gain.value = 0; whine.connect(whG); whG.connect(out); whine.start();
  room = { out, whG };
  setRoom(roomMode, 2.5);
}
function setRoom(mode, fade = 1.2) {
  roomMode = mode;
  if (!room) return;
  const t = now();
  room.out.gain.setTargetAtTime(mode === 'os' ? 1 : 0, t, fade / 3);
  room.whG.gain.setTargetAtTime(mode === 'os' ? 0.0015 : 0, t, fade / 3);
}

// ---------- public API
export const sound = {
  get muted() { return muted; },
  onChange(fn) { listeners.add(fn); fn(muted); },
  unlock() {
    if (muted) return;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
      bus = ctx.createGain(); bus.connect(comp); comp.connect(master); master.connect(ctx.destination);
      WHITE = noiseBuffer(3); verb = makeVerb();
      if (import.meta.env.DEV) { window.__audio = { ctx, master }; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    startRoom();
  },
  toggle() {
    muted = !muted; saveMute(muted);
    if (!muted) this.unlock();
    if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.9, now(), 0.08);
    listeners.forEach((fn) => fn(muted));
  },
  ok() { return ctx && !muted && ctx.state === 'running'; },
  room(mode) { setRoom(mode); },

  // intro: radio static that narrows into a clean carrier as you tune in
  tune(p) {
    if (!this.ok()) return;
    if (!tuneNode && p > 0.01 && p < 0.99) {
      const s = ctx.createBufferSource(); s.buffer = WHITE; s.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
      const g = ctx.createGain(); g.gain.value = 0;
      const car = ctx.createOscillator(); car.type = 'sine'; const cg = ctx.createGain(); cg.gain.value = 0;
      s.connect(bp); bp.connect(g); g.connect(bus); car.connect(cg); cg.connect(bus); s.start(); car.start();
      tuneNode = { s, bp, g, car, cg };
    }
    if (!tuneNode) return;
    const t = now(), clean = Math.max(0, (p - 0.6) / 0.4);
    tuneNode.bp.frequency.setTargetAtTime(500 + p * 3500, t, 0.05);
    tuneNode.bp.Q.setTargetAtTime(0.8 + clean * 6, t, 0.1);
    tuneNode.g.gain.setTargetAtTime((0.018 + 0.017 * Math.sin(p * 40) ** 2) * (1 - clean * 0.9), t, 0.05);
    tuneNode.car.frequency.setTargetAtTime(220 + p * 220, t, 0.05);
    tuneNode.cg.gain.setTargetAtTime(clean * 0.015, t, 0.1);
    if (p >= 0.99) this.lock();
  },
  lock() {
    if (!tuneNode) return; const n = tuneNode; tuneNode = null; const t = now();
    n.g.gain.setTargetAtTime(0, t, 0.08); n.cg.gain.setTargetAtTime(0, t, 0.25);
    setTimeout(() => { try { n.s.stop(); n.car.stop(); } catch {} }, 1500);
    osc('sine', 880, t, 0.18, 0.06); osc('sine', 1320, t + 0.07, 0.3, 0.05, { wet: true });
  },
  whoosh() {
    if (!this.ok()) return; const t = now();
    burst(t, 1.6, 0.035, { type: 'bandpass', f: 900, to: 4200, q: 2, wet: true });
  },
  tick() {
    if (!this.ok()) return; const t = now(); if (t - lastTick < 0.06) return; lastTick = t;
    burst(t, 0.03, 0.08, { f: 3200, q: 4 }); osc('triangle', 1800, t, 0.04, 0.02);
  },
  click() { if (!this.ok()) return; const t = now(); burst(t, 0.025, 0.12, { f: 2400, q: 2 }); osc('square', 320, t, 0.03, 0.015); },
  open() { if (!this.ok()) return; const t = now(); osc('triangle', 520, t, 0.09, 0.07, { to: 900 }); burst(t, 0.04, 0.05, { f: 4000, q: 3 }); },
  close() { if (!this.ok()) return; const t = now(); osc('triangle', 760, t, 0.08, 0.06, { to: 380 }); },
  nope() { if (!this.ok()) return; const t = now(); osc('square', 330, t, 0.12, 0.05); osc('square', 247, t + 0.14, 0.22, 0.05); },
  // CRT power on: relay click, a crackle of static, the high whine settling in
  powerOn() {
    if (!this.ok()) return; const t = now();
    burst(t, 0.03, 0.09, { type: 'lowpass', f: 1400 }); osc('sine', 120, t, 0.08, 0.05, { to: 70 });
    for (let i = 0; i < 14; i++) burst(t + 0.08 + Math.random() * 0.7, 0.006, 0.02 + Math.random() * 0.04, { f: 3000 + Math.random() * 5000, q: 3 });
    osc('sine', 12000, t + 0.1, 1.4, 0.004, { a: 0.3, to: 15734 });
  },
  powerOff() {
    if (!this.ok()) return; const t = now();
    osc('sine', 2400, t, 0.3, 0.03, { to: 120 }); burst(t + 0.28, 0.025, 0.07, { type: 'lowpass', f: 1200 });
  },
  // DCMJ boot chime: a bright stacked chord with a little shimmer
  chime() {
    if (!this.ok()) return; const t = now() + 0.02;
    [261.63, 392.0, 523.25, 659.25, 783.99].forEach((f, i) => {
      osc('triangle', f, t + i * 0.045, 2.4, 0.055, { a: 0.012, wet: true });
      osc('sine', f * 2, t + i * 0.045, 1.2, 0.018, { a: 0.01, wet: true, detune: 6 });
    });
    osc('sine', 130.81, t, 2.6, 0.06, { a: 0.03, wet: true });
  },
};
