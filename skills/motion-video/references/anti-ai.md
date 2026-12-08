# Why videos look "AI" or amateur, and what to do instead

Every row below is real feedback from a user, and next to it the fix that got the next version approved. Read the whole file before you design anything, and go through the checklists before you show anything.

## 0. The biggest cause: guessing instead of asking
Most rejected versions were not bad technique. They were a wrong guess about taste.

| What went wrong | What to do instead |
|---|---|
| Building the full video straight from a one-line request | Ask the intake questions of the skill first, in one message. Above all, ask for a **reference** ("paste a video that looks the way you want") |
| A part rejected, then rebuilt with a new guess, and rejected again (three times in a row) | After one rejection, ask what is wrong, with 3–4 concrete options. After two, ask for a reference before building again |
| Interpreting "new" loosely and reusing existing renders | "New" means new. Do not reuse existing clips or renders unless the user agrees |
| Showing only the final result | Show the plan (in bars, with thumbnails), then a preview with sound, then the final render. Ask at each step |
| Saying "done" without having looked | Look at every sheet and still yourself first. Claude cannot hear: let the user listen |

## 1. Picture and motion (animated videos)

| Looks like AI or amateur | Looks like professional motion design |
|---|---|
| Emoji used as icons, "icon badge" tiles | Real icons from the product, or none |
| Aurora gradient blobs, neon glow, ray bursts | A flat background and one accent colour |
| **A glowing circle or orb behind the content, a radial "spotlight", soft bokeh circles, an oval vignette** ("those circles make it look AI") | A flat dark or light background, or something real behind the content: the product UI full-bleed, footage, a real 3D object. Depth from scale, layering and focus. `node render.mjs lint` flags every radial gradient |
| Coloured shadows around cards or text (a neon halo) | Shadows are dark and sit under objects; no glow around text |
| Frosted-glass cards, gradient text, "shiny" sweeps across type | Solid panels like the real product; text in one solid colour with one accent word |
| Epic orchestral music under a product demo | The genre that fits the video (`references/sound.md`), chosen by the user from 3 auditioned excerpts |
| Hype words in capitals with screen shake | Plain sentences in sentence case, with one accent word |
| Generic placeholder UI (grey bars, a "Real-time messages" card) | The real UI rebuilt, with real labels, names and times |
| A redrawn logo that is "roughly" right | The real logo SVG, with its paths animated separately |
| A system font or a random Google font | The real brand font |
| Static thumbnails or canvas images pasted onto planes ("pictures in pictures") | Every screen is live HTML driven by `t`: messages arrive, text types, charts grow |
| **One app window in which messages arrive, for the whole part ("it's just a chat now")** | Several shots, framings and features, with a story that pays off; the same visual language as the rest of the video |
| **One feature per shot, each with a slogan headline, like a feature list** | Rejected as "really bad". Ask what the part should feel like and get a reference before building |
| The camera drifts, orbits or zooms all the time; particles float around | A locked camera; elements move only when they change state, then hold still |
| A screen's content swaps from one frame to the next, even behind a flash | A shared-element morph (one element changes shape and role), or a camera move that lands on the bar |
| Camera moves with `expoOut` from a standstill (jerky) | Ease in AND out (`STD`, `EMPH`, `expoInOut`) over 0.6–1.0 s, landing on the bar |
| A scene that is "already halfway" when it appears | Its local clock starts when it starts arriving |
| Big white flashes or grey frames on a hit (modern style) | No flashes in the modern style; at most 0.15 opacity in the cinematic style |
| Springy bounce, blurry type reveals | Precise cubic-bezier easing and crisp mask reveals (`blur: 0`) |
| Rolling odometer digits stuck between two numbers | Plain tabular numbers (`toLocaleString`, `tabular-nums`) |
| 30 fps, choppy motion | 60 fps at 1080p (4K only on request) |

## 2. Sound and voice

| Looks or sounds like AI or amateur | Professional |
|---|---|
| A synthesised music bed that sounds like a demo | A real recording (licensed, public domain or CC BY) |
| Two parts of one song glued together | One continuous excerpt per part, starting on a phrase |
| A picture that ignores the music | Every state change and every cut on a beat, bar or measured hit |
| **A text-to-speech voice ("not the AI voice, a voice from a film")** | A real voice: dialogue split from the footage with Demucs, or a recording by the user. Text-to-speech only when the user asks for it |
| **Silence, then the next track starting cold** | The next track rises in under the bridge (for example a text card), so that its entrance lands on the first shot of the next part |
| **Music that stops "somewhere" at the dramatic moment** | Pick the excerpt so that its peak or phrase boundary lands exactly on the moment, then cut it hard (12 ms) |
| **"There is no music"** (the mix held only the sound effects) | `audio/mix.json` names the music and lasts as long as the video. Check the preview for an audio stream before sending it |
| **"It does not fit the sound"**: a story over loud music, or a climax where the music is flat | Choose the excerpt by its energy shape (print the energy per 2 s): quiet for the story, a rise for the build, the outburst for the climax. Put every scene change on a hit you can hear |
| Music too loud or too soft | Two passes to about −14 LUFS, peaks ≤ −1 dBTP; music ducked under voices |

## 3. Edits (footage cut to music)

| Rejected | What fixed it |
|---|---|
| "It does not look like an edit": many fast cuts of trailer shots, all the same length | The style of real edits, measured: calm 1.5–4 s shots, slow motion with slow push-ins, a strong look (letterbox, teal-orange, grain, vignette), a few flashes only on the biggest hits, and a story (voice or text) |
| "Random clips" | Shots that ran over a camera cut in the source (a flash of another shot), and opening shots from another context. Now one story with one context, and `check` warns about source cuts |
| "A replay of the same clip, but faster" | Every shot is a new moment. `check` warns when frames repeat or a clip continues the clip before it |
| "Unnecessary clips that are not even a second long" | At least about 1.3 s per shot (except in a velocity edit); no filler shots |
| Black shots in the edit | Trailer shots fade in from black. `check` measures the first and last frame of every clip |
| "That text does not fit this clip" | A voice line plays over the shot of the person who says it, lip-synced; subtitles appear on the spoken word |
| Subtitles as small captions when the reference had big words | Copy the reference: big bold words, one at a time, on the voice |
| A death or climax in the wrong place | Ask where it must be; build the excerpt and the cut list so that it lands exactly there |

## Checklist for animated videos (every contact sheet AND every filmstrip)
1. **Assets.** Is it the real logo, font and colours? Compare them side by side.
2. **Live, not pasted.** Is any screen, card or frame a static image? Make it live HTML driven by `t`.
3. **Purposeful motion.** Does anything move that does not need to? Remove it. Does every move end in stillness?
4. **Transitions.** In the filmstrip, does any frame jump, flash grey or swap content abruptly? Morph it over at least 0.4 s instead.
5. **Rhythm.** Does every state change land on a bar? Is the music one continuous excerpt?
6. **Language.** Would a person say this sentence? Is every claim true of the product?
7. **Typography.** At most two fonts, one accent word, consistent alignment, margins of at least 100 px.
8. **Ending.** Logo, name, and if relevant a date and URL, calm and at least 3 s long.
9. **Sound.** About −14 LUFS integrated, peaks at or below −1 dBTP.
10. **Technical.** No flicker (everything follows from `t`), no clipped text, no empty frames.
11. **No glow.** `node render.mjs lint` is clean, and in the contact sheet nothing behind the content glows, pulses or floats.

## Checklist for edits (after every preview)
1. **`check` is clean:** no source cuts, replays, reused frames, black frames, or cuts off the grid.
2. **`sheet`:** does every frame in `out/edit-sheet.jpg` show the moment the cut list says it does?
3. **Story:** can you say in one sentence why each shot is there? If not, cut it.
4. **Text and voice:** is every word on screen said by the person in the shot, at that moment?
5. **Shot lengths:** is any shot shorter than about 1.3 s outside a velocity drop?
6. **Parts:** is there a real transition into each new part (a rise-in, not silence then a cold start)?
7. **Look:** is there one grade for the whole part, a letterbox if the style uses one, and flashes only on the biggest hits?
8. **Ask:** have you shown the plan and the preview, and asked before building the next part?
