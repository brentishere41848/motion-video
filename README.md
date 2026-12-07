# motion-video

A Claude Code plugin with three commands for videos that do not look AI-made:

| Command | What it makes | Made from |
|---|---|---|
| `/trailer` | Trailers and teasers: a story built on one motif, cut to the music, a logo reveal, and an end card with a date and a CTA | code (HTML, CSS, SVG, three.js), fully animated |
| `/video` | Every other animated video: promos, product and app demos, explainers, social clips, logo animations | code, fully animated |
| `/edit` | An edit of footage: your own clips, or (privately) film trailers and scenes. Fan edits, voice/story edits with word-by-word subtitles, beat and velocity edits, montages, cut on the music | your clips, cut with ffmpeg; real voices split with Demucs; titles animated in code |

`/trailer` and `/video` use no screenshots, no stock footage and no AI imagery. Every frame is drawn in code and rendered to MP4 at 60 fps, in 1080p or 4K. `/edit` never generates footage either: it uses your clips and never changes the originals.

Two styles: **modern** (default for products and tools: a locked camera, one element that morphs from state to state, big crisp type) and **cinematic** (camera moves through a 3D space, for consumer brands and games). 

## Examples

| Example | Command | What it shows |
|---|---|---|
| [`examples/plugin-trailer/`](examples/plugin-trailer/) | `/trailer` | A 43 s launch trailer in the modern style: one element morphs on every bar into the logo |
| [`examples/the-keeper-video/`](examples/the-keeper-video/) | `/video` | A 44 s cinematic 3D video: a real short film about a lighthouse keeper made from real clips, and halfway "Make it 3D." turns it into a three.js scene. With the render |
| [`examples/tears-of-steel-edit/`](examples/tears-of-steel-edit/) | `/edit` | A 51 s story edit of the open film "Tears of Steel", built on the shape of the music, with its real voices and word-by-word subtitles. With the render |

## Install

With the [skills](https://skills.sh) CLI (Claude Code and other agents):

```
npx skills add brentishere41848/motion-video
```

Or as a Claude Code plugin:

```
/plugin marketplace add brentishere41848/motion-video
/plugin install motion-video@motion-video
```

To update to the latest version:

```
/plugin marketplace update motion-video
```

## Use

Just ask, and Claude picks the skill:

> Make a 45-second cinematic trailer for our product. Repo: … Release March 1, 2027.

> Make a 30-second 3D promo for the new feature X, vertical for TikTok.

Or type the command and what you want:

> /trailer for our app, release March 1, 2027, repo: …

> /video a 20-second logo animation in 3D

> /edit the clips in D:\Footage\Lisbon, 30 seconds, vertical, upbeat

The full names `/motion-video:trailer`, `/motion-video:video` and `/motion-video:edit` always work. The short form works as long as no other plugin has a command with the same name.

For `/trailer` and `/video`, Claude then works through these steps:
1. Collects the real brand assets and UI (logo, fonts, colours, screens, copy).
2. Chooses music with a clean licence, and asks permission before any download.
3. Shows a storyboard.
4. Builds the video, reviews contact sheets and iterates.
5. Checks every transition frame by frame (filmstrips), renders in parallel on the GPU (about 30 s for a 43 s video at 1080p60; 4K on request), and delivers the MP4, a cover image and a YouTube description with music credits.

For `/edit`, Claude:
1. Scans the clips (duration, resolution, sound, scene changes) and looks at a contact sheet of each one.
2. Chooses or measures the music.
3. Writes a cut list where every cut lands on a measured beat, bar or hit.
4. Shows you a preview with music in seconds, and the final render once you approve.

Every command starts by asking what it needs (above all: a reference video), shows the plan before building, and asks again after each preview. With every command you get a preview with music, both as an MP4 and in a live player, before the final render. Nothing is published without your explicit instruction.

## Requirements

- Node.js 20+ and npm
- ffmpeg on the PATH
- About 200 MB for Playwright Chromium (installed automatically with the first project)

## How it works

`skills/video/assets/template/` is the engine. Every frame is a pure function of time (`window.render(t)`). Playwright captures every frame in parallel on the GPU and ffmpeg turns them into video. `node render.mjs strip <times>` makes filmstrips of transitions. The music drives the timing: `audio/analyze.mjs --fit` picks the excerpt, `loadMusic()`/`cues()` put every moment on a bar or hit, `node render.mjs sync` checks it, and `node render.mjs preview` / `play` let you watch it with the music before the final render. The `audio/` folder holds the music analysis (BPM and hits), sound design synthesised in code, and the final mix (two-pass, -14 LUFS). `skills/edit/assets/template/edit.mjs` is the edit engine: one `edit.json` cut list, timed on the same music analysis, rendered by ffmpeg (with an optional transparent title overlay from `render.mjs video --alpha`). See `skills/video/references/` for the engine API, the anti-AI checklist, the brand and UI guidelines, music, 3D and story structure.
