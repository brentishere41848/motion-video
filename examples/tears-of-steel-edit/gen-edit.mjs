// Builds edit.json for the example edit: "Tears of Steel" (Blender Foundation, CC BY 3.0)
// on "Born of the Sky" (Scott Buckley, CC BY 4.0), excerpt 94.497 s -> 140.5 s of the track.
// Story: a breakup on a bridge, forty years later a war, the same couple face to face, the battle, an apology.
// Every voice line plays over the shot of the person who says it (source time = voice time).
import { writeFileSync } from "node:fs";

const V = (n) => `voice/sep/htdemucs/scene-${n}/vocals.wav`;
const OFF = { a: 20, b: 380, c: 515 }; // where each voice scene starts in the film

// clip helper: source second `src` plays at edit second `at`
const clips = [
  // A. The bridge, before. Thom: "we have to follow our passions ... awesome in space."
  { src: "clips/tos.mov", in: 25.05, until: 6, note: "a4 bridge: Thom and Celia" },
  // Celia, forty years later: "Whatever, Thom. We're done!"
  { src: "clips/tos.mov", in: 42.45, until: 9, note: "a6 forty years later" },
  { src: "clips/tos.mov", in: 70.2, until: 12, push: [1.0, 1.07], note: "a13 Amsterdam in ruins" },
  { src: "clips/tos.mov", in: 85.6, until: 15, push: [1.0, 1.05], note: "a17 the ship in the scope" },
  // B. Face to face (the film's own shot-reverse-shot, lip-synced): "You broke my heart." ... "I should just crush you."
  { src: "clips/tos.mov", in: 383.2, until: "hit 0", ignoreSourceCuts: true, note: "a81-a85 Celia and Thom" },
  // C. The battle, on the big hit
  { src: "clips/tos.mov", in: 441.4, until: 26, flash: 1, shake: 14, note: "a101 explosion" },
  { src: "clips/tos.mov", in: 431.9, until: 28, note: "a97 soldier runs" },
  { src: "clips/tos.mov", in: 452.0, until: 30, push: [1.0, 1.05], note: "a102 the lab under fire" },
  { src: "clips/tos.mov", in: 492.9, until: 32, note: "a116 robots in the church" },
  { src: "clips/tos.mov", in: 485.7, until: 34, note: "a113 the hall" },
  { src: "clips/tos.mov", in: 470.2, until: 36, note: "a107 impact" },
  // D. After. Thom: "The world's changed, Celia." / "I'm sorry." / the title
  { src: "clips/tos.mov", in: 517.95, until: 39, note: "a126 Thom" },
  { src: "clips/tos.mov", in: 406.5, until: 41.23, note: "a89 Thom: I'm sorry" },
  { src: "clips/tos.mov", in: 64.6, until: "end", allowBlack: true, note: "a12 the film's title" },
];

// edit time of a source second, for each clip (only for clips that play at speed 1)
const starts = [0, 6, 9, 12, 15];
const at = (clipStart, clipIn, s) => +(clipStart + (s - clipIn)).toFixed(3);

// voice lines: [scene, from, to, editAt]
const lines = [
  ["a", 25.2, 29.95, at(0, 25.05, 25.2)],      // we have to follow our passions ... awesome in space
  ["a", 42.8, 44.95, at(6, 42.45, 42.8)],      // whatever Thom, we're done
  ["b", 382.95, 392.2, at(15, 383.2, 382.95)], // you broke my heart ... crush you
  ["c", 518.0, 521.05, at(36, 517.95, 518.0)], // the world's changed, Celia
  ["b", 406.8, 408.05, at(39, 406.5, 406.8)],  // I'm sorry
];
const voice = lines.map(([n, from, to, a]) => ({ file: V(n), from: +(from - OFF[n]).toFixed(3), to: +(to - OFF[n]).toFixed(3), at: a, gain: 1.7 }));

// one big word at a time, on the spoken word (times from faster-whisper, moved to edit time)
const W = (text, s, clipStart, clipIn) => ({ text, at: at(clipStart, clipIn, s) });
const words = [
  W("We", 25.28, 0, 25.05), W("have", 25.46, 0, 25.05), W("to", 25.64, 0, 25.05), W("follow", 25.82, 0, 25.05), W("our", 26.06, 0, 25.05), W("passions.", 26.32, 0, 25.05),
  W("I", 28.36, 0, 25.05), W("just", 28.48, 0, 25.05), W("want", 28.58, 0, 25.05), W("to be", 28.74, 0, 25.05), W("awesome", 28.98, 0, 25.05), W("in space.", 29.44, 0, 25.05),
  W("Whatever,", 42.88, 6, 42.45), W("Thom.", 43.2, 6, 42.45), W("We're", 43.66, 6, 42.45), W("done.", 44.52, 6, 42.45),
  W("You", 383.2, 15, 383.2), W("broke", 383.72, 15, 383.2), W("my", 384.12, 15, 383.2), W("heart.", 384.46, 15, 383.2),
  W("I know.", 385.96, 15, 383.2),
  W("You", 387.1, 15, 383.2), W("forgot", 387.3, 15, 383.2), W("me", 387.68, 15, 383.2), W("on", 388.04, 15, 383.2), W("Earth.", 388.28, 15, 383.2),
  W("I know.", 389.3, 15, 383.2),
  W("I", 390.34, 15, 383.2), W("should", 390.64, 15, 383.2), W("just", 390.92, 15, 383.2), W("crush", 391.34, 15, 383.2), W("you.", 391.72, 15, 383.2),
  W("The", 518.9, 36, 517.95), W("world's", 519.3, 36, 517.95), W("changed,", 519.66, 36, 517.95), W("Celia.", 520.18, 36, 517.95),
  W("I'm", 406.83, 39, 406.5), W("sorry.", 407.22, 39, 406.5),
];

const edit = {
  title: "Tears of Steel: a story edit on 'Born of the Sky' (example)",
  format: { width: 1920, height: 1080, fps: 24, fit: "contain" },
  music: { file: "audio/music.wav", beatsPerBar: 4 },
  start: 0,
  clips,
  voice,
  duck: 0.5,
  words,
  wordStyle: { size: 0.075, alpha: 0.93, hold: 0.9, y: 0.8 },
  grade: { look: "teal-orange", contrast: 1.06, saturation: 1.04, grain: 3, vignette: 0.6 },
  end: { fadeOutBeats: 4 },
};
writeFileSync("edit.json", JSON.stringify(edit, null, 2));
console.log(`${clips.length} clips, ${voice.length} voice lines, ${words.length} words`);
