import type { CalculatorId } from '@/data/catalog'
import { BEAM_ASSUMPTIONS, BEAM_CASES } from '@/lib/beams'
import {
  beltRatio,
  beltSpeed,
  beltTorque,
  diametralPitchDiameter,
  gearSet,
  modulePitchDiameter,
  screwDriveTorque,
  screwLinearSpeed,
  squareThreadLock,
} from '@/lib/drives'
import {
  cantileverBeamFrequency,
  cantileverTipFrequency,
  constAccel,
  sdofFrequency,
  simplySupportedBeamFrequency,
} from '@/lib/dynamics'
import { trapezoid } from '@/lib/motors'
import { thinCylinder, thinSphere } from '@/lib/pressure'
import {
  axialDeformation,
  axialStress,
  hookeStress,
  shearHooke,
  shearModulusFromElastic,
} from '@/lib/stress'
import type { Dimension } from '@/lib/units'

export type EquationVariable = {
  symbol: string
  name: string
  unit: string
  /** Short plain meaning. The name is used when this is omitted. */
  meaning?: string
}

/** Show the symbol list in metric, even when an older card still mentions inch-pound units. */
export function describeVariable(variable: EquationVariable): { symbol: string; name: string; meaning: string; unit: string } {
  return {
    symbol: variable.symbol,
    name: variable.name,
    meaning: variable.meaning ?? variable.name,
    unit: metricUnit(variable.unit),
  }
}

function metricUnit(unit: string): string {
  if (/psi/.test(unit)) return 'MPa'
  if (/lbf·in|lbf in/.test(unit)) return 'N·m'
  if (/lbf\/in/.test(unit)) return 'N/m'
  if (/lbf/.test(unit)) return 'N'
  if (/in⁴|m⁴/.test(unit)) return 'mm⁴'
  if (/in²|m²/.test(unit)) return 'mm²'
  if (/\bin\b/.test(unit)) return 'mm'
  if (unit === 'Pa') return 'MPa'
  return unit
}

export type GenericInput = {
  id: string
  symbol: string
  name: string
  dimension: Dimension
  defaultValue: string
}

export type GenericOutput = {
  id: string
  symbol: string
  name: string
  dimension: Dimension
}

export type Equation = {
  id: string
  topic: string
  title: string
  keywords: string[]
  latex: string
  variables: EquationVariable[]
  assumptions: string[]
  rich?: { id: CalculatorId; params?: Record<string, string> }
  generic?: {
    inputs: GenericInput[]
    outputs: GenericOutput[]
    solve: (values: Record<string, number>) => Record<string, number>
    check?: { stressOutput: string; defaultTarget: number; label: string; shear?: boolean }
    advise?: (inputs: Record<string, number>, outputs: Record<string, number>) => string | null
  }
}

const elastic = [
  'Homogeneous, isotropic, linear-elastic material.',
  'Nominal stress and engineering strain. Not for plasticity or creep.',
]

function beamCards(): Equation[] {
  return BEAM_CASES.map((entry) => ({
    id: `beam-${entry.id}`,
    topic: 'Beams',
    title: entry.label,
    keywords: ['deflection', 'moment', 'beam', 'bending', entry.id],
    latex: entry.latex,
    variables: [
      { symbol: 'E', name: 'Modulus', unit: 'Pa, psi' },
      { symbol: 'I', name: 'Second moment about the bending axis', unit: 'm⁴, in⁴' },
      { symbol: 'L', name: 'Span', unit: 'm, in' },
      entry.load === 'force'
        ? { symbol: 'P', name: 'Point load', unit: 'N, lbf' }
        : { symbol: 'w', name: 'Uniform load', unit: 'N/m, lbf/in' },
      ...(entry.id === 'simple-offset'
        ? [
            { symbol: 'a', name: 'Distance from the left support to the load', unit: 'm, in' },
            { symbol: 'b', name: 'Distance from the load to the right support', unit: 'm, in' },
          ]
        : []),
      { symbol: 'δ', name: 'Downward deflection', unit: 'm, in' },
      { symbol: 'M', name: 'Bending moment', unit: 'N·m, lbf·in' },
    ],
    assumptions: [
      ...BEAM_ASSUMPTIONS,
      entry.id === 'simple-offset'
        ? 'The closed-form peak deflection is in the longer segment. b is the shorter end distance when a ≥ L/2.'
        : 'Load direction is transverse. Self-weight is a uniform load you add yourself.',
    ],
    rich: { id: 'beam', params: { case: entry.id } },
  }))
}

export const EQUATIONS: Equation[] = [
  {
    id: 'axial-stress',
    topic: 'Stress and strain',
    title: 'Axial stress',
    keywords: ['stress', 'tension', 'compression', 'P/A'],
    latex: String.raw`\sigma=\dfrac{P}{A}`,
    variables: [
      { symbol: 'P', name: 'Axial force', unit: 'N, lbf' },
      { symbol: 'A', name: 'Cross-sectional area', unit: 'm², in²' },
      { symbol: 'σ', name: 'Uniform axial stress', unit: 'Pa, psi' },
    ],
    assumptions: [...elastic, 'The force is through the centroid. Bending from an offset load is not included.'],
    generic: {
      inputs: [
        { id: 'force', symbol: 'P', name: 'Axial force', dimension: 'force', defaultValue: '2.2 kN' },
        { id: 'area', symbol: 'A', name: 'Area', dimension: 'area', defaultValue: '160 mm^2' },
      ],
      outputs: [{ id: 'stress', symbol: 'σ', name: 'Axial stress', dimension: 'pressure' }],
      solve: (v) => ({ stress: axialStress(v.force, v.area) }),
      check: { stressOutput: 'stress', defaultTarget: 2, label: 'on yield' },
    },
  },
  {
    id: 'axial-deflection',
    topic: 'Stress and strain',
    title: 'Axial deformation',
    keywords: ['deflection', 'stretch', 'PL/AE'],
    latex: String.raw`\delta=\dfrac{PL}{AE}`,
    variables: [
      { symbol: 'P', name: 'Axial force', unit: 'N, lbf' },
      { symbol: 'L', name: 'Length', unit: 'm, in' },
      { symbol: 'A', name: 'Area', unit: 'm², in²' },
      { symbol: 'E', name: 'Modulus', unit: 'Pa, psi' },
      { symbol: 'δ', name: 'Change in length', unit: 'm, in' },
    ],
    assumptions: [...elastic, 'Constant section and constant force. Tension positive lengthens the bar.'],
    generic: {
      inputs: [
        { id: 'force', symbol: 'P', name: 'Axial force', dimension: 'force', defaultValue: '9 kN' },
        { id: 'length', symbol: 'L', name: 'Length', dimension: 'length', defaultValue: '300 mm' },
        { id: 'area', symbol: 'A', name: 'Area', dimension: 'area', defaultValue: '320 mm^2' },
        { id: 'modulus', symbol: 'E', name: 'Modulus', dimension: 'pressure', defaultValue: '69 GPa' },
      ],
      outputs: [{ id: 'delta', symbol: 'δ', name: 'Change in length', dimension: 'length' }],
      solve: (v) => ({ delta: axialDeformation(v.force, v.length, v.area, v.modulus) }),
    },
  },
  {
    id: 'hooke',
    topic: 'Stress and strain',
    title: "Hooke's law",
    keywords: ['strain', 'modulus', 'elastic'],
    latex: String.raw`\sigma=E\varepsilon`,
    variables: [
      { symbol: 'E', name: 'Young’s modulus', unit: 'Pa, psi' },
      { symbol: 'ε', name: 'Normal strain', unit: 'm/m' },
      { symbol: 'σ', name: 'Normal stress', unit: 'Pa, psi' },
    ],
    assumptions: elastic,
    generic: {
      inputs: [
        { id: 'modulus', symbol: 'E', name: 'Modulus', dimension: 'pressure', defaultValue: '200 GPa' },
        { id: 'strain', symbol: 'ε', name: 'Strain', dimension: 'dimensionless', defaultValue: '0.001' },
      ],
      outputs: [{ id: 'stress', symbol: 'σ', name: 'Stress', dimension: 'pressure' }],
      solve: (v) => ({ stress: hookeStress(v.modulus, v.strain) }),
      check: { stressOutput: 'stress', defaultTarget: 2, label: 'on yield' },
    },
  },
  {
    id: 'shear-hooke',
    topic: 'Stress and strain',
    title: 'Shear Hooke’s law',
    keywords: ['shear', 'gamma', 'G'],
    latex: String.raw`\tau=G\gamma`,
    variables: [
      { symbol: 'G', name: 'Shear modulus', unit: 'Pa, psi' },
      { symbol: 'γ', name: 'Shear strain', unit: 'rad' },
      { symbol: 'τ', name: 'Shear stress', unit: 'Pa, psi' },
    ],
    assumptions: elastic,
    generic: {
      inputs: [
        { id: 'modulus', symbol: 'G', name: 'Shear modulus', dimension: 'pressure', defaultValue: '77.5 GPa' },
        { id: 'gamma', symbol: 'γ', name: 'Shear strain', dimension: 'dimensionless', defaultValue: '0.001' },
      ],
      outputs: [{ id: 'stress', symbol: 'τ', name: 'Shear stress', dimension: 'pressure' }],
      solve: (v) => ({ stress: shearHooke(v.modulus, v.gamma) }),
      check: { stressOutput: 'stress', defaultTarget: 2, label: 'on 0.577·yield', shear: true },
    },
  },
  {
    id: 'modulus-relation',
    topic: 'Stress and strain',
    title: 'Shear modulus from E and ν',
    keywords: ['poisson', 'isotropic', 'G'],
    latex: String.raw`G=\dfrac{E}{2(1+\nu)}`,
    variables: [
      { symbol: 'E', name: 'Young’s modulus', unit: 'Pa, psi' },
      { symbol: 'ν', name: 'Poisson’s ratio', unit: '—' },
      { symbol: 'G', name: 'Shear modulus', unit: 'Pa, psi' },
    ],
    assumptions: ['Isotropic linear-elastic material. Do not use this for G10, wood, or a printed part.'],
    generic: {
      inputs: [
        { id: 'modulus', symbol: 'E', name: 'Modulus', dimension: 'pressure', defaultValue: '200 GPa' },
        { id: 'poisson', symbol: 'ν', name: 'Poisson’s ratio', dimension: 'dimensionless', defaultValue: '0.29' },
      ],
      outputs: [{ id: 'shear', symbol: 'G', name: 'Shear modulus', dimension: 'pressure' }],
      solve: (v) => ({ shear: shearModulusFromElastic(v.modulus, v.poisson) }),
    },
  },
  {
    id: 'bending-stress',
    topic: 'Bending and torsion',
    title: 'Elastic bending stress',
    keywords: ['flexure', 'Mc/I', 'section modulus'],
    latex: String.raw`\sigma=\dfrac{Mc}{I}=\dfrac{M}{S}`,
    variables: [
      { symbol: 'M', name: 'Bending moment', unit: 'N·m, lbf·in' },
      { symbol: 'c', name: 'Distance to the outer fiber', unit: 'm, in' },
      { symbol: 'I', name: 'Second moment', unit: 'm⁴, in⁴' },
      { symbol: 'S', name: 'Section modulus I/c', unit: 'm³, in³' },
    ],
    assumptions: [...elastic, 'Straight prismatic beam, moment about a principal axis. No plastic redistribution.'],
    rich: { id: 'stress' },
  },
  {
    id: 'torsion-stress',
    topic: 'Bending and torsion',
    title: 'Circular torsion stress',
    keywords: ['torque', 'shear', 'polar', 'shaft'],
    latex: String.raw`\tau=\dfrac{Tr}{J}`,
    variables: [
      { symbol: 'T', name: 'Torque', unit: 'N·m, lbf·in' },
      { symbol: 'r', name: 'Outer radius', unit: 'm, in' },
      { symbol: 'J', name: 'Polar moment', unit: 'm⁴, in⁴' },
    ],
    assumptions: [
      'Circular or tubular shaft only. A rectangle, I-beam, or extrusion does not use Tr/J.',
      'Free to warp. Stress is the elastic shear at the outside radius.',
    ],
    generic: {
      inputs: [
        { id: 'torque', symbol: 'T', name: 'Torque', dimension: 'torque', defaultValue: '56 N m' },
        { id: 'radius', symbol: 'r', name: 'Outer radius', dimension: 'length', defaultValue: '10 mm' },
        { id: 'polar', symbol: 'J', name: 'Polar moment', dimension: 'secondMoment', defaultValue: '1.3e-8 m^4' },
      ],
      outputs: [{ id: 'stress', symbol: 'τ', name: 'Outer-fiber shear', dimension: 'pressure' }],
      solve: (v) => ({ stress: (v.torque * v.radius) / v.polar }),
      check: { stressOutput: 'stress', defaultTarget: 2, label: 'on 0.577·yield', shear: true },
    },
  },
  {
    id: 'torsion-angle',
    topic: 'Bending and torsion',
    title: 'Angle of twist',
    keywords: ['torsion', 'windup', 'GJ'],
    latex: String.raw`\theta=\dfrac{TL}{GJ}`,
    variables: [
      { symbol: 'T', name: 'Torque', unit: 'N·m' },
      { symbol: 'L', name: 'Length', unit: 'm' },
      { symbol: 'G', name: 'Shear modulus', unit: 'Pa' },
      { symbol: 'J', name: 'Polar moment (circular)', unit: 'm⁴' },
      { symbol: 'θ', name: 'Angle of twist', unit: 'rad' },
    ],
    assumptions: ['Uniform circular shaft, constant torque, ends free to warp.'],
    generic: {
      inputs: [
        { id: 'torque', symbol: 'T', name: 'Torque', dimension: 'torque', defaultValue: '40 N m' },
        { id: 'length', symbol: 'L', name: 'Length', dimension: 'length', defaultValue: '400 mm' },
        { id: 'modulus', symbol: 'G', name: 'Shear modulus', dimension: 'pressure', defaultValue: '77.5 GPa' },
        { id: 'polar', symbol: 'J', name: 'Polar moment', dimension: 'secondMoment', defaultValue: '2e-8 m^4' },
      ],
      outputs: [{ id: 'angle', symbol: 'θ', name: 'Twist', dimension: 'angle' }],
      solve: (v) => ({ angle: (v.torque * v.length) / (v.modulus * v.polar) }),
    },
  },
  {
    id: 'power-torque',
    topic: 'Bending and torsion',
    title: 'Power, torque, and speed',
    keywords: ['horsepower', 'watts', 'shaft'],
    latex: String.raw`P=T\omega`,
    variables: [
      { symbol: 'T', name: 'Torque', unit: 'N·m' },
      { symbol: 'ω', name: 'Angular speed', unit: 'rad/s, rpm' },
      { symbol: 'P', name: 'Power', unit: 'W, hp' },
    ],
    assumptions: ['Steady rotation. ω is radians per second, not revolutions, when the product is watts.'],
    generic: {
      inputs: [
        { id: 'torque', symbol: 'T', name: 'Torque', dimension: 'torque', defaultValue: '2 N m' },
        { id: 'speed', symbol: 'ω', name: 'Speed', dimension: 'angularVelocity', defaultValue: '1800 rpm' },
      ],
      outputs: [{ id: 'power', symbol: 'P', name: 'Power', dimension: 'power' }],
      solve: (v) => ({ power: v.torque * v.speed }),
    },
  },
  ...beamCards(),
  {
    id: 'euler',
    topic: 'Buckling',
    title: 'Euler buckling load',
    keywords: ['column', 'slenderness', 'critical'],
    latex: String.raw`P_{cr}=\dfrac{\pi^{2}EI}{(KL)^{2}}`,
    variables: [
      { symbol: 'E', name: 'Modulus', unit: 'Pa' },
      { symbol: 'I', name: 'Minimum second moment', unit: 'm⁴' },
      { symbol: 'L', name: 'Length', unit: 'm' },
      { symbol: 'K', name: 'End-fix factor', unit: '—' },
    ],
    assumptions: [
      'Ideal concentric load, no eccentricity, no residual stress.',
      'Valid while the Euler stress stays below about half of yield. Otherwise use Johnson.',
      'K is 1 pinned-pinned, 2 fixed-free, 0.5 fixed-fixed, 0.7 fixed-pinned.',
    ],
    rich: { id: 'buckling' },
  },
  {
    id: 'johnson',
    topic: 'Buckling',
    title: 'Johnson parabolic column',
    keywords: ['intermediate', 'column', 'yield'],
    latex: String.raw`\sigma_{cr}=S_{y}-\dfrac{1}{E}\left(\dfrac{S_{y}\,KL}{2\pi r}\right)^{2}`,
    variables: [
      { symbol: 'Sy', name: 'Yield strength', unit: 'Pa' },
      { symbol: 'E', name: 'Modulus', unit: 'Pa' },
      { symbol: 'r', name: 'Radius of gyration', unit: 'm' },
      { symbol: 'KL', name: 'Effective length', unit: 'm' },
    ],
    assumptions: [
      'Used when KL/r is below π√(2E/Sy), where Euler stress would exceed Sy/2.',
      'Still an ideal straight column. Eccentricity and crookedness need a separate factor.',
    ],
    rich: { id: 'buckling' },
  },
  {
    id: 'thermal-free',
    topic: 'Thermal',
    title: 'Free thermal expansion',
    keywords: ['cte', 'growth', 'temperature'],
    latex: String.raw`\delta=\alpha L\Delta T`,
    variables: [
      { symbol: 'α', name: 'Linear CTE', unit: '1/K' },
      { symbol: 'L', name: 'Length', unit: 'm' },
      { symbol: 'ΔT', name: 'Temperature change', unit: 'K' },
    ],
    assumptions: ['Uniform temperature, constant α over the interval, no stress because the ends are free.'],
    rich: { id: 'thermal', params: { mode: 'free' } },
  },
  {
    id: 'thermal-constrained',
    topic: 'Thermal',
    title: 'Fully constrained thermal stress',
    keywords: ['locked', 'thermal stress'],
    latex: String.raw`\sigma=E\alpha\Delta T`,
    variables: [
      { symbol: 'E', name: 'Modulus', unit: 'Pa' },
      { symbol: 'α', name: 'Linear CTE', unit: '1/K' },
      { symbol: 'ΔT', name: 'Temperature change', unit: 'K' },
    ],
    assumptions: [
      'The bar wants to grow and cannot. Heating produces compression.',
      'Supports are rigid. If the frame also moves, use the two-material case.',
    ],
    rich: { id: 'thermal', params: { mode: 'constrained' } },
  },
  {
    id: 'thermal-mismatch',
    topic: 'Thermal',
    title: 'Two-material mismatch',
    keywords: ['aluminum', 'steel', 'fastened', 'bimetal'],
    latex: String.raw`\delta=(\alpha_{2}-\alpha_{1})L\Delta T`,
    variables: [
      { symbol: 'α', name: 'Linear CTE of each member', unit: '1/K' },
      { symbol: 'L', name: 'Shared length', unit: 'm' },
      { symbol: 'ΔT', name: 'Temperature change', unit: 'K' },
    ],
    assumptions: [
      'Free mismatch is the difference in unrestrained growth.',
      'If the members are fastened, the calculator also solves the equal-length force.',
    ],
    rich: { id: 'thermal', params: { mode: 'pair' } },
  },
  {
    id: 'bolt-torque',
    topic: 'Bolted joints',
    title: 'Torque and preload',
    keywords: ['preload', 'nut factor', 'K', 'proof'],
    latex: String.raw`T=KFd`,
    variables: [
      { symbol: 'T', name: 'Installation torque', unit: 'N·m, lbf·in' },
      { symbol: 'K', name: 'Nut factor', unit: '—' },
      { symbol: 'F', name: 'Preload', unit: 'N, lbf' },
      { symbol: 'd', name: 'Nominal diameter', unit: 'm, in' },
    ],
    assumptions: [
      'K folds thread friction, underhead friction, and helix into one factor. Typical dry steel is about 0.20. Lubricated is about 0.15.',
      'This is not a measured preload. A critical joint needs a torque-tension test or a direct method.',
    ],
    rich: { id: 'bolts' },
  },
  {
    id: 'bolt-strip',
    topic: 'Bolted joints',
    title: 'Thread engagement, first order',
    keywords: ['strip', 'tapped', 'aluminum', 'engagement'],
    latex: String.raw`A_{s}\approx 0.5\pi d L_{e}\qquad L_{e}^{*}\approx\dfrac{4A_{t}}{\pi d}\dfrac{S_{ut,b}}{S_{ut,m}}`,
    variables: [
      { symbol: 'd', name: 'Nominal diameter', unit: 'm' },
      { symbol: 'Le', name: 'Length of engagement', unit: 'm' },
      { symbol: 'At', name: 'Tensile stress area', unit: 'm²' },
      { symbol: 'Sut', name: 'Ultimate strength of bolt or member', unit: 'Pa' },
    ],
    assumptions: [
      'Shear area is half the cylinder at the major diameter. It is not an ASME B1.1 tolerance stack.',
      'Ultimate shear is taken as 0.5 Sut so that roughly one diameter of equal-strength thread develops the bolt.',
      'Shop rule of thumb to compare against: about 1d in steel, about 2d in aluminum.',
    ],
    rich: { id: 'bolts' },
  },
  {
    id: 'pressure-cylinder',
    topic: 'Pressure vessels',
    title: 'Thin-wall cylinder',
    keywords: ['hoop', 'longitudinal', 'vessel', 'von mises'],
    latex: String.raw`\sigma_{h}=\dfrac{pr}{t}\qquad \sigma_{l}=\dfrac{pr}{2t}`,
    variables: [
      { symbol: 'p', name: 'Gauge pressure', unit: 'Pa, psi' },
      { symbol: 'r', name: 'Inside radius', unit: 'm' },
      { symbol: 't', name: 'Wall thickness', unit: 'm' },
    ],
    assumptions: [
      'Closed ends, thin wall: t/r ≤ 0.1. Thick-wall Lamé stresses are not this formula.',
      'No discontinuity stress at a nozzle, weld, or head.',
    ],
    generic: {
      inputs: [
        { id: 'pressure', symbol: 'p', name: 'Gauge pressure', dimension: 'pressure', defaultValue: '2 MPa' },
        { id: 'radius', symbol: 'r', name: 'Inside radius', dimension: 'length', defaultValue: '200 mm' },
        { id: 'thickness', symbol: 't', name: 'Wall', dimension: 'length', defaultValue: '5 mm' },
      ],
      outputs: [
        { id: 'hoop', symbol: 'σh', name: 'Hoop stress', dimension: 'pressure' },
        { id: 'longitudinal', symbol: 'σl', name: 'Longitudinal stress', dimension: 'pressure' },
        { id: 'vonMises', symbol: 'σvm', name: 'von Mises', dimension: 'pressure' },
      ],
      solve: (v) => {
        const result = thinCylinder(v.pressure, v.radius, v.thickness)
        return { hoop: result.hoop, longitudinal: result.longitudinal, vonMises: result.vonMises }
      },
      check: { stressOutput: 'vonMises', defaultTarget: 3, label: 'on yield' },
      advise: (inputs) =>
        inputs.thickness / inputs.radius > 0.1
          ? 't/r is above 0.1. The thin-wall formula is outside its usual range.'
          : null,
    },
  },
  {
    id: 'pressure-sphere',
    topic: 'Pressure vessels',
    title: 'Thin-wall sphere',
    keywords: ['sphere', 'vessel'],
    latex: String.raw`\sigma=\dfrac{pr}{2t}`,
    variables: [
      { symbol: 'p', name: 'Gauge pressure', unit: 'Pa' },
      { symbol: 'r', name: 'Inside radius', unit: 'm' },
      { symbol: 't', name: 'Wall', unit: 'm' },
    ],
    assumptions: ['Thin wall, no nozzle or support discontinuity.'],
    generic: {
      inputs: [
        { id: 'pressure', symbol: 'p', name: 'Gauge pressure', dimension: 'pressure', defaultValue: '1 MPa' },
        { id: 'radius', symbol: 'r', name: 'Inside radius', dimension: 'length', defaultValue: '150 mm' },
        { id: 'thickness', symbol: 't', name: 'Wall', dimension: 'length', defaultValue: '4 mm' },
      ],
      outputs: [{ id: 'stress', symbol: 'σ', name: 'Membrane stress', dimension: 'pressure' }],
      solve: (v) => ({ stress: thinSphere(v.pressure, v.radius, v.thickness).stress }),
      check: { stressOutput: 'stress', defaultTarget: 3, label: 'on yield' },
      advise: (inputs) =>
        inputs.thickness / inputs.radius > 0.1 ? 't/r is above 0.1. Thin-wall membrane stress is a rough cut.' : null,
    },
  },
  {
    id: 'spring-rate',
    topic: 'Springs',
    title: 'Compression spring rate',
    keywords: ['coil', 'wahl', 'rate'],
    latex: String.raw`k=\dfrac{Gd^{4}}{8D^{3}N_{a}}`,
    variables: [
      { symbol: 'G', name: 'Shear modulus of the wire', unit: 'Pa' },
      { symbol: 'd', name: 'Wire diameter', unit: 'm' },
      { symbol: 'D', name: 'Mean coil diameter', unit: 'm' },
      { symbol: 'Na', name: 'Active coils', unit: '—' },
    ],
    assumptions: [
      'Round wire, constant pitch, compression spring. Ends squared and ground are assumed when solid length is shown.',
      'No coil clash, no buckling of a long spring, no fatigue.',
    ],
    rich: { id: 'spring' },
  },
  {
    id: 'spring-wahl',
    topic: 'Springs',
    title: 'Wahl-corrected spring stress',
    keywords: ['wahl', 'shear', 'index'],
    latex: String.raw`\tau=K_{w}\dfrac{8FD}{\pi d^{3}}\qquad K_{w}=\dfrac{4C-1}{4C-4}+\dfrac{0.615}{C}`,
    variables: [
      { symbol: 'C', name: 'Spring index D/d', unit: '—' },
      { symbol: 'F', name: 'Axial force', unit: 'N' },
      { symbol: 'Kw', name: 'Wahl factor', unit: '—' },
    ],
    assumptions: ['Static stress. A cycle-life allowable is a different number and is not in v1.'],
    rich: { id: 'spring' },
  },
  {
    id: 'kinematics-uv',
    topic: 'Kinematics',
    title: 'Constant acceleration',
    keywords: ['velocity', 'distance', 'motion'],
    latex: String.raw`v=v_{0}+at\qquad s=v_{0}t+\dfrac{1}{2}at^{2}`,
    variables: [
      { symbol: 'v0', name: 'Initial speed', unit: 'm/s' },
      { symbol: 'a', name: 'Acceleration', unit: 'm/s²' },
      { symbol: 't', name: 'Time', unit: 's' },
    ],
    assumptions: ['Acceleration is constant. No jerk limit.'],
    generic: {
      inputs: [
        { id: 'v0', symbol: 'v0', name: 'Initial speed', dimension: 'speed', defaultValue: '0 m/s' },
        { id: 'accel', symbol: 'a', name: 'Acceleration', dimension: 'acceleration', defaultValue: '2 m/s^2' },
        { id: 'time', symbol: 't', name: 'Time', dimension: 'time', defaultValue: '0.4 s' },
      ],
      outputs: [
        { id: 'velocity', symbol: 'v', name: 'Speed', dimension: 'speed' },
        { id: 'distance', symbol: 's', name: 'Distance', dimension: 'length' },
      ],
      solve: (v) => constAccel(v.v0, v.accel, v.time),
    },
  },
  {
    id: 'kinematics-trapezoid',
    topic: 'Kinematics',
    title: 'Trapezoidal move, peak speed',
    keywords: ['index', 'accel', 'takt', 'motion profile'],
    latex: String.raw`v_{peak}=\dfrac{s}{t_{move}-t_{acc}}`,
    variables: [
      { symbol: 's', name: 'Move distance', unit: 'm' },
      { symbol: 't_move', name: 'Total move time', unit: 's' },
      { symbol: 't_acc', name: 'Accel time, equal to decel', unit: 's' },
    ],
    assumptions: [
      'Symmetric trapezoid: accel time equals decel time, constant coast in between.',
      'If accel would take more than half the move, the profile collapses to a triangle.',
    ],
    generic: {
      inputs: [
        { id: 'distance', symbol: 's', name: 'Distance', dimension: 'length', defaultValue: '150 mm' },
        { id: 'move', symbol: 't', name: 'Move time', dimension: 'time', defaultValue: '0.5 s' },
        { id: 'accel', symbol: 'ta', name: 'Accel time', dimension: 'time', defaultValue: '0.12 s' },
      ],
      outputs: [
        { id: 'speed', symbol: 'v', name: 'Peak speed', dimension: 'speed' },
        { id: 'acceleration', symbol: 'a', name: 'Acceleration', dimension: 'acceleration' },
      ],
      solve: (v) => {
        const profile = trapezoid({ distance: v.distance, moveTime: v.move, accelTime: v.accel })
        return { speed: profile.peakVelocity, acceleration: profile.acceleration }
      },
      advise: (inputs) => {
        const profile = trapezoid({ distance: inputs.distance, moveTime: inputs.move, accelTime: inputs.accel })
        return profile.clamped
          ? 'Accel time was longer than half the move, so this is a triangular profile.'
          : null
      },
    },
  },
  {
    id: 'motor-rms',
    topic: 'Motion',
    title: 'Motor RMS torque and reflected inertia',
    keywords: ['motor', 'servo', 'stepper', 'rms torque', 'inertia ratio', 'motion profile', 'sizing'],
    latex: String.raw`J=m\left(\dfrac{\ell}{2\pi}\right)^{2},\quad T_{rms}=\sqrt{\dfrac{\sum T^{2}t}{t_{cycle}}},\quad v=\dfrac{1.5\,s}{t}`,
    variables: [
      { symbol: 'J', name: 'Reflected inertia', meaning: 'Load mass seen at the screw. A gearbox divides the result by the ratio squared.', unit: 'kg·m²' },
      { symbol: 'm', name: 'Moving mass', meaning: 'Carriage, payload, and belt mass when you include it.', unit: 'kg' },
      { symbol: 'ℓ', name: 'Lead', meaning: 'Screw advance in one revolution. A belt or rack uses the pitch radius instead.', unit: 'm' },
      { symbol: 'T', name: 'Torque', meaning: 'Shaft torque in one piece of the cycle: accel, coast, decel, or dwell.', unit: 'N·m' },
      { symbol: 't', name: 'Segment time', meaning: 'Duration of that piece. The dwell is included.', unit: 's' },
      { symbol: 'v', name: 'Peak speed', meaning: '1.5 s/t when accel, coast, and decel each take a third of the move.', unit: 'm/s' },
      { symbol: 's', name: 'Move distance', meaning: 'Rest-to-rest travel.', unit: 'm' },
      { symbol: 'η', name: 'Efficiency', meaning: 'Mechanism or gearbox efficiency. It divides the load torque, not the inertia.', unit: '1' },
    ],
    assumptions: [
      'Symmetric trapezoid. RMS is over the full cycle, so a long dwell at holding torque still heats the motor.',
      'Oriental Motor’s worked cycle (Johann Tang, Motor Sizing Basics Part 3, 27 Feb 2020) uses 0.13 N·m load torque and 0.72 N·m acceleration torque for 0.1 s, a 1.9 s coast, a 0.1 s decel, and a 2.5 s cycle: 0.85 N·m peak and 0.24 N·m RMS.',
      'Reflected screw inertia ignores the screw’s own spin until you add diameter, length, and density.',
    ],
    rich: { id: 'motor' },
  },
  {
    id: 'pneumatic-extend',
    topic: 'Pneumatics',
    title: 'Cylinder extend force',
    keywords: ['air', 'bore', 'piston'],
    latex: String.raw`F=\eta P\dfrac{\pi D^{2}}{4}`,
    variables: [
      { symbol: 'P', name: 'Gauge pressure', unit: 'Pa, psi' },
      { symbol: 'D', name: 'Bore', unit: 'm, in' },
      { symbol: 'η', name: 'Efficiency for seal friction', unit: '—' },
    ],
    assumptions: [
      'Theoretical piston force times an efficiency. 0.85 is a reasonable first cut. A catalog force curve is better.',
      'No back-pressure on the exhaust port.',
    ],
    rich: { id: 'pneumatic', params: { side: 'extend' } },
  },
  {
    id: 'pneumatic-retract',
    topic: 'Pneumatics',
    title: 'Cylinder retract force',
    keywords: ['rod', 'annulus', 'pull'],
    latex: String.raw`F=\eta P\dfrac{\pi}{4}(D^{2}-d^{2})`,
    variables: [
      { symbol: 'D', name: 'Bore', unit: 'm' },
      { symbol: 'd', name: 'Rod diameter', unit: 'm' },
      { symbol: 'P', name: 'Gauge pressure', unit: 'Pa' },
    ],
    assumptions: ['Same efficiency model as extend. Retract uses the annular area.'],
    rich: { id: 'pneumatic', params: { side: 'retract' } },
  },
  {
    id: 'belt-speed',
    topic: 'Power transmission',
    title: 'Belt or pulley speed',
    keywords: ['pulley', 'linear', 'timing belt'],
    latex: String.raw`v=\dfrac{D}{2}\omega`,
    variables: [
      { symbol: 'D', name: 'Pitch diameter', unit: 'm' },
      { symbol: 'ω', name: 'Angular speed', unit: 'rad/s, rpm' },
      { symbol: 'v', name: 'Belt speed', unit: 'm/s' },
    ],
    assumptions: ['No slip. Use the pitch diameter, not the outside diameter of a timing pulley.'],
    generic: {
      inputs: [
        { id: 'diameter', symbol: 'D', name: 'Pitch diameter', dimension: 'length', defaultValue: '40 mm' },
        { id: 'speed', symbol: 'ω', name: 'Speed', dimension: 'angularVelocity', defaultValue: '600 rpm' },
      ],
      outputs: [{ id: 'velocity', symbol: 'v', name: 'Belt speed', dimension: 'speed' }],
      solve: (v) => ({ velocity: beltSpeed(v.diameter, v.speed) }),
    },
  },
  {
    id: 'belt-ratio',
    topic: 'Power transmission',
    title: 'Belt ratio',
    keywords: ['pulley', 'ratio'],
    latex: String.raw`\dfrac{T_{out}}{T_{in}}=\dfrac{D_{out}}{D_{in}}\qquad \dfrac{\omega_{out}}{\omega_{in}}=\dfrac{D_{in}}{D_{out}}`,
    variables: [
      { symbol: 'D', name: 'Pitch diameters', unit: 'm' },
    ],
    assumptions: ['No slip, no belt efficiency in the ratio itself. Apply efficiency on torque separately.'],
    generic: {
      inputs: [
        { id: 'driver', symbol: 'Din', name: 'Driver pitch diameter', dimension: 'length', defaultValue: '30 mm' },
        { id: 'driven', symbol: 'Dout', name: 'Driven pitch diameter', dimension: 'length', defaultValue: '60 mm' },
      ],
      outputs: [
        { id: 'torqueRatio', symbol: 'Tr', name: 'Torque ratio', dimension: 'dimensionless' },
        { id: 'speedRatio', symbol: 'ωr', name: 'Speed ratio out/in', dimension: 'dimensionless' },
      ],
      solve: (v) => {
        const torqueRatio = beltRatio(v.driver, v.driven)
        return { torqueRatio, speedRatio: 1 / torqueRatio }
      },
    },
  },
  {
    id: 'belt-torque',
    topic: 'Power transmission',
    title: 'Belt torque from belt force',
    keywords: ['tension', 'pulley'],
    latex: String.raw`T=\dfrac{F D}{2\eta}`,
    variables: [
      { symbol: 'F', name: 'Effective belt force', unit: 'N' },
      { symbol: 'D', name: 'Pitch diameter', unit: 'm' },
      { symbol: 'η', name: 'Drive efficiency', unit: '—' },
    ],
    assumptions: ['F is the net force doing work, tight side minus slack side, not the total tension.'],
    generic: {
      inputs: [
        { id: 'force', symbol: 'F', name: 'Effective force', dimension: 'force', defaultValue: '200 N' },
        { id: 'diameter', symbol: 'D', name: 'Pitch diameter', dimension: 'length', defaultValue: '50 mm' },
        { id: 'efficiency', symbol: 'η', name: 'Efficiency', dimension: 'dimensionless', defaultValue: '0.95' },
      ],
      outputs: [{ id: 'torque', symbol: 'T', name: 'Shaft torque', dimension: 'torque' }],
      solve: (v) => ({ torque: beltTorque(v.force, v.diameter, v.efficiency) }),
    },
  },
  {
    id: 'screw-speed',
    topic: 'Power transmission',
    title: 'Leadscrew linear speed',
    keywords: ['ballscrew', 'lead', 'pitch'],
    latex: String.raw`v=n\ell`,
    variables: [
      { symbol: 'n', name: 'Shaft speed in revolutions per time', unit: 'rpm, Hz' },
      { symbol: 'ℓ', name: 'Lead', unit: 'm/rev' },
      { symbol: 'v', name: 'Linear speed', unit: 'm/s' },
    ],
    assumptions: ['Direct drive. A belt or gear reduction belongs in the shaft speed you type.'],
    generic: {
      inputs: [
        { id: 'speed', symbol: 'n', name: 'Shaft speed', dimension: 'angularVelocity', defaultValue: '600 rpm' },
        { id: 'lead', symbol: 'ℓ', name: 'Lead', dimension: 'length', defaultValue: '10 mm' },
      ],
      outputs: [{ id: 'velocity', symbol: 'v', name: 'Linear speed', dimension: 'speed' }],
      solve: (v) => ({ velocity: screwLinearSpeed(v.speed / (2 * Math.PI), v.lead) }),
    },
  },
  {
    id: 'screw-torque',
    topic: 'Power transmission',
    title: 'Leadscrew torque',
    keywords: ['ballscrew', 'efficiency', 'thrust'],
    latex: String.raw`T=\dfrac{F\ell}{2\pi\eta}`,
    variables: [
      { symbol: 'F', name: 'Axial force', unit: 'N' },
      { symbol: 'ℓ', name: 'Lead', unit: 'm/rev' },
      { symbol: 'η', name: 'Efficiency', unit: '—' },
    ],
    assumptions: [
      'A ballscrew is often near 0.9. An Acme screw with sliding friction is often 0.3 to 0.5, and it can be lower.',
      'This is the torque to push a steady force. Inertia torque is in the motor calculator.',
    ],
    generic: {
      inputs: [
        { id: 'force', symbol: 'F', name: 'Axial force', dimension: 'force', defaultValue: '500 N' },
        { id: 'lead', symbol: 'ℓ', name: 'Lead', dimension: 'length', defaultValue: '5 mm' },
        { id: 'efficiency', symbol: 'η', name: 'Efficiency', dimension: 'dimensionless', defaultValue: '0.9' },
      ],
      outputs: [{ id: 'torque', symbol: 'T', name: 'Torque', dimension: 'torque' }],
      solve: (v) => ({ torque: screwDriveTorque(v.force, v.lead, v.efficiency) }),
    },
  },
  {
    id: 'screw-lock',
    topic: 'Power transmission',
    title: 'Square-thread self-locking',
    keywords: ['backdrive', 'acme', 'lead angle'],
    latex: String.raw`\lambda=\arctan\!\left(\dfrac{\ell}{\pi d_{m}}\right)\qquad \text{locks if }\mu\ge\tan\lambda`,
    variables: [
      { symbol: 'ℓ', name: 'Lead', unit: 'm' },
      { symbol: 'dm', name: 'Mean thread diameter', unit: 'm' },
      { symbol: 'μ', name: 'Thread friction coefficient', unit: '—' },
    ],
    assumptions: [
      'Square thread, collar friction ignored. An Acme thread is close but not identical.',
      'A ballscrew with η near 0.9 will backdrive. Do not use this check to skip a brake.',
    ],
    generic: {
      inputs: [
        { id: 'lead', symbol: 'ℓ', name: 'Lead', dimension: 'length', defaultValue: '2 mm' },
        { id: 'diameter', symbol: 'dm', name: 'Mean diameter', dimension: 'length', defaultValue: '12 mm' },
        { id: 'friction', symbol: 'μ', name: 'Friction coefficient', dimension: 'dimensionless', defaultValue: '0.15' },
      ],
      outputs: [
        { id: 'angle', symbol: 'λ', name: 'Lead angle', dimension: 'angle' },
        { id: 'tangent', symbol: 'tan λ', name: 'Tangent of lead angle', dimension: 'dimensionless' },
      ],
      solve: (v) => {
        const result = squareThreadLock(v.lead, v.diameter, v.friction)
        return { angle: result.angle, tangent: result.tangent }
      },
      advise: (inputs) => {
        const result = squareThreadLock(inputs.lead, inputs.diameter, inputs.friction)
        return result.locks
          ? 'Self-locking on this square-thread model. Collar friction was ignored, so the real joint is slightly more locking.'
          : 'Not self-locking. It can backdrive. Add a brake if the load must hold.'
      },
    },
  },
  {
    id: 'gear-ratio',
    topic: 'Power transmission',
    title: 'Spur gear ratio',
    keywords: ['teeth', 'reduction', 'torque'],
    latex: String.raw`\omega_{out}=\omega_{in}\dfrac{N_{in}}{N_{out}}\qquad T_{out}=T_{in}\dfrac{N_{out}}{N_{in}}\eta`,
    variables: [
      { symbol: 'N', name: 'Tooth counts', unit: '—' },
      { symbol: 'η', name: 'Mesh efficiency', unit: '—' },
    ],
    assumptions: ['One external mesh. A planetary or worm stage is not this formula. Idler gears do not change the ratio.'],
    generic: {
      inputs: [
        { id: 'teethIn', symbol: 'Nin', name: 'Driver teeth', dimension: 'dimensionless', defaultValue: '20' },
        { id: 'teethOut', symbol: 'Nout', name: 'Driven teeth', dimension: 'dimensionless', defaultValue: '60' },
        { id: 'speed', symbol: 'ω', name: 'Driver speed', dimension: 'angularVelocity', defaultValue: '1800 rpm' },
        { id: 'torque', symbol: 'T', name: 'Driver torque', dimension: 'torque', defaultValue: '2 N m' },
        { id: 'efficiency', symbol: 'η', name: 'Efficiency', dimension: 'dimensionless', defaultValue: '0.97' },
      ],
      outputs: [
        { id: 'omegaOut', symbol: 'ωout', name: 'Driven speed', dimension: 'angularVelocity' },
        { id: 'torqueOut', symbol: 'Tout', name: 'Driven torque', dimension: 'torque' },
      ],
      solve: (v) => {
        const result = gearSet({
          teethIn: v.teethIn,
          teethOut: v.teethOut,
          omegaIn: v.speed,
          torqueIn: v.torque,
          efficiency: v.efficiency,
        })
        return { omegaOut: result.omegaOut, torqueOut: result.torqueOut }
      },
    },
  },
  {
    id: 'gear-module',
    topic: 'Power transmission',
    title: 'Module and pitch diameter',
    keywords: ['module', 'spur', 'pitch'],
    latex: String.raw`d=mN`,
    variables: [
      { symbol: 'm', name: 'Module', unit: 'mm' },
      { symbol: 'N', name: 'Teeth', unit: '—' },
      { symbol: 'd', name: 'Pitch diameter', unit: 'mm' },
    ],
    assumptions: ['Standard spur or helical reference diameter. Module and diametral pitch are not mixed in one gear.'],
    generic: {
      inputs: [
        { id: 'module', symbol: 'm', name: 'Module', dimension: 'length', defaultValue: '2 mm' },
        { id: 'teeth', symbol: 'N', name: 'Teeth', dimension: 'dimensionless', defaultValue: '30' },
      ],
      outputs: [{ id: 'diameter', symbol: 'd', name: 'Pitch diameter', dimension: 'length' }],
      solve: (v) => ({ diameter: modulePitchDiameter(v.module, v.teeth) }),
    },
  },
  {
    id: 'gear-dp',
    topic: 'Power transmission',
    title: 'Diametral pitch and pitch diameter',
    keywords: ['diametral', 'DP', 'inch gear'],
    latex: String.raw`d=\dfrac{N}{P_{d}}`,
    variables: [
      { symbol: 'Pd', name: 'Diametral pitch', unit: '1/in' },
      { symbol: 'N', name: 'Teeth', unit: '—' },
      { symbol: 'd', name: 'Pitch diameter', unit: 'in' },
    ],
    assumptions: ['Inch spur gear. A 20 tooth, 16 DP gear has a 1.25 inch pitch diameter.'],
    generic: {
      inputs: [
        { id: 'pitch', symbol: 'Pd', name: 'Diametral pitch', dimension: 'perLength', defaultValue: '0.63 / mm' },
        { id: 'teeth', symbol: 'N', name: 'Teeth', dimension: 'dimensionless', defaultValue: '20' },
      ],
      outputs: [{ id: 'diameter', symbol: 'd', name: 'Pitch diameter', dimension: 'length' }],
      solve: (v) => ({ diameter: diametralPitchDiameter(v.pitch, v.teeth) }),
    },
  },
  {
    id: 'frequency-sdof',
    topic: 'Natural frequency',
    title: 'Single degree of freedom',
    keywords: ['natural frequency', 'spring mass', 'fn'],
    latex: String.raw`f_{n}=\dfrac{1}{2\pi}\sqrt{\dfrac{k}{m}}`,
    variables: [
      { symbol: 'k', name: 'Stiffness', unit: 'N/m' },
      { symbol: 'm', name: 'Mass', unit: 'kg' },
    ],
    assumptions: ['Undamped. A little damping does not move the frequency much. It does move the resonance amplitude.'],
    generic: {
      inputs: [
        { id: 'stiffness', symbol: 'k', name: 'Stiffness', dimension: 'stiffness', defaultValue: '20 N/mm' },
        { id: 'mass', symbol: 'm', name: 'Mass', dimension: 'mass', defaultValue: '2 kg' },
      ],
      outputs: [{ id: 'hertz', symbol: 'fn', name: 'Natural frequency', dimension: 'frequency' }],
      solve: (v) => ({ hertz: sdofFrequency(v.stiffness, v.mass).hertz }),
    },
  },
  {
    id: 'frequency-tip',
    topic: 'Natural frequency',
    title: 'Cantilever with a tip mass',
    keywords: ['beam', 'end mass', 'fixture arm'],
    latex: String.raw`k=\dfrac{3EI}{L^{3}}\qquad f_{n}=\dfrac{1}{2\pi}\sqrt{\dfrac{k}{m}}`,
    variables: [
      { symbol: 'E', name: 'Modulus', unit: 'Pa' },
      { symbol: 'I', name: 'Second moment', unit: 'm⁴' },
      { symbol: 'L', name: 'Length', unit: 'm' },
      { symbol: 'm', name: 'Tip mass', unit: 'kg' },
    ],
    assumptions: [
      'Beam mass neglected beside the tip mass. A heavy extrusion with a light nest is the opposite case.',
      'Same Euler-Bernoulli stiffness as the static cantilever.',
    ],
    generic: {
      inputs: [
        { id: 'modulus', symbol: 'E', name: 'Modulus', dimension: 'pressure', defaultValue: '69 GPa' },
        { id: 'inertia', symbol: 'I', name: 'Second moment', dimension: 'secondMoment', defaultValue: '1.84e-8 m^4' },
        { id: 'length', symbol: 'L', name: 'Length', dimension: 'length', defaultValue: '400 mm' },
        { id: 'mass', symbol: 'm', name: 'Tip mass', dimension: 'mass', defaultValue: '1 kg' },
      ],
      outputs: [{ id: 'hertz', symbol: 'fn', name: 'Natural frequency', dimension: 'frequency' }],
      solve: (v) => ({ hertz: cantileverTipFrequency(v.modulus, v.inertia, v.length, v.mass).hertz }),
    },
  },
  {
    id: 'frequency-ss-beam',
    topic: 'Natural frequency',
    title: 'Simply supported beam, first mode',
    keywords: ['beam frequency', 'distributed mass'],
    latex: String.raw`f_{1}=\dfrac{\pi}{2}\sqrt{\dfrac{EI}{\mu L^{4}}}`,
    variables: [
      { symbol: 'μ', name: 'Mass per length', unit: 'kg/m' },
      { symbol: 'EI', name: 'Flexural rigidity', unit: 'N·m²' },
    ],
    assumptions: ['Uniform beam, no added mass, pinned ends, Euler-Bernoulli. The first mode only.'],
    generic: {
      inputs: [
        { id: 'modulus', symbol: 'E', name: 'Modulus', dimension: 'pressure', defaultValue: '200 GPa' },
        { id: 'inertia', symbol: 'I', name: 'Second moment', dimension: 'secondMoment', defaultValue: '1e-8 m^4' },
        { id: 'mu', symbol: 'μ', name: 'Mass per length', dimension: 'linearDensity', defaultValue: '2 kg/m' },
        { id: 'length', symbol: 'L', name: 'Length', dimension: 'length', defaultValue: '1 m' },
      ],
      outputs: [{ id: 'hertz', symbol: 'f1', name: 'First natural frequency', dimension: 'frequency' }],
      solve: (v) => ({ hertz: simplySupportedBeamFrequency(v.modulus, v.inertia, v.mu, v.length).hertz }),
    },
  },
  {
    id: 'frequency-cantilever-beam',
    topic: 'Natural frequency',
    title: 'Cantilever beam, self-weight mode',
    keywords: ['cantilever frequency', 'distributed'],
    latex: String.raw`f_{1}=\dfrac{1.875^{2}}{2\pi}\sqrt{\dfrac{EI}{\mu L^{4}}}`,
    variables: [
      { symbol: 'μ', name: 'Mass per length', unit: 'kg/m' },
    ],
    assumptions: [
      'Uniform cantilever, no tip mass. The coefficient is (1.875104)².',
      'A real fixture arm usually has both beam mass and a nest. Add the stiffness and mass in the single-degree model if one dominates.',
    ],
    generic: {
      inputs: [
        { id: 'modulus', symbol: 'E', name: 'Modulus', dimension: 'pressure', defaultValue: '69 GPa' },
        { id: 'inertia', symbol: 'I', name: 'Second moment', dimension: 'secondMoment', defaultValue: '1.06e-7 m^4' },
        { id: 'mu', symbol: 'μ', name: 'Mass per length', dimension: 'linearDensity', defaultValue: '2 kg/m' },
        { id: 'length', symbol: 'L', name: 'Length', dimension: 'length', defaultValue: '800 mm' },
      ],
      outputs: [{ id: 'hertz', symbol: 'f1', name: 'First natural frequency', dimension: 'frequency' }],
      solve: (v) => ({ hertz: cantileverBeamFrequency(v.modulus, v.inertia, v.mu, v.length).hertz }),
    },
  },
  {
    id: 'locating-pins',
    topic: 'Fixtures',
    title: 'Round and diamond locating pins',
    keywords: ['dowel', 'locating pin', 'diamond pin', 'relieved pin', '2-pin locating', 'land', 'float'],
    latex: String.raw`w=\dfrac{Cd}{V},\quad \delta=\dfrac{C}{2},\quad \theta=\arctan\dfrac{C}{2L}`,
    variables: [
      { symbol: 'C', name: 'Diametral clearance', meaning: 'Hole diameter minus pin diameter. Tight uses the smallest hole and the largest pin.', unit: 'mm' },
      { symbol: 'd', name: 'Diamond pin diameter', meaning: 'Largest diamond pin, used in the land formula.', unit: 'mm' },
      { symbol: 'V', name: 'Center mismatch', meaning: 'Part center-distance tolerance plus the fixture tolerance.', unit: 'mm' },
      { symbol: 'w', name: 'Land width', meaning: 'Maximum diamond land that still assembles. w = C d / V.', unit: 'mm' },
      { symbol: 'δ', name: 'Radial float', meaning: 'Half the loosest round-pin clearance.', unit: 'mm' },
      { symbol: 'L', name: 'Center distance', meaning: 'Nominal distance between the two pins.', unit: 'mm' },
      { symbol: 'θ', name: 'Angular float', meaning: 'Rotation about the round pin from the diamond-pin clearance.', unit: 'degrees' },
    ],
    assumptions: [
      'Carr Lane diamond-pin relief and the same small-clearance relation used in fixture design. C in the land formula is the tight clearance.',
      'Float uses the loose clearance. This is not a GD&T true-position stack. You enter the center tolerances.',
    ],
    rich: { id: 'locating' },
  },
  {
    id: 'spur-lewis',
    topic: 'Gears',
    title: 'Lewis bending and pitch-point contact',
    keywords: ['spur gear', 'lewis', 'hertz', 'contact stress', 'pitting', 'tooth bending', 'module', 'velocity factor'],
    latex: String.raw`\sigma=\dfrac{K_v W_t}{F m Y},\quad \sigma_C=-C_p\sqrt{\dfrac{K_v W_t}{F\cos\phi}\left(\dfrac{1}{r_1}+\dfrac{1}{r_2}\right)}`,
    variables: [
      { symbol: 'σ', name: 'Bending stress', meaning: 'Lewis bending stress at the tooth root, with the Barth velocity factor on the load.', unit: 'MPa' },
      { symbol: 'Kv', name: 'Velocity factor', meaning: 'Barth multiplier. Cast is largest. Shaved or ground is closest to 1.', unit: '1' },
      { symbol: 'Wt', name: 'Transmitted load', meaning: 'Tangential force at the pitch circle.', unit: 'N' },
      { symbol: 'F', name: 'Face width', meaning: 'Width of the narrower member.', unit: 'mm' },
      { symbol: 'm', name: 'Module', meaning: 'Pitch diameter divided by the number of teeth.', unit: 'mm' },
      { symbol: 'Y', name: 'Lewis form factor', meaning: 'Shigley Table 14-2 for 20° full-depth teeth. Used with the module.', unit: '1' },
      { symbol: 'σC', name: 'Contact stress', meaning: 'Compressive Hertz stress at the pitch point. The sign is negative.', unit: 'MPa' },
      { symbol: 'Cp', name: 'Elastic coefficient', meaning: 'From the two Young moduli and Poisson ratios.', unit: 'MPa^0.5' },
      { symbol: 'φ', name: 'Pressure angle', meaning: '20° for the Lewis table used here.', unit: 'degrees' },
      { symbol: 'r1', name: 'Pinion radius of curvature', meaning: 'Pitch radius times sin of the pressure angle.', unit: 'mm' },
      { symbol: 'r2', name: 'Gear radius of curvature', meaning: 'Gear pitch radius times sin of the pressure angle.', unit: 'mm' },
    ],
    assumptions: [
      'Shigley Eqs. 14-8 and 14-14. Kv is the Barth load multiplier, Eqs. 14-6a to 14-6d, not the later AGMA reciprocal.',
      'Y is Table 14-2. It is not the AGMA J factor. Contact stress is reported at the pitch point only.',
    ],
    rich: { id: 'spur' },
  },
  {
    id: 'gear-train',
    topic: 'Gears',
    title: 'Gear train speed and torque',
    keywords: ['gear train', 'gearbox', 'reduction', 'ratio', 'idler', 'compound', 'center distance'],
    latex: String.raw`\dfrac{n_{in}}{n_{out}}=\prod\dfrac{N_{driven}}{N_{driver}},\quad T_{out}=T_{in}\prod\dfrac{N_{driven}}{N_{driver}}\eta,\quad a=\dfrac{m}{2}(N_1+N_2)`,
    variables: [
      { symbol: 'n', name: 'Shaft speed', meaning: 'Revolutions per minute. An external mesh multiplies speed by the driver teeth over the driven teeth.', unit: 'rpm' },
      { symbol: 'N', name: 'Teeth', meaning: 'Tooth count of one gear. An idler appears twice and cancels in the product.', unit: '1' },
      { symbol: 'T', name: 'Torque', meaning: 'Shaft torque. It grows with the tooth ratio and with each mesh efficiency.', unit: 'N·m' },
      { symbol: 'η', name: 'Mesh efficiency', meaning: 'Power kept at one external mesh. A compound shaft does not apply it again.', unit: '1' },
      { symbol: 'a', name: 'Center distance', meaning: 'Half the sum of the pitch diameters when the modules match.', unit: 'mm' },
      { symbol: 'm', name: 'Module', meaning: 'Pitch diameter divided by tooth count. Meshing gears share it.', unit: 'mm' },
      { symbol: 'd', name: 'Pitch diameter', meaning: 'Module times tooth count.', unit: 'mm' },
      { symbol: 'V', name: 'Pitch-line velocity', meaning: 'π d n, with diameter in metres and speed in revolutions per second.', unit: 'm/s' },
    ],
    assumptions: [
      'External spur meshes. Each mesh reverses rotation. Compound gears share speed, direction, and shaft torque.',
      'An idler changes direction and drops out of the ratio. Efficiency compounds across meshes and does not change the speed ratio.',
    ],
    rich: { id: 'train' },
  },
  {
    id: 'belt-chain',
    topic: 'Gears',
    title: 'Belt and chain length, wrap, and tension',
    keywords: ['belt', 'chain', 'timing belt', 'v belt', 'roller chain', 'htd', 'sprocket', 'center distance'],
    latex: String.raw`L=2C+\dfrac{\pi}{2}(D+d)+\dfrac{(D-d)^{2}}{4C},\quad \dfrac{F_1}{F_2}=e^{f\varphi},\quad \dfrac{\Delta v}{v}=1-\cos\dfrac{\pi}{N}`,
    variables: [
      { symbol: 'L', name: 'Length', meaning: 'Open belt length, or chain length in pitches.', unit: 'm' },
      { symbol: 'C', name: 'Center distance', meaning: 'Distance between the two shafts.', unit: 'm' },
      { symbol: 'D', name: 'Large diameter', meaning: 'Pitch diameter of the larger pulley or sprocket.', unit: 'm' },
      { symbol: 'd', name: 'Small diameter', meaning: 'Pitch diameter of the smaller pulley or sprocket. For a timing belt it is pitch times teeth over π.', unit: 'm' },
      { symbol: 'F1', name: 'Tight tension', meaning: 'The loaded side of the belt.', unit: 'N' },
      { symbol: 'F2', name: 'Slack tension', meaning: 'The return side. Their ratio is e to the friction times the wrap.', unit: 'N' },
      { symbol: 'f', name: 'Friction', meaning: 'Effective friction. A V-groove is already included when you type the groove value.', unit: '1' },
      { symbol: 'φ', name: 'Wrap', meaning: 'Contact angle on the pulley, in radians in the exponent.', unit: 'rad' },
      { symbol: 'N', name: 'Sprocket teeth', meaning: 'Tooth count used for the chordal ripple.', unit: '1' },
    ],
    assumptions: [
      'Open belt between two pulleys. Chain length uses the standard pitch formula and rounds up to an even count.',
      'Shigley Example 17-4: 10 hp times a 1.3 service factor is 13 hp, and 4.87 hp per belt needs 3 belts. Example 17-5: 90 hp times 1.3 times 1.5 is 175.5 hp.',
    ],
    rich: { id: 'beltdrive' },
  },
  {
    id: 'sheet-bend',
    topic: 'Structures',
    title: 'Sheet metal bend allowance',
    keywords: ['sheet metal', 'bend allowance', 'k factor', 'bend deduction', 'flat pattern'],
    latex: String.raw`BA=\theta\dfrac{\pi}{180}(R+KT),\qquad BD=2\tan\dfrac{\theta}{2}(R+T)-BA`,
    variables: [
      { symbol: 'BA', name: 'Bend allowance', meaning: 'Arc length of the neutral axis.', unit: 'mm' },
      { symbol: 'θ', name: 'Bend angle', meaning: 'The angle the sheet turns through.', unit: 'deg' },
      { symbol: 'R', name: 'Inside radius', meaning: 'Radius on the inside of the bend.', unit: 'mm' },
      { symbol: 'K', name: 'K-factor', meaning: 'Neutral-axis position as a fraction of thickness, from the inside.', unit: '1' },
      { symbol: 'T', name: 'Thickness', meaning: 'Sheet thickness. Call it in millimetres on the drawing.', unit: 'mm' },
      { symbol: 'BD', name: 'Bend deduction', meaning: 'Subtracted from the sum of the outside flanges.', unit: 'mm' },
    ],
    assumptions: [
      'Air-bend geometry. A measured coupon on the real die replaces the K you started with.',
    ],
    rich: { id: 'sheet' },
  },
]

export const TOPICS = [...new Set(EQUATIONS.map((equation) => equation.topic))]

export function equationById(id: string): Equation | undefined {
  return EQUATIONS.find((equation) => equation.id === id)
}

export function filterEquations(query: string, topic: string | null): Equation[] {
  const needle = query.trim().toLowerCase()
  return EQUATIONS.filter((equation) => {
    if (topic && equation.topic !== topic) return false
    if (!needle) return true
    const haystack = [
      equation.title,
      equation.topic,
      equation.latex,
      ...equation.keywords,
      ...equation.variables.flatMap((variable) => [variable.symbol, variable.name, variable.unit]),
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(needle)
  })
}
