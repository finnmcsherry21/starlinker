import type { ReactNode } from 'react'
import { formatQuantity, formatSf } from '@/lib/format'
import { cn } from '@/lib/cn'
import type { Dimension } from '@/lib/units'

export function Quantity({ label, value, dimension, note }: { label: string; value: number; dimension: Dimension; note?: string }) {
  const text = formatQuantity(value, dimension)
  return (
    <div className="border-b border-line py-2.5 last:border-b-0">
      <div className="text-[11px] font-medium tracking-wide text-muted uppercase">{label}</div>
      <div className="num text-lg text-ink">{text.primary}</div>
      {text.secondary || note ? (
        <div className="num text-xs text-muted">
          {text.secondary}
          {text.secondary && note ? ' · ' : ''}
          {note ?? ''}
        </div>
      ) : null}
    </div>
  )
}

export function SafetyBadge({
  sf,
  target,
  label,
}: {
  sf: number | null
  target: number
  label: string
}) {
  if (sf == null || !Number.isFinite(sf)) {
    return (
      <div className="rounded-md border border-line bg-panel-2 px-3 py-2 text-sm text-muted">
        No safety check. {label}
      </div>
    )
  }
  const pass = sf >= target
  const short = !pass && sf >= target * 0.9
  const tone = pass ? 'pass' : short ? 'warn' : 'fail'
  const word = pass ? 'Pass' : short ? 'Short' : 'Fail'
  return (
    <div
      className={cn(
        'rounded-md border px-3 py-2',
        tone === 'pass' && 'border-pass/40 bg-pass/10 text-pass',
        tone === 'warn' && 'border-warn/40 bg-warn/10 text-warn',
        tone === 'fail' && 'border-fail/40 bg-fail/10 text-fail',
      )}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[11px] font-semibold tracking-[0.14em] uppercase">{word}</span>
        <span className="num text-2xl">{formatSf(sf)}</span>
      </div>
      <p className="mt-0.5 text-xs opacity-80">
        Safety factor {label}. Target {formatSf(target)}.
      </p>
    </div>
  )
}

export function LimitBadge({
  tone,
  word,
  detail,
}: {
  tone: 'pass' | 'short' | 'fail' | 'na'
  word: string
  detail: string
}) {
  if (tone === 'na') {
    return <div className="rounded-md border border-line bg-panel-2 px-3 py-2 text-sm text-muted">{detail}</div>
  }
  return (
    <div
      className={cn(
        'rounded-md border px-3 py-2',
        tone === 'pass' && 'border-pass/40 bg-pass/10 text-pass',
        tone === 'short' && 'border-warn/40 bg-warn/10 text-warn',
        tone === 'fail' && 'border-fail/40 bg-fail/10 text-fail',
      )}
    >
      <div className="text-[11px] font-semibold tracking-[0.14em] uppercase">{word}</div>
      <p className="mt-0.5 text-xs opacity-80">{detail}</p>
    </div>
  )
}

export function limitTone(value: number, target: number): 'pass' | 'short' | 'fail' {
  if (value >= target) return 'pass'
  if (value >= target * 0.9) return 'short'
  return 'fail'
}

export function Callout({ tone = 'info', children }: { tone?: 'info' | 'warn'; children: ReactNode }) {
  return (
    <div
      className={cn(
        'rounded-md border px-3 py-2 text-sm leading-relaxed',
        tone === 'warn' ? 'border-warn/40 bg-warn/10 text-ink' : 'border-accent-2/30 bg-accent-2/10 text-ink',
      )}
    >
      {children}
    </div>
  )
}
