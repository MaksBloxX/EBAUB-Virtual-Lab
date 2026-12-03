/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — board.js
   Builds the SB-700 panel: breadboard, DB25s, LEDs, switches,
   flip-flops, knobs. Maintains the pin registry (screen → node map).
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const { EL, ELS, clamp, state, WAVE_GLYPH, segSVG, on, emit, blip, audioOn, toast } = window.EBAUB;

  /* ───────────── pin registry ───────────── */
  const PIN = {
    byId: new Map(),      // pinId → {id, el, node, label, x, y}
    byNode: new Map(),    // node → [pinId...]
    ids: [],
    layoutStamp: 0
  };
  let pinSeq = 1;

  function registerPin(el, node, label) {
    if (el.dataset.pinId) return el.dataset.pinId;
    const id = "p" + (pinSeq++).toString(36);
    el.dataset.pinId = id;
    el.setAttribute("data-node", node);
    const rec = { id, el, node, label: label || "", x: 0, y: 0 };
    PIN.byId.set(id, rec);
    if (!PIN.byNode.has(node)) PIN.byNode.set(node, []);
    PIN.byNode.get(node).push(id);
    PIN.ids.push(id);
    return id;
  }

  function boardBox() {
    const b = EL("#board").getBoundingClientRect();
    return { x: b.left, y: b.top, w: b.width, h: b.height, scale: b.width / 1400 || 1 };
  }

  function relayoutPins() {
    const bb = boardBox();
    for (const id of PIN.ids) {
      const r = PIN.byId.get(id);
      const rc = r.el.getBoundingClientRect();
      r.x = (rc.left + rc.width / 2 - bb.x) / bb.scale;
      r.y = (rc.top + rc.height / 2 - bb.y) / bb.scale;
    }
    PIN.layoutStamp = performance.now();
    emit("geom");
  }

  /* spatial hash for snap */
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

  /* ───────────── breadboard ───────────── */
  const BB = { units: 3, cols: 63, rowsPerHalf: 5 };
  function buildBreadboard() {
    const host = EL("#bbHost");
    const W = 656, U = BB.cols, R = BB.rowsPerHalf;
    const marginX = 14, holeGap = 9.6, rowGap = 8.2;
    const unitW = (U - 1) * holeGap;
    const halfH = (R - 1) * rowGap;
    const inner = halfH * 2 + 26;           // centre channel
    const railsH = 30;                       // rails block per unit
    const unitH = railsH * 2 + inner + 32;
    const H = unitH * BB.units + 8;
    let s = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-label="Breadboard">`;
    s += `<defs>
      <linearGradient id="bbbody" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f7f4ec"/><stop offset="1" stop-color="#e6e1d4"/>
      </linearGradient>
      <radialGradient id="hole" cx=".38" cy=".34" r=".8">
        <stop offset="0" stop-color="#2f3136"/><stop offset=".5" stop-color="#101114"/><stop offset="1" stop-color="#000"/>
      </radialGradient>
    </defs>`;

    for (let u = 0; u < BB.units; u++) {
      const oy = u * unitH + 4;
      const bx = (W - unitW - marginX * 2) / 2 + marginX;
      // body
      s += `<rect x="3" y="${oy}" width="${W - 6}" height="${unitH - 8}" rx="9" fill="url(#bbbody)" stroke="#cdc6b4" stroke-width="1.2"/>`;
      // faint separation shadow between units
      if (u > 0) s += `<rect x="3" y="${oy - 4}" width="${W - 6}" height="4" fill="#000" opacity=".25"/>`;

      const gridTop = oy + railsH + 8;
      const gridBot = gridTop + inner + 10;
      const chTop = gridTop + halfH + 9;

      // rails
      const railY1 = oy + railsH / 2 + 2, railY2 = oy + unitH - 8 - railsH / 2;
      const drawRail = (y, sign, nodeA, nodeB) => {
        const col = sign === "+" ? "#c0392b" : "#2471a3";
        s += `<line x1="${bx}" y1="${y}" x2="${bx + unitW}" y2="${y}" stroke="${col}" stroke-width="2" opacity=".55"/>`;
        for (let i = 0; i < U; i++) {
          const x = bx + i * holeGap;
          const n = i < U / 2 ? nodeA : nodeB;
          s += `<circle class="hole bb-hole" cx="${x}" cy="${y}" r="2.6" fill="url(#hole)" data-node="${n}" data-pin="${sign}${i}"/>`;
        }
        s += `<text x="${bx - 8}" y="${y + 3}" font-size="9" font-weight="700" fill="${col}" opacity=".8">${sign}</text>`;
      };
      drawRail(railY1, "+", `bb${u}railT+`, "bb" + u + "railT+");
      drawRail(railY1 + 11, "−", `bb${u}railT-`, `bb${u}railT-`);
      drawRail(railY2 - 11, "+", `bb${u}railB+`, `bb${u}railB+`);
      drawRail(railY2, "−", `bb${u}railB-`, `bb${u}railB-`);

      // column numbers every 5
      for (let c = 4; c < U; c += 5) {
        const x = bx + c * holeGap;
        s += `<text x="${x}" y="${chTop + 3}" text-anchor="middle" font-size="5.5" fill="#8d8776">${c + 1}</text>`;
      }

      // main grid
      for (let c = 0; c < U; c++) {
        const x = bx + c * holeGap;
        for (let half = 0; half < 2; half++) {
          for (let r = 0; r < R; r++) {
            const y = half === 0 ? gridTop + r * rowGap : chTop + 12 + r * rowGap;
            const node = `bb${u}c${c}${half}`;
            s += `<circle class="hole bb-hole" cx="${x}" cy="${y}" r="2.5" fill="url(#hole)" data-node="${node}" data-pin="${u}.${c}.${half}.${r}"/>`;
          }
        }
        // tie-point group outline
        s += `<rect x="${x - 3.4}" y="${gridTop - 3.6}" width="6.8" height="${halfH + 7.2}" rx="2" fill="none" stroke="#b9b2a0" stroke-width=".6" opacity=".5"/>`;
        s += `<rect x="${x - 3.4}" y="${chTop + 8.4}" width="6.8" height="${halfH + 7.2}" rx="2" fill="none" stroke="#b9b2a0" stroke-width=".6" opacity=".5"/>`;
      }
      // centre channel
      s += `<rect x="${bx - 6}" y="${chTop - 1}" width="${unitW + 12}" height="14" rx="2" fill="#d9d3c3" stroke="#c4bda9"/>`;
    }
    s += `</svg>`;
    host.innerHTML = s;
    ELS(".bb-hole", host).forEach((el) => registerPin(el, el.dataset.node, ""));
  }

  /* ───────────── DB25 connectors ───────────── */
  function buildDB(svgEl, prefix, label) {
    const W = 400, H = 96;
    let s = "";
    s += `<defs><linearGradient id="metal${prefix}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d7d9dd"/><stop offset=".45" stop-color="#9fa3ab"/><stop offset="1" stop-color="#5c6069"/>
    </linearGradient></defs>`;
    // shell
    s += `<rect x="10" y="14" width="${W - 20}" height="58" rx="7" fill="url(#metal${prefix})" stroke="#43464d" stroke-width="1.4"/>`;
    s += `<rect x="16" y="20" width="${W - 32}" height="46" rx="4" fill="#14161a" stroke="#2c2f35"/>`;
    // screws
    s += `<g><circle cx="17" cy="43" r="5" fill="#8b8f97" stroke="#3a3d43"/><path d="M14 43h6" stroke="#33363c" stroke-width="1.4"/></g>`;
    s += `<g><circle cx="${W - 17}" cy="43" r="5" fill="#8b8f97" stroke="#3a3d43"/><path d="M${W - 20} 43h6" stroke="#33363c" stroke-width="1.4"/></g>`;
    // sockets rows: top 13 (pins 1..13), bottom 12 (14..25)
    const nTop = 13, nBot = 12, pad = 30, span = W - pad * 2;
    let n = 1;
    for (let i = 0; i < nTop; i++) {
      const x = pad + (span / (nTop - 1)) * i, y = 33;
      s += `<circle class="hole db-hole" cx="${x}" cy="${y}" r="4.4" fill="#0a0b0d" stroke="#3d4149" stroke-width="1" data-node="${prefix}${n}" data-pin="${n}"/>`;
      s += `<text x="${x}" y="${y + 1.6}" text-anchor="middle" font-size="4.4" fill="#6f747d">${n}</text>`;
      n++;
    }
    for (let i = 0; i < nBot; i++) {
      const x = pad + (span / (nBot - 1)) * (i + 0.5), y = 54;
      s += `<circle class="hole db-hole" cx="${x}" cy="${y}" r="4.4" fill="#0a0b0d" stroke="#3d4149" stroke-width="1" data-node="${prefix}${n}" data-pin="${n}"/>`;
      s += `<text x="${x}" y="${y + 1.6}" text-anchor="middle" font-size="4.4" fill="#6f747d">${n}</text>`;
      n++;
    }
    // label A / B
    s += `<text x="${W / 2}" y="88" text-anchor="middle" font-size="10" font-weight="700" letter-spacing="3" fill="#b7b1a1">${label}</text>`;
    svgEl.innerHTML = s;
    ELS(".db-hole", svgEl).forEach((el) => registerPin(el, el.dataset.node, el.dataset.pin));
  }

  /* ───────────── 8-bit LED display ───────────── */
  function buildLED8() {
    const grid = EL("#led8grid");
    let html = "";
    for (let i = 0; i < 8; i++) {
      html += `<div class="led8-cell" title="LED ${7 - i} — wire a signal here">
        <div class="led red" id="led8_${7 - i}"></div>
        <span class="num">${7 - i}</span>
        <i class="pin" data-node="LED${7 - i}" data-pin="L${7 - i}"></i>
      </div>`;
    }
    grid.innerHTML = html;
    ELS(".pin", grid).forEach((el) => registerPin(el, el.dataset.node, el.dataset.pin));
  }

  /* ───────────── data switches ───────────── */
  function buildDataSwitches() {
    const grid = EL("#dataGrid");
    let html = "";
    for (let i = 0; i < 8; i++) {
      html += `<div class="dcell">
        <div class="tgl" id="dsw${i}" role="switch" aria-checked="false" tabindex="0" data-i="${i}" aria-label="Data switch ${i}: চাপলে ০ ও ১ বদলাবে" title="সুইচ ${i}: চাপলে ০ ও ১ বদলাবে"><i></i></div>
        <span class="bit">${i}</span>
        <i class="pin" data-node="SW${i}" data-pin="SW${i}"></i>
      </div>`;
    }
    grid.innerHTML = html;
    ELS(".pin", grid).forEach((el) => registerPin(el, el.dataset.node, el.dataset.pin));
    ELS(".tgl", grid).forEach((el) => {
      const i = +el.dataset.i;
      const flip = () => {
        state.data[i] = state.data[i] ? 0 : 1;
        el.setAttribute("aria-checked", state.data[i] ? "true" : "false");
        blip(state.data[i] ? 760 : 420, 40, 0.03);
        emit("change");
      };
      el.addEventListener("click", flip);
      el.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); } });
    });
  }

  /* ───────────── flip flops ───────────── */
  const FF_SPEC = [
    { key: "f0", label: "FF1" },
    { key: "f1", label: "FF2" }
  ];
  function buildFF() {
    const grid = EL("#ffGrid");
    let html = "";
    FF_SPEC.forEach((f) => {
      html += `<div class="ff-ic">
        <div class="ff-pins top">
          <i class="pin" data-node="${f.key}_CLR" data-pin="CLR"></i>
          <i class="pin" data-node="${f.key}_D" data-pin="D"></i>
          <i class="pin" data-node="${f.key}_CLK" data-pin="CLK"></i>
          <i class="pin" data-node="${f.key}_PRE" data-pin="PRE"></i>
        </div>
        <div class="ff-body"><span class="fflbl">${f.label}</span><div class="led green" id="${f.key}_led"></div></div>
        <div class="ff-pins bot">
          <i class="pin" data-node="${f.key}_Q" data-pin="Q"></i>
          <i class="pin" data-node="${f.key}_QN" data-pin="Q̄"></i>
          <i class="pin" data-node="${f.key}_GND" data-pin="GND"></i>
          <i class="pin" data-node="${f.key}_VCC" data-pin="VCC"></i>
        </div>
      </div>`;
    });
    grid.innerHTML = html;
    ELS(".pin", grid).forEach((el) => {
      const node = el.dataset.node;
      const spec = (node.startsWith("f0") ? FF_SPEC[0] : FF_SPEC[1]);
      if (node.endsWith("_VCC")) return registerPin(el, "FF_VCC", spec.label + " VCC");
      if (node.endsWith("_GND")) return registerPin(el, "FF_GND", spec.label + " GND");
      registerPin(el, node, spec.label + " " + el.dataset.pin);
    });
  }

  /* ───────────── knobs ───────────── */
  function initKnobs() {
    ELS(".knob").forEach((k) => {
      const isSteps = k.dataset.steps !== undefined;
      const min = isSteps ? 0 : parseFloat(k.dataset.min);
      const max = isSteps ? +k.dataset.steps - 1 : parseFloat(k.dataset.max);
      let val = parseFloat(k.dataset.val);
      const wrap = k.closest(".knobwrap");
      if (!wrap.hasAttribute("data-noselect")) wrap.style.userSelect = "none";

      const paint = () => {
        const t = (val - min) / (max - min || 1);
        k.style.setProperty("--ang", (-135 + t * 270) + "deg");
        k.dataset.val = val;
        emit("knob:" + k.id, val);
      };

      const setVal = (v, silent) => {
        v = clamp(v, min, max);
        if (!isSteps) v = Math.round(v * 10) / 10;
        if (v === val) { paint(); return; }
        val = v;
        paint();
        if (!silent) blip(520 + val * 20, 25, 0.02);
      };

      // pointer drag
      let drag = null;
      k.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        k.setPointerCapture(e.pointerId);
        k.classList.add("dragging");
        drag = { y: e.clientY, v: val };
      });
      k.addEventListener("pointermove", (e) => {
        if (!drag) return;
        const dy = drag.y - e.clientY;
        const span = max - min;
        let nv = drag.v + (dy / 140) * span;
        if (isSteps) nv = Math.round(nv);
        setVal(nv);
      });
      const end = () => { drag = null; k.classList.remove("dragging"); };
      k.addEventListener("pointerup", end);
      k.addEventListener("pointercancel", end);
      k.addEventListener("wheel", (e) => {
        e.preventDefault();
        const step = isSteps ? 1 : (max - min) / 20;
        setVal(val + (e.deltaY < 0 ? step : -step));
      }, { passive: false });
      k.addEventListener("keydown", (e) => {
        const step = isSteps ? 1 : 0.2;
        if (e.key === "ArrowUp" || e.key === "ArrowRight") { e.preventDefault(); setVal(val + step); }
        if (e.key === "ArrowDown" || e.key === "ArrowLeft") { e.preventDefault(); setVal(val - step); }
        if (e.key === "Home") { e.preventDefault(); setVal(min); }
        if (e.key === "End") { e.preventDefault(); setVal(max); }
        if (isSteps && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setVal(val >= max ? min : val + 1); }
      });
      if (isSteps) k.addEventListener("dblclick", () => setVal(val >= max ? min : val + 1));
      k.setAttribute("aria-valuenow", val);
      paint();
    });

    /* individual knob handlers */
    on("knob:knobVA", (v) => { state.vAdj = v; EL("#valVA").textContent = "+" + v.toFixed(1) + "V"; emit("change"); });
    on("knob:knobVN", (v) => { state.vNeg = v; EL("#valVN").textContent = (v < 0 ? "−" : "+") + Math.abs(v).toFixed(1) + "V"; emit("change"); });
    on("knob:knobWave", (v) => {
      state.wave = Math.round(v);
      ELS(".wf-legend span").forEach((s, i) => s.classList.toggle("on", i === state.wave));
      EL("#fgWave").textContent = window.EBAUB.WAVES[state.wave];
      emit("change");
    });
    on("knob:knobRange", (v) => {
      state.range = Math.round(v);
      const f = window.EBAUB.RANGES[state.range];
      EL("#fgFreq").textContent = f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 0 : 1) + " kHz" : f + " Hz";
      emit("change");
    });
    on("knob:knobAmp", (v) => { state.amp = v; emit("change"); });
    on("knob:knobDvm", (v) => {
      state.dvmRange = Math.round(v);
      ELS(".dvm-modes span").forEach((s, i) => s.classList.toggle("on", i === state.dvmRange));
      emit("change");
    });
  }

  /* ───────────── master power / toggles / pulses ───────────── */
  function initSwitches() {
    const rocker = EL("#pwrSwitch");
    const setPower = (on) => {
      state.power = on;
      rocker.setAttribute("aria-checked", on ? "true" : "false");
      document.body.classList.toggle("powered", on);
      EL("#chipPower").classList.toggle("on", on);
      EL("#ledPwr").classList.toggle("on", on);
      ["#indV1", "#indV2", "#indV3", "#indV4"].forEach((s) => EL(s).classList.toggle("on", on));
      if (on) audioOn();
      emit("power", on);
      emit("change");
    };
    rocker.addEventListener("click", () => { setPower(!state.power); blip(state.power ? 900 : 300, 70, 0.05); });
    rocker.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setPower(!state.power); } });
    // data-node (level toggles)
    ELS("#lvl0,#lvl1").forEach((el, i) => {
      const flip = () => {
        state.level[i] = state.level[i] ? 0 : 1;
        el.setAttribute("aria-checked", state.level[i] ? "true" : "false");
        blip(state.level[i] ? 660 : 430, 45, 0.03);
        emit("change");
      };
      el.addEventListener("click", flip);
      el.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); } });
    });
    // pulse switches
    ELS("#pulse0,#pulse1").forEach((el, i) => {
      const down = (e) => { e.preventDefault(); state.pulse[i] = 1; el.classList.add("down"); emit("pulse", i); emit("change"); };
      const up = () => { state.pulse[i] = 0; el.classList.remove("down"); emit("change"); };
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointerleave", up);
      el.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") down(e); });
      el.addEventListener("keyup", up);
    });
    window.addEventListener("keydown", (e) => {
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
      if (e.key === "p" || e.key === "P") { setPower(!state.power); }
    });
  }

  /* ───────────── init ───────────── */
  function init() {
    buildBreadboard();
    buildDB(EL("#dbA"), "DBA", "A");
    buildDB(EL("#dbB"), "DBB", "B");
    buildLED8();
    buildDataSwitches();
    buildFF();
    // static pins from markup
    ELS(".pin[data-node]").forEach((el) => registerPin(el, el.dataset.node, el.dataset.pin || ""));
    initKnobs();
    initSwitches();
    // probe digit boot face
    EL("#probeDigit").innerHTML = segSVG("8", { h: 30, on: "#ff8f6a", off: "rgba(255,143,106,.06)" });

    let rt = 0;
    const doLayout = () => {
      clearTimeout(rt);
      rt = setTimeout(() => { relayoutPins(); rebuildHash(); }, 60);
    };
    window.addEventListener("resize", doLayout);
    setTimeout(() => { relayoutPins(); rebuildHash(); }, 120);
    emit("boardReady");

    window.EBAUB.PIN = PIN;
    window.EBAUB.relayoutPins = relayoutPins;
    window.EBAUB.nearestPin = nearestPin;
    window.EBAUB.boardBox = boardBox;
    window.EBAUB.rebuildHash = rebuildHash;
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
