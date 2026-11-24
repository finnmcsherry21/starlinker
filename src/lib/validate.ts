export function requireFinite(
  name: string,
  value: number,
  options?: { min?: number; max?: number; integer?: boolean },
): number {
  if (!Number.isFinite(value)) throw new Error(`${name} must be a real number.`)
  if (options?.integer && !Number.isInteger(value)) throw new Error(`${name} must be a whole number.`)
  if (options?.min != null && value < options.min) {
    throw new Error(`${name} must be at least ${options.min}.`)
  }
  if (options?.max != null && value > options.max) {
    throw new Error(`${name} must be at most ${options.max}.`)
  }
  return value
}

export function parseLooseNumber(raw: string, name: string): number {
  const trimmed = raw.trim().replace(/,/g, '')
  if (!trimmed) throw new Error(`${name} is required.`)
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(trimmed)) {
    throw new Error(`${name} is not a number.`)
  }
  return requireFinite(name, Number(trimmed))
}
