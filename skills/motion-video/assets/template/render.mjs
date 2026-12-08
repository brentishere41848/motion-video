// Renders index.html frame by frame (window.render(t)) to video, or individual stills for review.
//   node render.mjs stills 1.5,6,12.25          -> stills/t-01.50.jpg ...
//   node render.mjs sheet 16                    -> 16 evenly spaced stills + stills/sheet.jpg (contact sheet)
//   node render.mjs strip 6.02,18.01            -> filmstrip per transition (12 frames, 0.1 s apart) -> stills/strip.jpg
//   node render.mjs video                       -> out/video.mp4 (1080p60, with audio/mix.wav if it exists)
//   node render.mjs video --scale=2             -> 4K (3840x2160) 60 fps
//   node render.mjs video --from=10 --to=14 --fps=30 --out=out/test.mp4
//   node render.mjs preview                     -> out/preview.mp4: fast 540p30 WITH music and a HUD (time, bar.beat, cue, waveform)
//   node render.mjs sync                        -> checks every cue() against the beats, bars and hits of the music
//   node render.mjs lint                        -> finds the "AI look" in index.html/timeline.js: glow circles, bokeh, emoji, neon shadows, idle wobble
//   node render.mjs play [--port=4173]          -> live player with music in the browser: http://127.0.0.1:4173/index.html?play
//   node render.mjs video --alpha               -> out/overlay.mov: transparent background (ProRes 4444) for titles over real footage (edit skill)
//   --hud adds the HUD to stills, sheet, strip or video; --workers=N renders N parts in parallel (default: half the cores, max 8).
//   Uses the GPU by default; set RENDER_GPU=0 to force software rendering.
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawnSync, spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";

const here = import.meta.dirname;
const [cmd = "sheet", ...rest] = process.argv.slice(2);
const isPreview = cmd === "preview";
const mode = isPreview ? "video" : cmd;
const flag = (k, d) => {
  const hit = rest.find((a) => a.startsWith(`--${k}=`));
  return hit ? hit.split("=")[1] : d;
};
const run = (cmd, args, opts = {}) =>
  new Promise((res, rej) => {
    const p = spawn(cmd, args, { stdio: "inherit", ...opts });
    p.on("close", (c) => (c === 0 ? res() : rej(new Error(`${cmd} exit ${c}`))));
  });
const scale = Number(flag("scale", isPreview ? 0.5 : 1));
const fps = Number(flag("fps", isPreview ? 30 : 60));
const hud = isPreview || rest.includes("--hud");
const alpha = rest.includes("--alpha");
const ext = alpha ? ".mov" : ".mp4";
const defaultOut = isPreview ? "out/preview.mp4" : alpha ? "out/overlay.mov" : "out/video.mp4";
const part = flag("part", null); // "k/N" when running as a worker
const workers = Number(flag("workers", Math.max(1, Math.min(8, Math.floor(os.cpus().length / 2)))));

/* ---------- lint: the look that users call "AI-made", found in the source ---------- */
// A shadow is a glow when it has a blur of 8 px or more and its colour is not dark.
// (Black drop shadows under cards and 1 px hairlines are fine.)
function glowShadow(line) {
  for (const m of line.matchAll(/(?:text|box)-shadow\s*:\s*([^;"}]+)/gi)) {
    const parts = m[1].split(/,(?![^(]*\))/);
    for (const p of parts) {
      const lengths = p.replace(/[a-z-]+\([^)]*\)|#[0-9a-f]+/gi, " ").trim().split(/\s+/).filter((x) => /^-?\d*\.?\d+(px)?$/.test(x));
      const blur = Math.abs(parseFloat(lengths[2] ?? "0")); // x, y, blur (, spread)
      if (blur < 8) continue;
      const rgb = p.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
      const hex = p.match(/#([0-9a-f]{3}|[0-9a-f]{6})\b/i);
      let c = null;
      if (rgb) c = rgb.slice(1, 4).map(Number);
      else if (hex) { const h = hex[1].length === 3 ? hex[1].replace(/./g, "$&$&") : hex[1]; c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
      else if (/var\(--accent|currentColor/i.test(p)) return true;
      if (c && Math.max(...c) > 60) return true;
    }
  }
  return false;
}
function lint() {
  const files = ["index.html", "timeline.js"].filter((f) => existsSync(path.join(here, f)));
  const rules = [
    // a radial gradient is a glow, except a tiny repeated dot (a dot grid: stops of 3 px or less)
    [(line) => /createRadialGradient\(/.test(line) || [...line.matchAll(/radial-gradient\(([^;]*?)\)\s*[,;"]/g)].some((m) => !/(^|[\s,])(0?\.?\d|[1-3](\.\d+)?)px\b/.test(m[1])), "error", "a radial gradient: glowing circles and orbs look AI-made. Use a flat background, or Mood.light (a linear falloff)"],
    [/conic-gradient\(/, "error", "a conic gradient (aurora or ray burst)"],
    [/Mood\.(bokeh|bokehTint|drift|gx|gy|radius)\b/, "error", "Mood.bokeh/drift/gx/gy/radius were removed: no bokeh circles, no drifting light"],
    [(line) => glowShadow(line), "error", "a coloured or light shadow with a blur is a neon glow. Shadows are dark and only under objects"],
    [/drop-shadow\([^)]*(rgba?\((?!\s*0\s*,\s*0\s*,\s*0)|#(?!000))/i, "error", "a coloured drop-shadow is a glow"],
    [/backdrop-filter\s*:\s*blur/, "warn", "frosted-glass cards are a stock AI look; use solid panels like the real product"],
    [/background-clip\s*:\s*text/, "warn", "gradient text is a stock AI look; use one solid accent colour"],
    [/mix-blend-mode\s*:\s*(screen|plus-lighter|color-dodge|lighten)/, "warn", "a light blend mode usually makes a glow"],
    // emoji and pictographs (plain typographic marks like ✓ ✗ • → stay allowed)
    [/[\u{1F000}-\u{1FAFF}\u{2600}-\u{26FF}\u{2705}\u{2728}\u{274C}\u{2764}\u{2B50}\u{2B55}]/u, "error", "an emoji: use real icons from the product, or none"],
    [/\bMath\.random\(|\bDate\.now\(|requestAnimationFrame|@keyframes|\banimation\s*:|\btransition\s*:/, "error", "non-deterministic or CSS animation: every frame must follow from t"],
    [/\bspring\(/, "warn", "a spring bounce: prefer precise easing (STD, EMPH, expoOut) in the modern style"],
    [/\bflashAt\(/, "warn", "a flash: none in the modern style, at most 0.15 and only on the biggest hit in the cinematic style"],
    [/\bblur:\s*[1-9]/, "warn", "a blurry type reveal: use crisp mask reveals (blur: 0)"],
    [/Math\.(sin|cos)\(\s*(t|local)\s*\*/, "warn", "a sine on time usually means idle wobble or drift; move things only when they change state"],
    [/\bkt\([^)]*!["'`]/, "warn", "an exclamation mark in on-screen text reads as hype"],
  ];
  let errors = 0, warns = 0;
  for (const f of files) {
    const lines = readFileSync(path.join(here, f), "utf8").split(/\r?\n/);
    lines.forEach((line, i) => {
      if (/lint-ok/.test(line)) return; // a deliberate, reviewed exception
      for (const [re, level, msg] of rules) {
        if (!(typeof re === "function" ? re(line) : re.test(line))) continue;
        level === "error" ? errors++ : warns++;
        console.log(`${level === "error" ? "✗" : "!"} ${f}:${i + 1}  ${msg}`);
      }
    });
  }
  console.log(errors || warns ? `lint: ${errors} error(s), ${warns} warning(s). Fix errors; review warnings (add "// lint-ok" to a line you have reviewed on purpose).` : "lint: clean (no glow, bokeh, emoji, idle motion or CSS animation found)");
  return errors;
}
if (cmd === "lint") process.exit(lint() ? 1 : 0);
if (!part && ["video", "sync", "sheet"].includes(mode) && !rest.includes("--no-lint")) {
  if (lint() && mode === "video" && !isPreview && !rest.includes("--force")) {
    console.log("Final render stopped: fix the lint errors first (or pass --force after the user has approved this look).");
    process.exit(1);
  }
}

/* ---------- orchestrator: split the video over parallel workers ---------- */
if (mode === "video" && !part && workers > 1) {
  const out = path.resolve(here, flag("out", defaultOut));
  mkdirSync(path.dirname(out), { recursive: true });
  const base = out.replace(/\.(mp4|mov)$/, "");
  const t0 = Date.now();
  console.log(`rendering with ${workers} parallel workers (${Math.round(1080 * scale)}p, ${fps} fps${hud ? ", HUD" : ""})`);
  const pass = [...rest.filter((a) => /^--(from|to)=/.test(a)), `--scale=${scale}`, `--fps=${fps}`, ...(hud ? ["--hud"] : []), ...(alpha ? ["--alpha"] : [])];
  const parts = Array.from({ length: workers }, (_, k) => `${base}.part${k}${ext}`);
  await Promise.all(parts.map((p, k) => run(process.execPath, [path.join(here, "render.mjs"), "video", ...pass, `--part=${k}/${workers}`, `--out=${p}`], { cwd: here })));
  const list = `${base}.parts.txt`;
  writeFileSync(list, parts.map((p) => `file '${p.replace(/\\/g, "/")}'`).join("\n"));
  const silent = `${base}.video${ext}`;
  await run("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", silent]);
  parts.forEach((p) => rmSync(p, { force: true }));
  rmSync(list, { force: true });
  await mux(silent, out, Number(flag("from", 0)), flag("to", null));
  console.log(`done: ${out}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  process.exit(0);
}

async function mux(silent, out, from, to) {
  if (alpha) { await run("ffmpeg", ["-v", "error", "-y", "-i", silent, "-c", "copy", out]); rmSync(silent, { force: true }); return; }
  const mix = path.join(here, "audio", "mix.wav");
  if (existsSync(mix)) {
    const dur = (f) => Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" }).stdout);
    const need = (to ? Number(to) : dur(silent) + from) - from, have = dur(mix) - from;
    if (have < need - 0.3) console.log(`WARNING: audio/mix.wav is ${have.toFixed(1)} s but the video is ${need.toFixed(1)} s, so the video is cut short. Set "duration" in audio/mix.json and run node audio/mix.mjs again.`);
    await run("ffmpeg", ["-v", "error", "-y", "-i", silent, "-ss", String(from), ...(to ? ["-t", String(Number(to) - from)] : []), "-i", mix,
      "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "320k", "-shortest", "-movflags", "+faststart", out]);
  } else {
    await run("ffmpeg", ["-v", "error", "-y", "-i", silent, "-c", "copy", "-movflags", "+faststart", out]);
    console.log("(no audio/mix.wav found: video without sound)");
  }
  rmSync(silent, { force: true });
}

/* ---------- tiny static server (fonts, modules and the importmap do not work over file://) ---------- */
const { chromium } = await import("playwright");
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".json": "application/json", ".wav": "audio/wav", ".mp3": "audio/mpeg" };
const server = createServer((req, res) => {
  const file = path.join(here, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!file.startsWith(here) || !existsSync(file) || statSync(file).isDirectory()) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "Content-Type": types[path.extname(file).toLowerCase()] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
});
// play: try the requested port (default 4173) and the next few if they are taken (for example after a restart)
for (let port = mode === "play" ? Number(flag("port", 4173)) : 0, tries = 0; ; port = port ? port + 1 : 0, tries++) {
  const ok = await new Promise((r) => { server.once("error", () => r(false)); server.listen(port, "127.0.0.1", () => r(true)); });
  if (ok) break;
  if (tries > 20) { console.error("No free port found for the player."); process.exit(1); }
}
const url = `http://127.0.0.1:${server.address().port}/index.html`;
if (mode === "play") {
  console.log(`Live player with music: ${url}?play`);
  console.log("Space = play/pause, arrows = previous/next beat, comma/period = one frame. Ctrl+C to stop.");
  await new Promise(() => {});
}

const browser = await chromium.launch({
  // GPU by default (about 6x faster); RENDER_GPU=0 forces the software renderer (SwiftShader).
  args: ["--force-color-profile=srgb", "--disable-lcd-text", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader",
    ...(process.env.RENDER_GPU === "0" ? ["--use-angle=swiftshader"] : ["--enable-gpu", ...(process.platform === "win32" ? ["--use-angle=d3d11"] : [])])],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: mode === "video" ? Math.max(1, scale) : 1 });
let pageErrors = 0;
page.on("pageerror", (e) => { pageErrors++; console.error("PAGE ERROR:", e.message); });
page.on("console", (m) => { if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) console.error("console:", m.text()); });
page.on("response", (r) => { if (r.status() >= 400 && !r.url().endsWith("favicon.ico")) console.error(`HTTP ${r.status()}: ${r.url()}`); });
await page.goto(url);
await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 }).catch(async () => {
  console.error("window.ready never became true: check the errors above (missing file, JS error in timeline.js).");
  await browser.close(); server.close(); process.exit(1);
});
const duration = await page.evaluate(() => window.DURATION);
if (hud) await page.evaluate(() => { window.HUD = true; });
const shot = async (t, file) => {
  await page.evaluate((x) => window.render(x), t);
  await page.screenshot({ path: file, type: file.endsWith(".jpg") ? "jpeg" : "png", ...(file.endsWith(".jpg") ? { quality: 90 } : {}) });
};

try {
  if (mode === "sync") {
    // every registered cue against the music grid
    const { readFileSync } = await import("node:fs");
    const a = JSON.parse(readFileSync(path.join(here, "audio", "analysis.json"), "utf8"));
    const cueList = await page.evaluate(() => (window.CUES || []).map((c) => ({ name: c.name, t: c.t })));
    if (!cueList.length) console.log("No cues registered. In timeline.js use: const T = cues({ ... }) (see references/engine.md).");
    const beats = a.beats ?? [], bars = a.bars ?? [], hits = a.hits ?? [];
    const near = (arr, t) => arr.reduce((p, x) => (Math.abs(x - t) < Math.abs(p - t) ? x : p), arr[0] ?? Infinity);
    let bad = 0;
    console.log("cue                     time     nearest beat   offset   on a bar   hit nearby");
    for (const c of [...cueList].sort((x, y) => x.t - y.t)) {
      const b = near(beats, c.t), off = (c.t - b) * 1000, onBar = Math.abs(near(bars, c.t) - c.t) < 0.04;
      const h = hits.filter((x) => Math.abs(x.t - c.t) < 0.12).sort((x, y) => y.strength - x.strength)[0];
      const silent = a.musicEnd && c.t > a.musicEnd + 0.2;
      const onHit = hits.some((x) => Math.abs(x.t - c.t) <= 0.04); // a measured hit is what you hear: a cue on it is on time even if the beat grid drifts
      const ok = Math.abs(off) <= 40 || onHit || silent || c.t <= 0.05;
      if (!ok) bad++;
      console.log(`${c.name.padEnd(22)} ${c.t.toFixed(2).padStart(7)}  ${b.toFixed(2).padStart(9)}    ${(off >= 0 ? "+" : "") + off.toFixed(0).padStart(4)} ms   ${onBar ? "bar" : "   "}        ${h ? `x${h.strength}` : ""}${silent ? "   (after the music: free)" : ok ? "" : "   <- OFF THE BEAT"}`);
    }
    const big = [...hits].sort((x, y) => y.strength - x.strength).slice(0, 5).filter((h) => h.t < duration);
    const unused = big.filter((h) => !cueList.some((c) => Math.abs(c.t - h.t) < 0.15));
    console.log("");
    console.log(bad ? `${bad} cue(s) are more than 40 ms off the beat: snap them with M.snap(t) or put them on M.bar(n).` : "All cues sit on the beat (within 40 ms).");
    if (unused.length) console.log(`Big hits without a cue: ${unused.map((h) => `${h.t}s (x${h.strength})`).join(", ")}. Put a visual moment on them (the logo on the biggest).`);
    if (a.musicEnd && duration < a.musicEnd - 0.5) console.log(`The video (${duration}s) ends before the music does (${a.musicEnd}s): the music gets cut off.`);
    else if (a.musicEnd) console.log(`The music ends at ${a.musicEnd}s; the video runs to ${duration}s${duration - a.musicEnd > 1 ? " (end card in silence)" : ""}.`);
  } else if (mode === "strip") {
    // frame-by-frame check of transitions: one row of frames around every given moment
    const dir = path.join(here, "stills");
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const centers = (rest.find((a) => !a.startsWith("--")) ?? "0").split(",").map(Number);
    const n = Number(flag("frames", 12)), step = Number(flag("step", 0.1));
    const rows = [];
    for (const [ri, c] of centers.entries()) {
      const files = [];
      for (let k = 0; k < n; k++) {
        const t = Math.max(0, +(c + (k - Math.floor(n * 0.6)) * step).toFixed(3));
        const f = path.join(dir, `s${ri}-${String(k).padStart(2, "0")}.jpg`);
        await shot(t, f);
        files.push(f);
      }
      const row = path.join(dir, `row${ri}.jpg`);
      const chain = files.map((_, i) => `[${i}]scale=320:-1[s${i}]`).join(";") + ";" + files.map((_, i) => `[s${i}]`).join("") + `hstack=inputs=${files.length}`;
      await run("ffmpeg", ["-v", "error", "-y", ...files.flatMap((f) => ["-i", f]), "-filter_complex", chain, "-frames:v", "1", row]);
      rows.push(row);
    }
    const out = path.join(dir, "strip.jpg");
    if (rows.length === 1) await run("ffmpeg", ["-v", "error", "-y", "-i", rows[0], out]);
    else await run("ffmpeg", ["-v", "error", "-y", ...rows.flatMap((f) => ["-i", f]), "-filter_complex", `${rows.map((_, i) => `[${i}]`).join("")}vstack=inputs=${rows.length}`, "-frames:v", "1", out]);
    console.log("filmstrip:", out, `(${centers.length} transition(s), ${n} frames each, ${step}s apart)`);
  } else if (mode === "stills" || mode === "sheet") {
    const dir = path.join(here, "stills");
    mkdirSync(dir, { recursive: true });
    let times;
    if (mode === "stills") times = (rest[0] ?? "0").split(",").map(Number);
    else {
      const n = Number(rest.find((a) => !a.startsWith("--")) ?? 16);
      times = Array.from({ length: n }, (_, i) => +(((i + 0.5) * duration) / n).toFixed(2));
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
    }
    const files = [];
    for (const t of times) {
      const f = path.join(dir, `t-${t.toFixed(2).padStart(6, "0")}.jpg`);
      await shot(t, f);
      files.push(f);
      console.log(f);
    }
    if (mode === "sheet") {
      const cols = 4;
      const inputs = files.flatMap((f) => ["-i", f]);
      const chain = files.map((_, i) => `[${i}]scale=480:-1[s${i}]`).join(";") + ";" + files.map((_, i) => `[s${i}]`).join("") +
        `xstack=inputs=${files.length}:layout=${files.map((_, i) => `${(i % cols) * 484}_${Math.floor(i / cols) * 274}`).join("|")}:fill=white`;
      await run("ffmpeg", ["-v", "error", "-y", ...inputs, "-filter_complex", chain, "-frames:v", "1", path.join(dir, "sheet.jpg")]);
      console.log("contact sheet:", path.join(dir, "sheet.jpg"));
    }
  } else if (mode === "video") {
    const from = Number(flag("from", 0)), to = Number(flag("to", duration));
    const out = path.resolve(here, flag("out", defaultOut));
    mkdirSync(path.dirname(out), { recursive: true });
    const total = Math.round((to - from) * fps);
    let a = 0, b = total, tag = "";
    if (part) {
      const [k, n] = part.split("/").map(Number);
      a = Math.floor((total * k) / n); b = Math.floor((total * (k + 1)) / n); tag = `[${k + 1}/${n}] `;
    }
    const target = part ? out : out.replace(/\.(mp4|mov)$/, `.video${ext}`);
    const enc = alpha
      ? ["-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "-", "-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-vendor", "apl0"]
      : ["-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "fast", "-crf", scale > 1 ? "15" : "13"];
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", ...enc, "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", target], { stdio: ["pipe", "inherit", "inherit"] });
    const t0 = Date.now();
    // Chrome DevTools capture with optimizeForSpeed is much faster than page.screenshot for long renders.
    const cdp = await page.context().newCDPSession(page);
    if (alpha) {
      // transparent page: only what the layers draw ends up in the overlay
      await cdp.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
      await page.addStyleTag({ content: "html,body,#stage{background:transparent!important}#fx-bg,#fx-bokeh,#fx-grain,#fx-vignette,#fx-fade{display:none!important}" });
    }
    for (let f = a; f < b; f++) {
      await page.evaluate((x) => window.render(x), from + f / fps);
      const { data } = await cdp.send("Page.captureScreenshot", { ...(alpha ? { format: "png" } : { format: "jpeg", quality: 95 }), optimizeForSpeed: true, captureBeyondViewport: false, clip: { x: 0, y: 0, width: 1920, height: 1080, scale } });
      const buf = Buffer.from(data, "base64");
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
      if ((f - a) % 300 === 0) console.log(`${tag}frame ${f - a}/${b - a}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
    ff.stdin.end();
    await new Promise((r) => ff.on("close", r));
    if (!part) {
      await mux(target, out, from, flag("to", null));
      console.log(`done: ${out}  (${total} frames, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    }
  }
  if (pageErrors) console.error(`WARNING: ${pageErrors} error(s) in the page, see above.`);
} finally {
  await browser.close();
  server.close();
}
