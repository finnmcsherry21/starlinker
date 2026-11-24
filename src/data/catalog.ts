export const CALCULATORS = [
  {
    id: 'beam',
    group: 'Structures',
    title: 'Beam deflection & stress',
    summary: 'Cantilever, simple, and fixed beams, with the moment and deflection plotted.',
    hidden: false,
  },
  {
    id: 'section',
    group: 'Structures',
    title: 'Section properties',
    summary: 'Area, inertia, and torsion for bar, tube, I-beam, and published extrusion profiles.',
    hidden: false,
  },
  {
    id: 'stress',
    group: 'Structures',
    title: 'Combined stress',
    summary: 'Axial, bending, and torsion, then von Mises against yield.',
    hidden: false,
  },
  {
    id: 'buckling',
    group: 'Structures',
    title: 'Column buckling',
    summary: 'Euler when the column is slender, Johnson when it is not.',
    hidden: false,
  },
  {
    id: 'thermal',
    group: 'Structures',
    title: 'Thermal growth',
    summary: 'Free expansion, a locked bar, and two materials forced to the same length.',
    hidden: false,
  },
  {
    id: 'bolts',
    group: 'Hardware',
    title: 'Bolts & threads',
    summary: 'Torque, preload, proof load, and a first-order thread engagement check.',
    hidden: false,
  },
  {
    id: 'spring',
    group: 'Hardware',
    title: 'Compression spring',
    summary: 'Rate and Wahl shear for a static compression spring.',
    hidden: false,
  },
  {
    id: 'pneumatic',
    group: 'Hardware',
    title: 'Pneumatic cylinder',
    summary: 'Extend and retract force, and the smallest standard bore that clears the load.',
    hidden: false,
  },
  {
    id: 'motor',
    group: 'Motion',
    title: 'Motor sizing',
    summary: 'Reflected inertia, load torque, RMS torque, and a stepper-versus-servo read.',
    hidden: false,
  },
  {
    id: 'bearing',
    group: 'Motion',
    title: 'Bearing and rail life',
    summary: 'ISO 281 and ISO 14728 L10, a first-pass block load, and a static factor. The part number stays in SKF or THK.',
    hidden: false,
  },
  {
    id: 'ballscrew',
    group: 'Motion',
    title: 'Ballscrew speed and life',
    summary: 'Critical speed, DN, Euler buckling, stiffness, and L10. THK λ2 already includes the 0.8 factor.',
    hidden: false,
  },
  {
    id: 'drive',
    group: 'Motion',
    title: 'Belt and gear',
    summary: 'Open-belt length and wrap, a gear ratio, and design power against a catalog rating you enter.',
    hidden: false,
  },
  {
    id: 'frequency',
    group: 'Motion',
    title: 'Natural frequency',
    summary: 'A spring-mass, a tip-loaded cantilever, or a beam, checked against the forcing frequency.',
    hidden: false,
  },
  {
    id: 'fits',
    group: 'Fits',
    title: 'ISO fits',
    summary: 'H hole and f, g, h, k, or p shaft limits, plus an ISO 2768 linear tolerance.',
    hidden: false,
  },
  {
    id: 'press',
    group: 'Fits',
    title: 'Press fit',
    summary: 'Contact pressure, hub hoop, torque and axial capacity, and the temperature to assemble it.',
    hidden: false,
  },
  {
    id: 'shaft',
    group: 'Machine elements',
    title: 'Shaft and key',
    summary: 'Bending plus torsion, von Mises, Goodman, Gerber, ASME-elliptic, and a square key.',
    hidden: false,
  },
  {
    id: 'kt',
    group: 'Machine elements',
    title: 'Stress concentration',
    summary: 'Kt for a hole, an ellipse, a shoulder, a groove, or a keyseat, then Kf from the Neuber constant.',
    hidden: false,
  },
  {
    id: 'weld',
    group: 'Machine elements',
    title: 'Weld and adhesive',
    summary: 'Equal-leg fillet throat and a two-weld bracket, plus average shear in a lap joint.',
    hidden: false,
  },
  {
    id: 'pattern',
    group: 'Machine elements',
    title: 'Bolt pattern and tap drill',
    summary: 'Eccentric load on a rectangular pattern, and a metric tap drill.',
    hidden: false,
  },
  {
    id: 'plate',
    group: 'Structures',
    title: 'Rectangular plate',
    summary: 'Simply supported plate under uniform pressure, using published ν = 0.3 coefficients.',
    hidden: false,
  },
  {
    id: 'hertz',
    group: 'Structures',
    title: 'Hertz contact',
    summary: 'Two spheres, or a sphere on a flat. Peak pressure against the contact stress you allow.',
    hidden: false,
  },
  {
    id: 'air',
    group: 'Hardware',
    title: 'Air consumption',
    summary: 'Free air for a single- or double-acting cylinder, and how many cycles a compressor budget allows.',
    hidden: false,
  },
  {
    id: 'vacuum',
    group: 'Hardware',
    title: 'Vacuum grip',
    summary: 'Cup force from differential pressure, then cups or diameter for a lift or a side grip.',
    hidden: false,
  },
  {
    id: 'budget',
    group: 'Fixtures',
    title: 'Error budget',
    summary: 'Length terms and Abbe angle-times-offset, as a worst case and as RSS.',
    hidden: false,
  },
  {
    id: 'fixture',
    group: 'Fixtures',
    title: 'Locating and clamp',
    summary: '3-2-1, a diamond pin, a 90° vee load, and clamp force against the process.',
    hidden: false,
  },
  {
    id: 'safety',
    group: 'Safety',
    title: 'Safety triage',
    summary: 'ISO 13849 risk-graph PLr and a lifting-lug first pass. Not a certification.',
    hidden: false,
  },
  {
    id: 'niosh',
    group: 'Safety',
    title: 'NIOSH lift',
    summary: 'Revised lifting equation. Pass is a lifting index of 1 or below.',
    hidden: false,
  },
  {
    id: 'balance',
    group: 'Quality',
    title: 'Line balance',
    summary: 'Task times against takt, station count, and balance efficiency.',
    hidden: false,
  },
  {
    id: 'cost',
    group: 'Quality',
    title: 'Make or buy',
    summary: 'Material and shop time at rates you edit, compared with a purchase price.',
    hidden: false,
  },
  {
    id: 'gage',
    group: 'Quality',
    title: 'Gage R&R',
    summary: 'Average-and-range study. 10% of tolerance passes. 30% is the outer limit.',
    hidden: false,
  },
  {
    id: 'finish',
    group: 'Reference',
    title: 'Finish and hardness',
    summary: 'Typical Ra bands, and a reminder to look hardness conversions up in ASTM E140.',
    hidden: false,
  },
  {
    id: 'gdt',
    group: 'Reference',
    title: 'GD&T notes',
    summary: 'A short reminder of the controls, plus the MMC bonus on a hole or a pin.',
    hidden: false,
  },
  {
    id: 'equation',
    group: 'Reference',
    title: 'Formula',
    summary: 'Evaluate one equation from the reference with unit-aware inputs.',
    hidden: true,
  },
] as const

export type CalculatorId = (typeof CALCULATORS)[number]['id']

export function calculatorMeta(id: string) {
  return CALCULATORS.find((entry) => entry.id === id) ?? null
}

export type RoadmapItem = {
  id: string
  title: string
  promise: string
  points: string[]
  why: string
}

export const ROADMAP: RoadmapItem[] = [
  {
    id: 'bom',
    title: 'BOM & cost',
    promise: 'What the station costs to build, in purchased parts, stock, and shop hours, against a number you are willing to spend.',
    points: [
      'A hardware library for extrusion, fasteners, sensors, and cylinders, with public catalog prices or a price file you import.',
      'Machined-part cost from stock size, a removal allowance, and a shop rate. No hidden rate card.',
      'Roll-up by station, subassembly, and made versus bought.',
    ],
    why: 'Cost is a design requirement on a production tool, same as deflection. It waits until the calculators can name the parts they sized.',
  },
  {
    id: 'stackup',
    title: 'Tolerance stack',
    promise: 'Worst-case and RSS stacks for a locating nest, with the contributor that actually eats the tolerance called out.',
    points: [
      'Vector stack along one direction, datums named, not a screenshot of a drawing.',
      'Worst case for a hard stop, RSS when the contributors are independent.',
      'A process-capability note so a ±0.05 mm milled face is not treated like a ground one.',
    ],
    why: 'A stack that is not tied to the same project as the beam and the bolt is just another spreadsheet. The project file comes first.',
  },
  {
    id: 'process',
    title: 'Process selection',
    promise: 'Pick extrusion, weldment, plate, machined billet, or print for a bracket from the tolerance, the load, and how many you will make.',
    points: [
      'A short decision from stiffness, strength, tolerance, quantity, and lead time.',
      'The time that matters is the time to build the tool, not the product takt, unless the tool is in the cycle.',
      'Links back to the section and cost tabs instead of a generic materials essay.',
    ],
    why: 'The choice is only useful once section properties and a cost model can reject a bad option with a number.',
  },
  {
    id: 'fmea',
    title: 'FMEA',
    promise: 'Design and process FMEA for a station: how it fails, what that does to quality and takt, and which calc is supposed to prevent it.',
    points: [
      'Severity, occurrence, detection, and the action, stored on the project.',
      'A failure mode can point at the beam, bolt, or motor calc that sizes the part.',
      'No corporate FMEA template. The columns stay few enough to finish.',
    ],
    why: 'An FMEA written before the loads exist is fiction. The loads live in v1.',
  },
  {
    id: 'risks',
    title: 'Risks',
    promise: 'The open items that are not failure modes: unknown load, long-lead cylinder, a safety review that has not happened.',
    points: [
      'Owner, status, and the decision that closes it.',
      'Separate from FMEA so a procurement risk does not get a fake RPN.',
    ],
    why: 'It is a list with discipline, and it should share the project file rather than ship as an empty board.',
  },
  {
    id: 'todos',
    title: 'To-dos',
    promise: 'The build list for the station, grouped by subsystem, checkable, and tied to the open risks.',
    points: [
      'Design, buy, machine, assemble, debug, buyoff.',
      'A done item can require the linked calc to have a passing safety factor.',
    ],
    why: 'Checkboxes are easy. Making them mean the tool is actually ready is the part worth building.',
  },
  {
    id: 'schedule',
    title: 'Schedule',
    promise: 'A single Gantt from design through buyoff. Dates, dependencies, and the long-lead parts visible.',
    points: [
      'Bars for design, fab, assemble, debug, and buyoff.',
      'No second project-management product. Export if a real schedule system needs it.',
    ],
    why: 'A Gantt with no tasks is a decoration. The to-do list is the task source.',
  },
  {
    id: 'completion',
    title: 'Completion',
    promise: 'A percent-complete that cannot go green while a safety-related risk or a failing calc is still open.',
    points: [
      'Weighted from to-dos and schedule, with a manual hold.',
      'The hold is the point. A painted bar should not hide an open pinch hazard or an unfinished debug.',
    ],
    why: 'Percent complete is a report of the other modules. It is last on purpose.',
  },
]
