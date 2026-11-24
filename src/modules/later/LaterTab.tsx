import { ROADMAP } from '@/data/catalog'

export function LaterTab({ id }: { id: string }) {
  const item = ROADMAP.find((entry) => entry.id === id) ?? ROADMAP[0]
  return (
    <article className="max-w-2xl">
      <p className="text-[11px] font-semibold tracking-[0.16em] text-accent uppercase">Planned</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">{item.title}</h1>
      <p className="mt-3 text-base leading-relaxed">{item.promise}</p>
      <h2 className="mt-6 text-sm font-semibold tracking-wide uppercase">What will live here</h2>
      <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-muted">
        {item.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      <h2 className="mt-6 text-sm font-semibold tracking-wide uppercase">Why it waits</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">{item.why}</p>
      <p className="mt-6 text-sm text-muted">
        v1 is the calculation core this module will call. The tab is here so the navigation does not have to be reinvented. No company data is stored.
      </p>
    </article>
  )
}
