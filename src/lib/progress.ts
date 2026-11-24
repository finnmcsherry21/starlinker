export type ProgressInput = {
  todos: { done: boolean }[]
  /** Open PFMEA rows whose action priority is H, or severity is 9–10. */
  openHighFindings: number
  /** Open risk-register rows marked high. */
  openHighRisks: number
}

export type ProgressResult = {
  done: number
  total: number
  percent: number
  /** Shown percent. Held below 100 while a high finding is open. */
  shown: number
  held: boolean
  reason: string | null
}

export function projectProgress(input: ProgressInput): ProgressResult {
  const total = input.todos.length
  const done = input.todos.filter((todo) => todo.done).length
  const percent = total === 0 ? 0 : (done / total) * 100
  const held = input.openHighFindings > 0 || input.openHighRisks > 0
  const reason = input.openHighFindings > 0
    ? 'Completion stays under 100% while a high action-priority finding is open.'
    : input.openHighRisks > 0
      ? 'Completion stays under 100% while a high risk is open.'
      : null
  const shown = held ? Math.min(percent, 99) : percent
  return { done, total, percent, shown, held, reason }
}
