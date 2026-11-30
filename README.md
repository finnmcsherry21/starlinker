# starlinker

**Live site:** [finnmcsherry21.github.io/starlinker](https://finnmcsherry21.github.io/starlinker/)

Helpful page: a production machine-design toolkit.

# Bench

Personal engineering notebook for production equipment: fixtures, tooling, automation, and test stations. Calculations, a project record, and a local work library. No account and no company data.

Everything runs in the browser. The notebook is in `localStorage`. Library files are in IndexedDB. Export a zip when you want a backup.

## Run

```bash
npm install
npm test
npm run dev
```

The dev server is [http://127.0.0.1:4317](http://127.0.0.1:4317).

```bash
npm run build
npm run preview
```

`dist/` is a static site. The router uses the URL hash, so it works on any static host.

One self-contained file, for a machine with no server and no network:

```bash
npm run build:single
```

That writes `dist-single/index.html`. Double-click it. JavaScript, CSS, and fonts are inlined. Calculations, the notebook, and the work library stay in the browser.

## What it does

- **Equations.** Searchable library of core mechanical formulas, rendered with KaTeX, with symbols, units, assumptions, and a link into a calculator.
- **Materials.** Aluminum, steel, stainless, titanium, polymers, and G10/FR-4, with modulus, shear modulus, Poisson's ratio, yield, ultimate, density, CTE, and conductivity. Sort, filter, compare three, and send one into the calculators. Sources and the limits of the numbers are on each row.
- **Calculators.** Beam, section, combined stress, Mohr’s circle, a beam-element frame check, crack growth, stock tube, buckling, and thermal growth. Bolts, a bolted joint (pattern, cone stiffness, preload scatter, separation, slip, and fatigue), a bolt pattern, tap drill, springs, cylinder force, and air consumption. Motor sizing. Bearing and rail L10, ballscrew speed, DN, buckling, and life. ISO 286 fits and ISO 2768. Press fits. Shaft fatigue and keys. Stress concentration. Fillet welds and adhesive shear. Plates and Hertz contact. Vacuum grip. Error budget, 3-2-1 locating, diamond pins, and clamps. Safety triage (ISO 13849 risk graph and a lifting lug). NIOSH lift. Line balance. Belt and gear. Make-versus-buy at rates you edit. Gage R&R. Natural frequency. Finish bands and a GD&T reminder. Arm, index, and turntable worksheets, robot payload, cable-carrier fill, air-line drop, cabinet heat, poka-yoke, a two-task lift, Weibull, a two-level effect, changeover time, and a PPAP contents list. The stack accepts a different plus and minus. Each calculator has instructions, a source, and a validation note, and a calculation report that shows the equation, the same equation with the inputs substituted, and the answer with units. Belt and chain sizing covers timing belts, V-belts, and roller chain. Suppliers is a public-catalog guide with an editorial quality and price read you can override on the project. Pass, short, and fail use a limit written on the badge.
- **Units.** Free-form expressions with dimensional checks. Inputs accept `mm`, `in`, `N`, `lbf`, `MPa`, `psi`, `ksi`, `rpm`, and the rest of the usual shop set.
- **Projects.** Name, author, revision, notes, saved calculations, and clone.
- **BOM.** Quantity, unit cost, mass, material, process, make/buy, vendor, part number, totals, CSV import and export.
- **Stack-up.** One-direction worst case and RSS, with the dominant contributor, the variance share, and a seeded Monte Carlo draw. RSS is not allowed to govern unless a linked Cpk study meets the capability the stack assumes.
- **Process advisor.** Ranks extrusion, machining, turning, weldment, sheet, polymer, and print from material, quantity, tolerance, and geometry. Each row has a screening setup-plus-per-part cost and a typical tolerance and finish band. Guidance, not a quote.
- **PFMEA and risks.** Severity, occurrence, detection, RPN, and the AIAG-VDA 2019 action-priority table for DFMEA and PFMEA. A control-plan line can link to a stack and a Cpk study. Risks that are not failure modes stay in the register.
- **Tracker.** To-dos, a revisit list, percent complete that stays under 100 while a high finding is open, and a working-day schedule with several predecessors, FS/SS/FF/SF links, lag, and milestones.
- **Takt / OEE.** Available time, demand, availability, performance, quality, and whether the cycle fits takt.
- **Capability.** Paste measurements. Cp, Cpk, and Cpm, with the sample size and normality caveats from the NIST handbook. Default pass is Cpk 1.33.
- **Buyoff.** Characteristic, spec, as-built, gauge, and pass or fail.
- **Design review.** Safety, structure, motion, poka-yoke, and buyoff checklists.
- **Report.** The design-review packet. Choose sections, preview the HTML, and download Markdown, HTML, or PDF. Excel exports the stack with live formulas and a Prepared / Checked / Approved block. The sign-off block is on every packet. Bolted joints saved to the work library can be included.
- **Work library.** Notes, machine records, templates, and files (PDF, images, CSV, spreadsheets). Search and filter. Start a new project from a saved template. Zip backup of the notebook and the files.

CAD import and automatic drawings are not in this version.

Safety factors are colored. Pass means the factor is at or above the target you set. Short means it is within 10% under that target. Fail means it is further under.

## How a calculator is added

1. Put the math in `src/lib` as a pure function in SI units, and add a textbook check in `src/lib/engineering.test.ts`.
2. Add an id to `src/data/catalog.ts`.
3. Build the screen and register it in `src/modules/calculators/registry.tsx`. TypeScript fails the build if the id has no view.
4. Optional: add a card in `src/data/equations.ts` with `rich: { id }` so the reference opens that tool.

Inputs are strings with units. `parseToSi` is the only place a string becomes a number. Do not do unit math inside a formula function.

## Data, and what it is not

Material rows are typical published room-temperature values (ASM Handbook class, ASTM minimums where noted, and producer datasheets such as Victrex 450G). Extrusion geometry is copied from 80/20, item, and Bosch Rexroth product data, with the source on each profile. Yield on an 80/20 page is not used as the material yield.

These are not MMPDS allowables, not a certified joint design, and not a substitute for a mill cert. The bolted joint is a Shigley / VDI 2230 / NASA-STD-5020 screen: elastic shear, a 30° cone, and a Goodman line. Preload scatter is one model at a time, a nut-factor range or VDI 2230 α_A, because α_A already includes friction scatter. A temperature sweep uses thickness-weighted member expansion against the bolt, restored by the series spring. Separation and slip use the lowest preload on that range. Bolt stress uses the highest. It is not a VDI 2230 compliance calculation and not a flange-prying model. The GD&T page draws a feature control frame and the floating and fixed fastener formulas. It is not the text of ASME Y14.5. Locator geometry checks that three primary points form a triangle and that the two secondary points are spaced. It is not a fixture drawing. Polymer yields are short-term and dry. G10 is anisotropic. Bolt thread shear uses a first-order half-cylinder area, not an ASME B1.1 tolerance stack. The motor recommendation is a heuristic, not a catalog selection. Bearing, ballscrew, vacuum, and safety results are first passes: the part number and the certified performance level come from SKF, THK, SMC, Festo, or SISTEMA. Hardness is not converted; use ASTM E140. The ISO 13849 letter is a risk-graph triage, not a certification. The lifting lug is not a below-the-hook design.

## Tests

`npm test` checks the calculation functions against textbook formulas and worked numbers, and it checks that each Solve for option recovers the input it started from. The covered formulas include: beam appendix cases, Roark square-bar torsion, Euler and Johnson columns, Shigley torque-preload and tensile stress area, Wahl factor, thin-wall pressure, gear ratio, natural frequency, the Krulikowski floating and fixed fastener position (0.266 in hole, 0.250 in fastener), Shigley Problem 7-1 (27.27 mm), Problem 11-1 (C10 24.3 kN, 02-35 mm), and the tutorial 4-17 shrink fit (11,250 psi). A second file checks that every equation either evaluates its own default inputs or opens a calculator that exists.

## Not in this version

CAD, NX, and automatic drawings stay out until the written record is the thing you trust. A future importer should start from a neutral JSON of area, inertia, and mass, and it should say what it read.
