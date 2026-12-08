/* motion-video: "The Keeper" (44 s, cinematic 3D). An example for the motion-video skill.
   The camera flies through one space, and every move starts on a hit you can hear in the music:
   "A short film about a lighthouse keeper." is sent (1.93) -> a storyboard of six real shots ->
   the timeline (10.2) -> the cut film on a big screen (14.6; the storm on 16.23) ->
   at the halfway point "Make it 3D." is sent (21.23) and the last shot opens up into a real 3D scene
   that the camera circles -> near silence -> the logo on the biggest hit of the track (33.11).
   Footage: "Herr Olsson und die Einsamkeit" (Schneckenburger & Sackmann, 2013, CC BY 4.0) and
   "A Quick Visit to the Point Reyes Lighthouse" (U.S. National Park Service, public domain).
   Music: Scott Buckley, "Phoenix" (CC BY 4.0), the excerpt from 263.448 s. */
import * as THREE from "three";

const M = await loadMusic();
const T = cues({ send: 1.93, board: M.bar(5), track: 10.2, film: 14.6, storm: 16.23, make3d: 21.23, quiet: 27.87, mark: 33.11, word: M.snap(33.84), pill: M.snap(36.49) });
const END = 43.6;
setDuration(END, 0.5, 2.2);
setMood((t) => {
  Mood.base = "#050608"; Mood.tint = [242, 179, 91]; Mood.from = "top"; Mood.grain = 0.05; Mood.vignette = 0.25;
  Mood.light = 0.3 + 0.5 * mv(t, T.storm, 1.2) * (1 - mv(t, T.make3d, 1)); // a linear falloff from the top, no circle
});
flashAt(T.mark, 0.12, 6); // lint-ok: cinematic, the biggest hit only

/* ---------- the short film: six real shots, as frame sequences (film/s1..s6, 30 fps, 3 s each) ---------- */
const SHOTS = ["01 · The lighthouse", "02 · The island", "03 · The keeper", "04 · The storm", "05 · Alone", "06 · Night"];
const frame = (k, s) => `film/s${k + 1}/${String(1 + Math.min(89, Math.max(0, Math.floor((((s % 2.95) + 2.95) % 2.95) * 30)))).padStart(4, "0")}.jpg`;
const CUT = [[T.film, 0], [T.storm, 3], [17.9, 4], [19.6, 5]]; // the cut on the big screen: [start, shot]
const filmShot = (t) => { let c = CUT[0]; for (const x of CUT) if (t >= x[0]) c = x; return c; };
const imgs = [];
const setImg = (img, src) => { if (img.getAttribute("src") !== src) img.setAttribute("src", src); };

/* ---------- the CSS 3D world ---------- */
const world = $("#world");
const objs = [];
function addObj(html, x, y, z, w, h) {
  const el = document.createElement("div");
  el.className = "obj";
  el.style.width = w + "px"; el.style.height = h + "px";
  el.innerHTML = html;
  world.appendChild(el);
  const o = { el, x, y, z, w, h };
  objs.push(o);
  return o;
}
const Z_BOARD = -1500, Z_TRACK = -3400, Z_SCREEN = -5200;

const prompt = addObj(`<div class="card" style="width:1100px;height:130px;display:flex;align-items:center;padding:0 46px;font-size:40px;font-weight:500;letter-spacing:-.01em"><span id="ptext"></span></div><div id="psend" style="position:absolute;right:26px;top:31px;width:68px;height:68px;border-radius:50%;background:var(--accent)"></div>`, 0, 0, 0, 1100, 130);

const panels = SHOTS.map((label, i) => {
  const x = (i % 3 - 1) * 560, y = (Math.floor(i / 3) - 0.5) * 340;
  const o = addObj(`<div class="card" style="width:520px;height:292px;position:relative"><img class="shot"><div class="lbl" style="position:absolute;left:16px;top:14px;color:#efe9dc;text-shadow:0 1px 6px #000">${label}</div></div>`, x, y, Z_BOARD, 520, 292);
  o.img = o.el.querySelector("img"); imgs.push(o.img);
  return o;
});

const CLIPW = 300, CLIPG = 14;
const clips = SHOTS.map((_, i) => {
  const o = addObj(`<div class="card" style="width:${CLIPW}px;height:169px;border-radius:10px"><img class="shot"></div>`, (i - 2.5) * (CLIPW + CLIPG), -60, Z_TRACK, CLIPW, 169);
  o.img = o.el.querySelector("img"); imgs.push(o.img);
  return o;
});
const en = M.energyPerHalfSecond, emax = Math.max(...en), NW = 180, wr = rng(5);
const wave = addObj(`<svg width="1880" height="90" style="overflow:visible">${Array.from({ length: NW }, (_, k) => {
  const tt = T.track + (k / NW) * (T.film - T.track), i0 = Math.floor(tt / 0.5), f = tt / 0.5 - i0;
  const e = ((en[i0] ?? 0) * (1 - f) + (en[i0 + 1] ?? 0) * f) / emax, h = 4 + e * 70 * (0.6 + 0.4 * wr());
  return `<rect x="${k * 10.4}" y="${45 - h / 2}" width="5" height="${h.toFixed(1)}" rx="2.5" fill="#2c2e33"/>`;
}).join("")}<rect id="wph" x="0" y="-250" width="3" height="350" fill="var(--accent)"/></svg>`, 0, 120, Z_TRACK, 1880, 90);
const waveRects = $$("rect:not(#wph)", wave.el);

const screen = addObj(`<div class="card" style="width:1600px;height:900px;border-radius:14px"><img class="shot"></div>`, 0, -50, Z_SCREEN, 1600, 900);
screen.img = screen.el.querySelector("img"); imgs.push(screen.img);

/* the CSS camera: still, then one purposeful move that starts on a hit */
const CAM = [
  [0, { z: 260 }],
  [T.send, { z: 260 }],
  [T.send + 1.5, { z: Z_BOARD + 260 }],
  [T.board, { z: Z_BOARD + 260 }],
  [T.track - 0.01, { z: Z_BOARD + 190 }],
  [T.track + 1.45, { y: 40, z: Z_TRACK + 420, rx: -10 }],
  [T.film, { y: 40, z: Z_TRACK + 380, rx: -10 }],
  [T.film + 1.6, { z: Z_SCREEN + 250 }],
  [99, { z: Z_SCREEN + 250 }],
];
const EASES = { [T.send]: E.expoInOut, [T.track - 0.01]: E.expoInOut, [T.film]: E.expoInOut, [T.board]: E.sine };
function cam(t) {
  for (let i = 0; i < CAM.length - 1; i++) {
    const [t0, a] = CAM[i], [t1, b] = CAM[i + 1];
    if (t < t1) {
      const x = (EASES[t0] ?? E.lin)(P(t, t0, t1)), o = {};
      for (const k of ["x", "y", "z", "rx"]) o[k] = lerp(a[k] ?? 0, b[k] ?? 0, x);
      return o;
    }
  }
  return { x: 0, y: 0, z: Z_SCREEN + 250, rx: 0 };
}

/* ---------- the real 3D scene (three.js): the last shot, rebuilt ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $("#gl"), antialias: true, alpha: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(1920, 1080, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const S3 = new THREE.Scene();
S3.background = new THREE.Color(0x070b14);
S3.fog = new THREE.FogExp2(0x070b14, 0.016);
const camera = new THREE.PerspectiveCamera(34, 1920 / 1080, 0.1, 400);
S3.add(new THREE.AmbientLight(0x9fb2d6, 0.8));
const moonLight = new THREE.DirectionalLight(0xc8d6ff, 1.8); moonLight.position.set(-30, 40, 40); S3.add(moonLight);
const r3 = rng(21);
const seaGeo = new THREE.PlaneGeometry(260, 260, 140, 140); seaGeo.rotateX(-Math.PI / 2);
const seaBase = seaGeo.attributes.position.array.slice();
S3.add(new THREE.Mesh(seaGeo, new THREE.MeshStandardMaterial({ color: 0x16263d, roughness: 0.3, metalness: 0.2, flatShading: true })));
const rockMat = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.95, flatShading: true });
for (let i = 0; i < 9; i++) {
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6 + r3() * 2.4, 0), rockMat);
  const a = r3() * Math.PI * 2, d = r3() * 3.2;
  m.position.set(Math.cos(a) * d, -0.4 + r3() * 0.8, Math.sin(a) * d); m.rotation.set(r3() * 3, r3() * 3, r3() * 3); m.scale.y = 0.7;
  S3.add(m);
}
const tower = new THREE.Group(); tower.position.y = 1.2; S3.add(tower);
const white = new THREE.MeshStandardMaterial({ color: 0xe8e2d6, roughness: 0.6 }), red = new THREE.MeshStandardMaterial({ color: 0x9a2b25, roughness: 0.6 }), dark = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.5, metalness: 0.4 });
const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.25, 9, 40), white); body.position.y = 4.5; tower.add(body);
const rAt = (y) => 1.25 - (y / 9) * 0.4 + 0.012; // the tower's radius at height y
[2.6, 5.4].forEach((y) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(rAt(y + 1.2), rAt(y), 1.2, 40), red); b.position.y = y + 0.6; tower.add(b); });
const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.18, 40), dark); gallery.position.y = 9.1; tower.add(gallery);
const glassMat = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffc86a, emissiveIntensity: 0, roughness: 0.2 });
const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.1, 24), glassMat); lantern.position.y = 9.75; tower.add(lantern);
const cap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.9, 24), dark); cap.position.y = 10.75; tower.add(cap);
const lampLight = new THREE.PointLight(0xffc86a, 0, 60, 1.6); lampLight.position.y = 9.75; tower.add(lampLight);
const beam = new THREE.Group(); beam.position.y = 9.75; tower.add(beam);
const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
[0, Math.PI].forEach((a) => { const c = new THREE.Mesh(new THREE.ConeGeometry(4.5, 70, 32, 1, true), beamMat); c.rotation.z = Math.PI / 2; c.position.x = 35; const h = new THREE.Group(); h.rotation.y = a; h.add(c); beam.add(h); });
const moon = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 32), new THREE.MeshBasicMaterial({ color: 0xf4f1e8, fog: false })); moon.position.set(-60, 55, -150); S3.add(moon);
const starPos = new Float32Array(900 * 3);
for (let i = 0; i < 900; i++) { const a = r3() * Math.PI * 2, e = 0.08 + r3() * 1.3, R = 180; starPos.set([Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R], i * 3); }
const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
S3.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.6, sizeAttenuation: true, fog: false })));

function draw3d(t) {
  const p = seaGeo.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) { const x = seaBase[i], z = seaBase[i + 2]; p[i + 1] = Math.sin(x * 0.18 + t * 1.1) * 0.35 + Math.sin(z * 0.23 - t * 0.8) * 0.3 + Math.sin((x + z) * 0.5 + t * 1.7) * 0.08 - 0.3; }
  seaGeo.attributes.position.needsUpdate = true; seaGeo.computeVertexNormals();
  const on = 0.6 + 0.4 * mv(t, T.make3d + 0.6, 1.2);
  glassMat.emissiveIntensity = 2.2 * on; lampLight.intensity = 60 * on; beamMat.opacity = 0.16 * on;
  beam.rotation.y = t * 0.7;
  // the camera starts on the framing of the flat shot, then circles the tower and rises
  const orbit = E.sine(P(t, T.make3d + 0.9, T.quiet + 3)), up = E.cubicInOut(P(t, T.quiet, T.mark));
  const ang = lerp(-0.25, 1.5, orbit), rad = lerp(30, 17, orbit), hgt = lerp(4.5, 8.5, orbit) + 5 * up;
  camera.position.set(Math.sin(ang) * rad - 6 * (1 - orbit), hgt, Math.cos(ang) * rad);
  camera.lookAt(lerp(-4, 0, orbit), lerp(6, 8.5, orbit) + 2 * up, 0);
  renderer.render(S3, camera);
}

/* ---------- headlines ---------- */
kt($("#H1"), "One sentence becomes *a storyboard.*");
kt($("#H2"), "Real shots, cut *on the music.*");
kt($("#H3"), "Your short film, *ready to watch.*");
kt($("#H5"), "The same scene, *now in 3D.*");
kt($("#H4"), "Say what you want.");
const sentence = "A short film about a lighthouse keeper.";
const sentence2 = "Make it 3D.";

scene("L-world", 0, T.make3d + 2.4, (t) => {
  const c = cam(t);
  world.style.transform = `rotateX(${c.rx}deg) translate3d(${-c.x}px, ${-c.y}px, ${-c.z}px)`;
  for (const o of objs) {
    const d = c.z - o.z;
    o.vis = clamp((d - 30) / 160) * (1 - clamp((d - 5200) / 1200));
    o.el.style.transform = `translate3d(${o.x - o.w / 2}px, ${o.y - o.h / 2}px, ${o.z}px)`;
    const focus = Math.abs(d - 400) > 900 ? (Math.abs(d - 400) - 900) / 260 : 0;
    o.el.style.filter = focus > 0.2 ? `blur(${Math.min(8, focus).toFixed(2)}px)` : "none";
  }
  // 1. the prompt
  const n = Math.floor(P(t, 0.25, 1.65) * sentence.length);
  $("#ptext").innerHTML = sentence.slice(0, n) + `<span class="caret" style="opacity:${t < T.send && (n < sentence.length || Math.floor(t * 2.4) % 2 === 0) ? 1 : 0}"></span>`;
  $("#psend").style.transform = `scale(${1 - 0.12 * hit(t, T.send, 10)})`;
  prompt.el.style.opacity = prompt.vis * mv(t, 0.05, 0.4) * (1 - mv(t, T.send + 0.35, 0.5));
  // 2. the storyboard: six real shots arrive one by one, and play
  const beatLen = M.beat(1) - M.beat(0);
  panels.forEach((o, i) => {
    const a = mv(t, T.send + 0.5 + i * 2 * beatLen, 0.7, EMPH);
    o.el.style.opacity = o.vis * a;
    o.el.style.transform += ` translateY(${((1 - a) * 40).toFixed(1)}px)`;
    if (o.vis * a > 0.01) setImg(o.img, frame(i, t - T.send));
  });
  // 3. the timeline: the playhead lights each clip; at the film cue the clips fly into the big screen
  const ph = clamp((t - (T.track + 0.9)) / (T.film - 0.3 - (T.track + 0.9)));
  clips.forEach((o, i) => {
    const a = mv(t, T.track + 0.5 + i * 0.08, 0.6, EMPH);
    const start = T.track + 0.9 + (i / 6) * (T.film - 0.3 - (T.track + 0.9));
    const lit = t >= start ? 0.3 + 0.7 * hit(t, start, 3) : 0;
    o.el.firstChild.style.borderColor = lit ? `rgba(242,179,91,${lit.toFixed(2)})` : "";
    const g = mv(t, T.film, 1.5, E.expoInOut);
    o.el.style.opacity = o.vis * a * (1 - g);
    o.el.style.transform = `translate3d(${lerp(o.x, 0, g) - o.w / 2}px, ${lerp(o.y, -50, g) - o.h / 2}px, ${lerp(o.z, Z_SCREEN, g)}px) scale(${lerp(1, 4, g)})`;
    if (o.vis * a * (1 - g) > 0.01) setImg(o.img, frame(i, t - T.track));
  });
  wave.el.style.opacity = wave.vis * mv(t, T.track + 0.7, 0.5) * (1 - mv(t, T.film, 0.6));
  $("#wph").setAttribute("x", (ph * 1872).toFixed(1));
  waveRects.forEach((r, k) => r.setAttribute("fill", k / NW <= ph ? "#f2b35b" : "#2c2e33"));
  // 4. the film on the big screen, cut on the music
  screen.el.style.opacity = screen.vis * mv(t, T.film + 0.6, 0.9);
  if (t >= T.film) { const [s0, k] = filmShot(t); setImg(screen.img, frame(k, t - s0)); }
  ktAnim($("#H1"), t, T.send + 0.9, T.track - 0.5, { stagger: 0.05, dur: 0.7, blur: 0 });
  ktAnim($("#H2"), t, T.track + 1.2, T.film - 0.4, { stagger: 0.05, dur: 0.7, blur: 0 });
  ktAnim($("#H3"), t, T.storm + 0.4, 19.3, { stagger: 0.05, dur: 0.7, blur: 0 });
  // 5. halfway: the second prompt, sent on the phrase
  const p2 = mv(t, 19.75, 0.6, EMPH) * (1 - mv(t, T.make3d + 0.35, 0.45, ACC));
  $("#p2").style.opacity = p2; $("#p2").style.transform = `translateY(${((1 - mv(t, 19.75, 0.6, EMPH)) * 30).toFixed(1)}px)`;
  const n2 = Math.floor(P(t, 20.15, 20.95) * sentence2.length);
  $("#p2text").innerHTML = sentence2.slice(0, n2) + `<span class="caret" style="opacity:${t < T.make3d && (n2 < sentence2.length || Math.floor(t * 2.4) % 2 === 0) ? 1 : 0}"></span>`;
  $("#p2 .send").style.transform = `scale(${1 - 0.12 * hit(t, T.make3d, 10)})`;
});

/* the flat shot opens up into the 3D scene: first inside the screen's frame, then the frame grows to the full picture */
scene("L-3d", T.make3d, T.mark + 0.4, (t) => {
  const sc = 1400 / (1400 + 250), sx = 960 - 800 * sc, sy = 540 + (-50 - 450) * sc, sw = 1600 * sc, sh = 900 * sc;
  const open = mv(t, T.make3d + 0.9, 1.4, E.expoInOut);
  const L = lerp(sx, 0, open), Tp = lerp(sy, 0, open), R = lerp(1920 - sx - sw, 0, open), B = lerp(1080 - sy - sh, 0, open);
  const cv = $("#gl");
  cv.style.clipPath = `inset(${Tp.toFixed(1)}px ${R.toFixed(1)}px ${B.toFixed(1)}px ${L.toFixed(1)}px round ${lerp(12, 0, open).toFixed(1)}px)`;
  cv.style.opacity = mv(t, T.make3d + 0.1, 0.8) * (1 - mv(t, T.quiet + 1.2, 3.2));
  draw3d(t);
  ktAnim($("#H5"), t, T.make3d + 2.2, T.quiet - 0.4, { stagger: 0.05, dur: 0.7, blur: 0 });
  ktAnim($("#H4"), t, T.quiet + 0.6, T.mark - 0.6, { stagger: 0.07, dur: 0.9, blur: 0 });
});

/* ---------- the logo on the biggest hit ---------- */
kt($("#ktEnd"), "Watch it *move.*");
const cmd = "skills add brentishere41848/motion-video";
scene("L-end", T.mark, END + 1, (t) => {
  const f = mv(t, T.mark, 0.6, EMPH);
  $("#markFrame").style.clipPath = `inset(${((1 - f) * 50).toFixed(2)}% ${((1 - f) * 50).toFixed(2)}%)`;
  $("#markBar").style.transform = `scaleX(${mv(t, T.mark + 0.15, 0.6, EMPH)})`; $("#markBar").style.transformOrigin = "0 50%";
  const w = mv(t, T.word, 0.8, EMPH);
  $("#wordmark").style.clipPath = `inset(-10% ${((1 - w) * 50).toFixed(2)}% -10% ${((1 - w) * 50).toFixed(2)}%)`;
  $("#wordmark").style.transform = `translateY(${((1 - w) * 18).toFixed(1)}px)`;
  ktAnim($("#ktEnd"), t, T.word + 0.9, null, { stagger: 0.06, dur: 0.6, blur: 0 });
  const p = mv(t, T.pill, 0.6, EMPH);
  $("#pill").style.opacity = p; $("#pill").style.transform = `translateY(${((1 - p) * 12).toFixed(1)}px)`;
  const n = Math.floor(P(t, T.pill + 0.3, T.pill + 1.5) * cmd.length);
  $("#cmd").innerHTML = cmd.slice(0, n) + `<span class="caret" style="width:11px;opacity:${t > T.pill + 0.1 && (n < cmd.length || Math.floor(t * 2.4) % 2 === 0) ? 1 : 0}"></span>`;
});

/* the frames come from image files: wait until every visible frame is decoded before the screenshot */
const baseRender = window.render;
window.render = (t) => {
  baseRender(t);
  return Promise.all(imgs.filter((i) => i.getAttribute("src")).map((i) => (i.complete && i.naturalWidth ? null : i.decode().catch(() => {}))));
};

ready();
