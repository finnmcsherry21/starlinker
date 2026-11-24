import { useId, useMemo, type ReactNode } from 'react'
import { FieldLabel, Input } from '@/components/ui'
import { formatQuantity } from '@/lib/format'
import { parseToSi, type Dimension } from '@/lib/units'

export function UnitField({
  label,
  symbol,
  dimension,
  value,
  onChange,
  hint,
}: {
  label: string
  symbol?: string
  dimension: Dimension
  value: string
  onChange: (value: string) => void
  hint?: string
}) {
  const id = useId()
  const parsed = useMemo(() => {
    if (!value.trim()) return { state: 'empty' as const }
    try {
      const result = parseToSi(value, dimension)
      const text = formatQuantity(result.si, dimension)
      return { state: 'ok' as const, ...result, text }
    } catch (error) {
      return { state: 'bad' as const, message: error instanceof Error ? error.message : 'Check this value.' }
    }
  }, [dimension, value])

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
        aria-invalid={parsed.state === 'bad'}
      />
      {parsed.state === 'empty' ? <p className="mt-1 text-xs text-muted">{hint ?? 'Include the unit.'}</p> : null}
      {parsed.state === 'bad' ? <p className="mt-1 text-xs text-fail">{parsed.message}</p> : null}
      {parsed.state === 'ok' ? (
        <p className="num mt-1 text-xs text-muted">
          {parsed.text.primary} · {parsed.text.secondary}
          {parsed.note ? ` · ${parsed.note}` : ''}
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
