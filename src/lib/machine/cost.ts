import { requireFinite } from '@/lib/validate'

export function processCost(input: {
  massKg: number
  materialPerKg: number
  minutes: number
  shopPerHour: number
  buyPrice: number
}): { make: number; buy: number; cheaper: 'make' | 'buy' | 'tie' } {
  const mass = requireFinite('Mass', input.massKg, { min: 0 })
  const material = requireFinite('Material rate', input.materialPerKg, { min: 0 })
  const minutes = requireFinite('Minutes', input.minutes, { min: 0 })
  const shop = requireFinite('Shop rate', input.shopPerHour, { min: 0 })
  const buy = requireFinite('Buy price', input.buyPrice, { min: 0 })
  const make = mass * material + (minutes / 60) * shop
  const cheaper = Math.abs(make - buy) < 1e-9 ? 'tie' : make < buy ? 'make' : 'buy'
  return { make, buy, cheaper }
}
