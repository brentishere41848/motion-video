// Analyses the music so the picture can be cut to it.
//   node audio/analyze.mjs audio/music.mp3 [--start=0] [--length=60]
//   node audio/analyze.mjs full-track.mp3 --fit=43     -> also proposes excerpts of 43 s that fit a trailer
//   node audio/analyze.mjs audio/music.wav --bpm=120  -> a tempo hint when a short excerpt is read at a double or 1.5x tempo
// Writes audio/analysis.json: bpm, beats, bars (downbeats), phrases, strong hits, energy, where the music ends.
// In timeline.js: const M = await loadMusic(); then put every cue on M.bar(n) / M.beat(n) / a hit.
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const flag = (k, d) => Number(args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d);
if (!file) {
  console.error("Usage: node audio/analyze.mjs <music-file> [--start=s] [--length=s]");
  process.exit(1);
}
const SR = 11025, start = flag("start", 0), length = flag("length", 0);
const ff = spawnSync("ffmpeg", ["-v", "error", ...(start ? ["-ss", String(start)] : []), "-i", file, ...(length ? ["-t", String(length)] : []), "-ac", "1", "-ar", String(SR), "-f", "f32le", "-"], { maxBuffer: 1 << 30 });
if (ff.status !== 0) {
  console.error(ff.stderr.toString());
  process.exit(1);
}
const x = new Float32Array(ff.stdout.buffer, ff.stdout.byteOffset, ff.stdout.length / 4);
const hop = 110; // ~10 ms
const env = [];
for (let i = 0; i + hop <= x.length; i += hop) {
  let s = 0;
  for (let j = 0; j < hop; j++) s += x[i + j] ** 2;
  env.push(Math.sqrt(s / hop));
}
const fps = SR / hop; // envelope frames per second (~100)
// onset strength: positive change of log-energy
const logE = env.map((e) => Math.log(1e-4 + e));
const flux = logE.map((v, i) => Math.max(0, v - (i ? logE[i - 1] : v)));
const smooth = flux.map((_, i) => {
  let s = 0, n = 0;
  for (let k = -2; k <= 2; k++) if (flux[i + k] !== undefined) { s += flux[i + k]; n++; }
  return s / n;
});
// tempo via autocorrelation (70-180 BPM)
let best = { bpm: 120, score: -1 };
for (let bpm = 70; bpm <= 180; bpm += 0.25) {
  const lag = (60 / bpm) * fps;
  let s = 0;
  for (let i = 0; i + lag * 4 < smooth.length; i++) {
    const a = smooth[i];
    s += a * (lerpAt(smooth, i + lag) + 0.5 * lerpAt(smooth, i + lag * 2) + 0.25 * lerpAt(smooth, i + lag * 4));
  }
  if (s > best.score) best = { bpm, score: s };
}
// refine: fine steps around the best value, with long lags (8 and 16 beats) so drift weighs heavily
// --bpm=<n>: a tempo hint, for short excerpts where the autocorrelation lands on a double or 1.5x tempo
const bpmArg = args.find((a) => a.startsWith("--bpm="));
const coarse = bpmArg ? Number(bpmArg.slice(6)) : best.bpm;
best = { bpm: coarse, score: -1 };
for (let bpm = coarse - 1; bpm <= coarse + 1; bpm += 0.01) {
  const lag = (60 / bpm) * fps;
  let s = 0;
  for (let i = 0; i + lag * 16 < smooth.length; i++) s += smooth[i] * (lerpAt(smooth, i + lag * 4) + lerpAt(smooth, i + lag * 8) + lerpAt(smooth, i + lag * 16));
  if (s > best.score) best = { bpm: +bpm.toFixed(2), score: s };
}
function lerpAt(arr, f) { const i = Math.floor(f), r = f - i; return (arr[i] ?? 0) * (1 - r) + (arr[i + 1] ?? 0) * r; }
// beat phase: which offset within one beat has the most onset energy
const beatF = (60 / best.bpm) * fps;
let phase = { off: 0, score: -1 };
for (let o = 0; o < beatF; o += 0.5) {
  let s = 0;
  for (let k = o; k < smooth.length; k += beatF) s += lerpAt(smooth, k);
  if (s > phase.score) phase = { off: o, score: s };
}
// strong hits: local maxima well above the local average
const hits = [];
for (let i = 3; i < smooth.length - 3; i++) {
  const v = smooth[i];
  if (v <= 0 || v < Math.max(...smooth.slice(i - 3, i)) || v < Math.max(...smooth.slice(i + 1, i + 4))) continue;
  const ctx = smooth.slice(Math.max(0, i - 150), i + 150);
  const mean = ctx.reduce((a, b) => a + b, 0) / ctx.length;
  if (v > mean * 3.2 && env[i] > 0.02) hits.push({ t: +(start + i / fps).toFixed(2), strength: +(v / mean).toFixed(1) });
}
hits.sort((a, b) => b.strength - a.strength);
for (let i = 0; i < hits.length; i++) for (let j = hits.length - 1; j > i; j--) if (Math.abs(hits[j].t - hits[i].t) < 0.15) hits.splice(j, 1);
const top = hits.slice(0, 60).sort((a, b) => a.t - b.t);
const energy = [];
for (let i = 0; i < env.length; i += Math.round(fps / 2)) {
  const seg = env.slice(i, i + Math.round(fps / 2));
  energy.push(+(Math.max(...seg)).toFixed(3));
}
// ---- the grid: beats, downbeats (bars), phrases ----
const beatLen = 60 / best.bpm, dur = env.length / fps, first = phase.off / fps;
const beats = [];
for (let b = first; b < dur; b += beatLen) beats.push(b);
// which of the 4 beat positions is the downbeat: the one with the most onset energy
let down = { p: 0, s: -1 };
for (let p = 0; p < 4; p++) {
  let sc = 0;
  for (let k = p; k < beats.length; k += 4) sc += lerpAt(smooth, beats[k] * fps) + 0.5 * lerpAt(env, beats[k] * fps);
  if (sc > down.s) down = { p, s: sc };
}
const bars = beats.filter((_, k) => k % 4 === down.p);
const barEnergy = bars.map((b, k) => {
  const a = Math.round(b * fps), z = Math.round((bars[k + 1] ?? dur) * fps);
  const seg = env.slice(a, Math.max(a + 1, z));
  return seg.reduce((x, y) => x + y, 0) / seg.length;
});
const eMax = Math.max(...barEnergy);
// phrase boundaries: bars where the energy of the next 4 bars differs clearly from the previous 4
const nov = barEnergy.map((_, k) => {
  if (k < 2 || k > barEnergy.length - 2) return 0;
  const avg = (a, z) => { const sl = barEnergy.slice(Math.max(0, a), Math.min(barEnergy.length, z)); return sl.reduce((x, y) => x + y, 0) / sl.length; };
  return Math.abs(avg(k, k + 4) - avg(k - 4, k)) / eMax;
});
const novMax = Math.max(...nov, 1e-6);
const phrases = [0, ...nov.map((v, k) => (v > 0.25 * novMax && v >= (nov[k - 1] ?? 0) && v >= (nov[k + 1] ?? 0) ? k : -1)).filter((k) => k > 0)];
// where the music ends (the rest is silence or a tail)
const envMax = Math.max(...env);
let musicEnd = dur;
for (let i = env.length - 1; i > 0; i--) if (env[i] > envMax * 0.04) { musicEnd = i / fps; break; }
// ---- fit: excerpts of a given length that start on a phrase and land the biggest hit at ~80-85 % ----
const fitLen = flag("fit", 0), fits = [];
if (fitLen > 0) {
  const allHits = [...hits].sort((a, b) => a.t - b.t);
  bars.forEach((b0, k) => {
    const s0 = start + b0, e0 = s0 + fitLen;
    if (e0 > start + dur + 2) return;
    const win = allHits.filter((h) => h.t >= s0 + fitLen * 0.7 && h.t <= s0 + fitLen * 0.9);
    if (!win.length) return;
    const logo = win.reduce((a, h) => (h.strength > a.strength ? h : a));
    const after = allHits.filter((h) => h.t > e0 && h.t < e0 + 20 && h.strength > logo.strength * 1.15).length;
    const silentEnd = start + musicEnd >= logo.t && start + musicEnd <= e0 + 0.5;
    const phraseStart = phrases.includes(k);
    const score = logo.strength + (phraseStart ? 3 : 0) + (silentEnd ? 3 : 0) - after * 2;
    fits.push({ start: +s0.toFixed(3), logoHit: logo.t, logoAt: +(logo.t - s0).toFixed(2), strength: logo.strength, phraseStart, endsInSilence: silentEnd, biggerHitsCutOff: after, score: +score.toFixed(1) });
  });
  fits.sort((a, b) => b.score - a.score);
}
const out = {
  file: path.basename(file),
  start,
  beats: beats.map((b) => +(start + b).toFixed(3)),
  bars: bars.map((b) => +(start + b).toFixed(3)),
  phrases: phrases.map((k) => +(start + bars[k]).toFixed(3)),
  barEnergy: barEnergy.map((e) => +(e / eMax).toFixed(2)),
  musicEnd: +(start + musicEnd).toFixed(2),
  fits: fits.slice(0, 8),
  duration: +(env.length / fps).toFixed(2),
  bpm: best.bpm,
  beat: +(60 / best.bpm).toFixed(4),
  bar: +(240 / best.bpm).toFixed(4),
  firstBeat: +(start + phase.off / fps).toFixed(3),
  hits: top,
  energyPerHalfSecond: energy,
};
writeFileSync(path.join(import.meta.dirname, "analysis.json"), JSON.stringify(out, null, 1));
console.log(`BPM ≈ ${out.bpm}  beat ${out.beat}s  bar ${out.bar}s  first beat ${out.firstBeat}s  duration ${out.duration}s`);
console.log("Strongest hits:", top.map((h) => `${h.t}s(${h.strength})`).join("  "));
const energyBars = energy.map((e) => " ▁▂▃▄▅▆▇█"[Math.min(8, Math.round((e / Math.max(...energy)) * 8))]).join("");
console.log("Energy (per 0.5 s):\n" + energyBars);
console.log(`Bars: ${out.bars.length} (downbeat on beat ${down.p + 1}), phrases start at: ${out.phrases.join(", ")}s`);
console.log(`Music ends at ${out.musicEnd}s${out.musicEnd < out.duration - 1 ? " (silence after that: room for an end card)" : ""}`);
if (fitLen) {
  console.log(`
Best ${fitLen}s excerpts (start on a bar, biggest hit at 70-90 % = the logo moment):`);
  for (const f of out.fits) console.log(`  start ${f.start}s  logo hit at +${f.logoAt}s (${f.logoHit}s, x${f.strength})  ${f.phraseStart ? "phrase start" : "bar"}${f.endsInSilence ? ", ends in silence" : ""}${f.biggerHitsCutOff ? `, cuts off ${f.biggerHitsCutOff} bigger hit(s)` : ""}  score ${f.score}`);
  if (!out.fits.length) console.log("  none: try another length or track");
  console.log("Cut the best one with: ffmpeg -ss <start> -t <length + tail> -i <track> -af afade=t=in:d=0.8 audio/music.wav, then analyse that file again.");
}
console.log("-> audio/analysis.json");
