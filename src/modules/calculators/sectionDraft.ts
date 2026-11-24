import { extrusionById } from '@/data/extrusions'
import { densityKgM3, materialById } from '@/data/materials'
import { sectionProperties, type SectionProps } from '@/lib/sections'
import { parseToSi } from '@/lib/units'

export const SECTION_FIELDS: Record<string, string> = {
  shape: 'rectangle',
  rectW: '1 in',
  rectH: '2 in',
  dia: '0.75 in',
  tubeOd: '1.5 in',
  tubeId: '1.25 in',
  rtW: '2 in',
  rtH: '3 in',
  rtWall: '0.125 in',
  ibH: '3 in',
  ibB: '2.5 in',
  ibTf: '0.25 in',
  ibTw: '0.15 in',
  extrusionId: '8020-1010',
  axis: 'x',
}

function length(value: string | undefined, label: string): number {
  if (!value?.trim()) throw new Error(`${label} is required.`)
  return parseToSi(value, 'length').si
}

export function sectionFromDraft(values: Record<string, string>): SectionProps {
  const shape = values.shape || 'rectangle'
  switch (shape) {
    case 'round':
      return sectionProperties({ shape: 'round', diameter: length(values.dia, 'Diameter') })
    case 'tube':
      return sectionProperties({
        shape: 'tube',
        outer: length(values.tubeOd, 'Outside diameter'),
        inner: length(values.tubeId, 'Inside diameter'),
      })
    case 'rect-tube':
      return sectionProperties({
        shape: 'rect-tube',
        width: length(values.rtW, 'Width'),
        height: length(values.rtH, 'Height'),
        wall: length(values.rtWall, 'Wall'),
      })
    case 'i-beam':
      return sectionProperties({
        shape: 'i-beam',
        height: length(values.ibH, 'Height'),
        flangeWidth: length(values.ibB, 'Flange width'),
        flangeThickness: length(values.ibTf, 'Flange thickness'),
        webThickness: length(values.ibTw, 'Web thickness'),
      })
    case 'extrusion': {
      const profile = extrusionById(values.extrusionId)
      if (!profile) throw new Error('Pick an extrusion profile.')
      return sectionProperties({
        shape: 'extrusion',
        name: profile.name,
        depthX: profile.depthX,
        depthY: profile.depthY,
        area: profile.area,
        ix: profile.ix,
        iy: profile.iy,
        massPerLength: profile.massPerLength,
        it: profile.it,
        wt: profile.wt,
      })
    }
    default:
      return sectionProperties({
        shape: 'rectangle',
        width: length(values.rectW, 'Width'),
        height: length(values.rectH, 'Height'),
      })
  }
}

export function bendingAxis(section: SectionProps, axis: string) {
  return axis === 'y'
    ? { inertia: section.iy, fiber: section.cy, modulus: section.sy, name: 'Iy' }
    : { inertia: section.ix, fiber: section.cx, modulus: section.sx, name: 'Ix' }
}

export function sectionLatex(shape: string): string {
  switch (shape) {
    case 'round':
      return String.raw`I=\dfrac{\pi d^{4}}{64}\qquad J=\dfrac{\pi d^{4}}{32}`
    case 'tube':
      return String.raw`I=\dfrac{\pi}{64}(D_o^{4}-D_i^{4})`
    case 'rect-tube':
      return String.raw`I_x=\dfrac{bh^{3}-b_i h_i^{3}}{12}\qquad \tau=\dfrac{T}{2A_m t}`
    case 'i-beam':
      return String.raw`I_x=\dfrac{b_f h^{3}-(b_f-t_w)h_w^{3}}{12}`
    case 'extrusion':
      return String.raw`S=\dfrac{I}{c}\qquad c=\dfrac{\text{catalog depth}}{2}`
    default:
      return String.raw`I_x=\dfrac{bh^{3}}{12}\qquad S_x=\dfrac{bh^{2}}{6}`
  }
}

export function massPerLength(section: SectionProps, materialId: string): { value: number; source: string } | null {
  if (section.massPerLength != null) return { value: section.massPerLength, source: 'catalog' }
  const material = materialById(materialId)
  if (!material) return null
  return { value: densityKgM3(material) * section.area, source: material.name }
}
