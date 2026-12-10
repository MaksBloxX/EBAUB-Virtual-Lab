/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — discrete.js
   Small parts that plug into the breadboard: LEDs (red / green /
   yellow), resistor, slide switch, 4-way DIP switch, 7-segment
   display, +5 V / GND stubs.

   • drawn from above like the reference circuits (dome LED, banded resistor, blue DIP switch)
   • drag to move (they snap to any hole), click to select, Delete removes
   • LEDs glow when  V(anode) − V(cathode) ≥ ~1.8 V  (330 Ω is built in)
   • every leg has a hover label (Cathode (−), Anode (+), …)
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const { EL, ELS, clamp, state, on, emit, toast, blip } = window.EBAUB;
  const NS = "http://www.w3.org/2000/svg";

  const LED_COL = {
    red:    { hi: "#ff9a8e", mid: "#e8392b", lo: "#8f150d", glow: "#ff3b2b" },
    green:  { hi: "#9af2a6", mid: "#2fb64b", lo: "#0f6a26", glow: "#3dff6a" },
    yellow: { hi: "#fff0a0", mid: "#f2c21f", lo: "#a77a05", glow: "#ffd633" }
  };
  const METAL = `<linearGradient id="dm" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7b8089"/><stop offset=".5" stop-color="#eef0f3"/><stop offset="1" stop-color="#8d929b"/></linearGradient>`;

  const defOf = (type) => window.SIM.PART_DEFS[type] || window.SIM.IC_DEFS[type];

  /* ── component values (click a resistor / capacitor to step through them) ── */
  const R_VALUES = [100, 220, 330, 470, 1000, 2200, 4700, 10000, 22000, 47000, 100000, 470000, 1000000];
  const C_VALUES = [1e-9, 10e-9, 100e-9, 1e-6, 4.7e-6, 10e-6, 47e-6, 100e-6, 470e-6];
  const fmtR = (v) => (v >= 1e6 ? +(v / 1e6).toFixed(2) + "MΩ" : v >= 1e3 ? +(v / 1e3).toFixed(2) + "kΩ" : v + "Ω");
  const fmtC = (v) => (v >= 1e-6 ? +(v * 1e6).toFixed(2) + "µF" : +(v * 1e9).toFixed(2) + "nF");
  const BAND = ["#111111", "#7a3b12", "#d32f2f", "#e8752a", "#f2c21f", "#2e9e49", "#2b6fd6", "#8e44ad", "#8a8d93", "#f0f0f0"];
  const bandsOf = (ohms) => {
    const e = Math.floor(Math.log10(ohms)), d = Math.round(ohms / Math.pow(10, e - 1));
    return [BAND[Math.floor(d / 10) % 10], BAND[d % 10], BAND[Math.max(0, Math.min(9, e - 1))]];
  };
  const valueText = (part) => (part.type === "res" ? fmtR(part.st.val || 330) : part.type === "cap" ? fmtC(part.st.val || 10e-6) : "");

  /* hover label for a leg */
  function legTip(part, pn) {
    const def = defOf(part.type);
    if (def.kind === "dipsw") return pn <= 4 ? `Switch ${pn} · output side` : `Switch ${9 - pn} · other side (join to +5 V)`;
    const nm = def.pinNames && def.pinNames[pn - 1];
    const v = valueText(part);
    return nm ? `${def.name}${v ? " " + v : ""} · ${nm}` : `${def.name} pin ${pn}`;
  }
  function legRole(part, pn) {
    const def = defOf(part.type);
    if (part.type.startsWith("led")) return pn === 2 ? "out" : "gnd";
    if (part.type === "vcc") return "vcc";
    if (part.type === "gnd") return "gnd";
    return "in";
  }

  function registerLeg(part, pn, layer) {
    const pos = window.SIM.legPos(part, pn);
    if (!pos) return;
    const pin = document.createElement("i");
    pin.className = "pin icleg";
    pin.style.cssText = `position:absolute;left:${pos.x}px;top:${pos.y}px;width:7.5px;height:7.5px;transform:translate(-50%,-50%);pointer-events:auto;z-index:31;border-radius:50%`;
    const id = "leg" + part.id + "_" + pn;
    pin.dataset.pinId = id;
    const rec = { id, el: pin, node: window.SIM.legNode(part, pn), label: "p" + pn, x: pos.x, y: pos.y, partId: part.id, fixed: true, tip: { text: legTip(part, pn), sub: `pin ${pn}`, role: legRole(part, pn) } };
    const PIN = window.EBAUB.PIN;
    PIN.byId.set(id, rec);
    if (!PIN.byNode.has(rec.node)) PIN.byNode.set(rec.node, []);
    PIN.byNode.get(rec.node).push(id);
    PIN.ids.push(id);
    layer.appendChild(pin);
  }

  /* ── drawing helpers (all coordinates are board pixels) ── */
  const svgEl = (w, h, ox, oy, inner) =>
    `<svg xmlns="${NS}" width="${w}" height="${h}" viewBox="${ox} ${oy} ${w} ${h}" style="position:absolute;left:${ox}px;top:${oy}px;overflow:visible;pointer-events:none;filter:drop-shadow(0 2.5px 2px rgba(0,0,0,.45))"><defs>${METAL}</defs>${inner}</svg>`;

  function ledArt(part, def) {
    const p1 = window.SIM.legPos(part, 1), p2 = window.SIM.legPos(part, 2);
    const dir = (part.half || 0) === 0 ? -1 : 1;              // body points away from the channel
    const xm = (p1.x + p2.x) / 2, y = p1.y;
    const c = LED_COL[def.color] || LED_COL.red;
    const id = "lg" + part.id;
    const inner = `
      <defs>
        <radialGradient id="${id}b" cx=".38" cy=".3" r=".9"><stop offset="0" stop-color="${c.hi}"/><stop offset=".45" stop-color="${c.mid}"/><stop offset="1" stop-color="${c.lo}"/></radialGradient>
        <radialGradient id="${id}h" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${c.glow}" stop-opacity=".95"/><stop offset=".55" stop-color="${c.glow}" stop-opacity=".35"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0"/></radialGradient>
      </defs>
      <g transform="translate(${xm} ${y}) scale(1 ${-dir})">
        <circle class="ledhalo" cx="0" cy="-20" r="26" fill="url(#${id}h)" opacity="0" style="mix-blend-mode:screen"/>
        <path d="M-5.25 0 V-12" stroke="url(#dm)" stroke-width="1.7" fill="none"/>
        <path d="M5.25 0 V-4.5 L6.7 -7.5 V-12" stroke="url(#dm)" stroke-width="1.7" fill="none" stroke-linejoin="round"/>
        <path d="M-9.4 -11 H9.4 V-13.4 H-9.4 Z" fill="${c.lo}" stroke="#00000066" stroke-width=".5"/>
        <path class="ledbody" d="M-8.2 -13 V-20 A8.2 8.2 0 0 1 8.2 -20 V-13 Z" fill="url(#${id}b)" stroke="#00000055" stroke-width=".6"/>
        <path d="M-8.2 -13 V-20 A8.2 8.2 0 0 1 -6.9 -23.6" fill="none" stroke="#00000033" stroke-width="2.2"/>
        <path d="M-3 -19 V-14.6 M3 -19 V-14.6 M-3 -19 H3" stroke="#00000030" stroke-width="1.3" fill="none"/>
        <ellipse cx="-3.2" cy="-24" rx="2.6" ry="1.8" fill="#ffffff" opacity=".5"/>
        <path class="ledlit" d="M-8.2 -13 V-20 A8.2 8.2 0 0 1 8.2 -20 V-13 Z" fill="${c.glow}" opacity="0"/>
      </g>`;
    const x0 = xm - 30, W = 60, y0 = dir < 0 ? y - 48 : y - 8, H = 56;
    return { html: svgEl(W, H, x0, y0, inner), hit: { x: xm - 10, y: dir < 0 ? y - 33 : y + 9, w: 20, h: 25 } };
  }

  function resArt(part) {
    const p1 = window.SIM.legPos(part, 1), p2 = window.SIM.legPos(part, 2);
    const dir = (part.half || 0) === 0 ? -1 : 1;
    const xm = (p1.x + p2.x) / 2, y = p1.y;
    const L = p2.x - p1.x, bw = Math.min(26, L - 8);
    const bands = bandsOf(part.st.val || 330);
    const bx = -bw / 2;
    const inner = `
      <g transform="translate(${xm} ${y}) scale(1 ${-dir})">
        <path d="M${-L / 2} 0 V-8 H${bx}" stroke="url(#dm)" stroke-width="1.7" fill="none" stroke-linejoin="round"/>
        <path d="M${L / 2} 0 V-8 H${bw / 2}" stroke="url(#dm)" stroke-width="1.7" fill="none" stroke-linejoin="round"/>
        <rect x="${bx}" y="-12.6" width="${bw}" height="9.2" rx="4" fill="#e3cfa0" stroke="#00000044" stroke-width=".5"/>
        <rect x="${bx}" y="-12.6" width="${bw}" height="3.4" rx="2" fill="#ffffff" opacity=".28"/>
        <rect x="${bx + 4.2}" y="-12.6" width="2.4" height="9.2" fill="${bands[0]}"/>
        <rect x="${bx + 8.4}" y="-12.6" width="2.4" height="9.2" fill="${bands[1]}"/>
        <rect x="${bx + 12.6}" y="-12.6" width="2.4" height="9.2" fill="${bands[2]}"/>
        <rect x="${bw / 2 - 5.4}" y="-12.6" width="2.4" height="9.2" fill="#c9a63a"/>
      </g>
      <text x="${xm}" y="${dir < 0 ? y - 16 : y + 22}" text-anchor="middle" font-family="Inter,Arial" font-weight="800" font-size="6.2" fill="#2b2f36" stroke="#ffffffcc" stroke-width="1.6" paint-order="stroke">${fmtR(part.st.val || 330)}</text>`;
    const x0 = xm - L / 2 - 8, W = L + 16, y0 = dir < 0 ? y - 26 : y - 4, H = 30;
    return { html: svgEl(W, H, x0, y0, inner), hit: { x: xm - bw / 2, y: dir < 0 ? y - 13 : y + 4, w: bw, h: 9.5 } };
  }

  function capArt(part) {
    const p1 = window.SIM.legPos(part, 1), p2 = window.SIM.legPos(part, 2);
    const dir = (part.half || 0) === 0 ? -1 : 1;
    const xm = (p1.x + p2.x) / 2, y = p1.y;
    const id = "cg" + part.id;
    const inner = `
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a4d55"/><stop offset=".35" stop-color="#23252a"/><stop offset="1" stop-color="#0f1013"/></linearGradient></defs>
      <g transform="translate(${xm} ${y}) scale(1 ${-dir})">
        <path d="M-5.25 0 V-8" stroke="url(#dm)" stroke-width="1.7" fill="none"/>
        <path d="M5.25 0 V-8" stroke="url(#dm)" stroke-width="1.7" fill="none"/>
        <rect x="-9.5" y="-34" width="19" height="26" rx="2.6" fill="url(#${id})" stroke="#00000088" stroke-width=".6"/>
        <ellipse cx="0" cy="-34" rx="9.5" ry="2.8" fill="#6b6f78"/>
        <ellipse cx="0" cy="-34" rx="6.5" ry="1.7" fill="#9aa0aa"/>
        <rect x="-9.5" y="-32" width="5.2" height="24" rx="1.6" fill="#c3c7cf"/>
        <text x="-6.9" y="-26" text-anchor="middle" font-family="Arial" font-weight="900" font-size="6" fill="#444">−</text>
        <text x="-6.9" y="-19" text-anchor="middle" font-family="Arial" font-weight="900" font-size="6" fill="#444">−</text>
        <text x="-6.9" y="-12" text-anchor="middle" font-family="Arial" font-weight="900" font-size="6" fill="#444">−</text>
        <path d="M-2.5 -33 V-9" stroke="#ffffff22" stroke-width="2"/>
      </g>
      <text x="${xm + 1.5}" y="${dir < 0 ? y - 15 : y + 18}" text-anchor="middle" transform="${dir < 0 ? "" : ""}" font-family="Inter,Arial" font-weight="800" font-size="5.6" fill="#e8eaee">${fmtC(part.st.val || 10e-6)}</text>`;
    return { html: svgEl(50, 52, xm - 25, dir < 0 ? y - 44 : y - 4, inner), hit: { x: xm - 10, y: dir < 0 ? y - 36 : y + 8, w: 20, h: 28 } };
  }

  function swArt(part) {
    const p1 = window.SIM.legPos(part, 1), p3 = window.SIM.legPos(part, 3);
    const dir = (part.half || 0) === 0 ? -1 : 1;
    const xm = (p1.x + p3.x) / 2, y = p1.y, W0 = (p3.x - p1.x) + 14;
    const kx = part.st.on ? -(p3.x - p1.x) / 4 : (p3.x - p1.x) / 4;
    const inner = `
      <g transform="translate(${xm} ${y}) scale(1 ${-dir})">
        <path d="M${-10.5} 0 V-5 M0 0 V-5 M10.5 0 V-5" stroke="url(#dm)" stroke-width="1.7" fill="none"/>
        <rect x="${-W0 / 2}" y="-19" width="${W0}" height="14" rx="2" fill="#2a2c33" stroke="#4a4d57" stroke-width=".8"/>
        <rect x="${-W0 / 2 + 3}" y="-14.5" width="${W0 - 6}" height="5" rx="1.5" fill="#0d0e11"/>
        <rect x="${kx - 5}" y="-17.4" width="10" height="11" rx="1.6" fill="#e9ebef" stroke="#8d929b" stroke-width=".7"/>
        <path d="M${kx - 2.4} -15.6 V-7.8 M${kx} -15.6 V-7.8 M${kx + 2.4} -15.6 V-7.8" stroke="#a9adb5" stroke-width=".7"/>
      </g>`;
    const x0 = xm - W0 / 2 - 6, W = W0 + 12, y0 = dir < 0 ? y - 26 : y - 4, H = 30;
    return { html: svgEl(W, H, x0, y0, inner), hit: { x: xm - W0 / 2, y: dir < 0 ? y - 19 : y + 5, w: W0, h: 14 } };
  }

  function stubArt(part) {
    const p = window.SIM.legPos(part, 1), dir = (part.half || 0) === 0 ? -1 : 1;
    const isV = part.type === "vcc";
    const inner = `<g transform="translate(${p.x} ${p.y}) scale(1 ${-dir})">
        <path d="M0 0 V-6" stroke="url(#dm)" stroke-width="1.7"/>
        <rect x="-8" y="-20" width="16" height="14" rx="3" fill="#16171b" stroke="${isV ? "#ff7a6d" : "#9fb0c6"}" stroke-width="1.1"/>
        <text x="0" y="-9.6" text-anchor="middle" font-family="Inter,Arial" font-weight="800" font-size="7" fill="${isV ? "#ff9a8e" : "#b9c8dc"}" transform="scale(1 ${-dir}) translate(0 ${dir < 0 ? 0 : 0})">${isV ? "+5V" : "GND"}</text></g>`;
    return { html: svgEl(30, 30, p.x - 15, dir < 0 ? p.y - 26 : p.y - 4, inner), hit: { x: p.x - 8, y: dir < 0 ? p.y - 20 : p.y + 6, w: 16, h: 14 } };
  }

  function seg7Art(part) {
    const pa = window.SIM.legPos(part, 1), ph = window.SIM.legPos(part, 8);
    const dir = (part.half || 0) === 0 ? -1 : 1;
    const x0 = pa.x - 6, w = ph.x - pa.x + 12, y = pa.y;
    // segments on a 22 × 38 digit placed in the middle
    const dw = 24, dh = 40, dx = x0 + (w - dw) / 2 - 4;
    const seg = (n, pts) => `<polygon class="s7 s7${n}" points="${pts}" fill="#2a1210"/>`;
    const t = 3.2, L = dw - 2 * t - 1.2, Hh = (dh - 3 * t) / 2;
    const segs = [
      seg(0, `${t + .8},${t * .5} ${t + .8 + L},${t * .5} ${t + L - 1},${t * 1.5} ${t + 2},${t * 1.5}`),                               // a
      seg(1, `${dw - t * .5},${t + .8} ${dw - t * .5},${t + .8 + Hh} ${dw - t * 1.5},${t + Hh - 1} ${dw - t * 1.5},${t + 2}`),         // b
      seg(2, `${dw - t * .5},${t * 2 + Hh + 1.6} ${dw - t * .5},${t * 2 + 1.6 + 2 * Hh - .8} ${dw - t * 1.5},${t * 2 + 2 * Hh - 2} ${dw - t * 1.5},${t * 2 + Hh + 2.8}`), // c
      seg(3, `${t + .8},${dh - t * .5} ${t + .8 + L},${dh - t * .5} ${t + L - 1},${dh - t * 1.5} ${t + 2},${dh - t * 1.5}`),             // d
      seg(4, `${t * .5},${t * 2 + Hh + 1.6} ${t * .5},${t * 2 + 1.6 + 2 * Hh - .8} ${t * 1.5},${t * 2 + 2 * Hh - 2} ${t * 1.5},${t * 2 + Hh + 2.8}`),                   // e
      seg(5, `${t * .5},${t + .8} ${t * .5},${t + .8 + Hh} ${t * 1.5},${t + Hh - 1} ${t * 1.5},${t + 2}`),                           // f
      seg(6, `${t + .8},${dh / 2} ${t * 1.7},${dh / 2 - t * .5} ${dw - t * 1.7},${dh / 2 - t * .5} ${dw - t - .8},${dh / 2} ${dw - t * 1.7},${dh / 2 + t * .5} ${t * 1.7},${dh / 2 + t * .5}`) // g
    ].join("");
    const body = dir < 0 ? y - 58 : y + 8;
    let legs = "";
    for (let i = 1; i <= 8; i++) { const p = window.SIM.legPos(part, i); legs += `<path d="M${p.x} ${p.y} V${dir < 0 ? body + 50 : body + 2}" stroke="url(#dm)" stroke-width="1.6"/>`; }
    const inner = `${legs}
      <rect x="${x0 - 4}" y="${body}" width="${w + 8}" height="50" rx="3" fill="#1a1b1f" stroke="#4a4d57" stroke-width=".8"/>
      <rect x="${x0 - 2}" y="${body + 2}" width="${w + 4}" height="46" rx="2" fill="#0a0b0d"/>
      <g transform="translate(${dx} ${body + 5})">${segs}<circle class="s7 s77" cx="${dw + 3}" cy="${dh - 1}" r="2" fill="#2a1210"/></g>`;
    return { html: svgEl(w + 20, 62, x0 - 10, dir < 0 ? y - 62 : y, inner), hit: { x: x0 - 4, y: body, w: w + 8, h: 50 } };
  }

  function dipArt(part) {
    const tl = window.SIM.legPos(part, 8), br = window.SIM.legPos(part, 4);
    const x0 = tl.x - 8, w = br.x - tl.x + 16, yT = tl.y, yB = br.y;
    let sliders = "", legs = "";
    for (let i = 0; i < 4; i++) {
      const cx = tl.x + i * 10.5, on = !!part.st.sw[i];
      sliders += `<rect x="${cx - 4}" y="${yT + 6}" width="8" height="${yB - yT - 12}" rx="1.6" fill="#0d4f8f"/>
        <rect class="dsl" data-i="${i}" x="${cx - 3.2}" y="${on ? yT + 7 : yB - 17}" width="6.4" height="10" rx="1.2" fill="#f4f6f8" stroke="#9aa3ad" stroke-width=".5"/>
        <text x="${cx}" y="${yB - 1.4}" text-anchor="middle" font-family="Inter,Arial" font-size="4.8" font-weight="700" fill="#cfe6ff">${i + 1}</text>`;
    }
    for (let pn = 1; pn <= 8; pn++) {
      const p = window.SIM.legPos(part, pn), top = pn > 4;
      legs += `<path d="M${p.x - 1.6} ${p.y} h3.2 V${top ? yT + 2 : yB - 2} h-3.2 Z" fill="url(#dm)"/>`;
    }
    const inner = `${legs}
      <rect x="${x0}" y="${yT - 2}" width="${w}" height="${yB - yT + 4}" rx="2.4" fill="#1a7ad0" stroke="#0b4f94" stroke-width=".8"/>
      <rect x="${x0 + 1}" y="${yT - 1}" width="${w - 2}" height="4" rx="1.5" fill="#ffffff" opacity=".18"/>
      <text x="${x0 + 3.5}" y="${yT + 6}" font-family="Inter,Arial" font-size="5" font-weight="800" fill="#ffffff">ON</text>
      ${sliders}`;
    return { html: svgEl(w + 16, yB - yT + 24, x0 - 8, yT - 12, inner), hit: { x: x0, y: yT - 2, w, h: yB - yT + 4 } };
  }

  /* ── main renderer, called from SIM.renderParts() ── */
  function renderDiscrete(part, layer) {
    const def = defOf(part.type);
    let art;
    if (part.type.startsWith("led")) art = ledArt(part, def);
    else if (part.type === "res") art = resArt(part);
    else if (part.type === "cap") art = capArt(part);
    else if (part.type === "sw") art = swArt(part);
    else if (part.type === "vcc" || part.type === "gnd") art = stubArt(part);
    else if (part.type === "seg7") art = seg7Art(part);
    else if (part.type === "dipsw") art = dipArt(part);
    else return;

    const wrap = document.createElement("div");
    wrap.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;z-index:30";
    wrap.dataset.wrapOf = part.id;
    wrap.insertAdjacentHTML("afterbegin", art.html);

    const body = document.createElement("div");
    body.className = "dipbody";
    body.dataset.partId = part.id;
    body.dataset.part = part.id;
    const h = art.hit;
    body.style.cssText = `position:absolute;left:${h.x}px;top:${h.y}px;width:${h.w}px;height:${h.h}px;pointer-events:auto;cursor:grab;border-radius:4px`;
    body.title = def.name + " — " + def.desc + "\nDrag = move · Delete = remove" + (part.type === "sw" || part.type === "dipsw" ? " · click = flip" : "") + (part.type === "res" || part.type === "cap" ? " · click = change value (" + valueText(part) + ")" : "");
    wrap.appendChild(body);
    layer.appendChild(wrap);

    for (let pn = 1; pn <= def.pins; pn++) registerLeg(part, pn, layer);
    bindInteraction(part, body, wrap, def);
  }

  /* ── click / drag ── */
  function bindInteraction(part, body, wrap, def) {
    body.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      const start = { x: e.clientX, y: e.clientY };
      const w0 = window.EBAUB.WIRING.toBoard(e.clientX, e.clientY);
      const s0 = window.EBAUB.snapBB(w0.x, w0.y);
      const grabCol = s0 ? s0.c - part.c : 0;
      let moved = false;
      const onMove = (ev) => {
        if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return;
        moved = true;
        const bb = window.EBAUB.boardBox();
        wrap.style.transform = `translate(${(ev.clientX - start.x) / bb.scale}px,${(ev.clientY - start.y) / bb.scale}px)`;
        wrap.style.opacity = ".7";
        body.style.cursor = "grabbing";
      };
      const onUp = (ev) => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        wrap.style.transform = ""; wrap.style.opacity = ""; body.style.cursor = "grab";
        if (!moved) {                                    // plain click
          if (part.type === "sw") { part.st.on = part.st.on ? 0 : 1; blip(part.st.on ? 760 : 420, 40, 0.03); window.SIM.renderParts(); emit("change"); }
          else if (part.type === "dipsw") {
            const w = window.EBAUB.WIRING.toBoard(ev.clientX, ev.clientY);
            const i = clamp(Math.round((w.x - window.SIM.legPos(part, 8).x) / 10.5), 0, 3);
            part.st.sw[i] = part.st.sw[i] ? 0 : 1; blip(part.st.sw[i] ? 760 : 420, 40, 0.03); window.SIM.renderParts(); emit("change");
          }
          else if (part.type === "res" || part.type === "cap") {
            const list = part.type === "res" ? R_VALUES : C_VALUES;
            const i = list.findIndex((x) => Math.abs(x - part.st.val) / x < 0.01);
            part.st.val = list[(i + 1) % list.length];
            blip(520, 30, 0.03); window.SIM.renderParts(); emit("change");
            toast((part.type === "res" ? "Resistor = " + fmtR(part.st.val) : "Capacitor = " + fmtC(part.st.val)) + " (আবার ক্লিক = পরের মান)", "", 1400);
          }
          if (window.EBAUB.selectPart) window.EBAUB.selectPart(part.id);
          return;
        }
        const w1 = window.EBAUB.WIRING.toBoard(ev.clientX, ev.clientY);
        const sn = window.EBAUB.snapBB(w1.x, w1.y);
        if (!sn) { toast("Breadboard-এর ওপর ছাড়ো", "warn", 1400); return; }
        const cols = window.SIM.partCols(def);
        const nc = clamp(sn.c - grabCol, 0, window.EBAUB.BB.cols - cols);
        const small = window.SIM.isSmall(def);
        const opts = small ? { half: sn.half, row: sn.row } : {};
        if (!window.SIM.canPlace(part.type, sn.u, nc, opts, part.id)) { toast("ওখানে আগে থেকেই কিছু আছে", "warn", 1400); return; }
        part.u = sn.u; part.c = nc;
        if (small) { part.half = sn.half; part.row = sn.row; }
        window.SIM.renderParts();
        window.EBAUB.relayoutPins(); window.EBAUB.rebuildHash && window.EBAUB.rebuildHash();
        if (window.EBAUB.selectPart) window.EBAUB.selectPart(part.id);
        emit("parts"); emit("change");
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    });
  }

  /* ── live painting: LED glow, 7-segment lighting ── */
  function paintDiscretes() {
    for (const part of state.parts) {
      if (!part) continue;
      if (part.type.startsWith("led")) {
        const def = defOf(part.type);
        let b = 0;
        if (state.power) {
          const va = window.SIM.valOf(window.SIM.legNode(part, 2));
          const vc = window.SIM.valOf(window.SIM.legNode(part, 1));
          if (va !== null && vc !== null && va - vc >= 1.8) b = clamp((va - vc - 1.4) / 3.2, 0.35, 1);
        }
        part.st.lit = b;
        const g = document.querySelector(`[data-wrap-of="${part.id}"]`);
        if (!g) continue;
        const halo = g.querySelector(".ledhalo"), lit = g.querySelector(".ledlit"), svg = g.querySelector("svg");
        if (halo) halo.setAttribute("opacity", b ? (0.55 + b * 0.45).toFixed(2) : "0");
        if (lit) lit.setAttribute("opacity", (b * 0.55).toFixed(2));
        if (svg) svg.style.filter = b ? `drop-shadow(0 0 ${3 + b * 6}px ${LED_COL[def.color].glow}) drop-shadow(0 2.5px 2px rgba(0,0,0,.45))` : "drop-shadow(0 2.5px 2px rgba(0,0,0,.45))";
      } else if (part.type === "seg7") {
        const g = document.querySelector(`[data-wrap-of="${part.id}"]`);
        if (!g || !part.st.segs) continue;
        const segs = part.st.segs;
        g.querySelectorAll(".s7").forEach((el, i) => {
          const lit = state.power && segs[i] === 1;
          el.setAttribute("fill", lit ? "#ff4a3a" : "#2a1210");
          el.style.filter = lit ? "drop-shadow(0 0 3px rgba(255,70,50,.9))" : "";
        });
      }
    }
  }

  window.EBAUB.renderDiscrete = renderDiscrete;
  window.EBAUB.fmtR = fmtR; window.EBAUB.fmtC = fmtC;
  window.EBAUB.paintDiscretes = paintDiscretes;
  on("simTick", paintDiscretes);
  on("parts", () => setTimeout(paintDiscretes, 0));
})();
