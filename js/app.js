/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — app.js
   Main loop, parts tray, net monitor, guide, save/load, help,
   fit-to-screen, panel guide highlight.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const { EL, ELS, clamp, state, on, emit, toast, modal, closeModal, blip, WIRE_COLORS, uid } = window.EBAUB;

  /* ═════════ main loop ═════════ */
  let rafId = 0, lastNets = 0;
  function loop(t) {
    const tSec = performance.now() / 1000;
    if (window.SIM) window.SIM.tick(tSec);
    // net monitor throttle
    const now = performance.now();
    if (now - lastNets > 420) { lastNets = now; renderNets(); }
    rafId = requestAnimationFrame(loop);
  }

  /* ═════════ parts panel + placement (drag & drop, with snap preview) ═════════ */
  const CATALOG = [
    { cat: "Logic Gates", items: [
      ["7400", "NAND ×4", "Quad 2-input NAND"],
      ["7408", "AND ×4", "Quad 2-input AND"],
      ["7432", "OR ×4", "Quad 2-input OR"],
      ["7486", "XOR ×4", "Quad 2-input XOR"],
      ["7400T", "XNOR ×4", "Quad 2-input XNOR"],
      ["7404", "NOT ×6", "Hex inverter"],
      ["7402", "NOR ×4", "Quad 2-input NOR"],
      ["7427", "NOR ×3", "Triple 3-input NOR"]
    ]},
    { cat: "Arithmetic / Data", items: [
      ["7483", "ADDER4", "4-bit full adder"],
      ["7485", "CMP4", "4-bit comparator"],
      ["74151", "MUX 8:1", "8-channel multiplexer"],
      ["74157", "MUX 2:1 ×4", "Quad 2:1 multiplexer"],
      ["74138", "DEC 3:8", "3-to-8 decoder"]
    ]},
    { cat: "Sequential", items: [
      ["7474", "D-FF ×2", "Dual D flip-flop"],
      ["7495", "SHIFT4", "4-bit shift register"],
      ["74160", "CTR 10", "Decade counter"],
      ["74193", "CTR U/D", "4-bit up/down counter"]
    ]},
    { cat: "Timer", items: [
      ["555", "NE555 timer", "Astable flasher (R1, R2, C)"]
    ]},
    { cat: "Discrete", items: [
      ["led", "LED · Red", "330 Ω built in"],
      ["ledg", "LED · Green", "330 Ω built in"],
      ["ledy", "LED · Yellow", "330 Ω built in"],
      ["res", "Resistor", "click it to change the value"],
      ["cap", "Capacitor", "electrolytic, click to change value"],
      ["sw", "Slide switch", "SPDT — click to flip"],
      ["dipsw", "DIP switch ×4", "ON joins pin n to pin 9−n"],
      ["seg7", "7-segment", "a…g + dp, common built in"],
      ["vcc", "+5V stub", "gives +5 V to a column"],
      ["gnd", "GND stub", "gives ground to a column"]
    ]}
  ];

  let trayMode = { placing: null };
  const defOf = (type) => window.SIM.IC_DEFS[type] || window.SIM.PART_DEFS[type];

  function buildTray() {
    const list = EL("#trayList");
    let html = "";
    for (const g of CATALOG) {
      html += `<div class="tray-cat">${g.cat}</div>`;
      for (const [type, title, desc] of g.items) {
        const d = defOf(type);
        if (!d) continue;
        const disc = !!window.SIM.PART_DEFS[type];
        html += `<button class="part" type="button" data-type="${type}" data-search="${(title + " " + desc + " " + type).toLowerCase()}">
          <span class="ico ${disc ? "discico" : ""}">${disc ? (type === "seg7" ? "8." : title.slice(0, 3)) : type.replace("T", "")}</span>
          <span><b>${title}</b><small>${desc}${d.pins ? " · " + d.pins + " pin" : ""}</small></span>${disc || type === "dipsw" ? "" : `<span class="pinfo" data-info="${type}" title="Pinout">i</span>`}</button>`;
      }
    }
    list.innerHTML = html;

    const search = EL("#traySearch");
    search.addEventListener("input", () => {
      const q = search.value.toLowerCase().trim();
      ELS(".part", list).forEach((b) => { b.style.display = !q || b.dataset.search.includes(q) ? "" : "none"; });
      ELS(".tray-cat", list).forEach((cat) => {
        let any = false, n = cat.nextElementSibling;
        while (n && !n.classList.contains("tray-cat")) { if (n.style.display !== "none") { any = true; break; } n = n.nextElementSibling; }
        cat.style.display = any ? "" : "none";
      });
    });

    /* press → click-to-place, or drag-and-drop onto the breadboard */
    ELS(".part", list).forEach((b) => b.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      if (e.target.closest(".pinfo")) { window.EBAUB.showPinout(e.target.closest(".pinfo").dataset.info); return; }
      const type = b.dataset.type, sx = e.clientX, sy = e.clientY;
      let dragging = false, chip = null;
      const move = (ev) => {
        if (!dragging && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
        if (!dragging) {
          dragging = true;
          startPlacement(type, true);
          hidePanelKeepPlacing();
          chip = document.createElement("div");
          chip.className = "dragghost";
          chip.textContent = (defOf(type).name || type);
          document.body.appendChild(chip);
        }
        chip.style.left = ev.clientX + "px"; chip.style.top = ev.clientY + "px";
        previewAt(ev.clientX, ev.clientY);
      };
      const up = (ev) => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        if (chip) chip.remove();
        if (dragging) {
          if (!placeAt(ev.clientX, ev.clientY)) cancelPlacement();
        } else {
          startPlacement(type);
          hidePanelKeepPlacing();          // the panel covers the breadboard — get it out of the way
        }
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    }));
    ELS("#ppClose").forEach ? 0 : 0;
    EL("#ppClose").addEventListener("click", () => openTray(false));
  }

  /* hide the floating panel without cancelling the part that is being placed */
  function hidePanelKeepPlacing() {
    EL("#partsPanel").hidden = true;
    EL("#trayB").classList.remove("on");
  }

  function openTray(show) {
    const panel = EL("#partsPanel");
    const want = show === undefined ? panel.hidden : show;
    panel.hidden = !want;
    EL("#trayB").classList.toggle("on", want);
    if (want) { setTimeout(() => EL("#traySearch").focus({ preventScroll: true }), 30); }
    else cancelPlacement();
  }

  function startPlacement(type, fromDrag) {
    trayMode.placing = type;
    document.body.classList.add("placing");
    ELS(".part").forEach((p) => p.classList.toggle("on", p.dataset.type === type));
    if (!fromDrag) toast((defOf(type).name || type) + " — breadboard-এ ক্লিক করে বসাও (Esc = বাতিল)", "", 2400);
  }
  function cancelPlacement() {
    trayMode.placing = null;
    document.body.classList.remove("placing");
    ELS(".part.on").forEach((p) => p.classList.remove("on"));
    removeGhost();
  }
  function removeGhost() { const g = EL("#ghostPart"); if (g) g.remove(); }

  /* where would this part land if dropped at (clientX, clientY)? */
  function plan(type, clientX, clientY) {
    const w = window.EBAUB.WIRING.toBoard(clientX, clientY);
    const sn = window.EBAUB.snapBB(w.x, w.y);
    if (!sn) return null;
    const BB = window.EBAUB.BB, S = window.SIM;
    const def = defOf(type), small = S.isSmall(def), cols = S.partCols(def);
    const c = clamp(sn.c - Math.floor((cols - 1) / 2), 0, BB.cols - cols);
    const opts = small ? { half: sn.half, row: sn.row } : {};
    return { u: sn.u, c, cols, small, opts, free: S.canPlace(type, sn.u, c, opts) };
  }
  function previewAt(clientX, clientY) {
    const type = trayMode.placing;
    if (!type) return;
    const p = plan(type, clientX, clientY);
    let g = EL("#ghostPart");
    if (!p) { if (g) g.style.display = "none"; return; }
    if (!g) {
      g = document.createElement("div");
      g.id = "ghostPart"; g.className = "ghostpart";
      EL("#board").appendChild(g);
    }
    const BB = window.EBAUB.BB, P = BB.P, S = window.SIM;
    let left, top, width, height;
    if (p.small) {
      const half = p.opts.half, row = p.opts.row;
      const a = window.EBAUB.holeXY(p.u, p.c, half, row);
      left = a.x - P * 0.7; width = (p.cols - 1) * P + P * 1.4;
      if (half === 0) { top = a.y - 34; height = 40; } else { top = a.y - 6; height = 40; }
    } else {
      const a = window.EBAUB.holeXY(p.u, p.c, 0, 4), b = window.EBAUB.holeXY(p.u, p.c + p.cols - 1, 1, 0);
      left = a.x - P * 0.6; width = (p.cols - 1) * P + P * 1.2; top = a.y - 5; height = b.y - a.y + 10;
    }
    g.style.display = "flex";
    g.style.left = left + "px"; g.style.top = top + "px"; g.style.width = width + "px"; g.style.height = height + "px";
    g.classList.toggle("bad", !p.free);
    g.textContent = p.free ? (defOf(type).name || type) : "✕";
  }
  function placeAt(clientX, clientY) {
    const type = trayMode.placing;
    if (!type) return false;
    const p = plan(type, clientX, clientY);
    if (!p) { toast("Breadboard-এর ওপর ছাড়ো", "warn", 1500); return false; }
    if (!p.free) { toast("ওখানে আগে থেকেই কিছু আছে", "warn", 1500); return false; }
    const part = window.SIM.placePart(type, p.u, p.c, 4, p.opts);
    if (part) {
      cancelPlacement(); window.EBAUB.rebuildHash(); if (window.EBAUB.selectPart) window.EBAUB.selectPart(part.id);
      openTray(false);                      // the panel covers the left of the board — close it so the sockets are reachable
    }
    return !!part;
  }

  function initPlacement() {
    const vp = EL("#viewport");
    vp.addEventListener("pointermove", (e) => { if (trayMode.placing) previewAt(e.clientX, e.clientY); });
    vp.addEventListener("click", (e) => {
      if (!trayMode.placing) return;
      if (e.target.closest("#partsPanel,.vp-tools,.vp-zoom,.vp-status")) return;
      e.stopPropagation(); e.preventDefault();
      placeAt(e.clientX, e.clientY);
    }, true);
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") cancelPlacement();
      if ((e.key === "i" || e.key === "I") && !e.ctrlKey && !e.metaKey && !e.shiftKey && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) {
        const p = selPart && state.parts.find((x) => x.id === selPart);
        if (p && window.SIM.IC_DEFS[p.type]) window.EBAUB.showPinout(p.type);
      }
    });
  }

  /* ═════════ selection (ICs) + Delete ═════════ */
  let selPart = null;
  function selectPart(id, quiet) {
    selPart = id || null;
    ELS("#partLayer .dipbody").forEach((el) => el.classList.toggle("sel", el.dataset.partId === selPart));
    if (id && !quiet) window.EBAUB.WIRING.selectWire(null);
  }
  function deleteSelectedPart() {
    if (!selPart) return false;
    const id = selPart; selPart = null;
    window.SIM.removePart(id);
    window.EBAUB.rebuildHash();
    toast("পার্ট সরানো হলো", "", 1200);
    return true;
  }
  window.EBAUB.selectPart = selectPart;
  window.EBAUB.deleteSelectedPart = deleteSelectedPart;
  on("parts", () => { if (selPart && !state.parts.some((p) => p.id === selPart)) selPart = null; ELS("#partLayer .dipbody").forEach((el) => el.classList.toggle("sel", el.dataset.partId === selPart)); });

  /* ═════════ net monitor ═════════ */
  let netFilter = "";
  const WATCH = [
    ["P_VCC", "+VCC"], ["P_5V", "+5V"], ["P_GND", "GND"], ["P_N5", "−5V"], ["FG_OUT", "FG SQ"], ["FG_SINE", "FG SINE"], ["FG_TRI", "FG TRI"],
    ["SW0", "SW0"], ["SW1", "SW1"], ["SW2", "SW2"], ["SW3", "SW3"], ["SW4", "SW4"], ["SW5", "SW5"], ["SW6", "SW6"], ["SW7", "SW7"],
    ["LEVEL0", "LEVEL0"], ["LEVEL1", "LEVEL1"], ["PULSE0", "PULSE0"], ["PULSE1", "PULSE1"],
    ["LED0", "LED0"], ["LED1", "LED1"], ["LED2", "LED2"], ["LED3", "LED3"], ["LED4", "LED4"], ["LED5", "LED5"], ["LED6", "LED6"], ["LED7", "LED7"],
    ["PROBE_IN", "PROBE IN"], ["DVM_P", "DVM +"], ["DVM_N", "DVM −"], ["SPK_P", "SPK +"], ["f0_Q", "FF1 Q"], ["f1_Q", "FF2 Q"],
    ["DBA1", "DB-A 1"], ["DBA2", "DB-A 2"], ["DBA3", "DB-A 3"], ["DBB1", "DB-B 1"]
  ];
  function doctorScan() {
    const out = [];
    const S = window.SIM;
    if (!state.power) out.push(["bad", "✗", "Power বন্ধ — বোর্ডের পাওয়ার সুইচ চালু করো (P)"]);
    else out.push(["ok", "✓", "Power চালু আছে"]);
    const shorts = S.shortNets();
    if (shorts.length) out.push(["bad", "✗", "Short বা দুটো আউটপুট একসাথে জোড়া: " + shorts.join(" · ") + " — কোনো আউটপুট সরাসরি GND বা আরেকটা আউটপুটে যাচ্ছে কি না দেখো"]);
    for (const part of state.parts) {
      const def = S.IC_DEFS[part.type];
      if (!def) continue;                                   // discrete parts have no supply pins
      const { vcc: vccPin, gnd: gndPin } = S.supplyPins(def);
      const vcc = S.logicAt(S.legNode(part, vccPin));
      const gnd = S.logicAt(S.legNode(part, gndPin));
      if (vcc !== 1) out.push(["bad", "✗", `${def.name}: pin ${vccPin} (VCC) +5V পাচ্ছে না — IC চলবে না`]);
      else if (gnd !== 0) out.push(["bad", "✗", `${def.name}: pin ${gndPin} (GND) গ্রাউন্ডে যায়নি`]);
      else out.push(["ok", "✓", `${def.name}: পাওয়ার ঠিক (pin ${vccPin} → +5V, pin ${gndPin} → GND)`]);
      if (def.kind === "timer555") {
        const t = S.timer555(part);
        if (t.err) out.push(["warn", "•", `${def.name}: ${t.err}`]);
        else out.push(["ok", "✓", `${def.name}: astable চলছে — f ≈ ${t.f < 10 ? t.f.toFixed(2) : t.f.toFixed(0)} Hz (HIGH ${(t.T1 * 1000).toFixed(0)} ms, LOW ${(t.T2 * 1000).toFixed(0)} ms)`]);
        if (S.logicAt(S.legNode(part, 4)) === 0) out.push(["warn", "•", `${def.name}: RESET (pin 4) LOW — আউটপুট বন্ধ। pin 4 → +5 V দাও`]);
        continue;
      }
      const info = window.EBAUB.pinInfo(part.type) || [];
      const outs = info.filter((p) => p.role === "out"), ins = info.filter((p) => p.role === "in" || p.role === "en");
      const used = (p) => { const net = S.netOfNode(S.legNode(part, p.n)); return net && net.members.length > 1; };
      if (outs.length && !outs.some(used)) out.push(["warn", "•", `${def.name}: কোনো আউটপুট কোথাও জোড়া নেই — আউটপুট একটা LED-এ দাও`]);
      // open inputs matter only on gates/channels the student is actually using (a quad IC has 4 gates; 1 is enough)
      const grp = (p) => { const m = /^(\d)/.exec(p.name); return m ? m[1] : "*"; };
      const usedGroups = new Set(info.filter((p) => (p.role === "in" || p.role === "out" || p.role === "en") && used(p)).map(grp));
      const open = ins.filter((p) => !used(p) && (grp(p) === "*" || usedGroups.has(grp(p))));
      if (open.length) out.push(["warn", "•", `${def.name}: ${open.length}টা ইনপুট খোলা (${open.slice(0, 6).map((p) => p.name).join(", ")}${open.length > 6 ? "…" : ""}) — switch বা +5V/GND-এ জোড়ো`]);
    }
    if (state.parts.length === 0 && state.wires.length) out.push(["warn", "•", "কোনো IC নেই — Parts থেকে IC টেনে এনে breadboard-এ বসাও"]);
    if (!state.wires.length && state.parts.length === 0) out.push(["warn", "•", "বোর্ড খালি — Experiments ট্যাব থেকে একটা ল্যাব বেছে নাও"]);
    return out;
  }

  function renderNets() {
    const tab = EL("#tab-nets");
    if (!tab || !tab.classList.contains("active") || !window.SIM) return;
    const rows = WATCH.map(([node, label]) => {
      const rec = window.SIM.netOfNode(node);
      const v = rec ? rec.value : null;
      const conflict = rec && rec.conflict;
      const lg = v === null || v === undefined ? (conflict ? "bad" : "") : v >= 2 ? "hi" : "lo";
      return `<div class="net-item"><span class="lvl ${lg}"></span>${label}<span class="v">${v === null || v === undefined ? (conflict ? "conflict" : "—") : (v / 5).toFixed(2)}</span></div>`;
    });
    // IC outputs
    for (const part of state.parts) {
      const def = window.SIM.IC_DEFS[part.type];
      if (!def) continue;
      for (const p of (window.EBAUB.pinInfo(part.type) || []).filter((q) => q.role === "out")) {
        const v = window.SIM.valOf(window.SIM.legNode(part, p.n));
        const lg = v === null ? "" : v >= 2 ? "hi" : "lo";
        rows.push(`<div class="net-item"><span class="lvl ${lg}"></span>${def.name} ${p.name} <small>p${p.n}</small><span class="v">${v === null ? "—" : (v / 5).toFixed(2)}</span></div>`);
      }
    }
    const doc = doctorScan();
    tab.innerHTML = `
      <div class="doctor">
        <button class="btn sm" id="docRun">🩺 Circuit Doctor — Scan</button>
        <span class="dstat" id="docStat">${doc.filter((d) => d[0] === "ok").length} ✓ · ${doc.filter((d) => d[0] === "warn").length} ⚠ · ${doc.filter((d) => d[0] === "bad").length} ✗</span>
      </div>
      <div class="doc-out" id="docOut">
        ${doc.map((d) => `<div class="doc-row ${d[0]}"><span>${d[1]}</span><div>${d[2]}</div></div>`).join("")}
      </div>
      <h4 style="margin:4px 0 8px;font:700 10.5px/1 Inter,sans-serif;letter-spacing:.14em;color:#9d9788">NET VOLTAGES · লাইভ</h4>
      <div class="nets-grid">${rows.join("")}</div>
      <p class="micro" style="margin-top:8px;text-align:left">মানগুলো ৫V স্কেলে — 1.00 = HIGH, 0.00 = LOW, — = float/open</p>`;
    const runB = EL("#docRun");
    if (runB) runB.addEventListener("click", () => {
      const d2 = doctorScan();
      const docOut = EL("#docOut"), stat = EL("#docStat");
      if (docOut) docOut.innerHTML = d2.map((d) => `<div class="doc-row ${d[0]}"><span>${d[1]}</span><div>${d[2]}</div></div>`).join("");
      if (stat) stat.textContent = `${d2.filter((d) => d[0] === "ok").length} ✓ · ${d2.filter((d) => d[0] === "warn").length} ⚠ · ${d2.filter((d) => d[0] === "bad").length} ✗`;
      window.EBAUB.blip(600, 50, 0.04);
    });
  }

  /* ═════════ guide panel ═════════ */
  const GUIDE = [
    ["power", "Power · পাওয়ার", "ওপরের সুইচ ওপরে তুললে বোর্ড চালু হয় (কীবোর্ডে P)। লাল LED জ্বললে পাওয়ার আছে। শর্ট সার্কিট হলে নিচের চারটা LED সতর্ক করে।"],
    ["psu", "DC Power Supply", "+5V, GND, −5V সকেট থেকে তার টেনে সার্কিটে পাওয়ার দাও। দুটো সবুজ knob দিয়ে +V (0 থেকে +5V) আর −V (0 থেকে −5V) বদলাও।"],
    ["probe", "Logic Probe", "IN সকেটে যে তার লাগাবে তার অবস্থা দেখাবে: HIGH হলে সবুজ, LOW হলে লাল, ফাঁকা হলে হলুদ। GND সকেট গ্রাউন্ডে দাও।"],
    ["fg", "Function Generator", "তিনটা আউটপুট একসাথে চলে: sine, triangle, square। RANGE knob দিয়ে ফ্রিকোয়েন্সির ধাপ (10 Hz থেকে 100 kHz), বড় হলুদ knob দিয়ে সূক্ষ্ম মান ঠিক করো। AMPLITUDE দিয়ে sine/triangle-এর উচ্চতা।"],
    ["db25", "25-pin D Connector", "A আর B দুটো পোর্ট। প্রতিটা ছিদ্র একটা আলাদা সংযোগ — শুধু তার লাগানোর জন্য।"],
    ["led8", "8-bit LED Display", "প্রতিটা LED-এর নিচের সকেটে সিগন্যাল দাও। HIGH হলে LED জ্বলে। LED 0 থেকে 7।"],
    ["pulse", "Pulse Switches", "বোতাম চেপে ধরলে 1, ছাড়লে 0 — ক্লক পালস দেওয়ার জন্য। কীবোর্ডে Z আর X।"],
    ["level", "Level Switches", "সুইচ ওপরে = +5V, নিচে = −5V। কীবোর্ডে Shift+8 আর Shift+9।"],
    ["data", "Data Switches 0–7", "ওপরে = 1, নিচে = 0। কীবোর্ডে Shift+0 থেকে Shift+7। ওপরের বারে বাইনারি মান দেখা যায়; +1 চাপলে বাইনারি গণনা হয়, 0 আর FF দিয়ে সব নিচে/ওপরে।"],
    ["meter", "Current Meter", "কাঁটা দেখায় বোর্ডের মোট কারেন্ট। IC বসিয়ে পাওয়ার দিলে কাঁটা একটু সরে।"],
    ["spk", "Speaker", "+ আর − সকেটে অডিও সিগন্যাল দাও। Function Generator-এর square আউটপুট জুড়লে টোন শোনা যাবে।"],
    ["dvm", "Digital Voltmeter", "+ সকেট মাপার পয়েন্টে, − সকেট GND-তে। Knob দিয়ে রেঞ্জ বাছো (200m, 2V, 20V, 200V)। খোলা থাকলে ---- দেখায়।"],
    ["ff", "Flip Flop", "দুটো আলাদা D flip-flop। ক্লকের উঠতি ধারে D-এর মান Q-তে যায়। CLR = 0 দিলে Q = 0, PRE = 0 দিলে Q = 1। VCC আর GND-তে পাওয়ার দিতে ভুলো না।"],
    ["io", "I/O Connectors", "প্রতিটা সারির ছোট সকেট, লাল জ্যাক আর BNC — তিনটাই একই সংযোগ। যেকোনো একটায় তার দাও।"]
  ];
  function renderGuide() {
    const tab = EL("#tab-guide");
    if (!tab) return;
    tab.innerHTML = `<div class="guide-grid">${GUIDE.map(([k, t, d]) => `
      <div class="guide-card" data-key="${k}" style="cursor:pointer" title="বোর্ডে দেখতে ক্লিক করো"><h4><span class="dot"></span>${t}</h4><p>${d}</p></div>`).join("")}
      <div class="guide-card"><h4><span class="dot"></span>Mouse · Touch</h4>
        <p><b>Scroll</b> = zoom · ফাঁকা জায়গায় <b>টেনে</b> বোর্ড সরানো · <b>Double-click</b> = পুরো বোর্ড · দুই আঙুলে pinch করে zoom। হোল থেকে হোলে <b>টেনে</b> তার লাগাও; তার বা IC ক্লিক করে <span class="kbd">Delete</span>।</p>
      </div>
      <div class="guide-card"><h4><span class="dot"></span>Shortcuts</h4>
        <p><span class="kbd">P</span> power · <span class="kbd">0</span> fit · <span class="kbd">B</span> breadboard · <span class="kbd">+</span> <span class="kbd">−</span> zoom · <span class="kbd">V</span> <span class="kbd">W</span> <span class="kbd">H</span> select/wire/pan · <span class="kbd">1</span>–<span class="kbd">8</span> তারের রং · <span class="kbd">Ctrl</span>+<span class="kbd">Z</span> / <span class="kbd">Y</span> undo/redo · <span class="kbd">Esc</span> বাতিল</p>
      </div></div>`;
    ELS(".guide-card[data-key]", tab).forEach((card) => {
      card.addEventListener("click", () => emit("highlight", card.dataset.key));
    });
  }

  /* panel guide highlight: glow the module and zoom the view to it */
  function initPanelGuide() {
    const map = {};
    ELS("[data-guide]").forEach((el) => { map[el.dataset.guide] = el; });
    let t = 0;
    on("highlight", (key) => {
      Object.values(map).forEach((el) => el.classList.remove("glowmod"));
      clearTimeout(t);
      const el = key && map[key];
      if (!el) return;
      el.classList.add("glowmod");
      window.EBAUB.VIEW.focusRect({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }, 70);
      t = setTimeout(() => el.classList.remove("glowmod"), 4500);
    });
  }

  /* ═════════ palette ═════════ */
  function initPalette() {
    const pal = EL("#palette");
    if (!pal) return;
    const paint = (i) => {
      ELS("i", pal).forEach((x, k) => x.classList.toggle("on", k === i));
    };
    ELS("i", pal).forEach((x) => {
      x.addEventListener("click", () => {
        const i = +x.dataset.c;
        window.EBAUB.WIRING.setColor(i);
        try { localStorage.setItem("ebaubWireColor2", String(i)); } catch (e) { /* ignore */ }
        paint(i);
        const changed = window.EBAUB.WIRING.recolorSelected(WIRE_COLORS[i].v);
        toast(changed ? "তারের রং বদলে " + WIRE_COLORS[i].n + " হলো" : "নতুন তারের রং: " + WIRE_COLORS[i].n + " — এবার দুই পিনে ক্লিক করো", "", 1500);
      });
    });
    paint(window.EBAUB.WIRING.colorIdx);
  }

  /* ═════════ save / load ═════════ */
  function encPin(id) {
    const p = window.EBAUB.PIN.byId.get(id);
    if (!p) return null;
    if (p.partId) {
      const idx = state.parts.findIndex((x) => x.id === p.partId);
      if (idx < 0) return null;
      const pinNo = +id.split("_").pop();
      return `leg:${idx}:${pinNo}`;
    }
    const arr = window.EBAUB.PIN.byNode.get(p.node) || [];
    const k = arr.indexOf(id);
    return `pin:${p.node}:${k < 0 ? 0 : k}`;
  }
  function decPin(str) {
    if (typeof str !== "string") return null;
    if (str.startsWith("leg:")) {
      const [, i, pin] = str.split(":");
      const part = state.parts[+i];
      return part ? `leg${part.id}_${pin}` : null;
    }
    if (str.startsWith("pin:")) {
      const rest = str.slice(4);
      const cut = rest.lastIndexOf(":");
      const node = rest.slice(0, cut), k = +rest.slice(cut + 1);
      const arr = window.EBAUB.PIN.byNode.get(node) || [];
      return arr[k] || arr[0] || null;
    }
    // legacy full id
    return window.EBAUB.PIN.byId.has(str) ? str : null;
  }

  function serialize() {
    return {
      version: 2,
      app: "EBAUB Virtual Lab",
      board: "SB-700",
      ts: Date.now(),
      power: state.power,
      vAdj: state.vAdj, vNeg: state.vNeg,
      data: state.data.slice(), level: state.level.slice(),
      fineKnob: state.fineKnob || 0, range: state.range, amp: state.amp, dvmRange: state.dvmRange,
      parts: state.parts.map((p) => ({ type: p.type, u: p.u, c: p.c, topRow: p.topRow, half: p.half, row: p.row, on: p.st && p.st.on, sw: p.st && p.st.sw, val: p.st && p.st.val })),
      wires: state.wires.map((w) => ({ a: encPin(w.a), b: encPin(w.b), color: w.color })).filter((w) => w.a && w.b)
    };
  }
  function restore(d, quiet) {
    state.parts.length = 0;
    window.SIM.renderParts();
    (d.parts || []).forEach((p) => {
      if (window.SIM.IC_DEFS[p.type] || window.SIM.PART_DEFS[p.type]) {
        const part = window.SIM.placePart(p.type, p.u, p.c, 4, { half: p.half, row: p.row, quiet: true, val: p.val });
        if (part) { if (p.on) part.st.on = 1; if (Array.isArray(p.sw)) part.st.sw = p.sw.slice(0, 4); }
      }
    });
    state.wires = [];
    (d.wires || []).forEach((w) => {
      const a = decPin(w.a), b = decPin(w.b);
      if (a && b) state.wires.push({ id: uid("w"), a, b, color: w.color || "#f1c40f" });
    });
    if (Array.isArray(d.data) && d.data.length === 8) {
      d.data.forEach((v, i) => {
        state.data[i] = v ? 1 : 0;
        const el = EL("#dsw" + i); if (el) el.setAttribute("aria-checked", v ? "true" : "false");
      });
    }
    if (Array.isArray(d.level)) d.level.forEach((v, i) => { state.level[i] = v ? 1 : 0; const el = EL("#lvl" + i); if (el) el.setAttribute("aria-checked", v ? "true" : "false"); });
    const setK = (id, v) => { const k = EL("#" + id); if (k && k._setVal && v !== undefined && v !== null) k._setVal(+v, true); };
    setK("knobVA", d.vAdj); setK("knobVN", d.vNeg); setK("knobRange", d.range); setK("knobAmp", d.amp);
    setK("knobWave", d.fineKnob !== undefined ? d.fineKnob : 0); setK("knobDvm", d.dvmRange);
    window.EBAUB.paintDataBar && window.EBAUB.paintDataBar();
    if (d.power && !state.power) EL("#pwrSwitch").click();
    window.EBAUB.WIRING.drawWires();
    window.EBAUB.relayoutPins();
    window.EBAUB.rebuildHash && window.EBAUB.rebuildHash();
    emit("parts"); emit("change");
    if (!quiet) toast("সার্কিট লোড হয়েছে ✓", "good");
  }

  function saveJSON() {
    const blob = new Blob([JSON.stringify(serialize(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ebaub-lab-circuit.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 500);
    toast("সার্কিট সেভ হয়েছে · ebaub-lab-circuit.json", "good");
  }
  function loadJSON(file) {
    const fr = new FileReader();
    fr.onload = () => {
      try { restore(JSON.parse(fr.result)); }
      catch (err) { toast("ফাইলটা পড়া গেল না — সঠিক JSON?", "warn", 2600); }
    };
    fr.readAsText(file);
  }

  /* autosave (debounced) */
  let autoT = 0;
  function scheduleAutosave() {
    clearTimeout(autoT);
    autoT = setTimeout(() => {
      try { localStorage.setItem("ebaubCircuit", JSON.stringify(serialize())); } catch (e) { /* ignore */ }
    }, 1200);
  }
  function tryRestoreAutosave() {
    try {
      const raw = localStorage.getItem("ebaubCircuit");
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d || !(d.parts || []).length && !(d.wires || []).length) return false;
      restore(d, true);
      toast("আগের সার্কিট ফিরে এসেছে — Clear board দিয়ে নতুন করে শুরু করতে পারো", "", 3200);
      return true;
    } catch (e) { return false; }
  }

  /* ═════════ mission ═════════ */
  function openMission() {
    const done = Object.keys(JSON.parse(localStorage.getItem("ebaubCurriculum2") || "{}").done || {}).length;
    modal(`
      <div class="mission-modal">
        <div class="mm-head">
          <img src="assets/logo.png" alt="EBAUB CSE" class="mm-logo">
          <div>
            <h2>EBAUB Virtual Lab — লক্ষ্য</h2>
            <p style="margin:2px 0 0">Department of CSE · EXIM Bank Agricultural University Bangladesh</p>
          </div>
        </div>
        <div class="mm-block">
          <h3>🎯 কেন এই ল্যাব?</h3>
          <p>প্রতিটা শিক্ষার্থী যেন ডিজিটাল লজিক <b>নিজের হাতে</b> শেখে — বিনা খরচে, IC পোড়ার ভয় ছাড়া, যখন খুশি।
          ল্যাবের বেঞ্চে সবাই একসাথে বসতে পারে না। এখানে সবাই নিজের গতিতে সার্কিট বানাতে, ভুল করতে আর ঠিক করতে পারবে।</p>
        </div>
        <div class="mm-grid">
          <div class="mm-card"><h4>1 · বোঝো</h4><p>প্রতিটা ল্যাবে আগে লক্ষ্য আর সহজ ব্যাখ্যা।</p></div>
          <div class="mm-card"><h4>2 · বানাও</h4><p>SB-700 বোর্ডের মতোই সাজানো। তার লাগাও, IC বসাও।</p></div>
          <div class="mm-card"><h4>3 · মাপো</h4><p>DVM, probe, scope আর meter দিয়ে সিগন্যাল দেখো।</p></div>
          <div class="mm-card"><h4>4 · যাচাই করো</h4><p><b>Run test</b> চাপলে সব input চালিয়ে truth table মিলিয়ে দেয়।</p></div>
        </div>
        <div class="mm-block">
          <h3>📌 লক্ষ্যমাত্রা</h3>
          <ul>
            <li>সবগুলো ল্যাব নিজে করে ফেলা — গেট থেকে কাউন্টার পর্যন্ত।</li>
            <li>প্রতিটা গেটের truth table নিজে বের করে auto-check দিয়ে মেলানো।</li>
            <li>সাধারণ ভুল ধরতে শেখা: power না দেওয়া, pin 14/7 ভুলে যাওয়া, input ফাঁকা রাখা।</li>
            <li>Circuit Doctor-এর রিপোর্ট পড়ে নিজে ভুল খুঁজে বের করা।</li>
          </ul>
        </div>
        <div class="mm-block">
          <h3>📊 তোমার অগ্রগতি</h3>
          <div class="mm-prog">
            <div><b>${done}/${window.CURRICULUM.CURRICULUM.length}</b><span>ল্যাব শেষ</span></div>
            <div><b>${state.wires.length}</b><span>তার</span></div>
            <div><b>${state.parts.length}</b><span>IC বসানো</span></div>
          </div>
        </div>
        <div class="mm-block">
          <h3>📝 জমা দেওয়া</h3>
          <p>Run test-এর ফল এই ব্রাউজারেই থাকে। চাইলে <b>Save</b> বাটনে সার্কিট ফাইল নামিয়ে শিক্ষককে দিতে পারো। কোনো সার্ভার নেই।</p>
        </div>
      </div>
    `);
  }
    function updateMissionStats() {
    const e = EL("#msExp"), w = EL("#msWires"), p = EL("#msParts"), t = EL("#msTot");
    let done = {};
    try { done = JSON.parse(localStorage.getItem("ebaubCurriculum2") || "{}").done || {}; } catch (err) { done = {}; }
    if (e) e.textContent = Object.keys(done).filter((k) => done[k]).length;
    if (t && window.CURRICULUM) t.textContent = window.CURRICULUM.CURRICULUM.length;
    if (w) w.textContent = state.wires.length;
    if (p) p.textContent = state.parts.length;
  }
  on("change", updateMissionStats);
  on("parts", updateMissionStats);
  on("wireAdd", updateMissionStats);
  on("wireRemove", updateMissionStats);
  on("simTick", (() => { let n = 0; return () => { if (++n % 40 === 0) updateMissionStats(); }; })());

  /* ═════════ help modal ═════════ */
  function openHelp() {
    modal(`
      <h2>কীভাবে চালাবে?</h2>
      <p style="color:#8a8474;font-size:12px;margin-bottom:14px">EBAUB Virtual Lab · SB-700 বোর্ডের হুবহু প্রতিলিপি · পুরোটা ব্রাউজারে চলে</p>
      <h3>১. Power চালু করো</h3>
      <p>বোর্ডের বাঁ-ওপরের ছোট সুইচ ওপরে তোলো (কীবোর্ডে <span class="kbd">P</span>)। লাল LED জ্বললে বোর্ড চালু।</p>
      <h3>২. তার লাগাও</h3>
      <p>যেকোনো সকেট বা breadboard-এর ছিদ্র থেকে <b>টেনে</b> আরেকটা ছিদ্রে ছাড়ো। অথবা এক ছিদ্রে ক্লিক, তারপর আরেকটায় ক্লিক। তারে ক্লিক করে <span class="kbd">Delete</span> চাপলে মুছে যাবে। রং বদলাতে <span class="kbd">1</span>–<span class="kbd">8</span>।</p>
      <h3>৩. IC বসাও</h3>
      <p>ওপরের 🧩 <b>Parts</b> বাটন চাপো। IC টেনে breadboard-এ ছাড়ো — সবুজ ছায়া মানে ঠিক জায়গা, লাল মানে জায়গা ভরা। IC-তে ক্লিক করে <span class="kbd">Delete</span> চাপলে সরে যাবে, টেনে নিলে সরানো যায়।</p>
      <h3>৪. Zoom আর সরানো</h3>
      <p><b>Scroll</b> করলে zoom হয়। ফাঁকা জায়গায় <b>টেনে</b> বোর্ড সরাও। Double-click করলে পুরো বোর্ড দেখা যায়। <b>Breadboard</b> বাটন (বা <span class="kbd">B</span>) breadboard-এ zoom করে। ফোনে দুই আঙুলে pinch করো।</p>
      <h3>৫. সুইচ</h3>
      <p>Data switch ওপরে = 1, নিচে = 0। ক্লিক করো, অথবা <span class="kbd">Shift</span>+<span class="kbd">0</span>…<span class="kbd">7</span>। বারে বাইনারি মান দেখা যায়; <b>+1</b> চাপলে এক এক করে গোনে। Pulse বোতাম: <span class="kbd">Z</span> আর <span class="kbd">X</span>।</p>
      <h3>৬. Experiment</h3>
      <p>পাশের <b>Experiments</b> ট্যাবে একটা ল্যাব বাছো। <b>⚡ Auto-setup</b> IC আর তার নিজে লাগিয়ে দেয়। <b>Run test</b> truth table মিলিয়ে দেখে।</p>
      <h3>LED জ্বলছে না?</h3>
      <p>১) Power চালু আছে? ২) তারের দুই মাথা ঠিক ছিদ্রে? ৩) IC-এর pin 14 → +5V আর pin 7 → GND দেওয়া আছে?</p>
      <p style="margin-top:16px;color:#6f6a5e;font-size:11px">Version 2.0 · static HTML + JS · offline চলে · © EBAUB</p>
    `);
  }

  /* ═════════ init ═════════ */
  function init() {
    // year
    const y = EL("#year"); if (y) y.textContent = new Date().getFullYear();

    // toolbar
    buildTray();
    EL("#trayB").addEventListener("click", () => openTray());
    EL("#saveB").addEventListener("click", saveJSON);
    EL("#loadB").addEventListener("click", () => EL("#fileIn").click());
    EL("#fileIn").addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) loadJSON(e.target.files[0]);
      e.target.value = "";
    });
    EL("#helpB").addEventListener("click", openHelp);
    const mm = EL("#missionMore"); if (mm) mm.addEventListener("click", openMission);
    const mb = EL("#missionB"); if (mb) mb.addEventListener("click", openMission);
    const cp = EL("#chipPower"); if (cp) cp.addEventListener("click", () => { window.EBAUB.setPower(!state.power); });
    updateMissionStats();
    EL("#modalX").addEventListener("click", closeModal);
    EL("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeModal(); });

    initPlacement();
    initPanelGuide();
    initPalette();
    renderGuide();
    renderNets();

    // boot splash out
    setTimeout(() => {
      const b = EL("#boot");
      if (b) { b.style.transition = "opacity .4s"; b.style.opacity = "0"; setTimeout(() => b.remove(), 420); }
    }, 350);

    // show guide tour once
    try {
      if (!localStorage.getItem("ebaubSeenTour")) {
        localStorage.setItem("ebaubSeenTour", "1");
        setTimeout(() => {
          toast("EBAUB Virtual Lab-এ স্বাগতম! POWER চালু করে EXPERIMENTS ট্যাব থেকে শুরু করো 🇧🇩", "good", 5200);
        }, 900);
      }
    } catch (e) { /* ignore */ }

    // start loop
    // autosave hooks
    window.EBAUB.on("change", scheduleAutosave);
    window.EBAUB.on("parts", scheduleAutosave);
    setTimeout(tryRestoreAutosave, 700);
    // portrait phones: offer a one-tap rotate hint (dismissible, not blocking)
    if (window.innerWidth < 760 && window.innerHeight > window.innerWidth) {
      setTimeout(() => toast("📱 ফোন ঘুরিয়ে landscape করলে বোর্ড বড় দেখাবে — তবু এখনই ট্যাপ করে কাজ করা যাবে", "", 3800), 1800);
    }
    loop(performance.now());

    window.APP = { fitBoard: () => {}, applyScale: () => {}, openTray, renderNets, renderGuide, saveJSON, loadJSON, trayMode, serialize, restore };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
