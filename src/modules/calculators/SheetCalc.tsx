import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { InfoTip, KnownSwitch } from '@/components/InfoTip'
import { Callout, LimitBadge, Quantity } from '@/components/Readout'
import { SelectField, UnitField } from '@/components/UnitField'
import { Button } from '@/components/ui'
import { fieldNote } from '@/data/fieldNotes'
import { useDraft } from '@/hooks/useDraft'
import {
  DFM_TIPS,
  GAUGES,
  PROCESSES,
  SHEET_MATERIALS,
  airBendRadius,
  bendAllowance,
  bendDeduction,
  flangeFromFlat,
  flatFromOutside,
  gaugeThickness,
  holeToBend,
  holeToEdge,
  kFromMeasuredFlat,
  minFlange,
  minHole,
  minInsideRadius,
  outsideSetback,
  recommendedK,
  sheetMaterial,
  suggestedVDie,
  angleFromAllowance,
  radiusFromAllowance,
  thicknessFromAllowance,
  type GaugeFamily,
} from '@/lib/machine/sheetmetal'
import { attempt, read } from '@/modules/calculators/read'
import { useApp } from '@/state/useApp'

const EXAMPLE: Record<string, string> = {
  solve: 'forward',
  material: '5052-h32',
  angle: '90 deg',
  radius: '2 mm',
  thickness: '1.5 mm',
  k: '0.4',
  'use:k': 'yes',
  flangeA: '20 mm',
  flangeB: '30 mm',
  bends: '1',
  flat: '47.084 mm',
  allowance: '4.084 mm',
  hole: '3 mm',
  holeBend: '8 mm',
  holeEdge: '5 mm',
  flange: '12 mm',
  'use:checks': 'yes',
  vdie: '12 mm',
  'use:vdie': 'no',
}

const SYMBOLS = [
  ['θ', 'Bend angle', 'The angle the sheet turns through, not the inside angle left between the flanges.', 'degrees'],
  ['R', 'Inside radius', 'The radius on the inside of the bend. Air bending sets it from the V die.', 'mm'],
  ['T', 'Thickness', 'Call this in millimetres on the drawing. A gauge number is not a thickness.', 'mm'],
  ['K', 'K-factor', 'Where the neutral axis sits, as a fraction of thickness from the inside face.', '1'],
  ['BA', 'Bend allowance', 'Arc length of the neutral axis. θ in degrees times π/180 times (R + K T).', 'mm'],
  ['OSSB', 'Outside setback', 'How far the outside mold line sits back from the bend apex. tan(θ/2)·(R + T).', 'mm'],
  ['BD', 'Bend deduction', 'What you subtract from the sum of the outside flanges. 2·OSSB − BA.', 'mm'],
] as const

export function SheetCalc() {
  const { values, set, replace } = useDraft('sheet', EXAMPLE)
  const { go } = useApp()
  const result = useMemo(() => attempt(() => compute(values)), [values])
  const material = sheetMaterial(values.material || '5052-h32')

  return (
    <CalculatorShell
      calculatorId="sheet"
      kicker="Structures"
      title="Sheet metal"
      latex={String.raw`BA=\theta\dfrac{\pi}{180}(R+KT)\qquad BD=2\tan\dfrac{\theta}{2}(R+T)-BA`}
      assumptions={[
        'Bend allowance is the neutral-axis arc. K is a fraction of thickness measured from the inside face. A shop K comes from a test coupon on that press, die, and material.',
        'Outside flanges are the lengths you would measure to the apex if the bend were sharp. The flat is those lengths minus one bend deduction per bend.',
        'Strengths and minimum radii are typical published values for the named temper. The material cert and a bend coupon govern. Gauge rows are nominal and are not a drawing requirement.',
      ]}
      summary={result.ok ? `Flat ${(result.value.flat * 1000).toFixed(2)} mm. BA ${(result.value.ba * 1000).toFixed(2)} mm.` : ''}
      inputs={values}
      results={result.ok ? <Results value={result.value} /> : <Callout tone="warn">{result.error}</Callout>}
    >
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => replace(EXAMPLE)}>90° example</Button>
        <Button size="sm" variant="secondary" onClick={() => replace({ ...EXAMPLE, material: '6061-t6', radius: '2 mm', 'use:checks': 'yes' })}>6061-T6 tight bend</Button>
        <Button size="sm" variant="secondary" onClick={() => go({ name: 'suppliers', category: 'sheet' })}>Sheet metal suppliers</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote('sheet.0')} label="Solve for" value={values.solve ?? 'forward'} onChange={(value) => set('solve', value)}>
          <option value="forward">Allowance, deduction, and flat</option>
          <option value="angle">Angle, from a measured allowance</option>
          <option value="radius">Inside radius, from a measured allowance</option>
          <option value="thickness">Thickness, from a measured allowance</option>
          <option value="k">K-factor, from a measured allowance</option>
          <option value="ktest">K-factor, from a measured flat</option>
          <option value="flange">Second flange, from a target flat</option>
        </SelectField>
        <SelectField info={fieldNote('sheet.1')} label="Alloy" value={values.material ?? '5052-h32'} onChange={(value) => set('material', value)}>
          {SHEET_MATERIALS.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </SelectField>
        <UnitField info={fieldNote('sheet.2')} label="Bend angle" dimension="angle" value={values.angle ?? ''} onChange={(value) => set('angle', value)} disabled={(values.solve ?? 'forward') === 'angle'} />
        <UnitField info={fieldNote('sheet.3')} label="Inside radius" dimension="length" value={values.radius ?? ''} onChange={(value) => set('radius', value)} disabled={(values.solve ?? 'forward') === 'radius'} />
        <UnitField info={fieldNote('sheet.4')} label="Thickness" dimension="length" value={values.thickness ?? ''} onChange={(value) => set('thickness', value)} disabled={(values.solve ?? 'forward') === 'thickness'} />
        <KnownSwitch on={values['use:k'] !== 'no'} onChange={(on) => set('use:k', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote('sheet.5')} label="K-factor" dimension="dimensionless" value={values.k ?? ''} onChange={(value) => set('k', value)} disabled={values['use:k'] === 'no' || (values.solve ?? 'forward') === 'k' || (values.solve ?? 'forward') === 'ktest'} />
        </KnownSwitch>
        <UnitField info={fieldNote('sheet.6')} label="Outside flange A" dimension="length" value={values.flangeA ?? ''} onChange={(value) => set('flangeA', value)} />
        <UnitField info={fieldNote('sheet.7')} label="Outside flange B" dimension="length" value={values.flangeB ?? ''} onChange={(value) => set('flangeB', value)} disabled={(values.solve ?? 'forward') === 'flange'} />
        <UnitField info={fieldNote('sheet.8')} label="Number of bends" dimension="dimensionless" value={values.bends ?? ''} onChange={(value) => set('bends', value)} />
        <UnitField info={fieldNote('sheet.15')} label="Measured allowance" dimension="length" value={values.allowance ?? ''} onChange={(value) => set('allowance', value)} disabled={!['angle', 'radius', 'thickness', 'k'].includes(values.solve ?? 'forward')} />
        <UnitField info={fieldNote('sheet.9')} label="Measured flat" dimension="length" value={values.flat ?? ''} onChange={(value) => set('flat', value)} disabled={!['ktest', 'flange'].includes(values.solve ?? 'forward')} />
      </div>
      <p className="text-sm text-muted">{material.use} {material.bendNote}</p>
      <KnownSwitch on={values['use:checks'] !== 'no'} onChange={(on) => set('use:checks', on ? 'yes' : 'no')}>
        <div className="grid gap-3 sm:grid-cols-2">
          <UnitField info={fieldNote('sheet.13')} label="Shortest flange" dimension="length" value={values.flange ?? ''} onChange={(value) => set('flange', value)} disabled={values['use:checks'] === 'no'} />
          <UnitField info={fieldNote('sheet.10')} label="Smallest hole" dimension="length" value={values.hole ?? ''} onChange={(value) => set('hole', value)} disabled={values['use:checks'] === 'no'} />
          <UnitField info={fieldNote('sheet.11')} label="Hole to bend" dimension="length" value={values.holeBend ?? ''} onChange={(value) => set('holeBend', value)} disabled={values['use:checks'] === 'no'} />
          <UnitField info={fieldNote('sheet.12')} label="Hole to edge" dimension="length" value={values.holeEdge ?? ''} onChange={(value) => set('holeEdge', value)} disabled={values['use:checks'] === 'no'} />
        </div>
      </KnownSwitch>
      <KnownSwitch on={values['use:vdie'] === 'yes'} onChange={(on) => set('use:vdie', on ? 'yes' : 'no')}>
        <UnitField info={fieldNote('sheet.14')} label="V-die opening" dimension="length" value={values.vdie ?? ''} onChange={(value) => set('vdie', value)} disabled={values['use:vdie'] !== 'yes'} />
      </KnownSwitch>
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
      <Materials />
      <Gauges />
      <Processes />
      <Tips />
    </CalculatorShell>
  )
}

type SheetResult = ReturnType<typeof compute>

function Results({ value }: { value: SheetResult }) {
  return (
    <>
      <Quantity label="Bend allowance" value={value.ba} dimension="length" />
      <Quantity label="Outside setback" value={value.ossb} dimension="length" />
      <Quantity label="Bend deduction" value={value.bd} dimension="length" />
      <Quantity label="Flat length" value={value.flat} dimension="length" note={`${value.bends} bend${value.bends === 1 ? '' : 's'}, outside flanges`} />
      <Quantity label="K-factor" value={value.k} dimension="dimensionless" note={value.kSource} />
      <Quantity label="R/T" value={value.rt} dimension="dimensionless" />
      {value.solved != null ? <Quantity label={value.solvedLabel} value={value.solved} dimension={value.solvedDimension} /> : null}
      <LimitBadge tone={value.radiusOk ? 'pass' : 'fail'} word="Radius" detail={value.radiusDetail} />
      <LimitBadge tone={value.flangeOk ? 'pass' : 'short'} word="Flange" detail={value.flangeDetail} />
      <LimitBadge tone={value.holeOk ? 'pass' : 'fail'} word="Hole" detail={value.holeDetail} />
      <LimitBadge tone={value.holeBendOk ? 'pass' : 'short'} word="To bend" detail={value.holeBendDetail} />
      <LimitBadge tone={value.holeEdgeOk ? 'pass' : 'short'} word="To edge" detail={value.holeEdgeDetail} />
      <p className="text-xs text-muted">{value.dieNote}</p>
      <p className="text-xs text-muted">{value.springNote}</p>
    </>
  )
}

function compute(values: Record<string, string>) {
  const material = sheetMaterial(values.material || '5052-h32')
  const solve = values.solve ?? 'forward'
  let angle = solve === 'angle' ? 90 : read(values, 'angle', 'angle', 'Bend angle') * (180 / Math.PI)
  let radius = solve === 'radius' ? 0 : read(values, 'radius', 'length', 'Inside radius')
  let thickness = solve === 'thickness' ? 0 : read(values, 'thickness', 'length', 'Thickness')
  const knowK = values['use:k'] !== 'no' && solve !== 'k' && solve !== 'ktest'
  let k = knowK ? read(values, 'k', 'dimensionless', 'K-factor') : 0.4
  const flangeA = read(values, 'flangeA', 'length', 'Flange A')
  let flangeB = solve === 'flange' ? 0 : read(values, 'flangeB', 'length', 'Flange B')
  const bends = Math.round(read(values, 'bends', 'dimensionless', 'Bends'))
  let solved: number | null = null
  let solvedLabel = ''
  let solvedDimension: 'length' | 'angle' | 'dimensionless' = 'length'
  let kSource = knowK ? 'Entered' : 'From the R/T table once the radius is known'

  if (solve === 'ktest') {
    const measured = kFromMeasuredFlat({
      flat: read(values, 'flat', 'length', 'Measured flat'),
      flangeA,
      flangeB,
      angleDeg: angle,
      radius,
      thickness,
    })
    k = measured.k
    kSource = 'Back-solved from the measured flat'
    solved = k
    solvedLabel = 'Solved K'
    solvedDimension = 'dimensionless'
  } else if (solve === 'angle' || solve === 'radius' || solve === 'thickness' || solve === 'k') {
    const allowance = read(values, 'allowance', 'length', 'Measured allowance')
    const seedK = values['use:k'] === 'no' ? recommendedK(Math.max(radius, thickness), Math.max(thickness, 1e-6), material.id) : read(values, 'k', 'dimensionless', 'K-factor')
    if (solve === 'angle') {
      angle = angleFromAllowance(allowance, radius, seedK, thickness)
      k = seedK
      solved = (angle * Math.PI) / 180
      solvedLabel = 'Solved angle'
      solvedDimension = 'angle'
    } else if (solve === 'radius') {
      radius = radiusFromAllowance(allowance, angle, seedK, thickness)
      k = values['use:k'] === 'no' ? recommendedK(radius, thickness, material.id) : seedK
      solved = radius
      solvedLabel = 'Solved inside radius'
    } else if (solve === 'thickness') {
      thickness = thicknessFromAllowance(allowance, angle, radius, seedK)
      k = seedK
      solved = thickness
      solvedLabel = 'Solved thickness'
    } else {
      k = allowance / (((angle * Math.PI) / 180) * thickness) - radius / thickness
      kSource = 'Back-solved from the measured allowance'
      solved = k
      solvedLabel = 'Solved K'
      solvedDimension = 'dimensionless'
    }
  }

  if (values['use:k'] === 'no' && solve !== 'k' && solve !== 'ktest' && solve !== 'thickness' && solve !== 'angle' && solve !== 'radius') {
    k = recommendedK(radius, thickness, material.id)
    kSource = `R/T table for ${material.name}`
  }

  const ba = bendAllowance(angle, radius, k, thickness)
  const ossb = outsideSetback(angle, radius, thickness)
  const bd = bendDeduction(angle, radius, k, thickness)
  if (solve === 'flange') {
    flangeB = flangeFromFlat(read(values, 'flat', 'length', 'Target flat'), flangeA, bends, bd)
    solved = flangeB
    solvedLabel = 'Solved flange B'
    solvedDimension = 'length'
  }
  const flat = flatFromOutside(flangeA, flangeB, bends, bd)
  const rt = thickness > 0 ? radius / thickness : 0
  const minR = minInsideRadius(material.id, thickness)
  const flangeNeed = minFlange(thickness, radius)
  const holeNeed = minHole(thickness)
  const toBend = holeToBend(thickness, radius)
  const toEdge = holeToEdge(thickness)
  const checks = values['use:checks'] !== 'no'
  const flangeActual = checks ? read(values, 'flange', 'length', 'Flange') : flangeNeed
  const holeActual = checks ? read(values, 'hole', 'length', 'Hole') : holeNeed
  const holeBendActual = checks ? read(values, 'holeBend', 'length', 'Hole to bend') : toBend
  const holeEdgeActual = checks ? read(values, 'holeEdge', 'length', 'Hole to edge') : toEdge
  const vKnown = values['use:vdie'] === 'yes'
  const v = vKnown ? read(values, 'vdie', 'length', 'V die') : suggestedVDie(thickness)
  const airR = airBendRadius(v)
  return {
    ba, ossb, bd, flat, k, kSource, rt, bends, solved, solvedLabel, solvedDimension,
    radiusOk: radius + 1e-9 >= minR,
    radiusDetail: `Inside radius ${(radius * 1000).toFixed(2)} mm against a screening minimum of ${(minR * 1000).toFixed(2)} mm (${material.minRadiusOverT}×T) for ${material.name}.`,
    flangeOk: !checks || flangeActual + 1e-9 >= flangeNeed,
    flangeDetail: checks ? `Shortest flange ${(flangeActual * 1000).toFixed(1)} mm. Screening minimum is about ${(flangeNeed * 1000).toFixed(1)} mm (4×T + R).` : 'Flange check off.',
    holeOk: !checks || holeActual + 1e-9 >= holeNeed,
    holeDetail: checks ? `Smallest hole ${(holeActual * 1000).toFixed(2)} mm. Keep it at least the thickness, ${(holeNeed * 1000).toFixed(2)} mm.` : 'Hole check off.',
    holeBendOk: !checks || holeBendActual + 1e-9 >= toBend,
    holeBendDetail: checks ? `Hole-to-bend ${(holeBendActual * 1000).toFixed(1)} mm against about ${(toBend * 1000).toFixed(1)} mm (2.5×T + R).` : 'Hole-to-bend check off.',
    holeEdgeOk: !checks || holeEdgeActual + 1e-9 >= toEdge,
    holeEdgeDetail: checks ? `Hole-to-edge ${(holeEdgeActual * 1000).toFixed(1)} mm against about ${(toEdge * 1000).toFixed(1)} mm.` : 'Hole-to-edge check off.',
    dieNote: vKnown
      ? `V opening ${(v * 1000).toFixed(1)} mm is ${(v / thickness).toFixed(1)}×T. The usual band is 6–12×T. A mild-steel air bend lands near ${(airR * 1000).toFixed(2)} mm inside radius (about 0.16×V).`
      : `A starting V die is about ${(suggestedVDie(thickness) * 1000).toFixed(1)} mm (8×T), inside the 6–12×T band. Turn the die on to check a real opening.`,
    springNote: springback(material.family),
  }
}

function springback(family: string): string {
  if (family === 'stainless') return 'Springback is large on stainless, often a few degrees in air bending. Plan a coining hit or an overbend, and confirm it on a coupon.'
  if (family === 'aluminum') return 'Aluminum springback is usually a degree or two in air bending, more on 6061-T6 than on 5052.'
  if (family === 'titanium') return 'Titanium springs more than mild steel. Bend slowly and expect to overbend.'
  return 'Mild steel in air bending often springs well under two degrees. Bottoming reduces it. Coining almost removes it and marks the bend.'
}

function Materials() {
  return (
    <div className="space-y-2">
      <h2 className="flex items-center gap-2 text-sm font-semibold">Alloys <InfoTip title="Sheet alloys" body="Typical published yield, tensile strength, and a screening minimum bend for the named temper. The cert and a coupon override this table." units="MPa" typical="5052-H32 for a formed bracket. 6061-T6 when the part is flat and will be anodized." figure="sheet" /></h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="text-[11px] tracking-wide text-muted uppercase">
              <th className="py-1 pr-3 font-medium">Alloy</th>
              <th className="py-1 pr-3 font-medium">Yield</th>
              <th className="py-1 pr-3 font-medium">UTS</th>
              <th className="py-1 pr-3 font-medium">Density</th>
              <th className="py-1 pr-3 font-medium">Min R</th>
              <th className="py-1 font-medium">Use</th>
            </tr>
          </thead>
          <tbody>
            {SHEET_MATERIALS.map((entry) => (
              <tr key={entry.id} className="border-t border-line align-top">
                <td className="py-2 pr-3">
                  <span className="inline-flex items-center gap-1 font-medium">
                    {entry.name}
                    <InfoTip title={entry.name} body={`${entry.bendNote} ${entry.weld} ${entry.finish}`} units="MPa" typical={entry.use} figure="sheet" />
                  </span>
                </td>
                <td className="py-2 pr-3">{entry.yieldMPa}</td>
                <td className="py-2 pr-3">{entry.utsMPa}</td>
                <td className="py-2 pr-3">{entry.density}</td>
                <td className="py-2 pr-3">{entry.minRadiusOverT}×T</td>
                <td className="py-2 text-muted">{entry.use}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Gauges() {
  const families: GaugeFamily[] = ['steel', 'galvanized', 'stainless', 'aluminum']
  return (
    <div className="space-y-2">
      <h2 className="flex items-center gap-2 text-sm font-semibold">Gauges <InfoTip title="Gauge is not a thickness" body="Steel, galvanized, and aluminum do not share a gauge chart. 16 gauge steel is about 1.52 mm. 16 gauge aluminum is about 1.29 mm. Galvanized gauge often includes the coating, so the steel under it is thinner. Call the thickness in millimetres on the drawing." units="mm" typical="Write 1.52 mm, and mention 16 gauge CRS only as a purchasing note." figure="sheet" /></h2>
      <Callout tone="warn">Gauge numbers differ by material. A drawing should call the thickness in millimetres. These rows are nominal purchasing sizes, not a tolerance.</Callout>
      <div className="grid gap-3 md:grid-cols-2">
        {families.map((family) => (
          <table key={family} className="w-full text-left text-sm">
            <caption className="mb-1 text-left font-medium capitalize">{family}</caption>
            <thead>
              <tr className="text-[11px] tracking-wide text-muted uppercase">
                <th className="py-1 pr-3 font-medium">Gauge</th>
                <th className="py-1 pr-3 font-medium">mm</th>
                <th className="py-1 font-medium">in</th>
              </tr>
            </thead>
            <tbody>
              {GAUGES.filter((row) => row.family === family).map((row) => (
                <tr key={`${family}-${row.gauge}`} className="border-t border-line">
                  <td className="py-1 pr-3">{row.gauge}</td>
                  <td className="py-1 pr-3">{row.mm.toFixed(3)}</td>
                  <td className="py-1">{(row.mm / 25.4).toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
      <p className="text-xs text-muted">Steel 16 gauge is {gaugeThickness('steel', 16)?.toFixed(3)} mm. Aluminum 16 gauge is {gaugeThickness('aluminum', 16)?.toFixed(3)} mm.</p>
    </div>
  )
}

function Processes() {
  return (
    <div className="space-y-2">
      <h2 className="text-sm font-semibold">How it gets made</h2>
      <ul className="space-y-2">
        {PROCESSES.map((process) => (
          <li key={process.id} className="rounded-md border border-line px-3 py-2 text-sm">
            <span className="inline-flex items-center gap-1 font-medium">
              {process.name}
              <InfoTip title={process.name} body={process.summary} units="mm" typical={process.tolerance} figure="sheet" />
            </span>
            <p className="mt-1 text-muted">{process.summary}</p>
            <p className="mt-1 text-xs text-muted">{process.tolerance}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Tips() {
  return (
    <div className="space-y-2">
      <h2 className="text-sm font-semibold">Before you release the print</h2>
      <ul className="space-y-2">
        {DFM_TIPS.map((tip) => (
          <li key={tip.title} className="text-sm">
            <span className="inline-flex items-center gap-1 font-medium">
              {tip.title}
              <InfoTip title={tip.title} body={tip.body} units="mm" typical="Put it on the print or on the flat, not in a note nobody reads." figure="sheet" />
            </span>
            <p className="text-muted">{tip.body}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}
