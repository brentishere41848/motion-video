# Example: the motion-video plugin trailer (v5, approved)

The modern style in one complete project: a locked camera and one element that changes shape on every bar (input → frame → storyboard → timeline → live app → progress bar → logo), live panels drawn from `t`, crisp headlines, and a big tabular counter.

To run it:
1. `node ../../skills/humancut-video/scripts/new-project.mjs <folder>` (creates a project with the engine)
2. copy `index.html`, `timeline.js` and `audio/` from this folder into it
3. put the music in `audio/music.wav`: Scott Buckley, "Aphelion" (CC BY 4.0), from 6:15.71 to the end:
   `ffmpeg -ss 375.71 -t 46.5 -i aphelion.mp3 -af "afade=t=in:d=0.8,aresample=48000" audio/music.wav`
4. `node audio/sfx.mjs && node audio/mix.mjs && node render.mjs video`

The rendered result (720p) is `plugin-trailer.mp4`. The music file is not included (CC BY 4.0: credit "Aphelion" by Scott Buckley, www.scottbuckley.com.au).
