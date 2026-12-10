/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — wiring.js
   Click/drag wiring on the board, colored jumpers, undo/redo,
   live level tinting of wires and pins.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const { EL, ELS, state, WIRE_COLORS, on, emit, toast, blip, clamp } = window.EBAUB;

  const W = { active: false, from: null, wiresLayer: null, ghost: null, undo: [], redo: [] };
  let colorIdx = 4;           // green, like TinkerCAD
  const COLOR_KEY = "ebaubWireColor2";
  try { colorIdx = parseInt(localStorage.getItem(COLOR_KEY) || "4", 10); if (!(colorIdx >= 0 && colorIdx < 8)) colorIdx = 4; } catch (e) { colorIdx = 0; }

  /* ─────────── board-space helpers ─────────── */
  function toBoard(clientX, clientY) {
    const bb = window.EBAUB.boardBox();
    return { x: (clientX - bb.x) / bb.scale, y: (clientY - bb.y) / bb.scale };
  }
  function pinPos(pinId) {
    const p = window.EBAUB.PIN.byId.get(pinId);
    if (!p) return null;
    if (!p.x && !p.y) {
      // fallback live read
      const rc = p.el.getBoundingClientRect();
      const bb = window.EBAUB.boardBox();
      return { x: (rc.left + rc.width / 2 - bb.x) / bb.scale, y: (rc.top + rc.height / 2 - bb.y) / bb.scale };
    }
    return { x: p.x, y: p.y };
  }

  /* ─────────── color naming ─────────── */
  function nextColor() {
    // auto-pick: red for +5V/VCC, slate for GND, else cycle palette
    colorIdx = (colorIdx + 1) % WIRE_COLORS.length;
    try { localStorage.setItem(COLOR_KEY, String(colorIdx)); } catch (e) { /* ignore */ }
    return WIRE_COLORS[colorIdx].v;
  }
  function smartColor(nodeA, nodeB) {
    const N = (nodeA || "") + (nodeB || "");
    if (/P_5V|P_VCC|VA_P|FF_VCC/.test(N)) return "#e74c3c";
    if (/P_GND|FF_GND/.test(N)) return "#3b3f46";
    if (/P_N5|P_VEE|VA_N/.test(N)) return "#2471a3";
    const cyc = [2, 3, 4, 5, 6];            // blue, purple, green, yellow, orange — auto-setup only
    return WIRE_COLORS[cyc[(smartColor.n = ((smartColor.n || 0) + 1)) % cyc.length]].v;
  }

  /* ─────────── wire model ─────────── */
  function addWire(a, b, color, silent) {
    if (!a || !b) return;
    const pa = window.EBAUB.PIN.byId.get(a), pb = window.EBAUB.PIN.byId.get(b);
    if (!pa || !pb) return;
    if (pa.node === pb.node) {
      if (!silent) toast("দুইটা পিন একই নেটে — তার লাগানোর দরকার নেই", "warn", 1900);
      return;
    }
    if (state.wires.some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a))) {
      if (!silent) toast("এই তারটা আগেই আছে", "warn", 1600);
      return;
    }
    const col = color || smartColor(nodeOf(a), nodeOf(b));
    state.wires.push({ id: window.EBAUB.uid("w"), a, b, color: col });
    if (!silent) blip(880, 35, 0.03);
    drawWires();
    emit("wireAdd");
    emit("change");
  }
  function nodeOf(pinId) {
    const p = window.EBAUB.PIN.byId.get(pinId);
    return p ? p.node : "";
  }
  function removeWire(id, silent) {
    const i = state.wires.findIndex((w) => w.id === id);
    if (i < 0) return;
    state.wires.splice(i, 1);
    drawWires();
    if (!silent) { blip(300, 40, 0.03); toast("তার সরানো হলো", "", 1200); }
    emit("wireRemove");
    emit("change");
  }
  function clearWires(silent) {
    if (!state.wires.length) { if (!silent) toast("কোনো তার নেই", "", 1200); return; }
    const backup = JSON.parse(JSON.stringify(state.wires));
    state.wires = [];
    pushUndo({ type: "clear", wires: backup });
    drawWires();
    if (!silent) toast("সব তার मুছে ফেলা হলো · Ctrl+Z দিয়ে ফেরানো যাবে", "", 2400);
    emit("change");
  }

  /* ─────────── undo / redo ─────────── */
  function pushUndo(cmd) { W.undo.push(cmd); if (W.undo.length > 80) W.undo.shift(); W.redo.length = 0; }
  function undo() {
    const c = W.undo.pop();
    if (!c) { toast("Undo করার কিছু নেই", "", 1400); return; }
    if (c.type === "add") {
      const i = state.wires.findIndex((w) => w.id === c.wire.id);
      if (i >= 0) { c.removed = state.wires.splice(i, 1)[0]; }
    } else if (c.type === "remove") {
      state.wires.push(c.wire);
    } else if (c.type === "clear") {
      c.removed = JSON.parse(JSON.stringify(state.wires));
      state.wires = JSON.parse(JSON.stringify(c.wires));
    }
    W.redo.push(c);
    drawWires();
    blip(420, 30, 0.03);
    emit("change");
  }
  function redo() {
    const c = W.redo.pop();
    if (!c) { toast("Redo করার কিছু নেই", "", 1400); return; }
    if (c.type === "add") {
      if (c.removed) { state.wires.push(c.removed); c.removed = null; }
    } else if (c.type === "remove") {
      const i = state.wires.findIndex((w) => w.id === c.wire.id);
      if (i >= 0) state.wires.splice(i, 1);
    } else if (c.type === "clear") {
      state.wires = (c.removed && c.removed.length) ? c.removed : c.wires;
    }
    W.undo.push(c);
    drawWires();
    blip(640, 30, 0.03);
    emit("change");
  }

  /* ─────────── tricolor logic tint ─────────── */
  function logicTint(node) {
    const v = window.SIM ? window.SIM.valOf(node) : null;
    if (v === null || v === undefined) return "float";
    if (v >= 2.0) return "hi";
    if (v <= 0.8) return "lo";
    return "mid";
  }

  /* ─────────── draw ─────────── */
  const BEZ = (x1, y1, x2, y2) => {
    // smooth cable droop with a sideways bow; backfires (curls) when gravity
    // would fold the wire onto itself (e.g. going up from the bottom strip)
    const dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1);
    const up = y2 < y1;
    const lift = Math.min(34, 8 + dy * 0.18 + dx * 0.03);
    const mx = (x1 + x2) / 2 + (x2 > x1 ? 1 : -1) * Math.min(60, dx * 0.06);
    const my = up ? Math.min(y1, y2) - lift : Math.max(y1, y2) - lift * 0.55;
    return `M${x1},${y1} Q${mx},${my} ${x2},${y2}`;
  };

  function drawWires() {
    const layer = EL("#wireLayer");
    if (!layer) return;
    let s = "";
    for (const w of state.wires) {
      const a = pinPos(w.a), b = pinPos(w.b);
      if (!a || !b) continue;
      const tint = Math.min(logicTint(nodeOf(w.a)), logicTint(nodeOf(w.b)));
      const lit = (tint === "hi" || tint === "mid") && state.power;
      const op = 0.95;
      s += `<g class="wgroup ${lit ? "hot" : ""}" data-wid="${w.id}" style="--glow:${lit ? "rgba(255,255,255,.55)" : "transparent"}">`;
      s += `<path class="wire" d="${BEZ(a.x, a.y, b.x, b.y)}" fill="none" stroke="${w.color}" stroke-width="3.4" stroke-linecap="round" opacity="${op}" stroke-opacity=".28" style="stroke-width:7"></path>`;
      s += `<path class="wire" d="${BEZ(a.x, a.y, b.x, b.y)}" fill="none" stroke="${w.color}" stroke-width="3.1" stroke-linecap="round"></path>`;
      s += `<path d="${BEZ(a.x, a.y, b.x, b.y)}" fill="none" stroke="rgba(255,255,255,.28)" stroke-width=".9" stroke-linecap="round" stroke-dasharray="1 6"></path>`;
      s += `<circle class="wjack" cx="${a.x}" cy="${a.y}" r="3.4" fill="${w.color}" stroke="#000" stroke-width=".8"/>`;
      s += `<circle class="wjack" cx="${b.x}" cy="${b.y}" r="3.4" fill="${w.color}" stroke="#000" stroke-width=".8"/>`;
      s += `</g>`;
    }
    layer.innerHTML = s;
    ELS("g.wgroup", layer).forEach((g) => {
      g.addEventListener("click", (e) => { e.stopPropagation(); selectWire(g.dataset.wid); });
    });
    if (selWire) ELS("g.wgroup", layer).forEach((g) => g.classList.toggle("sel", g.dataset.wid === selWire));
    paintPinLevels();
  }

  function paintPinLevels() {
    if (!window.SIM) return;
    for (const id of window.EBAUB.PIN.ids) {
      const p = window.EBAUB.PIN.byId.get(id);
      if (!p) continue;
      const v = window.SIM.valOf(p.node);
      const on = state.power && v !== null && v !== undefined && v >= 2.0;
      if (on !== p._on) {
        p._on = on;
        p.el.classList.toggle("live-hi", on);
      }
    }
  }

  /* ─────────── ghost line while wiring ─────────── */
  function ghost(fromPos, toPos) {
    const layer = EL("#ghostLayer");
    if (!layer) return;
    if (!fromPos || !toPos) { layer.innerHTML = ""; return; }
    const c = WIRE_COLORS[colorIdx].v;
    layer.innerHTML = `<path d="${BEZ(fromPos.x, fromPos.y, toPos.x, toPos.y)}" fill="none" stroke="${c}" stroke-width="2.6" stroke-dasharray="7 6" opacity=".9"/>` +
      `<circle cx="${toPos.x}" cy="${toPos.y}" r="6" fill="none" stroke="${c}" stroke-width="2" opacity=".85"/>`;
  }
  function clearGhost() { const l = EL("#ghostLayer"); if (l) l.innerHTML = ""; }

  /* ─────────── tools: select / wire / pan ─────────── */
  const MODE = { wire: false, pan: false, name: "select" };
  const MODE_MSG = {
    select: "Select — যেকোনো হোল থেকে টেনে তার লাগাও; তার বা IC ক্লিক করে বেছে Delete চাপো",
    wire: "Wire — একটা হোলে ক্লিক, তারপর আরেকটায় ক্লিক",
    pan: "Pan — টেনে বোর্ড সরাও"
  };
  function setMode(name) {
    if (!MODE_MSG[name]) name = "select";
    MODE.name = name;
    MODE.wire = name === "wire";
    MODE.pan = name === "pan";
    document.body.classList.toggle("mode-wire", MODE.wire);
    document.body.classList.toggle("mode-pan", MODE.pan);
    if (MODE.pan) { setSelected(null); clearGhost(); }
    ELS(".modetab").forEach((b) => b.classList.toggle("active", b.dataset.mode === name));
    if (!setMode._first) { setMode._first = true; return; }
    toast(MODE_MSG[name], "", 2200);
  }

  /* pin that is being wired from (click-click) */
  let nearEl = null;
  function setNear(pin) {
    if (nearEl && (!pin || nearEl !== pin.el)) { nearEl.classList.remove("near"); nearEl = null; }
    if (pin && nearEl !== pin.el) { nearEl = pin.el; nearEl.classList.add("near"); }
  }
  function setSelected(pinId) {
    ELS(".pin.sel,.hole.sel").forEach((el) => el.classList.remove("sel"));
    if (pinId) {
      const p = window.EBAUB.PIN.byId.get(pinId);
      if (p) p.el.classList.add("sel");
    }
    W.from = pinId;
    if (!pinId) setNear(null);
  }

  function commitWire(a, b) {
    const before = state.wires.length;
    addWire(a, b, WIRE_COLORS[colorIdx].v, true);      // always the colour the user picked
    if (state.wires.length > before) {
      pushUndo({ type: "add", wire: JSON.parse(JSON.stringify(state.wires[state.wires.length - 1])) });
      blip(880, 35, 0.03);
    } else if (window.EBAUB.PIN.byId.get(a) && window.EBAUB.PIN.byId.get(b) && nodeOf(a) === nodeOf(b)) {
      toast("এই দুই পিন আগে থেকেই জোড়া আছে", "warn", 1500);
    }
  }

  function selectPin(pinId) {
    if (!W.from) { setSelected(pinId); blip(700, 25, 0.02); return; }
    if (W.from === pinId) { setSelected(null); clearGhost(); return; }
    const a = W.from;
    setSelected(null);
    clearGhost();
    commitWire(a, pinId);
  }

  /* selection of a wire (click) — Delete removes it */
  let selWire = null;
  function selectWire(id) {
    selWire = id;
    ELS("#wireLayer g.wgroup").forEach((g) => g.classList.toggle("sel", g.dataset.wid === id));
    if (id) window.EBAUB.selectPart && window.EBAUB.selectPart(null, true);
  }
  /* click a colour while a wire is selected → recolour that wire (like TinkerCAD) */
  function recolorSelected(v) {
    const w = selWire && state.wires.find((x) => x.id === selWire);
    if (!w) return false;
    w.color = v;
    drawWires();
    emit("change");
    return true;
  }
  function deleteSelected() {
    if (selWire) {
      const w = state.wires.find((x) => x.id === selWire);
      if (w) { pushUndo({ type: "remove", wire: JSON.parse(JSON.stringify(w)) }); removeWire(w.id, true); toast("তার সরানো হলো · Ctrl+Z ফেরাবে", "", 1500); }
      selWire = null;
      return true;
    }
    return false;
  }

  /* wires never intercept the mouse (so a wire lying across a hole cannot block that hole);
     we test the wire strokes by hand when the click did not land on a pin */
  function wireGroupAt(cx, cy) {
    const layer = EL("#wireLayer");
    if (!layer || !layer.createSVGPoint) return null;
    const tp = toBoard(cx, cy), pt = layer.createSVGPoint();
    pt.x = tp.x; pt.y = tp.y;
    const groups = ELS("g.wgroup", layer);
    for (let i = groups.length - 1; i >= 0; i--) {
      const p = groups[i].querySelector("path.wire");
      if (p && p.isPointInStroke(pt)) return groups[i];
    }
    return null;
  }

  function init() {
    W.wiresLayer = EL("#wireLayer");
    const board = EL("#board");
    const pinOf = (t) => (t && t.closest ? t.closest("[data-pin-id]") : null);

    /* ---- drag from a pin → wire ---- */
    board.addEventListener("pointerdown", (e) => {
      if (MODE.pan || e.button !== 0) return;
      const pin = pinOf(e.target);
      if (!pin) return;
      if (window.APP && window.APP.trayMode && window.APP.trayMode.placing) return;
      W.dragging = { from: pin.dataset.pinId, moved: false, sx: e.clientX, sy: e.clientY, id: e.pointerId };
      const move = (ev) => {
        if (!W.dragging) return;
        const dx = ev.clientX - W.dragging.sx, dy = ev.clientY - W.dragging.sy;
        if (!W.dragging.moved && dx * dx + dy * dy > 36) W.dragging.moved = true;
        if (W.dragging.moved) {
          const fp = pinPos(W.dragging.from), tp = toBoard(ev.clientX, ev.clientY);
          const near = window.EBAUB.nearestPin(tp.x, tp.y, 14);
          setNear(near && near.id !== W.dragging.from ? near : null);
          ghost(fp, near ? { x: near.x, y: near.y } : tp);
          if (!W.from) setSelected(W.dragging.from);
        }
      };
      const up = (ev) => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        const d = W.dragging; W.dragging = null;
        if (!d || !d.moved) return;
        const tp = toBoard(ev.clientX, ev.clientY);
        const near = window.EBAUB.nearestPin(tp.x, tp.y, 16);
        setSelected(null); clearGhost(); setNear(null);
        if (near && near.id !== d.from) commitWire(d.from, near.id);
        board.dataset.skipClick = "1";
        setTimeout(() => { delete board.dataset.skipClick; }, 60);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    });
    /* ---- click-click ---- */
    board.addEventListener("click", (e) => {
      if (board.dataset.skipClick || MODE.pan) return;
      const pin = pinOf(e.target);
      if (!pin) {
        const g = MODE.wire ? null : wireGroupAt(e.clientX, e.clientY);   // pins always win over a wire that passes over them
        if (g) { selectWire(g.dataset.wid); return; }
        selectWire(null);
        if (W.from && !e.target.closest(".mod,.bbplate")) { setSelected(null); clearGhost(); }
        return;
      }
      selectPin(pin.dataset.pinId);
    });
    /* hover highlight for wires (only when the pointer is not on a pin) */
    let hoverG = null;
    board.addEventListener("pointermove", (e) => {
      if (MODE.pan || MODE.wire || W.from || W.dragging) { if (hoverG) { hoverG.classList.remove("hover"); hoverG = null; } return; }
      const g = pinOf(e.target) ? null : wireGroupAt(e.clientX, e.clientY);
      if (g !== hoverG) { if (hoverG) hoverG.classList.remove("hover"); hoverG = g; if (g) g.classList.add("hover"); board.style.cursor = g ? "pointer" : ""; }
    });
    /* rubber-band while a first pin is chosen */
    board.addEventListener("pointermove", (e) => {
      if (!W.from || W.dragging) return;
      const fp = pinPos(W.from), tp = toBoard(e.clientX, e.clientY);
      const near = window.EBAUB.nearestPin(tp.x, tp.y, 14);
      setNear(near && near.id !== W.from ? near : null);
      ghost(fp, near ? { x: near.x, y: near.y } : tp);
    });

    window.addEventListener("keydown", (e) => {
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
      if (e.key === "Escape") {
        if (W.from) { setSelected(null); clearGhost(); }
        else if (!EL("#modal").hidden) window.EBAUB.closeModal();
        else selectWire(null);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) { e.preventDefault(); redo(); }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (deleteSelected()) { e.preventDefault(); return; }
        if (window.EBAUB.deleteSelectedPart && window.EBAUB.deleteSelectedPart()) e.preventDefault();
      }
      if (/^[1-8]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        colorIdx = parseInt(e.key, 10) - 1;
        try { localStorage.setItem(COLOR_KEY, String(colorIdx)); } catch (err) { /* ignore */ }
        ELS("#palette i").forEach((x, k) => x.classList.toggle("on", k === colorIdx));
        toast("তার রং: " + WIRE_COLORS[colorIdx].n, "", 1100);
      }
      if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
        if (e.key === "w" || e.key === "W") setMode(MODE.wire ? "select" : "wire");
        if (e.key === "v" || e.key === "V") setMode("select");
        if (e.key === "h" || e.key === "H") setMode(MODE.pan ? "select" : "pan");
      }
    });
    window.EBAUB.on("geom", () => drawWires());
    window.EBAUB.on("parts", () => drawWires());
    window.EBAUB.on("boardReady", () => setTimeout(drawWires, 100));
    const undoB = EL("#undoB"), redoB = EL("#redoB");
    if (undoB) undoB.addEventListener("click", undo);
    if (redoB) redoB.addEventListener("click", redo);

    window.EBAUB.WIRING = {
      drawWires, addWire, removeWire, clearWires, undo, redo, pushUndo,
      pinPos, toBoard, paintPinLevels, selectPin, setSelected, setMode, selectWire, recolorSelected,
      get mode() { return MODE; },
      get color() { return WIRE_COLORS[colorIdx].v; },
      setColor(i) { colorIdx = i; },
      get colorIdx() { return colorIdx; }
    };
    ELS(".modetab").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
    setMode("select");
    setTimeout(drawWires, 200);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
