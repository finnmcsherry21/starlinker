import { describe, expect, it } from 'vitest'
import { faceForBendingFactor, lewisFormFactor, moduleForBendingFactor, spurGear, type SpurInput } from '@/lib/machine/gear'
import { searchBench } from '@/lib/search'

const PSI = 6894.757293168361
const LBF = 4.4482216152605
const IN = 0.0254

/** Shigley Example 14-1, converted to metres. 16 teeth, Pd = 8, 1.5 in face, 1200 rpm, cut teeth. */
function shigley(overrides: Partial<SpurInput> = {}): SpurInput {
  return {
    pinionTeeth: 16,
    gearTeeth: 50,
    module: IN / 8,
    pressureAngle: (20 * Math.PI) / 180,
    face: 1.5 * IN,
    speed: (1200 * 2 * Math.PI) / 60,
    power: null,
    torque: null,
    finish: 'cut',
    pinionModulus: 30e6 * PSI,
    pinionPoisson: 0.292,
    gearModulus: 14.5e6 * PSI,
    gearPoisson: 0.211,
    bendingAllowable: 10e3 * PSI,
    contactAllowable: 83.8e3 * PSI,
    ...overrides,
  }
}

describe('spur gear', () => {
  it('reproduces Shigley Example 14-1 in metric', () => {
    expect(lewisFormFactor(16)).toBe(0.296)
    expect(lewisFormFactor(18)).toBeCloseTo(0.309, 6)
    const probe = spurGear(shigley({ power: 1000 }))
    expect(probe.pinionDiameter / IN).toBeCloseTo(2, 6)
    expect(probe.velocity / 0.00508).toBeCloseTo(628, 0)
    expect(probe.velocityFactor).toBeCloseTo(1.52, 2)
    const atAllowable = spurGear({
      ...shigley(),
      power: 1000 * ((10e3 * PSI) / probe.bendingStress),
    })
    expect(atAllowable.transmitted / LBF).toBeCloseTo(364.4, 1)
    expect((atAllowable.transmitted * atAllowable.velocity) / 745.7).toBeCloseTo(6.94, 2)
    expect(atAllowable.bendingFactor).toBeCloseTo(1, 2)
  })

  it('reproduces Shigley Example 14-3 contact stress', () => {
    const drive = spurGear(shigley({ power: 382 * LBF * ((Math.PI * 2 * IN * 1200) / 60) }))
    const psi = Math.abs(drive.contactStress ?? 0) / PSI
    expect(drive.gearDiameter != null && drive.gearDiameter / IN).toBeCloseTo(6.25, 4)
    expect(psi).toBeGreaterThan(72000)
    expect(psi).toBeLessThan(72800)
    expect(drive.contactFactor).toBeCloseTo((83.8e3 / psi) ** 2, 2)
  })

  it('round-trips face width and module for a bending factor', () => {
    const base = shigley({ power: 5000 })
    const face = faceForBendingFactor(base, 2)
    expect(spurGear({ ...base, face }).bendingFactor).toBeCloseTo(2, 3)
    const moduleLength = moduleForBendingFactor(base, 1.4)
    expect(spurGear({ ...base, module: moduleLength }).bendingFactor).toBeCloseTo(1.4, 2)
  })

  it('flags a face outside 3 to 5 circular pitches and is searchable', () => {
    const narrow = spurGear(shigley({ power: 1000, face: 0.01 }))
    expect(narrow.faceBand).toBe('narrow')
    expect(narrow.faceMin).toBeCloseTo(3 * Math.PI * (IN / 8), 8)
    for (const query of ['spur gear', 'lewis', 'hertz', 'contact stress', 'pitting', 'tooth bending', 'gear']) {
      expect(searchBench(query).some((hit) => hit.id === 'spur'), query).toBe(true)
    }
  })
})
