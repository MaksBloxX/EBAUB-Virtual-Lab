/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — schematic.js
   Auto-generated circuit diagram (IEEE/ANSI symbols) from the
   breadboard netlist:
     • real gate symbols inside each IC (NAND/AND/OR/XOR/NOT/D-FF)
     • switch symbols → the DATA switches feeding each input
     • LED symbol + 330 Ω resistor on the output
     • +5 V rail arrow, GND symbol
     • wires green (HIGH) / slate (LOW) / blue floating
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const { EL, ELS, clamp, state, on, emit, toast } = window.EBAUB;

  /* ─────────── tiny helpers ─────────── */
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function levelClass(node) {
    const v = window.SIM ? window.SIM.valOf(node) : null;
    if (v === null || v === undefined) return "float";
    if (v >= 2.0) return "hi";
    if (v <= 0.8) return "lo";
    return "mid";
  }
  function netLabel(node) {
    if (!node) return "";
    if (node.startsWith("P_5V") || node === "P_VCC" || node === "VA_P") return "+5V";
    if (node.startsWith("P_GND") || node === "VA_N") return "GND";
    if (node === "P_N5" || node === "P_VEE") return "−5V";
    if (/^SW\d$/.test(node)) return "SW" + node.slice(2);
    if (/^LED\d$/.test(node)) return "LED" + node.slice(3);
    if (/^DBA?\d+$|^DBB\d+$/.test(node)) return node;
    if (/^bb/.test(node)) return "";
    return node;
  }

  /* ─────────── symbol library ─────────── */
  const SY = {
    railPlus(x, y, label = "+5V") {
      return `<g class="sym"><line x1="${x}" y1="${y + 26}" x2="${x}" y2="${y}" stroke="currentColor" stroke-width="1.6"/>
        <path d="M${x - 7} ${y + 10} L${x + 7} ${y + 10} L${x} ${y} Z" fill="currentColor"/>
        <text x="${x + 12}" y="${y + 8}" font-size="11" font-weight="700">${esc(label)}</text></g>`;
    },
    railMinus(x, y, label = "GND") {
      return `<g class="sym"><line x1="${x}" y1="${y - 26}" x2="${x}" y2="${y - 8}" stroke="currentColor" stroke-width="1.6"/>
        <line x1="${x - 11}" y1="${y - 8}" x2="${x + 11}" y2="${y - 8}" stroke="currentColor" stroke-width="1.8"/>
        <line x1="${x - 7}" y1="${y - 3}" x2="${x + 7}" y2="${y - 3}" stroke="currentColor" stroke-width="1.6"/>
        <line x1="${x - 3}" y1="${y + 2}" x2="${x + 3}" y2="${y + 2}" stroke="currentColor" stroke-width="1.4"/>
        <text x="${x + 16}" y="${y - 4}" font-size="11" font-weight="700">${esc(label)}</text></g>`;
    },
    switchSym(x, y, closed) {
      // SPST toggle at a node
      return `<g class="sym"><line x1="${x - 20}" y1="${y}" x2="${x - 9}" y2="${y}" stroke="currentColor" stroke-width="1.5"/>
        <circle cx="${x - 8}" cy="${y}" r="2" fill="currentColor"/>
        <circle cx="${x + 8}" cy="${y}" r="2" fill="currentColor"/>
        <line x1="${x + 8}" y1="${y}" x2="${x + 18}" y2="${y}" stroke="currentColor" stroke-width="1.5"/>
        <line x1="${x - 8}" y1="${y}" x2="${x + 7}" y2="${closed ? y : y - 10}" stroke="currentColor" stroke-width="2"/></g>`;
    },
    led(x, y) {
      return `<g class="sym"><line x1="${x - 16}" y1="${y}" x2="${x - 5}" y2="${y}" stroke="currentColor" stroke-width="1.5"/>
        <path d="M${x - 5} ${y - 8} L${x + 5} ${y} L${x - 5} ${y + 8} Z" fill="none" stroke="currentColor" stroke-width="1.6"/>
        <line x1="${x + 5}" y1="${y - 8}" x2="${x + 5}" y2="${y + 8}" stroke="currentColor" stroke-width="1.8"/>
        <line x1="${x + 5}" y1="${y}" x2="${x + 16}" y2="${y}" stroke="currentColor" stroke-width="1.5"/>
        <path d="M${x - 1} ${y - 12} l5 -6M${x + 4} ${y - 12} l5 -6" stroke="currentColor" stroke-width="1.3"/>
        <path d="M${x + 14} ${y - 10} l4 0 l-2 -4 Z" fill="currentColor" opacity=".9"/></g>`;
    },
    resistor(x, y) {
      return `<g class="sym"><line x1="${x - 18}" y1="${y}" x2="${x - 13}" y2="${y}" stroke="currentColor" stroke-width="1.5"/>
        <path d="M${x - 13} ${y} l3 -5 l5 10 l5 -10 l5 10 l5 -10 l3 5" fill="none" stroke="currentColor" stroke-width="1.6"/>
        <line x1="${x + 13}" y1="${y}" x2="${x + 18}" y2="${y}" stroke="currentColor" stroke-width="1.5"/>
        <text x="${x}" y="${y + 16}" text-anchor="middle" font-size="9.5" font-weight="600">330Ω</text></g>`;
    },
    gateBox(type, x, y, w, h) {
      // x,y = centre; returns pins at left/right centres
      const left = x - w / 2, top = y - h / 2;
      let inner = "", name = "";
      const cx = x + 2, cy = y - 2;
      if (type === "7400" || type === "7408" || type === "7432" || type === "7486") {
        // ANSI distinctive shapes
        const S = Math.min(w + 18, 66), H = Math.min(h + 8, 40);
        const bx = x - S / 2 + 4, by = y - H / 2;
        let shape = "";
        if (type === "7408") shape = `<path d="M${bx} ${by} h${S * 0.35} a${H / 2} ${H / 2} 0 0 1 0 ${H} h${-S * 0.35} z" fill="none" stroke="currentColor" stroke-width="1.7"/>`;
        else if (type === "7432") shape = `<path d="M${bx} ${by} q${S * 0.55} 0 ${S * 0.8} ${H / 2} q${-S * 0.25} ${H / 2} ${-S * 0.8} ${H / 2} q${S * 0.28} ${-H / 2} 0 ${-H} z" fill="none" stroke="currentColor" stroke-width="1.7"/>`;
        else {
          // NAND / XOR: shield shape + bubble
          shape = `<path d="M${bx} ${by} h${S * 0.3} a${H / 2} ${H / 2} 0 0 1 0 ${H} h${-S * 0.3} z" fill="none" stroke="currentColor" stroke-width="1.7"/>`;
          if (type === "7400") shape += `<circle cx="${bx + S * 0.3 + H / 2 + 3.6}" cy="${y}" r="3.6" fill="#0d0e11" stroke="currentColor" stroke-width="1.5"/>`;
          if (type === "7486") shape += `<path d="M${bx - 4} ${by} q${S * 0.3} ${H / 2} 0 ${H}" fill="none" stroke="currentColor" stroke-width="1.5"/>`;
        }
        inner = `<g transform="translate(0,0)">${shape}</g>`;
      } else if (type === "7404") {
        inner = `<g><path d="M${x - 14} ${y - 12} L${x + 10} ${y} L${x - 14} ${y + 12} Z" fill="none" stroke="currentColor" stroke-width="1.7"/>
          <circle cx="${x + 14}" cy="${y}" r="4" fill="#0d0e11" stroke="currentColor" stroke-width="1.5"/></g>`;
      } else if (type === "7474") {
        inner = `<g><rect x="${x - 22}" y="${y - 17}" width="44" height="34" rx="2" fill="#0d0e11" stroke="currentColor" stroke-width="1.7"/>
          <text x="${x + 8}" y="${y - 4}" text-anchor="middle" font-size="11" font-weight="800" font-style="italic">D</text>
          <text x="${x + 8}" y="${y + 12}" text-anchor="middle" font-size="11" font-weight="800" font-style="italic">Q</text>
          <path d="M${x - 22} ${y + 8} l6 -4 v8 z" fill="currentColor"/></g>`;
      }
      return `<g class="sym gatebox">${inner}</g>`;
    }
  };

  /* ─────────── diagram builder ─────────── */
  const SM = { zoom: 1, pan: { x: 0, y: 0 }, host: null, svg: null, dragging: null };

  function sourceFor(node) {
    // returns descriptor of the driving element for a net, or null
    if (!node) return null;
    if (/^SW\d$/.test(node)) return { kind: "sw", i: +node.slice(2), label: node };
    if (/^PULSE\d$/.test(node)) return { kind: "pulse", i: +node.slice(5), label: node };
    if (/^LEVEL\d$/.test(node)) return { kind: "level", i: +node.slice(5), label: node };
    if (node === "FG_OUT") return { kind: "fg", label: "FG" };
    if (node.startsWith("P_5V") || node === "P_VCC") return { kind: "vcc", label: "+5V" };
    if (node.startsWith("P_GND")) return { kind: "gnd", label: "GND" };
    return null;
  }

  function buildDiagram() {
    /* collect gates from ICs */
    const gates = [];
    for (const part of state.parts) {
      const def = window.SIM.IC_DEFS[part.type];
      if (!def) continue;
      const inNet = (pin) => {
        const net = window.SIM.netOfNode(window.SIM.legNode(part, pin));
        return net ? net : null;
      };
      if (def.kind === "gates") {
        for (const g of window.SIM.QUAD_PINOUT) {
          gates.push({
            id: part.id + "g" + g.g, type: part.type, name: def.name, gu: g.g,
            inA: inNet(g.A), pinA: g.A, inB: inNet(g.B), pinB: g.B, out: inNet(g.Y), pinY: g.Y
          });
        }
      } else if (def.kind === "not") {
        for (const g of window.SIM.HEX_PINOUT) {
          gates.push({
            id: part.id + "g" + g.g, type: "7404", name: def.name, gu: g.g,
            inA: inNet(g.A), pinA: g.A, inB: null, pinB: null, out: inNet(g.Y), pinY: g.Y
          });
        }
      } else if (def.kind === "ff") {
        window.SIM.FF_PINOUT.forEach((p, gi) => {
          gates.push({
            id: part.id + "g" + (gi + 1), type: "7474", name: def.name, gu: gi + 1,
            inA: inNet(p.D), pinA: p.D, inB: inNet(p.CLK), pinB: p.CLK,
            inClr: inNet(p.CLR), pinClr: p.CLR, inPre: inNet(p.PRE), pinPre: p.PRE,
            out: inNet(p.Q), pinY: p.Q
          });
        });
      }
    }

    /* only meaningful gates: any of the input/output nets connected to something */
    const liveGates = gates.filter((g) =>
      (g.inA && g.inA.members.length > 1) || (g.inB && g.inB.members.length > 1) ||
      (g.out && g.out.members.length > 1));

    /* standalone wiring groups without gates → show simple circuit */
    const anyParts = state.parts.length > 0;
    return { gates, liveGates, anyParts };
  }

  function render() {
    const host = SM.host;
    if (!host) return;
    const { gates, liveGates, anyParts } = buildDiagram();

    if (!anyParts && !state.wires.length) {
      host.innerHTML = `<div class="schem-empty">
        <p><b>এখনো কোনো সার্কিট নেই</b></p>
        <p>Breadboard-এ IC বসাও (🧩 Parts) আর তার লাগাও — এখানে অটো-জেনারেটেড <b>সার্কিট ডায়াগ্রাম</b> (IEEE symbol) দেখা যাবে।</p>
        <p class="micro">উদাহরণ: Experiments → NAND gate → ⚡ Auto-setup চাপো, তারপর এখানে ফিরে আসো।</p>
      </div>`;
      return;
    }

    const N = Math.max(1, liveGates.length);
    const rowH = 112;
    const W = 700;
    const H = 100 + N * rowH + 10;
    const RAIL_P = 96, RAIL_M = 30;
    const inPanelW = Math.max(150, Math.min(196, W * 0.27));
    const gx = inPanelW + 44 + 70;     // centre of first gate column
    const gw = 78, gh = 54;

    let s = `<svg id="schemSvg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" style="width:100%;height:${Math.min(H * 0.8, 236)}px">
      <defs>
        <filter id="gloww" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <g class="schemInner">`;

    /* rails */
    s += `<g class="rail hi"><line x1="30" y1="${RAIL_P}" x2="${W - 30}" y2="${RAIL_P}" stroke="currentColor" stroke-width="2" opacity=".75"/>
      <text x="34" y="${RAIL_P - 7}" font-size="11" font-weight="800">+5 V</text></g>
      <g class="rail lo"><line x1="30" y1="${RAIL_M}" x2="${W - 30}" y2="${RAIL_M}" stroke="currentColor" stroke-width="2" opacity=".75"/>
      <text x="34" y="${RAIL_M - 7}" font-size="11" font-weight="800">GND</text></g>
      <text x="${W - 34}" y="${RAIL_M - 7}" text-anchor="end" font-size="9.5" fill="#7f8a97">${liveGates.length}/${gates.length} gates wired · live</text>`;

    const netFirst = (net) => net ? (net.members.find((m) => !/^bb/.test(m)) || net.members[0]) : null;

    if (!liveGates.length) {
      s += `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="13" fill="#8a95a3">IC বসানো আছে, কিন্তু কোনো গেটের ইনপুট/আউটপুট এখনো তারে যুক্ত হয়নি</text>
        <text x="${W / 2}" y="${H / 2 + 20}" text-anchor="middle" font-size="10.5" fill="#6c7683">pin 14 → +5V, pin 7 → GND, তারপর switch আর LED-এ তার দাও</text>`;
    }

    liveGates.forEach((g, gi) => {
      const top = RAIL_P + 26 + gi * rowH;
      const cy = top + 48;
      const GX = gx;

      /* ── switch panel ── */
      const panelX = 22, panelY = top - 2;
      const inA = g.inA, inB = g.inB, out = g.out;
      const src = (net) => net ? net.members.map(sourceFor).filter(Boolean)[0] : null;

      const drawIn = (net, pin, iy, lbl) => {
        let t = "";
        const sx = panelX + 40;
        if (!net) {
          t += `<text x="${panelX + 6}" y="${iy - 8}" font-size="9.5" font-weight="700" fill="#5d6c7e">${esc(lbl)}</text>`;
          t += `<line x1="${sx - 22}" y1="${iy}" x2="${GX - gw / 2}" y2="${iy}" class="wire float" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 4"/>`;
          return t;
        }
        const s1 = src(net);
        const cls = levelClass(netFirst(net));
        t += `<text x="${panelX + 4}" y="${iy - 13}" font-size="10" font-weight="700" fill="#93a0ae">${esc(lbl)}</text>`;
        if (s1 && s1.kind === "sw") {
          t += `<text x="${sx + 2}" y="${iy - 13}" font-size="8.5" fill="#7c8896">${state.data[s1.i] ? "1" : "0"}</text>`;
          t += SY.switchSym(sx, iy, state.data[s1.i] === 1);
        } else if (s1 && s1.kind === "pulse") {
          t += SY.switchSym(sx, iy, state.pulse[s1.i] === 1);
          t += `<text x="${sx}" y="${iy + 20}" text-anchor="middle" font-size="7.5" fill="#7c8896">PULSE</text>`;
        } else if (s1 && s1.kind === "vcc") {
          t += SY.railPlus(sx, iy - 18, "+5V");
        } else {
          t += `<circle cx="${sx}" cy="${iy}" r="3" fill="currentColor" class="${cls}"/>`;
        }
        t += `<line x1="${sx + 20}" y1="${iy}" x2="${GX - gw / 2}" y2="${iy}" class="wire ${cls}" stroke="currentColor" stroke-width="2"/>`;
        t += `<text x="${GX - gw / 2 + 4}" y="${iy - 4}" font-size="8" fill="#6c7683">${pin}</text>`;
        return t;
      };

      s += `<rect x="${panelX}" y="${panelY}" width="${inPanelW}" height="${rowH - 14}" rx="8" fill="rgba(255,255,255,.02)" stroke="rgba(255,255,255,.05)"/>`;
      s += `<text x="${panelX + 8}" y="${panelY + 14}" font-size="8.5" letter-spacing=".12em" fill="#66707c">INPUT SWITCHES</text>`;

      s += drawIn(inA, g.pinA, cy - 14, "A");
      if (g.type !== "7404") s += drawIn(inB, g.pinB, cy + 14, "B");

      /* ── gate ── */
      s += `<g class="${g.out && levelClass(netFirst(g.out)) === "hi" ? "hi" : ""}">${SY.gateBox(g.type, GX, cy, gw, gh)}</g>`;
      s += `<text x="${GX}" y="${cy + gh / 2 + 16}" text-anchor="middle" font-size="9" fill="#7c8896">U${gi + 1} · ${g.name.replace("SN", "")}${g.gu ? " (" + g.gu + ")" : ""}</text>`;

      if (g.type === "7474") {
        s += `<text x="${GX - gw / 2 + 4}" y="${cy + 22}" font-size="7.5" fill="#6c7683">CLK</text>`;
      }

      /* ── output → R → LED → GND ── */
      const ox = GX + gw / 2;
      if (out) {
        const cls = levelClass(netFirst(out));
        s += `<line x1="${ox}" y1="${cy}" x2="${ox + 18}" y2="${cy}" class="wire ${cls}" stroke="currentColor" stroke-width="2"/>`;
        s += `<text x="${ox + 2}" y="${cy - 5}" font-size="8" fill="#6c7683">${g.pinY}</text>`;
        s += `<g class="${cls}">${SY.resistor(ox + 38, cy)}</g>`;
        s += `<line x1="${ox + 56}" y1="${cy}" x2="${ox + 72}" y2="${cy}" class="wire ${cls}" stroke="currentColor" stroke-width="2"/>`;
        s += `<g class="${cls === "hi" ? "ledOn" : cls}">${SY.led(ox + 94, cy)}</g>`;
        s += `<line x1="${ox + 110}" y1="${cy}" x2="${ox + 146}" y2="${cy}" class="wire ${cls}" stroke="currentColor" stroke-width="2"/>`;
        s += `<line x1="${ox + 146}" y1="${cy}" x2="${ox + 146}" y2="${RAIL_M}" class="wire lo" stroke="currentColor" stroke-width="1.5"/>`;
        s += `<text x="${ox + 2}" y="${cy + 26}" font-size="9" fill="#7c8896">${esc(netLabel(netFirst(out)))}</text>`;
        s += `<text x="${ox + 118}" y="${cy + 16}" font-size="8" fill="#6c7683">LED</text>`;
      } else {
        s += `<line x1="${ox}" y1="${cy}" x2="${ox + 40}" y2="${cy}" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 4" class="float"/>`;
        s += `<text x="${ox + 4}" y="${cy - 5}" font-size="8" fill="#6c7683">${g.pinY}</text>`;
        s += `<text x="${ox + 12}" y="${cy + 16}" font-size="8.5" fill="#5d6c7e">open</text>`;
      }

      /* ── pull-up note for CLR/PRE on FF ── */
      if (g.type === "7474") {
        const clrOK = g.inClr && levelClass(netFirst(g.inClr)) === "hi";
        s += `<text x="${GX}" y="${cy - gh / 2 - 7}" text-anchor="middle" font-size="8" fill="${clrOK ? "#69d68a" : "#e8a33d"}">${clrOK ? "CLR, PRE → +5V ✓" : "CLR/PRE floating — +5V দাও"}</text>`;
      }
    });

    s += `</g></svg>`;
    host.innerHTML = s;

    /* live chips */
    const chips = liveGates.map((g, i) => {
      const f = (net) => net ? levelClass(netFirst(net)) : "float";
      const t = (x) => x === "hi" ? 1 : x === "lo" ? 0 : "?";
      const o = f(g.out);
      return `<span class="schchip ${o === "hi" ? "hi" : o === "lo" ? "lo" : "fl"}">U${i + 1} ${g.name.replace("SN", "")}: ${t(f(g.inA))}${g.type !== "7404" ? "," + t(f(g.inB)) : ""} → <b>${t(o)}</b></span>`;
    }).join("");
    if (chips) host.insertAdjacentHTML("beforeend", `<div class="schchips">${chips}</div>`);
  }

  /* ─────────── live refresh (throttled) ─────────── */
  let raf = 0, last = 0;
  function liveLoop() {
    raf = requestAnimationFrame(liveLoop);
    const now = performance.now();
    if (now - last < 280) return;
    last = now;
    if (!SM.host) return;
    const tabNets = EL("#tab-schem");
    if (!tabNets || !tabNets.classList.contains("active")) return;
    render();
  }

  /* ─────────── init ─────────── */
  function init() {
    SM.host = EL("#schemHost");
    if (!SM.host) return;
    render();
    window.EBAUB.on("parts", () => { clearTimeout(SM.t); SM.t = setTimeout(render, 50); });
    window.EBAUB.on("change", () => { clearTimeout(SM.t); SM.t = setTimeout(render, 120); });
    liveLoop();
    // zoom / pan
    SM.host.addEventListener("wheel", (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      SM.zoom = clamp(SM.zoom * (e.deltaY < 0 ? 1.12 : 0.9), 0.6, 3);
      const inner = SM.host.querySelector(".schemInner");
      if (inner) inner.style.transform = `scale(${SM.zoom})`;
    }, { passive: false });
    EL("#schemZoomIn") && EL("#schemZoomIn").addEventListener("click", () => {
      SM.zoom = clamp(SM.zoom + 0.15, 0.6, 3);
      const inner = SM.host.querySelector(".schemInner");
      if (inner) inner.style.transform = `scale(${SM.zoom})`;
    });
    EL("#schemZoomOut") && EL("#schemZoomOut").addEventListener("click", () => {
      SM.zoom = clamp(SM.zoom - 0.15, 0.6, 3);
      const inner = SM.host.querySelector(".schemInner");
      if (inner) inner.style.transform = `scale(${SM.zoom})`;
    });
    EL("#schemFit") && EL("#schemFit").addEventListener("click", () => {
      SM.zoom = 1;
      const inner = SM.host.querySelector(".schemInner");
      if (inner) inner.style.transform = "scale(1)";
    });
    // export SVG
    EL("#schemDl") && EL("#schemDl").addEventListener("click", () => {
      const svg = SM.host.querySelector("svg");
      if (!svg) return;
      const clone = svg.cloneNode(true);
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      clone.setAttribute("style", "background:#0d0e11");
      const blob = new Blob([clone.outerHTML], { type: "image/svg+xml" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "ebaub-schematic.svg";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 500);
      toast("Schematic সেভ হয়েছে · ebaub-schematic.svg", "good");
    });
    window.SCHEM = { render, get zoom() { return SM.zoom; } };
    window.SIM.setSymbolHook((part, hovering) => {
      // (hover hook reserved for future inline symbols)
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
