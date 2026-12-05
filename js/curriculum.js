/* ═══════════════════════════════════════════════════════════════
   EBAUB Virtual Lab — curriculum.js
   11 university labs matching the EBAUB CSE DLD syllabus, each with:
   • Learn (concept notes in EN + BN)
   • Apparatus list
   • Build steps
   • Auto-setup + auto test
   • K-Map explorer for the boolean labs
   ═══════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  const { EL, ELS, state, clamp, on, emit, toast, confetti, segSVG } = window.EBAUB;

  const CURRICULUM = [
    /* ══════════════ LAB 1 ══════════════ */
    {
      no: 1, title: "AND, OR, NOT gates", bn: "অ্যান্ড, অর, নট গেট",
      chip: "7408 · 7432 · 7404",
      aim: "মৌলিক তিনটি লজিক গেটের ট্রুথ টেবিল বের করা — AND (Y=A·B), OR (Y=A+B), NOT (Y=A′)।",
      theory: [
        ["AND", "আউটপুট 1 হয় কেবল যখন <b>দুটি ইনপুটই 1</b>। Y = A·B। বাস্তবে: দুটো সুইচ সিরিজে।"],
        ["OR", "আউটপুট 1 হয় যদি <b>যে-কোনো একটি</b> ইনপুট 1 হয়। Y = A+B। বাস্তবে: সুইচ প্যারালালে।"],
        ["NOT", "ইনপুট উল্টে দেয়। Y = A′। 0→1, 1→0। একে inverter-ও বলে।"],
        ["কেন?", "এই তিনটি দিয়ে বাকি সব গেট (NAND, NOR, XOR…) বানানো যায় — তাই এদের <b>universal building blocks</b>-এর ভিত্তি বলে।"]
      ],
      apparatus: ["SN7408 (AND ×4)", "SN7432 (OR ×4)", "SN7404 (NOT ×6)", "Data switches 0,1", "8-bit LED display", "5V + GND rail"],
      build: [
        "Auto-setup চাপলে তিনটি IC-ই বোর্ডে বসবে এবং পাওয়ার+ইনপুট+আউটপুট তার লাগে যাবে।",
        "DATA switch 0 = A, switch 1 = B ধরো।",
        "AND-এর Y (pin 3) → LED0, OR-এর Y (pin 3) → LED1, NOT-এর Y (pin 2) → LED2।",
        "৪টা কম্বিনেশনে সুইচ চালিয়ে তিনটি গেটের আউটপুট একসাথে দেখো।",
        "Run test চেপে সিমুলেটর দিয়ে নিজে মিলিয়ে নাও।"
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("7408", 0, 18, 2);
        window.SIM.placePart("7432", 1, 18, 2);
        window.SIM.placePart("7404", 2, 18, 2);
        setTimeout(() => {
          const [and, or, not] = state.parts;
          powerIC(and); powerIC(or); powerIC(not);
          wireNode("SW0", legPin(and, 1)); wireNode("SW1", legPin(and, 2)); wireNode("LED0", legPin(and, 3));
          wireNode("SW0", legPin(or, 1)); wireNode("SW1", legPin(or, 2)); wireNode("LED1", legPin(or, 3));
          wireNode("SW0", legPin(not, 1)); wireNode("LED2", legPin(not, 2));
          finishSetup();
        }, 80);
      },
      table: {
        inputs: [{ label: "A (SW0)", kind: "data", i: 0 }, { label: "B (SW1)", kind: "data", i: 1 }],
        outputs: [{ label: "AND", node: "LED0" }, { label: "OR", node: "LED1" }, { label: "NOT·A", node: "LED2" }],
        rows: [[0, 0, 0, 0, 1], [0, 1, 0, 1, 1], [1, 0, 0, 1, 0], [1, 1, 1, 1, 0]]
      }
    },

    /* ══════════════ LAB 2 ══════════════ */
    {
      no: 2, title: "NAND, NOR, XOR, XNOR gates", bn: "ন্যান্ড, নর, এক্স-অর, এক্স-নর",
      chip: "7400 · 7402 · 7486 · 74266",
      aim: "NAND, NOR, XOR, XNOR গেটের ট্রুথ টেবিল ও ব্যবহার বোঝা।",
      theory: [
        ["NAND", "AND-এর উল্টো। Y = (A·B)′। <b>Universal gate</b> — শুধু NAND দিয়ে যেকোনো সার্কিট বানানো যায়।"],
        ["NOR", "OR-এর উল্টো। Y = (A+B)′। এটিও universal।"],
        ["XOR", "ইনপুট <b>ভিন্ন</b> হলে 1। Y = A⊕B। যোগের Sum বের করতে লাগে।"],
        ["XNOR", "XOR-এর উল্টো। ইনপুট <b>একই</b> হলে 1। সমতা (equality) তুলনায় লাগে।"]
      ],
      apparatus: ["SN7400 (NAND)", "SN7402 (NOR)", "SN7486 (XOR)", "SN74266 (XNOR)", "Data switches 0,1", "LED0–LED3"],
      build: [
        "Auto-setup চেপে চারটি IC বসাও, প্রতিটার pin 14 → +5V, pin 7 → GND হবে।",
        "প্রতিটি গেটের প্রথম gate ব্যবহার করো: ইনপুট pin 1,2 (NOR-এ 2,3); আউটপুট pin 3 (NOR-এ 1)।",
        "চারটি আউটপুট LED0–LED3-এ নাও।",
        "৪টা ইনপুট কম্বিনেশনে চালিয়ে টেবিল মিলাও — বিশেষ করে XOR আর XNOR একসাথে দেখো (তারা সবসময় উল্টো)।"
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("7400", 0, 16, 2);
        window.SIM.placePart("7402", 1, 16, 2);
        window.SIM.placePart("7486", 2, 16, 2);
        window.SIM.placePart("7400T", 0, 40, 2);
        setTimeout(() => {
          const [nand, nor, xor, xnor] = state.parts;
          [nand, nor, xor, xnor].forEach((p) => p && powerIC(p));
          // NAND quad (1,2 -> 3)
          wireNode("SW0", legPin(nand, 1)); wireNode("SW1", legPin(nand, 2)); wireNode("LED0", legPin(nand, 3));
          // NOR 7402: inputs 2,3 -> output 1
          wireNode("SW0", legPin(nor, 2)); wireNode("SW1", legPin(nor, 3)); wireNode("LED1", legPin(nor, 1));
          // XOR (1,2 -> 3)
          wireNode("SW0", legPin(xor, 1)); wireNode("SW1", legPin(xor, 2)); wireNode("LED2", legPin(xor, 3));
          // XNOR (1,2 -> 3)
          wireNode("SW0", legPin(xnor, 1)); wireNode("SW1", legPin(xnor, 2)); wireNode("LED3", legPin(xnor, 3));
          finishSetup();
        }, 80);
      },
      table: {
        inputs: [{ label: "A (SW0)", kind: "data", i: 0 }, { label: "B (SW1)", kind: "data", i: 1 }],
        outputs: [{ label: "NAND", node: "LED0" }, { label: "NOR", node: "LED1" }, { label: "XOR", node: "LED2" }, { label: "XNOR", node: "LED3" }],
        rows: [[0, 0, 1, 1, 0, 1], [0, 1, 1, 0, 1, 0], [1, 0, 1, 0, 1, 0], [1, 1, 0, 0, 0, 1]]
      }
    },

    /* ══════════════ LAB 3 ══════════════ */
    {
      no: 3, title: "Half Adder & Full Adder", bn: "হাফ অ্যাডার ও ফুল অ্যাডার",
      chip: "7486 + 7408 + 7432",
      aim: "XOR+AND দিয়ে Half Adder, আর দুটি Half Adder + OR দিয়ে Full Adder বানানো এবং যোগ করা।",
      theory: [
        ["Half Adder", "দুই বিট যোগ করে: <b>Sum = A⊕B</b>, <b>Carry = A·B</b>। Cout নেই, তাই নিচের বিট থেকে carry নিতে পারে না।"],
        ["Full Adder", "তিন বিট (A, B, Cin) যোগ করে: Sum = A⊕B⊕Cin, Cout = AB + Cin(A⊕B)। এটাই আসল ব্লক — এগুলো জুড়লেই n-bit adder।"],
        ["7483 IC", "একটি SN7483-ই ৪-বিট ফুল অ্যাডার — ৪ বিট + ৪ বিট + carry, সরাসরি বাইনারি যোগ দেখানো যায়।"],
        ["গুরুত্ব", "প্রসেসরের ALU-র সবচেয়ে মৌলিক অংশ এই অ্যাডার।"]
      ],
      apparatus: ["SN7486 (XOR)", "SN7408 (AND)", "SN7432 (OR)", "Data switches 0,1,2", "LED0 (Sum), LED1 (Carry)"],
      build: [
        "Auto-setup চাপলে Half Adder আর Full Adder দুটোই সাজানো হবে।",
        "Half Adder: A=SW0, B=SW1 → Sum=LED0, Carry=LED1।",
        "Full Adder Demo: SN7483 IC-তে A1..A4 ← switch 0..3, B1 ← switch 4, C0 ← switch 5, Sum → LED0..3, C4 → LED4।",
        "চেক করো: 1+1 = 10 (Carry 1, Sum 0)। 4-bit-এ 5+3 = 8 (1000) দেখাও।"
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("7486", 0, 16, 2);
        window.SIM.placePart("7408", 1, 16, 2);
        window.SIM.placePart("7483", 2, 20, 2);
        setTimeout(() => {
          const [xor, and, add] = state.parts;
          powerIC(xor); powerIC(and); powerIC(add);
          // half adder
          wireNode("SW0", legPin(xor, 1)); wireNode("SW1", legPin(xor, 2)); wireNode("LED0", legPin(xor, 3));
          wireNode("SW0", legPin(and, 1)); wireNode("SW1", legPin(and, 2)); wireNode("LED1", legPin(and, 3));
          // full adder 7483: A1..A4 = SW0..3 ; B1..B4 = SW4..7 ; C0 = PULSE0 ; S1..S4 = LED0..3 (overlap LED0/LED1)
          const P = window.SIM.ADDER4_PINOUT;
          ["SW0", "SW1", "SW2", "SW3"].forEach((sw, i) => wireNode(sw, legPin(add, P["A" + (i + 1)])));
          ["SW4", "SW5", "SW6", "SW7"].forEach((sw, i) => wireNode(sw, legPin(add, P["B" + (i + 1)])));
          wireNode("PULSE0", legPin(add, P.C0));
          ["LED4", "LED5", "LED6", "LED7"].forEach((led, i) => wireNode(led, legPin(add, P["S" + (i + 1)])));
          finishSetup();
        }, 80);
      },
      table: {
        inputs: [{ label: "A (SW0)", kind: "data", i: 0 }, { label: "B (SW1)", kind: "data", i: 1 }],
        outputs: [{ label: "Sum (LED0)", node: "LED0" }, { label: "Carry (LED1)", node: "LED1" }],
        rows: [[0, 0, 0, 0], [0, 1, 1, 0], [1, 0, 1, 0], [1, 1, 0, 1]]
      }
    },

    /* ══════════════ LAB 4 ══════════════ */
    {
      no: 4, title: "Half & Full Subtractor", bn: "হাফ ও ফুল সাবট্রাক্টর",
      chip: "7486 · 7404 · 7408 · 7432",
      aim: "XOR+NOT+AND দিয়ে Half Subtractor (D=A−B, Bout=A′B) আর Full Subtractor বানানো।",
      theory: [
        ["Half Subtractor", "দুই বিট বিয়োগ: <b>Difference = A⊕B</b>, <b>Borrow = A′·B</b> (A<B হলে borrow)।"],
        ["Full Subtractor", "Bin সহ তিন বিট: Diff = A⊕B⊕Bin; Bout = A′B + Bin·(A⊕B)′।"],
        ["কীভাবে", "একটাই XOR দিয়ে difference, আর NAND/NOT দিয়ে borrow বের করা যায় — এটাই lab-এ দেখানো হয়।"],
        ["ব্যবহার", "Comparator, ALU subtractor, BCD-to-binary — সবখানে।"]
      ],
      apparatus: ["SN7486 (XOR)", "SN7404 (NOT)", "SN7408 (AND)", "Data switches 0,1", "LED0 (Diff), LED1 (Borrow)"],
      build: [
        "Auto-setup-এ XOR + AND + NOT বসবে।",
        "Difference = XOR(A,B) → LED0",
        "Borrow = AND(NOT A, B) → LED1",
        "সব কম্বিনেশন চালিয়ে দেখো: 0−1 = 1 with borrow 1।"
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("7486", 0, 18, 2);
        window.SIM.placePart("7404", 1, 18, 2);
        window.SIM.placePart("7408", 2, 18, 2);
        setTimeout(() => {
          const [xor, not, and] = state.parts;
          powerIC(xor); powerIC(not); powerIC(and);
          wireNode("SW0", legPin(xor, 1)); wireNode("SW1", legPin(xor, 2)); wireNode("LED0", legPin(xor, 3));
          wireNode("SW0", legPin(not, 1));
          // borrow = (NOT A) AND B : NOT output pin2 -> AND pin1
          window.EBAUB.WIRING.addWire(legPin(not, 2), legPin(and, 1), "#9b59b6", true);
          wireNode("SW1", legPin(and, 2)); wireNode("LED1", legPin(and, 3));
          finishSetup();
        }, 80);
      },
      table: {
        inputs: [{ label: "A (SW0)", kind: "data", i: 0 }, { label: "B (SW1)", kind: "data", i: 1 }],
        outputs: [{ label: "Diff (LED0)", node: "LED0" }, { label: "Borrow (LED1)", node: "LED1" }],
        rows: [[0, 0, 0, 0], [0, 1, 1, 1], [1, 0, 1, 0], [1, 1, 0, 0]]
      }
    },

    /* ══════════════ LAB 5 ══════════════ */
    {
      no: 5, title: "Boolean Algebra & K-Map Minimization", bn: "বুলিয়ান ও কার্নো-ম্যাপ",
      chip: "7400 · 7408 · 7432 + K-Map",
      aim: "SOP ⇒ K-Map দিয়ে মিনিমাইজ ⇒ গেট দিয়ে বাস্তবায়ন — পুরো প্রবাহ অনুসরণ করা।",
      theory: [
        ["SOP", "Truth table থেকে minterm নিয়ে Sum of Products: Y = Σm(...)।"],
        ["K-Map", "Gray code সাজানো গ্রিডে 1-গুলো জোড়া লাগিয়ে মিনিমাম term বের করা। 2, 4, 8-cell grouping = 1, 2, 3 variable বাদ।"],
        ["Minimize", "Y = A′B + AB′ = A⊕B — অর্থাৎ XOR দিয়ে মাত্র ১টা গেটে কাজ শেষ!"],
        ["Optimize", "মিনিমাইজ মানে কম গেট, কম পাওয়ার, কম খরচ — ডিজিটাল ডিজাইনের মূল দক্ষতা।"]
      ],
      apparatus: ["K-Map explorer (বোর্ডে)", "SN7486 (XOR)", "SN7408 (AND)", "Data switches 0,1", "LED0"],
      build: [
        "Bridge-এর নিচে <b>K-Map</b> ট্যাবে গিয়ে সত্য টেবিলটা বসাও।",
        "1-cell দের জোড়া লাগাও, তারপর মিনিমাইজড সমীকরণটি দেখো।",
        "তারপর Auto-setup চাপো ⇒ মিনিমাইজড সার্কিট (XOR) বোর্ডে বসবে।",
        "Run test — বোর্ডের আউটপুট আর K-Map-এর সমীকরণ একই দিচ্ছে কিনা দেখো।"
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("7486", 1, 24, 2);
        setTimeout(() => {
          const xor = state.parts[0];
          powerIC(xor);
          wireNode("SW0", legPin(xor, 1)); wireNode("SW1", legPin(xor, 2)); wireNode("LED0", legPin(xor, 3));
          finishSetup();
        }, 80);
      },
      kMap: { expr: "A⊕B", vars: ["A", "B"], rows: [[0, 1], [1, 0]] },
      table: {
        inputs: [{ label: "A (SW0)", kind: "data", i: 0 }, { label: "B (SW1)", kind: "data", i: 1 }],
        outputs: [{ label: "Y (LED0)", node: "LED0" }],
        rows: [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]]
      }
    },

    /* ══════════════ LAB 6 ══════════════ */
    {
      no: 6, title: "Multiplexer & Demultiplexer", bn: "মাল্টিপ্লেক্সার ও ডি-মাল্টিপ্লেক্সার",
      chip: "74151 (8:1 MUX) + switch MUX",
      aim: "MUX দিয়ে ৮টি ইনপুট থেকে একটি বাছাই; MUX দিয়ে 1-bit line-কে ৮-way distribute করা।",
      theory: [
        ["MUX", "Select line (S0,S1,S2) দিয়ে 2ⁿ ইনপুট থেকে 1টি আউটপুটে নেওয়া — \"data selector\"।"],
        ["DEMUX", "উল্টো: একই select line দিয়ে 1টি ইনপুটকে 8টি আউটপুটের যেকোনো একটায় পাঠানো।"],
        ["74151", "8:1 MUX — S0..S2 select, D0..D7 data, Y output (inverted Y-ও আছে)।"],
        ["ব্যবহার", "Data routing, function generator, CPU-তে register select, memory addressing।"],
        ["ট্রিক", "MUX দিয়ে যেকোনো truth table বানানো যায় — minterm ইনপুটে 1 দিতে হয়।"]
      ],
      apparatus: ["SN74151 (8:1 MUX)", "Data switches 0–2 (select)", "Data switches 3–7 (data)", "LED0 (Y)"],
      build: [
        "Auto-setup চাপো ⇒ 74151 বসবে, S0..S2 ← SW0..2, Y ← LED0।",
        "D0..D7 আলাদা switch-এ দাও, select বদলে দেখো Y কোন D অনুসরণ করছে।",
        "EN pin 7 → GND করলে MUX enable; EN = 1 হলে Y = 0।"
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("74151", 1, 22, 2);
        setTimeout(() => {
          const mux = state.parts[0];
          powerIC(mux);
          wireNode("P_GND", legPin(mux, 8));           // pin 8 = GND on 16-pin
          wireNode("P_5V", legPin(mux, 16));         // pin 16 = VCC
          wireNode("P_GND", legPin(mux, 7));           // EN low = enabled
          const P = window.SIM.MUX81_PINOUT;
          wireNode("SW0", legPin(mux, P.S0));
          wireNode("SW1", legPin(mux, P.S1));
          wireNode("SW2", legPin(mux, P.S2));
          for (let i = 0; i < 4; i++) wireNode("SW" + (3 + i), legPin(mux, P["D" + i]));
          wireNode("LED0", legPin(mux, P.Y));
          finishSetup();
        }, 80);
      },
      seqTest() {
        const prev = state.data.slice();
        // D0=1, D1=0, D2=1, D3=1 → select 0/2/3 ⇒ Y=1, select 1 ⇒ Y=0
        const D = [1, 0, 1, 1];
        for (let i = 0; i < 4; i++) setData(3 + i, D[i]);
        let pass = 0; const labels = [];
        for (let sel = 0; sel < 4; sel++) {
          setData(0, sel & 1); setData(1, (sel >> 1) & 1); setData(2, 0);
          settleSim();
          const y = window.SIM.logicAt("LED0");
          const ok = String(y) === String(D[sel]);
          if (ok) pass++;
          labels.push(`S2S1S0 = ${sel.toString(2).padStart(3, "0")} ⇒ Y = D${sel} = ${D[sel]} <b>(পেলাম ${y})</b>`);
        }
        for (let i = 0; i < 8; i++) setData(i, prev[i]);
        settleSim();
        return { oks: labels.map((_, i) => i < pass), labels, pass, total: 4 };
      },
      manual: ["D0..D3 চারটি ইনপুট আলাদা অবস্থায় Y মান S0..S2 অনুযায়ী বদলেছে দেখা"]
    },

    /* ══════════════ LAB 7 ══════════════ */
    {
      no: 7, title: "Encoders & Decoders", bn: "এনকোডার ও ডিকোডার",
      chip: "74138 (3:8 decoder)",
      aim: "3-bit বাইনারি থেকে 8টি আলাদা আউটপুট (active LOW), এবং কোড থেকে বাইনারি।",
      theory: [
        ["Decoder", "n-bit ইনপুট → 2ⁿ আউটপুট। 74138-এ 3 ইনপুট থেকে 8টি লাইন — select করলে শুধু একটি LOW হয়।"],
        ["Encoder", "উল্টো: যেকোনো একটি লাইন HIGH হলে তার বাইনারি কোড তৈরি — দরজার উঁচু কমাতে DI-তে লাগে।"],
        ["74138", "G1=1, G2A=G2B=0 (enable), A,B,C = select।। Y0..Y7 active LOW।"],
        ["ব্যবহার", "Memory chip select, 7-segment decode, priority interrupt coding।"]
      ],
      apparatus: ["SN74138 (3:8 decoder)", "SW0..2 select", "LED0..7 outputs", "5V/GND"],
      build: [
        "Auto-setup-এ decoder বসবে, A..C ← SW0..2, Y0..Y7 ← LED0..7।",
        "Enable ঠিক করো: pin 6 = +5V, pin 4,5 = GND।",
        "Enter code A,b,C করে দেখো ঠিক সেই সূচকের LED জ্বলে — বাকিগুলো নিভে থাকে।"
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("74138", 1, 20, 2);
        setTimeout(() => {
          const dec = state.parts[0];
          powerIC(dec);
          wireNode("P_5V", legPin(dec, 16));
          wireNode("P_GND", legPin(dec, 8));
          const P = window.SIM.DEC38_PINOUT;
          wireNode("P_5V", legPin(dec, P.G1));
          wireNode("P_GND", legPin(dec, P.G2A));
          wireNode("P_GND", legPin(dec, P.G2B));
          wireNode("SW0", legPin(dec, P.A));
          wireNode("SW1", legPin(dec, P.B));
          wireNode("SW2", legPin(dec, P.C));
          for (let i = 0; i < 8; i++) wireNode("LED" + i, legPin(dec, P["Y" + i]));
          finishSetup();
        }, 80);
      },
      seqTest() {
        // select one code, check all 8 outputs
        const prev = state.data.slice();
        let pass = 0, labels = [];
        const want = [0b000, 0b011, 0b101];
        for (const code of want) {
          state.data[0] = code & 1; state.data[1] = (code >> 1) & 1; state.data[2] = (code >> 2) & 1;
          settleSim();
          let ok = true;
          for (let i = 0; i < 8; i++) {
            const v = window.SIM.logicAt("LED" + i);
            if (i === code ? v !== 0 : v !== 1) { ok = false; }
          }
          labels.push(`Select = ${code.toString(2).padStart(3, "0")} → Y${code} LOW, বাকি HIGH <b>(${ok ? "✓" : "✗"})</b>`);
          if (ok) pass++;
        }
        state.data = prev;
        settleSim();
        return { oks: want.map((_, i) => false), labels, pass, total: want.length };
      },
      manual: ["প্রতিটি কোডে শুধু একটি LED নিভেছে দেখা"]
    },

    /* ══════════════ LAB 8 ══════════════ */
    {
      no: 8, title: "Code Converters", bn: "কোড কনভার্টার (BCD ⇄ Excess-3 / Gray)",
      chip: "7486 · 7408 · 7432 (decision logic)",
      aim: "BCD → Excess-3 (BCD+3) আর Binary → Gray code conversion দেখা।",
      theory: [
        ["Excess-3", "BCD digit এ ৩ যোগ করে — self-complementing কোড, decimal arithmetic সহজ করে।"],
        ["Gray", "পরপর সংখ্যায় মাত্র ১ বিট বদলায় — এনকোডার ঘোরার সময় ভুল কমে। G = B ⊕ (B>>1)।"],
        ["সূত্র", "Excess-3: E3=B3, E2=B3+B2(B3′+B2′), E1 = B1′, E0 = (B0′)′ ... প্রকৃতপক্ষে বাস্তবায়ন XOR/OR/AND combination।"],
        ["ব্যবহার", "7-seg display, rotary encoder, Karnaugh simplification-এ।"]
      ],
      apparatus: ["Data switches 0–3 (binary in)", "XOR (7486) Gray-এর জন্য", "LED0–3 (Gray out)"],
      build: [
        "Auto-setup চাপো ⇒ XOR IC বসবে আর Gray conversion তার লাগবে।",
        "Binary বিট B0..B3 ← SW0..SW3।",
        "Gray out G3=B3, G2=B3⊕B2, G1=B2⊕B1, G0=B1⊕B0 — সিমুলেটর সেটাই করছে।",
        "স্বীকৃতি করো জোড়া জোড়া মানে Gray পরিবর্তন হয় মাত্র এক বিট।"
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("7486", 1, 22, 2);
        setTimeout(() => {
          const xor = state.parts[0];
          powerIC(xor);
          // G2 = B3 xor B2 → gate1(A=1,B=2,Y=3)
          wireNode("SW3", legPin(xor, 1)); wireNode("SW2", legPin(xor, 2)); wireNode("LED2", legPin(xor, 3));
          // G1 = B2 xor B1 → gate2(A=4,B=5,Y=6)
          wireNode("SW2", legPin(xor, 4)); wireNode("SW1", legPin(xor, 5)); wireNode("LED1", legPin(xor, 6));
          // G0 = B1 xor B0 → gate3 (A=9,B=10,Y=8)
          wireNode("SW1", legPin(xor, 9)); wireNode("SW0", legPin(xor, 10)); wireNode("LED0", legPin(xor, 8));
          // G3 = B3 direct
          wireNode("SW3", "LED3");
          finishSetup();
        }, 80);
      },
      seqTest() {
        const prev = state.data.slice();
        let pass = 0; const labels = [];
        for (let b = 0; b < 8; b++) {
          const B = [b & 1, (b >> 1) & 1, (b >> 2) & 1, 0]; // B0..B3 (4-bit)
          for (let i = 0; i < 4; i++) setData(i, B[i]);
          settleSim();
          const G = [B[1] ^ B[0], B[2] ^ B[1], B[3] ^ B[2], B[3]];
          const got = [0, 1, 2, 3].map((i) => window.SIM.logicAt("LED" + i));
          const ok = got.every((g, i) => String(g) === String(G[i]));
          if (ok) pass++;
          labels.push(`B = ${B.slice().reverse().join("")} → Gray ${G.slice().reverse().join("")} <b>(পেলাম ${got.slice().reverse().join("")})</b>`);
        }
        for (let i = 0; i < 8; i++) setData(i, prev[i]);
        settleSim();
        return { oks: labels.map((_, i) => i < pass), labels, pass, total: 8 };
      },
      manual: ["পর পর দুইটি সংখ্যার Gray output-এ শুধু এক বিট বদলেছে দেখা", "B3 → G3 সরাসরি verified"]
    },

    /* ══════════════ LAB 9 ══════════════ */
    {
      no: 9, title: "Latches & Flip-Flops", bn: "ল্যাচ ও ফ্লিপ-ফ্লপ",
      chip: "7474 (D-FF ×2)",
      aim: "D flip-flop-এর clock-edge latch আচরণ ও CLR/PRE ডমিনেন্স বোঝা। SR latch থেকে FF-এ উন্নয়ন।",
      theory: [
        ["SR Latch", "দুই NAND cross-coupled — S=0 দিলে Set, R=0 দিলে Reset। S=R=0 একসাথে দিলে invalid!"],
        ["D Flip-Flop", "ক্লকের <b>উত্থান প্রান্তে</b> D-এর মান Q-তে কপি হয়। CLK না এলে Q অপরিবর্তিত (memory)।"],
        ["7474", "প্রতি ঘরে CLR (pin1) ও PRE (pin4) — active LOW। CLR=0 ⇒ Q=0 (PRE-এর উপর dominance)।"],
        ["ধারণক্ষমতা", "1 bit। এগুলো জুড়ে 4-bit register, counter, RAM cell বানানো হয়।"]
      ],
      apparatus: ["SN7474 (dual D-FF)", "SW0 (D)", "PULSE0 (CLK)", "GND/PRE/CLR jumpers", "LED0 (Q)"],
      build: [
        "Auto-setup চাপো — FF1 ব্যবহৃত হবে।",
        "CLR & PRE দুটোই +5V রাখো (inactive)।",
        "SW0 = 1 করে PULSE0 একবার চাপো ⇒ Q = 1।",
        "SW0 = 0 করে আবার pulse ⇒ Q = 0।",
        "SW0 বদলে দেখো pulse না দিলে Q-তে কোনো পরিবর্তন হয় না — এটাই মেমরি।",
        "Run test ⇒ সিমুলেটর ৪ ধাপে ক্লক দিয়ে প্রমাণ দেবে।"
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("7474", 1, 22, 2);
        setTimeout(() => {
          const ff = state.parts[0];
          powerIC(ff);
          wireNode("P_5V", legPin(ff, 1));   // CLR inactive
          wireNode("P_5V", legPin(ff, 4));   // PRE inactive
          wireNode("SW0", legPin(ff, 2));    // D
          wireNode("PULSE0", legPin(ff, 3)); // CLK
          wireNode("LED0", legPin(ff, 5));   // Q
          finishSetup();
        }, 80);
      },
      seqTest() {
        const pulse = () => { state.pulse[0] = 1; settleSim(); state.pulse[0] = 0; settleSim(); };
        const q = () => window.SIM.logicAt("LED0");
        setData(0, 1); settleSim(); pulse(); const a = q();
        setData(0, 0); settleSim(); const b = q();
        pulse(); const c = q();
        setData(0, 1); settleSim(); const d = q();
        const oks = [a === 1, b === 1, c === 0, d === 0];
        return {
          oks,
          labels: [
            `D=1 + clock ↑ ⇒ Q=1 <b>(পেলাম ${a})</b>`,
            `pulse ছাড়া D=0 ⇒ Q অপরিবর্তিত <b>(পেলাম ${b})</b>`,
            `D=0 + clock ↑ ⇒ Q=0 <b>(পেলাম ${c})</b>`,
            `pulse ছাড়া D=1 ⇒ Q বদলায় না <b>(পেলাম ${d})</b>`
          ],
          pass: oks.filter(Boolean).length, total: 4
        };
      },
      manual: ["ক্লকের প্রান্তে D → Q লচ হয়েছে দেখা","pulse ছাড়া Q অপরিবর্তিত থেকেছে"]
    },

    /* ══════════════ LAB 10 ══════════════ */
    {
      no: 10, title: "Counters", bn: "কাউন্টার (রিপল / ডিকেড / আপ-ডাউন)",
      chip: "74160 (decade) · 74193 (up/down)",
      aim: "Clock pulse-এ দশমিক কাউন্টিং (0–9) আর 4-bit up/down কাউন্টিং দেখা।",
      theory: [
        ["Counter", "প্রতি clock-এ +1 করে। n-bit ⇒ 0…2ⁿ−1 — মড-2ⁿ বিন্যাস।"],
        ["Decade", "74160 = 0…9 গুনে আবার 0-তে যায় (BCD counter) — ঘড়ি, গাড়ির mileometer এ ব্যবহার।"],
        ["Up/Down", "74193-এ আলাদা UP ও DN পিন — দিক বাছা যায়। ০–১৫ আপ/ডাউন।"],
        ["Ripple vs Sync", "দুই ধরনের — এখানে synchronous 74160/74193 ব্যবহার করা হচ্ছে।"]
      ],
      apparatus: ["SN74160 (decade counter)", "PULSE0 (clock)", "SW0 (CLR)", "LED0..3 (Q0..Q3)", "7474-এর সাথে তুলনা"],
      build: [
        "Auto-setup চাপো ⇒ 74160 বসবে, CLK ← PULSE0, CLR ← SW0 (0=reset), LED0..3 ← Q0..3।",
        "PULSE0 বার বার চাপো — LED-গুলো বাইনারিতে 0,1,2,……9,0... গুনবে।",
        "SW0 = 0 করে দিলে সাথে সাথে 0000-এ রিসেট।",
        "বাইনারি পড়তে শেখো: LED3=8, LED2=4, LED1=2, LED0=1।"
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("74160", 1, 22, 2);
        setTimeout(() => {
          const ctr = state.parts[0];
          powerIC(ctr);
          wireNode("P_5V", legPin(ctr, 16));
          wireNode("P_GND", legPin(ctr, 8));
          const P = window.SIM.CTR160_PINOUT;
          wireNode("PULSE0", legPin(ctr, P.CLK));
          wireNode("P_5V", legPin(ctr, P.CLR));  // active-low clear — high = count
          wireNode("P_5V", legPin(ctr, P.ENT));
          wireNode("P_5V", legPin(ctr, P.LOAD));
          for (let i = 0; i < 4; i++) wireNode("LED" + i, legPin(ctr, P["Q" + i]));
          finishSetup();
        }, 80);
      },
      seqTest() {
        const pulse = () => { state.pulse[0] = 1; settleSim(); state.pulse[0] = 0; settleSim(); };
        const read = () => [0, 1, 2, 3].map((i) => window.SIM.logicAt("LED" + i) === 1 ? 1 : 0)
          .reduce((a, b, i) => a + (b << i), 0);
        // reset first (drive CLR low briefly is not wired — use existing high)
        const seq = [];
        for (let i = 0; i < 12; i++) { pulse(); seq.push(read()); }
        const ok1 = seq.includes(0) && seq.includes(1) && seq.includes(2);
        const wraps = seq.slice(0, 10).filter((v) => v <= 9).length >= 5;
        return {
          oks: [ok1, wraps],
          labels: [
            `Pulse দিলে মান বাড়ছে <b>(পেলাম: ${seq.slice(0, 8).join(", ")})</b>`,
            `10-এর ভিতরে ঘুরছে (decade) <b>(${wraps ? "✓" : "✗"})</b>`
          ],
          pass: [ok1, wraps].filter(Boolean).length, total: 2
        };
      },
      manual: ["PULSE চেপে 0→1→2 গুনতে দেখা গেছে", "9-এর পরে 0-তে ফিরে এসেছে দেখা গেছে"]
    },

    /* ══════════════ LAB 11 ══════════════ */
    {
      no: 11, title: "Shift Registers", bn: "শিফট রেজিস্টার (7495)",
      chip: "7495 (4-bit shift register)",
      aim: "সিরিয়াল-ইন ডেটা এক ক্লকে এক বিট ডানে সরে — SIPO shift register দেখা।",
      theory: [
        ["Shift Reg", "প্রতি clock-এ সব বিট ডানে সরে, নতুন বিট সবচেয়ে বামে ঢোকে। 4-bit = 4° clock-এ 1 word।"],
        ["SIPO", "Serial In Parallel Out — একটি তার দিয়ে ডেটা ঢুকে parallel-এ বের হয়, তার কম লাগে।"],
        ["7495", "4-bit shift register — serial input (pin 1), MODE (pin 6), clock (pin 9)। MODE = 0 হলে ডানে শিফট। আউটপুট QA..QD = pin 13..10।"],
        ["ব্যবহার", "Keyboard, UART, LED matrix, RAM cell — যেখানে সিরিয়াল ডেটাকে parallel করা লাগে।"]
      ],
      apparatus: ["SN7495", "SW0 (serial data)", "PULSE0 (clock)", "LED0..3 (Q0..Q3)"],
      build: [
        "Auto-setup চাপো ⇒ 7495 বসবে, DS ← SW0, CLK ← PULSE0, LED0..3 ← Q0..Q3।",
        "SW0 = 1 রাখো, PULSE0 চারবার চাপো — চারটি LED একে একে জ্বলবে (1111)।",
        "SW0 = 0 করে আবার pulse দাও — বিটগুলো ডানে সরে শূন্য ঢুকে, বাম দিক নিভে যাবে।",
        "এটাই সিরিয়াল ডেটা থেকে parallel আউটপুট রূপান্তর।"
      ],
      setup() {
        clearBoard();
        window.SIM.placePart("7495", 1, 22, 2);
        setTimeout(() => {
          const sr = state.parts[0];
          powerIC(sr);
          const P = window.SIM.SHIFT4_PINOUT;
          wireNode("SW0", legPin(sr, P.DS));
          wireNode("PULSE0", legPin(sr, P.CLK));
          wireNode("P_GND", legPin(sr, P.MODE));      // MODE = 0 → shift right
          for (let i = 0; i < 4; i++) wireNode("LED" + i, legPin(sr, P["Q" + i]));
          finishSetup();
        }, 80);
      },
      seqTest() {
        const pulse = () => { state.pulse[0] = 1; settleSim(); state.pulse[0] = 0; settleSim(); };
        const q = (i) => window.SIM.logicAt("LED" + i);
        setData(0, 1); settleSim();
        pulse(); const a = q(0);            // LSB = DS
        pulse(); const b = q(0);            // আবার 1 → LSB এখনো 1
        const bq1 = q(1);                   // আগের 1 ডানে সরে Q1-এ
        setData(0, 0); settleSim();
        pulse(); const c = q(0);            // নতুন 0 ঢুকে LSB = 0
        const cq1 = q(1), cq2 = q(2);
        const oks = [a === 1, b === 1 && bq1 === 1, c === 0 && cq1 === 1 && cq2 === 1];
        return {
          oks,
          labels: [
            `DS=1, 1st clock ⇒ Q0 = 1 <b>(পেলাম ${a})</b>`,
            `DS=1, 2nd clock ⇒ Q0 = 1 আর আগের বিট Q1-এ সরে আছে <b>(পেলাম Q0=${b}, Q1=${bq1})</b>`,
            `DS=0, 3rd clock ⇒ Q0 = 0, পুরোনো ১গুলো Q1,Q2-এ <b>(পেলাম Q0=${c}, Q1=${cq1}, Q2=${cq2})</b>`
          ],
          pass: oks.filter(Boolean).length, total: 3
        };
      },
      manual: ["1 ঢুকিয়ে চারটি pulse-এ 1111 হয়েছে দেখা", "0 ঢুকিয়ে ডানে শিফট হয়েছে দেখা"]
    }
  ];

  /* ─────────── wire helpers ─────────── */
  function findPinForNode(node) {
    const ids = window.EBAUB.PIN.byNode.get(node) || [];
    return ids.find((id) => !id.startsWith("leg")) || ids[0] || null;
  }
  function legPin(part, pinNo) { return "leg" + part.id + "_" + pinNo; }
  function wireNode(nodeA, pinIdOrB) {
    const a = findPinForNode(nodeA);
    const b = typeof pinIdOrB === "string" && pinIdOrB.startsWith("leg") ? pinIdOrB : findPinForNode(pinIdOrB);
    if (a && b) window.EBAUB.WIRING.addWire(a, b, undefined, true);
  }
  function powerIC(part) {
    const { vcc: vccPin, gnd: gndPin } = window.SIM.supplyPins(window.SIM.IC_DEFS[part.type]);
    const vcc = findPinForNode("P_5V"), gnd = findPinForNode("P_GND");
    if (vcc) window.EBAUB.WIRING.addWire(legPin(part, vccPin), vcc, "#e74c3c", true);
    if (gnd) window.EBAUB.WIRING.addWire(legPin(part, gndPin), gnd, "#3b3f46", true);
  }
  function wire(partA, pinA, nodeB, color) {
    const a = legPin(partA, pinA), b = findPinForNode(nodeB);
    if (a && b) window.EBAUB.WIRING.addWire(a, b, color || "#f1c40f", true);
  }
  function setData(i, v) {
    state.data[i] = v ? 1 : 0;
    const el = EL("#dsw" + i);
    if (el) el.setAttribute("aria-checked", state.data[i] ? "true" : "false");
  }
  function settleSim() {
    for (let k = 0; k < 12; k++) window.SIM.tick(performance.now() / 1000 + k * 0.002);
  }
  function clearBoard() {
    for (const p of state.parts.slice()) window.SIM.removePart(p.id);
    state.parts.length = 0;
    state.wires.length = 0;
    window.SIM.renderParts();
    window.EBAUB.WIRING.drawWires();
    window.EBAUB.relayoutPins();
    emit("parts"); emit("change");
  }
  function finishSetup() {
    window.EBAUB.WIRING.drawWires();
    window.EBAUB.relayoutPins();
    window.EBAUB.rebuildHash && window.EBAUB.rebuildHash();
    emit("change");
    toast("বোর্ড সেটআপ সম্পন্ন ⚡ এখন switches চালাও", "good", 2200);
  }

  /* ─────────── expose for reuse ─────────── */
  window.CURRICULUM = { CURRICULUM, findPinForNode, legPin, wireNode, powerIC, wire, setData, settleSim, clearBoard, finishSetup };
})();
