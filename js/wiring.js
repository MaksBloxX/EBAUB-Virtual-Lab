/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — wiring.js
   Click/drag wiring on the board, colored jumpers, undo/redo,
   live level tinting of wires and pins.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const { EL, ELS, state, WIRE_COLORS, on, emit, toast, blip, clamp } = window.EBAUB;

  const W = { active: false, from: null, wiresLayer: null, ghost: null, undo: [], redo: [] };
  let colorIdx = 0;
  const COLOR_KEY = "ebaubWireColor";
  try { colorIdx = parseInt(localStorage.getItem(COLOR_KEY) || "0", 10) || 0; } catch (e) { colorIdx = 0; }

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
    return WIRE_COLORS[colorIdx].v;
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
      g.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = g.dataset.wid;
        const w = state.wires.find((x) => x.id === id);
        if (!w) return;
        pushUndo({ type: "remove", wire: JSON.parse(JSON.stringify(w)) });
        removeWire(id, true);
        emit("wireRemove");
        emit("change");
      });
    });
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

  /* ─────────── WIRE MODE (TinkerCAD style) ─────────── */
  const MODE = { wire: false, drag: false };
  function setMode(name) {
    MODE.wire = name === "wire";
    MODE.drag = name === "drag";
    document.body.classList.toggle("mode-wire", MODE.wire);
    document.body.classList.toggle("mode-drag", MODE.drag);
    if (!MODE.wire) { setSelected(null); clearGhost(); }
    ELS(".modetab").forEach((b) => b.classList.toggle("active", b.dataset.mode === name));
    toast(MODE.wire ? "🔌 Wire mode চালু — দুইটা পিনে ক্লিক করে তার লাগাও"
          : MODE.drag ? "✋ Move mode — IC/component টেনে সরাও"
          : "🖱 Select mode", "", 1700);
  }

  function setSelected(pinId) {
    ELS(".pin.sel").forEach((el) => el.classList.remove("sel"));
    if (pinId) {
      const p = window.EBAUB.PIN.byId.get(pinId);
      if (p) p.el.classList.add("sel");
    }
    W.from = pinId;
  }

  function selectPin(pinId) {
    if (!MODE.wire) {
      // not in wire mode: hint once
      if (!W._modeHinted) {
        W._modeHinted = true;
        toast("তার লাগাতে আগে উপরের 🔌 Wire টুল বেছে নাও", "", 2600);
        setTimeout(() => { W._modeHinted = false; }, 4000);
      }
      return;
    }
    if (!state.power) { toast("আগে POWER switch চালু করো (বাঁয়ে উপরে)", "warn", 2400); }
    if (!W.from) {
      setSelected(pinId);
      blip(700, 25, 0.02);
      return;
    }
    if (W.from === pinId) { setSelected(null); clearGhost(); return; }
    const a = W.from;
    setSelected(null);
    clearGhost();
    const wire = { id: window.EBAUB.uid("w"), a, b: pinId, color: smartColor(nodeOf(a), nodeOf(pinId)) };
    const before = state.wires.length;
    addWire(a, pinId, wire.color, true);
    if (state.wires.length > before) {
      pushUndo({ type: "add", wire: JSON.parse(JSON.stringify(state.wires[state.wires.length - 1])) });
      blip(880, 35, 0.03);
    }
  }

  function init() {
    W.wiresLayer = EL("#wireLayer");
    // board click: pins are inside board; use delegated pointerdown+click
    const board = EL("#board");
    board.addEventListener("pointerdown", (e) => {
      if (!MODE.wire) return;
      const pin = e.target.closest(".pin");
      if (pin && pin.dataset.pinId) {
        W.dragging = { from: pin.dataset.pinId, moved: false, sx: e.clientX, sy: e.clientY };
      }
    });
    board.addEventListener("pointermove", (e) => {
      if (W.dragging) {
        const dx = e.clientX - W.dragging.sx, dy = e.clientY - W.dragging.sy;
        if (!W.dragging.moved && (dx * dx + dy * dy) > 100) W.dragging.moved = true;
        if (W.dragging.moved) {
          const fp = pinPos(W.dragging.from);
          const tp = toBoard(e.clientX, e.clientY);
          ghost(fp, tp);
          if (!W.from) setSelected(W.dragging.from);
        }
      }
    });
    board.addEventListener("pointerup", (e) => {
      if (W.dragging && W.dragging.moved) {
        // find snap target
        const tp = toBoard(e.clientX, e.clientY);
        const near = window.EBAUB.nearestPin(tp.x, tp.y, 20);
        if (near && near.id !== W.dragging.from) {
          const from = W.dragging.from;
          setSelected(null);
          clearGhost();
          const before = state.wires.length;
          addWire(from, near.id, smartColor(nodeOf(from), near.node), true);
          if (state.wires.length > before) {
            pushUndo({ type: "add", wire: JSON.parse(JSON.stringify(state.wires[state.wires.length - 1])) });
            blip(880, 35, 0.03);
          }
        } else {
          clearGhost();
        }
        W.dragging = null;
        // avoid click handler firing
        board.dataset.skipClick = "1";
        setTimeout(() => { delete board.dataset.skipClick; }, 40);
      } else {
        W.dragging = null;
      }
    });
    board.addEventListener("click", (e) => {
      if (board.dataset.skipClick) return;
      const pin = e.target.closest(".pin");
      if (!pin || !pin.dataset.pinId) return;
      selectPin(pin.dataset.pinId);
    });
    window.addEventListener("keydown", (e) => {
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
      if (e.key === "Escape") {
        if (W.from) { setSelected(null); clearGhost(); }
        else if (!EL("#modal").hidden) window.EBAUB.closeModal();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "z") { e.preventDefault(); undo(); }
      if ((e.ctrlKey || e.metaKey) && (e.key === "y" || (e.shiftKey && e.key === "Z"))) { e.preventDefault(); redo(); }
      if (e.key === "Delete" || e.key === "Backspace") { /* handled by dock */ }
      // color cycle with number keys
      if (/^[1-8]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) {
        colorIdx = parseInt(e.key, 10) - 1;
        try { localStorage.setItem(COLOR_KEY, String(colorIdx)); } catch (err) { /* ignore */ }
        toast("তার রং: " + WIRE_COLORS[colorIdx].n, "", 1100);
      }
    });
    // board changes that affect geometry or nets
    window.EBAUB.on("geom", () => drawWires());
    window.EBAUB.on("parts", () => drawWires());
    window.EBAUB.on("boardReady", () => {
      setTimeout(drawWires, 250);
    });
    // toolbar buttons
    const undoB = EL("#undoB"), redoB = EL("#redoB");
    if (undoB) undoB.addEventListener("click", undo);
    if (redoB) redoB.addEventListener("click", redo);

    window.EBAUB.WIRING = {
      drawWires, addWire, removeWire, clearWires, undo, redo, pushUndo,
      pinPos, toBoard, paintPinLevels, selectPin, setSelected, setMode,
      get mode() { return MODE; },
      get color() { return WIRE_COLORS[colorIdx].v; },
      setColor(i) { colorIdx = i; },
      get colorIdx() { return colorIdx; }
    };
    // mode buttons
    ELS(".modetab").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
    setMode("select");
    setTimeout(drawWires, 400);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
