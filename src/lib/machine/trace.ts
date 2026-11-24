export type TraceResult = {
  tone: 'pass' | 'fail' | 'na'
  message: string
}

/**
 * Worst case does not borrow a capability number.
 * RSS fails closed unless a linked study meets the Cpk the stack assumed.
 */
export function traceStack(input: {
  governing: 'worst' | 'rss'
  assumedCpk: number
  measuredCpk: number | null
}): TraceResult {
  if (input.governing === 'worst') {
    return { tone: 'na', message: 'Worst case does not rely on a Cpk. RSS would, and it is not the governing result.' }
  }
  if (input.measuredCpk == null || !Number.isFinite(input.measuredCpk)) {
    return { tone: 'fail', message: 'RSS is governing and no Cpk study is linked. Measure it, or govern the stack by worst case.' }
  }
  if (input.measuredCpk + 1e-9 < input.assumedCpk) {
    return {
      tone: 'fail',
      message: `Linked Cpk is ${input.measuredCpk.toFixed(2)}, under the ${input.assumedCpk.toFixed(2)} this RSS stack assumes.`,
    }
  }
  return {
    tone: 'pass',
    message: `Linked Cpk ${input.measuredCpk.toFixed(2)} meets the ${input.assumedCpk.toFixed(2)} assumed by RSS.`,
  }
}
