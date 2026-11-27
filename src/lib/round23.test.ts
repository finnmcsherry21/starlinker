import { describe, expect, it } from 'vitest'
import { CALCULATORS } from '@/data/catalog'
import { CALCULATOR_VIEWS } from '@/modules/calculators/registry'
import { torqueFromPreload, THREADS, GRADES, nominalMeters, tensileStressArea } from '@/lib/bolts'
import { spurGear } from '@/lib/machine/gear'
import { leaves, evaluate, leafText } from '@/lib/worked/expr'
import { buildWorkedReport, calculatorReportIds, orientalMotorReport } from '@/lib/worked/builders'
import { searchBench } from '@/lib/search'

describe('worked reports', () => {
  it('covers every calculator in the registry', () => {
    const ids = new Set(calculatorReportIds())
    for (const id of Object.keys(CALCULATOR_VIEWS)) expect(ids.has(id as never), id).toBe(true)
    for (const calculator of CALCULATORS) expect(ids.has(calculator.id), calculator.id).toBe(true)
  })

  it('substitutes values that recompute the answer and carry units', () => {
    for (const id of calculatorReportIds()) {
      let report
      try {
        report = buildWorkedReport(id, {})
      } catch (error) {
        throw new Error(`${id}: ${error instanceof Error ? error.message : 'failed'}`)
      }
      expect(report.steps.length, id).toBeGreaterThan(0)
      expect(report.assumptions.length, id).toBeGreaterThan(0)
      expect(report.references.length, id).toBeGreaterThan(0)
      expect(report.rationale.length, id).toBeGreaterThan(20)
      const answer = report.steps.find((step) => step.highlight)
      expect(answer, id).toBeTruthy()
      expect(answer?.unit.trim().length, id).toBeGreaterThan(0)
      for (const step of report.steps) {
        expect(step.unit.trim().length, `${id} ${step.name}`).toBeGreaterThan(0)
        expect(step.substituted, `${id} ${step.name}`).toContain(step.symbol.split('_')[0] || step.symbol)
        expect(evaluate(step.expr), `${id} ${step.name}`).toBeCloseTo(step.value, 6)
        for (const leaf of leaves(step.expr)) {
          expect(step.substituted, `${id} ${step.name} ${leaf.v}`).toContain(leafText(leaf.v))
          if (leaf.u && leaf.u !== '1') expect(step.substituted, `${id} ${leaf.u}`).toContain(leaf.u)
        }
      }
    }
  })
})

describe('worked report snapshots', () => {
  it('shows the M8 bolt torque as K times preload times diameter', () => {
    const report = buildWorkedReport('bolts', {})
    const torque = report.steps.find((step) => step.name === 'Installation torque')
    const thread = THREADS.find((entry) => entry.id === 'm8')
    const grade = GRADES.find((entry) => entry.id === '10.9')
    expect(thread && grade).toBeTruthy()
    if (!thread || !grade) return
    const diameter = nominalMeters(thread)
    const preload = 0.75 * grade.proof(diameter) * tensileStressArea(thread)
    const expected = torqueFromPreload(preload, 0.2, diameter)
    expect(torque?.value).toBeCloseTo(expected, 6)
    expect(torque?.substituted).toContain('0.2')
    expect(torque?.substituted).toContain('N')
    expect(torque?.substituted).toContain('m')
    expect(torque?.unit).toBe('N·m')
    expect(report.references.join(' ')).toMatch(/Shigley/)
  })

  it('reproduces Shigley 14-1 bending stress from the substituted Lewis equation', () => {
    const report = buildWorkedReport('spur', {})
    const stress = report.steps.find((step) => step.name === 'Bending stress')
    const computed = spurGear({
      pinionTeeth: 16,
      gearTeeth: 50,
      module: 0.003175,
      pressureAngle: (20 * Math.PI) / 180,
      face: 0.0381,
      speed: (1200 * 2 * Math.PI) / 60,
      power: 5174,
      torque: null,
      finish: 'cut',
      pinionModulus: 206.8e9,
      pinionPoisson: 0.292,
      gearModulus: 100e9,
      gearPoisson: 0.211,
      bendingAllowable: 68.95e6,
      contactAllowable: 578e6,
    })
    expect(stress?.value).toBeCloseTo(computed.bendingStress, 4)
    expect(stress?.substituted).toContain('N')
    expect(stress?.unit).toBe('Pa')
    expect(computed.bendingFactor).toBeCloseTo(1, 1)
  })

  it('reproduces the Oriental Motor 0.85 N·m peak and 0.24 N·m RMS', () => {
    const report = orientalMotorReport()
    const peak = report.steps.find((step) => step.name === 'Accel torque')
    const rms = report.steps.find((step) => step.name === 'RMS torque')
    expect(peak?.value).toBeCloseTo(0.85, 2)
    expect(rms?.value).toBeCloseTo(0.24, 2)
    expect(rms?.substituted).toContain('N·m')
    expect(rms?.unit).toBe('N·m')
    expect(report.references.join(' ')).toMatch(/Oriental Motor/)
  })
})

describe('belt and chain search still lands', () => {
  it('finds the belt page', () => {
    for (const query of ['timing belt', 'roller chain', 'v-belt', 'htd', 'gt2']) {
      expect(searchBench(query).some((hit) => hit.id === 'beltdrive'), query).toBe(true)
    }
  })
})
