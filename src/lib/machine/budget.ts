import { requireFinite } from '@/lib/validate'

export type BudgetTerm =
  | { name: string; kind: 'length'; value: number }
  | { name: string; kind: 'abbe'; angle: number; offset: number }

export function errorBudget(terms: BudgetTerm[]): { worst: number; rss: number; rows: { name: string; value: number; share: number }[] } {
  if (terms.length === 0) return { worst: 0, rss: 0, rows: [] }
  const rows = terms.map((term) => {
    if (term.kind === 'length') {
      const value = requireFinite(term.name || 'Term', term.value, { min: 0 })
      return { name: term.name, value }
    }
    const angle = requireFinite(`${term.name || 'Angle'} angle`, term.angle, { min: 0 })
    const offset = requireFinite(`${term.name || 'Offset'} offset`, term.offset, { min: 0 })
    return { name: term.name, value: angle * offset }
  })
  const worst = rows.reduce((sum, row) => sum + row.value, 0)
  const sumSq = rows.reduce((sum, row) => sum + row.value ** 2, 0)
  return {
    worst,
    rss: Math.sqrt(sumSq),
    rows: rows.map((row) => ({ ...row, share: sumSq === 0 ? 0 : row.value ** 2 / sumSq })),
  }
}
