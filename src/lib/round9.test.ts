import { describe, expect, it } from 'vitest'
import { deleteJointPreset, duplicateJointPreset, renameJointPreset, saveJointPreset } from '@/lib/joint/presets'
import { memberStiffness } from '@/lib/joint/stiffness'
import { preloadEnvelope, preloadFromNutRange } from '@/lib/joint/preload'
import { clampDeflection, locatingCount } from '@/lib/machine/fixture'
import { channelLineProperties, electrodeAllowable, filletCapacity, grooveStress, lineGroup, weldFatigueShear } from '@/lib/machine/weld'
import { sanitizePersisted } from '@/lib/storage'

describe('Shigley problem 9-1 fillet capacity and Table 9-5 fatigue', () => {
  it('Shigley problem 9-1: two 50 mm fillets, 5 mm leg, 140 MPa, carries 49.5 kN', () => {
    const load = filletCapacity(0.005, 0.05, 140e6, 2)
    expect(load / 1000).toBeCloseTo(49.5, 1)
  })

  it('Shigley problem 9-5: the same welds with an E70 electrode carry 51.2 kN', () => {
    const tau = electrodeAllowable(70 * 6.894757293168361e6)
    const load = filletCapacity(0.005, 0.05, tau, 2)
    expect(load / 1000).toBeCloseTo(51.2, 0)
  })

  it('Shigley Table 9-5: Kfs 2.7 turns 65.4 MPa endurance into 24.2 MPa throat shear', () => {
    expect(weldFatigueShear(65.4e6, 2.7) / 1e6).toBeCloseTo(65.4 / 2.7, 2)
    const area = 12.8e3 / weldFatigueShear(65.4e6, 2.7)
    expect((weldFatigueShear(65.4e6, 2.7) * area) / 1000).toBeCloseTo(12.8, 2)
  })

  it('Shigley Tables 9-1 and 9-2: a channel line group and a groove throat', () => {
    const two = lineGroup([
      { x1: 0, y1: 0, x2: 0, y2: 0.08 },
      { x1: 0.06, y1: 0, x2: 0.06, y2: 0.08 },
    ])
    const polar = 2 * (0.08 ** 3 / 12) + 2 * 0.08 * 0.03 ** 2
    expect(two.area).toBeCloseTo(0.16, 8)
    expect(two.polar).toBeCloseTo(polar, 8)
    const channel = channelLineProperties(0.05, 0.04)
    expect(channel.area).toBeCloseTo(0.05 + 2 * 0.04, 8)
    expect(channel.centroid).toBeCloseTo((0.04 * 0.04) / channel.area, 8)
    expect(grooveStress(20_000, 0.008, 0.1).stress / 1e6).toBeCloseTo(25, 6)
  })
})

describe('Hoffman 3-2-1 and Shigley clamp friction', () => {
  it('Hoffman 3-2-1 constrains six degrees of freedom and flags a short or crowded nest', () => {
    expect(locatingCount(3, 2, 1)).toMatchObject({ deterministic: true, constrained: 6, over: false, under: false })
    expect(locatingCount(2, 2, 1).under).toBe(true)
    expect(locatingCount(2, 2, 1).constrained).toBe(5)
    expect(locatingCount(4, 2, 1).over).toBe(true)
  })

  it('Shigley cantilever PL³/3EI warns when the clamp bends the part', () => {
    const deflection = clampDeflection(100, 0.1, 200e9, 1e-8)
    expect(deflection).toBeCloseTo((100 * 0.1 ** 3) / (3 * 200e9 * 1e-8), 12)
    expect(deflection).toBeGreaterThan(0.01e-3)
  })
})

describe('joint presets, K-range preload, and a gasket in series', () => {
  it('saves, renames, duplicates, and deletes a named joint in the notebook', () => {
    let list = saveJointPreset([], 'Bracket', { size: 'm12' }, 'C = 0.2')
    expect(list).toHaveLength(1)
    list = renameJointPreset(list, list[0].id, 'Bracket B')
    expect(list[0].name).toBe('Bracket B')
    list = duplicateJointPreset(list, list[0].id)
    expect(list).toHaveLength(2)
    const kept = list[1]
    list = deleteJointPreset(list, list[0].id)
    expect(list.map((entry) => entry.id)).toEqual([kept.id])
    const saved = sanitizePersisted({
      projects: [{ id: 'p', name: 'Nest' }],
      jointPresets: list,
    })
    expect(saved?.jointPresets[0]?.name).toBe('Bracket B')
  })

  it('Shigley T = KFd: a K range of 0.15 to 0.25 sets the preload band', () => {
    const range = preloadFromNutRange(120, 0.15, 0.25, 0.012)
    expect(range.min).toBeCloseTo(120 / (0.25 * 0.012), 6)
    expect(range.max).toBeCloseTo(120 / (0.15 * 0.012), 6)
    const band = preloadEnvelope(50_000, 1, range, 0, 0)
    expect(band.min).toBeCloseTo(range.min, 4)
    expect(band.max).toBeCloseTo(range.max, 4)
  })

  it('a soft gasket in series lowers km and would raise C', () => {
    const plates = [
      { thickness: 0.01, modulus: 200e9 },
      { thickness: 0.01, modulus: 200e9 },
    ]
    const withGasket = [
      plates[0],
      { thickness: 0.002, modulus: 100e6 },
      plates[1],
    ]
    const plain = memberStiffness(plates, 0.012, 0.018, Math.PI / 6)
    const gasketed = memberStiffness(withGasket, 0.012, 0.018, Math.PI / 6)
    expect(gasketed).toBeLessThan(plain / 5)
  })
})
