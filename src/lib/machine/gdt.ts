import { requireFinite } from '@/lib/validate'

/** Bonus tolerance when a feature of size departs from MMC. Hole MMC is the smallest hole. */
export function positionBonus(feature: 'hole' | 'pin', mmc: number, actual: number): number {
  const limit = requireFinite('MMC size', mmc)
  const made = requireFinite('Actual size', actual)
  const bonus = feature === 'hole' ? made - limit : limit - made
  if (bonus < -1e-12) throw new Error('The actual size is past MMC, so there is no bonus.')
  return Math.max(0, bonus)
}
