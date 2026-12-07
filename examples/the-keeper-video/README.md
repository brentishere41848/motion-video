# Example: "The Keeper" (humancut-video skill, 44 s, cinematic 3D)

A cinematic video made with `/humancut-video`. The camera flies through one 3D space, and every move starts on a hit you can hear in the music:

| Time | What happens |
|---|---|
| 0–1.9 s | "A short film about a lighthouse keeper." is typed and sent on the first hit |
| 1.9–10.2 s | It becomes a storyboard of six real shots, which play |
| 10.2–14.6 s | The camera flies to the timeline; the playhead lights each clip |
| 14.6–21.2 s | The clips fly together into the finished short film on a big screen (the storm lands on a hit) |
| 21.2 s (halfway) | "Make it 3D." is sent; the last shot opens up into a real three.js scene that the camera circles |
| 27.9–33.1 s | The music drops away; "Say what you want." |
| 33.1 s | The logo on the biggest hit of the track |

The rendered result (720p) is `the-keeper.mp4`.

It shows three techniques: real footage inside an animated video (frame sequences driven by `t`, with `window.render` waiting until each frame is decoded), CSS 3D for the space, and three.js for a scene that a flat shot turns into.

To rebuild it:
1. `node ../../skills/humancut-video/scripts/new-project.mjs <folder>`, then copy `index.html`, `timeline.js` and `audio/` into it.
2. Music: Scott Buckley, "Phoenix", from 263.448 s:
   `ffmpeg -ss 263.448 -t 44 -i Phoenix2026.mp3 -af "afade=t=in:d=0.5,afade=t=out:st=40:d=4,aresample=48000" audio/music.wav`, then `node audio/analyze.mjs audio/music.wav`.
3. Footage (from archive.org): `Herr_Olsson_und_die_Einsamkeit.webm.720p.webm` and the Point Reyes video. Extract six shots of 3 s into `film/s1` … `film/s6` (start times 17.6 s in the Point Reyes video; 23.0, 44.0, 528.2, 534.2 and 680.0 s in Herr Olsson):
   `ffmpeg -ss <start> -t 3 -i <file> -vf "fps=30,scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,hue=s=0,curves=r='0/0.04 1/1':g='0/0.03 1/0.97':b='0/0.02 1/0.9',eq=contrast=1.08" -q:v 4 film/sN/%04d.jpg`
4. `node render.mjs sync && node audio/sfx.mjs && node audio/mix.mjs && node render.mjs video`

Credits:
- "Herr Olsson und die Einsamkeit" (2013) by Simon Schneckenburger and Dominik Sackmann, CC BY 4.0.
- "A Quick Visit to the Point Reyes Lighthouse", U.S. National Park Service, public domain.
- Music: "Phoenix" by Scott Buckley, www.scottbuckley.com.au, CC BY 4.0.

The footage and the music files are not included, except in the rendered example.
