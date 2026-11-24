import { CALCULATORS, type CalculatorId } from '@/data/catalog'
import { EQUATIONS } from '@/data/equations'
import { BEAM_CASES } from '@/lib/beams'
import { parseToSi } from '@/lib/units'
import { describe, expect, it } from 'vitest'

const calculatorIds = new Set<string>(CALCULATORS.map((entry) => entry.id))

describe('equation library', () => {
  it('every card opens a real calculator or evaluates its own defaults', () => {
    expect(EQUATIONS.length).toBeGreaterThan(30)
    for (const equation of EQUATIONS) {
      if (equation.rich) {
        expect(calculatorIds.has(equation.rich.id)).toBe(true)
      }
      if (!equation.generic && !equation.rich) {
        throw new Error(`${equation.id} has no calculator`)
      }
      if (!equation.generic) continue
      const inputs: Record<string, number> = {}
      for (const field of equation.generic.inputs) {
        inputs[field.id] = parseToSi(field.defaultValue, field.dimension).si
      }
      const outputs = equation.generic.solve(inputs)
      for (const output of equation.generic.outputs) {
        const value = outputs[output.id]
        expect(Number.isFinite(value), `${equation.id}.${output.id}`).toBe(true)
      }
      equation.generic.advise?.(inputs, outputs)
    }
  })

  it('beam links name a real case', () => {
    const cases = new Set<string>(BEAM_CASES.map((entry) => entry.id))
    for (const equation of EQUATIONS) {
      const beamCase = equation.rich?.params?.case
      if (equation.rich?.id === ('beam' satisfies CalculatorId) && beamCase) {
        expect(cases.has(beamCase), equation.id).toBe(true)
      }
    }
  })
})
