---
name: motion-trailer
description: 'Creates a polished preview trailer or teaser (2D, 3D or a mix) that does not look "AI-made": real brand assets, a live rebuilt product UI, purposeful motion with shared-element morphs instead of jumpy cuts, and an edit on one continuous piece of licence-safe music, at 60 fps in 1080p (4K on request). Everything is animated in code: never screenshots. Use this skill whenever someone asks for a trailer, teaser, launch or release video, announcement, "coming soon", game or app trailer, YouTube trailer, sneak peek or hype video, even if they only say "make a trailer for X", "we launch on <date>, make something great" or "maak een trailer". Requires the motion-video skill from the same plugin (engine, scripts and references). For editing the user''s own footage use the motion-edit skill.'
---

# Preview trailer

A trailer sells **a feeling and a promise**. The standard is what a top motion designer would deliver: calm confidence, the real product, the real brand, every change on the bar. Anything that looks "AI" or jumpy is a bug.

This skill uses the engine and workflow of **video** (`../motion-video/` from this folder). Read these first:
- `../motion-video/SKILL.md`: the seven rules (above all: no glow, no orbs, no bokeh), the two styles, the two rounds of questions, the music audition, style frames and building in passes.
- `../motion-video/references/anti-ai.md`: required; every row is real feedback.
- `../motion-video/references/story.md`: four proven trailers, including the approved modern reference.
- `../../examples/plugin-trailer/` (plugin root): the complete approved modern trailer (index.html, timeline.js, storyboard).
- `brand-and-ui.md`, `engine.md`, `sound.md`, `3d.md` in `../motion-video/references/` as soon as you need them.

## Step 1: Intake: ask, do not guess
Follow the two rounds of the video skill: round 1 before anything is built, round 2 (3 style frames and a music audition) before animating. Use the multiple-choice question tool if there is one, with 2–4 concrete options per question and the recommended option first. A wrong guess costs the user a whole round. Ask again after the storyboard, after the first preview, and whenever a part is rejected (with concrete options; after two rejections, ask for a reference).

| Question | Default |
|---|---|
| **A reference trailer** that has the feeling you want (a link) | none: ask for it. It is the most useful answer you can get |
| **The feeling and the one promise:** what should a viewer feel and remember? | ask |
| **The 3–5 moments** that must be in it, and anything that must not | ask |
| **A story or a twist** (a problem, a joke, a reveal)? | ask |
| **What must it NOT look like?** (AI-generated and glowing, a corporate slideshow, a feature list) | ask |
| **Background** | flat dark, flat light, the product UI full-bleed or real footage; never glow or gradient blobs |
| Product and source (repo, site) | none: needed for real assets and UI |
| Name on screen | the public brand name, not the internal code name |
| Style | **modern** (locked camera, shared-element morphs) for products and tools; cinematic for consumer, games and emotional launches |
| 2D, 3D or a mix | modern 2.5D with live UI; real 3D only when it adds meaning |
| Release, status, CTA | from the website |
| Length and resolution | trailer 40–60 s, teaser 15–35 s; 1080p60, 4K only on request; 9:16 as a separate version |
| Language | the language of the product's public channels (talk to the user in their own language) |
| Music | see step 3 |
| Publishing | never without an explicit instruction |

## Step 2: Research
Follow `brand-and-ui.md` in full: the logo SVG, the fonts, the colours, the 4–6 strongest screens (read the components), the real copy, the claims you may make, the product's sounds, and the release status.

## Step 3: Music
Choose 3 real recordings that fit the style (`sound.md` has sources and a genre table: minimal electronic for products, cinematic only for cinematic launches): licensed by the user, public domain, or CC BY. Ask before any download (file name, source, size). Let the user choose by ear: `node audio/audition.mjs a.mp3 b.mp3 c.mp3 --fit=<length>` cuts the best-fitting excerpt of each; send them and ask "1, 2 or 3?". Then **let the tools fit the chosen track**: `node audio/analyze.mjs track.mp3 --fit=<length>` ranks continuous excerpts (start on a phrase, biggest hit at 70–90 % for the logo, music ending in silence); cut the best one and analyse it again for its grid. Never splice two parts of a track.

## Step 4: Storyboard
Write `STORYBOARD.md` in **bars** (bar | time | element | words) and show it. In the modern style, describe **what the one element becomes** on every bar:
1. A recognisable start: the prompt, the problem or the motif (0–10 %).
2. The promise in one line (10–20 %).
3. 3–5 product moments, each a state of the element (a frame, a storyboard, a timeline, the live app…) with one headline (20–80 %).
4. The element becomes the logo on the biggest hit (80–90 %).
5. The end card in silence: name, date or status, CTA, URL (≥ 3 s).

Then render **3 style frames** (the opening, the climax, the end card) as stills in the real brand and the chosen background, and ask "Is this the look?" before animating.

## Step 5: Build
```bash
node "<plugin-skills-folder>/motion-video/scripts/new-project.mjs" "<target-folder>"
```
Put the target folder outside the git repository. All timing comes from `const M = await loadMusic()` and `const T = cues({ ... M.bar(n) ..., logo: M.hit(0) })`, never typed seconds. For the modern style, copy the structure of `examples/plugin-trailer/` and replace its content: `path()`/`setR()` for the morphing element, live panels drawn from `t`, `ktAnim(..., { blur: 0 })` headlines, `mv()` with `STD`/`EMPH`/`ACC` for every move, and stillness in between.

Techniques that work:
- **Shared-element chain:** input → frame → storyboard → timeline → app → progress bar → logo. Fade the old content out (0.3 s) while the shape changes, then fade the new content in.
- **The playhead:** a timeline with the real waveform; the playhead lights every clip exactly on its beat.
- **Live UI:** messages arrive, a draft is typed and sent, counters count.
- **Facts on the crescendo:** three short facts stamp in on three hits.
- **The logo out of the element:** the last state of the element becomes part of the logo.

Avoid: glowing circles or orbs, radial light, bokeh, neon shadows, camera drift, orbits, floating particles, content swaps inside one screen, flashes, bouncy springs, static thumbnails. Build in passes (blocking, motion, detail) as the video skill describes.

## Step 6: Review
```bash
node render.mjs lint                          # no glow, orbs, bokeh, neon shadows, emoji or idle wobble: must be clean
node render.mjs sync                          # every cue on the beat? big hits used? must pass
node render.mjs sheet 24 --hud                # contact sheet with time, bar.beat and cue on every still
node render.mjs strip <every transition> --hud
node render.mjs preview                       # 540p WITH music + HUD in ~10 s: send it to the user
node render.mjs play                          # or: live player with music at http://127.0.0.1:4173/index.html?play
```
Claude cannot hear the music: rely on `sync` and the HUD, and **let the user watch the preview with sound before the final render.** Iterate until `sync` passes and nothing jumps, flashes or moves without reason.

Showing it: send `out/preview.mp4` as a file, start `node render.mjs play` in the background and open its URL in the built-in Browser pane if there is one (otherwise give the link). After any restart, start the player again first. Full steps: `../motion-video/SKILL.md`, step 6.

## Step 7: Sound, render and delivery
1. `audio/cues.json`: soft whooshes on morphs (gain about 0.15), ticks for typing, pops for messages, a soft impact on the logo. Add the product's real sounds as `extra` in `mix.json`.
2. `node audio/sfx.mjs && node audio/mix.mjs` (two-pass, -14 LUFS).
3. `node render.mjs video` (1080p60, parallel on the GPU, about 30 s for a 43 s trailer).
4. Deliver the 1080p MP4 (4K only if asked), a cover still on the logo moment, `YouTube-description.txt` with the music credits, and the project path.

Do not publish or upload anything without an explicit instruction from the user in the chat.
