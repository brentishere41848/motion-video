#!/usr/bin/env node
// Creates a new edit project (real footage cut on the beat).
//   node new-edit.mjs <target-folder> [clips-folder]
// Copies the edit template and the music analyser from the humancut-video skill. If a clips folder is given,
// its video and image files are copied into clips/ (the originals are never changed).
import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";

const here = import.meta.dirname;
const [target, clipsFrom] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!target) { console.error("Usage: node new-edit.mjs <target-folder> [clips-folder]"); process.exit(1); }
const dest = path.resolve(target);
if (existsSync(dest) && readdirSync(dest).length > 0) { console.error(`Folder already exists and is not empty: ${dest}`); process.exit(1); }
cpSync(path.resolve(here, "..", "assets", "template"), dest, { recursive: true });
cpSync(path.resolve(here, "..", "..", "humancut-video", "assets", "template", "audio", "analyze.mjs"), path.join(dest, "audio", "analyze.mjs"));
mkdirSync(path.join(dest, "out"), { recursive: true });
let n = 0;
if (clipsFrom) {
  for (const f of readdirSync(clipsFrom)) {
    if (!/\.(mp4|mov|m4v|mkv|webm|avi|mts|m2ts|jpe?g|png|webp|tiff?)$/i.test(f)) continue;
    cpSync(path.join(clipsFrom, f), path.join(dest, "clips", f));
    n++;
  }
}
console.log(`Edit project created: ${dest}${clipsFrom ? ` (${n} clips copied)` : ""}`);
console.log("Next: put the music in audio/music.wav, then  node audio/analyze.mjs audio/music.wav  and  node edit.mjs scan");
