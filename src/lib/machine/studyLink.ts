import { capability, parseMeasurements } from '@/lib/machine/spc'
import type { CpkStudy } from '@/lib/storage'
import { parseLooseNumber } from '@/lib/validate'

export function measuredCpk(study: CpkStudy | undefined): number | null {
  if (!study) return null
  try {
    const values = parseMeasurements(study.csv)
    const usl = parseLooseNumber(study.usl, 'USL')
    const lsl = parseLooseNumber(study.lsl, 'LSL')
    const target = study.target.trim() ? parseLooseNumber(study.target, 'Target') : undefined
    return capability(values, usl, lsl, target).cpk
  } catch {
    return null
  }
}
