// Sound design layer, synthesised in code and placed on picture cues (no stock samples needed).
//   node audio/sfx.mjs            -> reads audio/cues.json, writes audio/sfx.wav (48 kHz stereo)
// cues.json: { "duration": 62, "cues": [ { "t": 4.67, "type": "whoosh", "gain": 0.8, "dur": 0.9, "pan": 0 }, ... ] }
// types: whoosh (transition), riser (build-up before a drop; t = the END), impact (big hit), sub (low drop),
//        tick (UI click), pop (message/bubble), shimmer (sparkle on a logo), swell (soft build-up), reverse (reversed cymbal into t)
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const here = import.meta.dirname;
const spec = JSON.parse(readFileSync(path.join(here, "cues.json"), "utf8"));
const SR = 48000, N = Math.ceil(SR * spec.duration), TAU = Math.PI * 2;
const L = new Float32Array(N), R = new Float32Array(N), VL = new Float32Array(N), VR = new Float32Array(N);
let seed = 7;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * 2 - 1;
const pan = (p) => [Math.cos(((p + 1) * Math.PI) / 4) * 1.41, Math.sin(((p + 1) * Math.PI) / 4) * 1.41];
const put = (i, v, p = 0, verb = 0.25) => {
  if (i < 0 || i >= N) return;
  const [a, b] = pan(p);
  L[i] += v * a; R[i] += v * b; VL[i] += v * a * verb; VR[i] += v * b * verb;
};
function svf() {
  let a = 0, b = 0;
  return (x, fc, q = 0.7) => {
    const g = Math.tan((Math.PI * Math.min(fc, SR * 0.45)) / SR), k = 1 / q, a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const v3 = x - b, v1 = a1 * a + a2 * v3, v2 = b + a2 * a + a3 * v3;
    a = 2 * v1 - a; b = 2 * v2 - b;
    return { lp: v2, bp: v1, hp: x - k * v1 - v2 };
  };
}
const S = {
  whoosh(t, { gain = 0.7, dur = 0.9, pan: p = 0 }) {
    const f = svf(), i0 = Math.round((t - dur * 0.6) * SR), n = Math.round(dur * SR);
    for (let k = 0; k < n; k++) {
      const x = k / n, env = Math.sin(Math.PI * Math.pow(x, 0.8)) ** 2;
      const fc = 300 + 5200 * Math.sin(Math.PI * x);
      put(i0 + k, f(rnd(), fc, 1.4).bp * env * gain * 0.9, p + (x - 0.5) * 0.8, 0.35);
    }
  },
  riser(t, { gain = 0.5, dur = 2.5, pan: p = 0 }) {
    const f = svf(), i0 = Math.round((t - dur) * SR), n = Math.round(dur * SR);
    let ph = 0;
    for (let k = 0; k < n; k++) {
      const x = k / n, env = Math.pow(x, 2.2);
      ph += (TAU * (120 + 900 * x * x)) / SR;
      const noise = f(rnd(), 400 + 7000 * x * x, 2).bp;
      put(i0 + k, (noise * 0.7 + Math.sin(ph) * 0.15) * env * gain, p, 0.4);
    }
  },
  impact(t, { gain = 0.9, dur = 2.2, pan: p = 0 }) {
    const f = svf(), i0 = Math.round(t * SR), n = Math.round(dur * SR);
    let ph = 0;
    for (let k = 0; k < n; k++) {
      const s = k / SR;
      ph += (TAU * (38 + 70 * Math.exp(-s * 18))) / SR;
      const boom = Math.sin(ph) * Math.exp(-s * 2.6);
      const crack = f(rnd(), 2500, 0.8).bp * Math.exp(-s * 22);
      const tail = rnd() * Math.exp(-s * 4) * 0.08;
      put(i0 + k, (boom * 0.9 + crack * 0.6 + tail) * gain, p, 0.5);
    }
  },
  sub(t, { gain = 0.8, dur = 1.8 }) {
    const i0 = Math.round(t * SR), n = Math.round(dur * SR);
    let ph = 0;
    for (let k = 0; k < n; k++) {
      const s = k / SR;
      ph += (TAU * (55 * Math.exp(-s * 0.9) + 28)) / SR;
      put(i0 + k, Math.sin(ph) * Math.exp(-s * 1.8) * Math.min(1, s * 200) * gain, 0, 0.1);
    }
  },
  tick(t, { gain = 0.35, pan: p = 0 }) {
    const f = svf(), i0 = Math.round(t * SR);
    for (let k = 0; k < SR * 0.05; k++) put(i0 + k, f(rnd(), 4200, 3).bp * Math.exp((-k / SR) * 160) * gain, p, 0.15);
  },
  pop(t, { gain = 0.4, pan: p = 0, pitch = 1 }) {
    const i0 = Math.round(t * SR);
    let ph = 0;
    for (let k = 0; k < SR * 0.18; k++) {
      const s = k / SR;
      ph += (TAU * (520 * pitch + 900 * pitch * Math.exp(-s * 40))) / SR;
      put(i0 + k, Math.sin(ph) * Math.exp(-s * 26) * Math.min(1, s * 900) * gain, p, 0.3);
    }
  },
  shimmer(t, { gain = 0.3, dur = 2.5, pan: p = 0 }) {
    const i0 = Math.round(t * SR), n = Math.round(dur * SR), notes = [1, 1.5, 2, 2.5, 3, 4];
    for (let k = 0; k < n; k++) {
      const s = k / SR;
      let v = 0;
      notes.forEach((m, j) => { const st = j * 0.06; if (s > st) v += Math.sin(TAU * 880 * m * (s - st)) * Math.exp(-(s - st) * 2.2) / notes.length; });
      put(i0 + k, v * gain, p + Math.sin(s * 3) * 0.4, 0.7);
    }
  },
  swell(t, { gain = 0.35, dur = 3, pan: p = 0 }) {
    const f = svf(), i0 = Math.round((t - dur) * SR), n = Math.round(dur * SR);
    for (let k = 0; k < n; k++) {
      const x = k / n;
      put(i0 + k, f(rnd(), 200 + 1500 * x, 0.9).lp * x * x * gain * 1.5, p, 0.6);
    }
  },
  reverse(t, { gain = 0.45, dur = 1.6, pan: p = 0 }) {
    const f = svf(), i0 = Math.round((t - dur) * SR), n = Math.round(dur * SR);
    for (let k = 0; k < n; k++) {
      const x = k / n;
      put(i0 + k, f(rnd(), 6000, 0.7).hp * Math.pow(x, 3) * gain, p, 0.5);
    }
  },
};
for (const c of spec.cues) {
  if (!S[c.type]) throw new Error(`unknown cue type: ${c.type}`);
  S[c.type](c.t, c);
}
// simple stereo reverb (coupled feedback delays)
const taps = [[1557, 0.48], [1617, 0.46], [1491, 0.44], [1422, 0.42], [2203, 0.36], [2687, 0.32]];
for (const [d, g] of taps) {
  const dd = Math.round((d * SR) / 44100) * 7;
  for (let i = dd; i < N; i++) { VL[i] += VL[i - dd] * g * 0.5; VR[i] += VR[i - dd] * g * 0.5; }
}
let peak = 0;
for (let i = 0; i < N; i++) { L[i] += VL[i] * 0.22; R[i] += VR[i] * 0.22; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const norm = peak > 0.89 ? 0.89 / peak : 1;
const buf = Buffer.alloc(44 + N * 4);
buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVEfmt ", 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * norm)) * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * norm)) * 32767), 46 + i * 4);
}
writeFileSync(path.join(here, "sfx.wav"), buf);
console.log(`audio/sfx.wav (${spec.cues.length} cues, ${spec.duration}s)`);
