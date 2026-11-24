/**
 * Section properties. Rectangular torsion uses Roark's thin-to-square
 * approximation: J = β a³ b and τ_max = T / (α a² b), a = short side.
 * The square-bar check is τ_max ≈ 4.80 T / a³.
 */

const ALPHA_TABLE: readonly [number, number][] = [
  [1, 0.208],
  [1.2, 0.219],
  [1.5, 0.231],
  [2, 0.246],
  [2.5, 0.258],
  [3, 0.267],
  [4, 0.282],
  [5, 0.291],
  [6, 0.299],
  [8, 0.307],
  [10, 0.312],
  [1e6, 1 / 3],
]

function alphaOf(ratio: number): number {
  if (ratio <= 1) return ALPHA_TABLE[0][1]
  for (let index = 1; index < ALPHA_TABLE.length; index += 1) {
    const [leftRatio, leftAlpha] = ALPHA_TABLE[index - 1]
    const [rightRatio, rightAlpha] = ALPHA_TABLE[index]
    if (ratio <= rightRatio) {
      const t = (ratio - leftRatio) / (rightRatio - leftRatio)
      return leftAlpha + t * (rightAlpha - leftAlpha)
    }
  }
  return 1 / 3
}

export type TorsionInfo = {
  j: number | null
  /** Shear stress per unit torque, Pa per N·m. Null when the model cannot support it. */
  tauPerTorque: number | null
  model: string
  warning: string | null
}

export type SectionProps = {
  label: string
  area: number
  ix: number
  iy: number
  cx: number
  cy: number
  sx: number
  sy: number
  rx: number
  ry: number
  torsion: TorsionInfo
  /** Catalog mass per length when the manufacturer published one. */
  massPerLength: number | null
  circular: boolean
  shape: SectionInput['shape']
}

export type SectionInput =
  | { shape: 'rectangle'; width: number; height: number }
  | { shape: 'round'; diameter: number }
  | { shape: 'tube'; outer: number; inner: number }
  | { shape: 'rect-tube'; width: number; height: number; wall: number }
  | {
      shape: 'i-beam'
      height: number
      flangeWidth: number
      flangeThickness: number
      webThickness: number
    }
  | {
      shape: 'extrusion'
      name: string
      depthX: number
      depthY: number
      area: number
      ix: number
      iy: number
      massPerLength: number | null
      it: number | null
      wt: number | null
    }

function positive(name: string, value: number) {
  if (!(value > 0) || !Number.isFinite(value)) throw new Error(`${name} must be positive.`)
}

function props(partial: {
  label: string
  area: number
  ix: number
  iy: number
  cx: number
  cy: number
  torsion: TorsionInfo
  massPerLength?: number | null
  circular: boolean
  shape: SectionInput['shape']
}): SectionProps {
  return {
    ...partial,
    massPerLength: partial.massPerLength ?? null,
    sx: partial.ix / partial.cx,
    sy: partial.iy / partial.cy,
    rx: Math.sqrt(partial.ix / partial.area),
    ry: Math.sqrt(partial.iy / partial.area),
  }
}

export function rectangularTorsion(width: number, height: number): { j: number; tauPerTorque: number } {
  const a = Math.min(width, height)
  const b = Math.max(width, height)
  const ratio = b / a
  const beta = 1 / 3 - (0.21 / ratio) * (1 - 1 / (12 * ratio ** 4))
  const alpha = alphaOf(ratio)
  return {
    j: beta * a ** 3 * b,
    tauPerTorque: 1 / (alpha * a * a * b),
  }
}

export function sectionProperties(input: SectionInput): SectionProps {
  switch (input.shape) {
    case 'rectangle': {
      positive('Width', input.width)
      positive('Height', input.height)
      const torsion = rectangularTorsion(input.width, input.height)
      return props({
        label: 'Rectangle',
        shape: input.shape,
        circular: false,
        area: input.width * input.height,
        ix: (input.width * input.height ** 3) / 12,
        iy: (input.height * input.width ** 3) / 12,
        cx: input.height / 2,
        cy: input.width / 2,
        torsion: {
          ...torsion,
          model: 'Saint-Venant rectangle (Roark α, β)',
          warning: 'Peak torsion shear is at the middle of the long side, not at the bending corner.',
        },
      })
    }
    case 'round': {
      positive('Diameter', input.diameter)
      const radius = input.diameter / 2
      const inertia = (Math.PI * input.diameter ** 4) / 64
      const polar = inertia * 2
      return props({
        label: 'Round bar',
        shape: input.shape,
        circular: true,
        area: Math.PI * radius * radius,
        ix: inertia,
        iy: inertia,
        cx: radius,
        cy: radius,
        torsion: {
          j: polar,
          tauPerTorque: radius / polar,
          model: 'Circular elastic torsion, τ = Tr/J',
          warning: null,
        },
      })
    }
    case 'tube': {
      positive('Outside diameter', input.outer)
      if (!(input.inner >= 0) || input.inner >= input.outer) {
        throw new Error('Inside diameter must be smaller than the outside diameter.')
      }
      const inertia = (Math.PI * (input.outer ** 4 - input.inner ** 4)) / 64
      const polar = inertia * 2
      const radius = input.outer / 2
      return props({
        label: 'Round tube',
        shape: input.shape,
        circular: true,
        area: (Math.PI * (input.outer ** 2 - input.inner ** 2)) / 4,
        ix: inertia,
        iy: inertia,
        cx: radius,
        cy: radius,
        torsion: {
          j: polar,
          tauPerTorque: radius / polar,
          model: 'Circular tube, τ = Tr/J at the outside',
          warning: null,
        },
      })
    }
    case 'rect-tube': {
      positive('Width', input.width)
      positive('Height', input.height)
      positive('Wall', input.wall)
      const innerW = input.width - 2 * input.wall
      const innerH = input.height - 2 * input.wall
      if (innerW <= 0 || innerH <= 0) throw new Error('Wall thickness closes off the tube.')
      const midW = input.width - input.wall
      const midH = input.height - input.wall
      const midlineArea = midW * midH
      const midlineLength = 2 * (midW + midH)
      const j = (4 * midlineArea ** 2 * input.wall) / midlineLength
      const thin = input.wall / Math.min(input.width, input.height) > 0.15
      return props({
        label: 'Rectangular tube',
        shape: input.shape,
        circular: false,
        area: input.width * input.height - innerW * innerH,
        ix: (input.width * input.height ** 3 - innerW * innerH ** 3) / 12,
        iy: (input.height * input.width ** 3 - innerH * innerW ** 3) / 12,
        cx: input.height / 2,
        cy: input.width / 2,
        torsion: {
          j,
          tauPerTorque: 1 / (2 * midlineArea * input.wall),
          model: 'Bredt closed thin wall, sharp corners',
          warning: thin
            ? 'Wall is thick relative to the section. Bredt understates the corner stress.'
            : 'Sharp-corner model. Real corner radii move the stress.',
        },
      })
    }
    case 'i-beam': {
      positive('Height', input.height)
      positive('Flange width', input.flangeWidth)
      positive('Flange thickness', input.flangeThickness)
      positive('Web thickness', input.webThickness)
      if (input.height <= 2 * input.flangeThickness) {
        throw new Error('Height must clear both flanges.')
      }
      if (input.flangeWidth <= input.webThickness) {
        throw new Error('Flange must be wider than the web.')
      }
      const webHeight = input.height - 2 * input.flangeThickness
      const ix =
        (input.flangeWidth * input.height ** 3 - (input.flangeWidth - input.webThickness) * webHeight ** 3) / 12
      const iy =
        (2 * input.flangeThickness * input.flangeWidth ** 3 + webHeight * input.webThickness ** 3) / 12
      const j =
        (2 * input.flangeWidth * input.flangeThickness ** 3 + webHeight * input.webThickness ** 3) / 3
      const tMax = Math.max(input.flangeThickness, input.webThickness)
      return props({
        label: 'I-beam',
        shape: input.shape,
        circular: false,
        area: 2 * input.flangeWidth * input.flangeThickness + webHeight * input.webThickness,
        ix,
        iy,
        cx: input.height / 2,
        cy: input.flangeWidth / 2,
        torsion: {
          j,
          tauPerTorque: tMax / j,
          model: 'Open thin-wall Saint-Venant, J ≈ Σbt³/3',
          warning: 'Warping restraint is ignored. On a short beam it often dominates Saint-Venant shear.',
        },
      })
    }
    case 'extrusion': {
      positive('Area', input.area)
      positive('Ix', input.ix)
      positive('Iy', input.iy)
      positive('Depth about x', input.depthX)
      positive('Depth about y', input.depthY)
      const hasWt = input.wt != null && input.wt > 0
      return props({
        label: input.name,
        shape: input.shape,
        circular: false,
        area: input.area,
        ix: input.ix,
        iy: input.iy,
        cx: input.depthX / 2,
        cy: input.depthY / 2,
        massPerLength: input.massPerLength,
        torsion: {
          j: input.it,
          tauPerTorque: hasWt ? 1 / (input.wt as number) : null,
          model: hasWt
            ? 'Manufacturer torsion section modulus'
            : 'No torsion stress model for this profile',
          warning: hasWt
            ? 'Catalog Wt is Saint-Venant. A fixture joint that restrains warping needs a separate check.'
            : 'Do not invent J from the bounding rectangle. 80/20 does not publish a torsion constant on these pages.',
        },
      })
    }
  }
}

export function transverseShear(shape: SectionInput['shape']): { factor: number | null; note: string } {
  switch (shape) {
    case 'rectangle':
      return { factor: 1.5, note: 'Peak transverse shear at the neutral axis is 1.5 V/A.' }
    case 'round':
      return { factor: 4 / 3, note: 'Peak transverse shear at the neutral axis is 4/3 V/A.' }
    case 'tube':
      return { factor: 2, note: 'Thin-wall estimate τ ≈ 2V/A. Thick tubes are lower.' }
    case 'rect-tube':
      return {
        factor: null,
        note: 'Box shear belongs in the two webs. Enter it with the web area if it governs; it is not folded into von Mises here.',
      }
    case 'i-beam':
      return {
        factor: null,
        note: 'Web shear τ ≈ V / (tw · web height) is the usual check, at the neutral axis where bending is zero.',
      }
    case 'extrusion':
      return {
        factor: null,
        note: 'Extrusion shear peaks in the webs and slots. Average V/A is not a design check.',
      }
  }
}
