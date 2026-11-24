import { describe, expect, it } from 'vitest'
import { beamAnalysis } from '@/lib/beams'
import { threadEngagement, tensileStressArea, torqueFromPreload, THREADS, GRADES, nominalMeters } from '@/lib/bolts'
import { columnBuckling } from '@/lib/buckling'
import { CANTILEVER_BEAM_LAMBDA, cantileverBeamFrequency, constAccel, sdofFrequency, simplySupportedBeamFrequency } from '@/lib/dynamics'
import { gearSet, squareThreadLock } from '@/lib/drives'
import { recommendDrive, screwInertia, sizeScrew, trapezoid } from '@/lib/motors'
import { extendForce, recommendBore } from '@/lib/pneumatics'
import { thinCylinder } from '@/lib/pressure'
import { rectangularTorsion, sectionProperties } from '@/lib/sections'
import { compressionSpring, wahlFactor } from '@/lib/springs'
import { combinedStress, vonMisesPlane } from '@/lib/stress'
import { freeExpansion, tiedBars } from '@/lib/thermal'
import { extrusionById } from '@/data/extrusions'

const IN = 0.0254

describe('beam deflection, Hibbeler/Gere appendix cases', () => {
  const ei = 1000

  it('cantilever end load matches PL^3/3EI and the midspan shape', () => {
    const result = beamAnalysis({ caseId: 'cantilever-point', length: 2, load: 500, flexuralRigidity: ei })
    expect(result.deflectionMax).toBeCloseTo((500 * 8) / (3 * ei), 10)
    expect(result.momentMax).toBeCloseTo(1000, 10)
    const mid = result.samples.find((sample) => Math.abs(sample.x - 1) < 1e-9)
    expect(mid?.deflection).toBeCloseTo((500 * 1 * (6 - 1)) / (6 * ei), 8)
    expect(mid?.moment).toBeCloseTo(-500, 8)
  })

  it('simply supported center load matches PL^3/48EI', () => {
    const length = 36 * IN
    const load = 500 * 4.4482216152605
    const inertia = ((1 * 2 ** 3) / 12) * IN ** 4
    const modulus = 30e6 * 6894.757293168361
    const result = beamAnalysis({
      caseId: 'simple-center',
      length,
      load,
      flexuralRigidity: modulus * inertia,
    })
    const expected = (load * length ** 3) / (48 * modulus * inertia)
    expect(result.deflectionMax).toBeCloseTo(expected, 8)
    expect(result.deflectionMax / IN).toBeCloseTo(0.0243, 3)
    expect(result.momentMax / (4.4482216152605 * IN)).toBeCloseTo(4500, 3)
  })

  it('fixed-fixed uniform load peaks at the wall, not midspan', () => {
    const result = beamAnalysis({ caseId: 'fixed-udl', length: 4, load: 100, flexuralRigidity: ei })
    expect(result.deflectionMax).toBeCloseTo((100 * 4 ** 4) / (384 * ei), 10)
    expect(result.momentMax).toBeCloseTo((100 * 16) / 12, 10)
    const mid = result.samples[Math.floor(result.samples.length / 2)]
    expect(Math.abs(mid.moment)).toBeCloseTo((100 * 16) / 24, 4)
  })

  it('offset simple beam peak matches the longer-segment formula and the samples', () => {
    const result = beamAnalysis(
      { caseId: 'simple-offset', length: 1, load: 1000, offset: 0.25, flexuralRigidity: ei },
      201,
    )
    expect(result.momentMax).toBeCloseTo((1000 * 0.25 * 0.75) / 1, 8)
    const samplePeak = Math.max(...result.samples.map((sample) => sample.deflection))
    expect(samplePeak).toBeCloseTo(result.deflectionMax, 2)
  })
})

describe('section properties', () => {
  it('rectangle inertia and square torsion match Roark', () => {
    const rectangle = sectionProperties({ shape: 'rectangle', width: 2 * IN, height: 4 * IN })
    expect(rectangle.ix / IN ** 4).toBeCloseTo((2 * 64) / 12, 8)
    expect(rectangle.sx / IN ** 3).toBeCloseTo((2 * 16) / 6, 8)
    const square = rectangularTorsion(1, 1)
    expect(square.j).toBeCloseTo(0.1408, 3)
    expect(square.tauPerTorque).toBeCloseTo(4.808, 2)
  })

  it('round bar polar moment is twice the bending inertia', () => {
    const round = sectionProperties({ shape: 'round', diameter: IN })
    expect(round.ix / IN ** 4).toBeCloseTo(Math.PI / 64, 10)
    expect(round.torsion.j).toBeCloseTo(round.ix * 2, 12)
  })

  it('1010 extrusion keeps the catalog inertia', () => {
    const profile = extrusionById('8020-1010')
    expect(profile).toBeTruthy()
    expect(profile!.ix / IN ** 4).toBeCloseTo(0.0442, 6)
    const section = sectionProperties({
      shape: 'extrusion',
      name: profile!.name,
      depthX: profile!.depthX,
      depthY: profile!.depthY,
      area: profile!.area,
      ix: profile!.ix,
      iy: profile!.iy,
      massPerLength: profile!.massPerLength,
      it: profile!.it,
      wt: profile!.wt,
    })
    expect(section.sx).toBeCloseTo(profile!.ix / (0.5 * IN), 8)
    expect(section.torsion.tauPerTorque).toBeNull()
  })
})

describe('combined stress', () => {
  it('von Mises of uniaxial plus shear is sqrt(σ² + 3τ²)', () => {
    expect(vonMisesPlane(100e6, 40e6) / 1e6).toBeCloseTo(Math.sqrt(14800), 6)
  })

  it('a round shaft adds the moment vector instead of the components', () => {
    const section = sectionProperties({ shape: 'round', diameter: 0.02 })
    const result = combinedStress({
      section,
      axial: 0,
      momentX: 30,
      momentY: 40,
      torque: 0,
      shear: 0,
      shearFactor: null,
    })
    const moment = 50
    expect(result.bending).toBeCloseTo((moment * 0.01) / section.ix, 8)
  })
})

describe('columns', () => {
  it('Euler load of a pinned steel rod', () => {
    const diameter = 0.02
    const inertia = (Math.PI * diameter ** 4) / 64
    const result = columnBuckling({
      modulus: 200e9,
      inertia,
      area: (Math.PI * diameter ** 2) / 4,
      length: 1,
      kFactor: 1,
      yieldStrength: 250e6,
      applied: 5000,
    })
    expect(result.governing).toBe('euler')
    expect(result.eulerLoad).toBeCloseTo((Math.PI ** 2 * 200e9 * inertia), 4)
    expect(result.safetyFactor).toBeCloseTo(result.eulerLoad / 5000, 8)
  })

  it('Johnson meets Euler at Sy/2', () => {
    const modulus = 200e9
    const yieldStrength = 250e6
    const transition = Math.PI * Math.sqrt((2 * modulus) / yieldStrength)
    expect(transition).toBeCloseTo(125.664, 2)
    const area = 1e-4
    const radius = 0.01
    const inertia = area * radius ** 2
    const slenderness = 50
    const length = slenderness * radius
    const result = columnBuckling({
      modulus,
      inertia,
      area,
      length,
      kFactor: 1,
      yieldStrength,
      applied: 1000,
    })
    expect(result.governing).toBe('johnson')
    const expected =
      yieldStrength - (yieldStrength ** 2 * slenderness ** 2) / (4 * Math.PI ** 2 * modulus)
    expect(result.criticalStress).toBeCloseTo(expected, 2)
  })
})

describe('bolts, Shigley torque and tensile stress area', () => {
  it('M10 and 1/2-13 areas match the published rounded table', () => {
    const m10 = THREADS.find((thread) => thread.id === 'm10')!
    const half = THREADS.find((thread) => thread.id === '1/2-13')!
    expect(tensileStressArea(m10) * 1e6).toBeCloseTo(58.0, 1)
    expect(tensileStressArea(half) / IN ** 2).toBeCloseTo(0.1419, 4)
  })

  it('75% of M12 class 8.8 proof at K=0.2 is 88 N·m', () => {
    const thread = THREADS.find((entry) => entry.id === 'm12')!
    const grade = GRADES.find((entry) => entry.id === '8.8')!
    const area = tensileStressArea(thread)
    const diameter = nominalMeters(thread)
    const preload = 0.75 * grade.proof(diameter) * area
    expect(preload).toBeCloseTo(36670, -2)
    expect(torqueFromPreload(preload, 0.2, diameter)).toBeCloseTo(88.0, 0)
  })

  it('equal-strength engagement is under one diameter', () => {
    const thread = THREADS.find((entry) => entry.id === 'm8')!
    const area = tensileStressArea(thread)
    const result = threadEngagement({
      diameter: 0.008,
      length: 0.008,
      tensileArea: area,
      boltUltimate: 800e6,
      memberYield: 640e6,
      memberUltimate: 800e6,
      preload: 1000,
    })
    expect(result.lengthToDevelopBolt).toBeCloseTo((4 * area) / (Math.PI * 0.008), 6)
    expect(result.lengthToDevelopBolt).toBeLessThan(0.008)
  })
})

describe('thermal, springs, air, gears, dynamics', () => {
  it('6061 growth', () => {
    expect(freeExpansion(23.6e-6, 0.5, 50)).toBeCloseTo(0.00059, 8)
  })

  it('tied bars with equal CTE carry no force', () => {
    const result = tiedBars({
      length: 0.4,
      deltaT: 30,
      alpha1: 23e-6,
      alpha2: 23e-6,
      area1: 1e-4,
      area2: 2e-4,
      modulus1: 69e9,
      modulus2: 200e9,
    })
    expect(result.force).toBeCloseTo(0, 8)
  })

  it('Wahl factor at C=8 and the rate formula', () => {
    expect(wahlFactor(8)).toBeCloseTo(31 / 28 + 0.615 / 8, 8)
    const spring = compressionSpring({
      shearModulus: 80e9,
      wire: 0.002,
      meanDiameter: 0.016,
      activeCoils: 10,
      force: null,
      allowableShear: null,
    })
    expect(spring.rate).toBeCloseTo(3906.25, 1)
  })

  it('80 psi on a 2 inch bore', () => {
    const psi = 6894.757293168361
    expect(extendForce(80 * psi, 2 * IN, 1) / 4.4482216152605).toBeCloseTo(80 * Math.PI, 4)
  })

  it('recommends the next bore that clears the factored load', () => {
    const pick = recommendBore({
      pressure: 6e5,
      efficiency: 0.9,
      required: 1000,
      safetyFactor: 1.25,
      side: 'extend',
    })
    expect(pick?.boreMm).toBe(63)
  })

  it('thin cylinder hoop is pr/t', () => {
    const result = thinCylinder(2e6, 0.2, 0.005)
    expect(result.hoop / 1e6).toBeCloseTo(80, 8)
    expect(result.longitudinal / 1e6).toBeCloseTo(40, 8)
    expect(result.vonMises / 1e6).toBeCloseTo(Math.sqrt(4800), 6)
  })

  it('gear reduction and natural frequency', () => {
    const gear = gearSet({ teethIn: 20, teethOut: 60, omegaIn: 1800, torqueIn: 2, efficiency: 0.97 })
    expect(gear.omegaOut).toBeCloseTo(600, 8)
    expect(gear.torqueOut).toBeCloseTo(5.82, 8)
    expect(sdofFrequency(10000, 2).hertz).toBeCloseTo(11.254, 3)
    const beam = simplySupportedBeamFrequency(200e9, 1e-8, 2, 1)
    const omega = Math.PI ** 2 * Math.sqrt(1000)
    expect(beam.omega).toBeCloseTo(omega, 6)
    expect(CANTILEVER_BEAM_LAMBDA).toBeCloseTo(1.875104068 ** 2, 8)
    expect(cantileverBeamFrequency(200e9, 1e-8, 2, 1).omega).toBeCloseTo(
      CANTILEVER_BEAM_LAMBDA * Math.sqrt(1000),
      6,
    )
  })

  it('constant acceleration and a self-locking screw', () => {
    expect(constAccel(0, 2, 0.4).distance).toBeCloseTo(0.16, 8)
    const loose = squareThreadLock(0.002, 0.012, 0.04)
    const tight = squareThreadLock(0.002, 0.012, 0.15)
    expect(loose.locks).toBe(false)
    expect(tight.locks).toBe(true)
  })
})

describe('motor sizing', () => {
  it('trapezoid peak speed and a worked ballscrew torque', () => {
    const profile = trapezoid({ distance: 0.2, moveTime: 0.5, accelTime: 0.1 })
    expect(profile.peakVelocity).toBeCloseTo(0.5, 8)
    expect(profile.acceleration).toBeCloseTo(5, 8)
    const screw = screwInertia(7800, 0.4, 0.016)
    expect(screw).toBeCloseTo((Math.PI * 7800 * 0.4 * 0.016 ** 4) / 32, 10)
    const sized = sizeScrew({
      motion: { distance: 0.2, moveTime: 0.5, accelTime: 0.1 },
      cycleTime: 1,
      mass: 10,
      processForce: 50,
      vertical: false,
      lead: 0.005,
      efficiency: 0.9,
      screwDiameter: 0,
      screwLength: 0,
      screwDensity: 7800,
      extraInertia: 0,
    })
    const inertia = 10 * (0.005 / (2 * Math.PI)) ** 2
    const alpha = (5 / 0.005) * 2 * Math.PI
    const loadTorque = (50 * 0.005) / (2 * Math.PI * 0.9)
    expect(sized.torquePeak).toBeCloseTo(loadTorque + inertia * alpha, 6)
    expect(sized.shaftSpeed).toBeCloseTo(100 * 2 * Math.PI, 6)
  })

  it('a fast axis is called a servo and a slow one a stepper', () => {
    expect(recommendDrive({ rpm: 1800, inertiaRatio: 4, torqueRms: 0.2, torquePeak: 0.5, holdTorque: 0, duty: 0.2 }).kind).toBe(
      'servo',
    )
    expect(recommendDrive({ rpm: 300, inertiaRatio: 3, torqueRms: 0.1, torquePeak: 0.4, holdTorque: 0, duty: 0.2 }).kind).toBe(
      'stepper',
    )
  })
})
