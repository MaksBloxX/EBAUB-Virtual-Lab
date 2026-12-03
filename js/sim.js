/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — sim.js
   Circuit solver: union-find nets, source/IC/flip-flop models,
   conflicts, analog values, IC placement on the breadboard.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const { EL, ELS, clamp, state, RANGES, on, emit, toast, uid, segSVG, blip } = window.EBAUB;

  /* ═════════════ 1. IC catalogue ═════════════ */
  const IC_DEFS = {
    "7400": { name: "SN7400", desc: "Quad 2-input NAND", bn: "৪টি NAND গেট", pins: 14, kind: "gates" },
    "7408": { name: "SN7408", desc: "Quad 2-input AND", bn: "৪টি AND গেট", pins: 14, kind: "gates" },
    "7432": { name: "SN7432", desc: "Quad 2-input OR", bn: "৪টি OR গেট", pins: 14, kind: "gates" },
    "7486": { name: "SN7486", desc: "Quad 2-input XOR", bn: "৪টি XOR গেট", pins: 14, kind: "gates" },
    "7404": { name: "SN7404", desc: "Hex inverter (NOT)", bn: "৬টি NOT গেট", pins: 14, kind: "not" },
    "7402": { name: "SN7402", desc: "Quad 2-input NOR", bn: "৪টি NOR গেট", pins: 14, kind: "gates", nor: true },
    "7427": { name: "SN7427", desc: "Triple 3-input NOR", bn: "৩টি ৩-ইনপুট NOR", pins: 14, kind: "nor3" },
    "7400T":{ name: "SN74266", desc: "Quad 2-input XNOR", bn: "৪টি XNOR গেট", pins: 14, kind: "gates", xnor: true },
    "7486N":{ name: "SN7486", desc: "Quad 2-input XOR", bn: "৪টি XOR গেট", pins: 14, kind: "gates" },
    "74151":{ name: "SN74151", desc: "8:1 Multiplexer", bn: "৮-চ্যানেল MUX", pins: 16, kind: "mux81" },
    "74138":{ name: "SN74138", desc: "3:8 Decoder", bn: "৩→৮ ডিকোডার", pins: 16, kind: "dec38" },
    "74157":{ name: "SN74157", desc: "Quad 2:1 Multiplexer", bn: "৪টি 2:1 MUX", pins: 16, kind: "mux21" },
    "7495": { name: "SN7495", desc: "4-bit Shift Register", bn: "৪-বিট শিফট রেজিস্টার", pins: 14, kind: "shift4" },
    "74160":{ name: "SN74160", desc: "Decade Counter", bn: "দশমিক কাউন্টার", pins: 16, kind: "ctr160" },
    "74193":{ name: "SN74193", desc: "4-bit Up/Down Counter", bn: "৪-বিট আপ/ডাউন কাউন্টার", pins: 16, kind: "ctr193" },
    "7483": { name: "SN7483", desc: "4-bit Full Adder", bn: "৪-বিট ফুল অ্যাডার", pins: 16, kind: "adder4" },
    "7485": { name: "SN7485", desc: "4-bit Magnitude Comparator", bn: "৪-বিট তুলনাকারী", pins: 16, kind: "cmp4" },
    "7474": { name: "SN7474", desc: "Dual D Flip-Flop (edge-triggered)", bn: "২টি D ফ্লিপ-ফ্লপ", pins: 14, kind: "ff" }
  };
  const QUAD_PINOUT = [
    { g: 1, A: 1, B: 2, Y: 3 }, { g: 2, A: 4, B: 5, Y: 6 },
    { g: 3, A: 9, B: 10, Y: 8 }, { g: 4, A: 12, B: 13, Y: 11 }
  ];
  const HEX_PINOUT = [
    { g: 1, A: 1, Y: 2 }, { g: 2, A: 3, Y: 4 }, { g: 3, A: 5, Y: 6 },
    { g: 4, A: 9, Y: 8 }, { g: 5, A: 11, Y: 10 }, { g: 6, A: 13, Y: 12 }
  ];
  /* Discrete parts that can be placed on the breadboard */
  const PART_DEFS = {
    "sw":    { name: "SWITCH",  desc: "SPST toggle — click to flip", bn: "সুইচ", pins: 3, cols: 3, kind: "disc", base: 1 },
    "led":   { name: "LED",     desc: "Red LED + built-in 330Ω", bn: "লেড", pins: 2, cols: 2, kind: "disc", dx: -8 },
    "res":   { name: "330Ω",    desc: "Resistor", bn: "রেজিস্টর", pins: 2, cols: 4, kind: "disc" },
    "vcc":   { name: "+5V",     desc: "VCC rail stub", bn: "+৫V", pins: 1, cols: 1, kind: "disc", base: 1 },
    "gnd":   { name: "GND",     desc: "Ground stub", bn: "গ্রাউন্ড", pins: 1, cols: 1, kind: "disc" },
    "seg7":  { name: "7-SEG",   desc: "7-segment display (a…g + dp)", bn: "সেভেন সেগমেন্ট", pins: 8, cols: 8, kind: "seg7" },
    "dipsw": { name: "DIP-4",   desc: "4-bit DIP switch", bn: "ডিপ সুইচ", pins: 4, cols: 4, kind: "disc" }
  };

  // New pinouts (16-pin DIP unless noted)
  const NOR3_PINOUT = [
    { g: 1, A: 2, B: 3, C: 4, Y: 1 }, { g: 2, A: 5, B: 6, C: 7, Y: 9 }, { g: 3, A: 12, B: 13, C: 14, Y: 8 }
  ];
  const MUX81_PINOUT = { D0: 4, D1: 3, D2: 2, D3: 1, D4: 15, D5: 14, D6: 13, D7: 12, S0: 11, S1: 10, S2: 9, EN: 7, Y: 5, YN: 6, };
  const DEC38_PINOUT = { A: 1, B: 2, C: 3, G1: 6, G2A: 4, G2B: 5, Y0: 15, Y1: 14, Y2: 13, Y3: 12, Y4: 11, Y5: 10, Y6: 9, Y7: 7 };
  const MUX21_PINOUT = [
    { g: 1, A: 2, B: 3, Y: 4 }, { g: 2, A: 5, B: 6, Y: 7 }, { g: 3, A: 11, B: 10, Y: 9 }, { g: 4, A: 14, B: 13, Y: 12 }
  ];
  const SHIFT4_PINOUT = { DS: 1, CLK: 9, Q0: 2, Q1: 3, Q2: 4, Q3: 5, MODE: 6, CLR: 8 };
  const CTR160_PINOUT = { CLK: 2, CLR: 1, ENP: 7, ENT: 10, LOAD: 9, D0: 3, D1: 4, D2: 5, D3: 6, RCO: 15, Q0: 14, Q1: 13, Q2: 12, Q3: 11 };
  const CTR193_PINOUT = { UP: 5, DN: 4, CLR: 14, LOAD: 11, D0: 15, D1: 1, D2: 10, D3: 9, Q0: 3, Q1: 2, Q2: 6, Q3: 7, CO: 12, BO: 13 };
  const ADDER4_PINOUT = { A1: 7, A2: 5, A3: 3, A4: 1, B1: 8, B2: 6, B3: 4, B4: 2, C0: 13, S1: 9, S2: 10, S3: 11, S4: 12, C4: 14 };
  const CMP4_PINOUT = { A0: 10, A1: 12, A2: 13, A3: 15, B0: 9, B1: 11, B2: 14, B3: 1, LT: 2, EQ: 3, GT: 4, OA: 5, OE: 6, OG: 7 };

  const FF_PINOUT = [
    { g: 1, CLR: 1, D: 2, CLK: 3, PRE: 4, Q: 5, QN: 6 },
    { g: 2, QN: 8, Q: 9, CLK: 11, D: 12, PRE: 13, CLR: 14 }
  ];
  const IC_VCC = 14, IC_GND = 7;

  /* ═════════════ 2. sources ═════════════ */
  const SOURCES = new Map([
    ["P_5V", () => state.power ? 5 : null],
    ["P_5V2", () => state.power ? 5 : null],
    ["P_VCC", () => state.power ? state.vAdj : null],
    ["VA_P", () => state.power ? state.vAdj : null],
    ["P_GND", () => state.power ? 0 : null],
    ["P_GND2", () => state.power ? 0 : null],
    ["P_N5", () => state.power ? -5 : null],
    ["P_VEE", () => state.power ? state.vNeg : null],
    ["VA_N", () => state.power ? state.vNeg : null],
    ["FF_VCC", () => state.power ? 5 : null],
    ["FF_GND", () => state.power ? 0 : null]
  ]);
  for (let i = 0; i < 8; i++) SOURCES.set(`SW${i}`, () => state.power ? (state.data[i] ? 5 : 0) : null);
  for (let i = 0; i < 2; i++) SOURCES.set(`LEVEL${i}`, () => state.power ? (state.level[i] ? -5 : 5) : null);
  for (let i = 0; i < 2; i++) SOURCES.set(`PULSE${i}`, () => state.power ? (state.pulse[i] ? 5 : 0) : null);

  const TH_HI = 2.0, TH_LO = 0.8;
  const logicOf = (v) => (v === null || v === undefined) ? "X" : v >= TH_HI ? 1 : v <= TH_LO ? 0 : "X";

  /* ═════════════ 3. function generator ═════════════ */
  let fgNow = null;
  function fgSample(tSec) {
    if (!state.power) return null;
    const f = RANGES[state.range];
    const amp = (state.amp / 100) * 5;
    const ph = (tSec * f) % 1;
    switch (state.wave) {
      case 0: return 2.5 + (amp / 2) * Math.sin(ph * Math.PI * 2);
      case 1: return ph < 0.5 ? 5 : 0;
      case 2: return ph < 0.5 ? ph * 2 * 5 : (1 - ph) * 2 * 5;
      default: return ph * 5;
    }
  }

  /* ═════════════ 4. net solver ═════════════ */
  const UF = {
    p: new Map(),
    find(x) {
      let r = x;
      while (this.p.get(r) !== undefined && this.p.get(r) !== r) r = this.p.get(r);
      let c = x;
      while (this.p.get(c) !== undefined && this.p.get(c) !== c) { const n = this.p.get(c); this.p.set(c, r); c = n; }
      return r;
    },
    add(x) { if (!this.p.has(x)) this.p.set(x, x); },
    union(a, b) {
      this.add(a); this.add(b);
      const ra = this.find(a), rb = this.find(b);
      if (ra !== rb) this.p.set(ra, rb);
    },
    reset() { this.p.clear(); }
  };

  /* persistent instruction/output drivers: node → Map(key → volts) */
  const DRV = new Map();
  function setDrive(key, node, v) {
    if (!DRV.has(node)) DRV.set(node, new Map());
    DRV.get(node).set(key, v);
  }
  function clearDriveKey(prefix) {
    for (const [node, m] of DRV) {
      for (const k of Array.from(m.keys())) if (k.startsWith(prefix)) m.delete(k);
      if (!m.size) DRV.delete(node);
    }
  }

  const MODEL = { nets: new Map(), nodeRoot: new Map(), rev: 0 };

  function buildNets() {
    UF.reset();
    for (const node of window.EBAUB.PIN.byNode.keys()) UF.add(node);
    for (const w of state.wires) {
      const pa = window.EBAUB.PIN.byId.get(w.a), pb = window.EBAUB.PIN.byId.get(w.b);
      if (pa && pb) UF.union(pa.node, pb.node);
    }
    const nets = new Map();
    for (const node of window.EBAUB.PIN.byNode.keys()) {
      const root = UF.find(node);
      let rec = nets.get(root);
      if (!rec) { rec = { root, members: [], drivers: [], value: null, conflict: false }; nets.set(root, rec); }
      rec.members.push(node);
    }
    const nodeRoot = new Map();
    for (const rec of nets.values()) {
      for (const m of rec.members) nodeRoot.set(m, rec.root);
      rec.drivers.length = 0;
    }
    MODEL.nets = nets; MODEL.nodeRoot = nodeRoot;
    return nets;
  }

  function collectDrivers() {
    for (const rec of MODEL.nets.values()) {
      rec.drivers.length = 0;
      for (const m of rec.members) {
        if (SOURCES.has(m)) {
          const v = SOURCES.get(m)();
          if (v !== null && v !== undefined) rec.drivers.push({ key: "src:" + m, v });
        }
        const dm = DRV.get(m);
        if (dm) for (const [k, v] of dm) rec.drivers.push({ key: k, v });
        if (m === "FG_OUT" && fgNow !== null) rec.drivers.push({ key: "gen:fg", v: fgNow });
      }
      // settle value / conflict
      rec.conflict = false;
      if (!rec.drivers.length) { rec.value = null; continue; }
      let chosen = null;
      for (const d of rec.drivers) {
        const lg = logicOf(d.v);
        if (lg !== "X" && chosen === null) chosen = d.v;
      }
      for (const d of rec.drivers) {
        const a = logicOf(d.v);
        if (a !== "X" && chosen !== null && a !== logicOf(chosen)) { rec.conflict = true; break; }
      }
      rec.value = rec.conflict ? null : (chosen !== null ? chosen : rec.drivers[0].v);
    }
  }

  function netOfNode(node) {
    const r = MODEL.nodeRoot.get(node);
    return r === undefined ? null : MODEL.nets.get(r);
  }
  function valOf(node) { const n = netOfNode(node); return n ? n.value : null; }
  function logicAt(node) { return logicOf(valOf(node)); }

  /* ═════════════ 5. geometry / pin helpers ═════════════ */
  function holeNode(u, c, half) { return `bb${u}c${c}${half}`; }
  function holeEl(u, c, half, row) {
    return document.querySelector(`#bbHost [data-pin="${u}.${c}.${half}.${row}"]`);
  }
  function holePos(u, c, half, row) {
    const el = holeEl(u, c, half, row);
    if (!el) return null;
    const bb = window.EBAUB.boardBox();
    const r = el.getBoundingClientRect();
    return { x: (r.left + r.width / 2 - bb.x) / bb.scale, y: (r.top + r.height / 2 - bb.y) / bb.scale };
  }
  function icPins(part) {
    const def = IC_DEFS[part.type];
    return def ? def.pins : 14;
  }
  function legNode(part, pinNo) {
    const def = IC_DEFS[part.type] || PART_DEFS[part.type];
    if (def && def.kind === "disc") return holeNode(part.u, part.c + pinNo - 1, 0);
    if (def && def.kind === "seg7") {
      // a b c d e f g dp on row 4 of the upper half (single row)
      return holeNode(part.u, part.c + pinNo - 1, 0);
    }
    const n = def ? def.pins : 14;
    const half = n / 2;
    if (pinNo <= half) return holeNode(part.u, part.c + pinNo - 1, 0);
    return holeNode(part.u, part.c + (half - 1) - (pinNo - half - 1), 1);
  }

  /* ═════════════ 6. parts ═════════════ */
  function isFree(u, c, topRow, width) {
    const w = (width || 7) - 1;
    for (const p of state.parts) {
      if (p.u !== u) continue;
      if (p.topRow !== topRow) continue;
      const pw = icPins(p) / 2 - 1;
      if (c + w >= p.c && p.c + pw >= c) return false;
    }
    return true;
  }

  function placePart(type, u, c, topRow) {
    const def = IC_DEFS[type] || PART_DEFS[type];
    if (!def) return false;
    if (PART_DEFS[type]) {
      const cols = def.cols || def.pins;
      c = clamp(c, 0, 63 - cols);
      const part = { id: uid("dp"), type, u, c, topRow: 4, st: { on: 0, reg: 0, cnt: 0, prevEdge: "X" } };
      state.parts.push(part);
      renderParts();
      window.EBAUB.relayoutPins && window.EBAUB.relayoutPins();
      emit("parts"); emit("change");
      toast(def.name + " বসানো হলো — " + (def.bn || ""), "good");
      return true;
    }
    const wPins = def.pins / 2;             // columns occupied
    c = clamp(c, 0, 63 - wPins);
    if (!isFree(u, c, topRow, wPins)) { toast("এই জায়গায় আগে থেকেই একটা IC আছে — খালি জায়গায় বসাও", "warn"); return false; }
    console.log('[placePart]', type, 'u='+u, 'c='+c, 'topRow='+topRow, 'existing=', state.parts.length);
    const part = {
      id: uid("ic"), type, u, c, topRow,
      st: { q: [0, 0], prevClk: ["X", "X"], reg: 0, cnt: 0, prevEdge: "X", ff: [0, 0, 0, 0] }
    };
    state.parts.push(part);
    renderParts();
    window.EBAUB.relayoutPins && window.EBAUB.relayoutPins();
    emit("parts"); emit("change");
    toast(def.name + " বসানো হলো — " + def.desc, "good");
    return true;
  }

  function removePart(id) {
    const i = state.parts.findIndex((p) => p && p.id === id);
    if (i < 0) return;
    const part = state.parts[i];
    if (!part) return;
    clearDriveKey(part.id + ":");
    state.parts.splice(i, 1);
    // drop wires attached to its legs
    const legIds = new Set();
    for (let pn = 1; pn <= 14; pn++) legIds.add("leg" + id + "_" + pn);
    state.wires = state.wires.filter((w) => !legIds.has(w.a) && !legIds.has(w.b));
    // remove leg pins from registry
    for (const lid of legIds) {
      const rec = window.EBAUB.PIN.byId.get(lid);
      if (!rec) continue;
      window.EBAUB.PIN.byId.delete(lid);
      const arr = window.EBAUB.PIN.byNode.get(rec.node);
      if (arr) { const k = arr.indexOf(lid); if (k >= 0) arr.splice(k, 1); }
      const k2 = window.EBAUB.PIN.ids.indexOf(lid);
      if (k2 >= 0) window.EBAUB.PIN.ids.splice(k2, 1);
      rec.el.remove();
    }
    renderParts();
    emit("parts"); emit("change");
  }

  function partLayer() {
    let layer = EL("#partLayer");
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "partLayer";
      layer.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:30";
      EL("#board").appendChild(layer);
    }
    return layer;
  }

  function renderParts() {
    // clear old leg pins
    for (const pid of Array.from(window.EBAUB.PIN.byId.keys())) {
      if (pid.startsWith("leg")) {
        const rec = window.EBAUB.PIN.byId.get(pid);
        window.EBAUB.PIN.byId.delete(pid);
        const arr = window.EBAUB.PIN.byNode.get(rec.node);
        if (arr) { const k = arr.indexOf(pid); if (k >= 0) arr.splice(k, 1); }
        const k2 = window.EBAUB.PIN.ids.indexOf(pid);
        if (k2 >= 0) window.EBAUB.PIN.ids.splice(k2, 1);
      }
    }
    const layer = partLayer();
    layer.innerHTML = "";
    for (const part of state.parts.slice()) {
      if (!part) continue;
      if (PART_DEFS[part.type]) { renderDiscrete(part, layer); continue; }
      const def = IC_DEFS[part.type];
      const nPins = def.pins, half = nPins / 2;
      const topP = holePos(part.u, part.c, 0, part.topRow);
      const botP = holePos(part.u, part.c + half - 1, 1, 0);
      if (!topP || !botP) continue;
      const x0 = topP.x, x1 = botP.x;
      const yT = topP.y, yB = botP.y;
      const w = x1 - x0;
      const pitch = (half > 1) ? w / (half - 1) : 12;
      const wrap = document.createElement("div");
      wrap.style.cssText = `position:absolute;left:${x0}px;top:${yT}px;width:${w}px;height:${yB - yT}px;pointer-events:none;z-index:30`;

      /* ── DIP body ── */
      const bodyW = w + pitch * 0.96;
      const bodyH = clamp((yB - yT) - pitch * 0.9, 26, 54);
      const body = document.createElement("div");
      body.className = "dipbody";
      body.dataset.part = part.id;
      body.style.cssText = `position:absolute;left:${-pitch * 0.48}px;top:50%;transform:translateY(-50%);
        width:${bodyW}px;height:${bodyH}px;pointer-events:auto;cursor:grab;
        background:linear-gradient(173deg,#33353b 0%,#212328 26%,#141518 62%,#0b0c0e 100%);
        border:1px solid #45474f;border-radius:${Math.max(3, pitch * 0.22)}px;
        box-shadow:0 6px 14px #000c, inset 0 1px 0 rgba(255,255,255,.14), inset 0 -2px 3px rgba(0,0,0,.75), 0 0 0 .6px #060708;`;
      body.title = `${def.name} — ${def.desc} · টেনে সরাও / ডাবল-ক্লিকে মুছে ফেলো`;
      body.addEventListener("mouseenter", () => { body.style.filter = "brightness(1.16)"; });
      body.addEventListener("mouseleave", () => { body.style.filter = ""; });

      const mark = document.createElement("div");
      mark.style.cssText = `position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:${pitch * 0.34}px;
        font:700 ${Math.max(6.5, Math.min(9.5, bodyH * 0.22))}px/1 "Inter",sans-serif;letter-spacing:.12em;
        color:#a7a397;text-shadow:0 1px 0 #000, 0 0 4px rgba(255,255,255,.06);pointer-events:none`;
      mark.innerHTML = `<span>${def.name}</span>`;
      const pinCount = document.createElement("div");
      pinCount.style.cssText = `position:absolute;right:${pitch * 0.22}px;top:${bodyH * 0.16}px;font:800 ${Math.max(5, Math.min(7, bodyH * 0.17))}px/1 Inter,sans-serif;
        color:${def.kind === "ff" ? "#8fd8ff" : "#a9f0b9"};letter-spacing:.08em;opacity:.85;pointer-events:none;`;
      pinCount.textContent = `BIN · ${nPins}pin`;
      const notch = document.createElement("div");
      notch.style.cssText = `position:absolute;left:${bodyW * 0.5 - pitch * 0.75}px;top:-1px;width:${pitch * 1.5}px;height:${Math.max(5, bodyH * 0.18)}px;
        background:radial-gradient(50% 100% at 50% 0%, #0a0b0d 92%, transparent 94%);border-radius:0 0 ${pitch}px ${pitch}px;pointer-events:none`;
      const dot = document.createElement("div");
      dot.style.cssText = `position:absolute;left:${pitch * 0.34}px;top:${bodyH * 0.26}px;width:${Math.max(3.4, pitch * 0.3)}px;height:${Math.max(3.4, pitch * 0.3)}px;border-radius:50%;
        background:radial-gradient(circle at 35% 30%, #6e7178, #26282c 70%);box-shadow:inset 0 1px 1px rgba(255,255,255,.25), 0 0 2px #000;pointer-events:none`;
      body.appendChild(mark); body.appendChild(pinCount); body.appendChild(notch); body.appendChild(dot);
      wrap.appendChild(body);
      layer.appendChild(wrap);

      /* ── metal legs + solder pads ── */
      for (let pn = 1; pn <= nPins; pn++) {
        const topSide = pn <= half;
        const cIdx = part.c + (topSide ? pn - 1 : (half - 1) - (pn - half - 1));
        const pos = holePos(part.u, cIdx, topSide ? 0 : 1, topSide ? part.topRow : 0);
        if (!pos) continue;
        const legGraphic = document.createElement("div");
        const bodyEdge = topSide ? yT + (yB - yT - bodyH) / 2 : yB - (yB - yT - bodyH) / 2;
        const legLen = Math.abs(pos.y - bodyEdge);
        legGraphic.style.cssText = `position:absolute;left:${pos.x - 1.6}px;top:${topSide ? bodyEdge : pos.y}px;width:3.2px;height:${Math.max(3, legLen)}px;
          background:linear-gradient(90deg,#6a6d75,#d9dce2 45%,#8b8f97 75%,#43454b);border-radius:1px;pointer-events:none;z-index:29;
          box-shadow:0 1px 2px rgba(0,0,0,.6);`;
        layer.appendChild(legGraphic);

        const pin = document.createElement("i");
        pin.className = "pin icleg";
        pin.style.cssText = `position:absolute;left:${pos.x}px;top:${pos.y}px;width:9px;height:9px;transform:translate(-50%,-50%);pointer-events:auto;z-index:31;
          background:radial-gradient(circle at 36% 30%,#fff7d6,#e2c05e 40%,#8a6a1c 75%,#3c2c06);border-radius:50%;
          box-shadow:0 0 0 1px #0009, 0 0 4px 1px rgba(255,220,120,.5);`;
        pin.title = `${def.name} · pin ${pn}${pn === nPins ? "" : ""}`;
        const id = "leg" + part.id + "_" + pn;
        pin.dataset.pinId = id;
        const rec = { id, el: pin, node: legNode(part, pn), label: "p" + pn, x: pos.x, y: pos.y, partId: part.id };
        window.EBAUB.PIN.byId.set(id, rec);
        if (!window.EBAUB.PIN.byNode.has(rec.node)) window.EBAUB.PIN.byNode.set(rec.node, []);
        window.EBAUB.PIN.byNode.get(rec.node).push(id);
        window.EBAUB.PIN.ids.push(id);
        layer.appendChild(pin);
      }

      /* ── drag-to-move IC ── */
      body.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        e.preventDefault();
        const start = { x: e.clientX, y: e.clientY };
        let moved = false;
        const onMove = (ev) => {
          if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return;
          moved = true;
          body.style.cursor = "grabbing";
          body.style.opacity = ".65";
          // preview: move the wrap
          const bb = window.EBAUB.boardBox();
          const dx = (ev.clientX - start.x) / bb.scale;
          const dy = (ev.clientY - start.y) / bb.scale;
          wrap.style.transform = `translate(${dx}px,${dy}px)`;
        };
        const onUp = (ev) => {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          body.style.cursor = "grab";
          body.style.opacity = "";
          wrap.style.transform = "";
          if (!moved) return;
          // find nearest hole to the IC's new top-left
          const bb = window.EBAUB.boardBox();
          const dx = (ev.clientX - start.x) / bb.scale;
          const dy = (ev.clientY - start.y) / bb.scale;
          let best = null, bd = 1e9;
          for (const pid of window.EBAUB.PIN.ids) {
            const p = window.EBAUB.PIN.byId.get(pid);
            if (!p || p.partId) continue;
            const m = /^bb(\d)c(\d+)([01])$/.exec(p.node);
            if (!m) continue;
            const d = (p.x - (x0 + dx)) ** 2 + (p.y - (yT + dy)) ** 2;
            if (d < bd) { bd = d; best = { u: +m[1], c: +m[2], half: +m[3], x: p.x, y: p.y }; }
          }
          if (!best || bd > 2500) { toast("breadboard-এর ভেতরে ছাড়ো", "warn", 1600); return; }
          const newTopRow = best.half === 0 ? part.topRow : 0;
          part.u = best.u;
          part.c = clamp(best.c, 0, 63 - half);
          renderParts();
          window.EBAUB.relayoutPins();
          window.EBAUB.rebuildHash && window.EBAUB.rebuildHash();
          emit("parts"); emit("change");
          toast(`${def.name} সরানো হলো`, "", 1300);
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });
      body.addEventListener("dblclick", (e) => { e.stopPropagation(); removePart(part.id); });
    }
    window.EBAUB.rebuildHash && window.EBAUB.rebuildHash();
    if (window.SCHEM) window.SCHEM.render();
  }
  /* ── discrete component rendering ── */
  function discPin(part, i) {
    const pos = holePos(part.u, part.c + i, 0, 4);
    if (!pos) return null;
    return pos;
  }
  function renderDiscrete(part, layer) {
    const def = PART_DEFS[part.type];
    const n = def.pins;
    const p0 = discPin(part, 0), pN = discPin(part, Math.max(0, (def.cols || n) - 1));
    if (!p0) return;
    const pitch = pN ? (pN.x - p0.x) / Math.max(1, (def.cols || n) - 1) : 10;
    const W = (def.cols || n) * pitch;

    const wrap = document.createElement("div");
    wrap.style.cssText = `position:absolute;left:${p0.x}px;top:${p0.y}px;width:${W}px;height:1px;pointer-events:none;z-index:30`;

    let body = document.createElement("div");
    let legs = [];

    if (part.type === "sw" || part.type === "dipsw") {
      const h = part.type === "dipsw" ? 26 : 24;
      body.style.cssText = `position:absolute;left:-8px;top:${-h - 10}px;width:${W + 8}px;height:${h}px;pointer-events:auto;cursor:pointer;border-radius:4px;
        background:linear-gradient(180deg,#2c2d33,#101114);border:1px solid #45474f;box-shadow:0 4px 10px #000b, inset 0 1px 0 #4b4d55;`;
      const lever = document.createElement("div");
      lever.style.cssText = `position:absolute;left:50%;top:50%;width:14px;height:${h - 8}px;transform:translate(-50%,-50%) rotate(${part.st.on ? "-22deg" : "22deg"});transform-origin:50% 60%;
        background:linear-gradient(90deg,#8b877b,#f4f0e2 45%,#a8a294);border-radius:4px;box-shadow:0 2px 4px #000b;pointer-events:none;`;
      body.appendChild(lever);
      body.addEventListener("pointerdown", (e) => e.stopPropagation());
      body.addEventListener("click", (e) => {
        e.stopPropagation();
        part.st.on = part.st.on ? 0 : 1;
        renderParts(); emit("change");
        blip(part.st.on ? 760 : 420, 40, 0.03);
      });
      body.title = "Switch — click to flip";
    } else if (part.type === "led") {
      body.style.cssText = `position:absolute;left:${-pitch * 0.2}px;top:-26px;width:${pitch * 1.4}px;height:22px;pointer-events:none;`;
      body.innerHTML = `<div class="disc-led" style="position:absolute;inset:0;border-radius:50% 50% 45% 45%;background:radial-gradient(circle at 36% 28%, #ff8f84, #cf3226 50%, #5c0f08 88%);box-shadow:0 0 0 1px #1a0705, 0 2px 4px #000a;"></div>`;
    } else if (part.type === "res") {
      body.style.cssText = `position:absolute;left:0;top:-18px;width:${W}px;height:12px;pointer-events:none;display:flex;align-items:center;justify-content:center;`;
      body.innerHTML = `<div style="width:${W * 0.42}px;height:9px;border-radius:5px;background:linear-gradient(180deg,#e6d9a8,#c8a94e 40%,#8a6b1c);box-shadow:0 1px 3px #000a;border:1px solid #00000055;position:relative">
        <i style="position:absolute;left:14%;top:0;bottom:0;width:2.4px;background:#7a2c12"></i>
        <i style="position:absolute;left:32%;top:0;bottom:0;width:2.4px;background:#101114"></i>
        <i style="position:absolute;left:50%;top:0;bottom:0;width:2.4px;background:#e74c3c"></i>
        <i style="position:absolute;left:68%;top:0;bottom:0;width:2.4px;background:#c9a63a"></i></div>`;
    } else if (part.type === "vcc" || part.type === "gnd") {
      body.style.cssText = `position:absolute;left:-7px;top:-30px;width:22px;height:22px;pointer-events:none;display:grid;place-items:center;
        font:800 9px/1 Inter,sans-serif;color:${part.type === "vcc" ? "#ff8f84" : "#9aa6b5"};background:#0c0d10;border:1px solid #3a3b41;border-radius:4px;`;
      body.textContent = part.type === "vcc" ? "+5" : "⏚";
    } else if (part.type === "seg7") {
      body.style.cssText = `position:absolute;left:-6px;top:-48px;width:${W + 6}px;height:40px;pointer-events:auto;cursor:pointer;
        background:linear-gradient(180deg,#1a1b1f,#0a0b0d);border:1px solid #3a3b41;border-radius:4px;box-shadow:0 4px 10px #000b;display:grid;place-items:center;`;
      const segVal = part.st.segDisplay || "8";
      body.innerHTML = `<span style="font:800 22px/1 'JetBrains Mono',monospace;color:#ff6a55;text-shadow:0 0 8px rgba(255,80,60,.6)">${segVal}</span>`;
    }
    if (body) { body.classList.add("discbody"); body.dataset.part = part.id; body.style.pointerEvents = "auto"; if (part.type !== "sw" && part.type !== "dipsw") body.style.cursor = "grab"; wrap.appendChild(body); }
    layer.appendChild(wrap);

    /* legs/pins */
    for (let i = 0; i < (def.cols || n); i++) {
      const pos = holePos(part.u, part.c + i, 0, 4);
      if (!pos) continue;
      const leg = document.createElement("div");
      leg.style.cssText = `position:absolute;left:${pos.x - 1.5}px;top:${pos.y}px;width:3px;height:16px;background:linear-gradient(90deg,#6a6d75,#d9dce2,#6a6d75);pointer-events:none;z-index:29;`;
      leg.style.top = (pos.y - 16) + "px";
      layer.appendChild(leg);
    }
    for (let i = 0; i < (def.cols || n); i++) {
      const pos = holePos(part.u, part.c + i, 0, 4);
      if (!pos) continue;
      const pin = document.createElement("i");
      pin.className = "pin icleg";
      pin.style.cssText = `position:absolute;left:${pos.x}px;top:${pos.y}px;width:8px;height:8px;transform:translate(-50%,-50%);pointer-events:auto;z-index:31;
        background:radial-gradient(circle at 36% 30%,#fff7d6,#e2c05e 40%,#8a6a1c 75%,#3c2c06);border-radius:50%;box-shadow:0 0 0 1px #0009;`;
      const id = "leg" + part.id + "_" + (i + 1);
      pin.dataset.pinId = id;
      const rec = { id, el: pin, node: legNode(part, i + 1), label: "p" + (i + 1), x: pos.x, y: pos.y, partId: part.id };
      window.EBAUB.PIN.byId.set(id, rec);
      if (!window.EBAUB.PIN.byNode.has(rec.node)) window.EBAUB.PIN.byNode.set(rec.node, []);
      window.EBAUB.PIN.byNode.get(rec.node).push(id);
      window.EBAUB.PIN.ids.push(id);
      layer.appendChild(pin);
    }
    /* drag to move */
    if (body) makeDraggable(body, part, wrap);
  }
  function makeDraggable(body, part, wrap) {
    let suppressClick = false;
    body.addEventListener("click", (e) => { if (suppressClick) { e.preventDefault(); e.stopImmediatePropagation(); suppressClick = false; } }, true);
    body.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      suppressClick = false;
      const start = { x: e.clientX, y: e.clientY };
      let moved = false;
      const onMove = (ev) => {
        if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 8) return;
        moved = true;
        body.style.opacity = ".55";
        const scale = window.EBAUB.boardBox().scale;
        wrap.style.transform = `translate(${(ev.clientX - start.x) / scale}px,${(ev.clientY - start.y) / scale}px)`;
      };
      const onUp = (ev) => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        body.style.opacity = "";
        wrap.style.transform = "";
        if (!moved) return;
        suppressClick = true;
        setTimeout(() => { suppressClick = false; }, 250);
        const bb = window.EBAUB.boardBox();
        const dx = (ev.clientX - start.x) / bb.scale;
        const dy = (ev.clientY - start.y) / bb.scale;
        const cur = discPin(part, 0);
        if (!cur) return;
        let best = null, bd = 1e9;
        for (const pid of window.EBAUB.PIN.ids) {
          const p = window.EBAUB.PIN.byId.get(pid);
          if (!p || p.partId) continue;
          const m = /^bb(\d)c(\d+)0$/.exec(p.node);
          if (!m) continue;
          const d = (p.x - (cur.x + dx)) ** 2 + (p.y - (cur.y + dy)) ** 2;
          if (d < bd) { bd = d; best = { u: +m[1], c: +m[2] }; }
        }
        if (!best || bd > 2500) return;
        part.u = best.u;
        part.c = clamp(best.c, 0, 63 - (PART_DEFS[part.type].cols || PART_DEFS[part.type].pins));
        renderParts(); window.EBAUB.relayoutPins(); window.EBAUB.rebuildHash && window.EBAUB.rebuildHash();
        emit("parts"); emit("change");
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    });
  }
  let drawSymbol = null; // set by schematic.js

  /* ═════════════ 7. evaluation ═════════════ */
  function evaluateParts() {
    let changed = false;
    if (!state.power) return false;
    for (const part of state.parts.slice()) {
      if (!part) continue;
      if (PART_DEFS[part.type]) { evaluateDiscrete(part); continue; }
      const def = IC_DEFS[part.type];
      if (!def) continue;
      const key = part.id + ":";
      const L = (pin) => logicAt(legNode(part, pin));
      const vccPin = def.pins, gndPin = def.pins / 2;
      const vccOK = logicAt(legNode(part, vccPin)) === 1 && logicAt(legNode(part, gndPin)) === 0;
      if (!vccOK) { clearDriveKey(key); continue; }

      if (def.kind === "gates") {
        // NOR (7402) uses its own pinout order: Y is on the left column
        const pinout = def.nor ? [
          { g: 1, A: 2, B: 3, Y: 1 }, { g: 2, A: 5, B: 6, Y: 4 },
          { g: 3, A: 8, B: 9, Y: 10 }, { g: 4, A: 11, B: 12, Y: 13 }
        ] : QUAD_PINOUT;
        for (const g of pinout) {
          if (def.nor) continue; // handled below (7402 special)
          const a = L(g.A), b = L(g.B);
          let y = "X";
          if (a !== "X" && b !== "X") {
            if (part.type === "7400") y = a && b ? 0 : 1;
            else if (part.type === "7408") y = a && b ? 1 : 0;
            else if (part.type === "7432") y = a || b ? 1 : 0;
            else if (def.xnor) y = a === b ? 1 : 0;
            else y = a !== b ? 1 : 0;
          }
          if (y === "X") clearDriveKey(key + "g" + g.g);
          else setDrive(key + "g" + g.g, legNode(part, g.Y), y * 5);
        }
        if (def.nor) {
          const NOR_PINS = [
            { g: 1, A: 2, B: 3, Y: 1 }, { g: 2, A: 5, B: 6, Y: 4 },
            { g: 3, A: 8, B: 9, Y: 10 }, { g: 4, A: 11, B: 12, Y: 13 }
          ];
          for (const g of NOR_PINS) {
            const a = L(g.A), b = L(g.B);
            const y = (a === "X" || b === "X") ? "X" : (a || b ? 0 : 1);
            if (y === "X") clearDriveKey(key + "g" + g.g);
            else setDrive(key + "g" + g.g, legNode(part, g.Y), y * 5);
          }
        }
      } else if (def.kind === "nor3") {
        for (const g of NOR3_PINOUT) {
          const a = L(g.A), b = L(g.B), c3 = L(g.C);
          const y = (a === "X" || b === "X" || c3 === "X") ? "X" : (a || b || c3 ? 0 : 1);
          if (y === "X") clearDriveKey(key + "g" + g.g);
          else setDrive(key + "g" + g.g, legNode(part, g.Y), y * 5);
        }
      } else if (def.kind === "mux81") {
        const P = MUX81_PINOUT;
        const en = L(P.EN);
        if (en === 1) { clearDriveKey(key + "y"); }
        else {
          const sel = L(P.S0) * 1 + L(P.S1) * 2 + L(P.S2) * 4;
          if (L(P.S0) === "X" || L(P.S1) === "X" || L(P.S2) === "X") clearDriveKey(key + "y");
          else {
            const din = L(P["D" + sel]);
            if (din === "X") clearDriveKey(key + "y");
            else {
              setDrive(key + "y", legNode(part, P.Y), din * 5);
              setDrive(key + "yn", legNode(part, P.YN), (din ? 0 : 5));
            }
          }
        }
      } else if (def.kind === "dec38") {
        const P = DEC38_PINOUT;
        const en = (L(P.G1) === 1 && L(P.G2A) === 0 && L(P.G2B) === 0);
        const sel = L(P.A) * 1 + L(P.B) * 2 + L(P.C) * 4;
        for (let i = 0; i < 8; i++) {
          if (!en) setDrive(key + "y" + i, legNode(part, P["Y" + i]), 5);
          else if (sel === i) setDrive(key + "y" + i, legNode(part, P["Y" + i]), 0);
          else setDrive(key + "y" + i, legNode(part, P["Y" + i]), 5);
        }
      } else if (def.kind === "mux21") {
        for (const g of MUX21_PINOUT) {
          const s0 = L(16);  // pin16 = select (S)
          const a = L(g.A), b = L(g.B);
          if (a === "X" || b === "X" || s0 === "X") { clearDriveKey(key + "g" + g.g); continue; }
          setDrive(key + "g" + g.g, legNode(part, g.Y), ((s0 ? b : a)) * 5);
        }
      } else if (def.kind === "shift4") {
        const P = SHIFT4_PINOUT;
        const clk = L(P.CLK), clr = L(P.CLR), ds = L(P.DS);
        let reg = part.st.reg || 0;
        if (clr === 0) reg = 0;
        else if (clk === 1 && part.st.prevEdge !== 1) {
          reg = ((reg << 1) | (ds === 1 ? 1 : 0)) & 0xF;
        }
        part.st.prevEdge = clk;
        if (reg !== part.st.reg) { part.st.reg = reg; changed = true; }
        for (let i = 0; i < 4; i++) setDrive(key + "q" + i, legNode(part, P["Q" + i]), ((reg >> i) & 1) * 5);
      } else if (def.kind === "ctr160") {
        const P = CTR160_PINOUT;
        const clk = L(P.CLK);
        let cnt = part.st.cnt || 0;
        if (L(P.CLR) === 0) cnt = 0;
        else if (L(P.LOAD) === 0) {
          cnt = L(P.D0) * 1 + L(P.D1) * 2 + L(P.D2) * 4 + L(P.D3) * 8;
        } else if (clk === 1 && part.st.prevEdge !== 1 && L(P.ENT) === 1) {
          cnt = (cnt + 1) % 16;
          if (cnt > 9) cnt = 0;  // decade counter wraps at 10
        }
        part.st.prevEdge = clk;
        if (cnt !== part.st.cnt) { part.st.cnt = cnt; changed = true; }
        for (let i = 0; i < 4; i++) setDrive(key + "q" + i, legNode(part, P["Q" + i]), ((cnt >> i) & 1) * 5);
        setDrive(key + "rco", legNode(part, P.RCO), cnt === 9 ? 5 : 0);
      } else if (def.kind === "ctr193") {
        const P = CTR193_PINOUT;
        const up = L(P.UP), dn = L(P.DN);
        let cnt = part.st.cnt || 0;
        if (L(P.CLR) === 1) cnt = 0;
        else if (L(P.LOAD) === 0) cnt = L(P.D0) * 1 + L(P.D1) * 2 + L(P.D2) * 4 + L(P.D3) * 8;
        else if (up === 1 && part.st.prevUp !== 1) cnt = (cnt + 1) & 15;
        else if (dn === 1 && part.st.prevDn !== 1) cnt = (cnt + 15) & 15;
        part.st.prevUp = up; part.st.prevDn = dn;
        if (cnt !== part.st.cnt) { part.st.cnt = cnt; changed = true; }
        for (let i = 0; i < 4; i++) setDrive(key + "q" + i, legNode(part, P["Q" + i]), ((cnt >> i) & 1) * 5);
      } else if (def.kind === "adder4") {
        const P = ADDER4_PINOUT;
        const A4 = [L(P.A1), L(P.A2), L(P.A3), L(P.A4)];
        const B4 = [L(P.B1), L(P.B2), L(P.B3), L(P.B4)];
        if (A4.includes("X") || B4.includes("X") || L(P.C0) === "X") { clearDriveKey(key + "s"); }
        else {
          let sum = 0;
          for (let i = 0; i < 4; i++) sum |= ((A4[i] | 0) << i) | ((B4[i] | 0) << i << 0);
          sum = 0;
          for (let i = 0; i < 4; i++) sum += (A4[i] ? (1 << i) : 0) + (B4[i] ? (1 << i) : 0);
          sum += L(P.C0) ? 1 : 0;
          const carry = sum > 15 ? 1 : 0;
          sum &= 15;
          for (let i = 0; i < 4; i++) setDrive(key + "s" + (i + 1), legNode(part, P["S" + (i + 1)]), ((sum >> i) & 1) * 5);
          setDrive(key + "c4", legNode(part, P.C4), carry * 5);
        }
      } else if (def.kind === "cmp4") {
        const P = CMP4_PINOUT;
        const A4 = [L(P.A0), L(P.A1), L(P.A2), L(P.A3)];
        const B4 = [L(P.B0), L(P.B1), L(P.B2), L(P.B3)];
        if (A4.includes("X") || B4.includes("X")) { clearDriveKey(key + "cmp"); }
        else {
          let a = 0, b = 0;
          for (let i = 0; i < 4; i++) { a += A4[i] ? (1 << i) : 0; b += B4[i] ? (1 << i) : 0; }
          setDrive(key + "oa", legNode(part, P.OA), (a > b ? 1 : 0) * 5);
          setDrive(key + "ob", legNode(part, P.OE), (a === b ? 1 : 0) * 5);
          setDrive(key + "oc", legNode(part, P.OG), (a < b ? 1 : 0) * 5);
        }
      } else if (def.kind === "not") {
        for (const g of HEX_PINOUT) {
          const a = L(g.A);
          if (a === "X") clearDriveKey(key + "g" + g.g);
          else setDrive(key + "g" + g.g, legNode(part, g.Y), (a ? 0 : 5));
        }
      } else if (def.kind === "ff") {
        FF_PINOUT.forEach((p, gi) => {
          const clr = L(p.CLR), pre = L(p.PRE), d = L(p.D), clk = L(p.CLK);
          let q = part.st.q[gi];
          if (clr === 0) q = 0;
          else if (pre === 0) q = 1;
          else if (clk === 1 && part.st.prevClk[gi] !== 1) { if (d === 1) q = 1; else if (d === 0) q = 0; }
          if (q !== part.st.q[gi]) { part.st.q[gi] = q; changed = true; }
          setDrive(key + "q" + gi, legNode(part, p.Q), q * 5);
          setDrive(key + "qn" + gi, legNode(part, p.QN), q ? 0 : 5);
          part.st.prevClk[gi] = clk;
        });
      }
    }
    return changed;
  }

  function evaluateDiscrete(part) {
    if (!part || !part.type) return;
    const key = part.id + ":";
    const P = (i) => legNode(part, i);
    if (part.type === "sw" || part.type === "dipsw") {
      setDrive(key + "sw", P(1), part.st.on ? 5 : 0);
      setDrive(key + "sw2", P(2), 0);
      setDrive(key + "sw3", P(3), 0);
    } else if (part.type === "vcc") {
      setDrive(key + "v", P(1), 5);
    } else if (part.type === "gnd") {
      setDrive(key + "g", P(1), 0);
    } else if (part.type === "led") {
      // LED between pin1 (anode) and pin2 (cathode) — draw from anode only if forward
      const a = logicAt(P(1)), c = logicAt(P(2));
      // do not drive the net; only show glow via CSS in paint()
    } else if (part.type === "seg7") {
      // pins a..g = 1..7, dp = 8  → decode to a digit
      const seg = [1,2,3,4,5,6,7].map((i) => logicAt(P(i)));
      part.st.segDisplay = decodeSeg(seg);
    }
  }
  function decodeSeg(seg) {
    const map = {
      "1111110": "0", "0110000": "1", "1101101": "2", "1111001": "3",
      "0110011": "4", "1011011": "5", "1011111": "6", "1110000": "7",
      "1111111": "8", "1111011": "9", "0000000": " "
    };
    const k = seg.map((x) => x === 1 ? 1 : 0).join("");
    return map[k] || "–";
  }

  function evaluateBoardFF() {
    let changed = false;
    if (!state.power) return false;
    for (const key of ["f0", "f1"]) {
      const ff = state.ffs[key];
      if (logicAt("FF_VCC") === 1 && logicAt("FF_GND") === 0) {
        const clr = logicAt(key + "_CLR"), pre = logicAt(key + "_PRE"),
          d = logicAt(key + "_D"), clk = logicAt(key + "_CLK");
        let q = ff.q;
        if (clr === 0) q = 0;
        else if (pre === 0) q = 1;
        else if (clk === 1 && ff.prevClk === 0) { if (d === 1) q = 1; else if (d === 0) q = 0; }
        ff.prevClk = clk;
        if (q !== ff.q) { ff.q = q; changed = true; }
        setDrive("ff:" + key + ":q", key + "_Q", ff.q ? 5 : 0);
        setDrive("ff:" + key + ":qn", key + "_QN", ff.q ? 0 : 5);
      } else {
        clearDriveKey("ff:" + key);
      }
    }
    return changed;
  }

  /* ═════════════ 8. master tick ═════════════ */
  let shortActive = false;
  function tick(tSec) {
    fgNow = fgSample(tSec);
    if (!state.power) { DRV.clear(); }
    let passes = 0;
    let stable = false;
    while (passes < 24 && !stable) {
      buildNets();
      collectDrivers();
      const c1 = evaluateParts();
      const c2 = evaluateBoardFF();
      collectDrivers();
      stable = !c1 && !c2;
      passes++;
    }
    buildNets(); collectDrivers();

    let short = false;
    for (const rec of MODEL.nets.values()) if (rec.conflict) { short = true; break; }
    if (short !== shortActive) {
      shortActive = short;
      EL("#chipShort").hidden = !short;
      if (short) window.EBAUB.blip(170, 140, 0.05);
      emit("short", short);
    }
    emit("simTick", tSec);
    return MODEL;
  }

  /* ═════════════ 9. expose ═════════════ */
  window.SIM = {
    setSymbolHook(fn){ drawSymbol = fn; },
    tick, buildNets, netOfNode, valOf, logicAt, logicOf, fgSample,
    placePart, removePart, renderParts, legNode, holePos, holeNode,
    IC_DEFS, PART_DEFS, QUAD_PINOUT, HEX_PINOUT, FF_PINOUT, NOR3_PINOUT, MUX81_PINOUT, DEC38_PINOUT, MUX21_PINOUT, SHIFT4_PINOUT, CTR160_PINOUT, CTR193_PINOUT, ADDER4_PINOUT, CMP4_PINOUT,
    get shortActive() { return shortActive; },
    get MODEL() { return MODEL; },
    shortNets() {
      const out = [];
      if (!MODEL || !MODEL.nets) return out;
      for (const rec of MODEL.nets.values()) {
        if (!rec.conflict) continue;
        // pick the "most human" member name
        const nice = rec.members.find((m) => !/^bb\d/.test(m)) || rec.members[0] || "net";
        out.push(nice + " (" + rec.members.length + " pins)");
      }
      return out;
    },
    get fgNow() { return fgNow; },
    setDrive, clearDriveKey, DRV
  };
})();
