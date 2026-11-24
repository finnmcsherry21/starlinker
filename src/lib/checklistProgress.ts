export type ChecklistMark = 'open' | 'pass' | 'fail' | 'na'

/** Pass and N/A close an item. Fail stays open in the count of failures. */
export function checklistProgress(items: { mark: ChecklistMark }[]): {
  total: number
  closed: number
  failed: number
  percent: number
} {
  const total = items.length
  const closed = items.filter((item) => item.mark === 'pass' || item.mark === 'na').length
  const failed = items.filter((item) => item.mark === 'fail').length
  return { total, closed, failed, percent: total === 0 ? 0 : (closed / total) * 100 }
}

/** Equal-weight rollup of the to-do percent and the checklist percent. */
export function completionRollup(todoPercent: number, checklistPercent: number): number {
  if (!Number.isFinite(todoPercent) || !Number.isFinite(checklistPercent)) {
    throw new Error('Completion percents must be real numbers.')
  }
  return (todoPercent + checklistPercent) / 2
}
