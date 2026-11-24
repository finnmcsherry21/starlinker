import { describe, expect, it } from 'vitest'
import { tensileStressArea, torqueFromPreload } from '@/lib/bolts'
import { buildReport, type ReportFlags } from '@/lib/buildReport'
import { analyzeJoint, goodmanRepeated, screeningEndurance } from '@/lib/joint/analyze'
import { isoWasher, JOINT_THREADS, standardThreadLength } from '@/lib/joint/catalog'
import { ECCENTRIC_EXAMPLE, FATIGUE_EXAMPLE } from '@/lib/joint/example'
import { jointFromFields } from '@/lib/joint/fromFields'
import { coordinateError, rectangularPattern } from '@/lib/joint/pattern'
import { embeddingForce, preloadBand, preloadFromFriction } from '@/lib/joint/preload'
import { boltStiffness, memberStiffness } from '@/lib/joint/stiffness'
import type { Persisted } from '@/lib/storage'

/**
 * Sources locked below:
 * Budynas and Nisbett, Shigley's Mechanical Engineering Design, Chapter 8.
 *   Bolt stiffness kb = Ad At E / (Ad lt + At ld).
 *   Member stiffness is two 30° frusta. The M12, 40 mm grip, E = 207 GPa, dw = 1.5d case is the worked stiffness example.
 *   Eq. 8-45 repeated-load Goodman factor. Table 8-17 rolled M12 endurance 162 MPa.
 *   Example 8-7 eccentric shear: bolts at (±75, ±60) mm, 16 kN, 425 mm from the centroid. Critical resultant 21.0 kN, the other pair 14.8 kN.
 *   Torque T = K F d. M12×1.75 class 8.8, 75% of the 580 MPa proof, K = 0.2, is about 88 N·m.
 * VDI 2230 Part 1. Tightening factor α_A = F_Mmax / F_Mmin. Embedding ΔF_Z = f_Z · kb km / (kb + km).
 * NASA-STD-5020. Margin of safety MS = n / FS − 1. Minimum preload for separation, maximum for the bolt stress.
 */

const E = 207e9
const d = 0.012

describe('bolted joint', () => {
  it('matches the Shigley M12 stiffness worked example', () => {
    const thread = JOINT_THREADS.find((entry) => entry.id === 'm12')
    if (!thread) throw new Error('missing M12')
    const tensile = tensileStressArea(thread)
    const shank = (Math.PI / 4) * d * d
    const kb = boltStiffness(shank, tensile, E, 0.03, 0.01)
    const km = memberStiffness(
      [
        { thickness: 0.02, modulus: E },
        { thickness: 0.02, modulus: E },
      ],
      d,
      1.5 * d,
      Math.PI / 6,
    )
    // 0.539 GN/m and 2.235 GN/m from kb and the two-frustum formula at these inputs.
    expect(kb / 1e9).toBeCloseTo(0.539, 2)
    expect(km / 1e9).toBeCloseTo(2.235, 2)
    expect(kb / (kb + km)).toBeCloseTo(0.194, 2)
    expect(standardThreadLength(0.06, d, 'metric')).toBeCloseTo(0.03, 6)
  })

  it('matches the Shigley preload of about 88 N·m and the friction torque equation', () => {
    const thread = JOINT_THREADS.find((entry) => entry.id === 'm12')
    if (!thread) throw new Error('missing M12')
    const target = 0.75 * 580e6 * tensileStressArea(thread)
    expect(torqueFromPreload(target, 0.2, d)).toBeCloseTo(88, 0)
    const friction = preloadFromFriction({
      torque: 100,
      diameter: d,
      pitch: 0.00175,
      threadFriction: 0.15,
      headFriction: 0.15,
      faceDiameter: 0.018,
      holeDiameter: 0.013,
    })
    const pitchDiameter = d - 0.649519053 * 0.00175
    const perForce = 0.00175 / (2 * Math.PI) + (0.15 * (pitchDiameter / 2)) / Math.cos(Math.PI / 6) + 0.15 * ((0.018 + 0.013) / 4)
    expect(friction).toBeCloseTo(100 / perForce, 6)
  })

  it('places the VDI tightening factor about the nominal and subtracts embedding', () => {
    const band = preloadBand(1000, 1.6, 0, 0)
    expect(band.max / band.min).toBeCloseTo(1.6, 8)
    expect(band.max * band.min).toBeCloseTo(1000 * 1000, 4)
    const loss = embeddingForce(5e-6, 4e8)
    expect(loss).toBeCloseTo(2000, 6)
    const lost = preloadBand(1000, 1, loss, 0)
    expect(lost.min).toBeCloseTo(1000 - 2000, 6)
  })

  it('matches the Shigley repeated-load Goodman example, nf = 2.32', () => {
    // σa = 24.2 MPa, σi = 623 MPa, Se = 162 MPa, Sut = 1040 MPa.
    expect(goodmanRepeated(162e6, 1040e6, 623e6, 24.2e6)).toBeCloseTo(2.32, 2)
    const joint = jointFromFields(FATIGUE_EXAMPLE)
    expect(joint.c).toBeCloseTo(0.194, 2)
    expect(joint.preloadNominal).toBeCloseTo(52500, 0)
    expect(joint.bolts[0]?.fatigueFactor).toBeCloseTo(2.32, 1)
    expect(joint.bolts[0]?.separationMargin).toBeCloseTo((joint.bolts[0]?.separationFactor ?? 0) / 1.2 - 1, 6)
    expect(screeningEndurance(1040e6, false)).toBeCloseTo(520e6, 0)
    expect(screeningEndurance(1040e6, true)).toBeCloseTo(0.7 * 520e6, 0)
  })

  it('matches Shigley Example 8-7 eccentric shear, 21.0 kN and 14.8 kN', () => {
    const points = rectangularPattern(2, 2, 0.15, 0.12)
    expect(points.map((point) => [point.x, point.y])).toEqual([
      [-0.075, -0.06],
      [0.075, -0.06],
      [-0.075, 0.06],
      [0.075, 0.06],
    ])
    const joint = jointFromFields(ECCENTRIC_EXAMPLE)
    const shears = joint.bolts.map((bolt) => bolt.shear).sort((a, b) => b - a)
    expect((shears[0] ?? 0) / 1000).toBeCloseTo(21.0, 1)
    expect((shears[3] ?? 0) / 1000).toBeCloseTo(14.8, 1)
    const critical = joint.bolts.find((bolt) => bolt.critical)
    expect(critical?.shear).toBeCloseTo(shears[0] ?? 0, 6)
    expect(joint.momentZ).toBeCloseTo(-6800, 6)
    const custom = jointFromFields({ ...ECCENTRIC_EXAMPLE, pattern: 'custom' })
    expect(custom.bolts.find((bolt) => bolt.critical)?.shear).toBeCloseTo(critical?.shear ?? 0, 3)
  })

  it('rejects a tightening factor below 1, a bad coordinate line, and a missing washer with a stated fallback', () => {
    expect(() => preloadBand(100, 0.8, 0, 0)).toThrow(/α_A/)
    expect(coordinateError('10 20\nnope')).toMatch(/Line 2/)
    expect(coordinateError('')).toMatch(/at least one bolt/)
    expect(isoWasher('m12')).toMatchObject({ idM: 13, odM: 24, thicknessM: 2.5 })
    expect(isoWasher('m8')).toMatchObject({ idM: 8.4, odM: 16, thicknessM: 1.6 })
    expect(isoWasher('m10')).toMatchObject({ idM: 10.5, odM: 20, thicknessM: 2 })
    expect(isoWasher('1/4-20')).toBeUndefined()
  })

  it('adds a bolted-joint section to the report', () => {
    const flags = {
      notes: false,
      calcs: false,
      bom: false,
      stacks: false,
      cpk: false,
      fai: false,
      fmea: false,
      risks: false,
      tracker: false,
      takt: false,
      checks: false,
      library: false,
      joints: true,
    } satisfies ReportFlags
    const document = buildReport(
      { projects: [{ id: 'p', name: 'Fixture', author: '', revision: 'A', notes: '' }] } as Persisted,
      'p',
      flags,
      [],
      ['Eccentric bracket: critical bolt 21 kN'],
    )
    const section = document.sections.find((entry) => entry.id === 'joints')
    expect(section?.title).toBe('Bolted joints')
    expect(section?.body[0]).toMatch(/21 kN/)
  })
})

describe('joint input guards', () => {
  it('rejects an empty pattern and a cone that cannot start', () => {
    expect(() => jointFromFields({ ...ECCENTRIC_EXAMPLE, pattern: 'custom', points: '' })).toThrow(/at least one bolt/)
    expect(() => jointFromFields({ ...ECCENTRIC_EXAMPLE, alphaA: '0.5' })).toThrow(/α_A/)
    expect(() =>
      analyzeJoint({
        bolts: [{ id: 'A', x: 0, y: 0 }],
        diameter: 0.012,
        pitch: 0.00175,
        tensileArea: 84.3e-6,
        shankArea: 113e-6,
        boltModulus: E,
        boltAlpha: 12e-6,
        proof: 830e6,
        boltYield: 940e6,
        boltUltimate: 1040e6,
        layers: [{ name: 'plate', thickness: 0.02, modulus: E, yield: 370e6, ultimate: 440e6, alpha: 12e-6 }],
        faceDiameter: 0.01,
        holeDiameter: 0.013,
        coneHalfAngleDeg: 30,
        shankInGrip: 0.01,
        threadInGrip: 0.01,
        axial: 0,
        shearX: 0,
        shearY: 0,
        momentZ: 0,
        momentX: 0,
        momentY: 0,
        loadPoint: null,
        limitFactor: 1,
        ultimateFactor: 1,
        preloadMode: 'nut-factor',
        torque: 10,
        nutFactor: 0.2,
        threadFriction: 0.15,
        headFriction: 0.15,
        alphaA: 1,
        embed: 0,
        deltaT: 0,
        interfaces: 1,
        friction: 0.15,
        factorYield: 1.25,
        factorUltimate: 2,
        factorSeparation: 1.2,
        threadsInShear: false,
        engagement: 0.012,
        internalYield: 370e6,
        internalUltimate: 440e6,
        bearingYield: 370e6,
        endurance: 162e6,
        threadCut: false,
      }),
    ).toThrow(/bearing face/i)
  })
})
