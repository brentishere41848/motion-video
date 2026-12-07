---
name: humancut-video
description: 'Creates a polished, fully animated video (2D, 3D or a mix) as an MP4 at 60 fps in 1080p (4K on request), with real brand assets, a faithfully rebuilt live product UI, purposeful motion and an edit cut to real music. Everything is made in code (HTML/CSS/SVG/three.js, rendered frame by frame on the GPU): never screenshots, never stock or AI imagery, and it must not look "AI-made". Use this skill whenever someone wants a video, promo, explainer, product or app demo, social clip (Reels, TikTok, Shorts), launch video, logo animation or motion graphics, even if they only say "make a video about X", "make a 3D video", "animate this" or "maak een filmpje". For trailers and teasers use the humancut-trailer skill, which builds on this engine and workflow; for editing the user''s own footage use the humancut-edit skill.'
---

# Make a video: modern, real, never "AI"

The bar is a video that looks like a top motion designer made it. These rules come from real feedback on many iterations. Each one fixed something a user called bad.

1. **Real assets.** The real logo, the real font and the exact colours from the repo or website. Do not recreate what already exists.
2. **Real, live content.** Rebuild the product UI from its source code, with sample data that sounds like real people. Every screen is **live HTML driven by `t`**: messages arrive, text types, charts grow. Never paste static thumbnails or canvas images onto planes ("pictures in pictures").
3. **Motion must mean something.** Lock the camera. Move an element only when it changes state, then let it hold still. No idle drift, no orbiting, no floating particles, no constant zoom.
4. **No cuts that jump.** Do not swap what a screen shows from one frame to the next. Prefer **shared-element morphs**: one element changes shape and role (input → frame → storyboard → timeline → app → progress bar → logo).
5. **The video fits the music, measurably.** One continuous excerpt (never splice), chosen with `analyze.mjs --fit`; every moment is a `cue()` on `M.bar(n)` or a hit; `node render.mjs sync` must pass. Claude cannot hear: never guess timing, measure it, and give the user a preview with music.
6. **A story in plain words.** One motif, sentences people would say, one accent word. No hype, no emoji, no exclamation marks.

Read `references/anti-ai.md` before designing anything, and `examples/plugin-trailer/` (in the plugin root) for a complete approved example of the modern style.

## Two styles: pick one
| | **Modern (default)** for product, tool and SaaS videos | **Cinematic** for consumer brands, games, emotional launches |
|---|---|---|
| Camera | locked | slow, purposeful moves between places in a 3D space |
| Transitions | shared-element morphs on the bar | camera moves that land on the bar, or morphs |
| Look | flat near-black (or light), a static dot grid, big tight type, one accent | one light source, depth of field, subtle grain |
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
render.mjs     sheet | stills | strip | sync | preview | play | video (1080p60; --scale=2 for 4K only on request); --hud;
               video --alpha = transparent overlay.mov for titles over real footage (used by the humancut-edit skill)
audio/         analyze.mjs (beats, bars, phrases, hits, --fit), sfx.mjs (sound design on cues), mix.mjs (two-pass -14 LUFS)
```
The API is in `references/engine.md`.

## Workflow

### 1. Intake: ask, do not guess
Taste cannot be measured, so ask. In real sessions most rejected versions came from a guess that one question would have prevented. Ask in **one message**, with numbered questions, and use the multiple-choice question tool if there is one, with the recommended option first. Skip anything the request already answers.

1. **Goal and audience.** What should a viewer feel or do afterwards? Where will it run (YouTube, TikTok, a website, an ad, private)?
2. **Reference.** "Do you have a video that looks the way you want? Paste a link." This is the most useful question. If the user gives one, download it (ask first), measure it with contact sheets and scene cuts, and follow its language.
3. **Style.** Modern (locked camera, morphs) or cinematic (camera through a 3D space)? 2D, 3D or a mix?
4. **Content.** Which 3–5 moments or features must be in it? Which must not? Is there a story, a joke or a twist?
5. **Text.** On-screen headlines or none? Which language? A voice-over (a real recording, or text-to-speech only if the user wants it)?
6. **Music.** A specific track, or "you choose"? If you choose: what mood, what tempo, with or without vocals?
7. **Format.** Length (30–60 s), 16:9 or 9:16, 1080p (4K only on request).
8. **Launch details.** A date, CTA or URL?

Write on-screen text in the language of the product's public channels, and talk to the user in their own language.

**Ask again at these points:**
- after the storyboard (show it and ask: "Is this the story?");
- after the first preview with sound;
- whenever a part is rejected. Ask what is wrong, with concrete options. If a part is rejected **twice**, ask for a reference before building it again.

Never interpret "new" as "reuse what exists".

### 2. Research: real assets and real UI (never skip)
See `references/brand-and-ui.md`: the logo SVG, the fonts, the colours, the real components and copy, the claims you may make, the product's own sounds, and the release status.

### 3. Music
See `references/sound.md`. Use a licensed, public-domain or CC BY recording (for example Scott Buckley, CC BY 4.0). A synthesised score is the last resort. Ask before any download. Then let the tools choose the excerpt; do not guess:
```bash
node audio/analyze.mjs full-track.mp3 --fit=43      # ranked excerpts: start on a phrase, biggest hit at 70-90 %, ends in silence
ffmpeg -ss <start> -t <length + tail> -i full-track.mp3 -af afade=t=in:d=0.8 audio/music.wav
node audio/analyze.mjs audio/music.wav              # the grid for THIS excerpt: beats, bars, phrases, hits, musicEnd
```

### 4. Storyboard
Write `STORYBOARD.md` (bar | time | the element is… | what happens | words) and show it. See `references/story.md`. Plan in bars, not seconds: every state change on a bar, the logo on `M.hit(0)` (the biggest hit), the end card after `musicEnd`.

### 5. Build
```bash
node "<skill-folder>/scripts/new-project.mjs" "<target-folder>"
```
Put it outside any git repository. Replace the example completely. For the modern style, start from the structure of `examples/plugin-trailer/` (one element morphing with `path()`/`setR()`, live panels, headlines with `ktAnim(..., { blur: 0 })`).
Timing comes from the music, never typed by hand:
```js
const M = await loadMusic();                                   // audio/analysis.json
const T = cues({ frame: M.bar(1), board: M.bar(2), app: M.bar(5), logo: M.hit(0), END: M.musicEnd + 6 });
```
Hard technical rules: everything follows from `t`. No `Math.random` (use `rng`), no CSS transitions or animations, no `requestAnimationFrame`, no `Date.now()`.

### 6. Review (several rounds)
```bash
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
