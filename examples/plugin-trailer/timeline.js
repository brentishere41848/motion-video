/* motion-video plugin trailer v5: modern, locked camera, one element that changes shape.
   input -> frame -> storyboard -> timeline -> app -> progress bar -> logo.
   Every move is a state change with emphasized easing, followed by stillness.
   Music: Scott Buckley, "Aphelion" (CC BY 4.0), one continuous excerpt from 6:15.71.
   Bars at 0.025 + 3n s; crescendo 33.0 / 33.75 / 34.51; big hit 35.28. */
const BEAT = 0.7495, BAR = 2.998, B = (n) => 0.025 + n * BAR;
await loadMusic();
const T = cues({ frame: B(1), board: B(2), track: B(3), app: B(5), bar: B(7), c1: 33.0, c2: 33.75, c3: 34.51, mark: 35.28, mark2: 36.01, word: 36.4, end: 38.6, END: 43 });
Grid.bpm = 80.05; Grid.offset = 0.025;
setDuration(T.END, 0.5, 1.6);
// no flashes: a modern, flat look
setMood(() => { Mood.light = 0; Mood.grain = 0; Mood.vignette = 0; });

/* easing (bezier, STD, EMPH, ACC, mv) and morph helpers (R, lerpR, path, setR) come from engine.js */

const PILL = R(460, 490, 1000, 100, 50), FRAME = R(560, 190, 800, 450, 20), AREA = R(160, 150, 1600, 600, 20);
const cell = (i) => R(160 + (i % 3) * 540, 150 + Math.floor(i / 3) * 310, 520, 290, 16);
const beatsW = [1, 2, 1, 1, 2, 1], TRACK_X = 160, TRACK_Y = 430, TRACK_H = 170, PX_BEAT = 200;
const clip = (i) => { const x = TRACK_X + beatsW.slice(0, i).reduce((a, b) => a + b, 0) * PX_BEAT; return R(x + 4, TRACK_Y, beatsW[i] * PX_BEAT - 8, TRACK_H, 12); };
const BIG = R(880, 150, 880, 780, 20), PBAR = R(660, 620, 600, 8, 4);
const PLAYHEAD = R(656 + 44, 209 + 342 - 44 - 12, 230, 12, 2);

/* ---------- the panels (live content) ---------- */
const CAST = { Mia: ["MC", "#a8437a"], Sam: ["SO", "#c0662e"], Noor: ["NH", "#6b4bb8"], Alex: ["AR", "#4058d6"], You: ["JR", "#2a7f86"] };
const SCRIPT = [[0.6, "Mia", "who's hosting this time?"], [1.6, "Sam", "I can do saturday"], [2.8, "Noor", "bringing the board games"], [9.7, "Alex", "lounge at 8, then food?"], [11.3, "You", "see you there"], [12.5, "Mia", "perfect, I'll make the playlist"]];
const LABELS = ["01 · Title", "02 · App", "03 · Data", "04 · Logo", "05 · Music", "06 · End"];
const panels = LABELS.map((lbl, i) => {
  const el = document.createElement("div");
  el.className = "box";
  if (i === 1) {
    el.innerHTML = `<div class="chat"><div class="side"><div style="display:flex;gap:8px;align-items:center;margin:0 6px 10px"><div style="width:18px;height:18px;border-radius:5px;background:var(--accent)"></div><b style="font-size:14px">Lumen</b></div>
      <div class="ch"># general</div><div class="ch on"># weekend-plans</div><div class="ch"># photos</div><div class="ch"># recipes</div></div>
      <div class="main"><div class="head"># weekend-plans</div>${SCRIPT.map(([, w, txt]) => `<div class="msg"><div class="av" style="background:${CAST[w][1]}">${CAST[w][0]}</div><div><b>${w}</b><small>9:1${SCRIPT.findIndex((s) => s[2] === txt)} PM</small><p>${txt}</p></div></div>`).join("")}<div class="input"><span class="inp"></span></div></div></div>`;
  } else {
    const content = [
      `<div style="position:absolute;left:44px;top:70px;font-size:62px;font-weight:700;letter-spacing:-.04em;line-height:1.02">${["Every", "plan", "starts", "here."].map((w, k) => `<span style="display:inline-block;overflow:hidden;vertical-align:top"><span class="kw" style="display:inline-block;${k === 3 ? "color:var(--accent)" : ""}">${w}&nbsp;</span></span>${k === 1 ? "<br>" : ""}`).join("")}</div>`,
      "",
      `<div style="position:absolute;left:44px;right:44px;bottom:46px;height:170px;display:flex;align-items:flex-end;gap:16px">${[0.45, 0.7, 0.55, 0.9, 0.62, 0.8, 1].map((h, k) => `<div class="vb" data-h="${h}" style="flex:1;border-radius:6px 6px 2px 2px;background:${k === 6 ? "var(--accent)" : "#2c2e33"};height:0"></div>`).join("")}</div>`,
      `<svg style="position:absolute;left:190px;top:56px" width="140" height="140" viewBox="0 0 110 110"><circle class="larc" cx="55" cy="55" r="38" fill="none" stroke="#f2f3f5" stroke-width="11" stroke-linecap="round" pathLength="1" transform="rotate(-90 55 55)"/><circle class="ld" cx="55" cy="55" r="10" fill="var(--accent)"/></svg><div class="lname" style="position:absolute;left:0;right:0;top:206px;text-align:center;font-size:40px;font-weight:700;letter-spacing:-.04em">Lumen</div>`,
      `<svg class="mw" style="position:absolute;left:40px;top:70px" width="440" height="150"></svg>`,
      `<div style="position:absolute;left:0;right:0;top:96px;text-align:center;font-size:46px;font-weight:700;letter-spacing:-.04em">March 3, 2027</div><div class="mono" style="position:absolute;left:0;right:0;top:162px;text-align:center;font-size:14px;letter-spacing:.3em;color:var(--muted)">LUMEN.APP</div>`,
    ][i];
    el.innerHTML = `<div class="inner">${content}</div>`;
  }
  el.insertAdjacentHTML("beforeend", `<div class="lbl plbl" style="position:absolute;left:16px;top:14px;font-size:11px">${lbl}</div>`);
  $("#panels").appendChild(el);
  return el;
});
const mw = panels[4].querySelector(".mw");
mw.innerHTML = Array.from({ length: 44 }, (_, k) => `<rect x="${k * 10}" y="70" width="5" height="10" rx="2.5" fill="var(--accent)"/>`).join("");
const mwBars = [...mw.querySelectorAll("rect")];

function drawPanel(i, t, s, rect) {
  const el = panels[i];
  if (i !== 1) {
    const sc = Math.min(rect.w / 520, rect.h / 290), inner = el.querySelector(".inner");
    inner.style.transform = `translate(${(rect.w - 520 * sc) / 2}px, ${(rect.h - 290 * sc) / 2}px) scale(${sc})`;
  }
  if (i === 0) el.querySelectorAll(".kw").forEach((w, k) => { w.style.transform = `translateY(${(1 - mv(s, 0.2 + k * 0.12, 0.6, EMPH)) * 105}%)`; });
  if (i === 2) el.querySelectorAll(".vb").forEach((b, k) => { b.style.height = `${Number(b.dataset.h) * 100 * mv(s, 0.3 + k * 0.08, 0.7, EMPH)}%`; });
  if (i === 3) { el.querySelector(".larc").setAttribute("stroke-dasharray", `${mv(s, 0.2, 0.9, EMPH)} 1`); const d = mv(s, 0.8, 0.5, EMPH); el.querySelector(".ld").style.transform = `scale(${d})`; el.querySelector(".ld").style.transformOrigin = "55px 55px"; el.querySelector(".lname").style.clipPath = `inset(0 ${(1 - mv(s, 0.9, 0.6, EMPH)) * 100}% 0 0)`; }
  if (i === 4) mwBars.forEach((b, k) => { const h = 8 + Math.abs(Math.sin(t * 2.6 + k * 0.55) * Math.cos(t * 1.1 + k * 0.21)) * 130; b.setAttribute("height", h); b.setAttribute("y", 75 - h / 2); }); // lint-ok: an audio level meter, driven by t
  if (i === 1) {
    const main = el.querySelector(".main"), H = rect.h, msgs = [...el.querySelectorAll(".msg")];
    const shown = SCRIPT.filter(([a]) => s >= a).length, lastAt = shown ? SCRIPT[shown - 1][0] : 0, e = mv(s, lastAt, 0.5, EMPH);
    msgs.forEach((m, k) => {
      if (k >= shown) { m.style.display = "none"; return; }
      m.style.display = "flex";
      m.style.top = H - 128 - (shown - 1 - k) * 58 + (1 - e) * 58 + "px";
      m.style.opacity = k === shown - 1 ? e : (H - 128 - (shown - 1 - k) * 58 < 50 ? 0 : 1);
    });
    const draft = "see you there", n = Math.floor(P(s, 10.4, 11.1) * draft.length);
    el.querySelector(".inp").innerHTML = s > 10.3 && s < 11.3 ? draft.slice(0, n) + `<span style="display:inline-block;width:2px;height:17px;background:var(--accent);vertical-align:middle;margin-left:1px"></span>` : `<span style="color:#5b5f68">Message #weekend-plans</span>`;
    el.querySelector(".side").style.display = rect.w > 360 ? "block" : "none";
    main.style.display = "block";
  }
}

/* ---------- the waveform under the timeline (shaped by the real music energy) ---------- */
const analysis = await (await fetch("audio/analysis.json")).json();
const en = analysis.energyPerHalfSecond, emax = Math.max(...en), wr = rng(4);
const NW = 160;
$("#wave").innerHTML = Array.from({ length: NW }, (_, k) => {
  const tt = T.track + (k / NW) * (T.app - T.track), i0 = Math.floor(tt / 0.5), f = tt / 0.5 - i0;
  const e = ((en[i0] ?? 0) * (1 - f) + (en[i0 + 1] ?? 0) * f) / emax;
  const h = 4 + e * 70 * (0.55 + 0.45 * wr());
  return `<rect x="${k * 10}" y="${45 - h / 2}" width="5" height="${h}" rx="2.5" fill="#2c2e33"/>`;
}).join("") + `<rect id="wph" x="0" y="-8" width="2" height="106" fill="var(--accent)"/>`;
const waveRects = [...$("#wave").querySelectorAll("rect:not(#wph)")];

/* ---------- headlines ---------- */
const HEADS = [
  [T.frame + 0.35, T.board - 0.45, "From one sentence to a *film.*"],
  [T.board + 0.35, T.track - 0.45, "A storyboard, *written for you.*"],
  [T.track + 0.35, T.app - 0.45, "Cut to the music. *On every bar.*"],
  [T.bar + 0.45, 27.0 - 0.45, "Every frame, *computed.*"],
  [27.0 + 0.35, T.c1 - 0.3, "Rendered in *seconds.*"],
];
const heads = HEADS.map(([a, b, txt]) => { const el = $("#H").cloneNode(); el.removeAttribute("id"); $("#L-main").appendChild(el); kt(el, txt); return [el, a, b]; });
kt($("#H2"), "Real UI.\nRebuilt in *code.*");

/* ---------- counter (rolling digits) ---------- */


/* ===================== the main scene ===================== */
const prompt = "Make a 40-second trailer for Lumen.";
const F = $("#F");
scene("L-main", 0, T.END + 1, (t) => {
  // 1. input field -> frame -> storyboard area
  const fr = path(t, [[0, PILL], [T.frame, FRAME, 0.7, EMPH], [T.board, AREA, 0.6, STD]]);
  setR(F, fr);
  F.style.opacity = mv(t, 0.2, 0.6) * (1 - mv(t, T.board + 0.25, 0.4));
  F.style.transform = `translateY(${(1 - mv(t, 0.2, 0.7, EMPH)) * 16}px)`;
  const n = Math.floor(P(t, 0.55, 2.3) * prompt.length);
  $("#Ftext").innerHTML = prompt.slice(0, n) + `<span class="caret" style="opacity:${n < prompt.length || Math.floor(t * 2.4) % 2 === 0 ? 1 : 0}"></span>`;
  $("#Ftext").style.opacity = 1 - mv(t, T.frame - 0.05, 0.2);
  $("#Fsend").style.opacity = 1 - mv(t, T.frame - 0.05, 0.2);
  $("#Fsend").style.transform = `scale(${1 - 0.08 * hit(t, 2.75, 12)})`;
  $("#Fsend").style.background = t > 2.6 ? "#ffcc7a" : "";
  $("#Fsize").style.opacity = mv(t, T.frame + 0.5, 0.5) * (1 - mv(t, T.board - 0.2, 0.2));
  $("#Flabel").style.opacity = mv(t, 0.3, 0.6) * (1 - mv(t, T.frame - 0.2, 0.3));

  // 2-5. panels: storyboard cells -> timeline clips -> (the app) -> progress bar -> playhead of the mark
  const s = t - (T.board + 0.1);
  panels.forEach((el, i) => {
    const steps = [[0, cell(i)], [T.track + i * 0.04, clip(i), 0.7, STD]];
    if (i === 1) steps.push([T.app, BIG, 0.75, EMPH], [T.bar, PBAR, 0.75, STD], [T.mark, PLAYHEAD, 0.7, EMPH]);
    const r = path(t, steps);
    let op = mv(t, T.board + 0.12 + i * 0.05, 0.5);
    let dy = (1 - mv(t, T.board + 0.12 + i * 0.05, 0.6, EMPH)) * 20;
    if (i !== 1) { const ex = mv(t, T.app - 0.1 + i * 0.03, 0.5, ACC); op *= 1 - ex; dy += ex * 60; }
    el.style.display = t < T.board || op <= 0.001 ? "none" : "block";
    setR(el, r);
    el.style.opacity = op;
    el.style.transform = `translateY(${dy}px)`;
    // inside the timeline: the clip lights up when the playhead crosses its start (on the beat)
    const clipStart = T.track + beatsW.slice(0, i).reduce((a, b) => a + b, 0) * BEAT;
    const lit = t >= T.track + 0.7 && t < T.app ? hit(t, clipStart + 0.75 * 0, 3) * (t >= clipStart ? 1 : 0) : 0;
    el.style.borderColor = lit > 0.02 ? `rgba(242,179,91,${0.25 + 0.75 * lit})` : "";
    el.querySelector(".plbl").style.opacity = i === 1 && t >= T.app ? 1 - mv(t, T.app, 0.3) : 1;
    // the app folds into a progress bar: content out, amber fill in
    if (i === 1) {
      const fold = mv(t, T.bar - 0.05, 0.3);
      el.querySelector(".chat").style.opacity = 1 - fold;
      el.style.background = fold > 0 ? `rgba(17,18,20,${1 - fold})` : "";
      if (t >= T.bar) {
        el.style.borderColor = "transparent";
        const prog = mv(t, T.bar + 0.5, T.c1 - 0.4 - (T.bar + 0.5), bezier(0.4, 0, 0.2, 1));
        el.style.background = t >= T.mark ? "var(--accent)" : `linear-gradient(90deg, var(--accent) ${prog * 100}%, #24262b ${prog * 100}%)`;
      }
    }
    drawPanel(i, t, i === 1 ? s : Math.max(0, s - (i === 1 ? 0 : 0)), r);
  });

  // the waveform and playhead of the timeline
  const wOn = mv(t, T.track + 0.3, 0.5) * (1 - mv(t, T.app - 0.1, 0.35, ACC));
  $("#wave").style.opacity = wOn;
  $("#wave").style.display = wOn > 0.001 ? "block" : "none";
  const ph = clamp((t - T.track) / (T.app - T.track));
  $("#wph").setAttribute("x", ph * 1600);
  waveRects.forEach((rc, k) => rc.setAttribute("fill", k / NW <= ph ? "#f2b35b" : "#2c2e33"));

  // headlines
  heads.forEach(([el, a, b]) => ktAnim(el, t, a, b, { stagger: 0.04, dur: 0.6, blur: 0 }));
  ktAnim($("#H2"), t, T.app + 0.4, T.bar - 0.45, { stagger: 0.05, dur: 0.7, blur: 0 });
  $("#H2sub").style.opacity = mv(t, T.app + 0.9, 0.5) * (1 - mv(t, T.bar - 0.5, 0.3));

  // counter
  const cv = 2580 * mv(t, T.bar + 0.5, T.c1 - 0.4 - (T.bar + 0.5), bezier(0.4, 0, 0.2, 1));
  $("#counter").textContent = Math.round(cv).toLocaleString("en-US");
  const cOn = mv(t, T.bar + 0.35, 0.6, EMPH) * (1 - mv(t, T.mark - 0.25, 0.3, ACC));
  $("#counter").style.opacity = cOn; $("#counter").style.transform = `translateY(${(1 - mv(t, T.bar + 0.35, 0.6, EMPH)) * 30}px)`;
  $("#counterLbl").style.opacity = cOn;
  [T.c1, T.c2, T.c3].forEach((h, k) => {
    const el = $("#ch" + k), a = mv(t, h, 0.35, EMPH);
    el.style.opacity = a * (1 - mv(t, T.mark - 0.25, 0.3, ACC));
    el.style.transform = `scale(${lerp(1.18, 1, a)})`;
  });
  $("#chips").style.display = t >= T.c1 - 0.1 ? "flex" : "none";

  // the mark: the white frame draws around the amber playhead
  const m = mv(t, T.mark + 0.05, 0.75, EMPH);
  $("#markFrame").style.display = t >= T.mark ? "block" : "none";
  $("#markFrame").style.clipPath = `inset(${(1 - m) * 50}% ${(1 - m) * 50}%)`;
  $("#markFrame").style.opacity = m > 0 ? 1 : 0;
});

/* ===================== end card ===================== */
kt($("#ktEnd"), "Say what you want. *Watch it move.*");
const cmd = "install motion-video@motion-video";
scene("L-end", T.mark, T.END + 1, (t) => {
  const w = mv(t, T.word, 0.8, EMPH);
  $("#wordmark").style.clipPath = `inset(-10% ${(1 - w) * 50}% -10% ${(1 - w) * 50}%)`;
  $("#wordmark").style.transform = `translateY(${(1 - w) * 18}px)`;
  const k = mv(t, T.word + 0.7, 0.6) * (1 - mv(t, T.end + 0.5, 0.4));
  $("#kickEnd").style.opacity = k;
  ktAnim($("#ktEnd"), t, T.end + 1.0, null, { stagger: 0.05, dur: 0.6, blur: 0 });
  const p = mv(t, T.end + 1.8, 0.6, EMPH);
  $("#pill").style.opacity = p; $("#pill").style.transform = `translateY(${(1 - p) * 12}px)`;
  const n = Math.floor(P(t, T.end + 2.1, T.end + 3.3) * cmd.length);
  $("#cmd").innerHTML = cmd.slice(0, n) + `<span class="caret" style="width:11px;opacity:${t > T.end + 1.9 && (n < cmd.length || Math.floor(t * 2.4) % 2 === 0) ? 1 : 0}"></span>`;
});

ready();
