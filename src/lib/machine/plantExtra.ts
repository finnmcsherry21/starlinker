import { requireFinite } from '@/lib/validate'

export function carrierFill(cableAreas: number[], openingArea: number): { fill: number; limit: number } {
  const opening = requireFinite('Opening area', openingArea)
  if (!(opening > 0)) throw new Error('Opening area must be positive.')
  const used = cableAreas.reduce((sum, area) => sum + requireFinite('Cable area', area, { min: 0 }), 0)
  return { fill: used / opening, limit: 0.6 }
}

/** Darcy-Weisbach. Laminar friction is 64/Re. Turbulent friction is Swamee-Jain. */
export function pipeDrop(input: {
  length: number
  diameter: number
  velocity: number
  density: number
  viscosity: number
  roughness: number
}): { drop: number; reynolds: number; friction: number } {
  const length = requireFinite('Length', input.length)
  const diameter = requireFinite('Diameter', input.diameter)
  const velocity = requireFinite('Velocity', input.velocity, { min: 0 })
  const density = requireFinite('Density', input.density)
  const viscosity = requireFinite('Viscosity', input.viscosity)
  const roughness = requireFinite('Roughness', input.roughness, { min: 0 })
  if (!(length > 0) || !(diameter > 0) || !(density > 0) || !(viscosity > 0)) {
    throw new Error('Length, diameter, density, and viscosity must be positive.')
  }
  const reynolds = (density * velocity * diameter) / viscosity
  const friction = reynolds < 2300
    ? 64 / Math.max(reynolds, 1e-9)
    : 0.25 / Math.log10(roughness / diameter / 3.7 + 5.74 / reynolds ** 0.9) ** 2
  const drop = friction * (length / diameter) * density * velocity ** 2 / 2
  return { drop, reynolds, friction }
}

/** Natural-convection screening. ΔT = power / (h A). Default h is yours to set. */
export function cabinetRise(power: number, area: number, coefficient: number): number {
  const heat = requireFinite('Power', power, { min: 0 })
  const surface = requireFinite('Surface area', area)
  const film = requireFinite('Heat-transfer coefficient', coefficient)
  if (!(surface > 0) || !(film > 0)) throw new Error('Area and the film coefficient must be positive.')
  return heat / (film * surface)
}

export function armTorque(mass: number, length: number, gravity: number, alpha: number): { inertia: number; torque: number } {
  const m = requireFinite('Mass', mass)
  const arm = requireFinite('Length', length)
  const g = requireFinite('Gravity', gravity)
  const angular = requireFinite('Angular acceleration', alpha, { min: 0 })
  if (!(m > 0) || !(arm > 0)) throw new Error('Mass and length must be positive.')
  const inertia = (m * arm ** 2) / 3
  return { inertia, torque: m * g * arm + inertia * angular }
}

export function indexTorque(inertia: number, angle: number, time: number): { alpha: number; torque: number } {
  const spin = requireFinite('Inertia', inertia)
  const move = requireFinite('Angle', angle)
  const seconds = requireFinite('Time', time)
  if (!(spin > 0) || !(move > 0) || !(seconds > 0)) throw new Error('Inertia, angle, and time must be positive.')
  const alpha = (4 * move) / seconds ** 2
  return { alpha, torque: spin * alpha }
}

export function turntableTorque(mass: number, radius: number, friction: number, gravity: number, inertia: number, alpha: number): number {
  const m = requireFinite('Mass', mass, { min: 0 })
  const r = requireFinite('Radius', radius)
  const mu = requireFinite('Friction', friction, { min: 0 })
  const g = requireFinite('Gravity', gravity)
  const spin = requireFinite('Inertia', inertia, { min: 0 })
  const angular = requireFinite('Angular acceleration', alpha, { min: 0 })
  if (!(r > 0)) throw new Error('Radius must be positive.')
  return mu * m * g * r + spin * angular
}

export function energyChoice(pneumaticJoules: number, electricJoules: number): 'air' | 'electric' | 'tie' {
  const air = requireFinite('Pneumatic energy', pneumaticJoules, { min: 0 })
  const electric = requireFinite('Electric energy', electricJoules, { min: 0 })
  if (Math.abs(air - electric) <= 1e-9 * Math.max(1, air, electric)) return 'tie'
  return air < electric ? 'air' : 'electric'
}
