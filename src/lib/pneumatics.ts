/** Ideal cylinder force times a seal efficiency. Bores follow common ISO 15552 / round-body sizes. */

export const CYLINDERS: readonly { boreMm: number; rodMm: number }[] = [
  { boreMm: 12, rodMm: 6 },
  { boreMm: 16, rodMm: 6 },
  { boreMm: 20, rodMm: 8 },
  { boreMm: 25, rodMm: 10 },
  { boreMm: 32, rodMm: 12 },
  { boreMm: 40, rodMm: 16 },
  { boreMm: 50, rodMm: 20 },
  { boreMm: 63, rodMm: 20 },
  { boreMm: 80, rodMm: 25 },
  { boreMm: 100, rodMm: 25 },
  { boreMm: 125, rodMm: 32 },
  { boreMm: 160, rodMm: 40 },
  { boreMm: 200, rodMm: 40 },
]

export function extendForce(pressure: number, bore: number, efficiency: number): number {
  if (!(pressure >= 0) || !(bore > 0)) throw new Error('Pressure and bore must be positive.')
  if (!(efficiency > 0) || efficiency > 1) throw new Error('Efficiency must be between 0 and 1.')
  return pressure * (Math.PI * bore * bore) / 4 * efficiency
}

export function boreForExtendForce(pressure: number, efficiency: number, force: number): number {
  if (!(pressure > 0) || !(efficiency > 0) || !(force > 0)) throw new Error('Pressure, efficiency, and force must be positive.')
  return Math.sqrt((4 * force) / (pressure * Math.PI * efficiency))
}

export function retractForce(pressure: number, bore: number, rod: number, efficiency: number): number {
  if (!(rod >= 0) || rod >= bore) throw new Error('Rod diameter must be smaller than the bore.')
  if (!(efficiency > 0) || efficiency > 1) throw new Error('Efficiency must be between 0 and 1.')
  return pressure * (Math.PI * (bore * bore - rod * rod)) / 4 * efficiency
}

export function recommendBore(input: {
  pressure: number
  efficiency: number
  required: number
  safetyFactor: number
  side: 'extend' | 'retract'
}): { boreMm: number; rodMm: number; force: number } | null {
  const demand = input.required * input.safetyFactor
  for (const cylinder of CYLINDERS) {
    const bore = cylinder.boreMm / 1000
    const rod = cylinder.rodMm / 1000
    const force =
      input.side === 'extend'
        ? extendForce(input.pressure, bore, input.efficiency)
        : retractForce(input.pressure, bore, rod, input.efficiency)
    if (force >= demand) return { ...cylinder, force }
  }
  return null
}
