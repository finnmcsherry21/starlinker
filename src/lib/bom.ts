import { requireFinite } from '@/lib/validate'

export type BomNumbers = {
  qty: number
  unitCost: number
  massEachKg: number
}

export function lineExtended(line: BomNumbers): { cost: number; mass: number } {
  const qty = requireFinite('Quantity', line.qty, { min: 0 })
  const unitCost = requireFinite('Unit cost', line.unitCost, { min: 0 })
  const massEachKg = requireFinite('Mass each', line.massEachKg, { min: 0 })
  return { cost: qty * unitCost, mass: qty * massEachKg }
}

export function bomTotals(lines: BomNumbers[]): { cost: number; mass: number; count: number } {
  return lines.reduce(
    (sum, line) => {
      const extended = lineExtended(line)
      return { cost: sum.cost + extended.cost, mass: sum.mass + extended.mass, count: sum.count + 1 }
    },
    { cost: 0, mass: 0, count: 0 },
  )
}
