import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

type Report = (id: string, message: string | null) => void

const ValidityContext = createContext<Report>(() => undefined)

export function useReportValidity(id: string, message: string | null) {
  const report = useContext(ValidityContext)
  useEffect(() => {
    report(id, message)
    return () => report(id, null)
  }, [id, message, report])
}

export function FieldGate({ children }: { children: (invalid: string[]) => ReactNode }) {
  const [issues, setIssues] = useState<Record<string, string>>({})
  const report = useCallback<Report>((id, message) => {
    setIssues((current) => {
      if (message == null) {
        if (!(id in current)) return current
        const next = { ...current }
        delete next[id]
        return next
      }
      if (current[id] === message) return current
      return { ...current, [id]: message }
    })
  }, [])
  const invalid = useMemo(() => Object.values(issues), [issues])
  return <ValidityContext.Provider value={report}>{children(invalid)}</ValidityContext.Provider>
}
