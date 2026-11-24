export type CylinderStress = {
  hoop: number
  longitudinal: number
  vonMises: number
  thicknessRatio: number
  thin: boolean
}

export function thinCylinder(pressure: number, radius: number, thickness: number): CylinderStress {
  if (!(radius > 0) || !(thickness > 0)) throw new Error('Radius and thickness must be positive.')
  const hoop = (pressure * radius) / thickness
  const longitudinal = hoop / 2
  const vonMises = Math.sqrt(hoop ** 2 - hoop * longitudinal + longitudinal ** 2)
  const thicknessRatio = thickness / radius
  return { hoop, longitudinal, vonMises, thicknessRatio, thin: thicknessRatio <= 0.1 }
}

export function thinSphere(pressure: number, radius: number, thickness: number): {
  stress: number
  thicknessRatio: number
  thin: boolean
} {
  if (!(radius > 0) || !(thickness > 0)) throw new Error('Radius and thickness must be positive.')
  const thicknessRatio = thickness / radius
  return {
    stress: (pressure * radius) / (2 * thickness),
    thicknessRatio,
    thin: thicknessRatio <= 0.1,
  }
}
