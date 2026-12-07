# Example: a story edit of "Tears of Steel" (humancut-edit skill, 51 s)

A voice-led edit made with `/humancut-edit`, built on the shape of the music: the story (a breakup on a bridge, forty years later, the same two people face to face) plays over the quiet strings, the soldiers take aim while the music rises, the battle lands on the moment the full orchestra breaks loose with flashes only on measured hits, and it fades out on an apology. Every line is the real dialogue from the film, split from the soundtrack with Demucs and timed per word with faster-whisper. Each line plays over the shot of the person who says it, with big word-by-word subtitles. The rendered result (720p) is `tears-of-steel-edit-720p.mp4`.

To rebuild it:
1. `node ../../skills/humancut-edit/scripts/new-edit.mjs <folder>`, then copy `gen-edit.mjs` and `audio/analysis.json` into it.
2. Download the film (`tears_of_steel_1080p.mov`, from download.blender.org/demo/movies/ToS/) into `clips/tos.mov`.
3. Music: Scott Buckley, "Born of the Sky", from 74.4925 s (quiet, rising, then the full orchestra):
   `ffmpeg -ss 74.4925 -t 52 -i BornOfTheSky.mp3 -af "afade=t=in:d=0.05,afade=t=out:st=48.5:d=3.5,aresample=48000" audio/music.wav`, then `node audio/analyze.mjs audio/music.wav --bpm=120`
4. Voice: cut the scenes from 20 s (27 s long), 380 s (30 s) and 515 s (24 s) into `voice/scene-a.wav`, `scene-b.wav` and `scene-c.wav`, then
   `python -m demucs --two-stems=vocals -n htdemucs -o voice/sep voice/scene-a.wav voice/scene-b.wav voice/scene-c.wav`
5. `node gen-edit.mjs && node edit.mjs check && node edit.mjs preview && node edit.mjs render`

Credits: "Tears of Steel" (c) Blender Foundation, mango.blender.org, CC BY 3.0. Music: "Born of the Sky" by Scott Buckley, www.scottbuckley.com.au, CC BY 4.0. Neither the film nor the music file is included, except in the rendered example.
