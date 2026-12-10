/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — view.js
   Pan / zoom engine (TinkerCAD-style) for the whole board.

   • Mouse wheel            → zoom toward the cursor
   • Drag on empty panel    → pan   (or middle button, or Space+drag, or the Pan tool)
   • Two fingers            → pinch-zoom + pan
   • + / − / 0 / B          → zoom in / out / fit / breadboard
   • Double-click           → fit the whole board

   The board is one 1522×1351 element; we only change its CSS
   transform, so wire/pin coordinates (board space) never change.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const { EL, clamp, emit, on } = window.EBAUB;
  const WORLD = { w: 1522, h: 1351 };
  const BREADBOARD = { x: 392, y: 340, w: 745, h: 716 };
  const MAX_K = 4.5;

  let vp, board, label;
  const v = { x: 0, y: 0, k: 0.5 };
  let fitK = 0.5, minK = 0.2, auto = true, anim = 0;
  const spaceDown = { on: false };

  const size = () => ({ w: vp.clientWidth, h: vp.clientHeight });

  function clampPan() {
    const s = size(), keep = 140;
    v.x = clamp(v.x, keep - WORLD.w * v.k, s.w - keep);
    v.y = clamp(v.y, keep - WORLD.h * v.k, s.h - keep);
  }
  function apply() {
    clampPan();
    board.style.transform = `translate(${v.x.toFixed(2)}px,${v.y.toFixed(2)}px) scale(${v.k.toFixed(4)})`;
    if (label) label.textContent = Math.round(v.k * 100) + "%";
    emit("view", v);
  }
  /* free space around the board: slim tool rails on the sides (desktop) or bars top/bottom (phone) */
  function insets(extra) {
    const s = size(), e = extra || 0;
    return s.w >= 760 ? { l: 84 + e, r: 92 + e, t: 12 + e, b: 12 + e } : { l: 6 + e, r: 6 + e, t: 52 + e, b: 52 + e };
  }
  function computeFit(rect, pad) {
    const s = size(), I = insets(pad === undefined ? 0 : Math.max(0, pad - 12));
    const r = rect || { x: 0, y: 0, w: WORLD.w, h: WORLD.h };
    const aw = Math.max(80, s.w - I.l - I.r), ah = Math.max(80, s.h - I.t - I.b);
    const k = Math.min(aw / r.w, ah / r.h);
    return {
      k,
      x: I.l + (aw - r.w * k) / 2 - r.x * k,
      y: I.t + (ah - r.h * k) / 2 - r.y * k
    };
  }
  function updateLimits() {
    fitK = computeFit().k;
    minK = Math.min(fitK * 0.5, 0.2);
  }

  function animateTo(t, ms) {
    cancelAnimationFrame(anim);
    const from = { x: v.x, y: v.y, k: v.k };
    if (!ms || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { v.x = t.x; v.y = t.y; v.k = t.k; apply(); return; }
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3);
      // interpolate k geometrically so zoom feels even
      v.k = from.k * Math.pow(t.k / from.k, e);
      v.x = from.x + (t.x - from.x) * e;
      v.y = from.y + (t.y - from.y) * e;
      apply();
      if (p < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }

  function fit(ms) { updateLimits(); auto = true; animateTo(computeFit(), ms === undefined ? 220 : ms); }
  function focusRect(r, pad, ms) {
    updateLimits(); auto = false;
    const t = computeFit(r, pad === undefined ? 24 : pad);
    t.k = clamp(t.k, minK, MAX_K);
    animateTo(t, ms === undefined ? 260 : ms);
  }
  const focusBreadboard = (ms) => focusRect(BREADBOARD, 18, ms);

  function zoomAt(cx, cy, newK, ms) {
    newK = clamp(newK, minK, MAX_K);
    const f = newK / v.k;
    auto = false;
    animateTo({ k: newK, x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f }, ms || 0);
  }
  function zoomBy(f, ms) {
    const s = size();
    zoomAt(s.w / 2, s.h / 2, v.k * f, ms === undefined ? 140 : ms);
  }

  /* ── pointer interaction ── */
  const IGNORE = ".pin,.hole,.knob,.bat,.rocker,.pbtn,.dipbody,.wgroup,.dpart,.icleg,button,input,select,textarea,.databar,.vp-tools,.vp-zoom,.vp-status,#partsPanel,.mglass";
  function init() {
    vp = EL("#viewport"); board = EL("#board"); label = EL("#vzl");
    updateLimits();
    v.k = fitK; const f = computeFit(); v.x = f.x; v.y = f.y; apply();

    /* wheel = zoom at cursor */
    vp.addEventListener("wheel", (e) => {
      if (e.target.closest("#partsPanel,.knob")) return;
      e.preventDefault();
      if (e.shiftKey) { auto = false; v.x -= (e.deltaY || e.deltaX); apply(); return; }
      const r = vp.getBoundingClientRect();
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 16; else if (e.deltaMode === 2) dy *= 300;
      const factor = Math.exp(-clamp(dy, -240, 240) * (e.ctrlKey ? 0.012 : 0.0018));
      zoomAt(e.clientX - r.left, e.clientY - r.top, v.k * factor, 0);
    }, { passive: false });

    /* pointers: 1 = pan, 2 = pinch */
    const ptrs = new Map();
    let pan = null, pinch = null;
    const toLocal = (e) => { const r = vp.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const panTool = () => document.body.classList.contains("mode-pan");

    vp.addEventListener("pointerdown", (e) => {
      ptrs.set(e.pointerId, toLocal(e));
      if (ptrs.size === 2) {                         // start pinch
        const [a, b] = [...ptrs.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: v.k, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, x: v.x, y: v.y };
        pan = null; vp.classList.add("panning");
        window.EBAUB.emit("gestureStart");
        return;
      }
      const overUI = e.target.closest(".vp-tools,.vp-zoom,.vp-status,#partsPanel");
      if (overUI) return;
      const onControl = e.target.closest(IGNORE);
      const wantPan = e.button === 1 || spaceDown.on || panTool() || (e.button === 0 && !onControl);
      if (!wantPan || e.button === 2) return;
      cancelAnimationFrame(anim);
      pan = { sx: e.clientX, sy: e.clientY, x: v.x, y: v.y, moved: false, id: e.pointerId };
    });
    vp.addEventListener("pointermove", (e) => {
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, toLocal(e));
      if (pinch && ptrs.size >= 2) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        const k = clamp(pinch.k * d / pinch.d, minK, MAX_K), f = k / pinch.k;
        auto = false;
        v.k = k;
        v.x = cx - (pinch.cx - pinch.x) * f;
        v.y = cy - (pinch.cy - pinch.y) * f;
        apply();
        return;
      }
      if (!pan) return;
      const dx = e.clientX - pan.sx, dy = e.clientY - pan.sy;
      if (!pan.moved && dx * dx + dy * dy < 9) return;
      if (!pan.moved) { pan.moved = true; vp.classList.add("panning"); auto = false; try { vp.setPointerCapture(pan.id); } catch (err) { /* ignore */ } }
      v.x = pan.x + dx; v.y = pan.y + dy; apply();
    });
    const up = (e) => {
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = null;
      if (pan && !ptrs.size) { pan = null; }
      if (!ptrs.size) vp.classList.remove("panning");
    };
    vp.addEventListener("pointerup", up);
    vp.addEventListener("pointercancel", up);
    vp.addEventListener("dblclick", (e) => { if (!e.target.closest(IGNORE + ",.mod")) fit(); });
    vp.addEventListener("contextmenu", (e) => { if (!e.target.closest("input")) e.preventDefault(); });

    /* keyboard */
    const typing = () => /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
    window.addEventListener("keydown", (e) => {
      if (typing() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === "Space" && !/^(BUTTON|A)$/.test(document.activeElement.tagName) && !document.activeElement.hasAttribute("role")) {
        spaceDown.on = true; vp.style.cursor = "grab"; e.preventDefault();
      }
      if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomBy(1.25); }
      else if (e.key === "-" || e.key === "_") { e.preventDefault(); zoomBy(0.8); }
      else if (e.key === "0" && !e.shiftKey) { fit(); }
      else if ((e.key === "b" || e.key === "B") && !e.shiftKey) { focusBreadboard(); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown") {
        if (document.activeElement.classList.contains("knob")) return;
        auto = false; const st = 60;
        if (e.key === "ArrowLeft") v.x += st; if (e.key === "ArrowRight") v.x -= st;
        if (e.key === "ArrowUp") v.y += st; if (e.key === "ArrowDown") v.y -= st;
        e.preventDefault(); apply();
      }
    });
    window.addEventListener("keyup", (e) => { if (e.code === "Space") { spaceDown.on = false; vp.style.cursor = ""; } });
    window.addEventListener("blur", () => { spaceDown.on = false; vp.style.cursor = ""; });

    /* buttons (viewport + top bar) */
    const bind = (id, fn) => { const b = EL(id); if (b) b.addEventListener("click", fn); };
    bind("#vzi", () => zoomBy(1.25)); bind("#vzo", () => zoomBy(0.8));
    bind("#ziB", () => zoomBy(1.25)); bind("#zoB", () => zoomBy(0.8));
    bind("#vfit", () => fit()); bind("#fitB", () => fit()); bind("#vzl", () => fit());
    bind("#vbb", () => focusBreadboard());

    /* keep the view sensible when the viewport changes size (dock fold, learn mode, rotate) */
    let lastW = vp.clientWidth, lastH = vp.clientHeight;
    const onResize = () => {
      const w = vp.clientWidth, h = vp.clientHeight;
      if (!w || !h) return;
      const oldFit = fitK;
      updateLimits();
      if (auto) { const t = computeFit(); v.k = t.k; v.x = t.x; v.y = t.y; }
      else {
        // keep the point at the viewport centre fixed
        v.x += (w - lastW) / 2; v.y += (h - lastH) / 2;
        v.k = clamp(v.k, minK, MAX_K);
      }
      lastW = w; lastH = h; apply();
    };
    if (window.ResizeObserver) new ResizeObserver(onResize).observe(vp);
    window.addEventListener("resize", onResize);

    /* hide the hint after the first interaction */
    const hint = EL("#vpHint");
    if (hint) {
      const hide = () => { hint.classList.add("gone"); };
      vp.addEventListener("wheel", hide, { once: true, passive: true });
      vp.addEventListener("pointerdown", () => setTimeout(hide, 600), { once: true });
      setTimeout(hide, 9000);
    }
  }

  window.EBAUB.VIEW = {
    fit, focusRect, focusBreadboard, zoomBy, zoomAt,
    get k() { return v.k; }, get state() { return { x: v.x, y: v.y, k: v.k }; },
    get isSpace() { return spaceDown.on; }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
