# Engine API (engine.js)

Everything is available globally in `timeline.js` (an ES module, so `import * as THREE from "three"` works).

## Time and easing
- `P(t, a, b)` is the progress 0→1 of t between a and b (clamped).
- `lerp(a, b, x)` and `clamp(x, a, b)`.
- `E.expoOut`, `E.expoIn`, `E.expoInOut`, `E.cubicOut`, `E.cubicInOut`, `E.sine`, `E.lin`, `E.backOut`.
- `bezier(x1, y1, x2, y2)` is a CSS-style cubic-bezier. Presets: `STD` = (0.2, 0, 0, 1) for most moves, `EMPH` = (0.05, 0.7, 0.1, 1) for things arriving, `ACC` = (0.3, 0, 0.8, 0.15) for things leaving.
- `mv(t, start, duration = 0.7, ease = STD)` is the eased progress of one move. Typical use: `el.style.opacity = mv(t, T.app + 0.4, 0.5)`.
- `spring(s, freq=2.2, damp=0.42)`: a spring 0→1, where s = seconds since the start. Use it only for small things (a dot, a badge).
- `rng(seed)` returns a deterministic random function. **Never** use `Math.random`.
- `hit(t, h, speed)`: an exponentially decaying pulse after moment h (for light or scale pulses on a beat).

## Music (the grid every cue sits on)
```js
const M = await loadMusic();          // reads audio/analysis.json; also sets Grid.bpm and Grid.offset
M.bar(4)        // time of bar 4 (0-based; fractions allowed: M.bar(4.5) is halfway through bar 4)
M.beat(16)      // time of beat 16
M.hit(0)        // the biggest hit (M.hit(1) the second biggest ...)
M.snap(t)       // nearest beat to t
M.pos(t)        // { bar, beat } for display
M.musicEnd      // where the music stops (put the end card after it)
const T = cues({ frame: M.bar(1), logo: M.hit(0), END: M.musicEnd + 6 });   // registers every moment for `render.mjs sync`
cue("flash", M.bar(9));                                                      // or one at a time
```
`node render.mjs sync` lists every cue with its offset to the nearest beat, flags anything more than 40 ms off (cues after the music are free), and names big hits that have no cue.

## Preview HUD and live player
- `window.HUD = true` (set automatically by `render.mjs preview`, `play` and `--hud`) draws a bar at the bottom: time, bar.beat, the current and next cue, and the waveform with bar lines, cue markers and the playhead. It is never in the final render.
- `index.html?play` (served by `node render.mjs play`) plays the video live with `audio/mix.wav` (or `music.wav`): space = play/pause, arrows = previous/next beat, comma/period = one frame.

## Old-style grid
```js
Grid.bpm = 103.25; Grid.offset = 0.31;      // from audio/analysis.json
const T = { beatIn: 4.67, drop: 23.26, logo: 48.83, end: 62 };  // named moments on real hits
Grid.beat(8), Grid.bar(4)                    // times on the grid
setDuration(T.end);
```

## Scenes
```js
scene("L-open", 0, T.beatIn, (t, local) => { ... });   // layer #L-open is shown and drawn in [t0, t1)
flashAt(T.drop, 0.12);                                  // cinematic style only, on the biggest hit; never in the modern style
setMood((t) => { Mood.base = "#0b0c0e"; Mood.light = 0.5; Mood.from = "top"; });
ready();                                                // last line of timeline.js (waits for fonts)
```
Layers may overlap in time for crossfades; in that case, control the opacity yourself in the draw functions.

## Kinetic type
```js
kt($("#ktOpen"), "Every plan starts with\nthree *dots.*");   // \n = new line, *x* = accent, _x_ = dimmed
ktAnim($("#ktOpen"), t, tin, tout, { stagger: 0.055, dur: 0.75, blur: 8 });  // tout = null keeps it on screen
```
The element needs `position:absolute`, a `font-size` and a position in the HTML.

## Camera
A path is a list of segments `{ t0, t1, a: {...}, b: {...}, ease }` with these keys:
`s` (scale), `fx, fy` (focus point in layer pixels, placed at the centre of the screen), `ox, oy` (screen offset), `rx, ry, rz` (degrees).
```js
const cam = [
  { t0: T.app, t1: T.app + 2, a: { s: .8, ry: -18, rx: 6 }, b: { s: .95, ry: -9, rx: 3 }, ease: E.expoOut },   // enter
  { t0: T.app + 2, t1: T.call, a: { s: .95, ry: -9, rx: 3 }, b: { s: 1.4, fx: 1100, fy: 420 }, ease: E.sine },  // slow push-in to a detail
];
applyCam($("#appCam"), cam, t);   // the element must sit in a .persp parent (perspective) with transform-style: preserve-3d
```
`applyCam` adds **motion blur** automatically, based on the real screen velocity. `dof(depth, focus)` returns a blur value for depth of field: set `el.style.filter = blur(${dof(z, focus)}px)` on objects at different depths.

## Atmosphere (Mood)
`Mood.base`: the flat background colour (the brand's dark or light background). `light` 0–1 with `from` ("top", "bottom", "left", "right") and `tint` [r,g,b]: one soft **linear** falloff, like light on a wall, never a circle. `grain` 0–0.08 (default 0.04; it also hides banding). `vignette` 0–0.35 (default 0): darkens the edges in straight lines, for the cinematic style only.

Removed in 1.0.5 because they look AI-made: the radial light (`gx`, `gy`, `radius`), `bokeh`, `bokehTint` and `drift`. Setting them prints a warning and draws nothing. `node render.mjs lint` lists them.

## Rendering
- `node render.mjs sheet 16` makes a contact sheet of 16 frames (`stills/sheet.jpg`).
- `node render.mjs stills 1.5,6,12.25` renders individual frames.
- `node render.mjs strip 6.02,18.01` makes a filmstrip per transition.
- `node render.mjs video [--scale=2] [--fps=60] [--from=s --to=s] [--out=out/x.mp4] [--workers=N]` renders in parallel on the GPU and muxes `audio/mix.wav` if it exists. `RENDER_GPU=0` forces software rendering.

Page errors (a JS error, a 404 on a font) are printed in the terminal. If `window.ready` never becomes `true`, the cause is printed above it.

## Shared-element morphs (the modern style)
One element changes shape and role. Describe its rects over time, and the helper interpolates them:
```js
const PILL = R(460, 490, 1000, 100, 50), FRAME = R(560, 190, 800, 450, 20), BAR = R(660, 620, 600, 8, 4);
const r = path(t, [[0, PILL], [T.frame, FRAME, 0.7, EMPH], [T.bar, BAR, 0.75, STD]]);  // [time, rect, duration, ease]
setR($("#F"), r);   // sets left/top/width/height/border-radius
```
`R(x, y, w, h, radius)` makes a rect. Put the content of the element in children that fade out (`1 - mv(t, at, 0.3)`) while the shape changes, and fade the new content in once the shape has landed. A complete approved example is in `examples/plugin-trailer/timeline.js` (plugin root).

## Filmstrip check
`node render.mjs strip 3.02,6.02,9.02 [--frames=12 --step=0.1]` renders one row of frames around every given moment into `stills/strip.jpg`. Use it for every transition: it shows jumps, too-fast content swaps and flashes that a contact sheet misses.

## Fonts in canvas textures
`ready()` loads every `@font-face` explicitly before rendering. If you draw text onto a canvas (three.js textures, thumbnails), draw it after `ready()` (or after `Promise.all([...document.fonts].map((f) => f.load()))`). Otherwise hidden layers have not triggered the font yet, and the canvas silently falls back to a serif font.

## Real footage inside a video
Extract the shots as JPEG frame sequences (`ffmpeg ... -vf fps=30 film/s1/%04d.jpg`) and set an `<img>` source from `t`. Return a promise from `window.render` that waits for `img.decode()`; `render.mjs` awaits it, so every frame is in the screenshot. See `examples/the-keeper-video/`.

## Music checks
- `node audio/analyze.mjs file --bpm=120` gives the analyser a tempo hint when a short excerpt is read at a double or 1.5x tempo.
- `node render.mjs sync` accepts a cue that sits on a measured hit (within 40 ms), even when the beat grid drifts: the hit is what you hear.
- `audio/mix.json` must name the music and have a `duration` as long as the video. `mix.mjs` adds `audio/music.wav` when no music is named, and `render.mjs` warns when the mix is shorter than the video.
