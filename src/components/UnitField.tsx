import { useId, useMemo, type ReactNode } from 'react'
import type { InfoTipContent } from '@/components/InfoTip'
import { InfoTip } from '@/components/InfoTip'
import { FieldLabel, Input } from '@/components/ui'
import { formatQuantity } from '@/lib/format'
import { quantityError } from '@/lib/quantityGuard'
import { parseToSi, type Dimension } from '@/lib/units'
import { useReportValidity } from '@/components/FieldGate'

export function UnitField({
  label,
  symbol,
  dimension,
  value,
  onChange,
  hint,
  optional = false,
  signed = false,
  minimum,
  disabled = false,
  info,
}: {
  label: string
  symbol?: string
  dimension: Dimension
  value: string
  onChange: (value: string) => void
  hint?: string
  /** Blank is allowed. A typed value is still checked. */
  optional?: boolean
  /** Allow a negative magnitude. Use for loads, stresses, and angles. */
  signed?: boolean
  /** Lowest legal SI value. Overrides the usual sign rule. */
  minimum?: number | null
  /** Greyed out and not validated. Use when the user turned the input off. */
  disabled?: boolean
  info?: InfoTipContent
}) {
  const id = useId()
  const errorId = `${id}-error`
  const floor = minimum !== undefined ? minimum : signed ? null : undefined
  const message = disabled ? null : quantityError(value, dimension, { label, optional, minimum: floor })
  useReportValidity(id, message)
  const parsed = useMemo(() => {
    if (message || !value.trim()) return null
    try {
      const result = parseToSi(value, dimension)
      return formatQuantity(result.si, dimension)
    } catch {
      return null
    }
  }, [dimension, message, value])

  return (
    <div>
      <FieldLabel htmlFor={id} hint={symbol} info={info ? <InfoTip {...info} /> : undefined}>
        {label}
      </FieldLabel>
      <Input
        id={id}
        disabled={disabled}
        value={value}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={message != null}
        aria-describedby={message ? errorId : undefined}
      />
      {message ? <p id={errorId} className="mt-1 text-xs text-fail">{message}</p> : null}
      {!message && hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
      {parsed ? (
        <p className="num mt-1 text-xs text-muted">
          {parsed.primary} · {parsed.secondary}
        </p>
      ) : null}
    </div>
  )
}

export function SelectField({
  label,
  value,
  onChange,
  children,
  info,
  disabled = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
  info?: InfoTipContent
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div>
      <FieldLabel htmlFor={id} info={info ? <InfoTip {...info} /> : undefined}>{label}</FieldLabel>
      <select id={id} disabled={disabled} className="h-9 w-full rounded-md border border-line bg-panel px-2.5 text-sm text-ink outline-none focus-visible:border-accent-2 disabled:cursor-not-allowed disabled:opacity-50" value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </div>
  )
}
