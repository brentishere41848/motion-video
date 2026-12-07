// Final mix: music + sound design (+ optional voice-over and the product's own UI sounds).
//   node audio/mix.mjs
// Reads audio/mix.json:
// { "duration": 62,
//   "music": { "file": "audio/music.mp3", "start": 12.5, "gain": 0.9, "fadeIn": 0.5, "fadeOut": 3 },
//   "sfx":   { "file": "audio/sfx.wav", "gain": 0.8 },
//   "vo":    { "file": "audio/vo.wav", "gain": 1.0, "duck": true },      (optional)
//   "extra": [ { "file": "audio/message.wav", "at": 30.2, "gain": 0.5 } ]   (optional, e.g. real app sounds)
// }
// Result: audio/mix.wav (48 kHz stereo, two-pass normalised to -14 LUFS, true peak -1 dB). render.mjs muxes it automatically.
import { readFileSync, existsSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const m = JSON.parse(readFileSync(path.join(root, "audio", "mix.json"), "utf8"));
// never mix without the music by accident: use audio/music.wav when mix.json names no music
if (!m.music && existsSync(path.join(root, "audio", "music.wav"))) { m.music = { file: "audio/music.wav", gain: 1.0 }; console.log("mix.json has no music: using audio/music.wav"); }
const D = m.duration;
const inputs = [], chains = [], labels = [];
const add = (file, pre) => {
  const f = path.resolve(root, file);
  if (!existsSync(f)) throw new Error(`file not found: ${f}`);
  inputs.push(...(pre ?? []), "-i", f);
  return inputs.filter((x) => x === "-i").length - 1;
};
if (m.music) {
  const i = add(m.music.file, m.music.start ? ["-ss", String(m.music.start)] : []);
  const fo = m.music.fadeOut ?? 2.5;
  chains.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${D},volume=${m.music.gain ?? 0.9},afade=t=in:d=${m.music.fadeIn ?? 0.3},afade=t=out:st=${D - fo}:d=${fo}[mus]`);
}
if (m.sfx) {
  const i = add(m.sfx.file);
  chains.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${m.sfx.gain ?? 0.8}[sfx]`);
  labels.push("[sfx]");
}
(m.extra ?? []).forEach((e, k) => {
  const i = add(e.file);
  const ms = Math.round(e.at * 1000);
  chains.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${e.gain ?? 0.5},adelay=${ms}|${ms}[x${k}]`);
  labels.push(`[x${k}]`);
});
if (m.vo) {
  const i = add(m.vo.file);
  chains.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${m.vo.gain ?? 1}${m.vo.at ? `,adelay=${Math.round(m.vo.at * 1000)}|${Math.round(m.vo.at * 1000)}` : ""},asplit=2[vo][vokey]`);
  if (m.music && m.vo.duck !== false) chains.push(`[mus][vokey]sidechaincompress=threshold=0.04:ratio=6:attack=20:release=400[musd]`);
  else chains.push(`[vokey]anullsink`);
  labels.push("[vo]");
}
const musLabel = m.music ? (m.vo && m.vo.duck !== false ? "[musd]" : "[mus]") : null;
const all = [...(musLabel ? [musLabel] : []), ...labels];
chains.push(`${all.join("")}amix=inputs=${all.length}:normalize=0:duration=longest,atrim=0:${D},aresample=48000[out]`);
// pass 1: the raw mix
const pre = path.join(root, "audio", "mix.pre.wav"), final = path.join(root, "audio", "mix.wav");
let r = spawnSync("ffmpeg", ["-v", "error", "-y", ...inputs, "-filter_complex", chains.join(";"), "-map", "[out]", "-ar", "48000", "-ac", "2", pre], { stdio: "inherit" });
if (r.status !== 0) process.exit(r.status ?? 1);
// pass 2: measure, then normalise to -14 LUFS / -1 dBTP with the measured values
// (single-pass loudnorm undershoots when the ending is silent)
const meas = spawnSync("ffmpeg", ["-hide_banner", "-i", pre, "-af", "loudnorm=I=-14:TP=-1:LRA=11:print_format=json", "-f", "null", "-"], { encoding: "utf8" });
const js = JSON.parse(meas.stderr.slice(meas.stderr.lastIndexOf("{"), meas.stderr.lastIndexOf("}") + 1));
const ln = `loudnorm=I=-14:TP=-1:LRA=11:measured_I=${js.input_i}:measured_TP=${js.input_tp}:measured_LRA=${js.input_lra}:measured_thresh=${js.input_thresh}:offset=${js.target_offset}:linear=true`;
r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", pre, "-af", `${ln},aresample=48000`, "-ar", "48000", "-ac", "2", final], { stdio: "inherit" });
if (r.status !== 0) process.exit(r.status ?? 1);
rmSync(pre, { force: true });
console.log(`audio/mix.wav done (measured ${js.input_i} LUFS -> -14 LUFS)`);
