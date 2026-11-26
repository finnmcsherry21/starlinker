import { useId, useMemo, type ComponentProps, type ReactNode } from 'react'
import type { InfoTipContent } from '@/components/InfoTip'
import { InfoTip } from '@/components/InfoTip'
import { FieldLabel, Input, TextArea } from '@/components/ui'
import { cn } from '@/lib/cn'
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
  info: InfoTipContent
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
      <FieldLabel htmlFor={id} hint={symbol} info={<InfoTip {...info} />}>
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
  info: InfoTipContent
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div>
      <FieldLabel htmlFor={id} info={<InfoTip {...info} />}>{label}</FieldLabel>
      <select id={id} disabled={disabled} className="h-9 w-full rounded-md border border-line bg-panel px-2.5 text-sm text-ink outline-none focus-visible:border-accent-2 disabled:cursor-not-allowed disabled:opacity-50" value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </div>
  )
}

export function TextField({
  label,
  info,
  value,
  onChange,
  multiline = false,
  hint,
  type = 'text',
  className,
  disabled,
  id: idProp,
  placeholder,
  onBlur,
}: {
  label: string
  info: InfoTipContent
  value: string
  onChange: (value: string) => void
  multiline?: boolean
  hint?: string
  type?: string
  className?: string
  disabled?: boolean
  id?: string
  placeholder?: string
  onBlur?: () => void
}) {
  const auto = useId()
  const id = idProp ?? auto
  return (
    <div>
      <FieldLabel htmlFor={id} info={<InfoTip {...info} />}>{label}</FieldLabel>
      {multiline ? (
        <TextArea id={id} className={className} disabled={disabled} placeholder={placeholder} value={value} onBlur={onBlur} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <Input id={id} className={className} type={type} disabled={disabled} placeholder={placeholder} value={value} spellCheck={false} onBlur={onBlur} onChange={(event) => onChange(event.target.value)} />
      )}
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  )
}

/** Icon plus a compact control, for a table cell. */
export function CellInput({
  info,
  label,
  className,
  ...props
}: ComponentProps<'input'> & { info: InfoTipContent; label: string }) {
  return (
    <div className="flex items-center gap-1">
      <InfoTip {...info} />
      <Input aria-label={label} className={cn('min-w-0', className)} {...props} />
    </div>
  )
}

export function CellSelect({
  info,
  label,
  className,
  children,
  ...props
}: ComponentProps<'select'> & { info: InfoTipContent; label: string }) {
  return (
    <div className="flex items-center gap-1">
      <InfoTip {...info} />
      <select aria-label={label} className={cn('h-9 min-w-0 flex-1 rounded-md border border-line bg-panel px-2 text-sm text-ink', className)} {...props}>
        {children}
      </select>
    </div>
  )
}

export function CheckField({
  label,
  info,
  checked,
  onChange,
  disabled,
}: {
  label: string
  info: InfoTipContent
  checked: boolean
  onChange: (on: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
      <InfoTip {...info} />
    </label>
  )
}
