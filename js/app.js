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

  /* ═════════ fit-to-screen ═════════ */
  function applyScale(sc) {
    const outer = EL("#boardOuter"), sizer = EL("#boardSizer");
    sc = clamp(sc, 0.2, 1.6);
    outer.style.transformOrigin = "top left";
    outer.style.transform = `scale(${sc})`;
    outer.style.marginBottom = "0";
    sizer.style.width = `${outer.offsetWidth * sc}px`;
    sizer.style.height = `${outer.offsetHeight * sc}px`;
    window._boardScale = sc;
    setTimeout(() => { window.EBAUB.relayoutPins && window.EBAUB.relayoutPins(); window.EBAUB.rebuildHash && window.EBAUB.rebuildHash(); }, 60);
  }
  function setZoom(z, x, y) {
    const scroller = EL("#boardScroll"), outer = EL("#boardOuter");
    const rect = outer.getBoundingClientRect(), old = window._boardScale || 1;
    const px = x == null ? scroller.getBoundingClientRect().left + scroller.clientWidth / 2 : x;
    const py = y == null ? Math.max(0, Math.min(innerHeight / 2, rect.top + rect.height / 2)) : y;
    const bx = (px - rect.left) / old, by = (py - rect.top) / old;
    const next = clamp((window._boardScaleBase || old) * z, 0.2, 1.6);
    window._zoom = next / (window._boardScaleBase || old);
    applyScale(next);
    const after = outer.getBoundingClientRect();
    scroller.scrollLeft += after.left + bx * next - px;
    window.scrollBy(0, after.top + by * next - py);
  }
  let lastFitMode = "auto";
  function fitBoard(mode) {
    if (mode) { lastFitMode = mode; if (mode === "full") window._zoom = 1; }
    const stage = EL("#stage");
    const dockEl = EL("#dock");
    // measure the dock for real — the --dockH custom property can be a CSS min()/calc()
    // expression (learn-mode), which parseFloat cannot read.
    const dockH = dockEl.classList.contains("folded") ? 46 : Math.round(dockEl.getBoundingClientRect().height || 318);
    const availW = stage.clientWidth - 56;
    // real ceiling for the board area = viewport − (topbar + mission strip + dock)
    const topH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--topH")) || 64;
    const missionEl = EL("#missionBar");
    const missionH = missionEl && missionEl.offsetParent ? missionEl.getBoundingClientRect().height + 10 : 0;
    const availH = window.innerHeight - dockH - topH - missionH - 30;
    let s;
    const smallScreen = window.innerWidth < 760;
    if (smallScreen) {
      s = Math.max(0.28, Math.min(0.62, (availW / 1428) * 1.04));
    } else if (lastFitMode === "full") s = Math.min(1, availW / 1428, availH / 1228);
    else {
      // keep the board readable on short laptop screens: never shrink below 0.42
      // (the stage scrolls vertically when the board is taller than the free area)
      s = Math.min(1, availW / 1428, Math.max(0.42, (availH / 1228) * 0.98));
    }
    window._boardScaleBase = s;
    applyScale(s * (window._zoom || 1));
    if (smallScreen) {
      const sc = EL("#boardScroll");
      if (sc.scrollLeft > (sc.scrollWidth - sc.clientWidth) / 2 + 10) { /* keep user pan */ }
      if (!window._boardPanned) sc.scrollLeft = 0;
    }
  }
  let fitRaf = 0;
  function fitSoon() { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(() => fitBoard()); }

  /* ═════════ parts tray ═════════ */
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
    { cat: "Discrete", items: [
      ["sw", "SWITCH", "SPST toggle switch"],
      ["led", "LED", "Red LED + 330Ω"],
      ["res", "330Ω", "Resistor"],
      ["seg7", "7-SEG", "7-segment display"],
      ["vcc", "+5V", "VCC rail stub"],
      ["gnd", "GND", "Ground stub"]
    ]}
  ];

  let trayMode = { placing: null };

  function openTray(anchor) {
    const pop = EL("#trayPop");
    if (!pop.hidden) { pop.hidden = true; return; }
    let html = `<h4>Parts — বোর্ডে বসাও</h4><input class="tray-search" id="traySearch" placeholder="খোঁজো… (7400, MUX, LED)">
      <div class="tray-list" id="trayList">`;
    for (const g of CATALOG) {
      html += `<div class="tray-cat" data-cat>${g.cat}</div>`;
      for (const [type, title, desc] of g.items) {
        const d = window.SIM.IC_DEFS[type] || window.SIM.PART_DEFS[type];
        if (!d) continue;
        html += `<button class="part" data-type="${type}" data-search="${(title + ' ' + desc + ' ' + type).toLowerCase()}">
          <span class="ico ${window.SIM.PART_DEFS[type] ? 'discico' : ''}">${window.SIM.PART_DEFS[type] ? (type === 'seg7' ? '8.' : title.slice(0,3)) : type.replace('T','')}</span>
          <span><b>${title}</b><small>${desc} · ${d.pins} pin</small></span>
        </button>`;
      }
    }
    html += `</div><div class="note">যেকোনো আইটেমে ক্লিক → তারপর breadboard-এ ক্লিক করো। IC টেনে সরানো যায়, ডাবল-ক্লিকে মুছে যায়।</div>`;
    pop.innerHTML = html;
    const r = anchor.getBoundingClientRect();
    pop.style.top = (r.bottom + 8) + "px";
    pop.style.right = (window.innerWidth - r.right) + "px";
    pop.style.left = "auto";
    pop.hidden = false;

    const search = EL("#traySearch");
    if (search) {
      search.focus();
      search.addEventListener("input", () => {
        const q = search.value.toLowerCase();
        ELS(".part", pop).forEach((b) => {
          const ok = !q || (b.dataset.search || "").includes(q);
          b.style.display = ok ? "" : "none";
        });
        ELS(".tray-cat", pop).forEach((cat) => {
          let any = false, n = cat.nextElementSibling;
          while (n && !n.classList.contains("tray-cat")) {
            if (n.classList?.contains("part") && n.style.display !== "none") { any = true; break; }
            n = n.nextElementSibling;
          }
          cat.style.display = any ? "" : "none";
        });
      });
    }
    ELS(".part", pop).forEach((b) => b.addEventListener("click", () => {
      pop.hidden = true;
      startPlacement(b.dataset.type);
    }));
  }

  function startPlacement(type) {
    trayMode.placing = type;
    document.body.classList.add("placing");
    const d = window.SIM.IC_DEFS[type] || window.SIM.PART_DEFS[type];
    toast((d.name || type) + " — breadboard-এ ক্লিক করে বসাও · Esc = বাতিল", "", 2600);
  }
  function cancelPlacement() {
    trayMode.placing = null;
    document.body.classList.remove("placing");
  }

  function initPlacement() {
    const host = EL("#bbHost");
    host.addEventListener("click", (e) => {
      if (!trayMode.placing) return;
      const tb = window.EBAUB.WIRING.toBoard(e.clientX, e.clientY);
      let best = null, bd = 1e9;
      for (const id of window.EBAUB.PIN.ids) {
        const p = window.EBAUB.PIN.byId.get(id);
        if (!p || p.partId || !p.node.startsWith("bb")) continue;
        const m = /^bb(\d)c(\d+)([01])$/.exec(p.node);
        if (!m) continue;
        const d = (p.x - tb.x) ** 2 + (p.y - tb.y) ** 2;
        if (d < bd) { bd = d; best = { u: +m[1], c: +m[2], half: +m[3] }; }
      }
      if (!best || bd > 900) { toast("breadboard-এর ভেতরে ক্লিক করো", "warn", 1800); return; }
      const type = trayMode.placing;
      const isDisc = !!window.SIM.PART_DEFS[type];
      let ok;
      if (isDisc) {
        ok = window.SIM.placePart(type, best.u, Math.max(0, best.c - 1), 4);
      } else {
        const def = window.SIM.IC_DEFS[type];
        const half = def.pins / 2;
        const startC = clamp(best.c - Math.floor(half / 2), 0, 63 - half);
        ok = window.SIM.placePart(type, best.u, startC, best.half === 0 ? 4 : 0);
      }
      if (ok) { cancelPlacement(); fitSoon(); }
    });
    window.addEventListener("keydown", (e) => { if (e.key === "Escape") cancelPlacement(); });
  }

  /* ═════════ net monitor ═════════ */
  let netFilter = "";
  const WATCH = [
    ["P_VCC", "+VCC"], ["P_5V", "+5V"], ["P_GND", "GND"], ["P_N5", "−5V"], ["FG_OUT", "FG OUT"],
    ["SW0", "SW0"], ["SW1", "SW1"], ["SW2", "SW2"], ["SW3", "SW3"], ["SW4", "SW4"], ["SW5", "SW5"], ["SW6", "SW6"], ["SW7", "SW7"],
    ["LEVEL0", "LEVEL0"], ["LEVEL1", "LEVEL1"], ["PULSE0", "PULSE0"], ["PULSE1", "PULSE1"],
    ["LED0", "LED0"], ["LED1", "LED1"], ["LED2", "LED2"], ["LED3", "LED3"], ["LED4", "LED4"], ["LED5", "LED5"], ["LED6", "LED6"], ["LED7", "LED7"],
    ["PROBE_IN", "PROBE IN"], ["DVM_P", "DVM +"], ["DVM_N", "DVM −"], ["SPK_P", "SPK +"], ["f0_Q", "FF1 Q"], ["f1_Q", "FF2 Q"],
    ["DBA1", "DB-A 1"], ["DBA2", "DB-A 2"], ["DBA3", "DB-A 3"], ["DBB1", "DB-B 1"]
  ];
  function doctorScan() {
    const out = [];
    if (!state.power) out.push(["bad", "✗", "Power বন্ধ — মাস্টার রকার চালু করো (P)"]);
    else out.push(["ok", "✓", "Power rail ঠিক আছে — +5V / GND লাইভ"]);
    const shorts = window.SIM.shortNets();
    if (shorts.length) out.push(["bad", "✗", "SHORT / conflict: " + shorts.join(" · ") + " — কোনো আউটপুট সরাসরি GND বা অন্য আউটপুটে যাচ্ছে কি না দেখো"]);
    for (const part of state.parts) {
      const def = window.SIM.IC_DEFS[part.type];
      const vcc = window.SIM.logicAt(window.SIM.legNode(part, 14));
      const gnd = window.SIM.logicAt(window.SIM.legNode(part, 7));
      if (vcc !== 1) out.push(["bad", "✗", `${def.name}: pin 14 (VCC) +5V পাচ্ছে না — IC কাজ করবে না`]);
      else if (gnd !== 0) out.push(["bad", "✗", `${def.name}: pin 7 (GND) গ্রাউন্ড হয়নি`]);
      else out.push(["ok", "✓", `${def.name}: পাওয়ার সংযোগ ঠিক (pin 14 ↔ +5V, pin 7 ↔ GND)`]);
      const outs = def.kind === "gates" ? window.SIM.QUAD_PINOUT.map((g) => g.Y) :
        def.kind === "not" ? window.SIM.HEX_PINOUT.map((g) => g.Y) : window.SIM.FF_PINOUT.map((p) => p.Q);
      let connected = 0;
      for (const pin of outs) {
        const net = window.SIM.netOfNode(window.SIM.legNode(part, pin));
        if (net && net.members.length > 1) connected++;
      }
      if (connected === 0) out.push(["warn", "•", `${def.name}: কোনো আউটপুট কানেক্টেড নেই — LED0-তে তার দাও`]);
      // input side
      const ins = def.kind === "gates" ? window.SIM.QUAD_PINOUT.flatMap((g) => [g.A, g.B]) :
        def.kind === "not" ? window.SIM.HEX_PINOUT.map((g) => g.A) :
          window.SIM.FF_PINOUT.flatMap((p) => [p.D, p.CLK]);
      let floatIns = 0;
      for (const pin of ins) {
        const net = window.SIM.netOfNode(window.SIM.legNode(part, pin));
        if (!net || net.value === null || net.value === undefined) floatIns++;
      }
      if (floatIns) out.push(["warn", "•", `${def.name}: ${floatIns}টা ইনপুট ফ্লোটিং — TTL-এ floating ≡ HIGH ধরা হয়, কিন্তু স্বাভাবিক বিশ্লেষণের জন্য +5V বা switch-এ জোড়ো`]);
    }
    if (state.parts.length === 0 && state.wires.length) out.push(["warn", "•", "IC নেই — Parts tray থেকে 7400/7408/7432 ইত্যাদি বসাও"]);
    if (!state.wires.length && state.parts.length === 0) out.push(["warn", "•", "বোর্ড খালি — Experiments ট্যাব থেকে একটা ল্যাব শুরু করো"]);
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
    // IC legs
    for (const part of state.parts) {
      const def = window.SIM.IC_DEFS[part.type];
      let outs = [];
      if (def.kind === "gates") outs = window.SIM.QUAD_PINOUT.map((g) => [g.Y, "Y" + g.g]);
      if (def.kind === "not") outs = window.SIM.HEX_PINOUT.map((g) => [g.Y, "Y" + g.g]);
      if (def.kind === "ff") outs = window.SIM.FF_PINOUT.map((p) => [p.Q, "Q" + p.g]);
      for (const [pin, nm] of outs) {
        const node = window.SIM.legNode(part, pin);
        const v = window.SIM.valOf(node);
        const lg = v === null ? "" : v >= 2 ? "hi" : "lo";
        rows.push(`<div class="net-item"><span class="lvl ${lg}"></span>${def.name} ${nm} <small>p${pin}</small><span class="v">${v === null ? "—" : (v / 5).toFixed(2)}</span></div>`);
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
    ["power", "Power & Indicators", "মাস্টার রকার সুইচ — পুরো বোর্ড চালু/বন্ধ। চারটা লাল LED দেখায় +5V, −V, +V, +5V রেল ঠিক আছে কিনা; SHORT হলে সতর্ক করে।"],
    ["psu", "DC Power Supply", "দুইটা সবুজ knob দিয়ে **+V (0…+5V)** আর **−V (0…−5V)** অ্যাডজাস্ট করো। +VCC, +5V, GND, −5V, −VCC সকেটে তার লাগাও।"],
    ["probe", "3-State Logic Probe", "প্রোবের **IN** পিনে সিগন্যাল দাও, **GND** পিন গ্রাউন্ড করো। HIGH = সবুজ, LOW = লাল, BAD/open = হলুদ। ডিজিটে H / L / F দেখাবে।"],
    ["fg", "Function Generator", "বড় knob ঘুরিয়ে তরঙ্গ বাছো (∿ sine, ⊓ square, ⋀ triangle, ramp)। RANGE = 10Hz…100kHz, AMPLITUDE = 0…100%। OUT সকেট থেকে তরঙ্গ নাও।"],
    ["db25", "25-pin D Connector", "DB25 A ও B — দুটো বাহ্যিক সংযোগ পোর্ট। যেকোনো পিনে তার দেওয়া যায় (74xx IC-এর মতো কাজ করে না, শুধু সংযোগ)।"],
    ["led8", "8-Bit LED Display", "প্রতিটি LED-এর নিচে একটা সকেট — সিগন্যাল HIGH হলে লাল LED জ্বলে। বাইনারি আউটপুট দেখার সবচেয়ে সহজ উপায়।"],
    ["pulse", "Pulse Switches", "মুহূর্তের জন্য HIGH দিতে — clock pulse হিসেবে D flip-flop-এ খুব কাজে লাগে। চেপে ধরলে 1, ছাড়লে 0।"],
    ["level", "Level Switches", "+5V আর −5V-এর মধ্যে টগল — অ্যানালগ ইনপুট বা bipolar সিগন্যাল দেখাতে।"],
    ["data", "Data Switches 0–7", "আটটা টগল সুইচ — প্রতিটার পাশে সকেট। টগল করলে HIGH (↑) / LOW (↓)। লজিক ইনপুটের মূল উৎস এটাই।"],
    ["meter", "Current Meter", "অ্যানালগ mA মিটার — বোর্ডে IC বসিয়ে পাওয়ার দিলে কারেন্ট খরচ বেড়ে যায়, কাঁটা সরে।"],
    ["spk", "Speaker 8Ω·1W", "POWER STAGE-এর পাশে +/− পিনে অডিও সিগন্যাল দিলে শব্দ হয়। Function generator-এর সাথে জুড়ে দিলে টোন শোনা যায়।"],
    ["dvm", "DVM (Digital Voltmeter)", "ডিজিটাল ভোল্টমিটার। **+** আর **−** পিনে প্রোব দাও; রেঞ্জ knob = 200m / 2V / 20V / 200V। ফ্লোটিং পিনে ---- দেখাবে।"],
    ["ff", "Flip Flop", "দুইটা স্বাধীন D flip-flop মডিউল (FF1, FF2)। খাঁটি D F/F: CLK-এর উত্থানে D → Q। CLR = 0 করলে Q রিসেট, PRE = 0 করলে Q সেট। VCC আর GND পিনে পাওয়ার দিতে ভুলো না!"],
    ["io", "I/O Connectors", "BNC কানেক্টর আর লাল banana পোস্ট — স্কোপ/মিটার সংযোগের জন্য। যেকোনো তার এখানে আসা-যাওয়া করতে পারে।"]
  ];
  function renderGuide() {
    const tab = EL("#tab-guide");
    if (!tab) return;
    tab.innerHTML = `<div class="guide-grid">${GUIDE.map(([k, t, d]) => `
      <div class="guide-card" data-key="${k}" style="cursor:pointer" title="Click to highlight on the board"><h4><span class="dot"></span>${t}</h4><p>${d}</p></div>`).join("")}
      <div class="guide-card"><h4><span class="dot"></span>Shortcuts · শর্টকাট</h4>
        <p><b><span class="kbd">P</span></b> power toggle · <b><span class="kbd">Esc</span></b> cancel/wire abort · <b><span class="kbd">Ctrl</span>+<span class="kbd">Z</span>/<span class="kbd">Y</span></b> undo/redo · <b><span class="kbd">1</span>…<span class="kbd">8</span></b> wire colour · <b><span class="kbd">Del</span></b> remove selected wire.</p>
      </div></div>`;
    ELS(".guide-card[data-key]", tab).forEach((card) => {
      card.addEventListener("click", () => {
        emit("highlight", card.dataset.key);
        emit("highlight", card.dataset.key); // re-trigger scroll
      });
    });
  }

  /* panel guide highlight */
  function initPanelGuide() {
    const map = {};
    ELS("[data-guide]").forEach((el) => { map[el.dataset.guide] = el; });
    on("highlight", (key) => {
      Object.values(map).forEach((el) => el.classList.remove("glowmod"));
      if (key && map[key]) {
        map[key].classList.add("glowmod");
        map[key].scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
      }
    });
    // listening in guide mode: hover table rows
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
        window.EBAUB.WIRING.setColor(+x.dataset.c);
        paint(+x.dataset.c);
        toast("তার রং: " + WIRE_COLORS[+x.dataset.c].n, "", 1100);
      });
    });
    paint(0);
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
      wave: state.wave, range: state.range, amp: state.amp, dvmRange: state.dvmRange,
      parts: state.parts.map((p) => ({ type: p.type, u: p.u, c: p.c, topRow: p.topRow })),
      wires: state.wires.map((w) => ({ a: encPin(w.a), b: encPin(w.b), color: w.color })).filter((w) => w.a && w.b)
    };
  }
  function restore(d, quiet) {
    state.parts.length = 0;
    window.SIM.renderParts();
    (d.parts || []).forEach((p) => {
      if (window.SIM.IC_DEFS[p.type]) window.SIM.placePart(p.type, p.u, p.c, p.topRow);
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
    if (d.wave !== undefined) { const k = EL("#knobWave"); if (k) { k.dataset.val = d.wave; emit("knob:knobWave", d.wave); } }
    if (d.dvmRange !== undefined) { const k = EL("#knobDvm"); if (k) { k.dataset.val = d.dvmRange; emit("knob:knobDvm", d.dvmRange); } }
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
    const done = Object.keys(state.done || {}).length;
    modal(`
      <div class="mission-modal">
        <div class="mm-head">
          <img src="assets/logo.png" alt="EBAUB CSE" class="mm-logo">
          <div>
            <h2>EBAUB Virtual Lab — Mission Document</h2>
            <p style="margin:2px 0 0">Department of Computer Science &amp; Engineering · EXIM Bank Agricultural University Bangladesh</p>
          </div>
        </div>
        <div class="mm-block">
          <h3>🎯 Mission</h3>
          <p>প্রতিটি CSE শিক্ষার্থী যেন <b>হাতে-কলমে ডিজিটাল লজিক</b> শেখে — বিনা খরচে, বিনা ক্ষতিতে।
          একটা ল্যাব বেঞ্চে একসাথে ৬০ জন বসতে পারে না, IC পুড়ে গেলে বদলাতে সময় লাগে।
          এই ভার্চুয়াল বেঞ্চে প্রত্যেকে <b>নিজের গতিতে</b> সার্কিট বানাবে, ভুল করবে, মাপবে, প্রমাণ করবে —
          আর রাত ২টায় ল্যাব প্র্যাকটিসও করতে পারবে।</p>
        </div>
        <div class="mm-grid">
          <div class="mm-card">
            <h4>1 · Understand</h4>
            <p>প্রতিটি ল্যাবে আগে <b>লক্ষ্য (aim)</b>, তারপর <b>ধাপে ধাপে নির্দেশনা</b> — বাংলায়, বাইরের লিংক ছাড়াই।</p>
          </div>
          <div class="mm-card">
            <h4>2 · Build</h4>
            <p>SB-700 বোর্ডের হুবহু layout-এ <b>তার লাগাও</b>, <b>real DIP IC</b> বসাও (7400/08/32/86/04/7474)।</p>
          </div>
          <div class="mm-card">
            <h4>3 · Measure</h4>
            <p>DVM, probe, scope, mA meter — যন্ত্রপাতি যা করে, তা-ই করে। <b>মিথ্যা রিডিং নেই</b>।</p>
          </div>
          <div class="mm-card">
            <h4>4 · Prove</h4>
            <p><b>Run test</b> নিজেই সব ইনপুট চালিয়ে truth table মিলিয়ে দেয় — হাতে পাস/ফেল প্রমাণ।</p>
          </div>
        </div>
        <div class="mm-block">
          <h3>📌 Objectives (SMART)</h3>
          <ul>
            <li><b>O1</b> — সেমিস্টারের ১১টা ল্যাব (NAND→Flip-Flop→FG) মাত্র ৩০ মিনিটে নিজে সম্পন্ন করা</li>
            <li><b>O2</b> — প্রতিটা গেটের ট্রুথ টেবিল নিজে বের করে <b>auto-check</b> দিয়ে প্রমাণ করা</li>
            <li><b>O3</b> — নিয়মিত ৩টে common মিসটেক ধরতে শেখা: power না দেওয়া, pin 14/7 ভুলে যাওয়া, floating input</li>
            <li><b>O4</b> — Circuit Doctor-এর রিপোর্ট পড়ে নিজে debug শেখা — ভিভায় ফেল করার ভয় কমা</li>
          </ul>
        </div>
        <div class="mm-block">
          <h3>📊 Progress</h3>
          <div class="mm-prog">
            <div><b>${done}/11</b><span>labs complete</span></div>
            <div><b>${state.wires.length}</b><span>wires drawn</span></div>
            <div><b>${state.parts.length}</b><span>ICs placed</span></div>
            <div><b>${(state.done && state.done[9]) ? "✓" : "—"}</b><span>flip-flop mastery</span></div>
          </div>
        </div>
        <div class="mm-block">
          <h3>📝 Assessment (how the dept can grade)</h3>
          <p>The <b>Run test</b> score of each experiment is stored locally. Students can hit <b>Save JSON</b>
          and submit the file, or show the lab list with green ✓ marks in class. No server — privacy-safe.</p>
        </div>
      </div>
    `);
  }
  function updateMissionStats() {
    const e = EL("#msExp"), w = EL("#msWires"), p = EL("#msParts");
    if (e) e.textContent = Object.keys(state.done || {}).length;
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
      <h2>EBAUB Virtual Lab — কীভাবে চালাবে?</h2>
      <p style="color:#8a8474;font-size:12px;margin-bottom:14px">EXIM Bank Agricultural University Bangladesh · SB-700 trainer replica · 100% browser-এ চলে</p>
      <h3>১. Power চালু করো</h3>
      <p>বাঁয়ে উপরের <b>POWER</b> রকার সুইচ ক্লিক করো (অথবা <span class="kbd">P</span>)। চারটা লাল ইন্ডিকেটর জ্বললেই বোর্ড লাইভ।</p>
      <h3>২. তার লাগাও (Wire)</h3>
      <p>যেকোনো সকেটের ওপর <b>ক্লিক</b> করো → আরেকটা সকেটে <b>ক্লিক</b> করো। অথবা প্রথম পিন থেকে <b>ড্র্যাগ</b> করে দ্বিতীয় পিনে ছাড়ো। তারের ওপর ক্লিক করলে মুছে যাবে। রং বদলাতে <span class="kbd">1</span>–<span class="kbd">8</span>।</p>
      <h3>৩. IC বসাও</h3>
      <p>উপরে-right corner-এর 🧩 <b>Parts</b> বাটনে ক্লিক করে IC বেছে নাও, তারপর breadboard-এর গর্তে ক্লিক করো। IC-এর গায়ে ক্লিক করলে সরবে।</p>
      <h3>৪. Experiment চালাও</h3>
      <p>নিচের <b>Experiments</b> ট্যাব থেকে একটা এক্সপেরিমেন্ট বেছে নাও। <b>⚡ Auto-setup</b> চাপলে প্রয়োজনীয় IC + তার নিজে থেকেই লাগে; <b>Run test</b> চাপলে ট্রুথ টেবিল অটো যাচাই হয়।</p>
      <h3>৫. যন্ত্রপাতি</h3>
      <p><b>DVM</b> = ভোল্টমিটার, <b>Logic Probe</b> = HIGH/LOW/open, <b>Scope</b> ট্যাব = ওয়েভফর্ম, <b>Speaker</b> = টোন (সাউন্ড চালু রাখো)।</p>
      <h3>Why is my LED not glowing?</h3>
      <p>১) Power চালু? ২) তারের দুই প্রান্ত কি ঠিক পিনে? ৩) IC-এর pin 14 → +5V আর pin 7 → GND লাগানো আছে?</p>
      <p style="margin-top:16px;color:#6f6a5e;font-size:11px">Version 1.0 · build: static HTML+JS · no external dependencies · works offline · © EBAUB</p>
    `);
  }

  /* ═════════ init ═════════ */
  function init() {
    // year
    const y = EL("#year"); if (y) y.textContent = new Date().getFullYear();

    // toolbar
    EL("#fitB").addEventListener("click", () => fitBoard("full"));
    EL("#ziB").addEventListener("click", () => setZoom((window._zoom || 1) * 1.2));
    EL("#zoB").addEventListener("click", () => setZoom((window._zoom || 1) / 1.2));
    EL("#trayB").addEventListener("click", (e) => openTray(e.currentTarget));
    EL("#saveB").addEventListener("click", saveJSON);
    EL("#loadB").addEventListener("click", () => EL("#fileIn").click());
    EL("#fileIn").addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) loadJSON(e.target.files[0]);
      e.target.value = "";
    });
    EL("#helpB").addEventListener("click", openHelp);
    const mm = EL("#missionMore"); if (mm) mm.addEventListener("click", openMission);
    updateMissionStats();
    EL("#modalX").addEventListener("click", closeModal);
    EL("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeModal(); });

    document.addEventListener("click", (e) => {
      const pop = EL("#trayPop");
      if (!pop.hidden && !pop.contains(e.target) && e.target.id !== "trayB" && !e.target.closest("#trayB")) pop.hidden = true;
    });

    initPlacement();
    initPanelGuide();
    initPalette();
    renderGuide();
    renderNets();
    window.addEventListener("resize", fitSoon);
    window.addEventListener("orientationchange", fitSoon);
    fitBoard();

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
    // pinch-to-zoom + wheel zoom for the board area (mobile & trackpads)
    (function initBoardZoom() {
      const scroller = EL("#boardScroll");
      if (!scroller) return;
      let base = 1, pinchStart = 0;
      scroller.addEventListener("wheel", (e) => {
        if (!e.ctrlKey) return;
        e.preventDefault();
        setZoom((window._zoom || 1) * Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY);
      }, { passive: false });
      scroller.addEventListener("touchstart", (e) => {
        if (e.touches.length !== 2) return;
        pinchStart = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        base = window._zoom || 1;
      }, { passive: true });
      scroller.addEventListener("touchmove", (e) => {
        if (e.touches.length !== 2 || !pinchStart) return;
        e.preventDefault();
        const a = e.touches[0], b = e.touches[1];
        setZoom(base * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinchStart, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
      }, { passive: false });
      scroller.addEventListener("touchend", () => { pinchStart = 0; }, { passive: true });
    })();
    loop(performance.now());

    window.APP = { fitBoard, applyScale, renderNets, renderGuide, saveJSON, loadJSON, trayMode, serialize, restore };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
