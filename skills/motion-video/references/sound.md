# Music and sound design

## Choosing music (licence first)
Allowed:
1. **A track from the user** that they hold the rights to (bought, licensed or their own production).
2. **Public domain.** Both the composition and the **recording** must be free. Sources: Wikimedia Commons (stated per file), Musopen, archive.org (check the licence per item), and recordings old enough to be public domain. Record the source and the performers in `CREDITS.txt` and in the video description.
3. **Creative Commons music** with attribution, for example Scott Buckley (cinematic orchestral, CC BY 4.0, scottbuckley.com.au). Credit: "<Title>" by Scott Buckley, CC BY 4.0.
4. **A score composed in code** (synthesis in Node). Only as a last resort: a synthesised bed easily sounds like a demo, and users notice.

Not allowed: commercial pop songs, film scores, or anything "downloaded from YouTube". Ask the user for permission before every download (file name, source, size).

Where to look (check the licence of **each track**, record it in `CREDITS.txt`):
- Scott Buckley (scottbuckley.com.au): cinematic and orchestral, CC BY 4.0.
- Kevin MacLeod (incompetech.com): many genres, CC BY 4.0.
- Free Music Archive and ccMixter: electronic, ambient, indie; the licence differs per track (avoid NC for commercial work).
- Musopen and Wikimedia Commons: public-domain classical recordings.
- Pixabay Music: its own licence; check the current terms and Content ID claims before a commercial upload.

## Which music fits which video
The wrong genre is the fastest way to look generic. "Epic orchestral" under a SaaS demo reads like an AI trailer.

| Video | Fits | Avoid |
|---|---|---|
| Modern product, tool or SaaS video | minimal electronic, a piano or synth pulse, clean drums, 90–125 BPM, no vocals | epic orchestra, dubstep drops, stock "corporate ukulele" |
| Cinematic launch, game, consumer brand | cinematic or orchestral with a clear rise and one big hit | constant wall-of-sound from the first second |
| Social clip (TikTok, Reels, Shorts) | a strong beat from second 1, 100–130 BPM, a change every 4–8 s | a slow intro: viewers scroll away in 2 s |
| Calm explainer | soft piano, light pulse, room for a voice | anything with vocals |

Always offer **3 candidates** and let the user choose by ear with `node audio/audition.mjs` (it cuts the best-fitting excerpt of each and prints its energy shape). Claude cannot hear: a choice made from the analysis alone is a guess.

Iconic public-domain choices that work as trailer music (check the licence of each recording):
- Beethoven, Symphony No. 9, finale ("Ode to Joy"): European, triumphant.
- Holst, *The Planets*: Mars or Jupiter. Copyright status varies by country, so check it.
- Dvořák, Symphony No. 9 "From the New World", 4th movement: build-up and power.
- Grieg, "In the Hall of the Mountain King": accelerating towards a climax.
- Satie, Gymnopédie No. 1: calm and human.
- Pachelbel, Canon: warm and emotional.
- Saint-Saëns, Danse macabre: tension.

## Cutting to the music
1. `node audio/analyze.mjs full-track.mp3 --fit=<seconds>` ranks excerpts of that length: they start on a bar (phrase starts score higher), the biggest hit lands at 70–90 % (the logo moment), and the music ends in silence if possible (room for an end card). Then cut the best one and run `node audio/analyze.mjs audio/music.wav` for its grid: beats, bars, phrases, hits, energy and `musicEnd`.
2. Choose ONE **continuous excerpt**: start on a phrase boundary (a bar where the music starts a new section) and make sure the biggest hit falls on the logo moment. Cut it with `ffmpeg -ss <start> -t <length> -af afade=t=in:d=0.8`. **Never splice two parts of a track together**: even a crossfade on a bar line is audible and reads as a bad cut.
3. Set `Grid.bpm` and `Grid.offset`, and name the real hit times in `T` (minus the `start` of the excerpt).
4. Put big transitions on the "one" of a bar and small moves on beats. Sometimes start a move just before the beat, so it "lands" on the beat.

## Sound design (audio/sfx.mjs)
`audio/cues.json` holds cues `{ t, type, gain, dur, pan }`:
- `whoosh` for camera moves and transitions. Its peak is at t.
- `riser` with **t = the end**, before a drop or a reveal.
- `reverse` is a reversed cymbal that sucks into t.
- `impact` and `sub` for the big hit (logo, title, drop).
- `tick` and `pop` for UI moments: a message arrives, a click.
- `shimmer` as a sparkle on the logo. `swell` is a soft build-up.
Keep it subtle (gains 0.1–0.3): sound effects support the music and do not drown it out. In the modern style, use soft whooshes on morphs, ticks for typing and pops for messages, and nothing else. If the product has **real sounds** (a message tone, a ringtone), add them as `extra` in `mix.json` at the moment the picture shows them.

## Voice-over (optional)
Only if the user supplies a recording or a TTS file. Add it as `vo` in `mix.json`; the music ducks under it automatically. Keep sentences short, and let the on-screen text complement the voice-over rather than repeat it.

## Mix
`node audio/mix.mjs` creates `audio/mix.wav` with two-pass normalisation to -14 LUFS and -1 dBTP (the YouTube standard). Single-pass normalisation undershoots when the ending is silent. Make variants if the user wants to choose (for example "voice only", or two music options). `render.mjs video` muxes the mix automatically. To put a different mix on an existing video, use ffmpeg with `-c:v copy`, without re-rendering.
