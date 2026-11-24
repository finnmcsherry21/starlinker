import { requireFinite } from '@/lib/validate'

export type ActionPriority = 'H' | 'M' | 'L'

/**
 * Screening action priority in the shape of AIAG-VDA (severity bands, then occurrence, then detection).
 * It is not a reproduction of the handbook grid. Use it to sort the register, then confirm H items against the current handbook.
 */
export function actionPriority(severity: number, occurrence: number, detection: number): ActionPriority {
  const s = requireFinite('Severity', severity, { min: 1, max: 10, integer: true })
  const o = requireFinite('Occurrence', occurrence, { min: 1, max: 10, integer: true })
  const d = requireFinite('Detection', detection, { min: 1, max: 10, integer: true })

  if (s >= 9) {
    if (o >= 4) return d === 1 && o <= 5 ? 'M' : 'H'
    if (o >= 2) {
      if (d >= 7) return 'H'
      if (d >= 5) return 'M'
      return 'L'
    }
    return d >= 7 ? 'M' : 'L'
  }
  if (s >= 7) {
    if (o >= 8 && d >= 2) return 'H'
    if (o >= 6 && d >= 5) return 'H'
    if (o >= 4 && d >= 5) return 'M'
    if (o >= 2 && d >= 7) return 'M'
    return 'L'
  }
  if (s >= 4) {
    if (o >= 8 && d >= 5) return 'H'
    if (o >= 6 && d >= 7) return 'M'
    if (o >= 4 && d >= 5) return 'M'
    return 'L'
  }
  if (s >= 2) {
    if (o >= 8 && d >= 5) return 'M'
    return 'L'
  }
  return 'L'
}

export function rpn(severity: number, occurrence: number, detection: number): number {
  const s = requireFinite('Severity', severity, { min: 1, max: 10, integer: true })
  const o = requireFinite('Occurrence', occurrence, { min: 1, max: 10, integer: true })
  const d = requireFinite('Detection', detection, { min: 1, max: 10, integer: true })
  return s * o * d
}
