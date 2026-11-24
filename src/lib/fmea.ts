import { requireFinite } from '@/lib/validate'

export type ActionPriority = 'H' | 'M' | 'L'

/**
 * Action Priority for DFMEA and PFMEA.
 * AIAG & VDA FMEA Handbook, 1st Edition, 2019, Table AP.
 * The handbook table is the same for DFMEA and PFMEA. FMEA-MSR uses a different table and is not this function.
 * Bands, not 1000 separate cells: severity 9–10, 7–8, 4–6, 2–3, 1;
 * occurrence 8–10, 6–7, 4–5, 2–3, 1; detection 7–10, 5–6, 2–4, 1.
 * Each four-letter string is D 7–10, D 5–6, D 2–4, D 1.
 */
const AP_ROWS: Record<string, readonly string[]> = {
  '9-10': ['HHHH', 'HHHH', 'HHHM', 'HMLL', 'LLLL'],
  '7-8': ['HHHH', 'HHHM', 'HMMM', 'MMLL', 'LLLL'],
  '4-6': ['HHMM', 'MMML', 'MLLL', 'LLLL', 'LLLL'],
  '2-3': ['MMLL', 'LLLL', 'LLLL', 'LLLL', 'LLLL'],
}

function severityBand(severity: number): string {
  if (severity >= 9) return '9-10'
  if (severity >= 7) return '7-8'
  if (severity >= 4) return '4-6'
  if (severity >= 2) return '2-3'
  return '1'
}

function occurrenceColumn(occurrence: number): number {
  if (occurrence >= 8) return 0
  if (occurrence >= 6) return 1
  if (occurrence >= 4) return 2
  if (occurrence >= 2) return 3
  return 4
}

function detectionIndex(detection: number): number {
  if (detection >= 7) return 0
  if (detection >= 5) return 1
  if (detection >= 2) return 2
  return 3
}

export function actionPriority(severity: number, occurrence: number, detection: number): ActionPriority {
  const s = requireFinite('Severity', severity, { min: 1, max: 10, integer: true })
  const o = requireFinite('Occurrence', occurrence, { min: 1, max: 10, integer: true })
  const d = requireFinite('Detection', detection, { min: 1, max: 10, integer: true })
  if (s === 1) return 'L'
  const row = AP_ROWS[severityBand(s)]?.[occurrenceColumn(o)]
  const letter = row?.[detectionIndex(d)]
  if (letter === 'H' || letter === 'M' || letter === 'L') return letter
  throw new Error('Action priority is not defined for that combination.')
}

const AP_RANK: Record<ActionPriority, number> = { H: 0, M: 1, L: 2 }

/** High action priority first, then the higher RPN. */
export function compareFindings(
  a: { severity: number; occurrence: number; detection: number },
  b: { severity: number; occurrence: number; detection: number },
): number {
  const priority = AP_RANK[actionPriority(a.severity, a.occurrence, a.detection)] - AP_RANK[actionPriority(b.severity, b.occurrence, b.detection)]
  if (priority !== 0) return priority
  return rpn(b.severity, b.occurrence, b.detection) - rpn(a.severity, a.occurrence, a.detection)
}

export function rpn(severity: number, occurrence: number, detection: number): number {
  const s = requireFinite('Severity', severity, { min: 1, max: 10, integer: true })
  const o = requireFinite('Occurrence', occurrence, { min: 1, max: 10, integer: true })
  const d = requireFinite('Detection', detection, { min: 1, max: 10, integer: true })
  return s * o * d
}
