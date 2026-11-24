export type JointPoint = { id: string; x: number; y: number }

function wholeCount(count: number, label: string): number {
  if (!Number.isInteger(count) || count < 1) throw new Error(`${label} must be a whole number of at least 1.`)
  if (count > 64) throw new Error('Keep the pattern to 64 bolts.')
  return count
}

/** Bolts on a rectangular grid, centered on the origin. */
export function rectangularPattern(columns: number, rows: number, pitchX: number, pitchY: number): JointPoint[] {
  wholeCount(columns, 'Columns')
  wholeCount(rows, 'Rows')
  if (columns * rows > 64) throw new Error('Keep the pattern to 64 bolts.')
  if (columns > 1 && !(pitchX > 0)) throw new Error('Column pitch must be positive.')
  if (rows > 1 && !(pitchY > 0)) throw new Error('Row pitch must be positive.')
  const points: JointPoint[] = []
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      points.push({
        id: `R${row + 1}C${column + 1}`,
        x: (column - (columns - 1) / 2) * pitchX,
        y: (row - (rows - 1) / 2) * pitchY,
      })
    }
  }
  return points
}

export function linearPattern(count: number, pitch: number): JointPoint[] {
  return rectangularPattern(wholeCount(count, 'Bolt count'), 1, pitch, 0)
}

/** Bolt circle. startDeg is the first bolt, measured from +x. */
export function circularPattern(count: number, radius: number, startDeg: number): JointPoint[] {
  wholeCount(count, 'Bolt count')
  if (count > 1 && !(radius > 0)) throw new Error('Bolt-circle radius must be positive.')
  if (!Number.isFinite(startDeg)) throw new Error('Start angle must be a real number.')
  const start = (startDeg * Math.PI) / 180
  return Array.from({ length: count }, (_, index) => {
    const angle = start + (2 * Math.PI * index) / count
    return { id: `B${index + 1}`, x: radius * Math.cos(angle), y: radius * Math.sin(angle) }
  })
}

/** One bolt per line, "x y" in millimetres. */
export function parseCoordinates(text: string): JointPoint[] {
  const lines = text.split(/\n/).map((line) => line.trim()).filter(Boolean)
  if (lines.length < 1) throw new Error('Enter at least one bolt as x y, in millimetres.')
  if (lines.length > 64) throw new Error('Keep the pattern to 64 bolts.')
  return lines.map((line, index) => {
    const parts = line.split(/[, \t]+/).filter(Boolean)
    if (parts.length !== 2) throw new Error(`Line ${index + 1} needs two numbers, x and y, in millimetres.`)
    const x = Number(parts[0])
    const y = Number(parts[1])
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`Line ${index + 1} is not a pair of numbers.`)
    return { id: `P${index + 1}`, x: x / 1000, y: y / 1000 }
  })
}

export function coordinateError(text: string): string | null {
  try {
    parseCoordinates(text)
    return null
  } catch (caught) {
    return caught instanceof Error ? caught.message : 'Check the bolt coordinates.'
  }
}
