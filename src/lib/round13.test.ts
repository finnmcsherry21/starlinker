import { describe, expect, it } from 'vitest'
import { engagementRule, jointDfm, socketClearanceMeters } from '@/lib/joint/dfm'
import { iterateDeGoodmanDiameter, loadFactor, shaftFatigue, sizeFactor, temperatureFactor } from '@/lib/machine/shaft'

const AISI_1045 = {
  momentAlt: 200,
  momentMean: 0,
  torqueAlt: 0,
  torqueMean: 300,
  ultimate: 630e6,
  yield: 530e6,
  surface: 'machined' as const,
  reliability: '99' as const,
  kf: 2.7,
  kfs: 2.2,
  load: 'combined' as const,
  temperatureC: 20,
  kMisc: 1,
}

describe('Shigley Marin endurance and the iterated DE-Goodman diameter', () => {
  it('Shigley Table 6-2 machined ka and the 2.79-51 mm and 51-254 mm size factors', () => {
    const checked = shaftFatigue({ ...AISI_1045, diameter: 0.04342, momentAlt: 0, momentMean: 0, torqueAlt: 0, torqueMean: 0, kf: 1, kfs: 1 })
    expect(checked.ka).toBeCloseTo(4.51 * 630 ** -0.265, 3)
    expect(checked.kb).toBeCloseTo(1.24 * 43.42 ** -0.107, 3)
    expect(sizeFactor(0.08)).toBeCloseTo(1.51 * 80 ** -0.157, 3)
    expect(sizeFactor(0.002, 'axial')).toBe(1)
    expect(sizeFactor(0.002)).toBe(1)
    expect(loadFactor('axial')).toBe(0.85)
    expect(loadFactor('torsion')).toBe(0.59)
    expect(loadFactor('combined')).toBe(1)
    expect(temperatureFactor(20)).toBe(1)
    expect(temperatureFactor(400)).toBeCloseTo(0.9015, 3)
    expect(checked.ke).toBe(0.814)
    expect(checked.kMisc).toBe(1)
  })

  it('Shigley Eq. 7-8 with Table 6-2: AISI 1045, Kf 2.7, Kfs 2.2, n = 2, converges near 43.4 mm', () => {
    const solved = iterateDeGoodmanDiameter({ ...AISI_1045, factor: 2 }, 0.04)
    expect(solved.diameter * 1000).toBeCloseTo(43.42, 1)
    expect(solved.iterations.length).toBeGreaterThan(1)
    expect(solved.iterations.at(-1)?.se).toBeCloseTo(173.6e6, -5)
    const back = shaftFatigue({ ...AISI_1045, diameter: solved.diameter })
    expect(back.goodman).toBeCloseTo(2, 2)
  })
})

describe('bolted joint DFM warnings', () => {
  const m12 = { id: 'A', x: 0, y: 0 }

  it('Shigley and Machinery\'s Handbook spacing: 2.5d warns and 3d is the preferred pitch', () => {
    const tight = jointDfm({
      bolts: [m12, { id: 'B', x: 0.024, y: 0 }],
      diameter: 0.012,
      threadId: 'm12',
      engagement: 0.02,
      family: 'steel',
    })
    expect(tight.join(' ')).toMatch(/2\.5d/)
    const preferred = jointDfm({
      bolts: [m12, { id: 'B', x: 0.032, y: 0 }],
      diameter: 0.012,
      threadId: 'm12',
      engagement: 0.02,
      family: 'steel',
    })
    expect(preferred.join(' ')).toMatch(/preferred 3d/)
    expect(preferred.join(' ')).not.toMatch(/2\.5d/)
  })

  it('Shigley edge guidance: under 1.5d fails the minimum and under 2d is only the preferred note', () => {
    const close = jointDfm({
      bolts: [{ id: 'A', x: 0.016, y: 0 }],
      diameter: 0.012,
      threadId: 'm12',
      engagement: 0.02,
      family: 'steel',
      plateWidth: 0.04,
      plateHeight: 0.04,
    })
    expect(close.join(' ')).toMatch(/under 1\.5d/)
    const preferred = jointDfm({
      bolts: [{ id: 'A', x: 0, y: 0 }],
      diameter: 0.012,
      threadId: 'm12',
      engagement: 0.02,
      family: 'steel',
      plateWidth: 0.04,
      plateHeight: 0.04,
    })
    expect(preferred.join(' ')).toMatch(/preferred 2d/)
    expect(preferred.join(' ')).not.toMatch(/under 1\.5d/)
  })

  it('ISO 272 M12 across flats 18 mm gives a 27 mm socket clearance', () => {
    expect(socketClearanceMeters('m12', 0.012)).toBeCloseTo(0.027, 6)
    const blocked = jointDfm({
      bolts: [m12, { id: 'B', x: 0.02, y: 0 }],
      diameter: 0.012,
      threadId: 'm12',
      engagement: 0.02,
      family: 'steel',
    })
    expect(blocked.join(' ')).toMatch(/socket/)
    expect(socketClearanceMeters('1/4-20', 0.00635)).toBeCloseTo(1.5 * (7 / 16) * 0.0254, 6)
  })

  it('Shigley engagement: steel warns under 1d and aluminum warns under 1.5d', () => {
    expect(engagementRule('steel', 0.012).minimum).toBeCloseTo(0.012, 6)
    expect(engagementRule('aluminum', 0.012).preferred).toBeCloseTo(0.024, 6)
    expect(engagementRule('cast-iron', 0.012).minimum).toBeCloseTo(0.018, 6)
    const steel = jointDfm({ bolts: [m12], diameter: 0.012, threadId: 'm12', engagement: 0.0108, family: 'steel' })
    expect(steel.join(' ')).toMatch(/one diameter in steel/)
    const aluminum = jointDfm({ bolts: [m12], diameter: 0.012, threadId: 'm12', engagement: 0.016, family: 'aluminum' })
    expect(aluminum.join(' ')).toMatch(/aluminum/)
    const enough = jointDfm({ bolts: [m12], diameter: 0.012, threadId: 'm12', engagement: 0.02, family: 'steel' })
    expect(enough.join(' ')).not.toMatch(/engagement/)
  })
})
