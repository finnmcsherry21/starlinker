export type ChecklistTemplate = {
  id: string
  title: string
  intent: string
  items: { id: string; text: string }[]
}

export const CHECKLISTS: ChecklistTemplate[] = [
  {
    id: 'safety',
    title: 'Station safety',
    intent: 'What can hurt someone on the first day it runs.',
    items: [
      { id: 'pinch', text: 'Pinch points and draw-in points are guarded, or they stay outside the reach envelope.' },
      { id: 'estop', text: 'E-stop cuts motion and air in a way you can trace. Reset does not restart motion.' },
      { id: 'energy', text: 'Air and electrical energy can be dumped and locked out before a tool change.' },
      { id: 'mass', text: 'Anything a person lifts is under a weight you are willing to own, or it has a lift point.' },
      { id: 'fail', text: 'A lost air supply or a lost sensor fails to a safe, stopped state.' },
    ],
  },
  {
    id: 'structure',
    title: 'Structure and fasteners',
    intent: 'The tool stays where you put it, including after a crash and a temperature swing.',
    items: [
      { id: 'stiff', text: 'The locating stack is checked for deflection, not only for yield. L/500 is the starting bar unless the process needs tighter.' },
      { id: 'bolt', text: 'Bolt size, preload, and thread engagement are written down, including aluminum threads.' },
      { id: 'datum', text: 'Datums are machined after weld, or the design does not pretend a weldment is a jig bore.' },
      { id: 'thermal', text: 'Dissimilar materials that are fastened together have a place to grow, or the stress is checked.' },
      { id: 'wear', text: 'Wear surfaces are replaceable. The expensive part is not the wear part.' },
    ],
  },
  {
    id: 'motion',
    title: 'Motion and air',
    intent: 'The cycle meets takt with a motor and a cylinder you could actually buy.',
    items: [
      { id: 'takt', text: 'Station cycle time, including settle, is at or under takt with the demand you used.' },
      { id: 'motor', text: 'Peak torque, RMS torque, and reflected inertia are checked against a real motor, not a guess.' },
      { id: 'air', text: 'Cylinder bore is sized on the retract stroke too, at the pressure the cell actually has.' },
      { id: 'stop', text: 'Hard stops and sensors agree. The stop is not the sensor.' },
      { id: 'manual', text: 'A person can clear a jam without taking the station apart.' },
    ],
  },
  {
    id: 'poka',
    title: 'Poka-yoke',
    intent: 'The wrong part, the wrong way up, or a missed step should be hard to do.',
    items: [
      { id: 'orient', text: 'The part only sits one way. A symmetric outline gets a pin, a notch, or a sensor before it is trusted.' },
      { id: 'present', text: 'A missing part is caught before the next station, not after the machine has closed.' },
      { id: 'sequence', text: 'A clamp or a weld cannot start until the locators say the part is home.' },
      { id: 'count', text: 'Fasteners and clips are counted, or the station cannot release the part.' },
      { id: 'sensor', text: 'A sensor is the backup for a mechanical mistake, not the only thing standing in the way.' },
    ],
  },
  {
    id: 'buyoff',
    title: 'Documentation and buyoff',
    intent: 'The next person can build, run, and change the tool without calling you.',
    items: [
      { id: 'bom', text: 'BOM has part numbers, make or buy, and a cost that adds up.' },
      { id: 'stack', text: 'The locating stack is written as worst case and RSS, with the dominant contributor named.' },
      { id: 'fmea', text: 'High action-priority findings have an owner and an open or closed action.' },
      { id: 'rev', text: 'The report title block has a revision, an author, and a date.' },
      { id: 'spare', text: 'The spare list is the wear items and the long-lead bought parts, not the whole BOM.' },
    ],
  },
]

export type CheckMark = 'open' | 'pass' | 'fail' | 'na'
