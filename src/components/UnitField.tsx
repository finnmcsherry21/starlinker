import { useId, useMemo, type ReactNode } from 'react'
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
}) {
  const id = useId()
  const errorId = `${id}-error`
  const floor = minimum !== undefined ? minimum : signed ? null : undefined
  const message = quantityError(value, dimension, { label, optional, minimum: floor })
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
      <FieldLabel htmlFor={id} hint={symbol}>
        {label}
      </FieldLabel>
      <Input
        id={id}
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
}: {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  const id = useId()
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <select id={id} className="h-9 w-full rounded-md border border-line bg-panel px-2.5 text-sm text-ink outline-none focus-visible:border-accent-2" value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </div>
  )
}
