/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — board.js
   Builds the live parts of the SB-700 panel (breadboard, DB25
   sockets, switches, knobs) and keeps the pin registry.

   World coordinates = the reference photo (1522 × 1351 px).
   Breadboard holes have a known geometry, so their positions are
   computed (never measured) — wires and ICs can never drift.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const { EL, ELS, clamp, state, segSVG, on, emit, blip, audioOn, toast } = window.EBAUB;

  /* ───────────── pin registry ───────────── */
  const PIN = { byId: new Map(), byNode: new Map(), ids: [] };
  let pinSeq = 1;

  function registerPin(el, node, label, fixedXY) {
    if (el.dataset.pinId) return el.dataset.pinId;
    const id = "p" + (pinSeq++).toString(36);
    el.dataset.pinId = id;
    el.setAttribute("data-node", node);
    const rec = { id, el, node, label: label || "", x: 0, y: 0, fixed: !!fixedXY };
    if (fixedXY) { rec.x = fixedXY.x; rec.y = fixedXY.y; }
    PIN.byId.set(id, rec);
    if (!PIN.byNode.has(node)) PIN.byNode.set(node, []);
    PIN.byNode.get(node).push(id);
    PIN.ids.push(id);
    return id;
  }

  function boardBox() {
    const board = EL("#board");
    const b = board.getBoundingClientRect();
    const W = board.offsetWidth || 1522;
    return { x: b.left, y: b.top, w: b.width, h: b.height, scale: (b.width / W) || 1 };
  }

  /* measure only the pins that are not geometry-fixed (module sockets, IC legs) */
  function relayoutPins() {
    const bb = boardBox();
    for (const id of PIN.ids) {
      const r = PIN.byId.get(id);
      if (r.fixed) continue;
      const rc = r.el.getBoundingClientRect();
      r.x = (rc.left + rc.width / 2 - bb.x) / bb.scale;
      r.y = (rc.top + rc.height / 2 - bb.y) / bb.scale;
    }
    emit("geom");
  }

  /* spatial hash for snapping a dragged wire to the nearest pin */
  const GRID = 40;
  let hash = new Map();
  function rebuildHash() {
    hash = new Map();
    for (const id of PIN.ids) {
      const p = PIN.byId.get(id);
      const k = ((p.x / GRID) | 0) + ":" + ((p.y / GRID) | 0);
      if (!hash.has(k)) hash.set(k, []);
      hash.get(k).push(id);
    }
  }
  function nearestPin(x, y, maxD = 22) {
    const gx = (x / GRID) | 0, gy = (y / GRID) | 0;
    let best = null, bd = maxD * maxD;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const arr = hash.get((gx + dx) + ":" + (gy + dy));
      if (!arr) continue;
      for (const id of arr) {
        const p = PIN.byId.get(id);
        const d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d < bd) { bd = d; best = p; }
      }
    }
    return best;
  }

  /* ───────────── breadboard geometry ───────────── */
  const BB = {
    cols: 60, units: 3, rowsPerHalf: 5,
    P: 10.5,                    // hole pitch (px)
    X0: 40,                     // x of column 0 inside the breadboard svg
    ORG: { x: 417, y: 378 },    // svg origin on the board
    W: 698, H: 632,
    STRIP_H: 34, GAP: 2, PAD: 6, MARGIN: 21
  };
  BB.BH = BB.MARGIN * 2 + 11 * BB.P;                 // block height
  BB.stripY = []; BB.blockY = [];
  (function layout() {
    let y = BB.PAD;
    for (let s = 0; s < 4; s++) {
      BB.stripY[s] = y; y += BB.STRIP_H + BB.GAP;
      if (s < 3) { BB.blockY[s] = y; y += BB.BH + BB.GAP; }
    }
  })();
  const holeLocal = (u, c, half, row) => ({
    x: BB.X0 + c * BB.P,
    y: BB.blockY[u] + BB.MARGIN + ((half ? 7 : 0) + row) * BB.P
  });
  function holeXY(u, c, half, row) {
    const l = holeLocal(u, c, half, row);
    return { x: BB.ORG.x + l.x, y: BB.ORG.y + l.y };
  }
  /* world point → nearest (unit, column, half) or null */
  function snap(wx, wy) {
    const x = wx - BB.ORG.x, y = wy - BB.ORG.y;
    for (let u = 0; u < BB.units; u++) {
      const top = BB.blockY[u];
      if (y < top - 8 || y > top + BB.BH + 8) continue;
      const mid = top + BB.MARGIN + 5.5 * BB.P;
      const c = clamp(Math.round((x - BB.X0) / BB.P), 0, BB.cols - 1);
      if (x < BB.X0 - 14 || x > BB.X0 + (BB.cols - 1) * BB.P + 14) return null;
      const half = y < mid ? 0 : 1;
      const rowTop = top + BB.MARGIN + (half ? 7 : 0) * BB.P;
      return { u, c, half, row: clamp(Math.round((y - rowTop) / BB.P), 0, 4) };
    }
    return null;
  }

  function buildBreadboard() {
    const host = EL("#bbHost");
    const P = BB.P, U = BB.cols;
    let s = `<svg viewBox="0 0 ${BB.W} ${BB.H}" aria-label="Breadboard, 3 blocks × 60 columns">`;
    s += `<defs><linearGradient id="bbbody" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f6f5f0"/><stop offset="1" stop-color="#e4e2d9"/></linearGradient></defs>`;
    s += `<rect x="0.5" y="0.5" width="${BB.W - 1}" height="${BB.H - 1}" rx="10" fill="url(#bbbody)" stroke="#aeaca0"/>`;
    s += `<rect x="3" y="3" width="${BB.W - 6}" height="${BB.H - 6}" rx="8" fill="none" stroke="#ffffff" stroke-opacity=".75" stroke-width="1"/>`;

    const letters = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
    const holes = [];
    const sq = [];                       // decorative square sockets (one path for all → cheap)
    const addSq = (x, y) => sq.push([x, y]);
    /* blocks */
    for (let u = 0; u < BB.units; u++) {
      const by = BB.blockY[u];
      // centre groove
      const gTop = by + BB.MARGIN + 4 * P + P * 0.85;
      s += `<rect x="20" y="${gTop}" width="${BB.W - 40}" height="${P * 1.3}" rx="2.5" fill="#d3d1c6" stroke="#bdbbaf" stroke-width=".7"/>`;
      s += `<rect x="21" y="${gTop + 1}" width="${BB.W - 42}" height="2" rx="1" fill="#a9a79b" opacity=".55"/>`;
      s += `<line x1="22" y1="${gTop + P * 0.65 + .6}" x2="${BB.W - 22}" y2="${gTop + P * 0.65 + .6}" stroke="#c4c2b6" stroke-width=".6" stroke-dasharray="1.2 3"/>`;
      // column numbers
      for (let c = 0; c < U; c++) {
        if (c !== 0 && (c + 1) % 5 !== 0) continue;
        const x = BB.X0 + c * P;
        s += `<text x="${x}" y="${by + 12}" text-anchor="middle" font-size="6.5" fill="#8d8a7e">${c + 1}</text>`;
        s += `<text x="${x}" y="${by + BB.BH - 6}" text-anchor="middle" font-size="6.5" fill="#8d8a7e">${c + 1}</text>`;
      }
      // row letters
      for (let r = 0; r < 10; r++) {
        const half = r < 5 ? 0 : 1, row = r % 5;
        const y = holeLocal(u, 0, half, row).y + 2.4;
        s += `<text x="21" y="${y}" text-anchor="middle" font-size="7" fill="#8d8a7e">${letters[r]}</text>`;
        s += `<text x="${BB.W - 21}" y="${y}" text-anchor="middle" font-size="7" fill="#8d8a7e">${letters[r]}</text>`;
      }
      // holes
      for (let c = 0; c < U; c++) {
        for (let half = 0; half < 2; half++) {
          for (let row = 0; row < 5; row++) {
            const l = holeLocal(u, c, half, row);
            addSq(l.x, l.y);
            holes.push(`<circle class="hole bbh" cx="${l.x}" cy="${l.y}" r="2.7" data-node="bb${u}c${c}${half}" data-pin="${u}.${c}.${half}.${row}"/>`);
          }
        }
      }
    }
    /* power rail strips (4): each has a + line and a − line */
    for (let st = 0; st < 4; st++) {
      const y0 = BB.stripY[st];
      s += `<line x1="24" y1="${y0 + 4}" x2="${BB.W - 24}" y2="${y0 + 4}" stroke="#d96a6a" stroke-width="1.1" opacity=".7"/>`;
      s += `<line x1="24" y1="${y0 + BB.STRIP_H - 4}" x2="${BB.W - 24}" y2="${y0 + BB.STRIP_H - 4}" stroke="#4f86c6" stroke-width="1.1" opacity=".75"/>`;
      s += `<text x="13" y="${y0 + 15}" text-anchor="middle" font-size="11" font-weight="700" fill="#c0392b">+</text>`;
      s += `<text x="13" y="${y0 + 27}" text-anchor="middle" font-size="11" font-weight="700" fill="#2471a3">−</text>`;
      s += `<text x="${BB.W - 13}" y="${y0 + 15}" text-anchor="middle" font-size="11" font-weight="700" fill="#c0392b">+</text>`;
      s += `<text x="${BB.W - 13}" y="${y0 + 27}" text-anchor="middle" font-size="11" font-weight="700" fill="#2471a3">−</text>`;
      const rows = [["+", y0 + 12], ["−", y0 + 22.5]];
      for (const [sign, y] of rows) {
        const node = `bbR${st}${sign === "+" ? "p" : "m"}`;
        let k = 0;
        for (let g = 0; g < 10; g++) for (let i = 0; i < 5; i++, k++) {
          const x = BB.X0 + (g * 6 + i + 0.5) * P;
          addSq(x, y);
          holes.push(`<circle class="hole bbh" cx="${x}" cy="${y}" r="2.7" data-node="${node}" data-pin="R${st}${sign}${k}"/>`);
        }
      }
    }
    // sockets: light bevel (bottom-right), dark square, tiny metal glint — three paths in total
    const path = (dx, dy, w, h) => sq.map(([x, y]) => `M${(x - w / 2 + dx).toFixed(2)} ${(y - h / 2 + dy).toFixed(2)}h${w}v${h}h${-w}z`).join("");
    s += `<path d="${path(0.55, 0.65, 4.2, 4.2)}" fill="#ffffff" opacity=".95"/>`;
    s += `<path d="${path(-0.2, -0.25, 4.1, 4.1)}" fill="#b9b6aa" opacity=".75"/>`;
    s += `<path d="${path(0, 0, 3.7, 3.7)}" fill="#1c1d21"/>`;
    s += `<path d="${path(0, 0.9, 2.2, 1.1)}" fill="#8a8d95" opacity=".55"/>`;
    s += holes.join("");
    s += `</svg>`;
    host.innerHTML = s;

    // register: positions are exact, so mark them fixed (no measuring)
    ELS(".bbh", host).forEach((el) => {
      const cx = +el.getAttribute("cx"), cy = +el.getAttribute("cy");
      registerPin(el, el.dataset.node, "", { x: BB.ORG.x + cx, y: BB.ORG.y + cy });
    });

    /* TinkerCAD-style hover: light up everything that is connected to the hole */
    let lit = [];
    const clearLit = () => { lit.forEach((e) => e.classList.remove("hl")); lit = []; };
    host.addEventListener("pointerover", (e) => {
      const t = e.target;
      if (!t.classList || !t.classList.contains("bbh")) return;
      clearLit();
      const ids = PIN.byNode.get(t.dataset.node) || [];
      for (const id of ids) { const el = PIN.byId.get(id).el; if (el.classList.contains("bbh")) { el.classList.add("hl"); lit.push(el); } }
    });
    host.addEventListener("pointerleave", clearLit);
  }

  /* ───────────── DB25 sockets (A / B) ───────────── */
  function buildDB(svgEl, prefix, label) {
    let s = `<path d="M4 6 H192 L180 52 H16 Z" fill="#08080a" stroke="#d9c43c" stroke-width="1.6" stroke-linejoin="round"/>`;
    const nTop = 13, nBot = 12, x0 = 20, span = 156, pitch = span / 12;
    let n = 1;
    for (let i = 0; i < nTop; i++, n++) {
      s += `<circle class="hole dbh" cx="${x0 + i * pitch}" cy="19" r="3.6" fill="#000" stroke="#8d8d93" stroke-width="1.4" data-node="${prefix}${n}" data-pin="${n}"/>`;
    }
    for (let i = 0; i < nBot; i++, n++) {
      s += `<circle class="hole dbh" cx="${x0 + (i + 0.5) * pitch}" cy="38" r="3.6" fill="#000" stroke="#8d8d93" stroke-width="1.4" data-node="${prefix}${n}" data-pin="${n}"/>`;
    }
    s += `<text x="4" y="30" font-size="8" font-weight="700" fill="#d9c43c" font-family="Arial">1</text>`;
    s += `<text x="186" y="17" font-size="8" font-weight="700" fill="#d9c43c" font-family="Arial" text-anchor="end">13</text>`;
    s += `<text x="26" y="49" font-size="8" font-weight="700" fill="#d9c43c" font-family="Arial">14</text>`;
    s += `<text x="170" y="49" font-size="8" font-weight="700" fill="#d9c43c" font-family="Arial" text-anchor="end">25</text>`;
    s += `<text x="98" y="63" font-size="10" font-weight="700" fill="#d9c43c" font-family="Arial" text-anchor="middle">${label}</text>`;
    svgEl.innerHTML = s;
    ELS(".dbh", svgEl).forEach((el) => registerPin(el, el.dataset.node, el.dataset.pin));
  }

  /* ───────────── data switches ───────────── */
  function dataValue() { return state.data.reduce((v, b, i) => v | (b << i), 0); }
  function paintDataBar() {
    const v = dataValue();
    const bin = EL("#dataBin"), dec = EL("#dataDec");
    if (bin) bin.textContent = v.toString(2).padStart(8, "0").replace(/(\d{4})(\d{4})/, "$1 $2");
    if (dec) dec.textContent = v;
    for (let i = 0; i < 8; i++) {
      const el = EL("#dsw" + i);
      if (!el) continue;
      el.setAttribute("aria-checked", state.data[i] ? "true" : "false");
      el.title = `Data switch ${i} = ${state.data[i]} (Shift+${i})`;
    }
    [0, 1].forEach((i) => {
      const el = EL("#lvl" + i);
      if (el) { el.setAttribute("aria-checked", state.level[i] ? "true" : "false"); el.title = `Level switch ${i} = ${state.level[i] ? "−5V" : "+5V"}`; }
    });
  }
  function setData(i, v, quiet) {
    state.data[i] = v ? 1 : 0;
    const el = EL("#dsw" + i);
    if (el) { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
    if (!quiet) blip(state.data[i] ? 760 : 420, 40, 0.03);
    paintDataBar();
    emit("change");
  }
  function setDataValue(val) {
    for (let i = 0; i < 8; i++) state.data[i] = (val >> i) & 1;
    paintDataBar(); blip(600, 40, 0.03); emit("change");
  }
  function initDataSwitches() {
    ELS(".bat[data-i]").forEach((el) => {
      const i = +el.dataset.i;
      const flip = () => setData(i, !state.data[i]);
      el.addEventListener("click", flip);
      el.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); } });
    });
    const inc = EL("#dataInc"), clr = EL("#dataClr"), all = EL("#dataAll");
    if (inc) inc.addEventListener("click", () => setDataValue((dataValue() + 1) & 255));
    if (clr) clr.addEventListener("click", () => setDataValue(0));
    if (all) all.addEventListener("click", () => setDataValue(255));
    on("change", paintDataBar);
    paintDataBar();
  }

  /* ───────────── knobs ───────────── */
  function initKnobs() {
    ELS(".knob").forEach((k) => {
      const isSteps = k.dataset.steps !== undefined;
      if (k.dataset.cls) k.classList.add(k.dataset.cls);
      const min = isSteps ? 0 : parseFloat(k.dataset.min);
      const max = isSteps ? +k.dataset.steps - 1 : parseFloat(k.dataset.max);
      let val = parseFloat(k.dataset.val);
      const paint = () => {
        const t = (val - min) / (max - min || 1);
        k.style.setProperty("--ang", (-135 + t * 270) + "deg");
        k.dataset.val = val;
        k.setAttribute("aria-valuenow", val);
        emit("knob:" + k.id, val);
      };
      const setVal = (v, silent) => {
        v = clamp(v, min, max);
        if (!isSteps) v = Math.round(v * 10) / 10;
        if (v === val) { paint(); return; }
        val = v; paint();
        if (!silent) blip(520 + val * 20, 25, 0.02);
      };
      k._setVal = setVal;
      let drag = null;
      k.addEventListener("pointerdown", (e) => {
        e.preventDefault(); e.stopPropagation();
        k.setPointerCapture(e.pointerId);
        k.classList.add("dragging");
        drag = { y: e.clientY, v: val };
      });
      k.addEventListener("pointermove", (e) => {
        if (!drag) return;
        const dy = drag.y - e.clientY;
        const sc = window.EBAUB.boardBox().scale || 1;
        let nv = drag.v + (dy / (140 * sc)) * (max - min);
        if (isSteps) nv = Math.round(nv);
        setVal(nv);
      });
      const end = () => { drag = null; k.classList.remove("dragging"); };
      k.addEventListener("pointerup", end);
      k.addEventListener("pointercancel", end);
      k.addEventListener("wheel", (e) => {
        e.preventDefault(); e.stopPropagation();
        const step = isSteps ? 1 : (max - min) / 20;
        setVal(val + (e.deltaY < 0 ? step : -step));
      }, { passive: false });
      k.addEventListener("keydown", (e) => {
        const step = isSteps ? 1 : (max - min) / 25;
        if (e.key === "ArrowUp" || e.key === "ArrowRight") { e.preventDefault(); setVal(val + step); }
        if (e.key === "ArrowDown" || e.key === "ArrowLeft") { e.preventDefault(); setVal(val - step); }
        if (e.key === "Home") { e.preventDefault(); setVal(min); }
        if (e.key === "End") { e.preventDefault(); setVal(max); }
        if (isSteps && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setVal(val >= max ? min : val + 1); }
      });
      if (isSteps) k.addEventListener("dblclick", () => setVal(val >= max ? min : val + 1));
      paint();
    });

    const fmtF = (f) => f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 1 : 2) + " kHz" : f.toFixed(f >= 100 ? 0 : 1) + " Hz";
    const fgText = () => {
      state.fine = 1 + 9 * (state.fineKnob || 0) / 100;
      const f = window.EBAUB.RANGES[state.range] * state.fine;
      const el = EL("#fgFreq"); if (el) el.textContent = fmtF(f);
    };
    on("knob:knobVA", (v) => { state.vAdj = v; EL("#valVA").textContent = "+" + v.toFixed(1) + "V"; emit("change"); });
    on("knob:knobVN", (v) => { state.vNeg = v; EL("#valVN").textContent = (v < 0 ? "−" : "+") + Math.abs(v).toFixed(1) + "V"; emit("change"); });
    on("knob:knobWave", (v) => { state.fineKnob = v; fgText(); emit("change"); });
    on("knob:knobRange", (v) => { state.range = Math.round(v); fgText(); emit("change"); });
    on("knob:knobAmp", (v) => { state.amp = v; emit("change"); });
    on("knob:knobDvm", (v) => {
      state.dvmRange = Math.round(v);
      ELS(".dvm-mode").forEach((s, i) => s.classList.toggle("on", i === state.dvmRange));
      emit("change");
    });
  }

  /* ───────────── power / level / pulse ───────────── */
  function initSwitches() {
    const rocker = EL("#pwrSwitch");
    const setPower = (on_) => {
      state.power = on_;
      rocker.setAttribute("aria-checked", on_ ? "true" : "false");
      document.body.classList.toggle("powered", on_);
      EL("#chipPower").classList.toggle("on", on_);
      EL("#ledPwr").classList.toggle("on", on_);
      ["#indV1", "#indV2", "#indV3", "#indV4"].forEach((q) => EL(q).classList.toggle("on", on_));
      if (on_ && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) audioOn();
      emit("power", on_);
      emit("change");
    };
    window.EBAUB.setPower = setPower;
    rocker.addEventListener("click", () => { setPower(!state.power); blip(state.power ? 900 : 300, 70, 0.05); });
    rocker.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setPower(!state.power); } });

    ELS("#lvl0,#lvl1").forEach((el, i) => {
      const flip = () => { state.level[i] = state.level[i] ? 0 : 1; paintDataBar(); blip(state.level[i] ? 660 : 430, 45, 0.03); emit("change"); };
      el.addEventListener("click", flip);
      el.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); } });
    });

    const pulse = (i, down) => {
      const el = EL("#pulse" + i);
      if (down && state.pulse[i]) return;
      if (!down && !state.pulse[i]) return;
      state.pulse[i] = down ? 1 : 0;
      el.classList.toggle("down", !!down);
      if (down) { blip(900, 30, 0.03); emit("pulse", i); }
      emit("change");
    };
    window.EBAUB.pulse = pulse;
    ELS("#pulse0,#pulse1").forEach((el, i) => {
      el.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); pulse(i, true); });
      el.addEventListener("pointerup", () => pulse(i, false));
      el.addEventListener("pointercancel", () => pulse(i, false));
      el.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); pulse(i, true); } });
      el.addEventListener("keyup", () => pulse(i, false));
    });

    /* keyboard shortcuts: P power · Shift+0…7 data · Shift+8/9 level · Z/X pulse */
    const typing = () => /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
    window.addEventListener("keydown", (e) => {
      if (typing() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.shiftKey && /^Digit[0-7]$/.test(e.code)) { e.preventDefault(); setData(+e.code.slice(5), !state.data[+e.code.slice(5)]); return; }
      if (e.shiftKey && (e.code === "Digit8" || e.code === "Digit9")) {
        const i = e.code === "Digit8" ? 0 : 1; state.level[i] = state.level[i] ? 0 : 1; paintDataBar(); emit("change"); return;
      }
      if (e.shiftKey) return;
      if (e.key === "p" || e.key === "P") setPower(!state.power);
      if ((e.key === "z" || e.key === "Z") && !e.repeat) pulse(0, true);
      if ((e.key === "x" || e.key === "X") && !e.repeat) pulse(1, true);
    });
    window.addEventListener("keyup", (e) => {
      if (e.key === "z" || e.key === "Z") pulse(0, false);
      if (e.key === "x" || e.key === "X") pulse(1, false);
    });
  }


  /* ───────────── hover labels on every pin / hole (TinkerCAD style) ───────────── */
  const LETTERS = "ABCDEFGHIJ";
  const FF_WORDS = { CLR: "clear (active LOW)", PRE: "preset (active LOW)", D: "data input", CLK: "clock (rising edge)", Q: "output Q", "Q̄": "output Q̅", GND: "ground", VCC: "+5 V" };
  function moduleTip(rec) {
    const n = rec.node, lab = rec.label || "";
    let m;
    const T = (text, role, sub) => ({ text, role, sub: sub || "" });
    if (n === "P_5V") return T("+5 V supply", "vcc");
    if (n === "P_GND") return T("Ground (0 V)", "gnd");
    if (n === "P_N5") return T("−5 V supply", "vcc");
    if (n === "P_VCC") return T("+V adjustable", "vcc", "0 … +5 V (knob)");
    if (n === "P_VEE") return T("−V adjustable", "vcc", "0 … −5 V (knob)");
    if ((m = /^SW(\d)$/.exec(n))) return T("Data switch " + m[1], "out", "output: 1 when switch is up");
    if ((m = /^LED(\d)$/.exec(n))) return T("LED " + m[1] + " input", "in", "lights when HIGH");
    if ((m = /^LEVEL(\d)$/.exec(n))) return T("Level switch " + m[1], "out", "+5 V up / −5 V down");
    if ((m = /^PULSE(\d)$/.exec(n))) return T("Pulse switch " + m[1], "out", "HIGH while pressed");
    if (n === "FG_SINE") return T("Function generator · sine", "out");
    if (n === "FG_TRI") return T("Function generator · triangle", "out");
    if (n === "FG_OUT") return T("Function generator · square", "out", "TTL 0 / 5 V");
    if (n === "FG_GND") return T("Function generator ground", "gnd");
    if (n === "PROBE_IN") return T("Logic probe input", "in");
    if (n === "PROBE_GND") return T("Logic probe ground", "gnd");
    if (n === "DVM_P") return T("DVM + (measure here)", "in");
    if (n === "DVM_N") return T("DVM − (ground)", "gnd");
    if (n === "SPK_P") return T("Speaker +", "in");
    if (n === "SPK_N") return T("Speaker −", "gnd");
    if (n === "MTR_P") return T("Current meter +", "in");
    if (n === "MTR_N") return T("Current meter −", "gnd");
    if ((m = /^IO(\d)$/.test(n) && /^IO(\d)/.exec(n))) return T("I/O connector " + m[1], "in", "hole, red jack and BNC are the same point");
    if ((m = /^DB([AB])(\d+)$/.exec(n))) return T("DB25 " + m[1] + " · pin " + m[2], "in");
    if (n === "FF_VCC") return T("Flip-flop power (VCC)", "vcc");
    if (n === "FF_GND") return T("Flip-flop ground (GND)", "gnd");
    if ((m = /^f(\d)_(CLR|D|CLK|PRE|Q|QN)$/.exec(n))) {
      const k = m[2] === "QN" ? "Q̄" : m[2];
      return T(`Flip-flop ${+m[1] + 1} · ${k}`, k === "Q" || k === "Q̄" ? "out" : "in", FF_WORDS[k] || "");
    }
    if (n.startsWith("bbR")) {
      const st = n[3], sign = n[4] === "p" ? "+" : "−";
      return T(`Power rail ${sign}`, sign === "+" ? "vcc" : "gnd", `strip ${+st + 1} · the whole strip is joined`);
    }
    m = /^(\d+)\.(\d+)\.(\d)\.(\d)$/.exec(rec.el.dataset.pin || "");
    if (m) return T(`Hole ${LETTERS[+m[3] * 5 + +m[4]]}${+m[2] + 1}`, "in", `block ${+m[1] + 1} · column ${+m[2] + 1} is joined (5 holes)`);
    return T(lab || n, "in");
  }
  const TIP_COL = { in: "#4aa3ff", out: "#3ddc84", vcc: "#ff6b5e", gnd: "#b9bec8", en: "#f5c542", nc: "#6a6d75" };
  function initTips() {
    const tip = document.createElement("div");
    tip.id = "pinTip";
    document.body.appendChild(tip);
    let cur = null;
    const show = (e) => {
      const el = e.target.closest ? e.target.closest("[data-pin-id]") : null;
      if (!el) { if (cur) { tip.classList.remove("on"); cur = null; } return; }
      if (cur !== el) {
        cur = el;
        const rec = PIN.byId.get(el.dataset.pinId);
        if (!rec) return;
        const t = rec.tip && typeof rec.tip === "object" ? rec.tip : moduleTip(rec);
        tip.innerHTML = `<i style="background:${TIP_COL[t.role] || "#4aa3ff"}"></i><b>${t.text}</b>${t.sub ? `<small>${t.sub}</small>` : ""}`;
        tip.classList.add("on");
      }
      const w = tip.offsetWidth || 120;
      const x = Math.min(e.clientX + 16, window.innerWidth - w - 8);
      tip.style.left = x + "px"; tip.style.top = (e.clientY + 18) + "px";
    };
    const board = EL("#board");
    board.addEventListener("pointermove", show);
    board.addEventListener("pointerover", show);
    board.addEventListener("pointerleave", () => { tip.classList.remove("on"); cur = null; });
    board.addEventListener("pointerdown", (e) => { if (e.target.closest && e.target.closest(".knob,.bat,.pbtn")) { tip.classList.remove("on"); cur = null; } });
  }

  /* ───────────── init ───────────── */
  function init() {
    buildBreadboard();
    buildDB(EL("#dbA"), "DBA", "A");
    buildDB(EL("#dbB"), "DBB", "B");
    ELS("#board .pin[data-node]").forEach((el) => registerPin(el, el.dataset.node, el.dataset.pin || ""));
    EL("#dvmGhost").innerHTML = segSVG("8888", { h: 48, on: "rgba(141,255,176,.075)", off: "rgba(141,255,176,.045)", glow: false });
    initKnobs();
    initSwitches();
    initTips();
    initDataSwitches();
    EL("#probeDigit").innerHTML = segSVG("8", { h: 54, on: "#ff8f6a", off: "rgba(255,143,106,.06)" });

    window.EBAUB.PIN = PIN;
    window.EBAUB.BB = BB;
    window.EBAUB.holeXY = holeXY;
    window.EBAUB.snapBB = snap;
    window.EBAUB.relayoutPins = relayoutPins;
    window.EBAUB.nearestPin = nearestPin;
    window.EBAUB.boardBox = boardBox;
    window.EBAUB.rebuildHash = rebuildHash;
    window.EBAUB.setData = setData;
    window.EBAUB.paintDataBar = paintDataBar;
    window.EBAUB.registerPin = registerPin;

    const doLayout = () => { relayoutPins(); rebuildHash(); };
    window.addEventListener("resize", () => setTimeout(doLayout, 80));
    doLayout();
    setTimeout(doLayout, 150);
    emit("boardReady");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
