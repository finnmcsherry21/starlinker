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

export type BomTreeLine = BomNumbers & { id: string; parentId?: string }

/**
 * Quantity on a child is per one parent. A parent quantity multiplies every descendant.
 * A line with no parent, or a parent that is not in this list, is a top-level line.
 */
export function bomRollup(lines: BomTreeLine[]): { cost: number; mass: number; count: number } {
  const byId = new Map(lines.map((line) => [line.id, line]))
  const visiting = new Set<string>()
  const totalQty = (id: string): number => {
    const line = byId.get(id)
    if (!line) throw new Error('A sub-assembly points at a missing parent.')
    if (visiting.has(id)) throw new Error('A sub-assembly cannot contain itself.')
    visiting.add(id)
    lineExtended(line)
    const parentQty = line.parentId && byId.has(line.parentId) ? totalQty(line.parentId) : 1
    visiting.delete(id)
    return line.qty * parentQty
  }
  let cost = 0
  let mass = 0
  for (const line of lines) {
    const qty = totalQty(line.id)
    cost += qty * line.unitCost
    mass += qty * line.massEachKg
  }
  return { cost, mass, count: lines.length }
}
