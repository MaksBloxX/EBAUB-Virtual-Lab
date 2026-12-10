/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — pinouts.js
   Pin names / roles for every IC, built from the same tables the
   simulator uses (so the picture can never disagree with the sim),
   plus the "Pinout" viewer (top view, notch at the top).
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const { EL, ELS } = window.EBAUB;
  const cache = {};

  function build(type) {
    const S = window.SIM, def = S.IC_DEFS[type];
    if (!def) return null;
    const N = def.pins;
    const pins = Array.from({ length: N }, (_, i) => ({ n: i + 1, name: "NC", role: "nc", text: "not connected" }));
    const set = (n, name, role, text) => { if (n >= 1 && n <= N) pins[n - 1] = { n, name, role, text: text || name }; };
    const sup = S.supplyPins(def);
    set(sup.vcc, "VCC", "vcc", "+5 V supply");
    set(sup.gnd, "GND", "gnd", "Ground");
    const gates = (list, ins, out) => list.forEach((g) => { ins.forEach((k) => set(g[k], g.g + k, "in", "gate " + g.g + " input " + k)); set(g[out], g.g + "Y", "out", "gate " + g.g + " output"); });
    switch (def.kind) {
      case "gates": gates(S.gatePinout(def), ["A", "B"], "Y"); break;
      case "not": gates(S.HEX_PINOUT, ["A"], "Y"); break;
      case "nor3": gates(S.NOR3_PINOUT, ["A", "B", "C"], "Y"); break;
      case "ff":
        S.FF_PINOUT.forEach((p) => {
          const g = p.g;
          set(p.CLR, g + "CLR̅", "in", "clear, active LOW"); set(p.PRE, g + "PRE̅", "in", "preset, active LOW");
          set(p.D, g + "D", "in", "data"); set(p.CLK, g + "CLK", "in", "clock (rising edge)");
          set(p.Q, g + "Q", "out", "output Q"); set(p.QN, g + "Q̅", "out", "output Q̅");
        });
        break;
      case "timer555":
        set(1, "GND", "gnd", "Ground"); set(2, "TRIG", "in", "trigger (joined to pin 6 for astable)");
        set(3, "OUT", "out", "output — square wave"); set(4, "RESET", "en", "reset, active LOW (tie to +5 V)");
        set(5, "CTRL", "in", "control voltage (leave open)"); set(6, "THR", "in", "threshold"); set(7, "DIS", "out", "discharge — joins R1 and R2"); set(8, "VCC", "vcc", "+5 V supply");
        break;
      case "mux81": {
        const P = S.MUX81_PINOUT;
        for (let i = 0; i < 8; i++) set(P["D" + i], "D" + i, "in", "data input " + i);
        set(P.S0, "A", "in", "select bit 0 (LSB)"); set(P.S1, "B", "in", "select bit 1"); set(P.S2, "C", "in", "select bit 2 (MSB)");
        set(P.EN, "E̅", "en", "enable, active LOW"); set(P.Y, "Y", "out", "output"); set(P.YN, "W", "out", "inverted output");
        break;
      }
      case "dec38": {
        const P = S.DEC38_PINOUT;
        set(P.A, "A", "in", "address bit 0 (LSB)"); set(P.B, "B", "in", "address bit 1"); set(P.C, "C", "in", "address bit 2 (MSB)");
        set(P.G1, "G1", "en", "enable, active HIGH"); set(P.G2A, "G2A̅", "en", "enable, active LOW"); set(P.G2B, "G2B̅", "en", "enable, active LOW");
        for (let i = 0; i < 8; i++) set(P["Y" + i], "Y" + i + "̅", "out", "output " + i + " (active LOW)");
        break;
      }
      case "mux21":
        set(S.MUX21_SEL, "S", "in", "select (0 = A, 1 = B)"); set(S.MUX21_EN, "G̅", "en", "enable, active LOW");
        S.MUX21_PINOUT.forEach((g) => { set(g.A, g.g + "A", "in", "channel " + g.g + " input A"); set(g.B, g.g + "B", "in", "channel " + g.g + " input B"); set(g.Y, g.g + "Y", "out", "channel " + g.g + " output"); });
        break;
      case "shift4": {
        const P = S.SHIFT4_PINOUT;
        set(P.DS, "SER", "in", "serial input"); set(P.PA, "A", "in", "parallel input A"); set(P.PB, "B", "in", "parallel input B");
        set(P.PC, "C", "in", "parallel input C"); set(P.PD, "D", "in", "parallel input D");
        set(P.MODE, "MODE", "in", "0 = shift, 1 = parallel load"); set(P.CLK2, "CLK2", "in", "load clock (falling edge)"); set(P.CLK, "CLK1", "in", "shift clock (falling edge)");
        set(P.Q0, "QA", "out", "output A (first bit)"); set(P.Q1, "QB", "out", "output B"); set(P.Q2, "QC", "out", "output C"); set(P.Q3, "QD", "out", "output D");
        break;
      }
      case "ctr160": {
        const P = S.CTR160_PINOUT;
        set(P.CLR, "CLR̅", "in", "clear, active LOW"); set(P.CLK, "CLK", "in", "clock (rising edge)");
        ["D0", "D1", "D2", "D3"].forEach((k, i) => set(P[k], "ABCD"[i], "in", "preset input " + "ABCD"[i]));
        set(P.ENP, "ENP", "en", "count enable P"); set(P.ENT, "ENT", "en", "count enable T"); set(P.LOAD, "LOAD̅", "in", "load, active LOW");
        ["Q0", "Q1", "Q2", "Q3"].forEach((k, i) => set(P[k], "Q" + "ABCD"[i], "out", "output " + "ABCD"[i]));
        set(P.RCO, "RCO", "out", "ripple carry out");
        break;
      }
      case "ctr193": {
        const P = S.CTR193_PINOUT;
        set(P.UP, "UP", "in", "count-up clock"); set(P.DN, "DOWN", "in", "count-down clock"); set(P.CLR, "CLR", "in", "clear, active HIGH"); set(P.LOAD, "LOAD̅", "in", "load, active LOW");
        ["D0", "D1", "D2", "D3"].forEach((k, i) => set(P[k], "ABCD"[i], "in", "preset input " + "ABCD"[i]));
        ["Q0", "Q1", "Q2", "Q3"].forEach((k, i) => set(P[k], "Q" + "ABCD"[i], "out", "output " + "ABCD"[i]));
        set(P.CO, "CO̅", "out", "carry out"); set(P.BO, "BO̅", "out", "borrow out");
        break;
      }
      case "adder4": {
        const P = S.ADDER4_PINOUT;
        for (let i = 1; i <= 4; i++) { set(P["A" + i], "A" + i, "in", "addend A bit " + i); set(P["B" + i], "B" + i, "in", "addend B bit " + i); set(P["S" + i], "Σ" + i, "out", "sum bit " + i); }
        set(P.C0, "C0", "in", "carry in"); set(P.C4, "C4", "out", "carry out");
        break;
      }
      case "cmp4": {
        const P = S.CMP4_PINOUT;
        for (let i = 0; i < 4; i++) { set(P["A" + i], "A" + i, "in", "input A bit " + i); set(P["B" + i], "B" + i, "in", "input B bit " + i); }
        set(P.LT, "A<B in", "in", "cascade input"); set(P.EQ, "A=B in", "in", "cascade input"); set(P.GT, "A>B in", "in", "cascade input");
        set(P.OA, "A>B", "out", "output: A greater"); set(P.OE, "A=B", "out", "output: equal"); set(P.OG, "A<B", "out", "output: A smaller");
        break;
      }
      default: break;
    }
    return pins;
  }

  const info = (type) => cache[type] || (cache[type] = build(type));
  const ROLE_NAME = { in: "input", out: "output", vcc: "+5 V", gnd: "ground", en: "enable / control", nc: "not connected" };
  window.EBAUB.pinInfo = info;
  /* hover label: "Input 1A" / "Output 1Y" / "Power (VCC)" / "Ground (GND)" + a small second line */
  const ROLE_WORD = { in: "Input", out: "Output", en: "Enable", vcc: "Power", gnd: "Ground", nc: "Not connected" };
  window.EBAUB.pinTipInfo = (type, n) => {
    const pi = info(type); const p = pi && pi[n - 1];
    if (!p) return { text: "pin " + n, sub: "", role: "in" };
    let text;
    if (p.role === "vcc") text = "Power (VCC)";
    else if (p.role === "gnd") text = "Ground (GND)";
    else if (p.role === "nc") text = "Not connected";
    else text = ROLE_WORD[p.role] + " " + p.name;
    return { text, sub: `pin ${n} · ${p.text}`, role: p.role };
  };
  window.EBAUB.pinTitle = (type, n) => {
    const pi = info(type); const p = pi && pi[n - 1];
    return p ? `pin ${n} · ${p.name} — ${p.text}` : "pin " + n;
  };

  /* ───────── pinout picture (top view, notch up) ───────── */
  const COL = { in: "#4aa3ff", out: "#3ddc84", vcc: "#ff6b5e", gnd: "#b9bec8", en: "#f5c542", nc: "#6a6d75" };
  function pinoutSVG(type) {
    const def = window.SIM.IC_DEFS[type], pins = info(type), N = def.pins, half = N / 2;
    const rowH = 26, W = 300, H = half * rowH + 44, bx = 96, bw = 108;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:360px;display:block;margin:6px auto" role="img" aria-label="${def.name} pinout">`;
    s += `<defs><linearGradient id="icg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2b2d33"/><stop offset=".5" stop-color="#1a1b1f"/><stop offset="1" stop-color="#101114"/></linearGradient></defs>`;
    s += `<rect x="${bx}" y="14" width="${bw}" height="${H - 28}" rx="6" fill="url(#icg)" stroke="#4a4c55" stroke-width="1.5"/>`;
    s += `<path d="M${bx + bw / 2 - 12} 14 a12 12 0 0 0 24 0" fill="#08090a" stroke="#4a4c55" stroke-width="1.2"/>`;
    s += `<circle cx="${bx + 14}" cy="30" r="3.2" fill="#3a3c42"/>`;
    s += `<text x="${bx + bw / 2}" y="${H / 2}" fill="#c8c4b6" font-size="13" font-weight="700" text-anchor="middle" font-family="monospace" transform="rotate(-90 ${bx + bw / 2} ${H / 2})">${def.name}</text>`;
    for (let i = 0; i < half; i++) {
      const y = 40 + i * rowH;
      const L = pins[i], R = pins[N - 1 - i];
      for (const [p, side] of [[L, "L"], [R, "R"]]) {
        const c = COL[p.role];
        const x0 = side === "L" ? bx - 16 : bx + bw, x1 = side === "L" ? bx : bx + bw + 16;
        s += `<rect x="${Math.min(x0, x1)}" y="${y - 4}" width="16" height="8" rx="2" fill="#c9ccd2"/>`;
        const tx = side === "L" ? bx - 24 : bx + bw + 24;
        s += `<text x="${tx}" y="${y + 4}" fill="${c}" font-size="12" font-weight="700" text-anchor="${side === "L" ? "end" : "start"}" font-family="Inter,Arial">${p.name}</text>`;
        const nx = side === "L" ? bx + 8 : bx + bw - 8;
        s += `<text x="${nx}" y="${y + 3.5}" fill="#8d9099" font-size="9.5" font-weight="700" text-anchor="middle" font-family="monospace">${p.n}</text>`;
      }
    }
    return s + "</svg>";
  }
  function showPinout(type) {
    const def = window.SIM.IC_DEFS[type]; if (!def) return;
    const rows = info(type).filter((p) => p.role !== "nc").map((p) => `<tr><td>${p.n}</td><td style="color:${COL[p.role]};font-weight:700">${p.name}</td><td>${p.text}</td></tr>`).join("");
    window.EBAUB.modal(`
      <h2>${def.name} — ${def.desc}</h2>
      <p style="color:#8a8474;font-size:12px;margin:0 0 6px">Top view. The notch is at the top; pin 1 is the top-left pin. On the breadboard the notch faces left.</p>
      ${pinoutSVG(type)}
      <p style="font-size:12px;margin:4px 0 10px"><b style="color:${COL.in}">Blue</b> input · <b style="color:${COL.out}">green</b> output · <b style="color:${COL.vcc}">red</b> +5 V · <b style="color:${COL.gnd}">grey</b> ground · <b style="color:${COL.en}">yellow</b> enable</p>
      <details><summary style="cursor:pointer;font-size:12px;color:#c8c2b2">Pin table</summary>
        <table style="width:100%;font-size:12px;border-collapse:collapse;margin-top:6px"><tbody>${rows}</tbody></table></details>`);
  }
  window.EBAUB.showPinout = showPinout;
})();
