import { describe, expect, it } from 'vitest'
import { convertExpression, evaluateExpression, parseToSi, safeEvaluate } from '@/lib/units'

describe('units', () => {
  it('adds inches and millimetres and rejects a mismatched sum', () => {
    expect(parseToSi('1 in + 25.4 mm', 'length').si).toBeCloseTo(0.0508, 10)
    expect(parseToSi('1/4 in', 'length').si).toBeCloseTo(0.00635, 10)
    expect(() => parseToSi('1 kg', 'length')).toThrow(/Incompatible/)
    expect(() => safeEvaluate('1 lbf + 2 kg')).toThrow(/do not match/i)
  })

  it('knows shop units and temperature change', () => {
    expect(parseToSi('10 Msi', 'pressure').si / 1e9).toBeCloseTo(68.9476, 3)
    expect(parseToSi('1 ksi', 'pressure').si / 1e6).toBeCloseTo(6.894757, 3)
    expect(parseToSi('60 rpm', 'angularVelocity').si).toBeCloseTo(2 * Math.PI, 8)
    expect(parseToSi('1 Hz', 'angularVelocity').note).toMatch(/revolutions/)
    expect(parseToSi('50 degC', 'deltaTemp').si).toBeCloseTo(50, 8)
    expect(parseToSi('90 degF', 'deltaTemp').si).toBeCloseTo(50, 8)
    expect(parseToSi('90%', 'dimensionless').si).toBeCloseTo(0.9, 8)
    expect(parseToSi('23.6 ppm/K', 'cte').si).toBeCloseTo(23.6e-6, 12)
  })

  it('classifies an expression and blocks import', () => {
    const result = evaluateExpression('80 psi * pi * (1 in)^2')
    expect(result.friendly).toBe('force')
    expect(() => safeEvaluate('import({a:1})')).toThrow(/not allowed/)
    expect(convertExpression('3 in + 2 mm', 'mm')).toBeCloseTo(78.2, 4)
  })
})
