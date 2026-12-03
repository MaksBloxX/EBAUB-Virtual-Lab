/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — labs.js
   Guided experiments for the SB-700 trainer, with auto-setup,
   live truth tables and automatic pass/fail testing.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const { EL, ELS, state, on, emit, toast, confetti, blip } = window.EBAUB;

  /* ═══════════════════ 1. helper: wiring by node ═══════════════════ */
  function findPinForNode(node) {
    const ids = window.EBAUB.PIN.byNode.get(node) || [];
    // prefer sockets that are not IC legs (so we visually start at the socket)
    const plain = ids.filter((id) => !id.startsWith("leg"));
    return (plain[0] || ids[0]) || null;
  }
  function legPin(part, pinNo) { return "leg" + part.id + "_" + pinNo; }

  function wire(nodeA, nodeB, color, partA, pinA, partB, pinB) {
    const a = partA ? legPin(partA, pinA) : findPinForNode(nodeA);
    const b = partB ? legPin(partB, pinB) : findPinForNode(pinB);
    if (!a || !b) { console.warn("wire fail", nodeA, nodeB, pinA, pinB); return false; }
    window.EBAUB.WIRING.addWire(a, b, color, true);
    return true;
  }

  function clearBoard(keepWires) {
    // remove ICs
    for (const p of state.parts.slice()) window.SIM.removePart(p.id);
    state.parts.length = 0;
    if (!keepWires) { state.wires.length = 0; window.EBAUB.WIRING.pushUndo({ type: "clear", wires: [] }); }
    window.SIM.renderParts();
    window.EBAUB.WIRING.drawWires();
    window.EBAUB.relayoutPins();
    emit("parts");
  }

  function powerIC(part, vccNode, gndNode) {
    const vcc = findPinForNode(vccNode || "P_5V");
    const gnd = findPinForNode(gndNode || "P_GND");
    const a = legPin(part, 14), b = legPin(part, 7);
    if (a && vcc) window.EBAUB.WIRING.addWire(a, vcc, "#e74c3c", true);
    if (b && gnd) window.EBAUB.WIRING.addWire(b, gnd, "#3b3f46", true);
  }

  function setData(i, v) {
    state.data[i] = v ? 1 : 0;
    const el = EL("#dsw" + i);
    if (el) el.setAttribute("aria-checked", state.data[i] ? "true" : "false");
  }

  /* ═══════════════════ 2. experiment definitions ═══════════════════ */
  const EXPS = [
    {
      id: 1, no: "01", title: "Power-up & Power Rails", bn: "পাওয়ার চালু ও রেল যাচাই",
      aim: "ট্রেইনার বোর্ডের পাওয়ার সাপ্লাই কীভাবে কাজ করে তা বুঝে নেওয়া — মাস্টার পাওয়ার, লজিক পিন, আর DVM দিয়ে ভোল্টেজ মাপা।",
      parts: ["DVM", "কোনো IC লাগবে না"],
      steps: [
        "বাঁয়ে উপরে <b>POWER</b> রকার সুইচটা ক্লিক করো (অথবা কীবোর্ডে <span class='kbd'>P</span> চাপো)।",
        "চারটা লাল ইন্ডিকেটর জ্বলে উঠবে — +5V, −V, +V, +5V।",
        "DVM-এর <b>+</b> পিন থেকে তার টেনে <b>DC POWER SUPPLY</b>-এর <b>+VCC</b> সকেটে লাগাও, আর DVM-এর <b>−</b> পিন থেকে <b>GND</b>-তে লাগাও।",
        "DVM স্ক্রিনে প্রায় <b>5.00</b> দেখা যাবে। এখন <b>DC POWER SUPPLY</b>-এর সবুজ knob ঘুরিয়ে +V বদলাও — DVM বদলে যাবে।",
        "+ ও − পিন দুইটাই <b>+5V</b>-তে লাগিয়ে দেখো — DVM 0 দেখাবে (একই পটেনশিয়াল)।"
      ],
      hints: [
        ["DVM +", "→", "P_VCC socket (+V adjustable)", "#e74c3c"],
        ["DVM −", "→", "P_GND socket", "#3b3f46"]
      ],
      setup() {
        clearBoard();
        setTimeout(() => {
          const a = findPinForNode("DVM_P"), b = findPinForNode("P_VCC");
          if (a && b) window.EBAUB.WIRING.addWire(a, b, "#e74c3c", true);
          const c = findPinForNode("DVM_N"), d = findPinForNode("P_GND");
          if (c && d) window.EBAUB.WIRING.addWire(c, d, "#3b3f46", true);
          finishSetup();
        }, 60);
      },
      seqTest() {
        const vp = window.SIM.valOf("DVM_P"), vn = window.SIM.valOf("DVM_N");
        const ok1 = vp !== null && vn !== null;
        const diff = ok1 ? vp - vn : 0;
        const ok2 = ok1 && Math.abs(diff - state.vAdj) < 0.12;
        const old = state.vAdj;
        state.vAdj = Math.min(3, Math.max(0, old - 2));
        settleSim();
        const vp2 = window.SIM.valOf("DVM_P");
        const ok3 = vp2 !== null && Math.abs(vp2 - state.vAdj) < 0.12;
        state.vAdj = old;
        settleSim();
        return {
          oks: [ok1, ok2, ok3],
          labels: [
            `DVM-এর + আর − দুটোই কোনো নেটে সংযুক্ত <b>(পেলাম: ${ok1 ? "হ্যাঁ" : "না"})</b>`,
            `DVM রিডিং ≈ knob-এর মান <b>(পেলাম: ${ok1 ? diff.toFixed(2) : "—"} V, দরকার ${old.toFixed(1)} V)</b>`,
            `knob ঘুরিয়ে +V কমালে DVM রিডিং কমে <b>(পেলাম: ${vp2 !== null ? vp2.toFixed(2) : "—"} V)</b>`
          ],
          pass: [ok1, ok2, ok3].filter(Boolean).length, total: 3
        };
      },
      manual: ["DVM-এ 5V এর কাছাকাছি রিডিং দেখা গেছে", "knob ঘুরিয়ে +V পরিবর্তন দেখা গেছে"]
    },
    {
      id: 2, no: "02", title: "Logic Indicator (LED)", bn: "লজিক ইন্ডিকেটর — LED",
      aim: "DATA switch দিয়ে লজিক 0/1 তৈরি করে 8-bit LED display-এ দেখা। বোর্ডের প্রতিটি LED-এর পাশে একটা সকেট আছে — সেখানে সিগন্যাল দিলে LED জ্বলে।",
      parts: ["8-bit LED display", "Data switches"],
      steps: [
        "Power চালু থাকা অবস্থায় <b>8 BIT LED DISPLAY</b>-এর <b>LED0</b> সকেট থেকে তার টেনে নিচের <b>DATA SWITCH 0</b> সকেটে লাগাও।",
        "DATA switch 0 ফ্লিপ করো — LED0 জ্বলে/নিভে যাবে।",
        "একইভাবে LED3 ← SW3, LED7 ← SW7 লাগিয়ে সবার উপরের ও নিচের সারিতে দেখো।",
        "মনে রাখো: বাস্তব বোর্ডে LED-এর সাথে <b>330Ω</b> সিরিজ রেজিস্টর লাগে; এই সিমুলেটরটি সেটা ধরে নিয়েছে।"
      ],
      hints: [
        ["LED0 socket", "→", "SW0 socket", "#f1c40f"]
      ],
      setup() {
        clearBoard();
        setTimeout(() => {
          const a = findPinForNode("LED0"), b = findPinForNode("SW0");
          if (a && b) window.EBAUB.WIRING.addWire(a, b, "#f1c40f", true);
          finishSetup();
        }, 60);
      },
      seqTest() {
        const prev = state.data[0];
        setData(0, 1); settleSim(); const on = window.SIM.logicAt("LED0");
        setData(0, 0); settleSim(); const off = window.SIM.logicAt("LED0");
        setData(0, prev); settleSim();
        const ok1 = on === 1, ok2 = off === 0;
        return {
          oks: [ok1, ok2],
          labels: [
            `SW0 = 1 করলে LED0 জ্বলে <b>(পেলাম: ${on === "X" ? "কোনো সংযোগ নেই" : on === 1 ? "জ্বলে" : "নেভে"})</b>`,
            `SW0 = 0 করলে LED0 নেভে <b>(পেলাম: ${off === "X" ? "কোনো সংযোগ নেই" : off === 0 ? "নেভে" : "জ্বলে"})</b>`
          ],
          pass: [ok1, ok2].filter(Boolean).length, total: 2
        };
      },
      manual: ["DATA switch ফ্লিপ করলে LED জ্বলেছে/নিভেছে"]
    },
    {
      id: 3, no: "03", title: "NAND Gate (7400)", bn: "NAND গেট — ট্রুথ টেবিল",
      aim: "SN7400-এর একটা NAND গেটের ট্রুথ টেবিল বের করা: Y = (A·B)′",
      parts: ["SN7400 ×1", "SW0, SW1", "LED0"],
      steps: [
        "<b>Auto-setup</b> চাপলে 7400 IC বসবে আর পাওয়ার+ইনপুট+আউটপুট তার লাগবে।",
        "নিজে করতে চাইলে: Parts tray → SN7400 বসাও; pin 14 → +5V, pin 7 → GND; pin 1 → SW0, pin 2 → SW1, pin 3 → LED0।",
        "DATA switch 0 আর 1-এর চারটা কম্বিনেশন চালিয়ে ট্রুথ টেবিল পূরণ করো।",
        "<b>Run test</b> চাপলে সিমুলেটর নিজেই চারটা ইনপুট চালিয়ে ফল মিলিয়ে দেখবে।"
      ],
      hints: [
        ["7400 pin 14", "→", "P_5V", "#e74c3c"],
        ["7400 pin 7", "→", "P_GND", "#3b3f46"],
        ["7400 pin 1 (A)", "→", "SW0", "#f1c40f"],
        ["7400 pin 2 (B)", "→", "SW1", "#2ecc71"],
        ["7400 pin 3 (Y)", "→", "LED0", "#4a90e2"]
      ],
      setup() {
        clearBoard();
        const ic = state.parts.length ? state.parts[0] : null;
        window.SIM.placePart("7400", 1, 22, 2);
        const p = state.parts[state.parts.length - 1];
        setTimeout(() => {
          powerIC(p);
          wire(0, 0, "#f1c40f", p, 1, null, "SW0");
          wire(0, 0, "#2ecc71", p, 2, null, "SW1");
          wire(0, 0, "#4a90e2", p, 3, null, "LED0");
          finishSetup();
        }, 60);
      },
      table: {
        inputs: [{ label: "A (SW0)", kind: "data", i: 0 }, { label: "B (SW1)", kind: "data", i: 1 }],
        outputs: [{ label: "Y (LED0)", node: "LED0" }],
        rows: [
          [0, 0, 1], [0, 1, 1], [1, 0, 1], [1, 1, 0]
        ]
      }
    },
    {
      id: 4, no: "04", title: "AND Gate (7408)", bn: "AND গেট — ট্রুথ টেবিল",
      aim: "SN7408 AND গেট: Y = A·B — দুই ইনপুট HIGH হলেই আউটপুট HIGH।",
      parts: ["SN7408 ×1", "SW0, SW1", "LED0"],
      steps: [
        "Auto-setup চেপে বোর্ড তৈরি করো (অথবা নিজে 7408 বসিয়ে একইভাবে তার লাগাও)।",
        "চারটা ইনপুট কম্বিনেশনে LED0 দেখে ট্রুথ টেবিল মেলাও।",
        "Run test চেপে যাচাই করো।"
      ],
      hints: [
        ["7408 pin 14", "→", "P_5V", "#e74c3c"],
        ["7408 pin 7", "→", "P_GND", "#3b3f46"],
        ["7408 pin 1 (A)", "→", "SW0", "#f1c40f"],
        ["7408 pin 2 (B)", "→", "SW1", "#2ecc71"],
        ["7408 pin 3 (Y)", "→", "LED0", "#4a90e2"]
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("7408", 1, 22, 2);
        const p = state.parts[state.parts.length - 1];
        setTimeout(() => {
          powerIC(p);
          wire(0, 0, "#f1c40f", p, 1, null, "SW0");
          wire(0, 0, "#2ecc71", p, 2, null, "SW1");
          wire(0, 0, "#4a90e2", p, 3, null, "LED0");
          finishSetup();
        }, 60);
      },
      table: {
        inputs: [{ label: "A (SW0)", kind: "data", i: 0 }, { label: "B (SW1)", kind: "data", i: 1 }],
        outputs: [{ label: "Y (LED0)", node: "LED0" }],
        rows: [[0, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 1]]
      }
    },
    {
      id: 5, no: "05", title: "OR Gate (7432)", bn: "OR গেট — ট্রুথ টেবিল",
      aim: "SN7432 OR গেট: Y = A + B — যে-কোনো একটা ইনপুট HIGH হলেই আউটপুট HIGH।",
      parts: ["SN7432 ×1", "SW0, SW1", "LED0"],
      steps: [
        "Auto-setup চেপে বোর্ড তৈরি করো।",
        "চারটা কম্বিনেশনে ট্রুথ টেবিল মিলাও, তারপর Run test।"
      ],
      hints: [
        ["7432 pin 14", "→", "P_5V", "#e74c3c"],
        ["7432 pin 7", "→", "P_GND", "#3b3f46"],
        ["7432 pin 1 (A)", "→", "SW0", "#f1c40f"],
        ["7432 pin 2 (B)", "→", "SW1", "#2ecc71"],
        ["7432 pin 3 (Y)", "→", "LED0", "#4a90e2"]
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("7432", 1, 22, 2);
        const p = state.parts[state.parts.length - 1];
        setTimeout(() => {
          powerIC(p);
          wire(0, 0, "#f1c40f", p, 1, null, "SW0");
          wire(0, 0, "#2ecc71", p, 2, null, "SW1");
          wire(0, 0, "#4a90e2", p, 3, null, "LED0");
          finishSetup();
        }, 60);
      },
      table: {
        inputs: [{ label: "A (SW0)", kind: "data", i: 0 }, { label: "B (SW1)", kind: "data", i: 1 }],
        outputs: [{ label: "Y (LED0)", node: "LED0" }],
        rows: [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 1]]
      }
    },
    {
      id: 6, no: "06", title: "XOR Gate (7486)", bn: "XOR গেট — ট্রুথ টেবিল",
      aim: "SN7486 XOR গেট: Y = A⊕B — ইনপুট ভিন্ন হলে আউটপুট HIGH।",
      parts: ["SN7486 ×1", "SW0, SW1", "LED0"],
      steps: [
        "Auto-setup চেপে বোর্ড তৈরি করো।",
        "চারটা কম্বিনেশনে ট্রুথ টেবিল মিলাও। ইনপুট একই হলে LED নিভে থাকবে — খেয়াল করো।",
        "Run test চেপে যাচাই করো।"
      ],
      hints: [
        ["7486 pin 14", "→", "P_5V", "#e74c3c"],
        ["7486 pin 7", "→", "P_GND", "#3b3f46"],
        ["7486 pin 1 (A)", "→", "SW0", "#f1c40f"],
        ["7486 pin 2 (B)", "→", "SW1", "#2ecc71"],
        ["7486 pin 3 (Y)", "→", "LED0", "#4a90e2"]
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("7486", 1, 22, 2);
        const p = state.parts[state.parts.length - 1];
        setTimeout(() => {
          powerIC(p);
          wire(0, 0, "#f1c40f", p, 1, null, "SW0");
          wire(0, 0, "#2ecc71", p, 2, null, "SW1");
          wire(0, 0, "#4a90e2", p, 3, null, "LED0");
          finishSetup();
        }, 60);
      },
      table: {
        inputs: [{ label: "A (SW0)", kind: "data", i: 0 }, { label: "B (SW1)", kind: "data", i: 1 }],
        outputs: [{ label: "Y (LED0)", node: "LED0" }],
        rows: [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]]
      }
    },
    {
      id: 7, no: "07", title: "NOT Gate (7404)", bn: "NOT গেট — ইনভার্টার",
      aim: "SN7404 ইনভার্টার: Y = A′ — ইনপুট উল্টে দেয়।",
      parts: ["SN7404 ×1", "SW0", "LED0"],
      steps: [
        "Auto-setup চেপে বোর্ড তৈরি করো (7404-এর pin 1 ইনপুট, pin 2 আউটপুট)।",
        "SW0 ফ্লিপ করো — LED0 উল্টো আচরণ করবে।",
        "Run test চেপে যাচাই করো।"
      ],
      hints: [
        ["7404 pin 14", "→", "P_5V", "#e74c3c"],
        ["7404 pin 7", "→", "P_GND", "#3b3f46"],
        ["7404 pin 1 (A)", "→", "SW0", "#f1c40f"],
        ["7404 pin 2 (Y)", "→", "LED0", "#4a90e2"]
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("7404", 1, 22, 2);
        const p = state.parts[state.parts.length - 1];
        setTimeout(() => {
          powerIC(p);
          wire(0, 0, "#f1c40f", p, 1, null, "SW0");
          wire(0, 0, "#4a90e2", p, 2, null, "LED0");
          finishSetup();
        }, 60);
      },
      table: {
        inputs: [{ label: "A (SW0)", kind: "data", i: 0 }],
        outputs: [{ label: "Y (LED0)", node: "LED0" }],
        rows: [[0, 1], [1, 0]]
      }
    },
    {
      id: 8, no: "08", title: "Half Adder (7486 + 7408)", bn: "হাফ অ্যাডার — দুটি IC",
      aim: "XOR + AND দিয়ে হাফ অ্যাডার: Sum = A⊕B, Carry = A·B। দুইটা IC একসাথে ব্যবহার।",
      parts: ["SN7486 ×1", "SN7408 ×1", "SW0, SW1", "LED0 (Sum), LED1 (Carry)"],
      steps: [
        "Auto-setup চাপলে দুইটা IC বসবে আর ৬টা তার লাগবে।",
        "Sum → LED0, Carry → LED1।",
        "চারটা কম্বিনেশনে চালিয়ে সত্যতা মিলাও। 1+1 = 10 (Carry 1, Sum 0)।",
        "Run test চেপে যাচাই করো।"
      ],
      hints: [
        ["7486 pin 1,2 → SW0, SW1", "|", "7486 pin 3 → LED0 (Sum)", "#f1c40f"],
        ["7408 pin 1,2 → SW0, SW1", "|", "7408 pin 3 → LED1 (Carry)", "#2ecc71"]
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("7486", 1, 14, 2);
        window.SIM.placePart("7408", 1, 36, 2);
        const xor = state.parts[0], and = state.parts[1];
        setTimeout(() => {
          powerIC(xor); powerIC(and);
          wire(0, 0, "#f1c40f", xor, 1, null, "SW0");
          wire(0, 0, "#f1c40f", xor, 2, null, "SW1");
          wire(0, 0, "#4a90e2", xor, 3, null, "LED0");
          wire(0, 0, "#2ecc71", and, 1, null, "SW0");
          wire(0, 0, "#2ecc71", and, 2, null, "SW1");
          wire(0, 0, "#e67e22", and, 3, null, "LED1");
          finishSetup();
        }, 60);
      },
      table: {
        inputs: [{ label: "A (SW0)", kind: "data", i: 0 }, { label: "B (SW1)", kind: "data", i: 1 }],
        outputs: [{ label: "Sum (LED0)", node: "LED0" }, { label: "Carry (LED1)", node: "LED1" }],
        rows: [[0, 0, 0, 0], [0, 1, 1, 0], [1, 0, 1, 0], [1, 1, 0, 1]]
      }
    },
    {
      id: 9, no: "09", title: "D Flip-Flop (7474)", bn: "D ফ্লিপ-ফ্লপ — ক্লক",
      aim: "7474 D flip-flop: ক্লকের উত্থান প্রান্তে D-এর মান Q-তে লচ হয়। এটাই মেমরি।",
      parts: ["SN7474 ×1", "SW0 (D)", "PULSE0 (CLK)", "LED0 (Q)"],
      steps: [
        "Auto-setup চাপো — 7474 বসবে; CLR (pin 1) আর PRE (pin 4) +5V-তে (inactive), D (pin 2) ← SW0, CLK (pin 3) ← PULSE0, Q (pin 5) → LED0।",
        "SW0 = 1 করো, তারপর PULSE0 চেপে ধরো — Q (LED0) জ্বলবে।",
        "SW0 = 0 করে আবার pulse দাও — Q নিভে যাবে।",
        "এখন SW0 বদলে দেখো pulse না দিলে Q-তে কোনো পরিবর্তন হয় না — এটাই লচ/মেমরি।",
        "லைভ ট্রুথ টেবিলে টিক দিয়ে এগোও।"
      ],
      hints: [
        ["7474 pin 14 → P_5V", "|", "pin 7 → P_GND", "#e74c3c"],
        ["pin 1,4 (CLR,PRE) → +5V", "|", "pin 2 (D) → SW0", "#f1c40f"],
        ["pin 3 (CLK) → PULSE0", "|", "pin 5 (Q) → LED0", "#9b59b6"]
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("7474", 1, 22, 2);
        const p = state.parts[state.parts.length - 1];
        setTimeout(() => {
          powerIC(p);
          wire(0, 0, "#e74c3c", p, 1, null, "P_5V");
          wire(0, 0, "#e74c3c", p, 4, null, "P_5V");
          wire(0, 0, "#f1c40f", p, 2, null, "SW0");
          wire(0, 0, "#9b59b6", p, 3, null, "PULSE0");
          wire(0, 0, "#4a90e2", p, 5, null, "LED0");
          finishSetup();
        }, 60);
      },
      seqTest() {
        const pulse = () => { state.pulse[0] = 1; settleSim(); state.pulse[0] = 0; settleSim(); };
        const q = () => window.SIM.logicAt("LED0");
        setData(0, 1); settleSim(); pulse(); const a = q();
        setData(0, 0); settleSim(); const b = q();
        pulse(); const c = q();
        setData(0, 1); settleSim(); const d = q();
        const labels = [
          `D = 1 + clock pulse → Q = 1 <b>(পেলাম: ${a})</b>`,
          `D = 0, pulse ছাড়া → Q আগের মানেই থাকে <b>(পেলাম: ${b})</b>`,
          `D = 0 + clock pulse → Q = 0 <b>(পেলাম: ${c})</b>`,
          `D = 1, pulse ছাড়া → Q বদলায় না <b>(পেলাম: ${d})</b>`
        ];
        const oks = [a === 1, b === 1, c === 0, d === 0];
        return { oks, labels, pass: oks.filter(Boolean).length, total: 4 };
      },
      manual: ["ক্লকের প্রান্তে D-এর মান Q-তে লচ হয়েছে দেখা গেছে", "pulse না দিলে Q অপরিবর্তিত থেকেছে"]
    },
    {
      id: 10, no: "10", title: "3-State Logic Probe", bn: "লজিক প্রোব — HIGH/LOW/OPEN",
      aim: "প্রোব দিয়ে যেকোনো পয়েন্টের লজিক অবস্থা দেখা: HIGH (5V), LOW (0.4V), আর FLOAT/BAD।",
      parts: ["Logic probe", "SW2"],
      steps: [
        "Auto-setup চাপলে প্রোবের <b>IN</b> পিন SW2-তে আর <b>GND</b> পিন GND-তে লাগবে।",
        "SW2 = 1 করলে প্রোবের সবুজ <b>HIGH</b> LED জ্বলবে আর ডিজিটে <b>H</b> দেখাবে।",
        "SW2 = 0 করলে লাল <b>LOW</b> আর ডিজিটে <b>L</b>।",
        "তার খুলে ফেললে (float) হলুদ <b>BAD</b> আর <b>F</b> দেখাবে — এটাই open circuit।"
      ],
      hints: [
        ["PROBE IN", "→", "SW2 socket", "#f1c40f"],
        ["PROBE GND", "→", "P_GND", "#3b3f46"]
      ],
      seqTest() {
        const prev = state.data[2];
        setData(2, 1); settleSim(); const hi = window.SIM.logicAt("PROBE_IN");
        setData(2, 0); settleSim(); const lo = window.SIM.logicAt("PROBE_IN");
        setData(2, prev); settleSim();
        const ok1 = hi === 1, ok2 = lo === 0;
        return {
          oks: [ok1, ok2],
          labels: [
            `SW2 = 1 → প্রোব HIGH দেখায় <b>(পেলাম: ${hi === "X" ? "কোনো সংযোগ নেই" : hi})</b>`,
            `SW2 = 0 → প্রোব LOW দেখায় <b>(পেলাম: ${lo === "X" ? "কোনো সংযোগ নেই" : lo})</b>`
          ],
          pass: [ok1, ok2].filter(Boolean).length, total: 2
        };
      },
      setup() {
        clearBoard();
        setTimeout(() => {
          const a = findPinForNode("PROBE_IN"), b = findPinForNode("SW2");
          if (a && b) window.EBAUB.WIRING.addWire(a, b, "#f1c40f", true);
          const c = findPinForNode("PROBE_GND"), d = findPinForNode("P_GND");
          if (c && d) window.EBAUB.WIRING.addWire(c, d, "#3b3f46", true);
          finishSetup();
        }, 60);
      },
      manual: ["HIGH অবস্থায় H দেখা গেছে", "LOW অবস্থায় L দেখা গেছে", "float-এ F দেখা গেছে"]
    },
    {
      id: 11, no: "11", title: "Function Generator → Speaker", bn: "ফাংশন জেনারেটর ও স্পিকার",
      aim: "সাইন/স্কয়ার/ট্রায়াঙ্গল তরঙ্গ বানিয়ে স্পিকারে শোনা, আর স্কোপে দেখা।",
      parts: ["Function generator", "Speaker", "Scope tab"],
      steps: [
        "Auto-setup চাপলে FG OUT → Speaker +, Speaker − → GND তার লাগবে।",
        "FUNCTION GENERATOR-এর বড় knob ঘুরিয়ে <b>SQUARE</b> বেছে নাও (ক্লিক/ড্র্যাগ/ডাবল-ক্লিক)।",
        "RANGE knob ঘুরিয়ে 1 kHz-তে আনো, AMPLITUDE বাড়াও — স্পিকার থেকে টোন শোনা যাবে।",
        "নিচের <b>Scope</b> ট্যাবে গিয়ে CH B-তে <i>Function generator</i> বেছে নাও — তরঙ্গ দেখতে পাবে।",
        "Sine আর Triangle-এ বদলে শব্দ কেমন বদলায় শোনো।"
      ],
      hints: [
        ["FG OUT", "→", "SPK +", "#e67e22"],
        ["SPK −", "→", "P_GND", "#3b3f46"]
      ],
      seqTest() {
        const fg = window.SIM.valOf("FG_OUT");
        const sp = window.SIM.valOf("SPK_P");
        const ok1 = fg !== null;
        const ok2 = sp !== null && fg !== null && Math.abs(sp - fg) < 0.6;
        return {
          oks: [ok1, ok2],
          labels: [
            `Function generator সিগন্যাল দিচ্ছে <b>(পেলাম: ${fg === null ? "নেই" : fg.toFixed(2) + " V"})</b>`,
            `FG OUT → Speaker + সংযোগ কাজ করছে <b>(পেলাম: ${sp === null ? "নেই" : sp.toFixed(2) + " V"})</b>`
          ],
          pass: [ok1, ok2].filter(Boolean).length, total: 2
        };
      },
      setup() {
        clearBoard();
        setTimeout(() => {
          const a = findPinForNode("FG_OUT"), b = findPinForNode("SPK_P");
          if (a && b) window.EBAUB.WIRING.addWire(a, b, "#e67e22", true);
          const c = findPinForNode("SPK_N"), d = findPinForNode("P_GND");
          if (c && d) window.EBAUB.WIRING.addWire(c, d, "#3b3f46", true);
          finishSetup();
        }, 60);
      },
      manual: ["স্কয়ার ওয়েভে টোন শোনা গেছে", "স্কোপে তরঙ্গ দেখা গেছে"]
    }
  ];

  let activeId = 1;

  /* ═══════════════════ 3. rendering ═══════════════════ */
  function expById(id) { return EXPS.find((e) => e.id === id); }

  function progressSig() {
    return activeId + "|" + JSON.stringify(state.done || {}) + JSON.stringify(state.checks || {});
  }
  let lastSig = "";
  function renderExp(force) {
    const sig = progressSig();
    if (!force && sig === lastSig) return;
    lastSig = sig;
    const list = EL("#tab-exp");
    if (!list) return;
    const done = state.done || {};
    const exp = expById(activeId);
    list.innerHTML = `
      <div class="exp-list">
        ${EXPS.map((e) => `
          <button class="exp-card ${e.id === activeId ? "active" : ""}" data-exp="${e.id}">
            <span class="no">${e.no}</span>
            <span class="nm">${e.title}<small>${e.bn}</small></span>
            ${done[e.id] ? '<span class="done">✓</span>' : ""}
          </button>`).join("")}
      </div>
      <div class="exp-main" id="expMain"></div>`;
    ELS(".exp-card", list).forEach((b) => b.addEventListener("click", () => { activeId = +b.dataset.exp; renderExp(true); }));
    renderExpMain(exp);
  }

  function renderExpMain(exp) {
    const main = EL("#expMain");
    const t = exp.table;
    const manualDone = state.checks && state.checks[exp.id] ? state.checks[exp.id] : {};
    let tableHTML = "";
    if (t) {
      const inCols = t.inputs.map((i) => `<th>${i.label}</th>`).join("");
      const outCols = t.outputs.map((o) => `<th>${o.label}</th>`).join("");
      let rows = "";
      t.rows.forEach((row, ri) => {
        const ins = t.inputs.map((_, i) => `<td>${row[i]}</td>`).join("");
        const outs = t.outputs.map((_, oi) => `<td class="exp-out" data-row="${ri}" data-o="${oi}">–</td>`).join("");
        rows += `<tr data-row="${ri}">${ins}${outs}<td class="pass" data-pass="${ri}">·</td></tr>`;
      });
      tableHTML = `
        <div class="card">
          <h4>Truth Table <span style="float:right;font-weight:600;letter-spacing:.04em;color:#7f9a89">Run test দিয়ে মিলাও</span></h4>
          <table class="tt"><thead><tr>${inCols}<th class="outsep"></th>${outCols}<th>✓</th></tr></thead><tbody>${rows}</tbody></table>
          <div class="ttlive"><span>Expected in <b>dim</b> · actual auto fills</span><span id="ttScore">0 / ${t.rows.length}</span></div>
        </div>`;
    }
    const seqHTML = (exp.seqTest && !exp.table) ? `
      <div class="card">
        <h4>Clock edge test · অটো সিকোয়েন্স</h4>
        <div id="seqBox"><p class="micro" style="text-align:left;line-height:1.6">Run test চাপলে সিমুলেটর নিজেই ক্লক পালস দিয়ে Q-এর প্রতিক্রিয়া যাচাই করবে।</p></div>
      </div>` : "";
    const manualHTML = exp.manual ? `
      <div class="card">
        <h4>Lab checklist</h4>
        ${exp.manual.map((m, i) => `
          <label class="chk" style="margin:4px 0"><input type="checkbox" data-manual="${i}" ${manualDone[i] ? "checked" : ""}><span>${m}</span></label>`).join("")}
      </div>` : "";

    main.innerHTML = `
      <div class="exp-head">
        <div>
          <h3>${exp.no} · ${exp.title}<small>${exp.aim}</small></h3>
        </div>
        <div class="exp-actions">
          ${exp.setup ? `<button class="btn primary" id="btnSetup">⚡ Auto-setup</button>` : ""}
          ${(exp.table || exp.seqTest) ? `<button class="btn" id="btnTest">Run test</button>` : ""}
          <button class="btn ghost danger" id="btnClear">Clear board</button>
        </div>
      </div>
      <div class="exp-grid">
        <div class="card">
          <h4>Instructions · নির্দেশনা</h4>
          <ol class="exp-steps">${exp.steps.map((s) => `<li>${s}</li>`).join("")}</ol>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;min-width:0">
          <div class="card">
            <h4>Parts · যন্ত্রাংশ</h4>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">
              ${exp.parts.map((p) => `<span class="pill">${p}</span>`).join("")}
            </div>
            <h4 style="margin-top:10px">Wiring hints · তার কোথায়</h4>
            <div class="hint-list">
              ${exp.hints.map((h) => `<div class="hint"><i style="background:${h[3]}"></i><b>${h[0]}</b><span class="sep2">${h[1]}</span><b>${h[2]}</b></div>`).join("")}
            </div>
            <p class="wire-help" style="margin-top:8px">ক্লিক করে ক্লিক করে তার লাগাও · টেনে টেনে-ও লাগানো যায় · তার ক্লিক করলে মুছে যায় · <span class="kbd">Esc</span> = cancel · <span class="kbd">Ctrl</span>+<span class="kbd">Z</span> undo.</p>
          </div>
          ${tableHTML}
          ${seqHTML}
          ${manualHTML}
        </div>
      </div>`;

    ELS("input[data-manual]", main).forEach((cb) => {
      cb.addEventListener("change", () => {
        if (!state.checks[exp.id]) state.checks[exp.id] = {};
        state.checks[exp.id][cb.dataset.manual] = cb.checked;
        const all = exp.manual.every((_, i) => state.checks[exp.id][i]);
        const prev = !!state.done[exp.id];
        state.done[exp.id] = all;
        if (all && !prev) { confetti(70); toast("দারুণ! Experiment " + exp.no + " সম্পন্ন 🎉", "good", 3000); }
        saveProgress(); renderExp(true);
      });
    });

    if (exp._last) paintResults(exp);
    if (exp._seq) paintSeq(exp);
    const bs = EL("#btnSetup");
    if (bs) bs.addEventListener("click", () => {
      if (!state.power) {
        EL("#pwrSwitch").click();
        toast("Power চালু করা হলো", "good", 1400);
      }
      exp.setup();
      flog(exp, "setup");
    });
    const bt = EL("#btnTest");
    if (bt) bt.addEventListener("click", () => runTest(exp));
    const bc = EL("#btnClear");
    if (bc) bc.addEventListener("click", () => {
      clearBoard();
      toast("বোর্ড খালি করা হলো", "", 1600);
    });
  }

  function finishSetup() {
    window.EBAUB.WIRING.drawWires();
    window.EBAUB.relayoutPins();
    window.EBAUB.rebuildHash && window.EBAUB.rebuildHash();
    emit("change");
    toast("বোর্ড সেটআপ সম্পন্ন ⚡ এখন switches চালাও", "good", 2200);
  }

  /* ═══════════════════ 4. truth-table auto test ═══════════════════ */
  function settleSim() {
    for (let k = 0; k < 6; k++) window.SIM.tick(performance.now() / 1000 + k * 0.002);
  }

  function runTest(exp) {
    if (!state.power) {
      EL("#pwrSwitch").click();
      setTimeout(() => runTest(exp), 120);
      return;
    }
    if (exp.seqTest && !exp.table) {
      const r = exp.seqTest();
      exp._seq = r;
      paintSeq(exp);
      if (r.pass === r.total) {
        const prev = !!state.done[exp.id];
        state.done[exp.id] = true; saveProgress();
        if (!prev) confetti(80);
        toast(`সিকোয়েন্স ঠিক! 🎉 Experiment ${exp.no} pass`, "good", 3000);
        blip(880, 80, 0.04); setTimeout(() => blip(1200, 120, 0.04), 130);
        renderExp(true); paintSeq(exp);
      } else {
        toast(`মিলেছে ${r.pass}/${r.total} — CLK আর Q-এর তার দেখো`, "warn", 3000);
      }
      return;
    }
    const t = exp.table;
    if (!t) return;
    // quick check: at least one IC or required part present?
    const prevData = state.data.slice();
    let passCount = 0;
    const results = [];
    t.rows.forEach((row, ri) => {
      t.inputs.forEach((inp, i) => {
        if (inp.kind === "data") setData(inp.i, row[i]);
        if (inp.kind === "level") { state.level[inp.i] = row[i]; }
        if (inp.kind === "pulse") { state.pulse[inp.i] = 0; }
      });
      // clock edge simulation for pulse inputs
      const outs = [];
      t.inputs.forEach((inp) => {
        if (inp.kind === "pulse") {
          state.pulse[inp.i] = 1;
          settleSim();
          state.pulse[inp.i] = 0;
          settleSim();
        }
      });
      settleSim();
      t.outputs.forEach((o) => outs.push(window.SIM.logicAt(o.node)));
      const actual = outs.map((v) => v === 1 ? 1 : v === 0 ? 0 : "X");
      const expected = row.slice(t.inputs.length);
      const ok = expected.every((e, i) => String(e) === String(actual[i]));
      if (ok) passCount++;
      results.push({ actual, ok });
    });
    // restore
    t.inputs.forEach((inp, i) => {
      if (inp.kind === "data") setData(inp.i, prevData[inp.i]);
      if (inp.kind === "level") state.level[inp.i] = prevData[inp.i];
    });
    settleSim();

    exp._last = { results, passCount };
    paintResults(exp);
    const main = EL("#expMain");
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

    if (passCount === t.rows.length) {
      const prev = !!state.done[exp.id];
      state.done[exp.id] = true;
      saveProgress();
      if (!prev) { confetti(90); }
      toast("সবগুলো রো মিলে গেছে! 🎉 Experiment " + exp.no + " pass", "good", 3200);
      blip(880, 80, 0.04); setTimeout(() => blip(1100, 120, 0.04), 130);
      renderExp(true);
      paintResults(exp);
    } else {
      toast(`মিলেছে ${passCount}/${t.rows.length} — তার/IC সংযোগ আবার দেখো 🔎`, "warn", 3200);
      blip(240, 140, 0.05);
    }
    flog(exp, "test:" + passCount + "/" + t.rows.length);
  }

  function paintSeq(exp) {
    const box = EL("#seqBox");
    if (!box || !exp._seq) return;
    const r = exp._seq;
    box.innerHTML = r.labels.map((l, i) =>
      `<div class="seqrow ${r.oks[i] ? "ok" : "bad"}"><span>${r.oks[i] ? "✓" : "✗"}</span><div>${l}</div></div>`).join("") +
      `<div class="ttlive"><span>Clock edge sequence</span><span>${r.pass} / ${r.total}</span></div>`;
  }

  function paintResults(exp) {
    if (!exp._last || !exp.table) return;
    const t = exp.table;
    const main = EL("#expMain");
    if (!main) return;
    const { results, passCount } = exp._last;
    results.forEach((r, ri) => {
      t.outputs.forEach((_, oi) => {
        const td = main.querySelector(`td.exp-out[data-row="${ri}"][data-o="${oi}"]`);
        if (!td) return;
        td.textContent = r.actual[oi];
        td.classList.add(String(r.actual[oi]) === String(t.rows[ri][t.inputs.length + oi]) ? "pass" : "fail");
      });
      const passTd = main.querySelector(`td[data-pass="${ri}"]`);
      if (passTd) passTd.textContent = r.ok ? "✓" : "✗";
      const tr = main.querySelector(`tr[data-row="${ri}"]`);
      if (tr) tr.classList.toggle("rowpass", r.ok);
    });
    const score = EL("#ttScore");
    if (score) score.textContent = `${passCount} / ${t.rows.length}`;
  }

  /* ═══════════════════ 5. live fill (throttled) ═══════════════════ */
  let liveCD = 0;
  function liveUpdate() {
    const now = performance.now();
    if (now - liveCD < 300) return;
    liveCD = now;
    const exp = expById(activeId);
    if (!exp || !exp.table) return;
    const main = EL("#expMain");
    if (!main) return;
    exp.table.outputs.forEach((o, oi) => {
      const v = window.SIM.logicAt(o.node);
      const cells = main.querySelectorAll(`td.exp-out[data-o="${oi}"]:not([data-tested])`);
      // show current live value in a corner chip
    });
    // current state chip
    let chip = EL("#liveChip");
    if (!chip) {
      const wrap = EL("#ttScore");
      if (wrap && wrap.parentElement) {
        chip = document.createElement("span");
        chip.id = "liveChip";
        chip.style.cssText = "color:#ffd97a;font-weight:700";
        wrap.parentElement.appendChild(chip);
      }
    }
    if (chip) {
      const vals = exp.table.outputs.map((o) => {
        const lv = window.SIM.logicAt(o.node);
        return lv === "X" ? "?" : lv;
      });
      const ins = exp.table.inputs.map((i) => {
        if (i.kind === "data") return state.data[i.i];
        if (i.kind === "level") return state.level[i.i];
        return state.pulse[i.i];
      });
      chip.textContent = `live: in [${ins.join(",")}] → out [${vals.join(",")}]`;
    }
  }

  /* ═══════════════════ 6. persistence ═══════════════════ */
  function saveProgress() {
    try {
      localStorage.setItem("ebaubProgress", JSON.stringify({ done: state.done, checks: state.checks }));
    } catch (e) { /* ignore */ }
  }
  function loadProgress() {
    try {
      const raw = localStorage.getItem("ebaubProgress");
      if (raw) {
        const p = JSON.parse(raw);
        state.done = p.done || {};
        state.checks = p.checks || {};
      }
    } catch (e) { /* ignore */ }
  }
  function flog(exp, action) {
    try {
      const log = JSON.parse(localStorage.getItem("ebaubLog") || "[]");
      log.push({ t: Date.now(), exp: exp.id, action });
      localStorage.setItem("ebaubLog", JSON.stringify(log.slice(-200)));
    } catch (e) { /* ignore */ }
  }

  /* ═══════════════════ 7. init ═══════════════════ */
  function init() {
    loadProgress();
    if (!state.checks) state.checks = {};
    renderExp(true);
    window.EBAUB.on("simTick", liveUpdate);
    window.EBAUB.on("exp:select", (id) => { activeId = id; renderExp(true); });
    window.EBAUB.LABS = { EXPS, runTest, renderExp, clearBoard, get activeId() { return activeId; }, setActive(id) { activeId = id; renderExp(true); } };
    // dock tabs
    ELS(".dt").forEach((b) => b.addEventListener("click", () => {
      ELS(".dt").forEach((x) => x.classList.remove("active"));
      ELS(".dpanel").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      const p = EL("#tab-" + b.dataset.tab);
      if (p) p.classList.add("active");
      if (b.dataset.tab === "scope") window.INSTR && window.INSTR.drawScope();
    }));
    const fold = EL("#dockFold");
    if (fold) fold.addEventListener("click", () => {
      const d = EL("#dock");
      d.classList.toggle("folded");
      fold.textContent = d.classList.contains("folded") ? "▴" : "▾";
      document.documentElement.style.setProperty("--dockH", d.classList.contains("folded") ? "46px" : "318px");
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
