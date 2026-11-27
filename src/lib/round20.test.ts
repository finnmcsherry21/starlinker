import { describe, expect, it } from 'vitest'
import { MOTOR_CATALOG, MOTOR_VENDORS } from '@/lib/motorCatalog'
import { rankMotors, type MotorDemand } from '@/lib/motorRank'
import type { CatalogMotor } from '@/lib/motorCatalog'
import { reflectToMotor, sizeScrew, sizeShaft, solveProfile, speedRms, trapezoid } from '@/lib/motors'
import { searchBench } from '@/lib/search'

const third = solveProfile({
  kind: 'trapezoid',
  distance: 0.3,
  moveTime: 0.9,
  accelTime: 0.3,
  maxSpeed: null,
  peakAccel: null,
  accelFraction: null,
})

describe('motor profile and mechanism', () => {
  it('uses the one-third trapezoid formulas for peak speed and acceleration', () => {
    expect(third.peakVelocity).toBeCloseTo(1.5 * 0.3 / 0.9, 8)
    expect(third.acceleration).toBeCloseTo(4.5 * 0.3 / (0.9 * 0.9), 8)
    expect(third.coastTime).toBeCloseTo(0.3, 8)
    const fromSpeed = solveProfile({
      kind: 'trapezoid',
      distance: 0.3,
      moveTime: null,
      accelTime: null,
      maxSpeed: third.peakVelocity,
      peakAccel: third.acceleration,
      accelFraction: null,
    })
    expect(fromSpeed.moveTime).toBeCloseTo(0.9, 6)
    expect(fromSpeed.accelTime).toBeCloseTo(0.3, 6)
  })

  it('keeps an S-curve at the same peak speed and raises the acceleration peak by pi/2', () => {
    const curve = solveProfile({ ...third, kind: 'scurve', distance: 0.3, moveTime: 0.9, accelTime: 0.3, maxSpeed: null, peakAccel: null, accelFraction: null })
    expect(curve.peakVelocity).toBeCloseTo(third.peakVelocity, 8)
    expect(curve.peakAcceleration).toBeCloseTo(third.acceleration * (Math.PI / 2), 8)
  })

  it('includes dwell in the RMS torque', () => {
    const profile = trapezoid({ distance: 0.2, moveTime: 0.6, accelTime: 0.2 })
    const sized = sizeShaft({
      profile,
      cycleTime: 1,
      inertia: 0.001,
      loadTorque: 2,
      holdTorque: 0.5,
      shaftSpeed: 10,
      shaftAccel: 50,
    })
    const accel = 2 + 0.001 * 50
    const decel = 2 - 0.001 * 50
    const meanSquare = (accel ** 2 * 0.2 + 2 ** 2 * 0.2 + decel ** 2 * 0.2 + 0.5 ** 2 * 0.4) / 1
    expect(sized.torqueRms).toBeCloseTo(Math.sqrt(meanSquare), 8)
    expect(speedRms(profile, 1)).toBeCloseTo(Math.sqrt((profile.peakVelocity ** 2 * (0.2 / 3 + 0.2 + 0.2 / 3)) / 1), 8)
  })

  it('reflects ballscrew inertia as m (lead / 2 pi) squared and a gearbox by the ratio', () => {
    const sized = sizeScrew({
      motion: { distance: 0.2, moveTime: 0.5, accelTime: 0.1 },
      cycleTime: 1,
      mass: 10,
      processForce: 0,
      vertical: false,
      lead: 0.005,
      efficiency: 1,
      screwDiameter: 0,
      screwLength: 0,
      screwDensity: 7800,
      extraInertia: 0,
    })
    expect(sized.reflectedInertia).toBeCloseTo(10 * (0.005 / (2 * Math.PI)) ** 2, 10)
    const geared = reflectToMotor(sized, 2, 0.9)
    expect(geared.inertia).toBeCloseTo(sized.inertia / 4, 8)
    expect(geared.shaftSpeed).toBeCloseTo(sized.shaftSpeed * 2, 8)
    expect(geared.loadTorque).toBeCloseTo(sized.loadTorque / (2 * 0.9), 8)
  })
})

function fake(partial: Partial<CatalogMotor> & Pick<CatalogMotor, 'id' | 'torqueContNm' | 'torquePeakNm' | 'priceUsd'>): CatalogMotor {
  return {
    vendor: 'Test',
    model: partial.id,
    family: 'bldc',
    frame: 'test',
    speedRatedRpm: 3000,
    rotorInertia: 1e-4,
    voltage: '48 V',
    powerW: 200,
    encoder: 'yes',
    url: 'https://example.com/motor',
    drivePriceUsd: 0,
    driveIncluded: true,
    driveNote: 'Included.',
    efficiency: 0.85,
    torqueConstant: null,
    resistanceOhm: null,
    resistanceNote: null,
    note: '',
    ...partial,
  }
}

const demand: MotorDemand = {
  torquePeakNm: 2,
  torqueRmsNm: 1,
  speedRpm: 2000,
  speedRmsRpm: 1200,
  inertiaKgM2: 2e-4,
  inertiaRatioTarget: 10,
  margin: 1,
}

describe('motor catalog ranking', () => {
  it('keeps a public catalog large enough to span the torque range', () => {
    expect(MOTOR_CATALOG.length).toBeGreaterThanOrEqual(25)
    expect(MOTOR_CATALOG.length).toBeLessThanOrEqual(40)
    expect(MOTOR_VENDORS.length).toBeGreaterThanOrEqual(3)
    for (const motor of MOTOR_CATALOG) {
      expect(motor.url.startsWith('https://'), motor.id).toBe(true)
      expect(motor.torqueContNm).toBeGreaterThan(0)
      expect(motor.torquePeakNm).toBeGreaterThanOrEqual(motor.torqueContNm)
    }
  })

  it('drops a motor that cannot make the peak torque', () => {
    const ranked = rankMotors(
      { torquePeakNm: 0.5, torqueRmsNm: 0.2, speedRpm: 400, speedRmsRpm: 200, inertiaKgM2: 1e-5, inertiaRatioTarget: 10, margin: 1.2 },
      MOTOR_CATALOG,
      'value',
    )
    const passing = ranked.filter((motor) => motor.pass).map((motor) => motor.motor.id)
    expect(passing).not.toContain('stp-mtrl-14026')
    expect(passing).toContain('stp-mtr-23055')
    expect(ranked[0]?.pass).toBe(true)
  })

  it('prefers a right-sized motor over a pricier oversized one, and never leads with a miss', () => {
    const right = fake({ id: 'right', torqueContNm: 1.4, torquePeakNm: 3, priceUsd: 400, rotorInertia: 1e-4 })
    const oversized = fake({ id: 'big', torqueContNm: 8, torquePeakNm: 16, priceUsd: 700, rotorInertia: 1e-3 })
    const cheaperBig = fake({ id: 'cheap-big', torqueContNm: 8, torquePeakNm: 16, priceUsd: 300, rotorInertia: 1e-3 })
    const miss = fake({ id: 'miss', torqueContNm: 0.2, torquePeakNm: 0.4, priceUsd: 40, rotorInertia: 1e-4 })
    const ranked = rankMotors(demand, [miss, oversized, cheaperBig, right], 'value')
    expect(ranked[0]?.motor.id).toBe('right')
    expect(ranked[0]?.pass).toBe(true)
    expect(ranked.findIndex((motor) => motor.motor.id === 'miss')).toBeGreaterThan(0)
    expect(allPassFirst(ranked)).toBe(true)
    const byPrice = rankMotors(demand, [right, cheaperBig], 'price')
    expect(byPrice[0]?.motor.id).toBe('cheap-big')
    expect(allPassFirst(ranked)).toBe(true)
  })
})

function allPassFirst(ranked: { pass: boolean }[]): boolean {
  const firstFail = ranked.findIndex((motor) => !motor.pass)
  if (firstFail < 0) return true
  return ranked.slice(0, firstFail).every((motor) => motor.pass)
}

describe('Oriental Motor worked cycle', () => {
  it('matches the published 0.85 N·m peak and 0.24 N·m RMS', () => {
    const omega = (1200 * 2 * Math.PI) / 60
    const alpha = omega / 0.1
    const sized = sizeShaft({
      profile: {
        triangular: false,
        clamped: false,
        accelTime: 0.1,
        coastTime: 1.9,
        decelTime: 0.1,
        peakVelocity: 1,
        acceleration: 1,
      },
      cycleTime: 2.5,
      inertia: 0.72 / alpha,
      loadTorque: 0.13,
      holdTorque: 0,
      shaftSpeed: omega,
      shaftAccel: alpha,
    })
    const published = Math.sqrt(((0.72 + 0.13) ** 2 * 0.1 + 0.13 ** 2 * 1.9 + (0.72 - 0.13) ** 2 * 0.1) / 2.5)
    expect(sized.torquePeak).toBeCloseTo(0.85, 2)
    expect(sized.torqueRms).toBeCloseTo(published, 6)
    expect(published).toBeCloseTo(0.24, 2)
  })
})

describe('motor search', () => {
  it('is findable as a servo, a stepper, a motion profile, or an inertia ratio', () => {
    for (const query of ['motor', 'servo', 'stepper', 'motion profile', 'rms torque', 'inertia ratio', 'sizing']) {
      expect(searchBench(query).some((hit) => hit.id === 'motor'), query).toBe(true)
    }
  })
})
