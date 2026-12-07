# Example: a story edit of "Tears of Steel" (edit skill, 46 s)

A voice-led edit made with `/edit`: a breakup on a bridge, forty years later a war, the same two people face to face, the battle on the biggest hit, and an apology. Every line is the real dialogue from the film, split from the soundtrack with Demucs and timed per word with faster-whisper. Each line plays over the shot of the person who says it, with big word-by-word subtitles. The rendered result (720p) is `tears-of-steel-edit-720p.mp4`.

To rebuild it:
1. `node ../../skills/edit/scripts/new-edit.mjs <folder>`, then copy `gen-edit.mjs` and `audio/analysis.json` into it.
2. Download the film (`tears_of_steel_1080p.mov`, from download.blender.org/demo/movies/ToS/) into `clips/tos.mov`.
3. Music: Scott Buckley, "Born of the Sky", from 94.497 s:
   `ffmpeg -ss 94.497 -t 46 -i BornOfTheSky.mp3 -af "afade=t=in:d=0.05,afade=t=out:st=43:d=3,aresample=48000" audio/music.wav`
4. Voice: cut the scenes from 20 s (27 s long), 380 s (30 s) and 515 s (24 s) into `voice/scene-a.wav`, `scene-b.wav` and `scene-c.wav`, then
   `python -m demucs --two-stems=vocals -n htdemucs -o voice/sep voice/scene-a.wav voice/scene-b.wav voice/scene-c.wav`
5. `node gen-edit.mjs && node edit.mjs check && node edit.mjs preview && node edit.mjs render`

Credits: "Tears of Steel" (c) Blender Foundation, mango.blender.org, CC BY 3.0. Music: "Born of the Sky" by Scott Buckley, www.scottbuckley.com.au, CC BY 4.0. Neither the film nor the music file is included, except in the rendered example.
