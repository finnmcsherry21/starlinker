export type ComparedColumn = { name: string; inputs: Record<string, string>; summary: string }

/** Keys whose values are not the same in every column are marked different. */
export function compareColumns(columns: ComparedColumn[]): { key: string; values: string[]; different: boolean }[] {
  if (columns.length < 2) throw new Error('Compare at least two joints.')
  if (columns.length > 3) throw new Error('Compare at most three joints.')
  const keys = [...new Set(columns.flatMap((column) => Object.keys(column.inputs)))].sort()
  return keys.map((key) => {
    const values = columns.map((column) => column.inputs[key] ?? '')
    return { key, values, different: new Set(values).size > 1 }
  })
}
