import { parseToSi, type Dimension } from '@/lib/units'

export function read(values: Record<string, string>, key: string, dimension: Dimension, label: string): number {
  try {
    return parseToSi(values[key] ?? '', dimension).si
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Check this value.'
    throw new Error(`${label}: ${message}`)
  }
}

export function attempt<T>(run: () => T): { ok: true; value: T } | { ok: false; error: string } {
  try {
    return { ok: true, value: run() }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Check the inputs.' }
  }
}
