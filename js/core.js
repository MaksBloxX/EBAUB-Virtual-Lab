/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — core.js
   Namespace, state, tiny utils, 7-seg renderer, toast/modal, audio
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  const EL = (s, r = document) => r.querySelector(s);
  const ELS = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ───────────── state ───────────── */
  const state = {
    power: false,
    vAdj: 5.0,          // +VCC knob (0…5)
    vNeg: -5.0,         // −VCC knob (−5…0)
    data: [0, 0, 0, 0, 0, 0, 0, 0],   // DATA switches 0..7
    level: [0, 0],      // LEVEL switches (0 → +5V, 1 → −5V)
    pulse: [0, 0],      // momentary
    wave: 1,            // legacy (all 3 waves are on separate outputs now)
    fine: 1, fineKnob: 0, // frequency multiplier 1…10 and its knob position 0…100
    range: 2,           // 0..4 → 10Hz,100Hz,1kHz,10kHz,100kHz
    amp: 70,            // %
    dvmRange: 2,        // 0:200m 1:2V 2:20V 3:200V
    expId: 1,
    done: {},           // expId → true
    checks: {},         // expId → {predicateKey:true}
    inputs: {},         // expId → {inName: 0|1}
    wires: [],          // [{id,a,b,color}]
    parts: [],          // [{id,type,row}]  (row = top-row on breadboard centre channel)
    led8: [0, 0, 0, 0, 0, 0, 0, 0],
    ffs: { f0: { q: 0, ledOn: false }, f1: { q: 0, ledOn: false } },
    fgHue: 0
  };

  const RANGES = [10, 100, 1000, 10000, 100000];
  const WAVES = ["SINE", "SQUARE", "TRIANGLE", "RAMP"];
  const WAVE_GLYPH = ["∿", "⊓", "⋀", "◿"];

  /* ───────────── wire palette ───────────── */
  const WIRE_COLORS = [            // keys 1–8, same order as the palette on the board
    { n: "Red",    v: "#e74c3c" },
    { n: "Black",  v: "#3b3f46" },
    { n: "Blue",   v: "#2f9be6" },
    { n: "Purple", v: "#9b59b6" },
    { n: "Green",  v: "#2ecc71" },
    { n: "Yellow", v: "#f1c40f" },
    { n: "Orange", v: "#e67e22" },
    { n: "White",  v: "#ecf0f1" }
  ];

  /* ───────────── 7-segment ───────────── */
  // segment map: a b c d e f g
  const SEG_MAP = {
    "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc",
    "5": "afgcd", "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcfgd",
    "-": "g", "H": "febcg", "L": "fed", "F": "afeg", " ": "", "E": "afged",
    "P": "abefg", "_": "d", "A": "abcefg", "b": "fgedc", "d": "bgedc"
  };
  const SEG_COORDS = {
    a: "3,1 45,1 39,7 9,7",
    b: "46,2 46,42 40,37 40,7",
    c: "46,46 46,86 40,80 40,51",
    d: "3,87 45,87 39,81 9,81",
    e: "2,46 2,86 8,80 8,51",
    f: "2,2 2,42 8,37 8,7",
    g: "3,44 45,44 40,49 8,49"
  };

  /**
   * Render one or more seven-segment digits into an SVG string.
   * @param {string} text e.g. "12.3" — '.' sets decimal point
   * @param {object} o {h, on, off, glow, dp, dim}
   */
  function segSVG(text, o = {}) {
    const h = o.h || 46;
    const w = (48 / 92) * h;
    const chars = String(text).split("");
    let x = 0, out = "";
    for (const ch of chars) {
      if (ch === ".") { // decimal point on previous digit
        out += `<circle cx="${x - w * 0.14}" cy="${h * 0.93}" r="${h * 0.075}" fill="${o.on || '#7dffa6'}"/>`;
        continue;
      }
      const map = SEG_MAP[ch] !== undefined ? SEG_MAP[ch] : "";
      let segs = "";
      for (const s of "abcdefg") {
        const lit = map.includes(s);
        const pts = SEG_COORDS[s];
        const fill = lit ? (o.on || "#7dffa6") : (o.off || "rgba(125,255,166,.07)");
        const flt = lit && o.glow !== false ? ` filter="url(#segGlow)"` : "";
        segs += `<polygon points="${pts}" fill="${fill}"${flt}/>`;
      }
      out += `<g transform="translate(${x},0) scale(${h / 92})">${segs}</g>`;
      x += w * 0.86;
    }
    const totalW = Math.max(0, x - w * 0.14);
    const defs = o.glow === false ? "" :
      `<defs><filter id="segGlow" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="${h * 0.04}" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
    return `<svg class="seg-svg" viewBox="0 -1 ${Math.ceil(totalW) + 4} ${h + 8}" style="height:${h}px;overflow:visible">${defs}${out}</svg>`;
  }

  /* ───────────── toast / modal ───────────── */
  let toastTimer = 0;
  function toast(msg, kind = "", ms = 2600) {
    const t = EL("#toast");
    t.textContent = msg;
    t.className = "show " + kind;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.className = ""), ms);
  }
  let lastModalFocus = null;
  function modal(html) {
    lastModalFocus = document.activeElement;
    EL("#modalBody").innerHTML = html;
    EL("#modal").hidden = false;
    const x = EL("#modal .x");
    setTimeout(() => x.focus(), 30);
  }
  function closeModal() {
    EL("#modal").hidden = true;
    if (lastModalFocus && lastModalFocus.focus) lastModalFocus.focus();
  }

  /* ───────────── confetti ───────────── */
  function confetti(n = 90) {
    const colors = ["#f0c94b", "#45c86f", "#4a90e2", "#e74c3c", "#f1c40f", "#ecf0f1"];
    const wrap = document.createElement("div");
    wrap.className = "confetti";
    for (let i = 0; i < n; i++) {
      const b = document.createElement("i");
      b.style.left = Math.random() * 100 + "vw";
      b.style.background = colors[(Math.random() * colors.length) | 0];
      b.style.animationDuration = 1.6 + Math.random() * 1.8 + "s";
      b.style.animationDelay = Math.random() * 0.5 + "s";
      b.style.transform = `rotate(${Math.random() * 360}deg)`;
      if (Math.random() > 0.6) b.style.borderRadius = "50%";
      wrap.appendChild(b);
    }
    document.body.appendChild(wrap);
    setTimeout(() => wrap.remove(), 4200);
  }

  /* ───────────── tiny audio ───────────── */
  let actx = null, toneOsc = null, toneGain = null;
  function audioOn() {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === "suspended") actx.resume();
    return actx;
  }
  function tone(freq, on, vol = 0.03) {
    if (!actx) return;
    if (on) {
      if (!toneOsc) {
        toneOsc = actx.createOscillator();
        toneGain = actx.createGain();
        toneOsc.type = "sine";
        toneOsc.connect(toneGain).connect(actx.destination);
        toneGain.gain.value = 0;
        toneOsc.start();
      }
      toneOsc.frequency.setTargetAtTime(freq, actx.currentTime, 0.02);
      toneGain.gain.setTargetAtTime(vol, actx.currentTime, 0.05);
    } else if (toneGain) {
      toneGain.gain.setTargetAtTime(0, actx.currentTime, 0.05);
    }
  }
  function blip(freq = 720, ms = 60, vol = 0.05) {
    try {
      const a = audioOn();
      const o = a.createOscillator(), g = a.createGain();
      o.frequency.value = freq; o.type = "square";
      g.gain.setValueAtTime(vol, a.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + ms / 1000);
      o.connect(g).connect(a.destination);
      o.start(); o.stop(a.currentTime + ms / 1000 + 0.02);
    } catch (e) { /* ignore */ }
  }

  /* ───────────── ids ───────────── */
  let uidSeq = 1;
  const uid = (p = "x") => `${p}${(uidSeq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

  /* ───────────── event bus ───────────── */
  const bus = {};
  function on(ev, fn) { (bus[ev] = bus[ev] || []).push(fn); }
  function emit(ev, data) { (bus[ev] || []).forEach((f) => { try { f(data); } catch (e) { console.error(e); } }); }

  /* ───────────── expose ───────────── */
  window.EBAUB = {
    EL, ELS, clamp, lerp, state, RANGES, WAVES, WAVE_GLYPH, WIRE_COLORS,
    segSVG, toast, modal, closeModal, confetti, audioOn, tone, blip, uid, on, emit
  };
})();
