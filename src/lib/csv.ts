export type CsvRow = Record<string, string>

export function toCsv(headers: string[], rows: CsvRow[]): string {
  const lines = [headers.map(escapeCell).join(',')]
  for (const row of rows) lines.push(headers.map((header) => escapeCell(row[header] ?? '')).join(','))
  return `${lines.join('\n')}\n`
}

export function parseCsv(text: string): CsvRow[] {
  const table = parseTable(text.replace(/^\uFEFF/, ''))
  if (table.length === 0) throw new Error('The CSV file is empty.')
  const headers = table[0].map((cell) => cell.trim())
  if (headers.some((header) => !header)) throw new Error('The CSV header has an empty column.')
  return table.slice(1).filter((line) => line.some((cell) => cell.trim() !== '')).map((line, index) => {
    if (line.length !== headers.length) {
      throw new Error(`Row ${index + 2} has ${line.length} columns. The header has ${headers.length}.`)
    }
    const row: CsvRow = {}
    headers.forEach((header, column) => {
      row[header] = line[column] ?? ''
    })
    return row
  })
}

function escapeCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`
  return value
}

function parseTable(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          cell += '"'
          index += 1
        } else quoted = false
      } else cell += char
      continue
    }
    if (char === '"') {
      quoted = true
      continue
    }
    if (char === ',') {
      row.push(cell)
      cell = ''
      continue
    }
    if (char === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
      continue
    }
    if (char !== '\r') cell += char
  }
  if (quoted) throw new Error('A quoted cell was never closed.')
  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}
