import { useEffect, useRef } from 'react'
import { useApp } from '@/state/useApp'

export function useDraft(id: string, defaults: Record<string, string>) {
  const { drafts, updateDraft, prefill } = useApp()
  const stored = drafts[id]

  useEffect(() => {
    if (drafts[id]) return
    updateDraft(id, prefill?.calcId === id ? { ...defaults, ...prefill.inputs } : defaults)
  }, [defaults, drafts, id, prefill, updateDraft])

  const applied = useRef<number | null>(null)
  useEffect(() => {
    if (!prefill || prefill.calcId !== id) return
    if (applied.current === prefill.nonce) return
    applied.current = prefill.nonce
    updateDraft(id, { ...defaults, ...prefill.inputs })
  }, [defaults, id, prefill, updateDraft])

  const values = stored ?? defaults
  const set = (key: string, value: string) => {
    updateDraft(id, { ...(drafts[id] ?? defaults), [key]: value })
  }
  const replace = (next: Record<string, string>) => updateDraft(id, next)
  return { values, set, replace }
}
