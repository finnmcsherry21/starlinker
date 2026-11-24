import type { ReactNode } from 'react'

export function Page({
  kicker,
  title,
  lede,
  actions,
  children,
}: {
  kicker: string
  title: string
  lede?: string
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-accent uppercase">{kicker}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
          {lede ? <p className="mt-2 text-sm leading-relaxed text-muted">{lede}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-line px-4 py-6 text-sm text-muted">{children}</p>
}
