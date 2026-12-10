/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — instruments.js
   DVM, analog current meter, 3-state logic probe, oscilloscope,
   speaker tone. Driven from the main animation loop.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const { EL, ELS, clamp, state, segSVG, on, emit } = window.EBAUB;

  const REF = {"P_5V":+5,"P_5V2":+5,"P_GND":0,"P_GND2":0,"P_N5":-5,"FF_GND":0,"FF_VCC":5};

  /* ═════════ DVM ═════════ */
  let dvmCache = "";
  function dvmText() {
    if (!state.power) return "----";
    const vp = window.SIM.valOf("DVM_P");
    const vn = window.SIM.valOf("DVM_N");
    const rp = REF["DVM_P"] !== undefined ? REF["DVM_P"] : null;
    if (vp === null || vn === null) return "----";
    const reading = vp - vn;
    const rng = state.dvmRange;             // 0:200m 1:2V 2:20V 3:200V
    let t;
    if (rng === 0) {
      t = reading.toFixed(1) + "m";
    } else {
      const dec = rng === 1 ? 3 : rng === 2 ? 2 : 1;
      t = Math.abs(reading) < 0.0005 ? (0).toFixed(dec) : reading.toFixed(dec);
      if (t[0] === "-") t = "-" + t.slice(1);
    }
    return t;
  }
  function paintDVM() {
    const t = dvmText();
    if (t === dvmCache) return;
    dvmCache = t;
    const scr = EL("#dvmScreen");
    if (!scr) return;
    const rangeLabels = ["200m", "2V", "20V", "200V"];
    scr.innerHTML = `<span class="lcd-range">${rangeLabels[state.dvmRange]}</span>` +
      `<span class="lcd-tag">DC</span>` +
      segSVG(t, { h: 48, on: "#8dffb0", off: "rgba(141,255,176,.06)" });
  }

  /* ═════════ current meter ═════════ */
  let meterVal = 0, meterTarget = 0, meterAngle = -52;
  function meterDirection() {
    // interpret the most recent IC power draw / FG output
    const fg = window.SIM.fgNow;
    if (!state.power) return 0;
    if (fg !== null && fg !== undefined) {
      // count ICs with power
      let draw = 0;
      for (const part of state.parts) {
        if (["7400", "7408", "7432", "7486", "7404"].includes(part.type)) draw += 8;
        else if (part.type === "7474") draw += 12;
      }
      if (draw > 0) return draw;
      return Math.abs(fg - 2.5) * 1.6;
    }
    return 2;
  }
  function tickMeter() {
    meterTarget = meterDirection();
    meterVal += (meterTarget - meterVal) * 0.06;
    const t = clamp(meterVal / 14, 0, 1);       // 0..10 mA scale
    const ang = -52 + t * 104;
    const g = EL("#needleG");
    if (g) g.setAttribute("transform", `rotate(${ang.toFixed(2)} 100 150)`);
  }
  function paintGaugeTicks() {
    const g = EL("#gaugeTicks");
    if (!g) return;
    let s = "";
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const a = (-52 + t * 104) * Math.PI / 180;
      const cx = 100, cy = 150, R1 = 108, R2 = 98;
      const x1 = cx + R1 * Math.sin(a), y1 = cy - R1 * Math.cos(a);
      const x2 = cx + R2 * Math.sin(a), y2 = cy - R2 * Math.cos(a);
      s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke-width="${i % 2 ? 1 : 1.8}"/>`;
      const R3 = 84;
      const xt = cx + R3 * Math.sin(a), yt = cy - R3 * Math.cos(a);
      s += `<text x="${xt.toFixed(1)}" y="${(yt + 3).toFixed(1)}" text-anchor="middle" font-size="${i === 10 ? 9 : 8}" font-weight="${i % 2 ? 400 : 600}">${i % 2 === 0 ? i : ""}</text>`;
      // minor ticks
      if (i < 10) {
        const tm = (i + 0.5) / 10, am = (-52 + tm * 104) * Math.PI / 180;
        const xm1 = cx + 108 * Math.sin(am), ym1 = cy - 108 * Math.cos(am);
        const xm2 = cx + 103 * Math.sin(am), ym2 = cy - 103 * Math.cos(am);
        s += `<line x1="${xm1.toFixed(1)}" y1="${ym1.toFixed(1)}" x2="${xm2.toFixed(1)}" y2="${ym2.toFixed(1)}" stroke-width=".8"/>`;
      }
    }
    g.innerHTML = s;
  }

  /* ═════════ logic probe ═════════ */
  let probeCache = { txt: "", cls: "" };
  function paintProbe() {
    if (!state.power) {
      EL("#pbHigh").classList.remove("on");
      EL("#pbLow").classList.remove("on");
      EL("#pbBad").classList.remove("on");
      if (probeCache.txt !== "8") { EL("#probeDigit").innerHTML = segSVG("8", { h: 54, on: "#ff8f6a", off: "rgba(255,143,106,.06)" }); probeCache = { txt: "8", cls: "" }; }
      return;
    }
    const rec = window.SIM.netOfNode("PROBE_IN");
    let level, txt, hi = false, lo = false, bad = false;
    if (!rec || rec.value === null || rec.value === undefined) {
      level = "float"; txt = "F"; bad = true;
    } else if (rec.conflict) {
      level = "bad"; txt = "!"; bad = true;
    } else if (rec.value >= 2.0) {
      level = "hi"; txt = "H"; hi = true;
    } else if (rec.value <= 0.8) {
      level = "lo"; txt = "L"; lo = true;
    } else {
      level = "mid"; txt = "—"; bad = true;
    }
    EL("#pbHigh").classList.toggle("on", hi);
    EL("#pbLow").classList.toggle("on", lo);
    EL("#pbBad").classList.toggle("on", bad);
    if (probeCache.txt !== txt) {
      const col = hi ? "#8dffb0" : lo ? "#ff8f6a" : "#f5e19a";
      const off = hi ? "rgba(141,255,176,.07)" : lo ? "rgba(255,143,106,.07)" : "rgba(245,225,154,.07)";
      EL("#probeDigit").innerHTML = segSVG(txt, { h: 54, on: col, off });
      probeCache.txt = txt;
    }
  }

  /* ═════════ speaker ═════════ */
  let spkCache = 0, spkLast = -9;
  function paintSpeaker() {
    const a = window.SIM.valOf("SPK_P"), b = window.SIM.valOf("SPK_N");
    const now = performance.now() / 1000;
    let hz = 0;
    if (state.power && a !== null && b !== null) {
      const dif = Math.abs(a - b);
      if (dif >= 1.6) {
        spkLast = now;                       // a fast square wave is only HIGH on some frames — keep "active" for a moment
        hz = 220 + dif * 90;
        const net = window.SIM.netOfNode("SPK_P");
        if (net && net.members.some((m) => m === "FG_OUT" || m === "FG_SINE" || m === "FG_TRI")) {
          hz = clamp(window.EBAUB.RANGES[state.range] * (state.fine || 1), 100, 4000);   // pitch follows the generator
        }
      }
    }
    const onNow = state.power && now - spkLast < 0.2;
    if (onNow && hz === 0) hz = spkCache || 440;
    if (onNow !== !!spkCache || (onNow && hz && Math.abs(hz - spkCache) > 30)) {
      spkCache = onNow ? hz : 0;
      window.EBAUB.tone(hz, onNow, 0.024);
      const w = EL("#spkWave");
      if (w) w.classList.toggle("on", onNow);
    }
    return onNow;
  }

  /* ═════════ oscilloscope ═════════ */
  const SCOPE = {
    chA: null, chB: null, tb: 0.02, paused: false,
    hist: [], maxLen: 900, lastT: 0, cv: null, ctx: null, dpr: 1
  };

  function scopeNets() {
    if (!window.SIM) return [];
    const seen = new Map();
    const list = [];
    const push = (node, label) => {
      if (!seen.has(node)) { seen.set(node, 1); list.push({ node, label }); }
    };
    push("P_VCC", "+VCC rail");
    push("P_5V", "+5V rail");
    push("P_GND", "GND rail");
    push("P_N5", "−5V rail");
    push("FG_OUT", "Function generator (square)");
    push("FG_SINE", "Function generator (sine)");
    push("FG_TRI", "Function generator (triangle)");
    push("PULSE0", "Pulse switch 0");
    push("PULSE1", "Pulse switch 1");
    push("LEVEL0", "Level switch 0");
    push("LEVEL1", "Level switch 1");
    for (let i = 0; i < 8; i++) push(`SW${i}`, `Data switch ${i}`);
    push("PROBE_IN", "Logic probe");
    push("DVM_P", "DVM +");
    push("SPK_P", "Speaker +");
    push("f0_Q", "FF1 Q");
    push("f1_Q", "FF2 Q");
    for (const part of state.parts) {
      const def = window.SIM.IC_DEFS[part.type];
      if (!def) continue;
      if (def.kind === "gates") for (const g of window.SIM.QUAD_PINOUT) push(window.SIM.legNode(part, g.Y), `${def.name} G${g.g} out`);
      if (def.kind === "not") for (const g of window.SIM.HEX_PINOUT) push(window.SIM.legNode(part, g.A), `${def.name} in ${g.g}`);
      if (def.kind === "ff") for (const p of window.SIM.FF_PINOUT) push(window.SIM.legNode(part, p.Q), `${def.name} Q${p.g}`);
    }
    return list;
  }

  function fillScopeSelect() {
    const a = EL("#scopeA"), b = EL("#scopeB");
    if (!a || !b) return;
    const nets = scopeNets();
    const opts = nets.map((n) => `<option value="${n.node}">${n.label}</option>`).join("");
    const curA = a.value || "P_VCC", curB = b.value || "P_GND";
    a.innerHTML = `<option value="">— none —</option>` + opts;
    b.innerHTML = `<option value="">— none —</option>` + opts;
    a.value = nets.some((n) => n.node === curA) ? curA : "P_VCC";
    b.value = nets.some((n) => n.node === curB) ? curB : "FG_OUT";
    SCOPE.chA = a.value || null;
    SCOPE.chB = b.value || null;
  }

  function initScope() {
    SCOPE.cv = EL("#scopeCanvas");
    if (!SCOPE.cv) return;
    SCOPE.ctx = SCOPE.cv.getContext("2d");
    fillScopeSelect();
    EL("#scopeA").addEventListener("change", (e) => { SCOPE.chA = e.target.value || null; SCOPE.hist = []; });
    EL("#scopeB").addEventListener("change", (e) => { SCOPE.chB = e.target.value || null; SCOPE.hist = []; });
    EL("#scopeTB").addEventListener("change", (e) => { SCOPE.tb = parseFloat(e.target.value); SCOPE.hist = []; });
    EL("#scopePause").addEventListener("click", (e) => {
      SCOPE.paused = !SCOPE.paused;
      e.target.textContent = SCOPE.paused ? "▶ Resume" : "⏸ Pause";
    });
    window.EBAUB.on("parts", () => setTimeout(fillScopeSelect, 60));
  }

  /* The scope keeps (time, value) samples, so the horizontal axis is real time.
     Function-generator signals are pure functions of time, so we can sample them
     as finely as the time base needs (even at 100 kHz); other nets are sampled once per frame. */
  const FG_WAVE = { FG_SINE: 0, FG_OUT: 1, FG_TRI: 2 };
  function scopeSample(tSec) {
    if (SCOPE.paused) return;
    const win = SCOPE.tb * 10;
    const t0 = SCOPE.lastT || tSec - 0.016;
    const gap = clamp(tSec - t0, 0, 0.1);
    const fine = (node) => FG_WAVE[node] !== undefined && window.SIM.fgSample && window.SIM.valOf(node) !== null;
    const fa = SCOPE.chA && fine(SCOPE.chA), fb = SCOPE.chB && fine(SCOPE.chB);
    const a = SCOPE.chA ? window.SIM.valOf(SCOPE.chA) : null;
    const b = SCOPE.chB ? window.SIM.valOf(SCOPE.chB) : null;
    if (fa || fb) {
      const n = clamp(Math.ceil(gap / (win / 500)), 1, 700);      // ≈ 500 points across the screen
      for (let k = 1; k <= n; k++) {
        const t = t0 + (gap * k) / n;
        SCOPE.hist.push({
          t,
          a: fa ? window.SIM.fgSample(t, FG_WAVE[SCOPE.chA]) : a,
          b: fb ? window.SIM.fgSample(t, FG_WAVE[SCOPE.chB]) : b
        });
      }
    } else if (tSec - SCOPE.lastT > 0.008) {
      SCOPE.hist.push({ t: tSec, a, b });
    } else return;
    SCOPE.lastT = tSec;
    const keep = Math.max(win * 1.15, 0.3), cut = tSec - keep;
    let drop = 0;
    while (drop < SCOPE.hist.length && SCOPE.hist[drop].t < cut) drop++;
    if (drop) SCOPE.hist.splice(0, drop);
    if (SCOPE.hist.length > 8000) SCOPE.hist.splice(0, SCOPE.hist.length - 8000);
  }

  function drawScope() {
    const cv = SCOPE.cv, ctx = SCOPE.ctx;
    if (!cv || !ctx) return;
    const rect = cv.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(rect.width * dpr) || cv.height !== Math.round(rect.height * dpr)) {
      cv.width = Math.round(rect.width * dpr);
      cv.height = Math.round(rect.height * dpr);
    }
    const w = cv.width, h = cv.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // grid
    ctx.fillStyle = "#06080a";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(120,160,140,.09)";
    ctx.lineWidth = 1;
    const gs = 24 * dpr;
    for (let x = 0; x < w; x += gs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += gs) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    // center axis
    ctx.strokeStyle = "rgba(120,160,140,.2)";
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

    const now = SCOPE.paused && SCOPE.hist.length ? SCOPE.hist[SCOPE.hist.length - 1].t : performance.now() / 1000;
    const win = SCOPE.tb * 10;
    const drawTrace = (key, color, yOffset, amplify) => {
      const hist = SCOPE.hist;
      if (!hist.length) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8 * dpr;
      ctx.shadowColor = color;
      ctx.shadowBlur = 8 * dpr;
      ctx.beginPath();
      let started = false;
      const n = hist.length;
      for (let i = 0; i < n; i++) {
        const v = hist[i][key];
        if (v === null || v === undefined) { started = false; continue; }
        const y = h / 2 + yOffset - (v / 5) * (h / 2.4) * amplify;
        const x = ((hist[i].t - (now - win)) / win) * w;
        if (x < -2) continue;
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    };
    drawTrace("a", "#7dffa6", -18 * dpr, 1);
    drawTrace("b", "#ffb45e", 18 * dpr, 1);

    // time/div label
    ctx.fillStyle = "rgba(180,200,190,.65)";
    ctx.font = `${10 * dpr}px Inter, sans-serif`;
    ctx.fillText(`${SCOPE.tb >= 0.1 ? (SCOPE.tb * 1000).toFixed(0) + " ms" : SCOPE.tb >= 0.001 ? (SCOPE.tb * 1000).toFixed(0) + " ms" : (SCOPE.tb * 1e6).toFixed(0) + " µs"}/div · ${SCOPE.paused ? "PAUSED" : "RUN"}`, 8 * dpr, 12 * dpr);
    // legend
    ctx.fillStyle = "#7dffa6"; ctx.fillText("CH A " + (EL("#scopeA").selectedOptions[0] ? EL("#scopeA").selectedOptions[0].text : "—"), 8 * dpr, h - 18 * dpr);
    ctx.fillStyle = "#ffb45e"; ctx.fillText("CH B " + (EL("#scopeB").selectedOptions[0] ? EL("#scopeB").selectedOptions[0].text : "—"), 8 * dpr, h - 5 * dpr);
  }

  /* ═════════ LED8 / FF leds / board LED from nets ═════════ */
  function paintBoardLeds() {
    for (let i = 0; i < 8; i++) {
      const el = EL("#led8_" + i);
      if (!el) continue;
      const v = window.SIM.valOf("LED" + i);
      const on = state.power && v !== null && v >= 2.0;
      el.classList.toggle("on", on);
      state.led8[i] = on ? 1 : 0;
    }
    for (const key of ["f0", "f1"]) {
      const el = EL("#" + key + "_led");
      if (!el) continue;
      el.classList.toggle("on", state.power && !!state.ffs[key].q);
    }
  }

  /* ═════════ panel guide highlights ═════════ */
  function initGuide() {
    EL("#guideB") && EL("#guideB").addEventListener("click", () => {
      const on = EL("#guideB").classList.toggle("on");
      document.body.classList.toggle("show-guide", on);
      if (on) window.EBAUB.toast("Guide mode — Module-গুলোতে সোনালি ড্যাশ-লাইন দেখা যাবে · Guide ট্যাব থেকে সেকশন বেছে নাও", "good", 2600);
    });
  }

  function init() {
    paintGaugeTicks();
    initScope();
    initGuide();
    window.EBAUB.on("simTick", () => {
      paintDVM();
      paintProbe();
      paintBoardLeds();
      paintSpeaker();
      tickMeter();
      scopeSample(performance.now() / 1000);
      drawScope();
    });
    window.EBAUB.on("power", () => {
      if (!state.power) window.EBAUB.tone(0, false);
      dvmCache = "";
    });
    window.INSTR = { paintDVM, paintProbe, paintBoardLeds, drawScope, scopeNets, fillScopeSelect, tickMeter };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
