import { parseToSi, type Dimension } from '@/lib/units'

/** Dimensions that may be negative: a direction, a stress, or a plain factor. */
const SIGNED = new Set<Dimension>([
  'force',
  'torque',
  'angle',
  'deltaTemp',
  'acceleration',
  'dimensionless',
  'pressure',
  'angularVelocity',
])

/** Lowest legal SI value. Null means a negative number is allowed. */
export function minimumFor(dimension: Dimension): number | null {
  return SIGNED.has(dimension) ? null : 0
}

/**
 * Blank, non-numeric, wrong-dimension, and negative-where-invalid checks for one field.
 * Returns the message to show under the field, or null when the value can be used.
 */
export function quantityError(
  raw: string,
  dimension: Dimension,
  options?: { minimum?: number | null; optional?: boolean; label?: string },
): string | null {
  const label = options?.label ?? 'Value'
  if (!raw.trim()) {
    return options?.optional ? null : `Enter a ${label.toLowerCase()}. Include the unit.`
  }
  let value: number
  try {
    value = parseToSi(raw, dimension).si
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : `${label} is not a number.`
    if (/not finite|NaN/i.test(message)) return `${label} must be a real number.`
    return message
  }
  if (!Number.isFinite(value)) return `${label} must be a real number.`
  const minimum = options && 'minimum' in options ? options.minimum : minimumFor(dimension)
  if (minimum != null && value < minimum) return `${label} must be at least ${minimum}.`
  return null
}
