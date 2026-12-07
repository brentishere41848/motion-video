/* motion-video: "three commands" (20 s, 16:9, modern style). An example for the video skill.
   One element changes shape on the bars: a command input -> a trailer frame -> a promo card ->
   the first clip of an edit timeline -> the playhead of the logo, on the biggest hit.
   Music: Scott Buckley, "Born of the Sky" (CC BY 4.0), the excerpt from 32.482 s (analysed with --bpm=120). */
const M = await loadMusic();
const T = cues({ frame: M.bar(1), card: M.bar(2.5), track: M.bar(4), mark: M.snap(M.hit(1)), word: M.bar(6.5), pill: M.bar(7.5), END: M.bar(11) });
setDuration(T.END, 0.4, 1.4);
setMood(() => { Mood.light = 0; Mood.bokeh = 0; Mood.grain = 0; Mood.vignette = 0; });

const PILL = R(560, 440, 800, 96, 48), FRAME = R(500, 120, 920, 518, 20), CARD = R(660, 110, 600, 560, 20);
const NC = 5, CW = 268, CG = 15, CX = 260, CY = 400, CH = 180;
const clipR = (i) => R(CX + i * (CW + CG), CY, CW, CH, 12);
const PLAYHEAD = R(700, 495, 230, 12, 2);
const F = $("#F");

/* ---------- live content ---------- */
const BARS = [0.42, 0.58, 0.5, 0.74, 0.66, 0.88, 1];
$("#bBars").innerHTML = BARS.map((h, k) => `<div class="vb" style="flex:1;border-radius:6px 6px 2px 2px;background:${k === 6 ? "var(--accent)" : "#2c2e33"};height:0"></div>`).join("");
const vbs = $$("#bBars .vb");
const HUES = [[205, 28], [28, 60], [265, 40], [170, 30], [12, 48]];
$("#clips").innerHTML = HUES.map(([h1, h2]) => `<div class="clip"><div class="sky" style="background:linear-gradient(180deg,hsl(${h1} 45% 22%),hsl(${h2} 60% 48%))"></div><div class="hill" style="background:hsl(${h1} 35% 10%)"></div></div>`).join("");
const clips = $$("#clips .clip");

// the waveform under the clips, shaped by the real music energy
const en = M.energyPerHalfSecond, emax = Math.max(...en), wr = rng(7), NW = 140;
$("#wave").innerHTML = Array.from({ length: NW }, (_, k) => {
  const tt = T.track + (k / NW) * (T.mark - T.track), i0 = Math.floor(tt / 0.5), f = tt / 0.5 - i0;
  const e = ((en[i0] ?? 0) * (1 - f) + (en[i0 + 1] ?? 0) * f) / emax, h = 4 + e * 60 * (0.55 + 0.45 * wr());
  return `<rect x="${k * 10}" y="${40 - h / 2}" width="5" height="${h}" rx="2.5" fill="#2c2e33"/>`;
}).join("") + `<rect id="wph" x="0" y="-210" width="2" height="290" fill="var(--accent)"/>`;
const waveRects = $$("#wave rect:not(#wph)");

/* ---------- the command under the element, and the headline ---------- */
const KS = [[T.frame + 0.3, T.card - 0.35, "/trailer", "launch films, on the beat"], [T.card + 0.3, T.track - 0.35, "/video", "every other animation"], [T.track + 0.3, T.mark - 0.3, "/edit", "your footage, cut to the music"]];
const prompt = "Make it move.";

scene("L-main", 0, T.END + 1, (t) => {
  // the element
  const r = path(t, [[0, PILL], [T.frame, FRAME, 0.7, EMPH], [T.card, CARD, 0.7, EMPH], [T.track, clipR(0), 0.7, EMPH]]);
  setR(F, r);
  F.style.opacity = mv(t, 0.15, 0.5) * (1 - mv(t, T.track + 0.55, 0.2));
  F.style.transform = `translateY(${(1 - mv(t, 0.15, 0.7, EMPH)) * 16}px)`;
  const n = Math.floor(P(t, 0.45, 1.5) * prompt.length);
  $("#Ftext").innerHTML = prompt.slice(0, n) + `<span class="caret" style="opacity:${n < prompt.length || Math.floor(t * 2.4) % 2 === 0 ? 1 : 0}"></span>`;
  $("#Ftext").style.opacity = 1 - mv(t, T.frame - 0.1, 0.2);

  // A: the trailer inside the frame (content fades out while the shape changes, then the new content fades in)
  const a = mv(t, T.frame + 0.45, 0.35) * (1 - mv(t, T.card - 0.05, 0.25));
  $("#cA").style.opacity = a;
  $("#cA").style.transform = `translate(${(r.w - 920) / 2}px, ${(r.h - 518) / 2}px)`;
  $("#larc").setAttribute("stroke-dasharray", `${mv(t, T.frame + 0.5, 0.9, EMPH)} 1`);
  $("#ldot").style.transformOrigin = "55px 55px"; $("#ldot").style.transform = `scale(${mv(t, T.frame + 1.1, 0.5, EMPH)})`;
  $("#lname").style.clipPath = `inset(0 ${(1 - mv(t, T.frame + 1.2, 0.6, EMPH)) * 50}% 0 ${(1 - mv(t, T.frame + 1.2, 0.6, EMPH)) * 50}%)`;
  $("#ldate").style.opacity = mv(t, T.frame + 1.7, 0.5);

  // B: the promo inside the card
  const b = mv(t, T.card + 0.45, 0.35) * (1 - mv(t, T.track - 0.05, 0.25));
  $("#cB").style.opacity = b;
  const hl = "Plan it\ntogether.", hn = Math.floor(P(t, T.card + 0.5, T.card + 1.3) * hl.length);
  $("#bHead").innerHTML = hl.slice(0, hn).replace("\n", "<br>").replace("together", '<span style="color:var(--accent)">together</span>');
  vbs.forEach((v, k) => { v.style.height = `${BARS[k] * 100 * mv(t, T.card + 0.8 + k * 0.07, 0.7, EMPH)}%`; });

  // C: the timeline. The element lands as clip 1, the others slide out of it; each clip lights when the playhead reaches it
  const tl = mv(t, T.track + 0.5, 0.6, EMPH), toMark = mv(t, T.mark, 0.6, EMPH);
  clips.forEach((c, i) => {
    const from = clipR(0), to = clipR(i), mid = lerpR(from, to, i === 0 ? 1 : tl);
    const rr = lerpR(mid, PLAYHEAD, toMark);
    setR(c, rr);
    c.style.display = t >= T.track + 0.5 ? "block" : "none";
    c.style.opacity = i === 0 ? 1 : tl;
    const start = T.track + 0.9 + i * 2 * M.beat;
    const lit = t >= start && t < T.mark ? 0.25 + 0.75 * hit(t, start, 3) : 0;
    c.style.borderColor = lit ? `rgba(242,179,91,${lit})` : "";
    c.querySelector(".hill").style.transform = `translateX(${Math.sin(t * 0.35 + i) * 18}px)`;
    c.querySelector(".sky").style.opacity = 1 - toMark;
    c.querySelector(".hill").style.opacity = 1 - toMark;
    c.style.background = toMark > 0 ? `rgba(242,179,91,${toMark})` : "";
    c.style.border = toMark > 0.5 ? "none" : "";
  });
  const wOn = mv(t, T.track + 0.7, 0.4) * (1 - mv(t, T.mark - 0.3, 0.3, ACC));
  $("#wave").style.opacity = wOn; $("#wave").style.display = wOn > 0.001 ? "block" : "none";
  const ph = clamp((t - (T.track + 0.9)) / (T.mark - (T.track + 0.9)));
  $("#wph").setAttribute("x", ph * 1400);
  waveRects.forEach((rc, k) => rc.setAttribute("fill", k / NW <= ph ? "#f2b35b" : "#2c2e33"));

  // the command and its line under the element
  const K = KS.find(([a0, b0]) => t >= a0 - 0.01 && t < b0 + 0.4);
  if (K) {
    const [a0, b0, c, line] = K, nn = Math.floor(P(t, a0, a0 + 0.35) * c.length), o = 1 - mv(t, b0, 0.3, ACC);
    $("#K").innerHTML = `${c.slice(0, nn)}<span style="color:#d9dbe0;opacity:${mv(t, a0 + 0.35, 0.4)}"> · ${line}</span>`;
    $("#K").style.opacity = o;
  } else $("#K").style.opacity = 0;

  // the mark: the white frame draws around the amber playhead
  const m = mv(t, T.mark + 0.05, 0.75, EMPH);
  $("#markFrame").style.display = t >= T.mark ? "block" : "none";
  $("#markFrame").style.clipPath = `inset(${(1 - m) * 50}% ${(1 - m) * 50}%)`;
});

/* ---------- end card ---------- */
kt($("#ktEnd"), "Three commands. *Nothing that looks AI.*");
const cmd = "skills add brentishere41848/motion-video";
scene("L-end", T.mark, T.END + 1, (t) => {
  const w = mv(t, T.word, 0.8, EMPH);
  $("#wordmark").style.clipPath = `inset(-10% ${(1 - w) * 50}% -10% ${(1 - w) * 50}%)`;
  $("#wordmark").style.transform = `translateY(${(1 - w) * 18}px)`;
  ktAnim($("#ktEnd"), t, T.word + 0.6, null, { stagger: 0.05, dur: 0.6, blur: 0 });
  const p = mv(t, T.pill, 0.6, EMPH);
  $("#pill").style.opacity = p; $("#pill").style.transform = `translateY(${(1 - p) * 12}px)`;
  const n = Math.floor(P(t, T.pill + 0.3, T.pill + 1.5) * cmd.length);
  $("#cmd").innerHTML = cmd.slice(0, n) + `<span class="caret" style="width:11px;opacity:${t > T.pill + 0.1 && (n < cmd.length || Math.floor(t * 2.4) % 2 === 0) ? 1 : 0}"></span>`;
});

ready();
