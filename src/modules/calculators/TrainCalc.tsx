import { useId, useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { KnownSwitch } from '@/components/InfoTip'
import { Callout, Quantity } from '@/components/Readout'
import { Button } from '@/components/ui'
import { SelectField, UnitField } from '@/components/UnitField'
import { fieldNote } from '@/data/fieldNotes'
import { useDraft } from '@/hooks/useDraft'
import {
  analyzeTrain,
  outputRpmForRatio,
  parseRows,
  rowsFromGears,
  serializeRows,
  teethForOutputRpm,
  TRAIN_PRESETS,
  withLastMeshTeeth,
  type TrainAnalysis,
  type TrainGear,
  type TrainJoin,
  type TrainRow,
} from '@/lib/machine/train'
import { attempt, read } from '@/modules/calculators/read'
import { useApp } from '@/state/useApp'

const EXAMPLE: Record<string, string> = {
  speed: '1500 rpm',
  loadFrom: 'torque',
  power: '1.571 kW',
  torque: '10 N m',
  efficiency: '0.98',
  'use:efficiency': 'no',
  solve: 'forward',
  targetSpeed: '166.667 rpm',
  targetRatio: '9',
  gears: serializeRows(rowsFromGears(TRAIN_PRESETS.compound)),
}

const SYMBOLS = [
  ['N', 'Teeth', 'Tooth count. The speed ratio of one external mesh is the driven count over the driver count.', '1'],
  ['m', 'Module', 'Pitch diameter divided by tooth count. Two gears mesh only when they share a module.', 'mm'],
  ['d', 'Pitch diameter', 'Module times tooth count.', 'mm'],
  ['a', 'Center distance', 'Half the sum of the two pitch diameters, for an external mesh.', 'mm'],
  ['n', 'Speed', 'Shaft speed. An external mesh flips the sign and multiplies by the inverse tooth ratio.', 'rpm'],
  ['T', 'Torque', 'Shaft torque. It grows with the tooth ratio and shrinks with each mesh loss.', 'N·m'],
  ['η', 'Mesh efficiency', 'Fraction of power kept at one external mesh. A shared shaft does not take another loss.', '1'],
  ['V', 'Pitch-line velocity', 'π d n, with d in metres and n in revolutions per second.', 'm/s'],
] as const

function toRpm(radPerSec: number): number {
  return (radPerSec * 60) / (2 * Math.PI)
}

function gearsFromRows(rows: TrainRow[]): TrainGear[] {
  return rows.map((row, index) => ({
    id: row.id,
    teeth: read({ v: row.teeth }, 'v', 'dimensionless', `Gear ${index + 1} teeth`),
    moduleMm: read({ v: row.module }, 'v', 'length', `Gear ${index + 1} module`) * 1000,
    join: row.join,
  }))
}

function freshId(rows: TrainRow[]): string {
  const taken = new Set(rows.map((row) => row.id))
  let n = rows.length + 1
  while (taken.has(`g${n}`)) n += 1
  return `g${n}`
}

export function TrainCalc() {
  const { values, set, replace } = useDraft('train', EXAMPLE)
  const { prefillCalc } = useApp()
  const rows = useMemo(() => parseRows(values.gears ?? ''), [values.gears])
  const ideal = values['use:efficiency'] === 'no'
  const fromPower = values.loadFrom === 'power'
  const solve = values.solve ?? 'forward'

  const train = useMemo(
    () =>
      attempt(() => {
        const efficiency = ideal ? null : read(values, 'efficiency', 'dimensionless', 'Mesh efficiency')
        return analyzeTrain({
          gears: gearsFromRows(rows),
          inputRpm: toRpm(read(values, 'speed', 'angularVelocity', 'Input speed')),
          inputTorqueNm: fromPower ? null : read(values, 'torque', 'torque', 'Input torque'),
          inputPowerW: fromPower ? read(values, 'power', 'power', 'Input power') : null,
          meshEfficiency: efficiency,
        })
      }),
    [fromPower, ideal, rows, values],
  )

  const solved = useMemo(() => {
    if (!train.ok || solve === 'forward') return null
    return attempt(() => {
      const built = gearsFromRows(rows)
      if (solve === 'ratio') {
        const ratio = read(values, 'targetRatio', 'dimensionless', 'Target ratio')
        const rpm = outputRpmForRatio(train.value.inputRpm, ratio)
        const teeth = teethForOutputRpm(built, train.value.inputRpm, rpm, ideal ? null : read(values, 'efficiency', 'dimensionless', 'Mesh efficiency'))
        return { rpm, teeth, ratio }
      }
      const rpm = toRpm(read(values, 'targetSpeed', 'angularVelocity', 'Target output speed'))
      const teeth = teethForOutputRpm(built, train.value.inputRpm, rpm, ideal ? null : read(values, 'efficiency', 'dimensionless', 'Mesh efficiency'))
      return { rpm, teeth, ratio: train.value.inputRpm / rpm }
    })
  }, [ideal, rows, solve, train, values])

  const writeRows = (next: TrainRow[]) => set('gears', serializeRows(next))

  const applyPreset = (name: keyof typeof TRAIN_PRESETS) => {
    replace({ ...values, gears: serializeRows(rowsFromGears(TRAIN_PRESETS[name])) })
  }

  const update = (index: number, patch: Partial<TrainRow>) => {
    writeRows(rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)))
  }

  const move = (index: number, direction: -1 | 1) => {
    const other = index + direction
    const left = rows[index]
    const right = rows[other]
    if (!left || !right || other < 0 || other >= rows.length) return
    const next = rows.slice()
    next[index] = right
    next[other] = left
    writeRows(parseRows(serializeRows(next)))
  }

  const add = (join: TrainJoin) => {
    const last = rows[rows.length - 1]
    const teeth = last ? (join === 'compound' ? String(Math.max(12, Math.round(Number(last.teeth) / 2) || 12)) : String((Number(last.teeth) || 20) * 2)) : '40'
    writeRows([
      ...rows,
      { id: freshId(rows), teeth, module: last?.module || '2 mm', join },
    ])
  }

  const checkMesh = (analysis: TrainAnalysis, driverId: string, drivenId: string) => {
    const driver = analysis.gears.find((gear) => gear.id === driverId)
    const driven = analysis.gears.find((gear) => gear.id === drivenId)
    if (!driver || !driven) return
    const face = Math.PI * driver.moduleMm * 4
    prefillCalc('spur', {
      pinionTeeth: String(driver.teeth),
      gearTeeth: String(driven.teeth),
      module: `${driver.moduleMm} mm`,
      speed: `${driver.rpm} rpm`,
      loadFrom: 'torque',
      torque: `${driver.torqueNm} N m`,
      face: `${face.toFixed(3)} mm`,
      solve: 'forward',
      'use:mate': 'yes',
    })
  }

  return (
    <CalculatorShell
      calculatorId="train"
      kicker="Motion"
      title="Gear train"
      latex={String.raw`\dfrac{n_{in}}{n_{out}}=\prod\dfrac{N_{driven}}{N_{driver}},\quad T_{out}=T_{in}\prod\dfrac{N_{driven}}{N_{driver}}\eta`}
      assumptions={[
        'External spur meshes. Each mesh reverses the rotation. The speed ratio of a mesh is the driven tooth count over the driver tooth count. Torque grows by that ratio and by the mesh efficiency.',
        'A compound stage is two gears fixed on one shaft. They share speed, direction, and shaft torque. The tooth count of the gear that meshes onward is the one that sets the next ratio. Its module does not have to match the other gear on the shaft.',
        'An idler is an external mesh whose teeth cancel in the overall ratio. It still reverses the direction. Two reversals, a direct mesh plus one idler, put the output back in the input direction.',
        'Center distance is m (N1 + N2) / 2 and is only a real mesh when both gears use the same module. Pitch-line velocity is π d n. Efficiency defaults to a perfect mesh. About 0.98 per spur mesh is a typical first number when you turn the switch on. Losses compound, so two meshes keep 0.98 squared of the power. Speed is unchanged.',
        'This is kinematics and torque, not tooth stress. Check a mesh opens the spur-gear Lewis and Hertz page with that mesh’s teeth, module, speed, and torque.',
      ]}
      summary={train.ok ? `${train.value.outputRpm.toFixed(1)} rpm out. Speed ratio ${train.value.speedRatio.toFixed(3)}. Torque ratio ${train.value.torqueRatio.toFixed(3)}.` : ''}
      inputs={values}
      results={
        train.ok ? (
          <>
            <TrainSketch analysis={train.value} />
            {train.value.meshes.some((mesh) => mesh.moduleMismatch) ? (
              <Callout tone="warn">Meshing gears have to share a module. A highlighted mesh is drawn at the pitch-circle center distance, but it is not a real mesh until the modules match.</Callout>
            ) : null}
            <Quantity label="Overall speed ratio" value={train.value.speedRatio} dimension="dimensionless" note="Input speed / output speed" />
            <Quantity label="Torque ratio" value={train.value.torqueRatio} dimension="dimensionless" note={ideal ? 'Ideal mesh, efficiency 1' : 'Includes the mesh efficiency on every external mesh'} />
            <Quantity label="Output speed" value={(train.value.outputRpm * 2 * Math.PI) / 60} dimension="angularVelocity" />
            <Quantity label="Output torque" value={train.value.outputTorqueNm} dimension="torque" />
            <Quantity label="Output power" value={train.value.outputPowerW} dimension="power" />
            <p className="text-sm text-ink">Output direction: {train.value.outputDirection === 1 ? 'same as the input' : 'opposite the input'}.</p>
            <Button size="sm" variant="secondary" onClick={() => prefillCalc('beltdrive', {
              loadFrom: 'torque',
              torque: `${train.value.outputTorqueNm.toFixed(3)} N m`,
              speed: `${train.value.outputRpm.toFixed(2)} rpm`,
              power: `${(train.value.outputPowerW / 1000).toFixed(3)} kW`,
            })}>Drive this output with a belt or chain</Button>
            {solved?.ok ? (
              <div className="mt-2 rounded-md border border-line bg-panel-2 p-3 text-sm">
                <p>
                  {solve === 'teeth'
                    ? `The last mesh needs ${solved.value.teeth.exact.toFixed(2)} teeth for ${solved.value.rpm.toFixed(2)} rpm out.`
                    : `A ratio of ${solved.value.ratio.toFixed(3)} is ${solved.value.rpm.toFixed(2)} rpm out, which wants ${solved.value.teeth.exact.toFixed(2)} teeth on the last mesh.`}
                </p>
                <p className="mt-1 text-muted">Nearest whole tooth count is {solved.value.teeth.nearest}.</p>
                <Button className="mt-2" size="sm" variant="secondary" onClick={() => writeRows(withLastMeshTeeth(rows, solved.value.teeth.nearest))}>
                  Use {solved.value.teeth.nearest} teeth
                </Button>
              </div>
            ) : solved && !solved.ok ? <Callout tone="warn">{solved.error}</Callout> : null}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <caption className="mb-1 text-left text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">Gears</caption>
                <thead>
                  <tr className="text-left text-[11px] tracking-wide text-muted uppercase">
                    <th className="py-1 pr-3 font-medium">Gear</th>
                    <th className="py-1 pr-3 font-medium">Teeth</th>
                    <th className="py-1 pr-3 font-medium">Pitch diameter</th>
                    <th className="py-1 pr-3 font-medium">Speed</th>
                    <th className="py-1 pr-3 font-medium">Direction</th>
                    <th className="py-1 pr-3 font-medium">Torque</th>
                    <th className="py-1 font-medium">Power</th>
                  </tr>
                </thead>
                <tbody>
                  {train.value.gears.map((gear, index) => (
                    <tr key={gear.id} className="border-t border-line">
                      <td className="py-1.5 pr-3">{index + 1} · {gear.join}{gear.moduleMismatch ? ' · module' : ''}</td>
                      <td className="num py-1.5 pr-3">{gear.teeth}</td>
                      <td className="num py-1.5 pr-3">{(gear.diameterM * 1000).toFixed(2)} mm</td>
                      <td className="num py-1.5 pr-3">{gear.rpm.toFixed(2)} rpm</td>
                      <td className="py-1.5 pr-3">{gear.direction === 1 ? 'CW' : 'CCW'}</td>
                      <td className="num py-1.5 pr-3">{gear.torqueNm.toFixed(3)} N·m</td>
                      <td className="num py-1.5">{gear.powerW.toFixed(1)} W</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <caption className="mb-1 text-left text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">Meshes</caption>
                <thead>
                  <tr className="text-left text-[11px] tracking-wide text-muted uppercase">
                    <th className="py-1 pr-3 font-medium">Mesh</th>
                    <th className="py-1 pr-3 font-medium">Ratio</th>
                    <th className="py-1 pr-3 font-medium">Center distance</th>
                    <th className="py-1 pr-3 font-medium">Pitch-line velocity</th>
                    <th className="py-1 font-medium">Stress</th>
                  </tr>
                </thead>
                <tbody>
                  {train.value.meshes.map((mesh) => (
                    <tr key={`${mesh.driverId}-${mesh.drivenId}`} className="border-t border-line">
                      <td className="py-1.5 pr-3">{mesh.idler ? 'Idler' : 'Mesh'}{mesh.moduleMismatch ? ' · modules differ' : ''}</td>
                      <td className="num py-1.5 pr-3">{mesh.teethRatio.toFixed(3)}</td>
                      <td className="num py-1.5 pr-3">{(mesh.centerM * 1000).toFixed(2)} mm</td>
                      <td className="num py-1.5 pr-3">{mesh.pitchLineMps.toFixed(3)} m/s</td>
                      <td className="py-1.5">
                        <Button size="sm" variant="secondary" onClick={() => checkMesh(train.value, mesh.driverId, mesh.drivenId)}>Check this mesh</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : <Callout tone="warn">{train.error}</Callout>
      }
    >
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => applyPreset('single')}>Single reduction</Button>
        <Button size="sm" variant="secondary" onClick={() => applyPreset('compound')}>Two-stage compound</Button>
        <Button size="sm" variant="secondary" onClick={() => applyPreset('idler')}>Idler</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("traincalc.0")} label="Input speed" dimension="angularVelocity" value={values.speed ?? ''} onChange={(value) => set('speed', value)} />
        <SelectField info={fieldNote("traincalc.1")} label="Load from" value={values.loadFrom ?? 'torque'} onChange={(value) => set('loadFrom', value)}>
          <option value="torque">Input torque</option>
          <option value="power">Input power</option>
        </SelectField>
        <UnitField info={fieldNote("traincalc.2")} label="Input power" dimension="power" value={values.power ?? ''} onChange={(value) => set('power', value)} disabled={!fromPower} />
        <UnitField info={fieldNote("traincalc.3")} label="Input torque" dimension="torque" value={values.torque ?? ''} onChange={(value) => set('torque', value)} disabled={fromPower} />
      </div>
      <KnownSwitch on={!ideal} onChange={(on) => set('use:efficiency', on ? 'yes' : 'no')}>
        <UnitField info={fieldNote("traincalc.4")} label="Mesh efficiency" dimension="dimensionless" value={values.efficiency ?? ''} onChange={(value) => set('efficiency', value)} disabled={ideal} />
        {ideal ? <p className="text-xs text-muted">Mesh efficiency: Not evaluated (input off). The train is ideal, so each mesh keeps all of the power.</p> : null}
      </KnownSwitch>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("traincalc.5")} label="Solve for" value={solve} onChange={(value) => set('solve', value)}>
          <option value="forward">Speeds and torques</option>
          <option value="teeth">Last-mesh teeth for a target output speed</option>
          <option value="ratio">Output speed for a target ratio</option>
        </SelectField>
        <UnitField info={fieldNote("traincalc.6")} label="Target output speed" dimension="angularVelocity" value={values.targetSpeed ?? ''} onChange={(value) => set('targetSpeed', value)} disabled={solve !== 'teeth'} />
        <UnitField info={fieldNote("traincalc.7")} label="Target speed ratio" dimension="dimensionless" value={values.targetRatio ?? ''} onChange={(value) => set('targetRatio', value)} disabled={solve !== 'ratio'} />
      </div>
      <div className="space-y-3">
        {rows.map((row, index) => (
          <div key={row.id} className="rounded-md border border-line p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">Gear {index + 1}</p>
              <div className="flex flex-wrap gap-1">
                <Button size="sm" variant="ghost" disabled={index === 0} onClick={() => move(index, -1)}>Earlier</Button>
                <Button size="sm" variant="ghost" disabled={index === rows.length - 1} onClick={() => move(index, 1)}>Later</Button>
                <Button size="sm" variant="ghost" disabled={rows.length < 3} onClick={() => writeRows(parseRows(serializeRows(rows.filter((_, rowIndex) => rowIndex !== index))))}>Remove</Button>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <UnitField info={fieldNote("traincalc.8")} label="Teeth" dimension="dimensionless" value={row.teeth} onChange={(value) => update(index, { teeth: value })} minimum={1} />
              <UnitField info={fieldNote("traincalc.9")} label="Module" dimension="length" value={row.module} onChange={(value) => update(index, { module: value })} />
              <SelectField info={fieldNote("traincalc.10")} label="Connection" value={index === 0 ? 'input' : row.join} onChange={(value) => update(index, { join: value as TrainJoin })} disabled={index === 0}>
                <option value="input">Input</option>
                <option value="mesh">Mesh</option>
                <option value="compound">Compound, shared shaft</option>
                <option value="idler">Idler</option>
              </SelectField>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => add('mesh')}>Add mesh</Button>
        <Button size="sm" variant="secondary" onClick={() => add('compound')}>Add compound</Button>
        <Button size="sm" variant="secondary" onClick={() => add('idler')}>Add idler</Button>
      </div>
      <table className="w-full text-sm">
        <caption className="mb-1 text-left text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">Symbols</caption>
        <thead>
          <tr className="text-left text-[11px] tracking-wide text-muted uppercase">
            <th className="py-1 pr-3 font-medium">Symbol</th>
            <th className="py-1 pr-3 font-medium">Name</th>
            <th className="py-1 pr-3 font-medium">Meaning</th>
            <th className="py-1 font-medium">SI units</th>
          </tr>
        </thead>
        <tbody>
          {SYMBOLS.map((row) => (
            <tr key={row[0]} className="border-t border-line">
              <td className="py-1.5 pr-3">{row[0]}</td>
              <td className="py-1.5 pr-3">{row[1]}</td>
              <td className="py-1.5 pr-3 text-muted">{row[2]}</td>
              <td className="py-1.5">{row[3]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </CalculatorShell>
  )
}

function TrainSketch({ analysis }: { analysis: TrainAnalysis }) {
  const markerId = useId().replace(/:/g, '')
  const nodes = layout(analysis)
  const minX = Math.min(...nodes.map((node) => node.x - node.r))
  const maxX = Math.max(...nodes.map((node) => node.x + node.r))
  const maxR = Math.max(...nodes.map((node) => node.r))
  const stacks = new Map<number, number>()
  for (const node of nodes) stacks.set(node.x, (stacks.get(node.x) ?? 0) + 1)
  const stack = Math.max(...stacks.values())
  const viewW = 760
  const scale = Math.min((viewW - 56) / Math.max(maxX - minX, 1), 180 / Math.max(maxR * 2, 1))
  const viewH = 56 + maxR * 2 * scale + stack * 36
  const cy = 28 + maxR * scale
  const sx = (x: number) => 28 + (x - minX) * scale
  const drawn = nodes.slice().sort((a, b) => b.r - a.r)
  const labelSlot = new Map<string, number>()
  for (const node of nodes) {
    const mates = nodes.filter((other) => other.x === node.x)
    labelSlot.set(node.gear.id, mates.findIndex((other) => other.gear.id === node.gear.id))
  }
  return (
    <div className="overflow-x-auto rounded-md border border-line bg-panel-2">
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="h-auto w-full min-w-[520px]"
        role="img"
        aria-label={`Gear train, ${analysis.inputRpm.toFixed(1)} rpm in, ${analysis.outputRpm.toFixed(1)} rpm out, speed ratio ${analysis.speedRatio.toFixed(2)}`}
      >
        <defs>
          <marker id={markerId} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
            <path d="M0,0 L7,3.5 L0,7 Z" fill="var(--accent)" />
          </marker>
        </defs>
        {[...new Set(nodes.map((node) => node.x))].map((x) => {
          const mates = nodes.filter((node) => node.x === x)
          const reach = Math.max(...mates.map((node) => node.r)) * scale + 14
          return <line key={`shaft-${x}`} x1={sx(x)} y1={cy - reach} x2={sx(x)} y2={cy + reach} stroke="var(--accent-2)" strokeWidth="3" />
        })}
        {drawn.map((node) => {
          const cx = sx(node.x)
          const radius = node.r * scale
          const teeth = Math.max(8, Math.min(node.gear.teeth, 48))
          const phase = node.gear.shaft % 2 === 0 ? 0 : Math.PI / teeth
          const marks = Array.from({ length: teeth }, (_, tooth) => {
            const angle = phase + (tooth / teeth) * Math.PI * 2
            return {
              x1: cx + Math.cos(angle) * radius * 0.9,
              y1: cy + Math.sin(angle) * radius * 0.9,
              x2: cx + Math.cos(angle) * radius * 1.06,
              y2: cy + Math.sin(angle) * radius * 1.06,
            }
          })
          const clockwise = node.gear.direction === 1
          const arcR = Math.max(10, radius * 0.58)
          const start = (clockwise ? -150 : -30) * (Math.PI / 180)
          const end = (clockwise ? -30 : -150) * (Math.PI / 180)
          const arc = `M ${cx + Math.cos(start) * arcR} ${cy + Math.sin(start) * arcR} A ${arcR} ${arcR} 0 0 ${clockwise ? 1 : 0} ${cx + Math.cos(end) * arcR} ${cy + Math.sin(end) * arcR}`
          const slot = labelSlot.get(node.gear.id) ?? 0
          const mates = nodes.filter((other) => other.x === node.x)
          const lowest = Math.max(...mates.map((other) => other.r))
          const labelY = cy + lowest * scale + 16 + slot * 34
          return (
            <g key={node.gear.id}>
              <circle cx={cx} cy={cy} r={Math.max(radius, 1)} fill="var(--panel)" stroke={node.gear.join === 'idler' ? 'var(--accent-2)' : 'var(--ink)'} strokeWidth={node.gear.moduleMismatch ? 2.5 : 1.4} strokeDasharray={node.gear.join === 'compound' ? '4 3' : undefined} />
              {marks.map((mark, tooth) => (
                <line key={`${node.gear.id}-tooth-${tooth}`} x1={mark.x1} y1={mark.y1} x2={mark.x2} y2={mark.y2} stroke="var(--ink)" strokeWidth="1" />
              ))}
              <circle cx={cx} cy={cy} r="5" fill="var(--accent-2)" />
              <path d={arc} fill="none" stroke="var(--accent)" strokeWidth="1.6" markerEnd={`url(#${markerId})`} />
              <text x={cx} y={labelY} textAnchor="middle" fill="var(--ink)" fontSize="11">{node.gear.teeth} T · {node.gear.rpm.toFixed(1)} rpm</text>
              <text x={cx} y={labelY + 13} textAnchor="middle" fill="var(--muted)" fontSize="11">{node.gear.torqueNm.toFixed(2)} N·m</text>
            </g>
          )
        })}
        <text x={sx(nodes[0]?.x ?? 0)} y="16" textAnchor="middle" fill="var(--accent)" fontSize="11" fontWeight="600">Input · CW</text>
        <text x={sx(nodes[nodes.length - 1]?.x ?? 0)} y="16" textAnchor="middle" fill="var(--accent)" fontSize="11" fontWeight="600">Output · {analysis.outputDirection === 1 ? 'CW' : 'CCW'}</text>
      </svg>
      <p className="px-3 py-2 text-xs text-muted">Pitch circles to scale. The blue line is the shaft. A dashed circle is the second gear on that shaft. Input is clockwise, and each external mesh reverses it.</p>
    </div>
  )
}

function layout(analysis: TrainAnalysis): Array<{ x: number; r: number; gear: TrainAnalysis['gears'][number] }> {
  const nodes: Array<{ x: number; r: number; gear: TrainAnalysis['gears'][number] }> = []
  for (const gear of analysis.gears) {
    const r = (gear.diameterM * 1000) / 2
    const previous = nodes[nodes.length - 1]
    const x = !previous || gear.join === 'compound' ? (previous?.x ?? 0) : previous.x + previous.r + r
    nodes.push({ x, r, gear })
  }
  return nodes
}
