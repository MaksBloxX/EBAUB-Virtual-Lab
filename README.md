# EBAUB Virtual Lab — SB-700 Analog/Digital Trainer
> **Department of Computer Science & Engineering** · EXIM Bank Agricultural University Bangladesh

![logo](assets/logo.png)

## 🎯 Mission

প্রতিটি CSE শিক্ষার্থী যেন **হাতে-কলমে ডিজিটাল লজিক** শেখে — বিনা খরচে, বিনা ক্ষতিতে।
একটা ভৌত ল্যাব-বেঞ্চে একসাথে ৬০ জন বসতে পারে না, IC পুড়ে গেলে বদলাতে সময় লাগে, রাত ২টায় ল্যাব খোলা থাকে না।
এই ভার্চুয়াল বেঞ্চে প্রত্যেকে **নিজের গতিতে** সার্কিট বানাতে পারে, ভুল করতে পারে, মাপতে পারে, আর **প্রমাণ** করতে পারে।

| | |
|---|---|
| **Understand** | প্রতিটি ল্যাবে aim + ধাপে ধাপে বাংলা নির্দেশনা |
| **Build** | SB-700 বোর্ডের হুবহু layout — real DIP IC, click/drag wiring |
| **Measure** | DVM · probe · scope · mA meter — যন্ত্রপাতি যা করে, সেটাই দেখায় |
| **Prove** | Run test নিজে সব input চালিয়ে truth table auto-check করে |

**EXIM Bank Agricultural University Bangladesh (EBAUB)**
Department of CSE/EEE · Virtual Lab initiative · Version 2.0

An interactive, browser-based replica of the **SB-700 Portable Analog/Digital Laboratory**
trainer board pictured in the reference photos — rebuilt as a working simulator for
EBAUB students, with a TinkerCAD-style parts tray, an 11-lab syllabus curriculum with a Learn mode,
live measurements and auto-checked tests.

---

## ✨ v2.3 — bug-fix release + 555 timer

* **Fixed:** power rocker did nothing when clicked (the pan engine swallowed the click) — all controls are now exempt from panning.
* **Fixed:** lab chooser was invisible in the side panel (CSS order); the side panel now starts at 880 px wide so small / scaled laptop screens get it too.
* **Fixed:** Mission / Help could be hidden under the lab sheet — there is now a Mission button in the top bar; the power chip in the top bar toggles power.
* **Fixed:** placing an IC / LED by click — the Parts panel covered the breadboard. It now hides as soon as you pick (or start dragging) a part.
* **Fixed:** a wire lying across a hole no longer blocks that hole (wires are picked by hand-testing the stroke only when no pin is under the pointer).
* **Fixed:** 74193 / 74160 counted once at power-up; truth-table header columns were misaligned; DVM digits were mis-sized; speaker indicator flickered for fast waves.
* **New:** NE555 timer (astable), capacitor, resistor values (click to change) with real colour bands, and the lab *555 flasher — red/green traffic light*.
* The Circuit Doctor no longer warns about the unused gates of a quad IC.

## ✨ v2.2 — parts, wires, labs

* **IC orientation like a real DIP**: notch on the left, **pin 1 at the bottom-left**, numbers run counter-clockwise (so pin 14 / VCC is top-left).
  The chip drawing is a flat dark package with the name and small pin numbers.
* **Hover labels** on every pin and hole (`Input 1A`, `Output 1Y`, `Power (VCC)`, `Ground (GND)`, `Cathode (−)`, `Anode (+)`, board sockets, breadboard holes).
* **Parts that work** (`js/discrete.js`): red / green / yellow **LED** (glows when anode − cathode ≥ 1.8 V), resistor (joins its two holes),
  SPDT slide switch, 4-way **DIP switch**, 7-segment display, +5 V / GND stubs. All of them can be **dragged to any hole**; click selects, `Delete` removes.
* **Wire colours are the user's choice**: red, black, blue, purple, green, yellow, orange, white (keys `1`–`8`). The board never recolours a wire for you.
  Click a wire, then a colour, to recolour it.
* **Controls**: rocker power switch; knobs drawn as potentiometers (dark ring with ticks, flat coloured dial, dark pointer) in the board colours.
* **Labs rebuilt** (`js/labs-fec.js`) as the usual DLD lab sheet — Exp 1 AND/OR/NOT/NAND/NOR/XOR/XNOR, Exp 2 NAND universality, Exp 3 NOR universality,
  Exp 4 Boolean/K-map, Exp 5 half adder, Exp 6 full adder, then subtractor, MUX/DEMUX, encoder/decoder, code converters, flip-flops, counters, shift register.
  Auto-setup builds rails, jumpers and one LED per output on the breadboard. The truth table is **live**: the row that matches the switches is highlighted
  and shows the real output; click a row to set the switches.
* Fixed: opening a lab in the side panel no longer jumps the panel to the left.

## ✨ v2.1 — board rebuilt from the real SB-700 photo

* **Board** redrawn to the layout of the physical SB-700: power, DC supply, 3-state probe,
  function generator (sine / triangle / square outputs), DB25 A/B, 8-bit LED, current meter,
  speaker, DVM, flip-flops, I/O, pulse / level / data switches and the 3-block breadboard
  (4 power-rail strips, 60 columns, rows A–J).
* **Pan / zoom** (`js/view.js`): wheel zoom at the cursor, drag to pan, pinch, double-click = fit,
  `B` = zoom to the breadboard. On wide screens the lab panel sits on the right so the board gets the full height.
* **Wiring**: drag from any hole to any hole (or click–click); click a wire / IC and press `Delete`.
* **Parts panel**: drag an IC onto the breadboard with a green/red snap preview; `i` button shows the pinout.
* **Switches**: bat-handle toggles, binary read-out with `+1 / 0 / FF`, keys `Shift+0…7`, `Z` / `X` for the pulse buttons.
* **IC pinouts now follow the datasheets** (74266, 7427, 74157, 7474 second flip-flop, 7483 with VCC = pin 5 / GND = pin 12,
  7495 outputs on pins 13–10). The Circuit Doctor works for 14- and 16-pin chips.
* **Scope** has a real time base (10 µs … 500 ms per division); the function generator is sampled finely.

## ✨ v2.0 — TinkerCAD-শৈলী ওয়ার্কফ্লো + ১১ ল্যাব সিলেবাস

* 🧩 **Parts tray** — ২২টি পার্ট, ৪ ক্যাটাগরি (Logic Gates · Arithmetic/Data · Sequential · Discrete), লাইভ সার্চ
* 🖱 **Mode tabs** — **Select · Wire · Move**. ওয়্যার কেবল *Wire* মোডে বসে (TinkerCAD-এর মতো), IC বডি ধরে *Move*-এ টেনে সরানো যায়
* 🎨 **৮ রঙের জাম্পার** — palette থেকে বেছে নাও বা কীবোর্ডে `1`–`8`
* 🆔 **আসল IC নাম** — SN7400/7408/7432/7486/7400T(XNOR)/7404/7402/7427/7474/7495/74160/74193/7483/7485/74151/74138/74157 — প্রতিটি গেট/ফাংশন আলাদা নামে
* 📚 **Learn সিস্টেম** — প্রতি ল্যাবে বাংলা+ইংরেজি কনসেপ্ট, সূত্র, apparatus, ধাপে ধাপে build, K-Map explorer
* 🧪 **নতুন ১১ ল্যাব (সিলেবাস অনুযায়ী)** — AND/OR/NOT · NAND/NOR/XOR/XNOR · Half & Full Adder · Half & Full Subtractor · Boolean & K-Map · MUX/DEMUX · Encoder/Decoder · Code Converter · Latch & Flip-Flop · Counter · Shift Register
* ✅ **প্রতিটির Auto-setup + Run test** — সিমুলেটর নিজে ইনপুট চালিয়ে স্কোর দেয় (১১/১১ পাস)

### সিলেবাস ম্যাপিং

| # | ল্যাব | IC / পার্ট | টেস্ট |
|---|------|-----------|-------|
| 01 | AND, OR, NOT | 7408 · 7432 · 7404 | 4/4 truth-table |
| 02 | NAND, NOR, XOR, XNOR | 7400 · 7402 · 7486 · 7400T | 4/4 truth-table |
| 03 | Half & Full Adder | 7486 + 7408 · 7483 | 4/4 (S, C) |
| 04 | Half & Full Subtractor | 7486 + 7408 | 4/4 (D, B) |
| 05 | Boolean & K-Map | 7400/7408/7432 + K-Map solver | 4/4 |
| 06 | MUX & DEMUX | 74151 (8:1) | 4/4 select→Y |
| 07 | Encoder & Decoder | 74138 (3:8) | 3/3 active-LOW |
| 08 | Code Converters | 7486 (Binary→Gray) | 8/8 |
| 09 | Latches & Flip-Flops | 7474 (dual D-FF) | 4/4 edge+memory |
| 10 | Counters | 74160 decade · 74193 up/down | 2/2 wrap/clear |
| 11 | Shift Registers | 7495 (4-bit) | 3/3 shift semantics |

## ✨ v1.1 — নতুন যা যোগ হলো

* 🖼 **সত্যিকারের EBAUB CSE logo** — header + Mission document-এ
* 🔌 **Real DIP IC** — metal legs, notch, pin-1 dot, laser marking (`SN7400 EBAUB`)
* ⚡ **Schematic view** — auto-generated IEEE/ANSI circuit diagram:
  real gate symbol (NAND/AND/OR/XOR/NOT/D-FF), **switch symbol**, 330 Ω + LED output, +5V/GND rails,
  HIGH = green glowing wire, floating = dashed, live logic chips, **SVG download**
* 🎯 **Mission strip + Mission document** — mission, 4 SMART objectives, live progress, grading note
* 🎚 **Real bat-handle toggle switches** (DATA / LEVEL) — chrome lever + hex washer
* ✅ **All 11 labs auto-checked** — exp 1, 2, 10, 11 now have sequence tests too

## ▶ Run it

No build step, no server-side code, no dependencies — 100 % static.

```bash
# from this folder
python3 -m http.server 8000
# then open http://localhost:8000
```

You can also just open `index.html` in a browser (or drag it anywhere static —
GitHub Pages, Netlify, Vercel, university web space).

---

## 🖥 What's on the board (matching the real SB-700)

| Section | Behaviour |
|---|---|
| **Power & Indicators** | master rocker (key `P`), 4 rail LEDs, SHORT-warning banner |
| **DC Power Supply** | adjustable **+V (0…+5 V)** and **−V (0…−5 V)** knobs, +VCC / +5V / GND / −5V / −VCC sockets |
| **3-State Logic Probe** | HIGH / LOW / BAD (=float) LEDs + 7-segment H/L/F display |
| **Function Generator** | sine / square / triangle / ramp, 10 Hz–100 kHz, amplitude knob, live frequency readout |
| **25-pin D connectors (A/B)** | every pin is wire-able |
| **8-bit LED display** | LED + socket per bit |
| **Breadboard** | 3 × 830 tie-points — click-click or drag to wire, 8 jumper colours (`1`–`8`) |
| **Current meter** | analog mA needle that reacts to placed ICs |
| **Speaker** | real Web-Audio tone when you route the FG output to it |
| **DVM** | 4 ranges (200 m / 2 / 20 / 200 V), floating pins read `----` |
| **Flip-Flop** | two independent D flip-flops (VCC/GND + CLR, D, CLK, PRE → Q, Q̄) |
| **Input/Output** | BNC + banana posts |
| **Pulse / Level / Data switches** | momentary clock pulses, ±5 V level toggle, 8 data bits |

## 🧰 Parts tray — ২২টি পার্ট

| Category | Parts |
|---|---|
| **Logic Gates** | `7400` NAND ×4 · `7408` AND ×4 · `7432` OR ×4 · `7486` XOR ×4 · `7400T` XNOR ×4 · `7404` NOT ×6 · `7402` NOR ×4 · `7427` NOR ×3 |
| **Arithmetic / Data** | `7483` 4-bit adder · `7485` 4-bit comparator · `74151` 8:1 MUX · `74138` 3:8 decoder · `74157` quad 2:1 MUX |
| **Sequential** | `7474` dual D-FF · `7495` 4-bit shift register · `74160` decade counter · `74193` up/down counter |
| **Discrete** | Switch · LED · 330 Ω · +5V stub · GND stub · 7-seg display · DIP-4 switch |

**TinkerCAD-style flow:** 🧩 tray → search → click a part → click the breadboard to seat it.
Then **Wire** mode to draw jumpers (pick a colour first), **Move** mode to drag an IC
(pins re-register automatically, attached wires follow), **Select** mode to delete.

Pin numbers follow the real DIP datasheets — pin *n/2* = GND, pin *n* = VCC (14-pin DIP,
16-pin DIP handled automatically).

---

## 🧪 Curriculum — ১১টি ল্যাব (CSE Digital Logic syllabus)

Exp ট্যাব খুললে বাঁ দিকে ল্যাব-লিস্ট, ডানে দুটি view:

* **📖 Learn first** — aim, বাংলা কনসেপ্ট কার্ড, সূত্র, apparatus, ধাপে ধাপে build instructions, K-Map explorer (ল্যাব ৫)
* **🔧 Start building** — বোর্ডে সরাসরি কাজ, উপরে **Auto-setup · Run test · Clear board**

Each lab has:

* **⚡ Auto-setup** — seats the IC, wires power/inputs/outputs automatically
* **Run test** — the simulator flips every input combination itself and ticks the live truth table (red ✗ / green ✓)
* **Circuits persist** — your wiring auto-saves in `localStorage`; Save/Load JSON also works
* **Circuit Doctor** (Net Monitor tab) — checks power rails, IC VCC/GND, floating inputs, shorts

## 🖥 Screen sizes

* **Desktop / laptop (≥ 1100 px wide):** the board fills the left side, the lab panel is a side panel on the right
  (fold it with the arrow in its header). Tested from 1280×720 up to 1920×1080.
* **Smaller screens / tablets:** the lab panel goes below the board. Phones work but are not a design target.
* **Zoom:** 0.2× … 4.5×, see *Shortcuts*. The whole board is one transformed element, so wires and pins never drift.

## ⌨️ Shortcuts

`P` power · `Shift+0…7` data switches · `Shift+8/9` level switches · `Z` / `X` pulse ·
`V` select · `W` wire · `H` pan · `+` / `−` zoom · `0` fit board · `B` breadboard ·
`1`–`8` wire colour · `Delete` remove selected wire / IC · `I` pinout of selected IC ·
`Ctrl+Z` / `Ctrl+Y` undo / redo · `Esc` cancel.

---

## 📁 Structure

```
index.html          page shell + the SB-700 panel markup (1522 × 1351 px "photo" coordinates)
css/style.css       top bar, dock / side panel, modals
css/board.css       the board itself, switches, knobs, floating tools
js/core.js          state, utils, 7-segment renderer, audio, bus
js/board.js         breadboard geometry, DB25, switches, knobs + pin registry
js/view.js          pan / zoom engine
js/pinouts.js       IC pin names, hover labels + the pinout viewer
js/discrete.js      LED, resistor, switches, DIP, 7-segment (draw, move, glow)
js/labs-fec.js      the experiment list (Exp 1–6 + more) with auto-setup
js/sim.js           union-find net solver, IC & FF models, conflicts
js/wiring.js        click/drag wiring, colours, undo/redo
js/instruments.js   DVM, mA meter, probe, scope, speaker
js/labs.js          legacy v1 experiments (kept for reference)
js/curriculum.js    v2.0 — 11 syllabus labs, learn content, auto-setup, tests
js/curriculum-ui.js curriculum UI — lab list, learn/build views, K-Map, scoring
js/app.js           main loop, parts panel, doctor, save/load
js/schematic.js     auto IEEE schematic + SVG download
assets/logo.png     official EBAUB CSE logo
```

## 🖼 Replacing the logo

Drop the official EBAUB logo as **`assets/logo.png`** — the header picks it up
automatically (the built-in shield is only a placeholder until then).

---

## ⚖️ Credits & licence

* Board layout, silkscreen wording and section arrangement are modelled on the
  physical **SB-700 Portable Analog/Digital Laboratory CE** trainer in the
  university lab (reference photographs supplied by the lab).
* Feature / look inspiration: the FEC DLD Virtual Lab (GPL-3.0 with additional terms) and the
  EEE Virtual Lab community projects. **All code, graphics and text in this project are original** —
  no source was copied from those sites. If you ever copy code from FEC DLD Virtual Lab, you must follow
  its licence (GPL-3.0 + additional terms: keep "Developed and maintained by Shahriar Hossen Sajid" visible,
  mark your version as modified, link https://github.com/sajid-sys/FEC-DLD-Virtual-Lab).
* © 2026 EXIM Bank Agricultural University Bangladesh — built for teaching.
  You are free to reuse it inside EBAUB courses; for outside distribution please
  keep the EBAUB credit line.

### Custom design

Experiments প্যানেলের **Custom design** বাটনে ক্লিক করলে স্বাধীনভাবে সার্কিট তৈরি করা যায়। Parts tray থেকে কম্পোনেন্ট বেছে breadboard-এ বসান, Wire মোডে সংযোগ দিন এবং পাওয়ার চালু করে আউটপুট যাচাই করুন। **Curriculum-এ ফেরো** দিয়ে ল্যাবে ফিরে যাওয়া যায়।
