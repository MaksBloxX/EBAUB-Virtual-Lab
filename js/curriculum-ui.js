/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — curriculum-ui.js
   Renders the 11 university labs + Learn pages + K-Map explorer.
   Replaces the older lab list in the Experiments tab.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const { EL, ELS, state, on, emit, toast, confetti, clamp, blip } = window.EBAUB;

  const C = () => window.CURRICULUM;

  let activeNo = 1;
  let view = "build";           // "learn" | "build" | "sandbox"  (start with the board visible)
  let lastExp = null;

  /* ─────────── persistence ─────────── */
  function loadProg() {
    try {
      const raw = localStorage.getItem("ebaubCurriculum2");
      if (raw) return JSON.parse(raw);
    } catch (e) { /* ignore */ }
    return { done: {}, checks: {} };
  }
  let PROG = loadProg();
  function saveProg() {
    try { localStorage.setItem("ebaubCurriculum2", JSON.stringify(PROG)); } catch (e) { /* ignore */ }
    emit("change");          // refreshes the "labs done" counter
  }

  /* ─────────── lab list rendering ─────────── */
  function labOf(no) { return C().CURRICULUM.find((x) => x.no === no); }

  function pickLab(no) {
    activeNo = no;
    view = "learn";
    renderAll();
    blip(660, 30, 0.03);
  }
  function renderList() {
    const list = EL("#currList");
    if (!list) return;
    let lastGroup = "";
    list.innerHTML = C().CURRICULUM.map((lab) => {
      const done = !!PROG.done[lab.no];
      let head = "";
      if (lab.group && lab.group !== lastGroup) { lastGroup = lab.group; head = `<div class="exp-group">${lab.group}</div>`; }
      return head + `<button class="exp-card ${lab.no === activeNo ? "active" : ""}" data-no="${lab.no}">
        <span class="no">${String(lab.no).padStart(2, "0")}</span>
        <span class="nm">${lab.title}<small>${lab.bn}</small></span>
        ${done ? '<span class="done">✓</span>' : ""}
      </button>`;
    }).join("");
    ELS(".exp-card", list).forEach((b) => b.addEventListener("click", () => pickLab(+b.dataset.no)));

    /* compact picker (side panel): ◀ [grouped select] ▶ */
    const pick = EL("#currPick");
    if (pick) {
      const labs = C().CURRICULUM;
      const groups = [];
      labs.forEach((l) => { let g = groups.find((x) => x.name === l.group); if (!g) groups.push(g = { name: l.group || "Experiments", items: [] }); g.items.push(l); });
      pick.innerHTML = `<button class="pk-btn" id="pkPrev" title="আগের ল্যাব" aria-label="Previous lab">◀</button>
        <select id="pkSel" aria-label="Choose experiment">${groups.map((g) => `<optgroup label="${g.name}">${g.items.map((l) => `<option value="${l.no}" ${l.no === activeNo ? "selected" : ""}>${String(l.no).padStart(2, "0")} · ${l.title}${PROG.done[l.no] ? "  ✓" : ""}</option>`).join("")}</optgroup>`).join("")}</select>
        <button class="pk-btn" id="pkNext" title="পরের ল্যাব" aria-label="Next lab">▶</button>
        <span class="pk-count" title="শেষ করা ল্যাব">${Object.keys(PROG.done).filter((k) => PROG.done[k]).length}/${labs.length}</span>`;
      EL("#pkSel").addEventListener("change", (e) => pickLab(+e.target.value));
      const step = (d) => { const i = labs.findIndex((l) => l.no === activeNo); const n = labs[clamp(i + d, 0, labs.length - 1)]; if (n && n.no !== activeNo) pickLab(n.no); };
      EL("#pkPrev").addEventListener("click", () => step(-1));
      EL("#pkNext").addEventListener("click", () => step(1));
    }
  }

  /* ─────────── lab detail ─────────── */
  function renderDetail() {
    const main = EL("#currMain");
    if (!main) return;
    const lab = labOf(activeNo);
    if (!lab) { main.innerHTML = ""; return; }

    const isDone = !!PROG.done[lab.no];

    /* ── Custom design (Learn off) ── */
    const sandboxHTML = `
      <div class="learn-wrap">
        <div class="learn-hero">
          <div>
            <span class="learn-kicker">SANDBOX · নিজের সার্কিট</span>
            <h2>Custom design — নিজে গেট বসাও</h2>
            <p class="learn-bn">পছন্দের পার্ট দিয়ে নিজের সার্কিট তৈরি ও যাচাই করো।</p>
            <p class="learn-aim"><b>🎯 কী শিখবে:</b> নিজের truth table-এর জন্য IC বেছে নেওয়া, তার টানা, আর আউটপুট যাচাই করা।</p>
          </div>
          <div class="learn-actions">
            <button class="btn primary" id="btnSbTray">🧩 Parts tray</button>
            <button class="btn" id="btnSbClear">✕ Board খালি</button>
          </div>
        </div>
        <div class="learn-grid">
          <div class="card learn-theory">
            <h4>🚀 শুরু করো</h4>
            <div class="theory-list">
              <div class="trow"><b>১ · আইসি বাছো</b><p>🧩 Parts tray → Logic Gates / Arithmetic / Sequential / Discrete — ২৩টি পার্ট</p></div>
              <div class="trow"><b>২ · বসাও</b><p>পার্টে ক্লিক → breadboard-এ ক্লিক। ভুল জায়গায় হলে IC টেনে সরাও (<b>Move</b> মোড)।</p></div>
              <div class="trow"><b>৩ · পাওয়ার দাও</b><p>IC-র VCC (pin 14/16) → <b>+5V</b> rail, GND (pin 7/8) → <b>GND</b> rail।</p></div>
              <div class="trow"><b>৪ · ইনপুট / আউটপুট</b><p><b>DATA</b> switch → ইনপুট pin, আউটপুট pin → <b>LED</b>।</p></div>
              <div class="trow"><b>৫ · যাচাই</b><p>switch চালাও, LED-এর অবস্থা মিলিয়ে truth table লিখে ফেলো। <b>Net Monitor</b> ট্যাবে doctor চেক।</p></div>
            </div>
          </div>
          <div class="build-side">
            <div class="card">
              <h4>💡 আইডিয়া</h4>
              <div class="hint-list">
                <div class="hint"><b>লজিক গেট</b> — সুইচ ও LED দিয়ে truth table যাচাই করো।</div>
                <div class="hint"><b>অ্যাডার</b> — ইনপুট বদলে যোগফল পরীক্ষা করো।</div>
                <div class="hint"><b>কম্প্যারেটর</b> — দুটি সংখ্যার তুলনা করো।</div>
              </div>
            </div>
            <div class="card">
              <h4>⌨️ শর্টকাট</h4>
              <p class="hint-list" style="line-height:1.9">
                <span class="kbd">Esc</span> select · <span class="kbd">1</span>–<span class="kbd">8</span> তারের রঙ · <span class="kbd">Ctrl</span>+<span class="kbd">Z</span> undo
              </p>
            </div>
          </div>
        </div>
      </div>`;

    /* ── Learn view ── */
    const learnHTML = `
      <div class="learn-wrap">
        <div class="learn-hero">
          <div>
            <span class="learn-kicker">LAB ${String(lab.no).padStart(2, "0")} · ${lab.chip}</span>
            <h2>${lab.title}</h2>
            <p class="learn-bn">${lab.bn}</p>
            <p class="learn-aim"><b>🎯 Aim:</b> ${lab.aim}</p>
          </div>
          <div class="learn-actions">
            <button class="btn primary" id="startBuild">⚡ Start building</button>
            <button class="btn" id="gotLearn">📖 Learn first</button>
          </div>
        </div>

        <div class="learn-grid">
          <div class="card learn-theory">
            <h4>📘 Concept · কী শিখবে</h4>
            <div class="theory-list">
              ${lab.theory.map(([k, v]) => `<div class="theory-item"><b>${k}</b><span>${v}</span></div>`).join("")}
            </div>
          </div>
          <div class="card">
            <h4>🔧 Apparatus · যা লাগবে</h4>
            <ul class="app-list">${lab.apparatus.map((a) => `<li>${a}</li>`).join("")}</ul>
          </div>
        </div>
        ${lab.kmap ? `<div id="kmapHost"></div>` : ""}
        <div class="card learn-next">
          <h4>➡️ প্রস্তুত তো?</h4>
          <p>সার্কিট নিজে বানাও বা Auto-setup চাপো — সিমুলেটর IC বসিয়ে তার লাগিয়ে দেবে।</p>
          <button class="btn primary" id="startBuild2">এখনই শুরু করি →</button>
        </div>
      </div>`;

    /* ── Build view ── */
    const buildHTML = `
      <div class="exp-head">
        <div>
          <button class="btn ghost sm backlearn">← Learn ফিরে যাও</button>
          <h3 style="margin-top:4px">${String(lab.no).padStart(2, "0")} · ${lab.title}<small>${lab.aim}</small></h3>
        </div>
        <div class="exp-actions">
          ${lab.setup ? `<button class="btn primary" id="btnSetup">⚡ Auto-setup</button>` : ""}
          ${(lab.table || lab.seqTest) ? `<button class="btn" id="btnTest">Run test</button>` : ""}
          <button class="btn ghost danger" id="btnClear">Clear board</button>
          <button class="btn ghost sm" id="btnHelp2">?</button>
        </div>
      </div>
      <div class="exp-grid">
        <div class="card">
          <h4>🧭 Build steps · ধাপ</h4>
          <ol class="exp-steps">${lab.build.map((s) => `<li>${s}</li>`).join("")}</ol>
          <div class="chk-row">
            <label class="chk"><input type="checkbox" id="chkRig" ${(PROG.checks[lab.no] || {}).rig ? "checked" : ""}> বোর্ড তার দিয়ে সাজিয়েছি</label>
            <label class="chk"><input type="checkbox" id="chkObs" ${(PROG.checks[lab.no] || {}).obs ? "checked" : ""}> সব input চালিয়ে ফল দেখেছি</label>
          </div>
        </div>
        <div class="build-side">
          <div class="card sumcard">
            <h4>📌 Wiring summary</h4>
            <div class="hint-list">
              ${(lab.apparatus || []).slice(0, 5).map((a) => `<div class="hint"><i style="background:#8b8576"></i><b>${a}</b></div>`).join("")}
            </div>
            <p class="wire-help" style="margin-top:8px">
              হোল থেকে হোলে <span class="kbd">টেনে</span> তার লাগাও · তার/IC বেছে <span class="kbd">Delete</span> · <span class="kbd">Ctrl</span>+<span class="kbd">Z</span> undo
            </p>
          </div>
          ${lab.table ? renderTable(lab) : ""}
          ${lab.seqTest && !lab.table ? `<div class="card"><h4>🧪 Auto sequence test</h4><div id="seqBox"><p class="micro" style="text-align:left;line-height:1.6">Run test চাপলে সিমুলেটর নিজেই ক্লক দিয়ে পরীক্ষা করবে।</p></div></div>` : ""}
          ${lab.manual ? `
            <div class="card">
              <h4>📋 Lab checklist</h4>
              ${lab.manual.map((m, i) => `<label class="chk" style="margin:4px 0"><input type="checkbox" data-manual="${i}" ${(PROG.checks[lab.no] || {})[i] ? "checked" : ""}><span>${m}</span></label>`).join("")}
            </div>` : ""}
        </div>
      </div>`;

    // Learn view needs reading room, build view needs board room
    document.body.classList.toggle("learn-mode", view === "learn");
    // the dock height animates/changes with the class — fit after layout settles
    requestAnimationFrame(() => {
      window.APP && window.APP.fitBoard();
      setTimeout(() => { window.APP && window.APP.fitBoard(); }, 180);
    });
    main.innerHTML = `
      <div class="curr-brand">
        <img src="assets/logo.png" alt="" class="curr-logo">
        <div>
          <span class="curr-dept">EBAUB · Dept. of CSE — Digital Logic Lab</span>
          <span class="curr-sess">Curriculum v2.1 · ${C().CURRICULUM.length} experiments · learn + build</span>
        </div>
        <button class="btn ghost sm sandbox-tog ${view === "sandbox" ? "on" : ""}" id="btnSandbox" title="Learn বন্ধ — নিজের সার্কিট বানাও">
          ${view === "sandbox" ? "← Curriculum-এ ফেরো" : "🛠 Custom design"}
        </button>
      </div>
      ${view === "sandbox" ? sandboxHTML : (view === "learn" ? learnHTML : buildHTML)}`;

    /* sandbox toggle lives in the brand bar and works from any view */
    const sbTog = EL("#btnSandbox");
    if (sbTog) sbTog.addEventListener("click", () => {
      view = view === "sandbox" ? "learn" : "sandbox";
      renderAll();
      if (view === "sandbox") toast("🛠 Custom design মোড — নিজে IC বসাও, তার টানো, টেস্ট করো", "good", 3200);
    });

    /* hook buttons */
    if (view === "sandbox") {
      const b1 = EL("#btnSbTray");
      if (b1) b1.addEventListener("click", (e) => { e.stopPropagation(); const t = EL("#trayB"); if (t) t.click(); });
      const b2 = EL("#btnSbClear");
      if (b2) b2.addEventListener("click", () => { C().clearBoard(); toast("বোর্ড খালি — নতুন সার্কিট শুরু করো", "", 1800); });
    } else if (view === "learn") {
      const toBuild = () => { view = "build"; renderAll(); };
      EL("#startBuild") && EL("#startBuild").addEventListener("click", () => { toBuild(); setTimeout(autoSetup, 120); });
      EL("#startBuild2") && EL("#startBuild2").addEventListener("click", toBuild);
      EL("#gotLearn") && EL("#gotLearn").addEventListener("click", toBuild);
      if (lab.kmap) renderKMap(lab);
    } else {
      ELS(".backlearn", main).forEach((b) => b.addEventListener("click", () => { view = "learn"; renderAll(); }));
      const bs = EL("#btnSetup");
      if (bs) bs.addEventListener("click", autoSetup);
      const bt = EL("#btnTest");
      if (bt) bt.addEventListener("click", runTest);
      ELS("table.tt tbody tr[data-row]", main).forEach((tr) => tr.addEventListener("click", () => setRow(+tr.dataset.row)));
      paintLive();
      const bc = EL("#btnClear");
      if (bc) bc.addEventListener("click", () => { C().clearBoard(); toast("বোর্ড খালি করা হলো", "", 1600); });
      ELS("input[data-manual]", main).forEach((cb) => {
        cb.addEventListener("change", () => {
          if (!PROG.checks[lab.no]) PROG.checks[lab.no] = {};
          PROG.checks[lab.no][cb.dataset.manual] = cb.checked;
          const all = lab.manual.every((_, i) => PROG.checks[lab.no][i]);
          if (all) {
            PROG.done[lab.no] = true;
            if (!PROG.done[lab.no]) confetti(60);
            saveProg(); renderList();
          }
        });
      });
      const rig = EL("#chkRig"), obs = EL("#chkObs");
      [rig, obs].forEach((cb, k) => cb && cb.addEventListener("change", () => {
        if (!PROG.checks[lab.no]) PROG.checks[lab.no] = {};
        PROG.checks[lab.no][k ? "obs" : "rig"] = cb.checked;
        saveProg();
      }));
    }
  }

  function renderTable(lab) {
    const t = lab.table;
    if (!t) return "";
    const inCols = t.inputs.map((i) => `<th>${i.label}</th>`).join("");
    const outCols = t.outputs.map((o) => `<th>${o.label}</th>`).join("");
    let rows = "";
    t.rows.forEach((row, ri) => {
      const ins = t.inputs.map((_, i) => `<td>${row[i]}</td>`).join("");
      const outs = t.outputs.map((_, oi) => `<td class="exp-out" data-row="${ri}" data-o="${oi}">–</td>`).join("");
      rows += `<tr data-row="${ri}">${ins}${outs}<td class="pass" data-pass="${ri}">·</td></tr>`;
    });
    return `
      <div class="card ttcard">
        <h4>Truth Table <span style="float:right;font-weight:600;letter-spacing:.04em;color:#7f9a89">সারিতে ক্লিক = switch সেট</span></h4>
        <table class="tt"><thead><tr>${inCols}${outCols}<th>✓</th></tr></thead><tbody>${rows}</tbody></table>
        <div class="ttlive"><span>নীল সারি = এখনকার switch · আউটপুট LED-এর সাথে মিলবে</span><span id="ttScore">0 / ${t.rows.length}</span></div>
      </div>`;
  }

  /* ─────────── K-Map explorer ─────────── */
  function renderKMap(lab) {
    const host = EL("#kmapHost");
    if (!host) return;
    const rows = lab.kMap.rows;
    host.innerHTML = `
      <div class="card kmap-card">
        <h4>🗺 K-Map Explorer — 2-variable</h4>
        <p class="kmap-help">1-গুলো টেনে জোড়া লাগাও (click = toggle). ড্রপ-ডাউনে সত্য টেবিল বাছো।</p>
        <div class="kmap-flex">
          <div class="kmap-grid">
            <div class="kmap-corner">A\\B</div>
            <div class="kmap-head">B=0</div>
            <div class="kmap-head">B=1</div>
            <div class="kmap-head rowhead">A=0</div>
            <button class="kmap-cell" data-r="0" data-c="0">${rows[0][0]}</button>
            <button class="kmap-cell" data-r="0" data-c="1">${rows[0][1]}</button>
            <div class="kmap-head rowhead">A=1</div>
            <button class="kmap-cell" data-r="1" data-c="0">${rows[1][0]}</button>
            <button class="kmap-cell" data-r="1" data-c="1">${rows[1][1]}</button>
          </div>
          <div class="kmap-result">
            <span class="sq-title">MINIMIZED</span>
            <b id="kmapExpr">${lab.kMap.expr}</b>
            <p class="micro">Result: m1 + m2 → A⊕B</p>
            <button class="btn primary sm" id="kmapApply">এই সার্কিট বানাও →</button>
          </div>
        </div>
      </div>`;
    ELS(".kmap-cell", host).forEach((c) => {
      c.addEventListener("click", () => {
        c.textContent = c.textContent === "1" ? "0" : "1";
        const cells = ELS(".kmap-cell", host);
        const grid = [[+cells[0].textContent, +cells[1].textContent], [+cells[2].textContent, +cells[3].textContent]];
        const expr = kmapSolve(grid);
        const out = EL("#kmapExpr");
        if (out) out.textContent = expr;
        blip(700, 30, 0.03);
      });
    });
    const apply = EL("#kmapApply");
    if (apply) apply.addEventListener("click", () => { view = "build"; renderAll(); setTimeout(autoSetup, 120); });
  }
  function kmapSolve(g) {
    // 2-var simplified solver — returns expression
    const [a0b0, a0b1, a1b0, a1b1] = [g[0][0], g[0][1], g[1][0], g[1][1]];
    if (a0b0 && a0b1 && a1b0 && a1b1) return "1";
    if (!a0b0 && !a0b1 && !a1b0 && !a1b1) return "0";
    const terms = [];
    if (a0b1 && a1b1) terms.push("B");
    if (a0b0 && a1b0) terms.push("B′");
    if (a1b0 && a1b1) terms.push("A");
    if (a0b0 && a0b1) terms.push("A′");
    if (!terms.length) {
      if (a0b1) terms.push("A′B");
      if (a1b0) terms.push("AB′");
      if (a1b1) terms.push("AB");
      if (a0b0) terms.push("A′B′");
    }
    if (a0b1 && a1b0 && !a0b0 && !a1b1) return "A⊕B";
    if (a0b0 && a1b1 && !a0b1 && !a1b0) return "A⊙B";
    return terms.join(" + ");
  }

  /* ─────────── actions ─────────── */
  function autoSetup() {
    const lab = labOf(activeNo);
    if (!lab || !lab.setup) return;
    if (!state.power) { EL("#pwrSwitch").click(); toast("Power চালু করা হলো", "good", 1400); }
    setTimeout(() => { lab.setup(); }, 60);
  }

  function runTest() {
    const lab = labOf(activeNo);
    if (!lab) return;
    if (!state.power) { EL("#pwrSwitch").click(); setTimeout(runTest, 120); return; }

    if (lab.seqTest && !lab.table) {
      const r = lab.seqTest();
      paintSeq(r);
      if (r.pass === r.total) {
        PROG.done[lab.no] = true; saveProg(); renderList();
        confetti(80);
        toast(`সব ঠিক! 🎉 Lab ${lab.no} pass`, "good", 3200);
        blip(880, 80, 0.04); setTimeout(() => blip(1200, 120, 0.04), 130);
      } else {
        toast(`মিলেছে ${r.pass}/${r.total} — wiring দেখো`, "warn", 3000);
      }
      return;
    }
    const t = lab.table;
    if (!t) return;
    const prevData = state.data.slice();
    let passCount = 0;
    const results = [];
    t.rows.forEach((row) => {
      t.inputs.forEach((inp, i) => { if (inp.kind === "data") C().setData(inp.i, row[i]); });
      C().settleSim();
      const actual = t.outputs.map((o) => {
        const v = window.SIM.logicAt((lab._outNodes && lab._outNodes[t.outputs.indexOf(o)]) || o.node);
        return v === 1 ? 1 : v === 0 ? 0 : "X";
      });
      const expected = row.slice(t.inputs.length);
      const ok = expected.every((e, i) => String(e) === String(actual[i]));
      if (ok) passCount++;
      results.push({ actual, ok });
    });
    t.inputs.forEach((inp) => { if (inp.kind === "data") C().setData(inp.i, prevData[inp.i]); });
    C().settleSim();
    lab._last = { results, passCount };
    paintResults(lab);
    if (passCount === t.rows.length) {
      const was = !!PROG.done[lab.no];
      PROG.done[lab.no] = true; saveProg(); renderList();
      if (!was) confetti(90);
      toast(`সবগুলো রো মিলে গেছে! 🎉 Lab ${lab.no} pass`, "good", 3200);
      blip(880, 80, 0.04); setTimeout(() => blip(1100, 120, 0.04), 130);
    } else {
      toast(`মিলেছে ${passCount}/${t.rows.length} — তার/IC সংযোগ আবার দেখো 🔎`, "warn", 3200);
      blip(240, 140, 0.05);
    }
  }

  /* ── live truth table: the row that matches the switches is highlighted and shows the real outputs ── */
  function outNode(lab, oi) { return (lab._outNodes && lab._outNodes[oi]) || lab.table.outputs[oi].node; }
  function paintLive() {
    const lab = labOf(activeNo);
    if (!lab || !lab.table || view !== "build") return;
    const t = lab.table, main = EL("#currMain");
    if (!main) return;
    const bits = t.inputs.map((inp) => (inp.kind === "data" ? state.data[inp.i] : 0));
    const ri = t.rows.findIndex((row) => bits.every((b, i) => row[i] === b));
    ELS("tr.live", main).forEach((tr) => tr.classList.remove("live"));
    if (ri < 0) return;
    const tr = main.querySelector(`tr[data-row="${ri}"]`);
    if (tr) tr.classList.add("live");
    t.outputs.forEach((_, oi) => {
      const td = main.querySelector(`td.exp-out[data-row="${ri}"][data-o="${oi}"]`);
      if (!td || (lab._last && lab._last.results[ri])) return;
      const v = state.power ? window.SIM.logicAt(outNode(lab, oi)) : null;
      td.textContent = v === 1 ? "1" : v === 0 ? "0" : "–";
      td.className = "exp-out liveval" + (v === 1 ? " lit1" : "");
    });
  }
  function setRow(ri) {
    const lab = labOf(activeNo);
    if (!lab || !lab.table) return;
    if (!state.power) EL("#pwrSwitch").click();
    const t = lab.table;
    t.inputs.forEach((inp, i) => { if (inp.kind === "data") window.EBAUB.setData(inp.i, t.rows[ri][i], true); });
    C().settleSim();
    paintLive();
  }

  function paintResults(lab) {
    if (!lab._last || !lab.table) return;
    const t = lab.table;
    const main = EL("#currMain");
    if (!main) return;
    const { results, passCount } = lab._last;
    results.forEach((r, ri) => {
      t.outputs.forEach((_, oi) => {
        const td = main.querySelector(`td.exp-out[data-row="${ri}"][data-o="${oi}"]`);
        if (!td) return;
        td.textContent = r.actual[oi];
        td.className = "exp-out " + (String(r.actual[oi]) === String(t.rows[ri][t.inputs.length + oi]) ? "pass" : "fail");
      });
      const passTd = main.querySelector(`td[data-pass="${ri}"]`);
      if (passTd) passTd.textContent = r.ok ? "✓" : "✗";
      const tr = main.querySelector(`tr[data-row="${ri}"]`);
      if (tr) tr.classList.toggle("rowpass", r.ok);
    });
    const score = EL("#ttScore");
    if (score) score.textContent = `${passCount} / ${t.rows.length}`;
  }
  function paintSeq(r) {
    const box = EL("#seqBox");
    if (!box) return;
    box.innerHTML = r.labels.map((l, i) =>
      `<div class="seqrow ${r.oks[i] ? "ok" : "bad"}"><span>${r.oks[i] ? "✓" : "✗"}</span><div>${l}</div></div>`).join("") +
      `<div class="ttlive"><span>Clock edge sequence</span><span>${r.pass} / ${r.total}</span></div>`;
  }

  /* ─────────── main render ─────────── */
  function renderAll() {
    const tab = EL("#tab-exp");
    if (!tab) return;
    if (!EL("#currList")) {
      tab.innerHTML = `
        <div class="exp-pick" id="currPick"></div>
        <div class="exp-list" id="currList"></div>
        <div class="exp-main" id="currMain"></div>`;
    }
    renderList();
    renderDetail();
    if (lastExp !== activeNo) { lastExp = activeNo; }
  }

  /* ─────────── init ─────────── */
  function init() {
    renderAll();
    window.EBAUB.CURR_UI = { renderAll, autoSetup, runTest, get activeNo() { return activeNo; }, setActive(n) { activeNo = n; view = "learn"; renderAll(); }, setView(v) { view = v; renderAll(); }, PROG };
    let lt = 0;
    on("change", () => { clearTimeout(lt); lt = setTimeout(paintLive, 30); });
    on("simTick", (() => { let n = 0; return () => { if (++n % 8 === 0) paintLive(); }; })());
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
