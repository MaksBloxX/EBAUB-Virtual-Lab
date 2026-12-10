/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — labs-fec.js
   The standard digital-logic lab sequence, one circuit per experiment:

     Exp 1  AND · OR · NOT · NAND · NOR · XOR · XNOR
     Exp 2  universality of NAND  (NOT, AND, OR)
     Exp 3  universality of NOR   (NOT, OR, AND)
     Exp 4  Boolean algebra / K-map          (kept from the old set)
     Exp 5  half adder          Exp 6  full adder
     more   subtractor, MUX/DEMUX, encoder/decoder, code converters,
            latches/flip-flops, counters, shift register (kept)

   The experiment list follows the common DLD lab sheet (also used by the
   FEC DLD Virtual Lab). All circuits, wording and code here are original.

   Every auto-setup builds the circuit the way a student would on a real
   breadboard: power rails first, short jumpers to the IC power pins,
   inputs from the data switches, and a green LED (cathode → GND rail)
   on every output. The truth-table test reads those LEDs.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const { state, emit, toast, clamp } = window.EBAUB;
  const C = window.CURRICULUM;
  if (!C) return;
  const S = () => window.SIM;
  const PIN = () => window.EBAUB.PIN;
  const COL = { red: "#e74c3c", black: "#3b3f46", blue: "#2f9be6", purple: "#9b59b6", green: "#2ecc71", yellow: "#f1c40f", orange: "#e67e22", white: "#ecf0f1" };

  /* ───────── board-building helpers ───────── */
  const panelPin = (node) => C.findPinForNode(node);
  const railPin = (strip, sign, col) => {
    const ids = PIN().byNode.get("bbR" + strip + (sign === "+" ? "p" : "m")) || [];
    return ids[clamp(Math.round((col * ids.length) / 60), 0, ids.length - 1)];
  };
  const add = (a, b, color) => { if (a && b) window.EBAUB.WIRING.addWire(a, b, COL[color] || color, true); };

  /* resolve a token: "i0.3" → pin 3 of IC 0 · "SW1" → panel socket · "P_5V" … */
  function resolve(tok, parts) {
    const m = /^i(\d+)\.(\d+)$/.exec(tok);
    if (m) return C.legPin(parts[+m[1]], +m[2]);
    return panelPin(tok);
  }

  function build(spec) {
    C.clearBoard();
    const u = 0;
    const cols = spec.cols || [8, 20, 32];
    // 1 · power rails (strip u above the IC, strip u+1 below it)
    add(panelPin("P_5V"), railPin(u, "+", 1), "red");
    add(panelPin("P_GND"), railPin(u, "-", 3), "black");
    add(panelPin("P_5V"), railPin(u + 1, "+", 1), "red");
    add(panelPin("P_GND"), railPin(u + 1, "-", 3), "black");
    // 2 · ICs + their power jumpers
    const parts = spec.ics.map((t, k) => S().placePart(t, u, cols[k], 4, { quiet: true }));
    parts.forEach((p, k) => {
      const def = S().IC_DEFS[p.type], half = def.pins / 2, sup = S().supplyPins(def);
      const strip = (pn) => (pn > half ? u : u + 1);              // top-row pin → upper strip, bottom-row pin → lower strip
      add(C.legPin(p, sup.vcc), railPin(strip(sup.vcc), "+", cols[k] + 2 * (sup.vcc > half ? 0 : 1) + 1), "red");
      add(C.legPin(p, sup.gnd), railPin(strip(sup.gnd), "-", cols[k] + 3), "black");
    });
    // 3 · the circuit itself
    (spec.wires || []).forEach(([a, b, color]) => add(resolve(a, parts), resolve(b, parts), color));
    // 4 · one LED per output: IC pin → anode, cathode → GND rail
    const outNodes = [];
    const last = cols[spec.ics.length - 1];
    spec.outs.forEach((o, k) => {
      const lc = last + 10 + k * 4;
      const led = S().placePart(k % 2 ? "ledy" : "ledg", u, lc, 4, { half: 1, row: 2, quiet: true });
      add(resolve(o.tok, parts), C.legPin(led, 2), k % 2 ? "yellow" : "blue");
      add(C.legPin(led, 1), railPin(u + 1, "-", lc), "black");
      outNodes.push(S().legNode(led, 2));
    });
    return outNodes;
  }

  /* ───────── truth table from a function ───────── */
  function table(spec) {
    const n = spec.ins.length, rows = [];
    for (let r = 0; r < 1 << n; r++) {
      const v = spec.ins.map((_, i) => (r >> (n - 1 - i)) & 1);
      rows.push([...v, ...spec.outs.map((o) => o.f(...v))]);
    }
    return {
      inputs: spec.ins.map(([label, sw]) => ({ label: `${label} (${sw})`, kind: "data", i: +sw.slice(2) })),
      outputs: spec.outs.map((o, k) => ({ label: o.label, node: "LED" + k })),
      rows
    };
  }

  function make(no, group, spec) {
    const icNames = spec.ics.map((t) => S().IC_DEFS[t].name);
    const lab = {
      no, group,
      title: spec.title, bn: spec.bn,
      chip: spec.ics.map((t) => "74" + t.slice(2)).join(" · "),
      aim: spec.aim,
      theory: spec.theory,
      apparatus: [...new Set(icNames)].map((n) => n + (spec.ics.filter((t) => S().IC_DEFS[t].name === n).length > 1 ? " ×" + spec.ics.filter((t) => S().IC_DEFS[t].name === n).length : "")).concat(["Data switches (inputs)", "Green LED + GND (output)", "+5 V and GND"]),
      build: spec.steps,
      expr: spec.expr,
      setup() {
        if (!state.power) window.EBAUB.setPower(true);
        const nodes = build(spec);
        lab._outNodes = nodes;
        spec.ins.forEach(([, sw]) => C.setData(+sw.slice(2), 0));
        C.settleSim();
        C.finishSetup();
        window.EBAUB.paintDataBar && window.EBAUB.paintDataBar();
      },
      table: table(spec),
      manual: spec.manual
    };
    return lab;
  }

  /* shorthand for the very common 2-input gate lab */
  const gate2 = (o) => ({
    ics: [o.ic], ins: [["A", "SW1"], ["B", "SW0"]],
    outs: [{ label: "Y", tok: "i0." + o.y, f: o.f }],
    wires: [["SW1", "i0." + o.a, "orange"], ["SW0", "i0." + o.b, "green"]],
    title: o.title, bn: o.bn, aim: o.aim, expr: o.expr, theory: o.theory,
    steps: [
      `Auto-setup চাপলে ${o.name}-এর পাওয়ার আর LED নিজে লেগে যাবে। নিজে করলে: pin ${o.vcc} → +5 V, pin ${o.gnd} → GND।`,
      `DATA switch 1 (A) → pin ${o.a}, DATA switch 0 (B) → pin ${o.b}।`,
      `Output pin ${o.y} → LED-এর লম্বা পা (Anode, +)। LED-এর ছোট পা (Cathode, −) → GND rail।`,
      "চারটা সংমিশ্রণ (00, 01, 10, 11) switch দিয়ে দাও — LED জ্বললে 1, নিভে থাকলে 0।",
      "Truth table-এর যেকোনো সারিতে ক্লিক করলে switch নিজে সেই মানে চলে যায়। শেষে Run test চাপো।"
    ],
    manual: ["চারটা input-এ LED দেখে truth table লিখেছি", "Expression মিলিয়েছি: " + o.expr]
  });

  /* ───────── the experiments ───────── */
  const SPEC = [];
  const G = "Exp 1 · Fundamental gates";
  SPEC.push([G, gate2({ ic: "7408", name: "74HC08 (AND)", a: 1, b: 2, y: 3, vcc: 14, gnd: 7, f: (a, b) => a & b, title: "AND gate", bn: "অ্যান্ড গেট", expr: "Y = A · B",
    aim: "AND গেটের truth table বের করা।",
    theory: [["AND", "দুটো ইনপুট দুটোই 1 হলে তবেই আউটপুট 1।"], ["Formula", "Y = A · B"], ["বাস্তবে", "দুটো সুইচ সিরিজে থাকলে বাতি জ্বলে — একটা বন্ধ থাকলে নেভে।"]] })]);
  SPEC.push([G, gate2({ ic: "7432", name: "74HC32 (OR)", a: 1, b: 2, y: 3, vcc: 14, gnd: 7, f: (a, b) => a | b, title: "OR gate", bn: "অর গেট", expr: "Y = A + B",
    aim: "OR গেটের truth table বের করা।",
    theory: [["OR", "যেকোনো একটা ইনপুট 1 হলেই আউটপুট 1।"], ["Formula", "Y = A + B"], ["বাস্তবে", "দুটো সুইচ প্যারালালে থাকলে যেকোনো একটা চাপলেই বাতি জ্বলে।"]] })]);
  SPEC.push([G, {
    ics: ["7404"], ins: [["A", "SW0"]], outs: [{ label: "Y", tok: "i0.2", f: (a) => 1 - a }],
    wires: [["SW0", "i0.1", "orange"]],
    title: "NOT gate (inverter)", bn: "নট গেট", expr: "Y = A′",
    aim: "NOT গেট ইনপুট উল্টে দেয় — তা যাচাই করা।",
    theory: [["NOT", "ইনপুট 0 হলে আউটপুট 1, ইনপুট 1 হলে আউটপুট 0।"], ["Formula", "Y = A′ (A-এর উল্টো)"], ["কেন দরকার", "সংকেত উল্টাতে — প্রায় সব সার্কিটে লাগে।"]],
    steps: [
      "Auto-setup চাপলে পাওয়ার আর LED নিজে লাগবে। নিজে করলে: 74HC04-এর pin 14 → +5 V, pin 7 → GND।",
      "DATA switch 0 (A) → pin 1 (গেট 1-এর input)।",
      "Output pin 2 → LED-এর Anode (+)। LED-এর Cathode (−) → GND rail।",
      "Switch ওপরে (1) আর নিচে (0) করে LED দেখো।",
      "Truth table-এর সারিতে ক্লিক করলে switch নিজে সেট হয়। শেষে Run test চাপো।"
    ], manual: ["দুটো অবস্থায় LED দেখেছি", "Y = A′ মিলিয়েছি"]
  }]);
  SPEC.push([G, gate2({ ic: "7400", name: "74HC00 (NAND)", a: 1, b: 2, y: 3, vcc: 14, gnd: 7, f: (a, b) => 1 - (a & b), title: "NAND gate", bn: "ন্যান্ড গেট", expr: "Y = (A · B)′",
    aim: "NAND গেটের truth table বের করা।",
    theory: [["NAND", "AND-এর উল্টো: দুটোই 1 হলে 0, আর সব ক্ষেত্রে 1।"], ["Formula", "Y = (A · B)′"], ["Universal", "শুধু NAND দিয়ে সব গেট বানানো যায় (Exp 2)।"]] })]);
  SPEC.push([G, {
    ...gate2({ ic: "7402", name: "74HC02 (NOR)", a: 2, b: 3, y: 1, vcc: 14, gnd: 7, f: (a, b) => 1 - (a | b), title: "NOR gate", bn: "নর গেট", expr: "Y = (A + B)′",
      aim: "NOR গেটের truth table বের করা।",
      theory: [["NOR", "OR-এর উল্টো: দুটোই 0 হলে 1, আর সব ক্ষেত্রে 0।"], ["Formula", "Y = (A + B)′"], ["খেয়াল করো", "74HC02-এ আউটপুট বাঁ দিকের pin (pin 1), ইনপুট pin 2 ও 3।"]] })
  }]);
  SPEC.push([G, gate2({ ic: "7486", name: "74HC86 (XOR)", a: 1, b: 2, y: 3, vcc: 14, gnd: 7, f: (a, b) => a ^ b, title: "XOR gate", bn: "এক্স-অর গেট", expr: "Y = A ⊕ B",
    aim: "XOR গেটের truth table বের করা।",
    theory: [["XOR", "দুটো ইনপুট আলাদা হলে আউটপুট 1, একই হলে 0।"], ["Formula", "Y = A ⊕ B = A′B + AB′"], ["ব্যবহার", "Adder-এর sum বের করা, parity check।"]] })]);
  SPEC.push([G, {
    ics: ["7486", "7404"], cols: [8, 20], ins: [["A", "SW1"], ["B", "SW0"]],
    outs: [{ label: "Y", tok: "i1.2", f: (a, b) => 1 - (a ^ b) }],
    wires: [["SW1", "i0.1", "orange"], ["SW0", "i0.2", "green"], ["i0.3", "i1.1", "purple"]],
    title: "XNOR gate", bn: "এক্স-নর গেট", expr: "Y = (A ⊕ B)′",
    aim: "XOR-এর পর NOT বসিয়ে XNOR বানানো।",
    theory: [["XNOR", "দুটো ইনপুট একই হলে আউটপুট 1।"], ["Formula", "Y = (A ⊕ B)′ = A·B + A′·B′"], ["বানানো", "74HC86 (XOR) → 74HC04 (NOT)।"]],
    steps: [
      "Auto-setup পাওয়ার, তার আর LED লাগিয়ে দেবে। নিজে করলে দুটো IC-তেই pin 14 → +5 V, pin 7 → GND।",
      "DATA 1 (A) → XOR pin 1, DATA 0 (B) → XOR pin 2।",
      "XOR output pin 3 → NOT input pin 1 (বেগুনি তার)।",
      "NOT output pin 2 → LED Anode। LED Cathode → GND।",
      "চারটা input দিয়ে দেখো, তারপর Run test।"
    ], manual: ["XOR আর XNOR-এর আউটপুট তুলনা করেছি"]
  }]);

  const N = "Exp 2 · NAND is universal";
  SPEC.push([N, {
    ics: ["7400"], ins: [["A", "SW0"]], outs: [{ label: "Y", tok: "i0.3", f: (a) => 1 - a }],
    wires: [["SW0", "i0.1", "orange"], ["SW0", "i0.2", "orange"]],
    title: "NOT from NAND", bn: "NAND দিয়ে NOT", expr: "Y = (A · A)′ = A′",
    aim: "একটা NAND-এর দুই ইনপুট জুড়ে NOT বানানো।",
    theory: [["ধারণা", "A · A = A, তাই (A · A)′ = A′।"], ["কেন", "NAND universal — এর সাহায্যে সব গেট হয়।"]],
    steps: ["পাওয়ার: pin 14 → +5 V, pin 7 → GND।", "DATA 0 (A) → pin 1 আর pin 2 — দুটোতেই একই তার।", "Output pin 3 → LED Anode, Cathode → GND।", "Run test চাপো।"],
    manual: ["NOT-এর truth table মিলিয়েছি"]
  }]);
  SPEC.push([N, {
    ics: ["7400"], ins: [["A", "SW1"], ["B", "SW0"]], outs: [{ label: "Y", tok: "i0.6", f: (a, b) => a & b }],
    wires: [["SW1", "i0.1", "orange"], ["SW0", "i0.2", "green"], ["i0.3", "i0.4", "purple"], ["i0.3", "i0.5", "purple"]],
    title: "AND from NAND", bn: "NAND দিয়ে AND", expr: "Y = ((A · B)′)′ = A · B",
    aim: "দুটো NAND দিয়ে AND বানানো (NAND + NOT)।",
    theory: [["ধারণা", "NAND-এর আউটপুট আবার NOT করলে AND পাওয়া যায়।"], ["গেট", "গেট 1 = NAND, গেট 2 = NOT (দুই ইনপুট জোড়া)।"]],
    steps: ["পাওয়ার: pin 14 → +5 V, pin 7 → GND।", "DATA 1 (A) → pin 1, DATA 0 (B) → pin 2।", "Pin 3 → pin 4 এবং pin 3 → pin 5 (দ্বিতীয় গেট NOT হিসেবে)।", "Output pin 6 → LED Anode, Cathode → GND।", "Run test চাপো।"],
    manual: ["AND-এর truth table পেয়েছি"]
  }]);
  SPEC.push([N, {
    ics: ["7400"], ins: [["A", "SW1"], ["B", "SW0"]], outs: [{ label: "Y", tok: "i0.8", f: (a, b) => a | b }],
    wires: [["SW1", "i0.1", "orange"], ["SW1", "i0.2", "orange"], ["SW0", "i0.4", "green"], ["SW0", "i0.5", "green"], ["i0.3", "i0.10", "purple"], ["i0.6", "i0.9", "purple"]],
    title: "OR from NAND", bn: "NAND দিয়ে OR", expr: "Y = (A′ · B′)′ = A + B",
    aim: "তিনটা NAND দিয়ে OR বানানো।",
    theory: [["ধারণা", "A + B = (A′ · B′)′ — আগে দুই ইনপুট উল্টাও, তারপর NAND করো।"], ["গেট", "গেট 1 = A′, গেট 2 = B′, গেট 3 = NAND।"]],
    steps: ["পাওয়ার: pin 14 → +5 V, pin 7 → GND।", "A → pin 1 ও 2 (গেট 1 = NOT A), B → pin 4 ও 5 (গেট 2 = NOT B)।", "Pin 3 → pin 10, pin 6 → pin 9 (গেট 3-এর ইনপুট)।", "Output pin 8 → LED Anode, Cathode → GND।", "Run test চাপো।"],
    manual: ["OR-এর truth table পেয়েছি"]
  }]);

  const R = "Exp 3 · NOR is universal";
  SPEC.push([R, {
    ics: ["7402"], ins: [["A", "SW0"]], outs: [{ label: "Y", tok: "i0.1", f: (a) => 1 - a }],
    wires: [["SW0", "i0.2", "orange"], ["SW0", "i0.3", "orange"]],
    title: "NOT from NOR", bn: "NOR দিয়ে NOT", expr: "Y = (A + A)′ = A′",
    aim: "একটা NOR-এর দুই ইনপুট জুড়ে NOT বানানো।",
    theory: [["ধারণা", "A + A = A, তাই (A + A)′ = A′।"], ["খেয়াল", "74HC02-এ আউটপুট pin 1, ইনপুট pin 2 ও 3।"]],
    steps: ["পাওয়ার: pin 14 → +5 V, pin 7 → GND।", "DATA 0 (A) → pin 2 আর pin 3।", "Output pin 1 → LED Anode, Cathode → GND।", "Run test চাপো।"],
    manual: ["NOT-এর truth table মিলিয়েছি"]
  }]);
  SPEC.push([R, {
    ics: ["7402"], ins: [["A", "SW1"], ["B", "SW0"]], outs: [{ label: "Y", tok: "i0.4", f: (a, b) => a | b }],
    wires: [["SW1", "i0.2", "orange"], ["SW0", "i0.3", "green"], ["i0.1", "i0.5", "purple"], ["i0.1", "i0.6", "purple"]],
    title: "OR from NOR", bn: "NOR দিয়ে OR", expr: "Y = ((A + B)′)′ = A + B",
    aim: "দুটো NOR দিয়ে OR বানানো (NOR + NOT)।",
    theory: [["ধারণা", "NOR-এর আউটপুট আবার NOT করলে OR পাওয়া যায়।"], ["গেট", "গেট 1 = NOR, গেট 2 = NOT।"]],
    steps: ["পাওয়ার: pin 14 → +5 V, pin 7 → GND।", "DATA 1 (A) → pin 2, DATA 0 (B) → pin 3।", "Pin 1 → pin 5 এবং pin 1 → pin 6।", "Output pin 4 → LED Anode, Cathode → GND।", "Run test চাপো।"],
    manual: ["OR-এর truth table পেয়েছি"]
  }]);
  SPEC.push([R, {
    ics: ["7402"], ins: [["A", "SW1"], ["B", "SW0"]], outs: [{ label: "Y", tok: "i0.10", f: (a, b) => a & b }],
    wires: [["SW1", "i0.2", "orange"], ["SW1", "i0.3", "orange"], ["SW0", "i0.5", "green"], ["SW0", "i0.6", "green"], ["i0.1", "i0.8", "purple"], ["i0.4", "i0.9", "purple"]],
    title: "AND from NOR", bn: "NOR দিয়ে AND", expr: "Y = (A′ + B′)′ = A · B",
    aim: "তিনটা NOR দিয়ে AND বানানো।",
    theory: [["ধারণা", "A · B = (A′ + B′)′ — দুই ইনপুট উল্টে NOR করো।"], ["গেট", "গেট 1 = A′, গেট 2 = B′, গেট 3 = NOR।"]],
    steps: ["পাওয়ার: pin 14 → +5 V, pin 7 → GND।", "A → pin 2 ও 3 (গেট 1 = NOT A), B → pin 5 ও 6 (গেট 2 = NOT B)।", "Pin 1 → pin 8, pin 4 → pin 9 (গেট 3-এর ইনপুট)।", "Output pin 10 → LED Anode, Cathode → GND।", "Run test চাপো।"],
    manual: ["AND-এর truth table পেয়েছি"]
  }]);

  const A = "Exp 5 · Half adder";
  SPEC.push(["Exp 5 · Half adder", {
    ics: ["7486", "7408"], cols: [8, 20], ins: [["A", "SW1"], ["B", "SW0"]],
    outs: [{ label: "Sum", tok: "i0.3", f: (a, b) => a ^ b }, { label: "Carry", tok: "i1.3", f: (a, b) => a & b }],
    wires: [["SW1", "i0.1", "orange"], ["SW0", "i0.2", "green"], ["SW1", "i1.1", "orange"], ["SW0", "i1.2", "green"]],
    title: "Half adder", bn: "হাফ অ্যাডার", expr: "Sum = A ⊕ B,  Carry = A · B",
    aim: "XOR আর AND দিয়ে দুটো এক-বিট সংখ্যা যোগ করা।",
    theory: [["Sum", "A আর B আলাদা হলে 1 — এটা XOR।"], ["Carry", "দুটোই 1 হলে হাতে 1 — এটা AND।"], ["সীমা", "আগের carry নিতে পারে না — তাই 'half'।"]],
    steps: ["পাওয়ার: দুটো IC-তেই pin 14 → +5 V, pin 7 → GND।", "DATA 1 (A) → XOR pin 1 ও AND pin 1; DATA 0 (B) → XOR pin 2 ও AND pin 2।", "XOR output pin 3 → LED (Sum)।", "AND output pin 3 → LED (Carry)।", "চারটা input দিয়ে দেখো; Run test চাপো।"],
    manual: ["1 + 1 = 10 (Sum 0, Carry 1) দেখেছি"]
  }]);
  SPEC.push(["Exp 6 · Full adder", {
    ics: ["7486", "7408", "7432"], cols: [6, 17, 28], ins: [["A", "SW2"], ["B", "SW1"], ["Cin", "SW0"]],
    outs: [{ label: "Sum", tok: "i0.6", f: (a, b, c) => a ^ b ^ c }, { label: "Cout", tok: "i2.3", f: (a, b, c) => (a & b) | ((a ^ b) & c) }],
    wires: [
      ["SW2", "i0.1", "orange"], ["SW1", "i0.2", "green"], ["i0.3", "i0.4", "purple"], ["SW0", "i0.5", "yellow"],
      ["SW2", "i1.1", "orange"], ["SW1", "i1.2", "green"], ["i0.3", "i1.4", "purple"], ["SW0", "i1.5", "yellow"],
      ["i1.3", "i2.1", "blue"], ["i1.6", "i2.2", "blue"]
    ],
    title: "Full adder", bn: "ফুল অ্যাডার", expr: "Sum = A ⊕ B ⊕ Cin,  Cout = AB + (A ⊕ B)·Cin",
    aim: "দুটো half adder আর একটা OR দিয়ে তিনটা বিট যোগ করা।",
    theory: [["Sum", "A ⊕ B ⊕ Cin (দুই ধাপে XOR)।"], ["Cout", "AB + (A ⊕ B)·Cin — OR গেট দুটো carry জোড়ে।"], ["ব্যবহার", "অনেকগুলো full adder জুড়ে বড় সংখ্যা যোগ হয়।"]],
    steps: [
      "পাওয়ার: তিনটা IC-তেই VCC → +5 V, GND → GND (pin 14 / 7)।",
      "A = DATA 2, B = DATA 1, Cin = DATA 0।",
      "XOR (74HC86): A, B → pin 1, 2; pin 3 → pin 4; Cin → pin 5; Sum = pin 6।",
      "AND (74HC08): A, B → pin 1, 2; XOR pin 3 → pin 4; Cin → pin 5।",
      "OR (74HC32): AND pin 3 → pin 1; AND pin 6 → pin 2; Cout = pin 3। দুটো আউটপুটে LED।",
      "আটটা সারিই চালিয়ে দেখো, তারপর Run test।"
    ],
    manual: ["1 + 1 + 1 = 11 দেখেছি"]
  }]);

  /* ───────── Exp 7 · 555 timer — traffic-light flasher ───────── */
  function make555() {
    const lab = {
      group: "Exp 7 · 555 timer",
      title: "555 flasher — red/green traffic light", bn: "৫৫৫ টাইমার — ট্রাফিক লাইট",
      chip: "NE555",
      aim: "555 timer দিয়ে একটা oscillator বানানো — দুটো LED পালা করে জ্বলবে (লাল, তারপর সবুজ)।",
      theory: [
        ["555 astable", "R1, R2 আর C ঠিক করে দেয় আউটপুট কত দ্রুত 1–0 হবে।"],
        ["Formula", "f = 1.44 / ((R1 + 2·R2) · C)   ·   HIGH সময় = 0.693·(R1 + R2)·C   ·   LOW সময় = 0.693·R2·C"],
        ["এই সার্কিটে", "R1 = 1 kΩ, R2 = 47 kΩ, C = 10 µF → প্রায় 1.5 Hz (সেকেন্ডে দেড়বার)।"],
        ["দুটো LED", "লাল LED: আউটপুট HIGH হলে জ্বলে। সবুজ LED: আউটপুট LOW হলে জ্বলে (+5 V থেকে pin 3-এ কারেন্ট যায়)।"]
      ],
      apparatus: ["NE555 timer", "Resistor ×2 (1 kΩ, 47 kΩ)", "Capacitor 10 µF", "LED লাল + সবুজ", "+5 V and GND"],
      build: [
        "Auto-setup চাপলে সব নিজে লেগে যাবে। নিজে করতে চাইলে নিচের ধাপগুলো ধরো (Parts → NE555, Resistor, Capacitor, LED)।",
        "NE555: pin 8 → +5 V, pin 1 → GND, pin 4 (RESET) → +5 V।",
        "pin 2 আর pin 6 একটা তার দিয়ে জোড়ো।",
        "R1 = 1 kΩ: একদিকে +5 V, অন্যদিকে pin 7। R2 = 47 kΩ: একদিকে pin 7, অন্যদিকে pin 6।",
        "Capacitor 10 µF: লম্বা পা (+) → pin 6, ছোট পা (−, সাদা দাগ) → GND। Resistor/Capacitor-এ ক্লিক করলে মান বদলায়।",
        "লাল LED: Anode ← pin 3, Cathode → GND। সবুজ LED: Anode ← +5 V, Cathode ← pin 3।",
        "দুটো LED পালা করে জ্বলবে। R2 বা C বদলে গতি বদলে দেখো। Net Monitor-এ Circuit Doctor দেখাবে কিছু ভুল থাকলে।"
      ],
      expr: "f = 1.44 / ((R1 + 2R2)·C) ≈ 1.5 Hz",
      manual: ["লাল আর সবুজ পালা করে জ্বলছে", "R2 বদলে গতি পাল্টে দেখেছি", "T = 0.693·(R1 + 2R2)·C মিলিয়েছি"],
      setup() {
        if (!state.power) window.EBAUB.setPower(true);
        C.clearBoard();
        const u = 0;
        add(panelPin("P_5V"), railPin(u, "+", 1), "red");
        add(panelPin("P_GND"), railPin(u, "-", 3), "black");
        add(panelPin("P_5V"), railPin(u + 1, "+", 1), "red");
        add(panelPin("P_GND"), railPin(u + 1, "-", 3), "black");
        const ic = S().placePart("555", u, 10, 4, { quiet: true });
        const R1 = S().placePart("res", u, 16, 4, { half: 0, row: 2, quiet: true, val: 1000 });
        const R2 = S().placePart("res", u, 22, 4, { half: 0, row: 2, quiet: true, val: 47000 });
        const Cx = S().placePart("cap", u, 28, 4, { half: 0, row: 3, quiet: true, val: 10e-6 });
        const red = S().placePart("led", u, 34, 4, { half: 1, row: 2, quiet: true });
        const grn = S().placePart("ledg", u, 40, 4, { half: 1, row: 2, quiet: true });
        const L = (p, n) => C.legPin(p, n);
        add(L(ic, 8), railPin(u, "+", 11), "red");        // VCC
        add(L(ic, 1), railPin(u + 1, "-", 11), "black");  // GND
        add(L(ic, 4), railPin(u + 1, "+", 13), "red");    // RESET → +5 V
        add(L(ic, 2), L(ic, 6), "yellow");                // trigger = threshold
        add(L(R1, 1), L(ic, 7), "orange");  add(L(R1, 2), railPin(u, "+", 19), "red");
        add(L(R2, 1), L(ic, 7), "orange");  add(L(R2, 2), L(ic, 6), "purple");
        add(L(Cx, 2), L(ic, 6), "purple");  add(L(Cx, 1), railPin(u, "-", 28), "black");
        add(L(ic, 3), L(red, 2), "blue");   add(L(red, 1), railPin(u + 1, "-", 34), "black");
        add(railPin(u + 1, "+", 41), L(grn, 2), "red"); add(L(grn, 1), L(ic, 3), "green");
        C.settleSim();
        C.finishSetup();
      }
    };
    return lab;
  }

  /* ───────── assemble the final lab list ───────── */
  const arr = C.CURRICULUM;
  const old = arr.slice();
  const byNo = (n) => old.find((x) => x.no === n);
  const fresh = [];
  const groupOf = [];
  // order: gates (7) · NAND (3) · NOR (3) · K-map · adders (2)
  const labs = SPEC.map(([group, spec]) => [group, spec]);
  const ordered = [];
  labs.slice(0, 13).forEach((x) => ordered.push(x));
  let no = 1;
  ordered.forEach(([group, spec]) => { const l = make(no++, group, spec); fresh.push(l); });
  const kmap = byNo(5);
  if (kmap) { kmap.no = no++; kmap.group = "Exp 4 · Simplification"; kmap.kmap = true; fresh.push(kmap); }
  labs.slice(13).forEach(([group, spec]) => { fresh.push(make(no++, group, spec)); });
  { const l555 = make555(); l555.no = no++; fresh.push(l555); }
  [4, 6, 7, 8, 9, 10, 11].forEach((n) => {
    const l = byNo(n);
    if (!l) return;
    l.no = no++;
    l.group = "More experiments";
    fresh.push(l);
  });
  arr.length = 0;
  fresh.forEach((l) => arr.push(l));
  window.EBAUB.LABS_FEC = true;
})();
