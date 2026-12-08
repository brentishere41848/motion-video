/* engine.js: cinematic frame engine.
   Every frame is a PURE function of time t (seconds): window.render(t) draws it,
   render.mjs screenshots it. No requestAnimationFrame, no CSS transitions, no Math.random (use rng).
   Loaded as a classic script; everything below is global for timeline.js. */

/* ---------- math & easing ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** progress 0→1 of t between a and b */
const P = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, x) => a + (b - a) * x;
const E = {
  lin: (x) => x,
  sine: (x) => -(Math.cos(Math.PI * x) - 1) / 2,
  cubicOut: (x) => 1 - Math.pow(1 - x, 3),
  cubicIn: (x) => x * x * x,
  cubicInOut: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  expoOut: (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
  expoIn: (x) => (x <= 0 ? 0 : Math.pow(2, 10 * x - 10)),
  expoInOut: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2),
  backOut: (x, s = 1.6) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2),
};
/** damped spring 0→1, s = seconds since start */
function spring(s, freq = 2.2, damp = 0.42) {
  if (s <= 0) return 0;
  const w = TAU * freq, z = damp, wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * s) * (Math.cos(wd * s) + ((z * w) / wd) * Math.sin(wd * s));
}
/** deterministic random generator: const r = rng(7); r() → [0,1) */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
/** CSS-style cubic-bezier easing: const e = bezier(0.2, 0, 0, 1); e(0.5) */
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t, sy = (t) => ((ay * t + by) * t + cy) * t, dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const d = dx(t); if (Math.abs(d) < 1e-6) break; t -= (sx(t) - x) / d; }
    return sy(clamp(t));
  };
}
/** Modern presets: STD for most moves, EMPH for things arriving, ACC for things leaving. */
const STD = bezier(0.2, 0, 0, 1), EMPH = bezier(0.05, 0.7, 0.1, 1), ACC = bezier(0.3, 0, 0.8, 0.15);
/** eased progress of a move that starts at a and lasts d seconds */
const mv = (t, a, d = 0.7, ease = STD) => ease(P(t, a, a + d));

/* ---------- shared-element morphs ----------
   One element changes shape and role (input -> frame -> panel -> bar -> logo).
   const r = path(t, [[0, R(460,490,1000,100,50)], [3.02, R(560,190,800,450,20), 0.7, EMPH], ...]); setR(el, r); */
const R = (x, y, w, h, r = 16) => ({ x, y, w, h, r });
const lerpR = (a, b, e) => ({ x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), w: lerp(a.w, b.w, e), h: lerp(a.h, b.h, e), r: lerp(a.r, b.r, e) });
function path(t, steps) {
  let cur = steps[0][1];
  for (let i = 1; i < steps.length; i++) {
    const [at, rect, d = 0.7, ease = STD] = steps[i];
    if (t >= at) cur = lerpR(cur, rect, mv(t, at, d, ease));
  }
  return cur;
}
function setR(el, r) {
  el.style.left = r.x + "px"; el.style.top = r.y + "px";
  el.style.width = r.w + "px"; el.style.height = r.h + "px"; el.style.borderRadius = r.r + "px";
}

/** exponential decay "hit" envelope: 1 at h, falling off after */
const hit = (t, h, speed = 9) => (t >= h ? Math.exp(-(t - h) * speed) : 0);

/* ---------- music grid ----------
   Set from audio/analysis.json (node audio/analyze.mjs). Name the important moments in T. */
const Grid = {
  bpm: 120,
  offset: 0, // time of the first downbeat in seconds
  get beatLen() { return 60 / this.bpm; },
  beat(n) { return this.offset + n * this.beatLen; },
  bar(n) { return this.beat(n * 4); },
};

/* ---------- kinetic type ----------
   kt(el, "Every plan starts with\nthree *dots.*")
   \n = new line, *word* = accent colour, _word_ = dimmed. Words rise out of a line mask. */
function kt(el, text) {
  el.classList.add("kt");
  el.innerHTML = text
    .split("\n")
    .map((line) =>
      `<span class="ln">${line
        .split(" ")
        .filter(Boolean)
        .map((w) => {
          const cls = /^\*.*\*$/.test(w) ? "acc" : /^_.*_$/.test(w) ? "dim" : "";
          return `<span class="wd ${cls}"><span>${w.replace(/^[*_]|[*_]$/g, "")}&nbsp;</span></span>`;
        })
        .join("")}</span>`,
    )
    .join("");
  el._words = $$(".wd > span", el);
  return el;
}
/** animate words in at tin (stagger per word), out at tout (null = stays) */
function ktAnim(el, t, tin, tout = null, o = {}) {
  const st = o.stagger ?? 0.055, dur = o.dur ?? 0.75, blur = o.blur ?? 8;
  let any = false;
  el._words.forEach((w, i) => {
    const a = E.expoOut(P(t, tin + i * st, tin + i * st + dur));
    const z = tout == null ? 0 : E.expoIn(P(t, tout + i * 0.03, tout + i * 0.03 + 0.34));
    const vis = a > 0 && z < 1;
    if (vis) any = true;
    w.style.transform = `translateY(${((1 - a) * 105 - z * 105).toFixed(2)}%)`;
    w.style.opacity = vis ? 1 : 0;
    w.style.filter = blur && (a < 1 || z > 0) ? `blur(${((1 - a + z) * blur).toFixed(2)}px)` : "none";
  });
  el.style.visibility = any ? "visible" : "hidden";
}

/* ---------- camera ----------
   A camera path is a list of segments {t0, t1, a:{...}, b:{...}, ease}.
   Keys: s (scale), fx/fy (focus point in layer px, put at screen centre), ox/oy (screen offset),
   rx/ry/rz (degrees). applyCam adds motion blur from the real screen velocity. */
const K0 = { s: 1, fx: 960, fy: 540, ox: 0, oy: 0, rx: 0, ry: 0, rz: 0 };
function camAt(path, t) {
  if (t <= path[0].t0) return { ...K0, ...path[0].a };
  for (const sg of path)
    if (t < sg.t1) {
      if (t < sg.t0) return { ...K0, ...sg.a };
      const x = (sg.ease || E.cubicInOut)(P(t, sg.t0, sg.t1));
      const a = { ...K0, ...sg.a }, b = { ...K0, ...sg.b }, o = {};
      for (const k in a) o[k] = lerp(a[k], b[k] ?? a[k], x);
      return o;
    }
  const last = path[path.length - 1];
  return { ...K0, ...last.a, ...last.b };
}
const _blur = {};
let _camIds = 0;
function blurFilter(id) {
  if (_blur[id]) return _blur[id];
  const ns = "http://www.w3.org/2000/svg";
  const f = document.createElementNS(ns, "filter");
  f.setAttribute("id", id);
  ["x", "y"].forEach((k) => f.setAttribute(k, "-10%"));
  ["width", "height"].forEach((k) => f.setAttribute(k, "120%"));
  const g = document.createElementNS(ns, "feGaussianBlur");
  g.setAttribute("stdDeviation", "0 0");
  f.appendChild(g);
  $("#fx-defs").appendChild(f);
  return (_blur[id] = g);
}
function applyCam(el, path, t, extraBlur = 0) {
  const k = camAt(path, t), kp = camAt(path, t - 1 / 60);
  el.style.transformOrigin = `${k.fx}px ${k.fy}px`;
  el.style.transform = `translate(${960 + k.ox - k.fx}px, ${540 + k.oy - k.fy}px) rotateX(${k.rx}deg) rotateY(${k.ry}deg) rotateZ(${k.rz}deg) scale(${k.s})`;
  const dx = (k.ox - kp.ox) - (k.fx - kp.fx) * k.s, dy = (k.oy - kp.oy) - (k.fy - kp.fy) * k.s;
  const ds = Math.abs(k.s - kp.s) * 420;
  const bx = Math.min(60, Math.abs(dx) * 0.42 + ds) / k.s + extraBlur, by = Math.min(60, Math.abs(dy) * 0.42 + ds) / k.s + extraBlur;
  if (!el.id) el.id = "cam" + ++_camIds;
  const fe = blurFilter("mb-" + el.id);
  if (bx + by > 0.35) {
    fe.setAttribute("stdDeviation", `${bx.toFixed(2)} ${by.toFixed(2)}`);
    el.style.filter = `url(#mb-${el.id})`;
  } else el.style.filter = "none";
  return k;
}
/** depth of field: blur grows with distance from the focal plane (px of "depth") */
const dof = (depth, focus = 0, strength = 0.012) => Math.min(24, Math.abs(depth - focus) * strength);

/* ---------- atmosphere: background, grain, edge darkening ----------
   Deliberately plain. Glowing orbs, radial "spotlights", bokeh circles and oval vignettes were
   removed in 3.0.1: users named them as the first thing that makes a video look AI-made.
   The background is a flat colour, optionally with ONE soft linear falloff (like light on a wall),
   never a circle. Depth comes from the content: real UI, real footage, type, scale and layering. */
const Mood = {
  base: "#0b0c0e", // flat background (near-black, or the brand's light background)
  light: 0, // 0-1: a soft LINEAR falloff, brighter at `from`; no centre, no circle
  from: "top", // "top" | "bottom" | "left" | "right"
  tint: [255, 255, 255], // colour of that falloff; keep it neutral or very close to the base
  grain: 0.04, // film grain, also hides banding; 0-0.08
  vignette: 0, // 0-0.35: darkens the four edges in straight lines (cinematic only)
};
const _removedMood = ["bokeh", "bokehTint", "drift", "gx", "gy", "radius"];
let _warnedMood = false;
function drawAtmosphere(t, frame) {
  if (!_warnedMood && _removedMood.some((k) => Mood[k])) {
    _warnedMood = true;
    console.warn(`Mood.${_removedMood.find((k) => Mood[k])} was removed: no glow circles or bokeh. Use a flat Mood.base (and at most Mood.light as a linear falloff).`);
  }
  const bg = $("#fx-bg").getContext("2d");
  bg.fillStyle = Mood.base;
  bg.fillRect(0, 0, 960, 540);
  if (Mood.light > 0.001) {
    const [r, g, b] = Mood.tint;
    const dir = { top: [0, 0, 0, 540], bottom: [0, 540, 0, 0], left: [0, 0, 960, 0], right: [960, 0, 0, 0] }[Mood.from] ?? [0, 0, 0, 540];
    const gr = bg.createLinearGradient(...dir);
    gr.addColorStop(0, `rgba(${r},${g},${b},${0.09 * Math.min(1, Mood.light)})`);
    gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    bg.fillStyle = gr;
    bg.fillRect(0, 0, 960, 540);
  }
  const bk = document.getElementById("fx-bokeh"); // older projects still have this canvas: keep it empty
  if (bk) bk.getContext("2d").clearRect(0, 0, bk.width, bk.height);
  const gc = $("#fx-grain").getContext("2d");
  const img = gc.createImageData(480, 270), d = img.data, r = rng(frame * 7919 + 1);
  for (let i = 0; i < d.length; i += 4) {
    const v = (r() * 255) | 0;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  gc.putImageData(img, 0, 0);
  $("#fx-grain").style.opacity = Mood.grain;
  $("#fx-vignette").style.opacity = Math.min(0.35, Mood.vignette);
}

/* ---------- scenes, flashes, fades ---------- */
const _scenes = [];
/** scene("L-open", 0, 4.6, (t, local) => {...}): layer #L-open is visible and drawn only in [t0, t1) */
function scene(id, t0, t1, draw) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`scene layer #${id} not found`);
  _scenes.push({ el, t0, t1, draw });
}
const _flashes = [];
/** white (or tinted) flash on a big moment: flashAt(T.drop, 0.5) */
const flashAt = (t, amt = 0.4, speed = 9) => _flashes.push([t, amt, speed]);
let _duration = 10, _fadeIn = 0.6, _fadeOut = 0.9;
function setDuration(s, fadeIn = 0.6, fadeOut = 0.9) {
  _duration = s; _fadeIn = fadeIn; _fadeOut = fadeOut;
  window.DURATION = s;
}
/** per-frame mood hook: timeline sets moodAt = (t) => { Mood.light = ...; } */
let moodAt = () => {};
function setMood(fn) { moodAt = fn; }

window.render = function (t) {
  const frame = Math.round(t * 60);
  moodAt(t);
  drawAtmosphere(t, frame);
  for (const s of _scenes) {
    const on = t >= s.t0 && t < s.t1;
    s.el.style.display = on ? "block" : "none";
    if (on) s.draw(t, t - s.t0);
  }
  const fl = _flashes.reduce((a, [h, amt, sp]) => a + amt * hit(t, h, sp), 0);
  $("#fx-flash").style.opacity = Math.min(0.85, fl).toFixed(3);
  $("#fx-fade").style.opacity = Math.max(1 - P(t, 0, _fadeIn), P(t, _duration - _fadeOut, _duration)).toFixed(3);
  if (window.HUD) drawHud(t);
};
/** call once at the end of timeline.js, after all scenes are registered */
/* ---------- music: the grid every cue sits on ----------
   const M = await loadMusic();      // reads audio/analysis.json (node audio/analyze.mjs audio/music.wav)
   M.bar(4) -> time of bar 4 (0-based, fractions allowed: M.bar(4.5)); M.beat(n); M.hit(0) = biggest hit; M.snap(t)
   const T = cues({ frame: M.bar(1), board: M.bar(2), logo: M.hit(0) });   // registered for `node render.mjs sync` */
let MUSIC = null;
async function loadMusic(file = "audio/analysis.json") {
  const a = await (await fetch(file)).json();
  const beats = a.beats ?? [], bars = a.bars ?? [], byStrength = [...(a.hits ?? [])].sort((x, y) => y.strength - x.strength);
  const bar0 = bars[0] ?? a.firstBeat;
  MUSIC = {
    ...a,
    beat: (n) => beats[Math.round(n)] ?? a.firstBeat + n * a.beat,
    bar: (n) => { const i = Math.floor(n); return (bars[i] ?? bar0 + i * a.bar) + (n - i) * a.bar; },
    hit: (i = 0) => byStrength[i]?.t,
    snap: (t) => beats.reduce((p, b) => (Math.abs(b - t) < Math.abs(p - t) ? b : p), beats[0] ?? t),
    pos: (t) => {
      let i = 0;
      while (i + 1 < bars.length && bars[i + 1] <= t + 1e-6) i++;
      const beatIn = Math.floor((t - (bars[i] ?? 0)) / a.beat + 1e-6);
      return { bar: t < (bars[0] ?? 0) ? 0 : i + 1, beat: Math.max(1, Math.min(4, beatIn + 1)) };
    },
  };
  Grid.bpm = a.bpm; Grid.offset = bar0;
  window.MUSIC = MUSIC;
  return MUSIC;
}
const CUES = [];
/** register a moment so `node render.mjs sync` can check it against the music; returns t */
function cue(name, t) { CUES.push({ name, t }); window.CUES = CUES; return t; }
/** register every value of an object as a cue: const T = cues({ ... }) */
function cues(obj) { for (const k in obj) if (typeof obj[k] === "number") cue(k, obj[k]); return obj; }

/* ---------- preview HUD (only when window.HUD is true: previews, player, --hud stills) ---------- */
let _hud = null;
function drawHud(t) {
  if (!_hud) {
    _hud = document.createElement("div");
    _hud.style.cssText = "position:absolute;left:0;right:0;bottom:0;height:84px;z-index:60;background:rgba(0,0,0,.72);display:flex;align-items:center;gap:28px;padding:0 28px;font:600 22px/1 monospace;color:#fff";
    _hud.innerHTML = '<div id="hud-t" style="width:150px"></div><div id="hud-b" style="width:190px;color:#f2b35b"></div><div id="hud-c" style="width:330px;color:#9aa0aa;white-space:nowrap;overflow:hidden"></div><canvas id="hud-w" width="1120" height="56" style="width:1120px;height:56px"></canvas>';
    ($("#stage") || document.body).appendChild(_hud);
  }
  const m = window.MUSIC;
  $("#hud-t", _hud).textContent = `${String(Math.floor(t / 60)).padStart(2, "0")}:${(t % 60).toFixed(2).padStart(5, "0")}`;
  if (m) { const p = m.pos(t); $("#hud-b", _hud).textContent = `bar ${p.bar} · beat ${p.beat}`; }
  const past = CUES.filter((c) => c.t <= t + 1e-6).sort((a, b) => b.t - a.t)[0], next = CUES.filter((c) => c.t > t).sort((a, b) => a.t - b.t)[0];
  $("#hud-c", _hud).textContent = `${past ? past.name : "-"}${next ? `  → ${next.name} ${(next.t - t).toFixed(2)}s` : ""}`;
  const c = $("#hud-w", _hud).getContext("2d"), W = 1120, H = 56, D = window.DURATION || 1;
  c.clearRect(0, 0, W, H);
  if (m && m.energyPerHalfSecond) {
    const e = m.energyPerHalfSecond, mx = Math.max(...e);
    e.forEach((v, i) => { const x = ((i * 0.5) / D) * W, h = 4 + (v / mx) * (H - 12); c.fillStyle = i * 0.5 <= t ? "#f2b35b" : "#3a3d44"; c.fillRect(x, (H - h) / 2, Math.max(1, (0.5 / D) * W - 1), h); });
    (m.bars || []).forEach((b) => { c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect((b / D) * W, 0, 1, H); });
  }
  CUES.forEach((q) => { const x = (q.t / D) * W; c.fillStyle = "#5fd0ff"; c.beginPath(); c.moveTo(x - 5, 0); c.lineTo(x + 5, 0); c.lineTo(x, 8); c.fill(); });
  c.fillStyle = "#fff"; c.fillRect((t / D) * W - 1, 0, 2, H);
}

/* ---------- live player with music: open index.html?play (node render.mjs play) ---------- */
function startPlayer() {
  window.HUD = true;
  const stage = $("#stage"), bar = document.createElement("div");
  document.documentElement.style.cssText += ";width:100%;height:100%;overflow:hidden;background:#000";
  document.body.style.cssText += ";width:100%;height:100%;overflow:hidden;background:#000";
  stage.style.cssText += ";right:auto;bottom:auto;width:1920px;height:1080px";
  const fit = () => { const s = Math.min(innerWidth / 1920, (innerHeight - 58) / 1080); stage.style.transformOrigin = "0 0"; stage.style.transform = `translate(${(innerWidth - 1920 * s) / 2}px,0) scale(${s})`; };
  fit(); addEventListener("resize", fit);
  bar.style.cssText = "position:fixed;left:0;right:0;bottom:0;height:58px;background:#111;display:flex;align-items:center;gap:14px;padding:0 16px;font:14px system-ui;color:#ddd;z-index:99";
  bar.innerHTML = '<button id="pp" style="width:84px;height:36px;border:0;border-radius:8px;background:#f2b35b;font-weight:700;cursor:pointer">Play</button><input id="sk" type="range" min="0" step="0.01" style="flex:1"><span id="tc" style="width:150px;font-family:monospace"></span><span style="color:#888">space play · ←/→ beat · ,/. frame</span>';
  document.body.appendChild(bar);
  const audio = new Audio("audio/mix.wav"), sk = $("#sk"), D = window.DURATION;
  audio.addEventListener("error", () => { if (!audio.src.endsWith("music.wav")) audio.src = "audio/music.wav"; }, { once: true });
  sk.max = D;
  let cur = 0;
  const show = (t) => { cur = Math.max(0, Math.min(D, t)); window.render(cur); sk.value = cur; $("#tc").textContent = `${cur.toFixed(2)} / ${D.toFixed(2)} s`; };
  const toggle = () => { if (audio.paused) { audio.currentTime = cur; audio.play(); $("#pp").textContent = "Pause"; } else { audio.pause(); $("#pp").textContent = "Play"; } };
  const seek = (t) => { show(t); audio.currentTime = cur; };
  $("#pp").onclick = toggle;
  sk.oninput = () => seek(Number(sk.value));
  addEventListener("keydown", (e) => {
    if (e.code === "Space") { e.preventDefault(); toggle(); }
    const beats = window.MUSIC?.beats || [];
    if (e.code === "ArrowRight") seek(beats.find((b) => b > cur + 0.01) ?? cur + 0.5);
    if (e.code === "ArrowLeft") seek([...beats].reverse().find((b) => b < cur - 0.01) ?? cur - 0.5);
    if (e.key === ".") seek(cur + 1 / 60);
    if (e.key === ",") seek(cur - 1 / 60);
  });
  audio.addEventListener("ended", () => { $("#pp").textContent = "Play"; });
  const loop = () => { if (!audio.paused) show(audio.currentTime); requestAnimationFrame(loop); };
  show(0); loop();
}

async function ready(extra = Promise.resolve()) {
  // Load every @font-face explicitly: hidden layers do not trigger font loading, and canvas text
  // (textures, thumbnails) would silently fall back to a default serif font.
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => {})));
  await document.fonts.ready;
  await extra;
  window.ready = true;
  window.render(0);
  if (new URLSearchParams(location.search).has("play")) startPlayer();
}
