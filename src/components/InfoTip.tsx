import { useEffect, useId, useState, type ReactNode } from 'react'

export type InfoTipContent = {
  title: string
  body: string
  units: string
  typical: string
  figure: FigureKind
}

export type FigureKind =
  | 'grip'
  | 'thread'
  | 'k'
  | 'alpha'
  | 'plate'
  | 'gasket'
  | 'edge'
  | 'circle'
  | 'preload'
  | 'temp'
  | 'friction'
  | 'faces'
  | 'offset'
  | 'cone'
  | 'generic'
  | 'frame'
  | 'block'
  | 'round'
  | 'sheet'
  | 'wear'
  | 'beam'
  | 'shaft'
  | 'spring'
  | 'column'
  | 'weld'
  | 'bearing'
  | 'air'
  | 'stat'
  | 'stack'
  | 'gdt'
  | 'motor'
  | 'cost'
  | 'time'
  | 'material'
  | 'force'
  | 'area'
  | 'fit'
  | 'diamond'
  | 'gear'

/** Hover, keyboard focus, and tap all open the same note. Tap pins it until Escape or a second tap. */
export function InfoTip({ title, body, units, typical, figure }: InfoTipContent) {
  const [hover, setHover] = useState(false)
  const [pinned, setPinned] = useState(false)
  const open = hover || pinned
  const panelId = useId()
  useEffect(() => {
    if (!pinned) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPinned(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pinned])
  return (
    <span className="relative inline-flex" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <button
        type="button"
        className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-line text-[10px] font-semibold text-muted hover:border-accent-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
        aria-label={`About ${title}`}
        aria-expanded={open}
        aria-describedby={open ? panelId : undefined}
        onClick={() => setPinned((value) => !value)}
        onFocus={() => setHover(true)}
        onBlur={() => setHover(false)}
      >
        i
      </button>
      {open ? (
        <span id={panelId} role="tooltip" className="absolute left-0 top-6 z-30 w-72 max-w-[80vw] rounded-md border border-line bg-panel p-3 text-left shadow-lg">
          <Sketch kind={figure} />
          <span className="mt-2 block text-sm font-medium text-ink">{title}</span>
          <span className="mt-1 block text-xs leading-snug text-muted">{body}</span>
          <span className="mt-2 block text-xs text-ink">Units: {units}</span>
          <span className="mt-1 block text-xs text-muted">{typical}</span>
        </span>
      ) : null}
    </span>
  )
}

function Sketch({ kind }: { kind: FigureKind }) {
  const stroke = 'currentColor'
  return (
    <svg viewBox="0 0 160 72" className="h-16 w-full text-ink" aria-hidden="true">
      {kind === 'grip' ? (
        <>
          <rect x="18" y="28" width="124" height="16" fill="none" stroke={stroke} />
          <path d="M18 28 V16 M142 28 V16 M18 44 V56 M142 44 V56" stroke={stroke} />
          <path d="M70 18 H90" stroke={stroke} />
          <text x="74" y="14" fontSize="9">grip</text>
        </>
      ) : null}
      {kind === 'thread' ? (
        <>
          <path d="M30 20 H90 V52 H30 Z" fill="none" stroke={stroke} />
          <path d="M90 30 H130 M90 42 H130" stroke={stroke} />
          <path d="M96 24 V48" stroke={stroke} strokeDasharray="2 2" />
          <text x="98" y="18" fontSize="9">Le</text>
        </>
      ) : null}
      {kind === 'k' ? (
        <>
          <circle cx="46" cy="36" r="16" fill="none" stroke={stroke} />
          <path d="M62 36 H120" stroke={stroke} />
          <path d="M108 30 L120 36 L108 42" fill="none" stroke={stroke} />
          <text x="70" y="28" fontSize="9">T = K F d</text>
        </>
      ) : null}
      {kind === 'alpha' ? (
        <>
          <path d="M24 52 H136" stroke={stroke} />
          <path d="M40 52 V28 H120 V52" fill="none" stroke={stroke} />
          <text x="62" y="22" fontSize="9">Fmax / Fmin</text>
        </>
      ) : null}
      {kind === 'plate' ? (
        <>
          <rect x="28" y="16" width="104" height="40" fill="none" stroke={stroke} />
          <text x="64" y="40" fontSize="9">t, E</text>
        </>
      ) : null}
      {kind === 'gasket' ? (
        <>
          <rect x="24" y="14" width="112" height="12" fill="none" stroke={stroke} />
          <rect x="24" y="30" width="112" height="8" fill="none" stroke={stroke} strokeDasharray="3 2" />
          <rect x="24" y="42" width="112" height="12" fill="none" stroke={stroke} />
          <text x="60" y="36" fontSize="8">gasket</text>
        </>
      ) : null}
      {kind === 'edge' ? (
        <>
          <rect x="20" y="12" width="120" height="48" fill="none" stroke={stroke} />
          <circle cx="48" cy="36" r="5" fill="none" stroke={stroke} />
          <path d="M48 36 H20" stroke={stroke} />
          <text x="24" y="30" fontSize="8">e</text>
        </>
      ) : null}
      {kind === 'circle' ? (
        <>
          <circle cx="80" cy="36" r="22" fill="none" stroke={stroke} />
          <circle cx="102" cy="36" r="3" fill={stroke} />
          <circle cx="69" cy="55" r="3" fill={stroke} />
          <circle cx="69" cy="17" r="3" fill={stroke} />
        </>
      ) : null}
      {kind === 'preload' ? (
        <>
          <path d="M30 50 H130" stroke={stroke} />
          <path d="M40 50 V22" stroke={stroke} />
          <text x="46" y="20" fontSize="9">% of proof</text>
        </>
      ) : null}
      {kind === 'temp' ? (
        <>
          <path d="M28 50 H132" stroke={stroke} />
          <path d="M36 46 C60 46 70 18 90 18 C110 18 120 46 132 46" fill="none" stroke={stroke} />
          <text x="40" y="64" fontSize="8">cold → hot</text>
        </>
      ) : null}
      {kind === 'friction' ? (
        <>
          <rect x="24" y="18" width="112" height="14" fill="none" stroke={stroke} />
          <rect x="24" y="40" width="112" height="14" fill="none" stroke={stroke} />
          <path d="M40 32 H120" stroke={stroke} />
          <path d="M108 26 L120 32 L108 38" fill="none" stroke={stroke} />
          <text x="48" y="30" fontSize="8">μ</text>
        </>
      ) : null}
      {kind === 'faces' ? (
        <>
          <rect x="30" y="10" width="100" height="12" fill="none" stroke={stroke} />
          <rect x="30" y="30" width="100" height="12" fill="none" stroke={stroke} />
          <rect x="30" y="50" width="100" height="12" fill="none" stroke={stroke} />
          <text x="8" y="20" fontSize="8">1</text>
          <text x="8" y="40" fontSize="8">2</text>
        </>
      ) : null}
      {kind === 'offset' ? (
        <>
          <circle cx="50" cy="40" r="4" fill={stroke} />
          <circle cx="78" cy="40" r="4" fill={stroke} />
          <circle cx="50" cy="22" r="4" fill={stroke} />
          <circle cx="78" cy="22" r="4" fill={stroke} />
          <path d="M110 16 V56" stroke={stroke} />
          <path d="M64 19 H110" stroke={stroke} strokeDasharray="2 2" />
          <text x="84" y="14" fontSize="8">e</text>
        </>
      ) : null}
      {kind === 'cone' ? (
        <>
          <path d="M40 16 H120 L100 56 H60 Z" fill="none" stroke={stroke} />
          <text x="70" y="40" fontSize="8">30°</text>
        </>
      ) : null}
      {kind === 'frame' ? (
        <>
          <path d="M28 56 V16 H132 V56" fill="none" stroke={stroke} />
          <path d="M28 16 H132 M28 56 H132" stroke={stroke} />
        </>
      ) : null}
      {kind === 'block' ? (
        <path d="M36 48 L80 16 L124 48 V60 H36 Z" fill="none" stroke={stroke} />
      ) : null}
      {kind === 'round' ? (
        <>
          <ellipse cx="80" cy="36" rx="40" ry="14" fill="none" stroke={stroke} />
          <path d="M40 36 H120" stroke={stroke} />
        </>
      ) : null}
      {kind === 'sheet' ? (
        <path d="M24 28 H100 L120 48 H44 Z" fill="none" stroke={stroke} />
      ) : null}
      {kind === 'wear' ? (
        <>
          <rect x="24" y="40" width="112" height="12" fill="none" stroke={stroke} />
          <path d="M40 40 V24 H70 V40" fill="none" stroke={stroke} />
        </>
      ) : null}
      {kind === 'generic' ? (
        <>
          <rect x="28" y="18" width="104" height="36" fill="none" stroke={stroke} />
          <path d="M40 48 L70 28 L100 40 L124 22" fill="none" stroke={stroke} />
        </>
      ) : null}
      <Extra kind={kind} />
    </svg>
  )
}

export function Extra({ kind }: { kind: FigureKind }) {
  const stroke = 'currentColor'
  if (kind === 'beam') {
    return (
      <>
        <path d="M18 50 H142" stroke={stroke} />
        <path d="M30 50 V58 M130 50 V58" stroke={stroke} />
        <path d="M80 18 V50" stroke={stroke} />
        <text x="72" y="14" fontSize="9">P</text>
        <text x="74" y="68" fontSize="8">L</text>
      </>
    )
  }
  if (kind === 'shaft') {
    return (
      <>
        <rect x="28" y="24" width="104" height="24" fill="none" stroke={stroke} />
        <path d="M80 24 V48" stroke={stroke} strokeDasharray="2 2" />
        <text x="84" y="20" fontSize="8">d</text>
      </>
    )
  }
  if (kind === 'spring') {
    return <path d="M30 36 H46 L54 20 L66 52 L78 20 L90 52 L102 20 L110 36 H130" fill="none" stroke={stroke} />
  }
  if (kind === 'column') {
    return (
      <>
        <path d="M70 16 V56" stroke={stroke} />
        <path d="M70 16 H90 M70 56 H50" stroke={stroke} />
        <path d="M70 36 H98" stroke={stroke} />
        <text x="102" y="40" fontSize="8">P</text>
      </>
    )
  }
  if (kind === 'weld') {
    return (
      <>
        <path d="M24 48 H90 L120 24" fill="none" stroke={stroke} />
        <path d="M90 48 L104 34" stroke={stroke} />
        <text x="96" y="58" fontSize="8">leg</text>
      </>
    )
  }
  if (kind === 'bearing') {
    return (
      <>
        <circle cx="80" cy="36" r="22" fill="none" stroke={stroke} />
        <circle cx="80" cy="36" r="8" fill="none" stroke={stroke} />
        <circle cx="80" cy="18" r="3" fill={stroke} />
      </>
    )
  }
  if (kind === 'air') {
    return (
      <>
        <rect x="36" y="22" width="88" height="28" rx="14" fill="none" stroke={stroke} />
        <path d="M36 36 H24 M124 36 H136" stroke={stroke} />
        <text x="62" y="40" fontSize="8">bore</text>
      </>
    )
  }
  if (kind === 'stat') {
    return <path d="M28 52 L48 40 L68 44 L88 24 L108 30 L132 16" fill="none" stroke={stroke} />
  }
  if (kind === 'stack') {
    return (
      <>
        <rect x="40" y="12" width="80" height="12" fill="none" stroke={stroke} />
        <rect x="40" y="28" width="80" height="12" fill="none" stroke={stroke} />
        <rect x="40" y="44" width="80" height="12" fill="none" stroke={stroke} />
      </>
    )
  }
  if (kind === 'gdt') {
    return (
      <>
        <rect x="20" y="24" width="120" height="24" fill="none" stroke={stroke} />
        <path d="M52 24 V48 M88 24 V48" stroke={stroke} />
        <text x="28" y="40" fontSize="8">⌖</text>
      </>
    )
  }
  if (kind === 'motor') {
    return (
      <>
        <circle cx="58" cy="36" r="16" fill="none" stroke={stroke} />
        <rect x="74" y="26" width="50" height="20" fill="none" stroke={stroke} />
        <text x="86" y="40" fontSize="8">T</text>
      </>
    )
  }
  if (kind === 'cost') {
    return <text x="48" y="44" fontSize="22">$</text>
  }
  if (kind === 'time') {
    return (
      <>
        <circle cx="80" cy="36" r="20" fill="none" stroke={stroke} />
        <path d="M80 36 V22 M80 36 H92" stroke={stroke} />
      </>
    )
  }
  if (kind === 'material') {
    return (
      <>
        <rect x="36" y="16" width="88" height="40" fill="none" stroke={stroke} />
        <text x="58" y="40" fontSize="9">E, Sy</text>
      </>
    )
  }
  if (kind === 'force') {
    return (
      <>
        <path d="M28 36 H120" stroke={stroke} />
        <path d="M108 28 L124 36 L108 44" fill="none" stroke={stroke} />
        <text x="60" y="28" fontSize="9">F</text>
      </>
    )
  }
  if (kind === 'area') {
    return (
      <>
        <rect x="36" y="16" width="88" height="40" fill="none" stroke={stroke} />
        <text x="68" y="40" fontSize="9">A</text>
      </>
    )
  }
  if (kind === 'fit') {
    return (
      <>
        <rect x="28" y="20" width="104" height="32" fill="none" stroke={stroke} />
        <rect x="56" y="28" width="48" height="16" fill="none" stroke={stroke} />
        <text x="64" y="18" fontSize="8">δ</text>
      </>
    )
  }
  if (kind === 'gear') {
    return (
      <>
        <circle cx="48" cy="36" r="16" fill="none" stroke={stroke} />
        <circle cx="108" cy="36" r="10" fill="none" stroke={stroke} />
        <path d="M64 36 H98" stroke={stroke} />
        <text x="70" y="30" fontSize="8">Wt</text>
      </>
    )
  }
  if (kind === 'diamond') {
    return (
      <>
        <circle cx="42" cy="36" r="12" fill="none" stroke={stroke} />
        <path d="M78 20 L108 36 L78 52 L68 36 Z" fill="none" stroke={stroke} />
        <path d="M54 36 H68" stroke={stroke} />
        <text x="86" y="18" fontSize="8">w</text>
      </>
    )
  }
  return null
}

export function KnownSwitch({
  on,
  onChange,
  children,
}: {
  on: boolean
  onChange: (on: boolean) => void
  children: ReactNode
}) {
  return (
    <div className={on ? 'space-y-2' : 'space-y-2 opacity-60'}>
      <label className="flex items-center gap-2 text-xs text-muted">
        <input type="checkbox" checked={on} onChange={(event) => onChange(event.target.checked)} />
        I know this value
      </label>
      <div className={on ? '' : 'pointer-events-none'}>{children}</div>
    </div>
  )
}
