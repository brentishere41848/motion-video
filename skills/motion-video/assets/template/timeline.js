/* timeline.js: CINEMATIC-style EXAMPLE (fictional app "Lumen"). Replace everything per project.
   For product and tool videos use the modern style instead: see examples/plugin-trailer/ in the plugin root
   (locked camera, one element that morphs with path()/setR(), live panels, no idle motion).
   Shows the patterns: a motif opening, UI entering in perspective with a real
   camera, typed text, a real 3D layer, a logo that assembles, an end card.
   Everything depends on t. Times live in T and land on the music (Grid). */
import * as THREE from "three";

Grid.bpm = 120; Grid.offset = 0.5;
const T = {
  open: 0, drop: Grid.bar(1), // 2.5 s
  app: Grid.bar(1), push: Grid.bar(2), three: Grid.bar(4), // 8.5 s
  logo: Grid.bar(5) + 1, end: 16,
};
setDuration(T.end);
// No flashes, no glow, no bokeh: a flat background with one soft linear falloff from the top.
setMood((t) => {
  Mood.light = 0.6 * E.cubicInOut(P(t, 0.3, 1.5));
  Mood.vignette = 0.2;
});

/* ---- 1. cold open: one motif (a blinking cursor), then one sentence ---- */
kt($("#ktOpen"), "Every idea starts\nwith a *blank page.*");
scene("L-open", 0, T.drop + 0.2, (t) => {
  const blink = Math.floor(t * 2) % 2 === 0 ? 1 : 0.15;
  const z = E.expoIn(P(t, T.drop - 0.5, T.drop + 0.1));
  $("#cursor").style.opacity = blink * (1 - z);
  $("#cursor").style.transform = `scaleY(${1 + z * 20})`;
  ktAnim($("#ktOpen"), t, 0.7, T.drop - 0.45, { stagger: 0.08, dur: 0.9 });
});

/* ---- 2. the UI enters in perspective, the camera pushes towards the text ---- */
kt($("#kt2"), "Write it *down.*");
const typedText = "Arrive Friday evening. Dinner at the little place near the tram stop Ana keeps talking about, then a walk up to the miradouro.";
const cam2 = [
  { t0: T.app, t1: T.push, a: { s: 0.82, fx: 960, fy: 540, ry: -18, rx: 6, oy: 40 }, b: { s: 0.95, fx: 960, fy: 520, ry: -9, rx: 3 }, ease: E.expoInOut },
  { t0: T.push, t1: T.three, a: { s: 0.95, fx: 960, fy: 520, ry: -9, rx: 3 }, b: { s: 1.35, fx: 1010, fy: 470, ry: -4, rx: 1 }, ease: E.expoInOut },
];
scene("L-app", T.app, T.three, (t) => {
  applyCam($("#appCam"), cam2, t);
  const n = Math.floor(P(t, T.app + 1, T.app + 4.6) * typedText.length);
  $("#typed").innerHTML = typedText.slice(0, n) + `<span class="caret" style="opacity:${Math.floor(t * 2.5) % 2 || n < typedText.length ? 1 : 0}"></span>`;
  $("#kick2").style.opacity = E.cubicOut(P(t, T.app + 0.4, T.app + 1));
  ktAnim($("#kt2"), t, T.app + 0.5, T.three - 0.5);
});

/* ---- 3. real 3D: a still wall of pages the camera passes once (nothing floats or spins) ---- */
const renderer = new THREE.WebGLRenderer({ canvas: $("#gl"), antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(1920, 1080, false);
const scene3 = new THREE.Scene();
scene3.fog = new THREE.Fog(0x0b0c0e, 14, 40);
const camera = new THREE.PerspectiveCamera(38, 1920 / 1080, 0.1, 100);
scene3.add(new THREE.AmbientLight(0xffffff, 0.5));
const key = new THREE.DirectionalLight(0xbfd0ff, 2.2); key.position.set(3, 5, 6); scene3.add(key);
const r3 = rng(21);
const pages = [];
const pageGeo = new THREE.BoxGeometry(1.4, 1.9, 0.015);
for (let i = 0; i < 140; i++) {
  const m = new THREE.Mesh(pageGeo, new THREE.MeshStandardMaterial({ color: 0x9aa1ae, roughness: 0.6, metalness: 0 }));
  const col = i % 14, row = Math.floor(i / 14) % 5, layer = Math.floor(i / 70);
  m.position.set((col - 6.5) * 1.9, (row - 2) * 2.5, -22 - layer * 10 - r3() * 0.4); // behind where the camera stops
  m.rotation.set(0, (r3() - 0.5) * 0.06, 0); // a hair of fixed variation: real paper is never perfectly aligned
  scene3.add(m); pages.push(m);
}
kt($("#kt3"), "Keep *everything.*");
scene("L-3d", T.three, T.logo, (t, local) => {
  // one purposeful move that eases in and out and lands on the logo bar; no wobble
  camera.position.set(0, 0.2, 6 - E.expoInOut(P(local, 0, T.logo - T.three)) * 20);
  camera.lookAt(0, 0, camera.position.z - 10);
  renderer.render(scene3, camera);
  ktAnim($("#kt3"), t, T.three + 1.2, T.logo - 0.4, { stagger: 0.09 });
});

/* ---- 4. the logo assembles (the path draws itself), then name and date ---- */
kt($("#ktName"), "Lumen");
kt($("#ktDate"), "March 3, 2027");
scene("L-end", T.logo, T.end + 1, (t) => {
  const d = E.expoOut(P(t, T.logo + 0.1, T.logo + 1.3));
  $("#logo .lp").style.strokeDasharray = `${d} 1`;
  $("#logo .lp").style.transform = `rotate(${(1 - d) * -120}deg)`;
  $("#logo .lp").style.transformOrigin = "100px 100px";
  const c = E.expoOut(P(t, T.logo + 0.9, T.logo + 1.5)); // precise, no bounce
  $("#logo .lp2").style.transform = `scale(${c})`;
  $("#logo .lp2").style.transformOrigin = "100px 100px";
  $("#logo").style.transform = `translateY(${-E.expoInOut(P(t, T.logo + 1.6, T.logo + 2.4)) * 40}px)`;
  ktAnim($("#ktName"), t, T.logo + 1.7, null, { stagger: 0.1, dur: 0.9 });
  ktAnim($("#ktDate"), t, T.logo + 2.6, null, { blur: 0 });
});

ready();
