// Music audition: Claude cannot hear, so the user chooses by ear.
// Cuts the best-fitting excerpt of each candidate track (or the best 3 of one track) into short MP3s to listen to.
//   node audio/audition.mjs track-a.mp3 track-b.mp3 track-c.mp3 --fit=43
//   node audio/audition.mjs one-track.mp3 --fit=43 --top=3
// Writes out/audition/1-<name>.mp3 ... and out/audition/list.txt (start, the logo hit, the energy shape).
// Send the MP3s to the user (they play inline) and ask: "Which one feels right? 1, 2 or 3?"
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const here = import.meta.dirname;
const args = process.argv.slice(2);
const flag = (k, d) => Number(args.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d);
const files = args.filter((a) => !a.startsWith("--"));
const fit = flag("fit", 0), top = flag("top", files.length === 1 ? 3 : 1);
if (!files.length || !fit) {
  console.error("Usage: node audio/audition.mjs <track> [<track> ...] --fit=<seconds> [--top=3]");
  process.exit(1);
}
const analysisFile = path.join(here, "analysis.json");
const saved = existsSync(analysisFile) ? readFileSync(analysisFile, "utf8") : null; // keep the project's own grid
const outDir = path.resolve(here, "..", "out", "audition");
mkdirSync(outDir, { recursive: true });
const shape = (arr) => arr.map((e) => " ▁▂▃▄▅▆▇█"[Math.min(8, Math.round(e * 8))]).join("");
const list = [];
let n = 0;
for (const file of files) {
  const r = spawnSync(process.execPath, [path.join(here, "analyze.mjs"), file, `--fit=${fit}`], { encoding: "utf8" });
  if (r.status !== 0) { console.error(`could not analyse ${file}:\n${r.stderr}`); continue; }
  const a = JSON.parse(readFileSync(analysisFile, "utf8"));
  if (!a.fits?.length) { console.log(`${path.basename(file)}: no excerpt of ${fit}s fits (try another length)`); continue; }
  for (const f of a.fits.slice(0, top)) {
    n++;
    const name = `${n}-${path.basename(file).replace(/\.[^.]+$/, "").replace(/[^\w-]+/g, "_").slice(0, 40)}.mp3`;
    const dur = fit + 2;
    spawnSync("ffmpeg", ["-v", "error", "-y", "-ss", String(f.start), "-t", String(dur), "-i", file, "-af", `afade=t=in:d=0.4,afade=t=out:st=${dur - 2}:d=2`, "-b:a", "192k", path.join(outDir, name)]);
    // energy over the excerpt, per 2 s, from the full-track analysis (0.5 s steps)
    const e = a.energyPerHalfSecond ?? [];
    const i0 = Math.round((f.start - (a.start ?? 0)) * 2), seg = e.slice(i0, i0 + fit * 2);
    // mean per 2 s, scaled between the quietest and the loudest 2 s, so the shape (quiet, rise, peak) is visible
    const mean = [];
    for (let k = 0; k < seg.length; k += 4) { const w = seg.slice(k, k + 4); mean.push(w.reduce((s, x) => s + x, 0) / w.length); }
    const lo = Math.min(...mean), hi = Math.max(...mean), per2 = mean.map((m) => (hi - lo > 1e-9 ? (m - lo) / (hi - lo) : 0.5));
    const line = `${n}. ${name}  start ${f.start}s  biggest hit at +${f.logoAt}s  ${f.phraseStart ? "starts on a phrase" : "starts on a bar"}${f.endsInSilence ? ", ends in silence" : ""}  BPM ${a.bpm}\n   energy per 2 s: ${shape(per2)}`;
    list.push(line);
    console.log(line);
  }
}
if (saved !== null) writeFileSync(analysisFile, saved);
writeFileSync(path.join(outDir, "list.txt"), list.join("\n") + "\n");
console.log(`\n-> ${outDir}\nSend these to the user and let them choose by ear. Then cut the chosen one to audio/music.wav and run analyze.mjs on it.`);
