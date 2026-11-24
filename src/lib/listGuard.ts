import { quantityError } from '@/lib/quantityGuard'
import type { Dimension } from '@/lib/units'

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i

/** Comma- or whitespace-separated readings. Blank, junk, and negatives fail inline. */
export function numberListError(text: string, label: string, options?: { min?: number }): string | null {
  const tokens = text.split(/[\s,]+/).map((token) => token.trim()).filter(Boolean)
  if (tokens.length === 0) return `Enter at least one ${label.toLowerCase()}.`
  for (const token of tokens) {
    if (!NUMBER.test(token) || token.toLowerCase() === 'nan') return `${label} “${token}” is not a number.`
    const value = Number(token)
    if (!Number.isFinite(value)) return `${label} must be a real number.`
    if (options?.min != null && value < options.min) return `${label} must be at least ${options.min}.`
  }
  return null
}

/** One quantity per line, with a unit. */
export function quantityLinesError(text: string, dimension: Dimension, label: string): string | null {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean)
  if (lines.length === 0) return `Enter at least one ${label.toLowerCase()}.`
  for (let index = 0; index < lines.length; index += 1) {
    const message = quantityError(lines[index] ?? '', dimension, { label: `${label} on line ${index + 1}` })
    if (message) return message
  }
  return null
}

/** "name seconds" or "name seconds nva". */
export function taskListError(text: string): string | null {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean)
  if (lines.length === 0) return 'Enter at least one task.'
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? ''
    const match = line.match(/^(.*?)(-?\d+(?:\.\d+)?)(?:\s+(va|nva))?\s*$/i)
    if (!match) return `Line ${index + 1} needs a name and a time in seconds.`
    const seconds = Number(match[2])
    if (!Number.isFinite(seconds)) return `Line ${index + 1} time is not a number.`
    if (seconds < 0) return `Line ${index + 1} time must be at least 0.`
  }
  return null
}

/**
 * Gage grid: blank line between operators, one part per line, trials separated by commas or spaces.
 * Two or three operators, 2 to 10 parts, two or three trials.
 */
export function gageGridError(text: string): string | null {
  const blocks = text.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean)
  if (blocks.length < 2 || blocks.length > 3) return 'Use 2 or 3 operators, with a blank line between them.'
  let parts = 0
  let trials = 0
  for (let operator = 0; operator < blocks.length; operator += 1) {
    const lines = (blocks[operator] ?? '').split('\n').map((line) => line.trim()).filter(Boolean)
    if (operator === 0) parts = lines.length
    if (lines.length !== parts) return 'Each operator needs the same number of parts.'
    if (parts < 2 || parts > 10) return 'Use 2 to 10 parts.'
    for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
      const values = (lines[lineIndex] ?? '').split(/[, ]+/).filter(Boolean)
      if (operator === 0 && lineIndex === 0) trials = values.length
      if (values.length !== trials) return 'Each part needs the same number of trials.'
      if (trials !== 2 && trials !== 3) return 'Use 2 or 3 trials.'
      for (const token of values) {
        if (!NUMBER.test(token)) return `“${token}” is not a number.`
      }
    }
  }
  return null
}
