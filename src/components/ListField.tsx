import { useId } from 'react'
import { useReportValidity } from '@/components/FieldGate'
import { FieldLabel, TextArea } from '@/components/ui'

export function ListField({
  label,
  value,
  onChange,
  error,
  hint,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  error: string | null
  hint?: string
}) {
  const id = useId()
  const errorId = `${id}-error`
  useReportValidity(id, error)
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <TextArea
        id={id}
        value={value}
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error != null}
        aria-describedby={error ? errorId : undefined}
      />
      {error ? <p id={errorId} className="mt-1 text-xs text-fail">{error}</p> : null}
      {!error && hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  )
}
