import { describe, expect, it } from 'vitest'
import { fastenerError, materialError } from '@/lib/customLibrary'
import { featureControlFrame, fixedFastenerTolerance, floatingFastenerTolerance, positionWithBonus } from '@/lib/machine/gdt'
import { locatorLayout } from '@/lib/machine/fixture'
import { compareColumns } from '@/lib/joint/compare'
import { preloadEnvelope, preloadFromNutRange, thermalSweep } from '@/lib/joint/preload'
import { reportHtml } from '@/lib/report'

describe('VDI 2230 preload scatter is one model at a time', () => {
  it('alpha_A mode places FM,max/FM,min about the nominal and ignores no K range', () => {
    const band = preloadEnvelope(10_000, 1.44, null, 0, 0)
    expect(band.min).toBeCloseTo(10_000 / 1.2, 6)
    expect(band.max).toBeCloseTo(10_000 * 1.2, 6)
    expect(band.max / band.min).toBeCloseTo(1.44, 6)
  })

  it('K-range mode uses T = K F d and does not also apply alpha_A', () => {
    const range = preloadFromNutRange(120, 0.15, 0.25, 0.012)
    const band = preloadEnvelope(50_000, 1.44, range, 0, 0)
    expect(band.min).toBeCloseTo(range.min, 6)
    expect(band.max).toBeCloseTo(range.max, 6)
    expect(band.max / band.min).toBeCloseTo(0.25 / 0.15, 6)
  })
})

describe('Hoffman 3-2-1 locator geometry', () => {
  const primary = [
    { x: 0, y: 0 },
    { x: 0.04, y: 0 },
    { x: 0.02, y: 0.03 },
  ] as const
  const secondary = [
    { x: 0, y: 0.01 },
    { x: 0, y: 0.04 },
  ] as const

  it('accepts a triangle with the center of gravity inside and spaced secondary pins', () => {
    const layout = locatorLayout({
      primary: [...primary],
      secondary: [...secondary],
      centerOfGravity: { x: 0.02, y: 0.01 },
      minimumArea: 0.0001,
      minimumSpacing: 0.01,
    })
    expect(layout.ok).toBe(true)
    expect(layout.area).toBeCloseTo(0.0006, 8)
  })

  it('flags collinear primary locators', () => {
    const layout = locatorLayout({
      primary: [{ x: 0, y: 0 }, { x: 0.02, y: 0 }, { x: 0.04, y: 0 }],
      secondary: [...secondary],
      minimumArea: 0,
      minimumSpacing: 0,
    })
    expect(layout.issues.join(' ')).toMatch(/collinear/)
  })

  it('flags a triangle smaller than the required area', () => {
    const layout = locatorLayout({
      primary: [...primary],
      secondary: [...secondary],
      minimumArea: 1,
      minimumSpacing: 0,
    })
    expect(layout.issues.join(' ')).toMatch(/smaller than the area/)
  })

  it('flags a center of gravity outside the triangle', () => {
    const layout = locatorLayout({
      primary: [...primary],
      secondary: [...secondary],
      centerOfGravity: { x: 1, y: 1 },
      minimumArea: 0,
      minimumSpacing: 0,
    })
    expect(layout.issues.join(' ')).toMatch(/outside/)
  })

  it('flags coincident and closely spaced secondary locators', () => {
    const coincident = locatorLayout({
      primary: [...primary],
      secondary: [{ x: 0, y: 0.01 }, { x: 0, y: 0.01 }],
      minimumArea: 0,
      minimumSpacing: 0,
    })
    expect(coincident.issues.join(' ')).toMatch(/coincident|same coordinates/)
    const close = locatorLayout({
      primary: [...primary],
      secondary: [{ x: 0, y: 0.01 }, { x: 0, y: 0.012 }],
      minimumArea: 0,
      minimumSpacing: 0.02,
    })
    expect(close.issues.join(' ')).toMatch(/closer than the spacing/)
  })

  it('flags duplicate locators', () => {
    const layout = locatorLayout({
      primary: [{ x: 0, y: 0 }, { x: 0.04, y: 0 }, { x: 0, y: 0 }],
      secondary: [...secondary],
      minimumArea: 0,
      minimumSpacing: 0,
    })
    expect(layout.issues.join(' ')).toMatch(/same coordinates/)
  })
})

describe('Shigley and VDI thermal stack', () => {
  it('a steel and aluminum stack raises preload when the members outgrow the bolt', () => {
    const layers = [
      { thickness: 0.01, alpha: 12e-6 },
      { thickness: 0.01, alpha: 23e-6 },
    ]
    const sweep = thermalSweep({
      layers,
      boltAlpha: 12e-6,
      spring: 1e8,
      installed: 10_000,
      cold: -50,
      hot: 50,
      steps: 3,
    })
    expect(sweep.points[1]?.preload).toBeCloseTo(10_000, 6)
    expect(sweep.highest.preload).toBeCloseTo(10_550, 4)
    expect(sweep.lowest.preload).toBeCloseTo(9_450, 4)
    expect(sweep.lowest.temperature).toBe(-50)
    expect(sweep.highest.temperature).toBe(50)
  })
})

describe('ASME Y14.5 fastener position and a feature control frame', () => {
  it('Krulikowski floating T = H − F and fixed T = (H − F)/2 for a 0.266 hole and a 0.250 fastener', () => {
    expect(floatingFastenerTolerance(0.266, 0.25)).toBeCloseTo(0.016, 8)
    expect(fixedFastenerTolerance(0.266, 0.25)).toBeCloseTo(0.008, 8)
    const unequal = 0.005 + 0.011
    expect(unequal).toBeCloseTo(floatingFastenerTolerance(0.266, 0.25), 8)
  })

  it('adds the MMC bonus to the stated position', () => {
    const stated = floatingFastenerTolerance(10, 9.8)
    expect(positionWithBonus(stated, 0.1)).toBeCloseTo(0.3, 8)
  })

  it('renders a position frame with a diameter zone, MMC, and three datums', () => {
    const frame = featureControlFrame({
      characteristic: 'position',
      tolerance: 0.2,
      diameterZone: true,
      toleranceModifier: 'MMC',
      datums: [
        { letter: 'A', modifier: 'RFS' },
        { letter: 'B', modifier: 'MMC' },
        { letter: 'C', modifier: 'LMC' },
      ],
    })
    expect(frame).toBe('⌖ | ⌀ 0.2Ⓜ | A | BⓂ | CⓁ')
  })
})

describe('joint comparison, custom library validation, and the report figure', () => {
  it('highlights inputs that differ between saved joints', () => {
    const rows = compareColumns([
      { name: 'A', inputs: { size: 'm12', torque: '100 N m' }, summary: 'one' },
      { name: 'B', inputs: { size: 'm10', torque: '100 N m' }, summary: 'two' },
    ])
    expect(rows.find((row) => row.key === 'size')?.different).toBe(true)
    expect(rows.find((row) => row.key === 'torque')?.different).toBe(false)
  })

  it('rejects a fastener or a material that is missing a unit', () => {
    expect(fastenerError({ id: '1', name: 'Shop', nominal: '12', pitch: '1.75 mm', tensileArea: '84 mm^2', proof: '830 MPa', yield: '940 MPa', ultimate: '1040 MPa' })).toBeTruthy()
    expect(fastenerError({ id: '1', name: 'Shop', nominal: '12 mm', pitch: '1.75 mm', tensileArea: '84 mm^2', proof: '830 MPa', yield: '940 MPa', ultimate: '1040 MPa' })).toBeNull()
    expect(materialError({ id: '1', name: '', modulus: '200 GPa', expansion: '12 ppm/K', yield: '250 MPa', ultimate: '400 MPa', density: '7800 kg/m^3' })).toMatch(/Name/)
  })

  it('embeds the bolt pattern in the report HTML', () => {
    const html = reportHtml({
      meta: { project: 'Joint', author: '', revision: 'A', date: '2026-11-25', notes: '' },
      sections: [{
        id: 'joint',
        title: 'Pattern',
        body: ['Critical bolt R1C2.'],
        figure: { kind: 'bolts', bolts: [{ id: 'R1C2', x: 0, y: 0, tone: 'fail', label: 'R1C2 21 kN' }] },
      }],
    })
    expect(html).toContain('<svg')
    expect(html).toContain('R1C2 21 kN')
  })
})
