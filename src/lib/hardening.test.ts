import { describe, expect, it } from 'vitest'
import { CALCULATORS, type CalculatorId } from '@/data/catalog'
import { checklistProgress, completionRollup } from '@/lib/checklistProgress'
import { actionPriority, compareFindings, rpn } from '@/lib/fmea'
import { gageGridError, numberListError, quantityLinesError, taskListError } from '@/lib/listGuard'
import { minimumFor, quantityError } from '@/lib/quantityGuard'
import { adviseProcess, makeFromProcess, processEstimate, processIdFromLabel } from '@/lib/processAdvisor'
import { criticalPath, dateAtWorkingIndex } from '@/lib/schedule'
import { sanitizePersisted } from '@/lib/storage'
import type { Dimension } from '@/lib/units'

/** One required field per calculator. The guard is what the field shows inline. */
const FIELD: Record<CalculatorId, Dimension> = {
  beam: 'length',
  section: 'length',
  stress: 'force',
  buckling: 'length',
  thermal: 'length',
  bolts: 'length',
  joint: 'force',
  spring: 'length',
  pneumatic: 'pressure',
  motor: 'length',
  bearing: 'force',
  ballscrew: 'length',
  drive: 'length',
  spur: 'length',
  train: 'angularVelocity',
  beltdrive: 'length',
  sheet: 'length',
  frequency: 'stiffness',
  fits: 'length',
  press: 'length',
  shaft: 'length',
  kt: 'length',
  weld: 'force',
  pattern: 'force',
  plate: 'length',
  hertz: 'length',
  air: 'length',
  vacuum: 'length',
  budget: 'length',
  fixture: 'length',
  locating: 'length',
  safety: 'force',
  niosh: 'length',
  balance: 'time',
  cost: 'mass',
  gage: 'dimensionless',
  finish: 'dimensionless',
  gdt: 'length',
  mohr: 'pressure',
  frame: 'length',
  fracture: 'length',
  stock: 'length',
  worksheets: 'mass',
  mechanisms: 'dimensionless',
  robot: 'mass',
  carrier: 'area',
  piping: 'length',
  cabinet: 'power',
  poka: 'dimensionless',
  cli: 'dimensionless',
  weibull: 'time',
  doe: 'dimensionless',
  smed: 'time',
  ppap: 'dimensionless',
  equation: 'length',
}

describe('every calculator field', () => {
  it('lists a validation case for every calculator', () => {
    for (const calculator of CALCULATORS) {
      expect(FIELD[calculator.id]).toBeTruthy()
    }
  })

  it.each(CALCULATORS.map((calculator) => [calculator.id, FIELD[calculator.id]] as const))(
    '%s rejects a blank, a non-number, and a mismatched unit',
    (_id, dimension) => {
      expect(quantityError('', dimension)).toMatch(/Enter a value/)
      expect(quantityError('abc', dimension)).toMatch(/not a number|Add a unit|Incompatible|Expected|Undefined symbol/)
      expect(quantityError('NaN', dimension)).toMatch(/not a number|real number|Undefined symbol/)
      if (dimension !== 'dimensionless') {
        expect(quantityError('2 kg', dimension === 'mass' ? 'length' : dimension)).toBeTruthy()
        expect(quantityError(dimension === 'mass' ? '4 mm' : '2 kg', dimension)).toMatch(/Incompatible|Expected|not a number/)
      }
      if (minimumFor(dimension) === 0) {
        expect(quantityError('-1 mm', dimension === 'length' ? 'length' : dimension)).toMatch(/at least 0|Incompatible|Expected/)
      }
    },
  )

  it('rejects a negative length and allows a negative force', () => {
    expect(quantityError('-5 mm', 'length', { label: 'Length' })).toBe('Length must be at least 0.')
    expect(quantityError('-500 N', 'force')).toBeNull()
    expect(quantityError('', 'length', { optional: true })).toBeNull()
  })
})

describe('critical path', () => {
  it('finds the long chain and the slack on a short branch', () => {
    const result = criticalPath([
      { id: 'a', name: 'Design', duration: 3, predecessorId: '' },
      { id: 'c', name: 'Fab', duration: 4, predecessorId: 'a' },
      { id: 'b', name: 'Quote', duration: 10, predecessorId: '' },
    ])
    expect(result.duration).toBe(10)
    expect(result.criticalIds).toEqual(['b'])
    expect(result.tasks.find((task) => task.id === 'a')?.slack).toBe(3)
    expect(result.tasks.find((task) => task.id === 'c')?.es).toBe(3)
  })

  it('rejects a cycle and a missing predecessor', () => {
    expect(() => criticalPath([
      { id: 'a', name: 'A', duration: 1, predecessorId: 'b' },
      { id: 'b', name: 'B', duration: 1, predecessorId: 'a' },
    ])).toThrow(/cycle/)
    expect(() => criticalPath([{ id: 'a', name: 'A', duration: 1, predecessorId: 'missing' }])).toThrow(/missing predecessor/)
  })

  it('matches the MET 352 CPM example and honors link type, lag, and a milestone', () => {
    // Howard, MET 352 CPM Example 1. Durations in hours, treated here as working-day counts.
    // Critical path A-B-D-E-G is 16. C and F have one unit of slack.
    const network = criticalPath([
      { id: 'A', name: 'Design prototype', duration: 6 },
      { id: 'B', name: 'Obtain materials', duration: 2, predecessors: [{ predecessorId: 'A', type: 'FS', lag: 0 }] },
      { id: 'C', name: 'Order parts', duration: 2, predecessors: [{ predecessorId: 'A', type: 'FS', lag: 0 }] },
      { id: 'D', name: 'Manufacture parts', duration: 3, predecessors: [{ predecessorId: 'B', type: 'FS', lag: 0 }] },
      { id: 'F', name: 'Assembly 1', duration: 2, predecessors: [{ predecessorId: 'C', type: 'FS', lag: 0 }] },
      { id: 'E', name: 'Assembly 2', duration: 4, predecessors: [{ predecessorId: 'D', type: 'FS', lag: 0 }, { predecessorId: 'F', type: 'FS', lag: 0 }] },
      { id: 'G', name: 'Final assembly', duration: 1, predecessors: [{ predecessorId: 'E', type: 'FS', lag: 0 }] },
    ])
    expect(network.duration).toBe(16)
    expect(network.criticalIds).toEqual(['A', 'B', 'D', 'E', 'G'])
    expect(network.tasks.find((task) => task.id === 'C')?.slack).toBe(1)
    expect(network.tasks.find((task) => task.id === 'F')?.es).toBe(8)
    expect(network.tasks.find((task) => task.id === 'F')?.slack).toBe(1)
    const lead = criticalPath([
      { id: 'A', name: 'A', duration: 4 },
      { id: 'B', name: 'B', duration: 3, predecessors: [{ predecessorId: 'A', type: 'SS', lag: 1 }] },
    ])
    expect(lead.tasks.find((task) => task.id === 'B')?.es).toBe(1)
    expect(lead.duration).toBe(4)
    const milestone = criticalPath([
      { id: 'A', name: 'A', duration: 5 },
      { id: 'M', name: 'Gate', duration: 0, milestone: true, predecessors: [{ predecessorId: 'A', type: 'FS', lag: 0 }] },
      { id: 'B', name: 'B', duration: 2, predecessors: [{ predecessorId: 'M', type: 'FS', lag: 0 }] },
    ])
    expect(milestone.duration).toBe(7)
    expect(milestone.tasks.find((task) => task.id === 'M')?.es).toBe(5)
    expect(milestone.criticalIds).toEqual(['A', 'M', 'B'])
  })

  it('skips weekends and optional holidays', () => {
    expect(dateAtWorkingIndex('2026-11-27', 0)).toBe('2026-11-27')
    expect(dateAtWorkingIndex('2026-11-27', 1)).toBe('2026-11-30')
    expect(dateAtWorkingIndex('2026-11-27', 1, ['2026-11-30'])).toBe('2026-12-01')
    expect(dateAtWorkingIndex('2026-11-28', 0)).toBe('2026-11-30')
  })
})

describe('process cost model', () => {
  it('spreads setup across the lot and feeds make-versus-buy', () => {
    const one = processEstimate('machine', 1)
    const ten = processEstimate('machine', 10)
    expect(one.total).toBe(225)
    expect(ten.unit).toBeCloseTo(63, 6)
    expect(ten.unit).toBeLessThan(one.unit)
    expect(one.rate.toleranceTightMm).toBe(0.02)
    expect(one.rate.finishFineUm).toBe(1.6)
    expect(processIdFromLabel('CNC mill')).toBe('machine')
    const choice = makeFromProcess('turn', 4, 200)
    expect(choice.make).toBeCloseTo((90 + 4 * 28) / 4, 6)
    expect(choice.cheaper).toBe('make')
    expect(makeFromProcess('print', 1, 10).cheaper).toBe('buy')
  })
})

describe('checklist, completion, process scores, and RPN bounds', () => {
  it('persists checklist math and rolls it up with to-dos', () => {
    const progress = checklistProgress([
      { mark: 'pass' },
      { mark: 'na' },
      { mark: 'fail' },
      { mark: 'open' },
    ])
    expect(progress.closed).toBe(2)
    expect(progress.failed).toBe(1)
    expect(progress.percent).toBe(50)
    expect(completionRollup(100, 50)).toBe(75)
    const saved = sanitizePersisted({
      projects: [{ id: 'p', name: 'Nest' }],
      checks: [{ id: 'c', projectId: 'p', listId: 'safety', itemId: 'pinch', mark: 'pass', note: 'guarded' }],
      gantt: [{ id: 'g', projectId: 'p', name: 'Fab', start: '2026-11-01', end: '2026-11-08', predecessorId: 'design' }],
    })
    expect(saved?.checks[0]?.mark).toBe('pass')
    expect(saved?.checks[0]?.note).toBe('guarded')
    expect(saved?.gantt[0]?.predecessorId).toBe('design')
  })

  it('scores the process advisor the same way twice', () => {
    const input = { material: 'steel' as const, quantity: 2, toleranceMm: 0.02, geometry: 'rotational' as const, duty: 'tooling' as const }
    const first = adviseProcess(input)
    const second = adviseProcess(input)
    expect(first.map((row) => [row.id, row.score])).toEqual(second.map((row) => [row.id, row.score]))
    expect(first[0]?.id).toBe('turn')
    expect(first[0]?.score).toBeGreaterThan(first.find((row) => row.id === 'print')?.score ?? 0)
    expect(() => adviseProcess({ ...input, quantity: -1 })).toThrow(/at least 1/)
    expect(() => adviseProcess({ ...input, toleranceMm: Number.NaN })).toThrow(/real number/)
  })

  it('keeps RPN inside 1 to 10 and the AIAG-VDA 2019 action priority table', () => {
    expect(rpn(9, 8, 4)).toBe(288)
    expect(rpn(1, 1, 1)).toBe(1)
    expect(rpn(10, 10, 10)).toBe(1000)
    // Table AP, DFMEA and PFMEA. Band corners, not a sample of one row.
    expect(actionPriority(9, 8, 4)).toBe('H')
    expect(actionPriority(10, 6, 7)).toBe('H')
    expect(actionPriority(9, 4, 1)).toBe('M')
    expect(actionPriority(9, 2, 7)).toBe('H')
    expect(actionPriority(9, 2, 2)).toBe('L')
    expect(actionPriority(9, 1, 1)).toBe('L')
    expect(actionPriority(7, 8, 1)).toBe('H')
    expect(actionPriority(7, 6, 1)).toBe('M')
    expect(actionPriority(7, 4, 2)).toBe('M')
    expect(actionPriority(8, 2, 7)).toBe('M')
    expect(actionPriority(4, 8, 7)).toBe('H')
    expect(actionPriority(4, 8, 2)).toBe('M')
    expect(actionPriority(6, 6, 1)).toBe('L')
    expect(actionPriority(2, 8, 7)).toBe('M')
    expect(actionPriority(2, 8, 2)).toBe('L')
    expect(actionPriority(2, 2, 2)).toBe('L')
    expect(actionPriority(1, 10, 10)).toBe('L')
    expect(() => rpn(0, 1, 1)).toThrow(/at least 1/)
    expect(() => actionPriority(11, 1, 1)).toThrow(/at most 10/)
    expect(() => rpn(Number.NaN, 1, 1)).toThrow(/real number/)
    const ranked = [
      { severity: 2, occurrence: 2, detection: 2 },
      { severity: 9, occurrence: 8, detection: 4 },
      { severity: 8, occurrence: 8, detection: 8 },
    ].sort(compareFindings)
    expect(ranked.map((row) => rpn(row.severity, row.occurrence, row.detection))).toEqual([512, 288, 8])
    expect(actionPriority(ranked[2].severity, ranked[2].occurrence, ranked[2].detection)).toBe('L')
  })
})

describe('list fields', () => {
  it('rejects blank, junk, and negative readings before a calculator runs', () => {
    expect(numberListError('', 'Low reading')).toMatch(/at least one/)
    expect(numberListError('1, no', 'Low reading')).toMatch(/not a number/)
    expect(numberListError('1, NaN', 'Low reading')).toMatch(/not a number/)
    expect(numberListError('-2', 'Internal minutes', { min: 0 })).toMatch(/at least 0/)
    expect(numberListError('1, 3', 'Low reading')).toBeNull()
    expect(quantityLinesError('', 'area', 'Cable area')).toMatch(/at least one/)
    expect(quantityLinesError('120 mm^2\nabc', 'area', 'Cable area')).toBeTruthy()
    expect(quantityLinesError('120 mm^2\n80 mm^2', 'area', 'Cable area')).toBeNull()
    expect(taskListError('')).toMatch(/at least one/)
    expect(taskListError('load nope')).toMatch(/name and a time/)
    expect(taskListError('load -4')).toMatch(/at least 0/)
    expect(taskListError('load 10\ncheck 8 nva')).toBeNull()
    expect(gageGridError('1, 1')).toMatch(/2 or 3 operators/)
    expect(gageGridError('1, 1.1\n2, 2.1\n\n1.2, 1.3\n2.2, 2.3')).toBeNull()
    expect(gageGridError('1, nope\n2, 2\n\n1, 1\n2, 2')).toMatch(/not a number/)
  })
})
