# Example: "Three commands" (video skill, 22 s, modern style)

A short promo made with `/video`: a locked camera and one element that changes shape on the bars. A command input becomes a trailer frame (`/trailer`), then a promo card (`/video`), then the first clip of an edit timeline (`/edit`), and finally the playhead of the logo on a hit. The rendered result is `three-commands.mp4`.

To rebuild it:
1. `node ../../skills/video/scripts/new-project.mjs <folder>`
2. Copy `index.html`, `timeline.js` and `audio/` from this folder into it.
3. Put the music in `audio/music.wav`: Scott Buckley, "Born of the Sky" (CC BY 4.0), from 32.482 s:
   `ffmpeg -ss 32.482 -t 22.5 -i BornOfTheSky.mp3 -af "afade=t=in:d=0.3,afade=t=out:st=19.5:d=3,aresample=48000" audio/music.wav`
   then `node audio/analyze.mjs audio/music.wav --bpm=120` (a short excerpt needs the tempo hint).
4. `node render.mjs sync && node audio/sfx.mjs && node audio/mix.mjs && node render.mjs video`

Music: "Born of the Sky" by Scott Buckley, www.scottbuckley.com.au, CC BY 4.0. The music file itself is not included.
