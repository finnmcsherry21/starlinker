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

## What v1 does

- **Equations.** Searchable library of core mechanical formulas, rendered with KaTeX, with symbols, units, assumptions, and a link into a calculator.
- **Materials.** Aluminum, steel, stainless, titanium, polymers, and G10/FR-4, with modulus, shear modulus, Poisson's ratio, yield, ultimate, density, CTE, and conductivity. Sort, filter, compare three, and send one into the calculators. Sources and the limits of the numbers are on each row.
- **Calculators.** Beam deflection and stress with a moment and deflection plot. Section properties for rectangle, round, tube, rectangular tube, I-beam, and published 80/20, item, and Bosch extrusion profiles. Combined stress with von Mises. Euler and Johnson buckling. Thermal growth, locked bars, and two-material mismatch. Bolt torque, preload, and a first-order thread engagement check. Compression spring rate and Wahl stress. Pneumatic cylinder force and a standard bore. Motor sizing for a screw, belt, or rotary axis, including RMS torque and a stepper-versus-servo read.
- **Units.** Free-form expressions with dimensional checks. Inputs accept `mm`, `in`, `N`, `lbf`, `MPa`, `psi`, `ksi`, `rpm`, and the rest of the usual shop set.
- **Projects.** Name, author, revision, notes, saved calculations, and clone.
- **BOM.** Quantity, unit cost, mass, material, process, make/buy, vendor, part number, totals, CSV import and export.
- **Stack-up.** One-direction worst case and RSS, with the dominant contributor named.
- **Process advisor.** Ranks extrusion, machining, turning, weldment, sheet, polymer, and print from material, quantity, tolerance, and geometry. Guidance, not a quote.
- **PFMEA and risks.** Severity, occurrence, detection, RPN, a screening action priority, and a separate risk register.
- **Tracker.** To-dos, a revisit list, percent complete that stays under 100 while a high finding is open, and a simple Gantt.
- **Takt / OEE.** Available time, demand, availability, performance, quality, and whether the cycle fits takt.
- **Design review.** Safety, structure, motion, and buyoff checklists.
- **Report.** Choose sections, preview the HTML, and download Markdown, HTML, or PDF with a title block.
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

These are not MMPDS allowables, not a joint design code, and not a substitute for a mill cert. Polymer yields are short-term and dry. G10 is anisotropic. Bolt thread shear uses a first-order half-cylinder area, not an ASME B1.1 tolerance stack. The motor recommendation is a heuristic, not a catalog selection.

## Tests

`npm test` checks the calculation functions against textbook formulas and worked numbers: beam appendix cases, Roark square-bar torsion, Euler and Johnson columns, Shigley torque-preload and tensile stress area, Wahl factor, thin-wall pressure, gear ratio, and natural frequency. A second file checks that every equation either evaluates its own default inputs or opens a calculator that exists.

## Not in this version

CAD, NX, and automatic drawings stay out until the written record is the thing you trust. A future importer should start from a neutral JSON of area, inertia, and mass, and it should say what it read.
