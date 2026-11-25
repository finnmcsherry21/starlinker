import { quantityError } from '@/lib/quantityGuard'

export type CustomFastener = {
  id: string
  name: string
  nominal: string
  pitch: string
  tensileArea: string
  proof: string
  yield: string
  ultimate: string
}

export type CustomMaterial = {
  id: string
  name: string
  modulus: string
  expansion: string
  yield: string
  ultimate: string
  density: string
}

export function fastenerError(row: CustomFastener): string | null {
  if (!row.name.trim()) return 'Name the fastener.'
  return (
    quantityError(row.nominal, 'length', { label: 'Nominal' }) ??
    quantityError(row.pitch, 'length', { label: 'Pitch' }) ??
    quantityError(row.tensileArea, 'area', { label: 'Tensile area' }) ??
    quantityError(row.proof, 'pressure', { label: 'Proof' }) ??
    quantityError(row.yield, 'pressure', { label: 'Yield' }) ??
    quantityError(row.ultimate, 'pressure', { label: 'Ultimate' })
  )
}

export function materialError(row: CustomMaterial): string | null {
  if (!row.name.trim()) return 'Name the material.'
  return (
    quantityError(row.modulus, 'pressure', { label: 'Modulus' }) ??
    quantityError(row.expansion, 'cte', { label: 'Expansion' }) ??
    quantityError(row.yield, 'pressure', { label: 'Yield' }) ??
    quantityError(row.ultimate, 'pressure', { label: 'Ultimate' }) ??
    quantityError(row.density, 'density', { label: 'Density' })
  )
}

export function withoutId<T extends { id: string }>(rows: T[], id: string): T[] {
  return rows.filter((row) => row.id !== id)
}
