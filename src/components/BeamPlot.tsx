import type { BeamCaseId } from '@/lib/beams'
import type { BeamSample } from '@/lib/beams'

export function BeamPlot({
  samples,
  length,
  caseId,
  loadAt,
}: {
  samples: BeamSample[]
  length: number
  caseId: BeamCaseId
  loadAt?: number
}) {
  const width = 680
  const beamY = 58
  const chartTop = 108
  const chartH = 92
  const momentTop = 214
  const pad = 36
  const plotW = width - pad * 2
  const xOf = (x: number) => pad + (x / length) * plotW
  const defMax = Math.max(...samples.map((sample) => Math.abs(sample.deflection)), 1e-12)
  const moments = samples.map((sample) => sample.moment)
  const momentMin = Math.min(0, ...moments)
  const momentMax = Math.max(0, ...moments)
  const momentSpan = momentMax - momentMin || 1
  const defPoints = samples
    .map((sample) => `${xOf(sample.x).toFixed(1)},${(chartTop + 8 + (sample.deflection / defMax) * (chartH - 20)).toFixed(1)}`)
    .join(' ')
  const momentPoints = samples
    .map((sample) => {
      const y = momentTop + 8 + ((momentMax - sample.moment) / momentSpan) * (chartH - 20)
      return `${xOf(sample.x).toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  const zeroMoment = momentTop + 8 + (momentMax / momentSpan) * (chartH - 20)
  const distributed = caseId.endsWith('udl')
  const fixedLeft = caseId.startsWith('cantilever') || caseId.startsWith('fixed')
  const fixedRight = caseId.startsWith('fixed')
  const pointX = caseId === 'simple-offset' ? (loadAt ?? length / 2) : caseId.includes('center') || caseId.startsWith('fixed') ? length / 2 : length

  return (
    <svg viewBox={`0 0 ${width} 320`} className="h-auto w-full text-ink" role="img" aria-label="Deflection and moment diagrams">
      <text x={pad} y={14} className="fill-muted text-[11px]">
        Beam and load. Deflection shape is exaggerated.
      </text>
      {fixedLeft ? <Wall x={pad} y={beamY} /> : <Pin x={pad} y={beamY} />}
      {fixedRight ? <Wall x={width - pad} y={beamY} flip /> : caseId.startsWith('cantilever') ? null : <Pin x={width - pad} y={beamY} />}
      <line x1={pad} y1={beamY} x2={width - pad} y2={beamY} stroke="currentColor" strokeWidth="3" />
      {distributed
        ? Array.from({ length: 9 }, (_, index) => {
            const x = pad + ((index + 0.5) / 9) * plotW
            return <Arrow key={index} x={x} y={beamY - 28} />
          })
        : <Arrow x={xOf(pointX)} y={beamY - 28} />}
      <text x={pad} y={chartTop} className="fill-muted text-[11px]">
        Deflection, downward positive
      </text>
      <line x1={pad} y1={chartTop + 8} x2={width - pad} y2={chartTop + 8} stroke="var(--line)" />
      <polyline points={defPoints} fill="none" stroke="var(--accent)" strokeWidth="2" />
      <text x={pad} y={momentTop} className="fill-muted text-[11px]">
        Moment, sagging positive
      </text>
      <line x1={pad} y1={zeroMoment} x2={width - pad} y2={zeroMoment} stroke="var(--line)" />
      <polyline points={momentPoints} fill="none" stroke="var(--accent-2)" strokeWidth="2" />
    </svg>
  )
}

function Arrow({ x, y }: { x: number; y: number }) {
  return (
    <g stroke="var(--accent)" fill="var(--accent)">
      <line x1={x} y1={y} x2={x} y2={y + 22} strokeWidth="1.5" />
      <path d={`M ${x - 4} ${y + 16} L ${x} ${y + 24} L ${x + 4} ${y + 16}`} />
    </g>
  )
}

function Pin({ x, y }: { x: number; y: number }) {
  return <path d={`M ${x} ${y + 2} l -8 12 h 16 z`} fill="none" stroke="currentColor" strokeWidth="1.4" />
}

function Wall({ x, y, flip = false }: { x: number; y: number; flip?: boolean }) {
  const dir = flip ? -1 : 1
  return (
    <g stroke="currentColor" fill="none" strokeWidth="1.3">
      <line x1={x} y1={y - 18} x2={x} y2={y + 18} />
      {Array.from({ length: 5 }, (_, index) => {
        const yy = y - 16 + index * 8
        return <line key={index} x1={x} y1={yy} x2={x + dir * 7} y2={yy + 5} />
      })}
    </g>
  )
}
