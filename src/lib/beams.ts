import { invertScalar } from '@/lib/invert'

/**
 * Euler-Bernoulli beam formulas from the standard appendix cases
 * (Hibbeler / Gere / AISC beam diagrams). Shear deflection is omitted.
 */

export const BEAM_ASSUMPTIONS = [
  'Euler-Bernoulli beam: plane sections stay plane, and shear deflection is ignored.',
  'The section is prismatic and the material is linear-elastic and homogeneous.',
  'Deflection stays small relative to the span. Supports match the ideal case: pins do not settle, fixed ends do not rotate.',
  'Positive moment on the plot is sagging (tension on the bottom fiber).',
]

export const BEAM_CASES = [
  {
    id: 'cantilever-point',
    label: 'Cantilever, point load at the free end',
    load: 'force',
    latex: String.raw`\delta_{max}=\dfrac{PL^{3}}{3EI}\qquad M_{max}=PL`,
  },
  {
    id: 'cantilever-udl',
    label: 'Cantilever, uniform load',
    load: 'line',
    latex: String.raw`\delta_{max}=\dfrac{wL^{4}}{8EI}\qquad M_{max}=\dfrac{wL^{2}}{2}`,
  },
  {
    id: 'simple-center',
    label: 'Simply supported, center point load',
    load: 'force',
    latex: String.raw`\delta_{max}=\dfrac{PL^{3}}{48EI}\qquad M_{max}=\dfrac{PL}{4}`,
  },
  {
    id: 'simple-offset',
    label: 'Simply supported, offset point load',
    load: 'force',
    latex: String.raw`\delta_{max}=\dfrac{Pb(L^{2}-b^{2})^{3/2}}{9\sqrt{3}EIL}\qquad M_{max}=\dfrac{Pab}{L}`,
  },
  {
    id: 'simple-udl',
    label: 'Simply supported, uniform load',
    load: 'line',
    latex: String.raw`\delta_{max}=\dfrac{5wL^{4}}{384EI}\qquad M_{max}=\dfrac{wL^{2}}{8}`,
  },
  {
    id: 'fixed-center',
    label: 'Fixed-fixed, center point load',
    load: 'force',
    latex: String.raw`\delta_{max}=\dfrac{PL^{3}}{192EI}\qquad M_{end}=M_{mid}=\dfrac{PL}{8}`,
  },
  {
    id: 'fixed-udl',
    label: 'Fixed-fixed, uniform load',
    load: 'line',
    latex: String.raw`\delta_{max}=\dfrac{wL^{4}}{384EI}\qquad M_{end}=\dfrac{wL^{2}}{12}\qquad M_{mid}=\dfrac{wL^{2}}{24}`,
  },
] as const

export type BeamCaseId = (typeof BEAM_CASES)[number]['id']

export type BeamInput = {
  caseId: BeamCaseId
  length: number
  load: number
  /** Distance from the left support to an offset point load. */
  offset?: number
  flexuralRigidity: number
}

export type BeamSample = {
  x: number
  deflection: number
  moment: number
  shear: number
}

export type BeamResult = {
  caseId: BeamCaseId
  deflectionMax: number
  deflectionAt: number
  momentMax: number
  shearMax: number
  samples: BeamSample[]
}

type Station = { deflection: number; moment: number; shear: number }

function requirePositive(name: string, value: number) {
  if (!(value > 0) || !Number.isFinite(value)) {
    throw new Error(`${name} must be a positive number.`)
  }
}

function station(input: BeamInput, x: number): Station {
  const L = input.length
  const P = input.load
  const ei = input.flexuralRigidity
  const clamped = Math.min(Math.max(x, 0), L)

  switch (input.caseId) {
    case 'cantilever-point':
      return {
        shear: P,
        moment: -P * (L - clamped),
        deflection: (P * clamped * clamped * (3 * L - clamped)) / (6 * ei),
      }
    case 'cantilever-udl':
      return {
        shear: P * (L - clamped),
        moment: (-P * (L - clamped) ** 2) / 2,
        deflection: (P * clamped * clamped * (6 * L * L - 4 * L * clamped + clamped * clamped)) / (24 * ei),
      }
    case 'simple-center': {
      const left = clamped <= L / 2
      const xi = left ? clamped : L - clamped
      return {
        shear: left ? P / 2 : -P / 2,
        moment: (P / 2) * xi,
        deflection: (P * xi * (3 * L * L - 4 * xi * xi)) / (48 * ei),
      }
    }
    case 'simple-udl':
      return {
        shear: P * (L / 2 - clamped),
        moment: (P * clamped * (L - clamped)) / 2,
        deflection: (P * clamped * (L ** 3 - 2 * L * clamped * clamped + clamped ** 3)) / (24 * ei),
      }
    case 'fixed-center': {
      const left = clamped <= L / 2
      const xi = left ? clamped : L - clamped
      return {
        shear: left ? P / 2 : -P / 2,
        moment: (-P * L) / 8 + (P * xi) / 2,
        deflection: (P * xi * xi * (3 * L - 4 * xi)) / (48 * ei),
      }
    }
    case 'fixed-udl':
      return {
        shear: P * (L / 2 - clamped),
        moment: (-P * L * L) / 12 + (P * L * clamped) / 2 - (P * clamped * clamped) / 2,
        deflection: (P * clamped * clamped * (L - clamped) ** 2) / (24 * ei),
      }
    case 'simple-offset': {
      const a = input.offset ?? L / 2
      const b = L - a
      const leftReaction = (P * b) / L
      const rightReaction = (P * a) / L
      if (clamped <= a) {
        return {
          shear: leftReaction,
          moment: leftReaction * clamped,
          deflection: (P * b * clamped * (L * L - b * b - clamped * clamped)) / (6 * ei * L),
        }
      }
      const xr = L - clamped
      return {
        shear: -rightReaction,
        moment: rightReaction * xr,
        deflection: (P * a * xr * (L * L - a * a - xr * xr)) / (6 * ei * L),
      }
    }
  }
}

function closedFormMax(input: BeamInput): { deflection: number; at: number; moment: number; shear: number } {
  const { length: L, load: P, flexuralRigidity: ei } = input
  switch (input.caseId) {
    case 'cantilever-point':
      return { deflection: (P * L ** 3) / (3 * ei), at: L, moment: P * L, shear: P }
    case 'cantilever-udl':
      return { deflection: (P * L ** 4) / (8 * ei), at: L, moment: (P * L * L) / 2, shear: P * L }
    case 'simple-center':
      return { deflection: (P * L ** 3) / (48 * ei), at: L / 2, moment: (P * L) / 4, shear: P / 2 }
    case 'simple-udl':
      return { deflection: (5 * P * L ** 4) / (384 * ei), at: L / 2, moment: (P * L * L) / 8, shear: (P * L) / 2 }
    case 'fixed-center':
      return { deflection: (P * L ** 3) / (192 * ei), at: L / 2, moment: (P * L) / 8, shear: P / 2 }
    case 'fixed-udl':
      return { deflection: (P * L ** 4) / (384 * ei), at: L / 2, moment: (P * L * L) / 12, shear: (P * L) / 2 }
    case 'simple-offset': {
      const a = input.offset ?? L / 2
      const b = L - a
      const moment = (P * a * b) / L
      const shear = Math.max((P * b) / L, (P * a) / L)
      if (a >= b) {
        const x = Math.sqrt((L * L - b * b) / 3)
        const deflection = (P * b * (L * L - b * b) ** 1.5) / (9 * Math.sqrt(3) * ei * L)
        return { deflection, at: x, moment, shear }
      }
      const fromRight = Math.sqrt((L * L - a * a) / 3)
      const deflection = (P * a * (L * L - a * a) ** 1.5) / (9 * Math.sqrt(3) * ei * L)
      return { deflection, at: L - fromRight, moment, shear }
    }
  }
}

export function beamAnalysis(input: BeamInput, samples = 81): BeamResult {
  requirePositive('Length', input.length)
  requirePositive('Flexural rigidity EI', input.flexuralRigidity)
  if (!Number.isFinite(input.load) || input.load === 0) throw new Error('Load must be a non-zero number.')
  if (input.caseId === 'simple-offset') {
    const offset = input.offset ?? Number.NaN
    if (!(offset > 0) || !(offset < input.length)) {
      throw new Error('Place the point load between the supports.')
    }
  }

  const closed = closedFormMax(input)
  const count = Math.max(11, samples)
  const curve: BeamSample[] = []
  for (let index = 0; index < count; index += 1) {
    const x = (input.length * index) / (count - 1)
    const point = station(input, x)
    curve.push({ x, ...point })
  }

  return {
    caseId: input.caseId,
    deflectionMax: Math.abs(closed.deflection),
    deflectionAt: closed.at,
    momentMax: Math.abs(closed.moment),
    shearMax: Math.abs(closed.shear),
    samples: curve,
  }
}

export function beamCase(id: string) {
  return BEAM_CASES.find((entry) => entry.id === id) ?? null
}

/** Deflection is proportional to the load, so the load scales with the target deflection. */
export function beamLoadForDeflection(input: BeamInput, deflection: number): number {
  const current = beamAnalysis(input).deflectionMax
  if (!(current > 0)) throw new Error('The load produces no deflection to scale.')
  if (!(deflection > 0)) throw new Error('Target deflection must be positive.')
  return input.load * (deflection / current)
}

/** Span that produces a target maximum deflection. Length is not linear, so this is a bracketed solve. */
export function beamLengthForDeflection(input: BeamInput, deflection: number): number {
  if (!(deflection > 0)) throw new Error('Target deflection must be positive.')
  return invertScalar(
    (length) => beamAnalysis({ ...input, length }).deflectionMax,
    deflection,
    input.length,
    { min: input.length * 1e-3 },
  )
}
