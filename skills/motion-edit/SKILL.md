---
name: motion-edit
description: 'Edits footage into a finished edit cut on the beat of real music, as an MP4. The footage can be the user''s own clips, or (for private use) trailers and scenes found online. Every cut lands on a measured beat, bar or hit. It can add real voice lines split from the footage with word-by-word subtitles, slow motion, velocity ramps, flashes, a colour look, a letterbox, transitions between parts, and animated brand parts made with the motion-video skill. Use this skill whenever someone wants an edit rather than an animation: a fan edit, a montage, a highlight reel, a beat or velocity edit, a music-video cut, a recap, a story edit with voices, a TikTok, Reels or Shorts edit, even if they only say "edit these clips", "make an edit of this film", "cut this to the music" or "maak een edit". For videos animated entirely in code use the motion-video skill; for trailers use the motion-trailer skill.'
---

# Edit: real footage, cut on the beat

The engine is ffmpeg, driven by one file: `edit.json`. Timing never comes from typed seconds. It comes from `audio/analysis.json`: bars, beats and hits measured in the actual music. **Claude cannot hear and cannot watch video.** It sees footage only through sheets and stills, and it hears music only through the analysis. So it must **ask** wherever taste decides, **measure** wherever it can, and **show a preview with sound** before the final render.

Read `../motion-video/references/anti-ai.md` first. Its "Edits" section lists every edit mistake that has been made before.

## 1. Ask first, and keep asking

An edit is taste. Guessing costs the user a round. In real sessions, every rebuilt version came from a guess that one question would have prevented. Ask in **one message** with numbered questions. If the tool is available, use the multiple-choice question tool, with a recommended option first. Never ask what the request already says.

**Intake (before anything is downloaded or cut):**
1. **What is it for?** Private (fan edit, just to watch) or public (social, an ad)? A public video needs footage and music the user may use.
2. **What kind of edit?** See the table in step 3: cinematic fan edit, voice/story edit, beat or velocity edit, montage, or a mix with a brand part.
3. **Reference.** "Do you have one or two edits that look the way you want? Paste the links." This is the single most useful question. When the user gives references, download them (ask first), measure them (step 3) and copy their language.
4. **Footage.** Their folder, or should you find it? If you find it, use official trailers and clips first, and list them before downloading.
5. **Story.** What should happen, and when? For example: "someone dies at 15 s", "it ends on the title", "the music cuts out at the death".
6. **Voice and text.** Real lines from the footage? Subtitles, and in which style (big word-by-word, small serif captions, none)? A narrator? If it is a line nobody in the footage says, ask whether a real line with similar meaning plus on-screen text is fine.
7. **Music.** A specific track, or "you choose"? If you choose: what mood, what tempo, with or without vocals? Any track to avoid?
8. **Format and length:** 16:9 or 9:16, 15–60 s, 1080p (4K only when asked).
9. **What must not be in it?** Characters, gore, other brands, text.
10. **Ending:** a title, a logo, a URL, or a call to action.

**Ask again at these points.** Do not build further on a guess:
- **After the plan.** Show the shot list in bars, with a thumbnail sheet of the chosen shots and the lines of text. Ask: "Does this story work?"
- **After the first preview.** "What should change?"
- **When a part is rejected.** Do not rebuild blindly. Ask what is wrong, with 3–4 concrete options and a "send me an example" option. If a part is rejected **twice**, ask for a reference before building it a third time.
- **Before every download or install.** Give the file name, source and size. Before anything leaves the computer, for example an online text-to-speech service.
- **Before the final render.** Format and resolution.

## 2. Project and footage
```bash
node "<plugin-skills-folder>/motion-edit/scripts/new-edit.mjs" "<target-folder>" "<clips-folder>"
cd "<target-folder>"
node edit.mjs scan            # every clip split into camera shots; out/scan/<clip>-N.jpg = a labelled middle frame per shot
```
- Put the project outside any git repository. Keep downloads in their own folder.
- **Look at every shot sheet.** The label is clip letter, shot number, then start and end time. Pick moments from the sheets, and use a shot's own start and end for `in`. A clip must never run past the end of its shot.
- To find footage online, use `yt-dlp` (it needs the user's permission to install). Prefer official channels, use `-f "bv*[height<=1080]+ba"`, and get the YouTube auto-captions as `json3`; they give per-word timing for voice lines.

## 3. Choose the style: measure, do not guess

If the user gave reference edits, measure them:
```bash
ffmpeg -i ref.mp4 -vf "scale=320:-2,select='gt(scene,0.22)',showinfo" -an -f null - 2>&1 | grep pts_time   # cut times
ffmpeg -i ref.mp4 -vf "fps=2,scale=320:-2,tile=8x12" -frames:v 1 ref-2fps.jpg                         # look at it
ffmpeg -i ref.mp4 -t 20 -vf cropdetect -f null - 2>&1 | grep crop                                       # letterbox?
```
Measured on real edits, these are the common styles:

| Style | Shot length | Look | Typical tools in `edit.json` |
|---|---|---|---|
| **Cinematic fan edit** | 1.5–4 s, slow motion | letterbox 2.39, teal-orange, grain, vignette | `speed` 0.4–0.7, `push`, `flash` only on the 1–3 biggest hits, `titleCard` |
| **Voice / story edit** | 1–3 s, the voice leads | full frame, heavy vignette | `voice` lines from the footage, `words` (big, word by word), `duck` |
| **Beat / velocity edit** | ½–1 beat in the drop | high contrast | `speed: [2, 0.4]` ramps, `flash`, `shake`, cuts on every beat |
| **Montage / recap** | 1–2 bars | gentle grade | cuts, a `fade` or `dip` only for a change of place or time |
| **Two parts (story → brand)** | per part | per part | a hard music cut, a black card, then the next track rising in (step 6) |

A real edit is **not** "many fast cuts". The edits users called "real" had calm shots, a story, a strong look and only a few hard accents.

## 4. Music
- Use one continuous excerpt per part. Never splice inside a part.
- Analyse the full track, then cut the excerpt so that its structure tells the story:
  ```bash
  node audio/analyze.mjs full-track.wav --fit=60
  ffmpeg -ss <start> -t <len> -i full-track.wav -af afade=t=in:d=0.05 audio/music.wav
  node audio/analyze.mjs audio/music.wav
  ```
  - The quiet build goes under the setup.
  - The climax goes under the action.
  - The drop or the end goes on the title or the death.
- **Check the shape, do not assume it.** Print the energy of the full track per 2 s and pick a window that really goes quiet, rises, then breaks loose. A section that is loud all the way through was rejected as "it does not fit the sound": the dialogue had nothing quiet to sit on. See `examples/tears-of-steel-edit/`.
- A short excerpt can be read at a double or 1.5x tempo: pass the real tempo with `--bpm=`.
- If the music must stop on a moment ("the music cuts out at the death"), pick the excerpt so that a phrase boundary or the peak lands **exactly** on that moment, then cut it with a 12 ms fade.
- If you join parts (track A, silence, track B), take the cut times of each part from **that track's own analysis**. The analysis of the joined file has only one tempo, and it is wrong for one of the parts.

## 5. Voice lines and subtitles (when the user wants voices)
- **The voice must be real.** It comes from the footage or from a recording the user makes. A synthetic text-to-speech voice is rejected as "the AI voice"; use it only if the user asks for it.
- **Split the dialogue from the music** with Demucs. Install it with the user's permission (Python 3.12 venv, `torch==2.5.1` CPU, `demucs`):
  ```bash
  python -m demucs --two-stems=vocals -n htdemucs -o voice/sep voice/scene.wav   # -> voice/sep/htdemucs/scene/vocals.wav
  ```
- **Get the timing of every word** from the YouTube `json3` captions, or from `faster-whisper` with `word_timestamps=True` (pass the audio as a 16 kHz float32 array). Check the timing with `silencedetect` on `vocals.wav`.
- **Lip-sync:** a voice line plays over **the shot of the person who says it**, with `in` set so that the source time equals the voice time. Never put a line over another person or another moment ("that text does not fit this clip").
- In `edit.json`:
  - `voice: [{ file, from, to, at, gain }]`, plus `duck` (0–1), which lowers the music under the voice.
  - `words: [{ text, at, until? }]` with `wordStyle: { size, alpha, hold, caps }`. Use one word per entry, timed to the spoken word.
  - A full sentence on a black card is one `words` entry. Use `caps: false` and a thin font, for example `font: "C:/Windows/Fonts/segoeuil.ttf"`, `size: 0.06`, and `y` per line.
- A line nobody says (for example a product name) cannot come from the footage. Use a real line with a similar meaning, and put the exact sentence on screen as text. Ask first.

## 6. The cut list: `edit.json`
Write the plan first: for each bar, the shot, why it is there, and the line of text or voice. Show it and ask. Then fill in `edit.json`.

| Field | Meaning |
|---|---|
| `beats`, `bars`, `until` | the length: `"bar 8"`, `"beat 30"`, `"hit 0"` (the biggest hit), `"end"`, `"bar 4 + 2 beats"`, or seconds (computed from a part's own grid) |
| `in` | the first source second used, inside one camera shot |
| `speed` | `0.5` is slow motion; `[1.8, 0.4]` is a velocity ramp (fast into slow) |
| `push` | `[1.0, 1.08]`: a slow zoom inside the shot. `zoom` is a static punch-in |
| `flash`, `shake` | a white flash (in beats) and an impact shake (px at 1080p). Use them only on real hits |
| `fit`, `x`, `y` | `cover` or `contain`, plus the crop position for 9:16 |
| `transition` | `cut` (default), `fade`, `dip`, `dipwhite` or any xfade name, as `{ type, beats }`, centred on the cut |
| `sound` | the clip's own sound (0–1), for example the impact at a death |
| `grade` | `contrast`, `saturation`, `gamma`, `warmth`, `look: "teal-orange"`, `curves`, `grain`, `vignette`, `lut` |
| `letterbox` | for example `2.39` |
| `voice`, `duck`, `words`, `wordStyle` | see step 5 |
| `captions` | small serif lines with fades (cinematic style) |
| `titleCard` | a self-made title in a thin font (no glow unless the user asks: `"glow": 16`) |
| `allowBlack`, `ignoreSourceCuts` | per clip, only when a fade from black or a morph across a cut is intended |

**Rules that `check` enforces.** Do not argue with them:
1. **Every shot is a new moment.** No frame is used twice, and no clip continues the clip before it ("a replay of the same clip, but faster").
2. **No clip runs over a camera cut in its source.** Otherwise a flash of an unrelated shot appears ("random clips").
3. **No clip starts or ends on a near-black frame.** Trailer shots fade in from black.
4. **Every cut sits on a beat, bar or measured hit**, within one frame.

And these, which only you can check:
- **One story, one context.** Every shot belongs to the story. A shot that is only there to fill a bar is cut.
- **Every shot lasts at least about 1.3 s,** except in the velocity style. A 1-second flash of a feature is "unnecessary".
- **Text matches its picture.** A word on screen belongs to the person and the moment it shows.
- **Transitions between parts:** the next track rises in under the bridge (a text card), so that its entrance lands on the first shot of the next part. Never start a track cold after silence.

## 7. A brand or product part inside an edit (for example "and then an edit about our app")
- Ask what this part should feel like **before building it**, and ask for a reference. "Make an edit about our app" can mean many things. In a real session, three guesses in a row were rejected.
- If the user says "new" or "not the existing clips", do not reuse existing renders. Build it fresh with the motion-video skill (`node render.mjs video`), then cut the render like footage.
- **A single app window where messages arrive is not an edit.** A brand part needs the same language as the rest of the video: the same style (cinematic, voice-led, velocity), several framings, and a story that pays off the first part.
- Show the brand part alone as a preview first, before putting it into the edit.

## 8. Check, look, listen
```bash
node edit.mjs check       # cuts on the grid, source ranges, replays, source cuts, black frames, big hits without a cut
node edit.mjs preview     # out/preview.mp4: 540p WITH music, clip number and name, bar.beat and a beat light
node edit.mjs sheet       # out/edit-sheet.jpg: the middle frame of every clip in the preview. Read it with the Read tool
node edit.mjs still 12.5  # one full-size frame
node edit.mjs play        # live player: http://127.0.0.1:4174/ with every cut and beat on a timeline
```
`check` must be clean. Read `edit-sheet.jpg` after **every** preview: it catches black shots, wrong moments and late titles.

**Show the preview. Do it, do not just mention it:**
1. Send `out/preview.mp4` with the file-sending tool.
2. Start `node edit.mjs play` in the background and open the URL in the built-in Browser pane (`preview_start` with the `url`). Restart the player after every new preview: it reads `cuts.json` when it starts.
3. Ask for a verdict, and wait for it.

## 9. Render and deliver
```bash
node edit.mjs render --gpu --out=out/<name>-1080p.mp4      # NVIDIA; without --gpu it uses libx264
```
4K: set `format.width/height` to 3840×2160 and say honestly that 1080p sources are upscaled. Text and titles are drawn sharp in 4K.

Deliver:
- the MP4 (check its loudness: about −14 LUFS, peaks ≤ −1 dBTP);
- `CREDITS.txt` with every licence;
- the project path.

Copyrighted footage and music stay private. Say so plainly when the edit is meant as an ad. Never publish or upload anything without an explicit instruction from the user in the chat.
