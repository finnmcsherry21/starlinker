import { fieldNote } from '@/data/fieldNotes'
import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { ListField } from '@/components/ListField'
import { Callout, LimitBadge, Quantity } from '@/components/Readout'
import { SelectField, TextField, UnitField } from '@/components/UnitField'
import { gageGridError, taskListError } from '@/lib/listGuard'
import { useDraft } from '@/hooks/useDraft'
import { cantileverTipFrequency, massForFrequency, sdofFrequency, simplySupportedBeamFrequency, stiffnessForFrequency } from '@/lib/dynamics'
import { gearSet, openBelt, screwDriveTorque } from '@/lib/drives'
import { lineBalance } from '@/lib/machine/balance'
import { processCost } from '@/lib/machine/cost'
import { makeFromProcess, PROCESS_RATES } from '@/lib/processAdvisor'
import { gageRange } from '@/lib/machine/gage'
import { FCF_SYMBOLS, basicDimension, fixedFastenerTolerance, floatingFastenerTolerance, frameCompartments, positionBonus, positionWithBonus } from '@/lib/machine/gdt'
import { nioshLift, type Coupling, type DurationBand } from '@/lib/machine/niosh'
import { parseLooseNumber } from '@/lib/validate'
import { attempt, read } from '@/modules/calculators/read'

const NIOSH: Record<string, string> = {
  horizontal: '25 cm',
  vertical: '75 cm',
  travel: '25 cm',
  asymmetry: '0 deg',
  rate: '0.2 /min',
  duration: '1',
  coupling: 'good',
  load: '23 kg',
}

export function NioshCalc() {
  const { values, set } = useDraft('niosh', NIOSH)
  const result = useMemo(
    () =>
      attempt(() => nioshLift({
        horizontal: read(values, 'horizontal', 'length', 'Horizontal'),
        vertical: read(values, 'vertical', 'length', 'Vertical'),
        travel: read(values, 'travel', 'length', 'Travel'),
        asymmetry: read(values, 'asymmetry', 'angle', 'Asymmetry'),
        liftsPerMinute: read(values, 'rate', 'frequency', 'Frequency') * 60,
        duration: values.duration as DurationBand,
        coupling: values.coupling as Coupling,
        loadKg: read(values, 'load', 'mass', 'Load'),
      })),
    [values],
  )
  const tone = !result.ok ? 'na' as const : result.value.li <= 1 ? 'pass' as const : result.value.li <= 1.1 ? 'short' as const : 'fail' as const
  return (
    <CalculatorShell
      calculatorId="niosh"
      kicker="Safety"
      title="NIOSH lift"
      latex="RWL=LC \times HM \times VM \times DM \times AM \times FM \times CM"
      assumptions={[
        'Distances are converted to centimetres for the published multipliers. The load constant is 23 kg.',
        'Travel under 25 cm is treated as 25 cm.',
        'Frequency uses the next table row at or above the rate you enter.',
        'NIOSH recommends a lifting index of 1.0 or below.',
      ]}
      summary={result.ok ? `RWL ${result.value.rwl.toFixed(2)} kg. LI ${result.value.li.toFixed(2)}.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <p className="text-sm">RWL <span className="num text-lg">{result.value.rwl.toFixed(2)} kg</span></p>
            <p className="text-xs text-muted">HM {result.value.hm.toFixed(3)} · VM {result.value.vm.toFixed(3)} · DM {result.value.dm.toFixed(3)} · AM {result.value.am.toFixed(3)} · FM {result.value.fm.toFixed(3)} · CM {result.value.cm.toFixed(2)}</p>
            <LimitBadge tone={tone} word="Lifting index" detail={`LI ${result.value.li.toFixed(2)}. NIOSH recommends 1.0 or below.`} />
          </>
        ) : <Callout tone="warn">{result.error}</Callout>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("qualitycalcs.0")} label="Horizontal location" dimension="length" value={values.horizontal} onChange={(value) => set('horizontal', value)} />
        <UnitField info={fieldNote("qualitycalcs.1")} label="Vertical location" dimension="length" value={values.vertical} onChange={(value) => set('vertical', value)} />
        <UnitField info={fieldNote("qualitycalcs.2")} label="Vertical travel" dimension="length" value={values.travel} onChange={(value) => set('travel', value)} />
        <UnitField info={fieldNote("qualitycalcs.3")} label="Asymmetry" dimension="angle" value={values.asymmetry} onChange={(value) => set('asymmetry', value)} />
        <UnitField info={fieldNote("qualitycalcs.4")} label="Lifts per minute" dimension="frequency" value={values.rate} onChange={(value) => set('rate', value)} />
        <SelectField info={fieldNote("qualitycalcs.5")} label="Duration" value={values.duration} onChange={(value) => set('duration', value)}>
          <option value="1">Up to 1 hour</option>
          <option value="2">Up to 2 hours</option>
          <option value="8">Up to 8 hours</option>
        </SelectField>
        <SelectField info={fieldNote("qualitycalcs.6")} label="Coupling" value={values.coupling} onChange={(value) => set('coupling', value)}>
          <option value="good">Good</option>
          <option value="fair">Fair</option>
          <option value="poor">Poor</option>
        </SelectField>
        <UnitField info={fieldNote("qualitycalcs.7")} label="Load" dimension="mass" value={values.load} onChange={(value) => set('load', value)} />
      </div>
    </CalculatorShell>
  )
}

const BALANCE: Record<string, string> = {
  takt: '15 s',
  tasks: 'load 10\nclamp 10\ncheck 10',
  target: '0.85',
}

export function BalanceCalc() {
  const { values, set } = useDraft('balance', BALANCE)
  const result = useMemo(
    () =>
      attempt(() => {
        const tasks = values.tasks.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
          const match = line.match(/^(.*?)(-?\d+(?:\.\d+)?)(?:\s+(va|nva))?\s*$/i)
          if (!match) throw new Error(`Use "name seconds" on each line. Could not read "${line}".`)
          return { name: match[1].trim() || 'Task', seconds: Number(match[2]), kind: match[3]?.toLowerCase() === 'nva' ? 'nva' as const : 'va' as const }
        })
        const line = lineBalance(tasks, read(values, 'takt', 'time', 'Takt'))
        const target = read(values, 'target', 'dimensionless', 'Efficiency target')
        const valueAdd = tasks.filter((task) => task.kind === 'va').reduce((sum, task) => sum + task.seconds, 0)
        const waste = tasks.filter((task) => task.kind === 'nva').reduce((sum, task) => sum + task.seconds, 0)
        return { line, target, valueAdd, waste, total: valueAdd + waste }
      }),
    [values],
  )
  return (
    <CalculatorShell
      calculatorId="balance"
      kicker="Quality"
      title="Line balance"
      latex="N=\lceil W/takt \rceil"
      assumptions={[
        'Tasks are packed longest-first into stations. A task longer than takt is not split.',
        'Efficiency is total work divided by stations times takt.',
        'The default target is 0.85. Change it for the cell you are balancing.',
      ]}
      summary={result.ok ? `${result.value.line.stations.length} stations, efficiency ${(result.value.line.efficiency * 100).toFixed(0)}%.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <p className="text-sm">Minimum stations <span className="num">{result.value.line.minimumStations}</span>. Packed stations <span className="num">{result.value.line.stations.length}</span>.</p>
            {result.value.line.stations.map((station, index) => (
              <p key={station.tasks.map((task) => task.name).join('-')} className="text-xs text-muted">Station {index + 1}: {station.tasks.map((task) => task.name).join(', ')} ({station.seconds.toFixed(1)} s)</p>
            ))}
            {result.value.total > 0 ? (
              <div className="flex h-3 overflow-hidden rounded-full bg-fail/40" title="Green is value-add, the rest is waste">
                <div className="bg-pass" style={{ width: `${(result.value.valueAdd / result.value.total) * 100}%` }} />
              </div>
            ) : null}
            <p className="text-xs text-muted">Value-add {result.value.valueAdd.toFixed(0)} s · waste {result.value.waste.toFixed(0)} s. End a line with nva to count it as waste.</p>
            <LimitBadge
              tone={result.value.line.overTakt.length ? 'fail' : result.value.line.efficiency >= result.value.target ? 'pass' : 'fail'}
              word="Balance"
              detail={result.value.line.overTakt.length
                ? `${result.value.line.overTakt.join(', ')} exceed takt.`
                : `Efficiency ${(result.value.line.efficiency * 100).toFixed(0)}% against ${(result.value.target * 100).toFixed(0)}%.`}
            />
          </>
        ) : <Callout tone="warn">{result.error}</Callout>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("qualitycalcs.8")} label="Takt" dimension="time" value={values.takt} onChange={(value) => set('takt', value)} />
        <UnitField info={fieldNote("qualitycalcs.9")} label="Efficiency target" dimension="dimensionless" value={values.target} onChange={(value) => set('target', value)} />
      </div>
      <ListField info={fieldNote("qualitycalcs.10")} label="Tasks, one per line: name, seconds, optional nva" value={values.tasks} onChange={(value) => set('tasks', value)} error={taskListError(values.tasks)} hint="End a line with nva to count it as waste." />
    </CalculatorShell>
  )
}

const DRIVE: Record<string, string> = {
  center: '500 mm',
  driver: '40 mm',
  driven: '100 mm',
  teethIn: '20',
  teethOut: '60',
  torque: '2 N m',
  efficiency: '0.95',
  power: '200 W',
  service: '1.4',
  rating: '400 W',
  force: '500 N',
  lead: '10 mm',
}

export function DriveCalc() {
  const { values, set } = useDraft('drive', DRIVE)
  const result = useMemo(
    () =>
      attempt(() => {
        const belt = openBelt(
          read(values, 'center', 'length', 'Center'),
          read(values, 'driver', 'length', 'Driver'),
          read(values, 'driven', 'length', 'Driven'),
        )
        const gear = gearSet({
          teethIn: read(values, 'teethIn', 'dimensionless', 'Teeth in'),
          teethOut: read(values, 'teethOut', 'dimensionless', 'Teeth out'),
          omegaIn: 1,
          torqueIn: read(values, 'torque', 'torque', 'Torque in'),
          efficiency: read(values, 'efficiency', 'dimensionless', 'Efficiency'),
        })
        const design = read(values, 'power', 'power', 'Power') * read(values, 'service', 'dimensionless', 'Service factor')
        const rating = read(values, 'rating', 'power', 'Belt rating')
        const screw = screwDriveTorque(
          read(values, 'force', 'force', 'Axial force'),
          read(values, 'lead', 'length', 'Lead'),
          read(values, 'efficiency', 'dimensionless', 'Efficiency'),
        )
        return { belt, gear, design, rating, screw }
      }),
    [values],
  )
  return (
    <CalculatorShell
      calculatorId="drive"
      kicker="Motion"
      title="Belt and gear"
      latex="L=2C+\pi(D+d)/2+(D-d)^2/(4C)"
      assumptions={[
        'Open belt, two pulleys. Wrap is the small-pulley contact.',
        'Gear speed ratio is teeth in over teeth out. Torque grows the other way, times efficiency.',
        'The belt rating is a number you read from a catalog. This tool does not pick a belt.',
        'A small-pulley wrap under 120° fails the screening check.',
      ]}
      summary={result.ok ? `Belt ${(result.value.belt.length * 1000).toFixed(1)} mm. Design power ${(result.value.design).toFixed(0)} W.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <Quantity label="Belt length" value={result.value.belt.length} dimension="length" />
            <Quantity label="Small wrap" value={result.value.belt.smallWrap} dimension="angle" />
            <Quantity label="Gear torque out" value={result.value.gear.torqueOut} dimension="torque" />
            <Quantity label="Screw torque" value={result.value.screw} dimension="torque" />
            <Quantity label="Design power" value={result.value.design} dimension="power" />
            <LimitBadge tone={result.value.rating >= result.value.design ? 'pass' : 'fail'} word="Belt rating" detail={`Catalog rating against design power (power × service factor ${values.service}).`} />
            <LimitBadge tone={result.value.belt.smallWrap >= (120 * Math.PI) / 180 ? 'pass' : 'fail'} word="Wrap" detail="Small-pulley wrap against 120°." />
          </>
        ) : <Callout tone="warn">{result.error}</Callout>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("qualitycalcs.11")} label="Center distance" dimension="length" value={values.center} onChange={(value) => set('center', value)} />
        <UnitField info={fieldNote("qualitycalcs.12")} label="Driver pulley" dimension="length" value={values.driver} onChange={(value) => set('driver', value)} />
        <UnitField info={fieldNote("qualitycalcs.13")} label="Driven pulley" dimension="length" value={values.driven} onChange={(value) => set('driven', value)} />
        <UnitField info={fieldNote("qualitycalcs.14")} label="Teeth in" dimension="dimensionless" value={values.teethIn} onChange={(value) => set('teethIn', value)} />
        <UnitField info={fieldNote("qualitycalcs.15")} label="Teeth out" dimension="dimensionless" value={values.teethOut} onChange={(value) => set('teethOut', value)} />
        <UnitField info={fieldNote("qualitycalcs.16")} label="Torque in" dimension="torque" value={values.torque} onChange={(value) => set('torque', value)} />
        <UnitField info={fieldNote("qualitycalcs.17")} label="Efficiency" dimension="dimensionless" value={values.efficiency} onChange={(value) => set('efficiency', value)} />
        <UnitField info={fieldNote("qualitycalcs.18")} label="Transmitted power" dimension="power" value={values.power} onChange={(value) => set('power', value)} />
        <UnitField info={fieldNote("qualitycalcs.19")} label="Service factor" dimension="dimensionless" value={values.service} onChange={(value) => set('service', value)} />
        <UnitField info={fieldNote("qualitycalcs.20")} label="Catalog belt rating" dimension="power" value={values.rating} onChange={(value) => set('rating', value)} />
        <UnitField info={fieldNote("qualitycalcs.21")} label="Screw axial force" dimension="force" value={values.force} onChange={(value) => set('force', value)} />
        <UnitField info={fieldNote("qualitycalcs.22")} label="Screw lead" dimension="length" value={values.lead} onChange={(value) => set('lead', value)} />
      </div>
    </CalculatorShell>
  )
}

const COST: Record<string, string> = {
  basis: 'rates',
  process: 'machine',
  quantity: '2',
  mass: '2 kg',
  material: '5',
  minutes: '30 min',
  shop: '60',
  buy: '80',
}

export function CostCalc() {
  const { values, set } = useDraft('cost', COST)
  const result = useMemo(
    () =>
      attempt(() => {
        const buyPrice = read(values, 'buy', 'dimensionless', 'Buy price')
        if (values.basis === 'process') {
          const made = makeFromProcess(values.process, read(values, 'quantity', 'dimensionless', 'Quantity'), buyPrice)
          return { make: made.make, buy: made.buy, cheaper: made.cheaper, note: `Screening unit cost at quantity ${values.quantity}. Lot total ${made.total.toFixed(0)}.` }
        }
        const rated = processCost({
          massKg: read(values, 'mass', 'mass', 'Mass'),
          materialPerKg: read(values, 'material', 'dimensionless', 'Material rate'),
          minutes: read(values, 'minutes', 'time', 'Time') / 60,
          shopPerHour: read(values, 'shop', 'dimensionless', 'Shop rate'),
          buyPrice,
        })
        return { ...rated, note: 'From the mass, time, and rates on this page.' }
      }),
    [values],
  )
  return (
    <CalculatorShell
      calculatorId="cost"
      kicker="Quality"
      title="Make or buy"
      latex="C=m\,r_m+t\,r_s"
      assumptions={[
        'The rate basis uses currency per kilogram and per hour. The process basis uses the screening setup and per-part rate from the process advisor.',
        'Neither is a quote or a Boothroyd estimate.',
      ]}
      summary={result.ok ? `Make ${result.value.make.toFixed(2)}. Buy ${result.value.buy.toFixed(2)}.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <p className="text-sm">Make <span className="num text-lg">{result.value.make.toFixed(2)}</span></p>
            <p className="text-sm">Buy <span className="num text-lg">{result.value.buy.toFixed(2)}</span></p>
            <LimitBadge tone={result.value.make <= result.value.buy ? 'pass' : 'fail'} word={result.value.cheaper === 'buy' ? 'Buy' : 'Make'} detail={`${result.value.note} Pass means the make cost is at or under the buy price.`} />
          </>
        ) : <Callout tone="warn">{result.error}</Callout>
      }
    >
      <SelectField info={fieldNote("qualitycalcs.23")} label="Cost basis" value={values.basis} onChange={(basis) => set('basis', basis)}>
        <option value="rates">Rates you enter</option>
        <option value="process">Process advisor model</option>
      </SelectField>
      {values.basis === 'process' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField info={fieldNote("qualitycalcs.24")} label="Process" value={values.process} onChange={(process) => set('process', process)}>
            {PROCESS_RATES.map((rate) => <option key={rate.id} value={rate.id}>{rate.id}</option>)}
          </SelectField>
          <UnitField info={fieldNote("qualitycalcs.25")} label="Quantity" dimension="dimensionless" value={values.quantity} onChange={(value) => set('quantity', value)} minimum={1} />
          <UnitField info={fieldNote("qualitycalcs.26")} label="Buy price each" dimension="dimensionless" value={values.buy} onChange={(value) => set('buy', value)} />
        </div>
      ) : null}
      {values.basis === 'process' ? null : <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("qualitycalcs.27")} label="Mass" dimension="mass" value={values.mass} onChange={(value) => set('mass', value)} />
        <UnitField info={fieldNote("qualitycalcs.28")} label="Material rate per kg" dimension="dimensionless" value={values.material} onChange={(value) => set('material', value)} />
        <UnitField info={fieldNote("qualitycalcs.29")} label="Shop time" dimension="time" value={values.minutes} onChange={(value) => set('minutes', value)} />
        <UnitField info={fieldNote("qualitycalcs.30")} label="Shop rate per hour" dimension="dimensionless" value={values.shop} onChange={(value) => set('shop', value)} />
        <UnitField info={fieldNote("qualitycalcs.31")} label="Buy price" dimension="dimensionless" value={values.buy} onChange={(value) => set('buy', value)} />
      </div>}
    </CalculatorShell>
  )
}

const GAGE: Record<string, string> = {
  trials: '2',
  tolerance: '1',
  grid: '1, 1.1\n2, 2.1\n\n1.2, 1.3\n2.2, 2.3',
}

export function GageCalc() {
  const { values, set } = useDraft('gage', GAGE)
  const result = useMemo(
    () =>
      attempt(() => {
        const operators = values.grid.split(/\n\s*\n/).map((block) =>
          block.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => line.split(/[, ]+/).map(Number)),
        )
        return gageRange(operators, parseLooseNumber(values.tolerance, 'Tolerance'))
      }),
    [values],
  )
  const tone = !result.ok ? 'na' as const : result.value.percentTolerance <= 10 ? 'pass' as const : result.value.percentTolerance <= 30 ? 'short' as const : 'fail' as const
  return (
    <CalculatorShell
      calculatorId="gage"
      kicker="Quality"
      title="Gage R&R"
      latex="\%GRR=100 \times 6\,GRR / tolerance"
      assumptions={[
        'Average-and-range method. Two or three operators, two or three trials, two to ten parts.',
        'Blank line between operators. One line per part, trials separated by commas.',
        'Pass is 10% of the tolerance or better. Between 10% and 30% is marginal. Above 30% fails.',
      ]}
      summary={result.ok ? `${result.value.percentTolerance.toFixed(1)}% of tolerance.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <p className="text-sm">EV <span className="num">{result.value.ev.toExponential(3)}</span> · AV <span className="num">{result.value.av.toExponential(3)}</span></p>
            <p className="text-sm">GRR <span className="num">{result.value.grr.toExponential(3)}</span> · ndc <span className="num">{result.value.ndc}</span></p>
            <LimitBadge tone={tone} word="Gage" detail={`${result.value.percentTolerance.toFixed(1)}% of tolerance. Pass ≤ 10%. Marginal ≤ 30%.`} />
          </>
        ) : <Callout tone="warn">{result.error}</Callout>
      }
    >
      <UnitField info={fieldNote("qualitycalcs.32")} label="Tolerance width, same unit as the readings" dimension="dimensionless" value={values.tolerance} onChange={(value) => set('tolerance', value)} />
      <ListField info={fieldNote("qualitycalcs.33")} label="Readings" value={values.grid} onChange={(value) => set('grid', value)} error={gageGridError(values.grid)} hint="Blank line between operators. One part per line, trials separated by commas." />
    </CalculatorShell>
  )
}

const FINISH_BANDS = [
  { process: 'Saw or flame cut', band: '12–25 µm Ra' },
  { process: 'Mill', band: '1.6–6.3 µm Ra' },
  { process: 'Turn', band: '0.8–3.2 µm Ra' },
  { process: 'Grind', band: '0.1–0.8 µm Ra' },
  { process: 'Lap or polish', band: 'under 0.1 µm Ra' },
]

export function FinishCalc() {
  const { values, set } = useDraft('finish', { process: 'Mill' })
  const band = FINISH_BANDS.find((entry) => entry.process === values.process) ?? FINISH_BANDS[1]
  return (
    <CalculatorShell
      calculatorId="finish"
      kicker="Reference"
      title="Finish and hardness"
      latex="R_a"
      assumptions={[
        'The bands are typical shop ranges. They are not a drawing requirement and not a process capability.',
        'Ra and Rz are not converted here. A factor of 4 to 7 is sometimes quoted and it is not reliable.',
        'Hardness scales are not converted. ASTM E140 is material-specific. Look the pair up.',
      ]}
      summary={`${band.process}: ${band.band}.`}
      inputs={values}
      results={
        <>
          <p className="text-sm">{band.process}</p>
          <p className="num text-lg">{band.band}</p>
          <LimitBadge tone="na" word="Shop band" detail="Typical range only. There is no pass line on this page." />
          <Callout>Ra 3.2 is often a careful mill. Ra 0.8 usually means a grind. Ra 0.2 is a process change, not a note on the same setup. Rz is not a fixed multiple of Ra.</Callout>
          <Callout>A fixture steel that still machines well is often below the low 30s HRC. A case-hardened wear face is often in the 50s or 60s HRC. Convert scales in ASTM E140 for that alloy. This page does not.</Callout>
        </>
      }
    >
      <SelectField info={fieldNote("qualitycalcs.34")} label="Process" value={values.process} onChange={(value) => set('process', value)}>
        {FINISH_BANDS.map((entry) => <option key={entry.process}>{entry.process}</option>)}
      </SelectField>
    </CalculatorShell>
  )
}

function modifierOf(value: string | undefined): 'RFS' | 'MMC' | 'LMC' {
  return value === 'MMC' ? 'MMC' : value === 'LMC' ? 'LMC' : 'RFS'
}

const GDT_NOTES = [
  { name: 'Flatness', text: 'A surface has to lie between two planes. It does not use a datum.' },
  { name: 'Position', text: 'A feature of size has to sit inside a zone located from the datums. At MMC the zone can grow by the bonus.' },
  { name: 'Profile', text: 'A surface follows a true profile inside a band. It can carry datums.' },
  { name: 'MMC', text: 'Maximum material is the largest pin or the smallest hole. Departure from MMC is the bonus.' },
  { name: 'Datum', text: 'The datum is the origin you inspect from. A fixture locator should be the same feature.' },
]

export function GdtCalc() {
  const { values, set } = useDraft('gdt', {
    feature: 'hole',
    mmc: '10 mm',
    actual: '10.2 mm',
    hole: '0.266 in',
    fastener: '0.250 in',
    characteristic: 'position',
    tolerance: '0.2 mm',
    zone: 'yes',
    modifier: 'MMC',
    datumA: 'A',
    datumB: 'B',
    datumC: 'C',
    modA: 'RFS',
    modB: 'MMC',
    modC: 'LMC',
  })
  const result = useMemo(
    () => attempt(() => {
      const bonus = positionBonus(values.feature === 'pin' ? 'pin' : 'hole', read(values, 'mmc', 'length', 'MMC'), read(values, 'actual', 'length', 'Actual'))
      const hole = values.hole?.trim() ? read(values, 'hole', 'length', 'Hole at MMC') : 0.266 * 0.0254
      const fastener = values.fastener?.trim() ? read(values, 'fastener', 'length', 'Fastener at MMC') : 0.25 * 0.0254
      const floating = floatingFastenerTolerance(hole, fastener)
      const fixed = fixedFastenerTolerance(hole, fastener)
      const stated = values.tolerance?.trim() ? read(values, 'tolerance', 'length', 'Position tolerance') : 0.0002
      const drawn = frameCompartments({
        characteristic: values.characteristic || 'position',
        tolerance: stated * 1000,
        diameterZone: values.zone !== 'no',
        toleranceModifier: values.modifier === 'LMC' ? 'LMC' : values.modifier === 'RFS' ? 'RFS' : 'MMC',
        datums: [
          { letter: values.datumA || 'A', modifier: modifierOf(values.modA) },
          { letter: values.datumB || 'B', modifier: modifierOf(values.modB) },
          { letter: values.datumC || 'C', modifier: modifierOf(values.modC) },
        ].filter((datum) => datum.letter.trim()),
      })
      return { bonus, floating, fixed, frame: drawn.frame, cells: drawn.cells, note: drawn.note, basic: basicDimension(`${(stated * 1000).toFixed(3)} mm`), total: positionWithBonus(floating, bonus) }
    }),
    [values],
  )
  return (
    <CalculatorShell
      calculatorId="gdt"
      kicker="Reference"
      title="GD&T notes"
      latex="bonus"
      assumptions={[
        'These sentences are a reminder, not the text of ASME Y14.5 or ISO 1101.',
        'Bonus for a hole is actual minus MMC. Bonus for a pin is MMC minus actual.',
      ]}
      summary={result.ok ? `Bonus ${(result.value.bonus * 1000).toFixed(3)} mm. Floating T ${(result.value.floating * 1000).toFixed(3)} mm.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted">Documentation helper, not ASME Y14.5</p>
              <div className="mt-1 inline-flex max-w-full border-2 border-ink font-mono text-lg" role="img" aria-label={`Feature control frame ${result.value.frame}`}>
                {result.value.cells.map((cell, index) => (
                  <span key={`${cell}-${index}`} className="border-r-2 border-ink px-3 py-1 last:border-r-0">{cell}</span>
                ))}
              </div>
              <p className="mt-1 text-xs text-muted">{result.value.note}</p>
              <p className="mt-2 text-sm">Basic <span className="inline-block border border-ink px-2 font-mono">{result.value.basic.slice(1, -1)}</span> <span className="text-xs text-muted">The box is the basic-dimension frame. {result.value.basic}</span></p>
            </div>
            <Quantity label="Floating fastener T" value={result.value.floating} dimension="length" note="T = H − F" />
            <Quantity label="Fixed fastener T" value={result.value.fixed} dimension="length" note="T = (H − F)/2. Unequal split sums to H − F." />
            <Quantity label="Bonus" value={result.value.bonus} dimension="length" />
            <Quantity label="Floating position at the actual size" value={result.value.total} dimension="length" note="Stated floating tolerance plus bonus" />
          </>
        ) : <Callout tone="warn">{result.error}</Callout>
      }
    >
      <ul className="space-y-2 text-sm">
        {GDT_NOTES.map((note) => (
          <li key={note.name}><span className="font-medium">{note.name}. </span><span className="text-muted">{note.text}</span></li>
        ))}
      </ul>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("qualitycalcs.35")} label="Feature" value={values.feature} onChange={(value) => set('feature', value)}>
          <option value="hole">Hole</option>
          <option value="pin">Pin</option>
        </SelectField>
        <UnitField info={fieldNote("qualitycalcs.36")} label="MMC size" dimension="length" value={values.mmc} onChange={(value) => set('mmc', value)} />
        <UnitField info={fieldNote("qualitycalcs.37")} label="Actual size" dimension="length" value={values.actual} onChange={(value) => set('actual', value)} />
        <UnitField info={fieldNote("qualitycalcs.38")} label="Hole at MMC" dimension="length" value={values.hole} onChange={(value) => set('hole', value)} />
        <UnitField info={fieldNote("qualitycalcs.39")} label="Fastener at MMC" dimension="length" value={values.fastener} onChange={(value) => set('fastener', value)} />
        <SelectField info={fieldNote("qualitycalcs.40")} label="Characteristic" value={values.characteristic} onChange={(value) => set('characteristic', value)}>
          {FCF_SYMBOLS.map((symbol) => <option key={symbol.id} value={symbol.id}>{symbol.name}</option>)}
        </SelectField>
        <UnitField info={fieldNote("qualitycalcs.41")} label="Frame tolerance" dimension="length" value={values.tolerance} onChange={(value) => set('tolerance', value)} />
        <SelectField info={fieldNote("qualitycalcs.42")} label="Diameter zone" value={values.zone} onChange={(value) => set('zone', value)}>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </SelectField>
        <SelectField info={fieldNote("qualitycalcs.43")} label="Tolerance modifier" value={values.modifier} onChange={(value) => set('modifier', value)}>
          <option value="MMC">MMC</option>
          <option value="LMC">LMC</option>
          <option value="RFS">RFS</option>
        </SelectField>
        <TextField label="Datum A" info={fieldNote('gdt.datum')} value={values.datumA ?? 'A'} onChange={(value) => set('datumA', value)} />
      </div>
    </CalculatorShell>
  )
}

const FREQ: Record<string, string> = {
  model: 'sdof',
  stiffness: '1000 N/m',
  mass: '1 kg',
  line: '2 kg/m',
  modulus: '69 GPa',
  inertia: '1e-8 m^4',
  length: '400 mm',
  forcing: '5 Hz',
  separation: '1.4',
}

export function FrequencyCalc() {
  const { values, set } = useDraft('frequency', FREQ)
  const result = useMemo(
    () =>
      attempt(() => {
        const model = values.model
        const solve = values.solve ?? 'forward'
        const targetHz = solve === 'forward' ? 0 : read({ ...values, targetHz: values.targetHz?.trim() ? values.targetHz : '10 Hz' }, 'targetHz', 'frequency', 'Target frequency')
        const stiffness = model === 'sdof' && solve === 'stiffness'
          ? stiffnessForFrequency(read(values, 'mass', 'mass', 'Mass'), targetHz)
          : read(values, 'stiffness', 'stiffness', 'Stiffness')
        const mass = model === 'sdof' && solve === 'mass'
          ? massForFrequency(read(values, 'stiffness', 'stiffness', 'Stiffness'), targetHz)
          : read(values, 'mass', 'mass', 'Mass')
        const hertz = model === 'tip'
          ? cantileverTipFrequency(
              read(values, 'modulus', 'pressure', 'Modulus'),
              read(values, 'inertia', 'secondMoment', 'Inertia'),
              read(values, 'length', 'length', 'Length'),
              read(values, 'mass', 'mass', 'Mass'),
            ).hertz
          : model === 'beam'
            ? simplySupportedBeamFrequency(
                read(values, 'modulus', 'pressure', 'Modulus'),
                read(values, 'inertia', 'secondMoment', 'Inertia'),
                read(values, 'line', 'linearDensity', 'Mass per length'),
                read(values, 'length', 'length', 'Length'),
              ).hertz
            : sdofFrequency(stiffness, mass).hertz
        const forcing = read(values, 'forcing', 'frequency', 'Forcing')
        const ratio = forcing === 0 ? Number.POSITIVE_INFINITY : Math.max(hertz / forcing, forcing / hertz)
        const separation = read(values, 'separation', 'dimensionless', 'Separation')
        return { hertz, ratio, separation, solve: model === 'sdof' ? solve : 'forward', stiffness, mass }
      }),
    [values],
  )
  return (
    <CalculatorShell
      calculatorId="frequency"
      kicker="Motion"
      title="Natural frequency"
      latex="f=\sqrt{k/m}/2\pi"
      assumptions={[
        'The beam mass for the simply supported case is mass per length. The cantilever uses a tip mass.',
        'Pass means the natural frequency and the forcing frequency differ by at least the ratio you set. Default 1.4.',
      ]}
      summary={result.ok ? `${result.value.hertz.toFixed(2)} Hz.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            {result.value.solve === 'mass' ? <Quantity label="Solved mass" value={result.value.mass} dimension="mass" /> : null}
            {result.value.solve === 'stiffness' ? <Quantity label="Solved stiffness" value={result.value.stiffness} dimension="stiffness" /> : null}
            <Quantity label="Natural frequency" value={result.value.hertz} dimension="frequency" />
            <LimitBadge tone={result.value.ratio >= result.value.separation ? 'pass' : 'fail'} word="Separation" detail={`Ratio ${result.value.ratio.toFixed(2)} against ${values.separation}. Target ${values.separation}.`} />
          </>
        ) : <Callout tone="warn">{result.error}</Callout>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("qualitycalcs.44")} label="Solve for" value={values.solve ?? 'forward'} onChange={(value) => set('solve', value)}>
          <option value="forward">Frequency</option>
          <option value="mass">Mass, from a target frequency</option>
          <option value="stiffness">Stiffness, from a target frequency</option>
        </SelectField>
        {(values.solve ?? 'forward') !== 'forward' ? (
          <UnitField info={fieldNote("qualitycalcs.45")} label="Target frequency" dimension="frequency" value={values.targetHz ?? '10 Hz'} onChange={(value) => set('targetHz', value)} hint="Used by the spring-and-mass model." />
        ) : null}
        <SelectField info={fieldNote("qualitycalcs.46")} label="Model" value={values.model} onChange={(value) => set('model', value)}>
          <option value="sdof">Spring and mass</option>
          <option value="tip">Cantilever, tip mass</option>
          <option value="beam">Simply supported beam</option>
        </SelectField>
        <UnitField info={fieldNote("qualitycalcs.47")} label="Stiffness" dimension="stiffness" value={values.stiffness} onChange={(value) => set('stiffness', value)} />
        <UnitField info={fieldNote("qualitycalcs.48")} label="Mass" dimension="mass" value={values.mass} onChange={(value) => set('mass', value)} />
        <UnitField info={fieldNote("qualitycalcs.49")} label="Mass per length" dimension="linearDensity" value={values.line} onChange={(value) => set('line', value)} hint="Used by the beam model." />
        <UnitField info={fieldNote("qualitycalcs.50")} label="Modulus" dimension="pressure" value={values.modulus} onChange={(value) => set('modulus', value)} />
        <UnitField info={fieldNote("qualitycalcs.51")} label="Inertia" dimension="secondMoment" value={values.inertia} onChange={(value) => set('inertia', value)} />
        <UnitField info={fieldNote("qualitycalcs.52")} label="Length" dimension="length" value={values.length} onChange={(value) => set('length', value)} />
        <UnitField info={fieldNote("qualitycalcs.53")} label="Forcing frequency" dimension="frequency" value={values.forcing} onChange={(value) => set('forcing', value)} />
        <UnitField info={fieldNote("qualitycalcs.54")} label="Separation ratio" dimension="dimensionless" value={values.separation} onChange={(value) => set('separation', value)} />
      </div>
    </CalculatorShell>
  )
}
