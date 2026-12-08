#!/usr/bin/env node
// Beat-accurate editing of real footage with ffmpeg. No dependencies beyond Node and ffmpeg (7+).
//
//   node edit.mjs scan                 every clip split into camera shots; sheets with a labelled middle frame per shot (out/scan/)
//   node edit.mjs check                the cut list against the music: every cut, its bar.beat, source ranges, unused hits
//   node edit.mjs preview              out/preview.mp4: 540p30 WITH music, clip labels and a beat light, in seconds
//   node edit.mjs play [--port=4174]   live player for the preview with cut and beat markers (http://127.0.0.1:<port>/)
//   node edit.mjs render [--gpu]       out/edit.mp4: full quality, music mixed to -14 LUFS (two-pass)
//   node edit.mjs still 12.5           out/still-12.5.jpg: one full-size frame of the edit
//   node edit.mjs sheet                out/edit-sheet.jpg: the middle frame of every clip in out/preview.mp4 (look at it after every preview)
//   --edit=edit-9x16.json uses another cut list (for example a vertical version); --out=out/x.mp4 sets the render file
//
// Timing lives in edit.json and comes from audio/analysis.json (node audio/analyze.mjs audio/music.wav).
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, createReadStream } from "node:fs";
import path from "node:path";

const root = process.cwd();
const argv = process.argv.slice(2);
const mode = argv[0] ?? "check";
const flag = (k, d) => { const a = argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split("=").slice(1).join("=") : argv.includes(`--${k}`) ? true : d; };
const out = path.join(root, "out");
mkdirSync(out, { recursive: true });

const VIDEO_EXT = /\.(mp4|mov|m4v|mkv|webm|avi|mts|m2ts)$/i;
const IMAGE_EXT = /\.(jpe?g|png|webp|heic|tiff?)$/i;

function run(cmd, args, { quiet = false } = {}) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, args, { stdio: quiet ? ["ignore", "pipe", "pipe"] : ["ignore", "inherit", "inherit"] });
    let o = "", e = "";
    p.stdout?.on("data", (d) => (o += d));
    p.stderr?.on("data", (d) => (e += d));
    p.on("close", (c) => (c === 0 ? res({ out: o, err: e }) : rej(new Error(`${cmd} exited with ${c}\n${e.slice(-2000)}`))));
  });
}
const probe = (file) => {
  const r = spawnSync("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`ffprobe failed on ${file}: ${r.stderr}`);
  const j = JSON.parse(r.stdout);
  const v = j.streams.find((s) => s.codec_type === "video");
  const a = j.streams.find((s) => s.codec_type === "audio");
  const [n, d] = (v?.avg_frame_rate && v.avg_frame_rate !== "0/0" ? v.avg_frame_rate : v?.r_frame_rate ?? "0/1").split("/").map(Number);
  const rot = Number(v?.tags?.rotate ?? v?.side_data_list?.find((s) => s.rotation != null)?.rotation ?? 0);
  const swap = Math.abs(rot) % 180 === 90;
  return {
    duration: Number(j.format.duration ?? v?.duration ?? 0),
    width: swap ? v?.height : v?.width, height: swap ? v?.width : v?.height,
    fps: d ? Math.round((n / d) * 100) / 100 : 0, audio: !!a, image: IMAGE_EXT.test(file),
  };
};
function font() {
  const c = ["C:/Windows/Fonts/consola.ttf", "C:/Windows/Fonts/arial.ttf", "/System/Library/Fonts/Menlo.ttc", "/System/Library/Fonts/Helvetica.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", "/usr/share/fonts/TTF/DejaVuSansMono.ttf"];
  const f = c.find((x) => existsSync(x));
  return f ? `fontfile='${f.replace(/:/g, "\\:")}'` : null;
}
function sansFont(custom) {
  const c = [custom && path.resolve(root, custom), "C:/Windows/Fonts/arialbd.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/Library/Fonts/Arial Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf"].filter(Boolean);
  const f = c.find((x) => existsSync(x));
  return f ? `fontfile='${f.replace(/\\/g, "/").replace(/:/g, "\\:")}'` : null;
}
function serifFont(custom) {
  const c = [custom && path.resolve(root, custom), "C:/Windows/Fonts/georgia.ttf", "C:/Windows/Fonts/times.ttf", "/System/Library/Fonts/Supplemental/Georgia.ttf",
    "/Library/Fonts/Georgia.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf", "/usr/share/fonts/TTF/DejaVuSerif.ttf"].filter(Boolean);
  const f = c.find((x) => existsSync(x));
  return f ? `fontfile='${f.replace(/\\/g, "/").replace(/:/g, "\\:")}'` : null;
}
const esc = (s) => String(s).replace(/\\/g, "\\\\\\\\").replace(/'/g, "\u2019").replace(/:/g, "\\:").replace(/%/g, "\\%");
const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, "0")}`;

// ---------- scan: every clip split into its camera shots, a labelled middle frame of each ----------
if (mode === "scan") {
  const dir = path.join(root, "clips");
  if (!existsSync(dir)) { console.error("Put the footage in clips/ first."); process.exit(1); }
  const files = readdirSync(dir).filter((f) => VIDEO_EXT.test(f) || IMAGE_EXT.test(f)).sort();
  const sheetDir = path.join(out, "scan");
  mkdirSync(sheetDir, { recursive: true });
  const ff = font();
  const thr = Number(flag("threshold", 0.14));
  const result = [];
  for (const [ci, f] of files.entries()) {
    const file = path.join(dir, f);
    const info = probe(file);
    const entry = { file: `clips/${f}`, ...info, shots: [] };
    if (!info.image) {
      const { err } = await run("ffmpeg", ["-hide_banner", "-i", file, "-vf", `scale=240:-2,select='gt(scene,${thr})',showinfo`, "-an", "-f", "null", "-"], { quiet: true });
      const cuts = [0, ...[...err.matchAll(/pts_time:([\d.]+)/g)].map((m) => +Number(m[1]).toFixed(2)), +info.duration.toFixed(2)];
      for (let i = 0; i < cuts.length - 1; i++) if (cuts[i + 1] - cuts[i] >= 0.5) entry.shots.push([cuts[i], cuts[i + 1]]);
      const tag = String.fromCharCode(97 + (ci % 26));
      const tmp = path.join(sheetDir, `_${ci}`);
      mkdirSync(tmp, { recursive: true });
      for (const [k, [a, z]] of entry.shots.entries()) {
        const label = ff ? `,drawtext=${ff}:text='${tag}${k} ${a.toFixed(1)}-${z.toFixed(1)}':x=6:y=6:fontsize=20:fontcolor=yellow:box=1:boxcolor=black@0.7:boxborderw=4` : "";
        await run("ffmpeg", ["-v", "error", "-y", "-ss", ((a + z) / 2).toFixed(2), "-i", file, "-frames:v", "1", "-vf", `scale=320:-2${label}`, path.join(tmp, `${String(k).padStart(3, "0")}.jpg`)]);
      }
      entry.sheets = [];
      for (let p = 0; p * 36 < entry.shots.length; p++) {
        const sheet = path.join(sheetDir, `${f}-${p + 1}.jpg`);
        await run("ffmpeg", ["-v", "error", "-y", "-start_number", String(p * 36), "-i", path.join(tmp, "%03d.jpg"), "-frames:v", "1", "-vf", "tile=6x6:padding=3", sheet]);
        entry.sheets.push(path.relative(root, sheet));
      }
      rmSync(tmp, { recursive: true, force: true });
    }
    result.push(entry);
    console.log(`${entry.file.padEnd(36)} ${info.image ? "image" : `${info.duration.toFixed(2)} s`.padStart(9)}  ${info.width}x${info.height}  ${info.image ? "" : `${info.fps} fps  ${info.audio ? "audio" : "no audio"}  ${entry.shots.length} shots`}`);
  }
  writeFileSync(path.join(out, "scan.json"), JSON.stringify(result, null, 2));
  console.log(`\n${files.length} clips. Shot sheets (label = clip letter + shot number + start-end in seconds): out/scan/*.jpg   Shot list: out/scan.json`);
  console.log("Look at every sheet. Use a shot's own range for 'in'; never let a clip run past the end of its shot.");
  process.exit(0);
}

// ---------- the edit ----------
const editFile = path.resolve(root, flag("edit", "edit.json"));
const E = JSON.parse(readFileSync(editFile, "utf8"));
const aPath = path.join(root, E.music?.analysis ?? "audio/analysis.json");
if (!existsSync(aPath)) { console.error("No audio/analysis.json. Run: node audio/analyze.mjs audio/music.wav"); process.exit(1); }
const A = JSON.parse(readFileSync(aPath, "utf8"));
const musicFile = path.join(root, E.music?.file ?? "audio/music.wav");
const beats = A.beats.length ? A.beats : [A.firstBeat ?? 0];
const period = A.beat;
const bpb = E.music?.beatsPerBar ?? 4;
const timeAtBeat = (b) => {
  if (b <= 0) return beats[0] + b * period;
  const i = Math.floor(b);
  if (i >= beats.length - 1) return beats[beats.length - 1] + (b - (beats.length - 1)) * period;
  return beats[i] + (b - i) * (beats[i + 1] - beats[i]);
};
const beatAtTime = (t) => {
  if (t <= beats[0]) return (t - beats[0]) / period;
  for (let i = 0; i < beats.length - 1; i++) if (t < beats[i + 1]) return i + (t - beats[i]) / (beats[i + 1] - beats[i]);
  return beats.length - 1 + (t - beats[beats.length - 1]) / period;
};
const hitsByStrength = [...A.hits].sort((a, b) => b.strength - a.strength);
const barIndex0 = beatAtTime(A.bars?.[0] ?? beats[0]);
function pos(spec) {
  if (typeof spec === "number") return spec;
  const m = String(spec).trim().match(/^(bar|beat|hit|end|musicEnd)\s*(-?\d+(?:\.\d+)?)?\s*(?:([+-])\s*(\d+(?:\.\d+)?)\s*beats?)?$/i);
  if (!m) throw new Error(`Unknown position "${spec}". Use "bar 4", "beat 9", "hit 0", "end", or e.g. "bar 4 + 2 beats".`);
  const kind = m[1].toLowerCase(), n = Number(m[2] ?? 0);
  const off = m[3] ? (m[3] === "-" ? -1 : 1) * Number(m[4]) : 0;
  let t;
  if (kind === "bar") t = timeAtBeat(barIndex0 + n * bpb);
  else if (kind === "beat") t = timeAtBeat(n);
  else if (kind === "hit") { if (!hitsByStrength[n]) throw new Error(`There is no hit ${n}.`); t = hitsByStrength[n].t; }
  else t = A.musicEnd;
  return off ? timeAtBeat(beatAtTime(t) + off) : t;
}
const barBeat = (t) => { let b = beatAtTime(t) - barIndex0; if (Math.abs(b - Math.round(b)) * period < 0.045) b = Math.round(b); else b = Math.round(b * 10) / 10; const bar = Math.floor(b / bpb); const bt = Math.round((b - bar * bpb) * 10) / 10 + 1; return `${bar}.${Number.isInteger(bt) ? bt : bt.toFixed(1)}`; };

const preview = mode === "preview" || mode === "play";
let W = E.format?.width ?? 1920, H = E.format?.height ?? 1080;
let fps = E.format?.fps ?? "auto";
const infos = new Map();
const info = (src) => { if (!infos.has(src)) { const f = path.resolve(root, src); if (!existsSync(f)) throw new Error(`Clip not found: ${src}`); infos.set(src, probe(f)); } return infos.get(src); };
if (fps === "auto") {
  const top = Math.max(0, ...E.clips.map((c) => (info(c.src).image ? 0 : info(c.src).fps)));
  fps = top >= 49 ? 60 : top >= 29 ? 30 : top >= 24.5 ? 25 : 24;
  if (top > 0 && top < 23) fps = 24;
}
if (preview) { W = Math.round(W / 2 / 2) * 2; H = Math.round(H / 2 / 2) * 2; fps = Math.min(fps, 30); }
const q = (t) => Math.round(t * fps) / fps;

// Lay the clips on the beat grid.
const errors = [], warnings = [];
let cursor = pos(E.start ?? "bar 0");
if (cursor < 0.1) cursor = 0; // a pickup of a few ms before the first beat is not worth a black gap
const startAt = q(cursor);
const segs = E.clips.map((c, i) => {
  const s = q(cursor);
  let e;
  if (c.until != null) e = pos(c.until);
  else if (c.bars != null) e = timeAtBeat(beatAtTime(cursor) + c.bars * bpb);
  else if (c.beats != null) e = timeAtBeat(beatAtTime(cursor) + c.beats);
  else if (c.seconds != null) e = cursor + c.seconds;
  else { errors.push(`clip ${i + 1}: give it a length ("beats", "bars" or "until").`); e = cursor + period; }
  const exact = e; // keep the exact time for the next clip, or frame rounding drifts off the beat
  e = q(e);
  if (e <= s) errors.push(`clip ${i + 1} (${c.src}) ends at ${e.toFixed(2)} s, before it starts at ${s.toFixed(2)} s: its "until" lies before the end of the clip before it.`);
  else if (e - s < 2 / fps) errors.push(`clip ${i + 1} (${c.src}) is ${(e - s).toFixed(3)} s long; it must be at least two frames.`);
  cursor = exact;
  const tr = typeof c.transition === "string" ? { type: c.transition } : c.transition ?? { type: "cut" };
  const type = tr.type === "dip" ? "fadeblack" : tr.type === "dipwhite" ? "fadewhite" : tr.type ?? "cut";
  const d = i === 0 || type === "cut" ? 0 : q((tr.beats ?? 0.5) * period);
  return { ...c, i, s, e, type, d };
});
const total = q(E.end?.at != null ? Math.max(cursor, pos(E.end.at)) : cursor);
for (let i = 0; i < segs.length; i++) {
  const g = segs[i], next = segs[i + 1];
  g.from = g.s - g.d / 2; g.to = g.e + (next?.d ?? 0) / 2;
  if (i === segs.length - 1 && total > g.e) g.to = total; // hold the last clip to the end
  g.len = g.to - g.from;
  g.speed = g.speed ?? 1;
  g.ramp = Array.isArray(g.speed) ? g.speed.map(Number) : null; // velocity: [speed at start, speed at end]
  g.avgSpeed = g.ramp ? (g.ramp[0] + g.ramp[1]) / 2 : g.speed;
  g.in = g.in ?? 0;
  const inf = info(g.src);
  g.srcLen = g.len * g.avgSpeed;
  if (!inf.image && g.in + g.srcLen > inf.duration + 0.02)
    errors.push(`clip ${i + 1} (${g.src}) needs ${g.in.toFixed(2)}–${(g.in + g.srcLen).toFixed(2)} s of the source, but the source is ${inf.duration.toFixed(2)} s. Use an earlier "in", a shorter length or a higher "speed".`);
  if (g.d && (g.d > g.e - g.s || (next?.d ?? 0) / 2 + g.d / 2 > g.e - g.s)) errors.push(`clip ${i + 1}: the transitions are longer than the clip.`);
}

function graph({ hud = false } = {}) {
  const inputs = [], f = [];
  let k = 0;
  const vlabels = [];
  if (startAt > 0) { f.push(`color=c=black:s=${W}x${H}:r=${fps}:d=${startAt.toFixed(4)},format=yuv420p,setsar=1,settb=AVTB[vb]`); vlabels.push({ label: "vb", len: startAt, d: 0 }); }
  for (const g of segs) {
    const inf = info(g.src), file = path.resolve(root, g.src);
    if (inf.image) inputs.push("-loop", "1", "-framerate", String(fps), "-t", (g.len + 0.1).toFixed(4), "-i", file);
    else inputs.push("-ss", g.in.toFixed(4), "-t", (g.srcLen + 0.25).toFixed(4), "-i", file);
    g.input = k++;
    const fit = g.fit ?? E.format?.fit ?? "cover";
    const zoom = g.zoom ?? 1;
    const cx = g.x ?? 0.5, cy = g.y ?? 0.5;
    const scale = fit === "contain"
      ? `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:black`
      : `scale=${Math.round(W * zoom)}:${Math.round(H * zoom)}:force_original_aspect_ratio=increase,crop=${W}:${H}:(iw-${W})*${cx}:(ih-${H})*${cy}`;
    let speed = g.speed !== 1 ? `,setpts=(PTS-STARTPTS)/${g.speed}` : ",setpts=PTS-STARTPTS";
    if (g.ramp) {
      // speed changes linearly from ramp[0] to ramp[1] over the clip: source time T -> output time
      const a = g.ramp[0], b = (g.ramp[1] - g.ramp[0]) / g.len;
      const T = "((PTS-STARTPTS)*TB)";
      speed = Math.abs(b) < 1e-6 ? `,setpts=(PTS-STARTPTS)/${a}` : `,setpts='((sqrt(${a * a}+${2 * b}*${T})-${a})/${b})/TB'`;
    }
    // motion inside the shot: push = slow zoom [from, to]; shake = an impact shake (px) that dies out
    let motion = "";
    if (g.push || g.shake) {
      const [z0, z1] = g.push ? g.push.map(Number) : [zoom, zoom];
      const A = (Number(g.shake ?? 0) * H) / 1080, m = A ? 1 + (4 * A) / H : 1;
      const Z = `(${z0 * m}+${(z1 - z0) * m}*t/${g.len.toFixed(4)})`;
      motion = `,scale=w='2*trunc(${W}*${Z}/2)':h='2*trunc(${H}*${Z}/2)':eval=frame`;
      const sx = A ? `+${A.toFixed(2)}*exp(-t*${g.shakeDecay ?? 5})*sin(t*47)` : "", sy = A ? `+${A.toFixed(2)}*exp(-t*${g.shakeDecay ?? 5})*cos(t*61)` : "";
      motion += `,crop=${W}:${H}:x='(iw-${W})*${cx}${sx}':y='(ih-${H})*${cy}${sy}'`;
    }
    const flash = g.flash ? `,fade=t=in:st=0:d=${(g.flash * period).toFixed(3)}:color=white` : "";
    const baseScale = g.push || g.shake ? scale.replace(`scale=${Math.round(W * zoom)}:${Math.round(H * zoom)}`, `scale=${W}:${H}`) : scale;
    f.push(`[${g.input}:v]trim=duration=${g.srcLen.toFixed(4)}${speed},fps=${fps},${baseScale}${motion},setsar=1,format=yuv420p,settb=AVTB${flash},trim=duration=${g.len.toFixed(4)}[v${g.i}]`);
    vlabels.push({ label: `v${g.i}`, len: g.len, d: g.d, type: g.type });
  }
  // join: cut = concat, anything else = xfade centred on the cut
  let acc = vlabels[0].label, A_ = vlabels[0].len, n = 0;
  for (const v of vlabels.slice(1)) {
    const o = `j${n++}`;
    if (!v.d) f.push(`[${acc}][${v.label}]concat=n=2:v=1:a=0[${o}]`), (A_ += v.len);
    else f.push(`[${acc}][${v.label}]xfade=transition=${v.type}:duration=${v.d.toFixed(4)}:offset=${(A_ - v.d).toFixed(4)}[${o}]`), (A_ += v.len - v.d);
    acc = o;
  }
  // grade, fade out, overlay, hud
  const post = [];
  const gr = E.grade ?? {};
  if (gr.contrast != null || gr.saturation != null || gr.brightness != null || gr.gamma != null)
    post.push(`eq=contrast=${gr.contrast ?? 1}:saturation=${gr.saturation ?? 1}:brightness=${gr.brightness ?? 0}:gamma=${gr.gamma ?? 1}`);
  if (gr.warmth) post.push(`colorbalance=rm=${gr.warmth}:bm=${-gr.warmth}:rh=${gr.warmth / 2}:bh=${-gr.warmth / 2}`);
  if (gr.lut) post.push(`lut3d=file='${path.resolve(root, gr.lut).replace(/\\/g, "/").replace(/:/g, "\\:")}'`);
  if (gr.look === "teal-orange") post.push("colorbalance=rs=-0.07:gs=-0.01:bs=0.09:rm=0.03:bm=-0.03:rh=0.09:gh=0.02:bh=-0.09");
  if (gr.curves) post.push(`curves=preset=${gr.curves}`);
  if (gr.vignette) post.push(`vignette=angle=${gr.vignette}`);
  if (gr.grain) post.push(`noise=alls=${gr.grain}:allf=t`);
  if (E.letterbox) {
    const bar = Math.max(0, Math.round((H - W / E.letterbox) / 2));
    if (bar) post.push(`drawbox=x=0:y=0:w=iw:h=${bar}:color=black:t=fill`, `drawbox=x=0:y=ih-${bar}:w=iw:h=${bar}:color=black:t=fill`);
  }
  for (const c of E.captions ?? []) {
    const ff = serifFont(c.font ?? E.captionFont);
    if (!ff) { warnings.push("no font found for the captions; set \"captionFont\" to a .ttf file."); break; }
    const a = pos(c.at), b = pos(c.until), fd = c.fade ?? 0.35;
    const text = esc(c.caps === false ? c.text : c.text.toUpperCase());
    const size = Math.round((c.size ?? 0.026) * H);
    const y = c.y != null ? `${c.y}*h-th/2` : "h-th-" + Math.round(H * 0.16);
    post.push(`drawtext=${ff}:text='${text}':fontsize=${size}:fontcolor=${c.color ?? "white"}:x=(w-tw)/2:y=${y}:alpha='if(lt(t,${a.toFixed(3)}),0,if(lt(t,${(a + fd).toFixed(3)}),(t-${a.toFixed(3)})/${fd},if(lt(t,${(b - fd).toFixed(3)}),1,if(lt(t,${b.toFixed(3)}),(${b.toFixed(3)}-t)/${fd},0))))':enable='between(t,${a.toFixed(3)},${b.toFixed(3)})'`);
  }
  // words: big subtitles that follow the voice word by word ({ text, at } in seconds or positions)
  const ws = E.wordStyle ?? {};
  const words = (E.words ?? []).map((w) => ({ ...w, a: pos(w.at) })).sort((x, y) => x.a - y.a);
  words.forEach((w, i) => {
    const ff = sansFont(w.font ?? ws.font);
    if (!ff) return;
    const next = words[i + 1]?.a ?? Infinity;
    const b = w.until != null ? pos(w.until) : Math.min(next, w.a + (ws.hold ?? 0.9));
    const size = Math.round((w.size ?? ws.size ?? 0.1) * H);
    const y = (w.y ?? ws.y) != null ? `${w.y ?? ws.y}*h-th/2` : "(h-th)/2";
    const al = w.alpha ?? ws.alpha ?? 0.92, fd = ws.fade ?? 0.05;
    post.push(`drawtext=${ff}:text='${esc((w.caps ?? ws.caps) === false ? w.text : w.text.toUpperCase())}':fontsize=${size}:fontcolor=${w.color ?? ws.color ?? "white"}:x=(w-tw)/2:y=${y}:` +
      `shadowcolor=black@0.35:shadowx=0:shadowy=${Math.max(1, Math.round(size / 30))}:` +
      `alpha='${al}*if(lt(t,${(w.a + fd).toFixed(3)}),(t-${w.a.toFixed(3)})/${fd},1)':enable='between(t,${w.a.toFixed(3)},${(b - 0.001).toFixed(3)})'`);
  });
  if (E.fadeInBeats) post.push(`fade=t=in:d=${(E.fadeInBeats * period).toFixed(3)}`);
  const fo = (E.end?.fadeOutBeats ?? 2) * period;
  if (fo > 0) post.push(`fade=t=out:st=${(total - fo).toFixed(4)}:d=${fo.toFixed(4)}`);
  post.push(`trim=duration=${total.toFixed(4)}`);
  f.push(`[${acc}]${post.join(",")}[graded]`);
  let last = "graded";
  // a self-made title ({ text, at, until, size, font, tracking; glow only on request })
  if (E.titleCard) {
    const t = E.titleCard, a = pos(t.at), b = pos(t.until ?? total), fd = t.fade ?? 1.2;
    const fontFile = [t.font && path.resolve(root, t.font), "C:/Windows/Fonts/segoeuil.ttf", "C:/Windows/Fonts/seguisli.ttf", "/System/Library/Fonts/Supplemental/Futura.ttc",
      "/usr/share/fonts/truetype/dejavu/DejaVuSans-ExtraLight.ttf"].filter(Boolean).find((x) => existsSync(x));
    if (fontFile) {
      const ff = `fontfile='${fontFile.replace(/\\/g, "/").replace(/:/g, "\\:")}'`;
      const text = esc((t.caps === false ? t.text : t.text.toUpperCase()).split("").join(t.tracking === false ? "" : "\u2009"));
      const size = Math.round((t.size ?? 0.12) * H);
      const al = `if(lt(t,${(a + fd).toFixed(3)}),(t-${a.toFixed(3)})/${fd},if(gt(t,${(b - fd).toFixed(3)}),(${b.toFixed(3)}-t)/${fd},1))`;
      f.push(`color=c=black@0.0:s=${W}x${H}:r=${fps}:d=${total.toFixed(4)},format=rgba,drawtext=${ff}:text='${text}':fontsize=${size}:fontcolor=${t.color ?? "white"}:x=(w-tw)/2:y=${t.y != null ? `${t.y}*h-th/2` : "(h-th)/2"}:alpha='${al}':enable='between(t,${a.toFixed(3)},${b.toFixed(3)})',split[tt][tg]`,
        // no glow by default (a glow around text reads as AI-made); "glow": 16 only when the user asks for it
        ...(t.glow ? [`[tg]gblur=sigma=${t.glow},colorchannelmixer=aa=${t.glowStrength ?? 1.8}[tglow]`, `[${last}][tglow]overlay=format=auto[tq]`] : [`[tg]nullsink`, `[${last}]null[tq]`]),
        `[tq][tt]overlay=format=auto,format=yuv420p[ttl]`);
      last = "ttl";
    }
  }
  if (E.overlay && existsSync(path.resolve(root, E.overlay))) {
    inputs.push("-i", path.resolve(root, E.overlay));
    f.push(`[${k}:v]scale=${W}:${H},fps=${fps}[ovl]`, `[graded][ovl]overlay=0:0:format=auto:eof_action=pass[ov]`);
    k++; last = "ov";
  } else if (E.overlay) warnings.push(`overlay ${E.overlay} does not exist yet; rendered without it.`);
  if (hud) {
    const ff = font();
    if (ff) {
      const parts = segs.map((g) => `drawtext=${ff}:text='${g.i + 1}  ${esc(path.basename(g.src))}  bar ${barBeat(g.s)}':x=14:y=14:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=6:enable='between(t,${g.s.toFixed(3)},${(g.e - 0.001).toFixed(3)})'`);
      parts.push(`drawtext=${ff}:text='%{pts\\:hms}':x=w-tw-14:y=14:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=6`);
      parts.push(`drawbox=x=w-34:y=h-34:w=20:h=20:color=0xf2b35b@1:t=fill:enable='lt(mod(t-${beats[0].toFixed(4)}\\,${period.toFixed(5)})\\,0.09)'`);
      f.push(`[${last}]${parts.join(",")}[hud]`);
      last = "hud";
    }
  }
  // audio: the music (+ clip sound where "sound" > 0)
  inputs.push("-i", musicFile);
  const mi = k++;
  const amix = [`[${mi}:a]atrim=duration=${total.toFixed(4)},asetpts=PTS-STARTPTS,afade=t=out:st=${Math.max(0, total - Math.max(fo, 1.5)).toFixed(3)}:d=${Math.max(fo, 1.5).toFixed(3)}[m]`];
  const alabels = ["[m]"];
  for (const g of segs) {
    if (!(g.sound > 0) || !info(g.src).audio) continue;
    let tempo = g.avgSpeed, chain = "";
    while (tempo > 2) { chain += ",atempo=2"; tempo /= 2; }
    while (tempo < 0.5) { chain += ",atempo=0.5"; tempo /= 0.5; }
    if (tempo !== 1) chain += `,atempo=${tempo}`;
    const ms = Math.round(g.from * 1000);
    amix.push(`[${g.input}:a]atrim=duration=${g.srcLen.toFixed(4)},asetpts=PTS-STARTPTS${chain},volume=${g.sound},afade=t=in:d=0.03,afade=t=out:st=${Math.max(0, g.len - 0.05).toFixed(3)}:d=0.05,adelay=${ms}|${ms}[c${g.i}]`);
    alabels.push(`[c${g.i}]`);
  }
  // voice lines ({ file, from, to, at, gain }): placed on the timeline; the music ducks under them
  const vlab = [];
  (E.voice ?? []).forEach((v, i) => {
    inputs.push("-i", path.resolve(root, v.file));
    const vi = k++, at = pos(v.at), ms = Math.round(at * 1000), len = v.to - v.from;
    amix.push(`[${vi}:a]atrim=start=${v.from}:end=${v.to},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo,volume=${v.gain ?? 1},` +
      `afade=t=in:d=0.04,afade=t=out:st=${Math.max(0, len - 0.12).toFixed(3)}:d=0.12,adelay=${ms}|${ms}[vo${i}]`);
    vlab.push(`[vo${i}]`);
  });
  if (vlab.length) {
    const duck = E.duck ?? 0.35; // how far the music goes down under a voice (0 = not at all)
    const join = vlab.length > 1 ? `${vlab.join("")}amix=inputs=${vlab.length}:normalize=0,apad` : `${vlab[0]}apad`;
    amix.push(duck > 0 ? `${join}[voall]` : `${join}[vomix]`);
    if (duck > 0) {
      amix.push(`[voall]asplit=2[vomix][vosc]`);
      amix.push(`[m]aformat=sample_rates=48000:channel_layouts=stereo[m48]`, `[m48][vosc]sidechaincompress=threshold=0.02:ratio=${(1 / Math.max(0.05, 1 - duck)).toFixed(2)}:attack=15:release=450:makeup=1[md]`);
      alabels[0] = "[md]";
    }
    alabels.push("[vomix]");
  }
  amix.push(alabels.length > 1 ? `${alabels.join("")}amix=inputs=${alabels.length}:normalize=0:duration=first[aout]` : `[m]anull[aout]`);
  return { inputs, video: f.join(";"), audio: amix.join(";"), last };
}

function report() {
  console.log(`\n${E.title ?? "edit"}: ${segs.length} clips, ${fmt(total)} (${total.toFixed(2)} s) at ${W}x${H} ${fps} fps. Music: ${A.bpm} BPM, ends at ${A.musicEnd} s.\n`);
  console.log(" #  cut at   bar.beat  length    source                          in → out          transition");
  for (const g of segs) {
    const len = beatAtTime(g.e) - beatAtTime(g.s);
    console.log(`${String(g.i + 1).padStart(2)}  ${fmt(g.s).padEnd(8)} ${barBeat(g.s).padEnd(9)}   ${(len.toFixed(1) + " beats").padEnd(9)} ${path.basename(g.src).slice(0, 30).padEnd(31)} ${(info(g.src).image ? "still" : `${g.in.toFixed(2)} → ${(g.in + g.srcLen).toFixed(2)}`).padEnd(17)} ${g.type}${g.d ? ` ${g.d.toFixed(2)} s` : ""}${g.speed !== 1 ? `  speed ${g.speed}` : ""}${g.sound ? `  sound ${g.sound}` : ""}`);
  }
  const cuts = segs.map((g) => g.s).concat(total);
  const offBeat = segs.filter((g) => { const b = beatAtTime(g.s); return g.i > 0 && Math.abs(b - Math.round(b)) * period > 0.04 && !g.seconds && !A.hits.some((h) => Math.abs(h.t - g.s) < 0.04); });
  for (const g of offBeat) warnings.push(`cut ${g.i + 1} at ${g.s.toFixed(3)} s is ${Math.round(Math.abs(beatAtTime(g.s) - Math.round(beatAtTime(g.s))) * period * 1000)} ms off the beat.`);
  const big = hitsByStrength.slice(0, 5).filter((h) => h.t < total);
  const unused = big.filter((h) => !cuts.some((c) => Math.abs(c - h.t) < 0.06));
  if (unused.length) console.log(`\nBig hits without a cut: ${unused.map((h) => `${h.t.toFixed(2)} s (bar ${barBeat(h.t)}, strength ${h.strength})`).join(", ")}. Put a cut or a strong moment on them, or hold on purpose.`);
  if (total > A.musicEnd + 0.5) warnings.push(`the edit runs ${(total - A.musicEnd).toFixed(1)} s past the end of the music (${A.musicEnd} s).`);
  if (A.musicEnd - total > period * bpb * 2) console.log(`The music goes on ${(A.musicEnd - total).toFixed(1)} s after the edit; it fades out at the end. Consider ending on a phrase: ${A.phrases.map((p) => p.toFixed(2)).join(", ")} s.`);
  const reuse = [];
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++)
    if (segs[i].src === segs[j].src && !info(segs[i].src).image && segs[i].in < segs[j].in + segs[j].srcLen && segs[j].in < segs[i].in + segs[i].srcLen) reuse.push(`${i + 1} and ${j + 1}`);
  if (reuse.length) warnings.push(`clips ${reuse.join(", ")} show the same source frames twice.`);
  // a clip whose source range runs over a camera cut in the source shows a flash of an unrelated shot
  if (E.checkSourceCuts !== false) {
    const cutsOf = (src) => {
      const cache = path.join(out, `scenes-${path.basename(src)}.json`);
      const file = path.resolve(root, src);
      if (existsSync(cache) && statSync(cache).mtimeMs > statSync(file).mtimeMs) return JSON.parse(readFileSync(cache, "utf8"));
      const r = spawnSync("ffmpeg", ["-hide_banner", "-i", file, "-vf", `scale=320:-2,select='gt(scene,${E.sceneThreshold ?? 0.18})',showinfo`, "-an", "-f", "null", "-"], { encoding: "utf8" });
      const list = [...(r.stderr ?? "").matchAll(/pts_time:([\d.]+)/g)].map((m) => +Number(m[1]).toFixed(3));
      writeFileSync(cache, JSON.stringify(list));
      return list;
    };
    for (const g of segs) {
      if (info(g.src).image || g.ignoreSourceCuts) continue;
      const a = g.in, b = g.in + g.srcLen;
      const hit = cutsOf(g.src).find((c) => c > a + 0.06 && c < b - 0.04);
      if (hit != null) warnings.push(`clip ${g.i + 1} (${path.basename(g.src)} ${a.toFixed(2)}–${b.toFixed(2)}) runs over a camera cut in the source at ${hit.toFixed(2)} s: part of another shot shows. Move "in" or shorten it.`);
    }
  }
  // trailer shots often fade in from black: a clip that starts or ends on a near-black frame shows as a black flash
  if (E.checkBlack !== false) {
    const yavg = (file, t) => {
      const r = spawnSync("ffmpeg", ["-hide_banner", "-ss", Math.max(0, t).toFixed(3), "-i", file, "-frames:v", "1", "-vf", "scale=96:-2,signalstats,metadata=print:key=lavfi.signalstats.YAVG", "-f", "null", "-"], { encoding: "utf8" });
      const m = (r.stderr ?? "").match(/YAVG=([\d.]+)/);
      return m ? Number(m[1]) : 255;
    };
    for (const g of segs) {
      if (info(g.src).image || g.allowBlack || /black/i.test(g.src)) continue;
      const file = path.resolve(root, g.src), a = yavg(file, g.in + 0.04), z = yavg(file, g.in + g.srcLen - 0.08);
      if (a < 22 || z < 22) warnings.push(`clip ${g.i + 1} (${path.basename(g.src)}) ${a < 22 ? "starts" : "ends"} on a near-black frame (${Math.round(Math.min(a, z))}/255): the source fades there. Move "in" (or set "allowBlack": true if it is meant).`);
    }
  }
  // a clip that starts where another clip of the same source ends is usually the same shot again (it reads as a replay)
  const near = [];
  for (let i = 0; i < segs.length; i++) for (let j = 0; j < segs.length; j++) {
    if (i === j || segs[i].src !== segs[j].src || info(segs[i].src).image) continue;
    const gap = segs[j].in - (segs[i].in + segs[i].srcLen);
    if (gap >= 0 && gap < (E.minShotGap ?? 0.6)) near.push(`${i + 1}→${j + 1}`);
  }
  if (near.length) warnings.push(`clips ${near.join(", ")} continue the same moment of the same source; that reads as a replay. Pick another shot.`);
  for (const w of warnings) console.log(`warning: ${w}`);
  for (const e of errors) console.log(`ERROR: ${e}`);
  if (!errors.length && !warnings.length) console.log(`\nAll ${segs.length} cuts sit on the beat and every source range exists.`);
  writeFileSync(path.join(out, "cuts.json"), JSON.stringify({ total, fps, beat: period, firstBeat: beats[0], beats: beats.filter((b) => b <= total), cuts: segs.map((g) => ({ n: g.i + 1, t: g.s, end: g.e, src: path.basename(g.src), bar: barBeat(g.s), type: g.type })) }, null, 2));
}

async function encode({ file, hud, gpu, audioFile }) {
  const g = graph({ hud });
  const args = ["-v", "error", "-stats", "-y", ...g.inputs];
  if (audioFile) args.push("-i", audioFile);
  const fc = audioFile ? g.video : `${g.video};${g.audio}`;
  const gfile = path.join(out, "graph.txt");
  writeFileSync(gfile, fc);
  args.push(...(fc.length > 15000 ? ["-/filter_complex", gfile] : ["-filter_complex", fc]));
  args.push("-map", `[${g.last}]`, "-map", audioFile ? `${g.inputs.filter((x) => x === "-i").length}:a` : "[aout]");
  if (preview) args.push("-c:v", "libx264", "-preset", "veryfast", "-crf", "26");
  else if (gpu) args.push("-c:v", "h264_nvenc", "-preset", "p6", "-rc", "vbr", "-cq", "18", "-b:v", "0");
  else args.push("-c:v", "libx264", "-preset", "medium", "-crf", "16");
  args.push("-pix_fmt", "yuv420p", "-r", String(fps), "-c:a", "aac", "-b:a", preview ? "160k" : "320k", "-ar", "48000", "-movflags", "+faststart", "-t", total.toFixed(4), file);
  await run("ffmpeg", args);
}

async function mixAudio(file) {
  const g = graph();
  const pre = path.join(out, "mix.pre.wav");
  await run("ffmpeg", ["-v", "error", "-y", ...g.inputs, "-filter_complex", g.audio, "-map", "[aout]", "-ar", "48000", "-c:a", "pcm_s16le", pre]);
  const { err } = await run("ffmpeg", ["-hide_banner", "-i", pre, "-af", "loudnorm=I=-14:TP=-1:LRA=11:print_format=json", "-f", "null", "-"], { quiet: true });
  const m = JSON.parse(err.slice(err.lastIndexOf("{"), err.lastIndexOf("}") + 1));
  await run("ffmpeg", ["-v", "error", "-y", "-i", pre, "-af", `loudnorm=I=-14:TP=-1:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`, "-ar", "48000", "-c:a", "pcm_s16le", file]);
}

if (mode === "check") {
  report();
  process.exit(errors.length ? 1 : 0);
}
if (errors.length) { report(); console.error("\nFix the errors above first."); process.exit(1); }

if (mode === "preview" || (mode === "play" && !flag("no-build", false) && (!existsSync(path.join(out, "preview.mp4")) || statSync(path.join(out, "preview.mp4")).mtimeMs < statSync(editFile).mtimeMs))) {
  report();
  const t0 = Date.now();
  await encode({ file: path.join(out, "preview.mp4"), hud: true });
  console.log(`\nout/preview.mp4 (${W}x${H}, ${fps} fps, with music and clip labels) in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

if (mode === "render") {
  report();
  const t0 = Date.now();
  const mix = path.join(out, "mix.wav");
  await mixAudio(mix);
  const file = path.resolve(root, flag("out", "out/edit.mp4"));
  await encode({ file, gpu: !!flag("gpu", false), audioFile: mix });
  console.log(`\n${path.relative(root, file)} (${W}x${H}, ${fps} fps, -14 LUFS) in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

if (mode === "still") {
  const t = Number(argv[1] ?? 0);
  const g = graph();
  const file = path.join(out, `still-${t}.jpg`);
  await run("ffmpeg", ["-v", "error", "-y", ...g.inputs, "-filter_complex", g.video, "-map", `[${g.last}]`, "-ss", String(t), "-frames:v", "1", "-q:v", "2", file]);
  console.log(path.relative(root, file));
}

if (mode === "sheet") {
  const cutsFile = path.join(out, "cuts.json"), prev = path.join(out, "preview.mp4");
  if (!existsSync(cutsFile) || !existsSync(prev)) { console.error("Run node edit.mjs preview first."); process.exit(1); }
  const c = JSON.parse(readFileSync(cutsFile, "utf8"));
  const sel = c.cuts.map((x) => `lt(abs(t-${((x.t + x.end) / 2).toFixed(3)}),0.02)`).join("+");
  const cols = 6, rows = Math.ceil(c.cuts.length / cols);
  await run("ffmpeg", ["-v", "error", "-y", "-i", prev, "-vf", `select='${sel}',scale=320:-2,tile=${cols}x${rows}:padding=3`, "-frames:v", "1", path.join(out, "edit-sheet.jpg")]);
  console.log("out/edit-sheet.jpg: one frame per clip, with its number and source. Check every frame shows what the cut list says.");
}

if (mode === "play") {
  const cuts = JSON.parse(readFileSync(path.join(out, "cuts.json"), "utf8"));
  const page = `<!doctype html><meta charset="utf-8"><title>Edit preview</title><style>
html,body{margin:0;height:100%;background:#0b0b0c;color:#e8e6e3;font:14px/1.4 system-ui,sans-serif}
main{display:flex;flex-direction:column;height:100%;padding:12px;box-sizing:border-box;gap:10px}
video{flex:1;min-height:0;width:100%;background:#000;border-radius:6px}
#bar{position:relative;height:46px;background:#18181b;border-radius:6px;cursor:pointer}
.b{position:absolute;top:30px;width:1px;height:16px;background:#3f3f46}.b.d{background:#71717a;top:24px;height:22px}
.c{position:absolute;top:0;height:24px;border-left:2px solid #f2b35b;padding-left:4px;font-size:11px;color:#f2b35b;white-space:nowrap;overflow:hidden}
#ph{position:absolute;top:0;bottom:0;width:2px;background:#fff}
#info{display:flex;gap:16px;font-variant-numeric:tabular-nums;color:#a1a1aa}#info b{color:#e8e6e3}
</style><main><video id="v" src="/out/preview.mp4" controls preload="auto"></video><div id="bar"><div id="ph"></div></div>
<div id="info"><span>time <b id="t">0:00.00</b></span><span>clip <b id="c">-</b></span><span>bar.beat <b id="bb">-</b></span><span>Space play/pause · ←/→ one beat · ,/. one frame</span></div></main>
<script>const D=${JSON.stringify(cuts)};const v=document.getElementById("v"),bar=document.getElementById("bar"),ph=document.getElementById("ph");
const X=t=>(t/D.total*100)+"%";D.beats.forEach((t,i)=>{const e=document.createElement("div");e.className="b"+(i%4===0?" d":"");e.style.left=X(t);bar.appendChild(e)});
D.cuts.forEach(c=>{const e=document.createElement("div");e.className="c";e.style.left=X(c.t);e.style.width=((c.end-c.t)/D.total*100)+"%";e.textContent=c.n+" "+c.src;e.title=c.src+" · bar "+c.bar+" · "+c.type;bar.appendChild(e)});
bar.onclick=e=>{const r=bar.getBoundingClientRect();v.currentTime=(e.clientX-r.left)/r.width*D.total};
const f=t=>Math.floor(t/60)+":"+(t%60).toFixed(2).padStart(5,"0");
(function tick(){const t=v.currentTime;ph.style.left=X(t);document.getElementById("t").textContent=f(t);const c=D.cuts.find(c=>t>=c.t&&t<c.end);document.getElementById("c").textContent=c?c.n+" "+c.src:"-";
const bi=D.beats.findLastIndex(b=>b<=t+0.001);document.getElementById("bb").textContent=bi<0?"-":(Math.floor(bi/4))+"."+(bi%4+1);requestAnimationFrame(tick)})();
addEventListener("keydown",e=>{if(e.key===" "){e.preventDefault();v.paused?v.play():v.pause()}else if(e.key==="ArrowRight")v.currentTime+=D.beat;else if(e.key==="ArrowLeft")v.currentTime-=D.beat;else if(e.key===".")v.currentTime+=1/D.fps;else if(e.key===",")v.currentTime-=1/D.fps});
</script>`;
  const types = { ".mp4": "video/mp4", ".json": "application/json", ".jpg": "image/jpeg" };
  const server = createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (u === "/" || u === "/index.html") { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end(page); }
    const file = path.join(root, u);
    if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); return res.end(); }
    const size = statSync(file).size, type = types[path.extname(file)] ?? "application/octet-stream";
    const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
    if (range) {
      const a = range[1] ? Number(range[1]) : 0, b = range[2] ? Number(range[2]) : size - 1;
      res.writeHead(206, { "content-type": type, "content-range": `bytes ${a}-${b}/${size}`, "accept-ranges": "bytes", "content-length": b - a + 1, "cache-control": "no-store" });
      return createReadStream(file, { start: a, end: b }).pipe(res);
    }
    res.writeHead(200, { "content-type": type, "content-length": size, "accept-ranges": "bytes", "cache-control": "no-store" });
    createReadStream(file).pipe(res);
  });
  for (let port = Number(flag("port", 4174)), tries = 0; ; port++, tries++) {
    const ok = await new Promise((r) => { server.once("error", () => r(false)); server.listen(port, "127.0.0.1", () => r(true)); });
    if (ok) { console.log(`Live player with music: http://127.0.0.1:${port}/`); break; }
    if (tries > 20) { console.error("No free port found for the player."); process.exit(1); }
  }
}
