---
name: motion-video
description: 'Creates a polished, fully animated video (2D, 3D or a mix) as an MP4 at 60 fps in 1080p (4K on request), with real brand assets, a faithfully rebuilt live product UI, purposeful motion and an edit cut to real music. Everything is made in code (HTML/CSS/SVG/three.js, rendered frame by frame on the GPU): never screenshots, never stock or AI imagery, and it must not look "AI-made". Use this skill whenever someone wants a video, promo, explainer, product or app demo, social clip (Reels, TikTok, Shorts), launch video, logo animation or motion graphics, even if they only say "make a video about X", "make a 3D video", "animate this" or "maak een filmpje". For trailers and teasers use the motion-trailer skill, which builds on this engine and workflow; for editing the user''s own footage use the motion-edit skill.'
---

# Make a video: modern, real, never "AI"

The bar is a video that looks like a top motion designer made it. These rules come from real feedback on many iterations. Each one fixed something a user called bad.

1. **Real assets.** The real logo, the real font and the exact colours from the repo or website. Do not recreate what already exists.
2. **Real, live content.** Rebuild the product UI from its source code, with sample data that sounds like real people. Every screen is **live HTML driven by `t`**: messages arrive, text types, charts grow. Never paste static thumbnails or canvas images onto planes ("pictures in pictures").
3. **Motion must mean something.** Lock the camera. Move an element only when it changes state, then let it hold still. No idle drift, no orbiting, no floating particles, no constant zoom.
4. **No glow, ever.** No glowing circles or orbs behind the content, no radial "spotlight", no bokeh, no aurora gradients, no neon or coloured shadows, no frosted glass, no gradient text, no oval vignette. Users name these first when a video "looks AI". The background is flat (the brand's dark or light colour), or real: the product UI full-bleed, real footage, a real 3D object. Depth comes from scale, layering and focus, not from light blobs. `node render.mjs lint` finds all of these.
5. **No cuts that jump.** Do not swap what a screen shows from one frame to the next. Prefer **shared-element morphs**: one element changes shape and role (input → frame → storyboard → timeline → app → progress bar → logo).
6. **The video fits the music, measurably.** One continuous excerpt (never splice), chosen with `analyze.mjs --fit`; every moment is a `cue()` on `M.bar(n)` or a hit; `node render.mjs sync` must pass. Claude cannot hear: never guess timing, measure it, and give the user a preview with music.
7. **A story in plain words.** One motif, sentences people would say, one accent word. No hype, no emoji, no exclamation marks.

Read `references/anti-ai.md` before designing anything, and `examples/plugin-trailer/` (in the plugin root) for a complete approved example of the modern style.

## Two styles: pick one
| | **Modern (default)** for product, tool and SaaS videos | **Cinematic** for consumer brands, games, emotional launches |
|---|---|---|
| Camera | locked | slow, purposeful moves between places in a 3D space |
| Transitions | shared-element morphs on the bar | camera moves that land on the bar, or morphs |
| Look | flat dark or light background (optionally a static dot grid), big tight type, one accent | real footage or a real 3D object lit by one key light, depth of field, grain, at most a straight-edge vignette (0.3) |
| Never | glow, orbs, bokeh, gradients behind content | glow, orbs, floating particles, lens flares |
| Easing | `STD`/`EMPH`/`ACC` (cubic-bezier), then stillness | `E.expoInOut` for moves, then stillness |
| Flashes | none | at most 0.15, only on the biggest hit |

## The engine
`assets/template/` is a project in which **every frame is a pure function of time `t`**. `window.render(t)` draws the picture; `render.mjs` captures every frame with Playwright **in parallel on the GPU** and encodes it with ffmpeg.

```
index.html     layers (one <section class="layer"> per scene), CSS with brand fonts and colours
engine.js      P(), E.*, bezier() with STD/EMPH/ACC presets, mv(), R()/path()/setR() shared-element morphs,
               spring(), rng(), Grid (BPM), kt()/ktAnim() kinetic type, camAt()/applyCam() camera,
               Mood, scene(), flashAt(), setDuration(), setMood(), ready()
timeline.js    the project (the shipped one is an EXAMPLE to replace)
render.mjs     lint | sheet | stills | strip | sync | preview | play | video (1080p60; --scale=2 for 4K only on request); --hud;
               video --alpha = transparent overlay.mov for titles over real footage (used by the motion-edit skill)
audio/         analyze.mjs (beats, bars, phrases, hits, --fit), audition.mjs (3 excerpts to choose by ear),
               sfx.mjs (sound design on cues), mix.mjs (two-pass -14 LUFS)
```
The API is in `references/engine.md`.

## Workflow

### 1. Intake: two short rounds of questions
Taste cannot be measured, so ask. Most rejected versions came from a guess that one question would have prevented. Use the multiple-choice question tool if there is one: every question gets 2–4 **concrete** options (recommended first), so the user can answer with clicks. Skip anything the request already answers. Never ask more than 6 questions at once.

**Round 1, before anything is built:**
1. **Where will it run, and what should the viewer do afterwards?** (options: a launch post on X or LinkedIn, a website hero, a TikTok/Reels/Shorts clip, an App Store preview, a YouTube ad). This sets the format, the length and the first 2 seconds.
2. **A reference.** "Paste a video that feels the way you want, even from another brand." The most useful question. If there is none, offer 3 described looks instead (for example *dark and quiet: big type and the product UI*; *light and spacious: white space and one object*; *editorial: real footage, film grain and a voice*).
3. **What must it NOT look like?** (options: "AI-generated, glowing", "a corporate slideshow", "a busy TikTok", "a feature list"). What people reject tells you more than what they like.
4. **The one moment.** Which 1–3 moments or features must be in it, and which is the climax? Is there a story, a joke or a twist?
5. **Background and look.** (options: flat dark, flat light, the product UI full-bleed, real footage). Never offer glow or gradient backgrounds.
6. **Music direction.** (options: "choose 3 and I pick by ear", "my own track", "no music, only sound design"). If you choose: which energy (calm and confident, building, driving), with or without vocals?

Defaults when nothing else is asked: 16:9, 1080p60, 30–45 s, on-screen text in the language of the product's public channels. Talk to the user in their own language.

**Round 2, after research and before animating:** show 3 **style frames** (step 4) and the **music audition** (step 3), and let the user pick one of each. These two choices decide most of the result, and they cost minutes instead of a rebuild.

**Ask again at these points:**
- after the storyboard ("Is this the story?");
- after the blocking preview, and after the first full preview with sound;
- whenever a part is rejected. Ask what is wrong, with 3–4 concrete options (too busy, too slow, wrong mood, does not fit the music, looks AI). If a part is rejected **twice**, ask for a reference before building it again.

Never interpret "new" as "reuse what exists".

### 2. Research: real assets and real UI (never skip)
See `references/brand-and-ui.md`: the logo SVG, the fonts, the colours, the real components and copy, the claims you may make, the product's own sounds, and the release status. If the user gave a reference video, download it (ask first) and measure it: shot lengths (ffmpeg scene cuts), the background, the type size and weight, the number of colours, how the camera moves, and the tempo of the music. Write those numbers down and follow them.

### 3. Music: an audition, the user chooses by ear
Claude cannot hear. So do not pick one track and hope. Find **3 candidates** with a clean licence (`references/sound.md` lists sources and which genre fits which style), ask before downloading them, and let the user choose:
```bash
node audio/audition.mjs a.mp3 b.mp3 c.mp3 --fit=40   # the best-fitting 40 s of each -> out/audition/1-a.mp3 ...
node audio/audition.mjs one.mp3 --fit=40 --top=3     # or the 3 best excerpts of one track
```
Send the MP3s (they play inline) with the list it prints (start, where the biggest hit lands, the energy per 2 s) and ask "1, 2 or 3?". Then cut the chosen excerpt and analyse it:
```bash
ffmpeg -ss <start> -t <length + tail> -i chosen.mp3 -af afade=t=in:d=0.8 audio/music.wav
node audio/analyze.mjs audio/music.wav              # the grid for THIS excerpt: beats, bars, phrases, hits, musicEnd
```
Pick by **shape**, not by name: a calm start for the setup, a rise into the climax, the biggest hit on the payoff (the logo or the key feature), and room at the end for the end card.

### 4. Storyboard and style frames
Write `STORYBOARD.md` (bar | time | the element is… | what happens | words) and show it. See `references/story.md`. Plan in bars, not seconds: every state change on a bar, the payoff on `M.hit(0)` (the biggest hit), the end card after `musicEnd`.

Then make **3 style frames**: still frames of the key moments (the opening, the climax, the end card) with the real brand, the real UI and the chosen background. Build them as static scenes and render them with `node render.mjs stills 0.5,20,40`. If the user is unsure about the look, make the same frame in 2–3 looks side by side. Ask "Is this the look?" before animating anything: changing a still costs a minute, changing an animated video costs an hour.

### 5. Build in passes
```bash
node "<skill-folder>/scripts/new-project.mjs" "<target-folder>"
```
Put it outside any git repository. Replace the example completely. For the modern style, start from the structure of `examples/plugin-trailer/` (one element morphing with `path()`/`setR()`, live panels, headlines with `ktAnim(..., { blur: 0 })`).
Timing comes from the music, never typed by hand:
```js
const M = await loadMusic();                                   // audio/analysis.json
const T = cues({ frame: M.bar(1), board: M.bar(2), app: M.bar(5), logo: M.hit(0), END: M.musicEnd + 6 });
```
Build it the way motion designers do, in three passes, and look at the result after each one:
1. **Blocking.** Every element in its place at each cue, with simple moves and no polish. Render `node render.mjs preview` and check only the story and the timing against the music. Show it to the user if the story is not settled yet.
2. **Motion.** Easing (`STD`/`EMPH`/`ACC`, `expoInOut` for camera moves), shared-element morphs, moves that land on the bar, and stillness after every move.
3. **Detail.** Type (tracking, line breaks, one accent word), live UI details (typing, arriving messages, counters), sound design on the cues, and the end card.

Hard technical rules: everything follows from `t`. No `Math.random` (use `rng`), no CSS transitions or animations, no `requestAnimationFrame`, no `Date.now()`. `node render.mjs lint` must be clean: it finds glow, radial gradients, bokeh, coloured shadows, frosted glass, gradient text, emoji, idle wobble and CSS animation. The final render stops when lint finds an error.

### 6. Review (several rounds)
```bash
node render.mjs lint                       # the "AI look": glow, orbs, bokeh, neon shadows, emoji, idle wobble: must be clean
node render.mjs sync                       # every cue against the beats, bars and hits: must say "All cues sit on the beat"
node render.mjs sheet 16 --hud             # contact sheet; --hud prints time, bar.beat, cue and waveform on every still
node render.mjs strip 3.02,6.02,9.02 --hud # filmstrip of 12 frames around EVERY transition
node render.mjs preview                    # out/preview.mp4: 540p30 WITH the music and the HUD, in about 10 s
node render.mjs play                       # live player with music for the user: http://127.0.0.1:4173/index.html?play
```
Claude cannot hear the music, so: fix everything `sync` reports, use `--hud` stills to see where each frame sits in the music, and let the user watch and listen before the final render. Go through the checklist in `references/anti-ai.md`.

**Show the preview to the user (do this, do not just mention it):**
1. Render `node render.mjs preview` and send `out/preview.mp4` to the user with the file-sending tool if there is one (it plays inline with sound).
2. Start the live player in the background: `node render.mjs play` (run it as a background command; it prints `Live player with music: http://127.0.0.1:<port>/index.html?play` and picks the next free port if 4173 is taken).
3. If a built-in browser / preview pane is available (for example the Claude desktop app's Browser pane: `preview_start` with that `url`), open the player URL there yourself. Otherwise give the user the link to open in their own browser.
4. After a restart of Claude or the computer the player server is gone: start step 2 again before pointing the user to the link.
5. Ask the user to watch and listen, and wait for their verdict before the final render.


### 7. Sound, render, deliver
```bash
node audio/sfx.mjs && node audio/mix.mjs   # subtle cues; two-pass normalisation to -14 LUFS
node render.mjs video                      # 1080p60, parallel on the GPU (about 30 s for a 43 s video)
```
Render 4K (`--scale=2`) only when asked. Without a GPU, set `RENDER_GPU=0` (much slower) and run it in the background. Deliver the MP4, a cover still, `CREDITS.txt` with the music attribution, and the project path. Never publish anything without an explicit instruction.
