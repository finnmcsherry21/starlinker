import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { KnownSwitch } from '@/components/InfoTip'
import { Callout, LimitBadge, Quantity } from '@/components/Readout'
import { Button } from '@/components/ui'
import { SelectField, UnitField } from '@/components/UnitField'
import { fieldNote } from '@/data/fieldNotes'
import { useDraft } from '@/hooks/useDraft'
import { openBelt } from '@/lib/drives'
import {
  CHAINS,
  TIMING_PROFILES,
  VBELT_SECTIONS,
  centerFromOpenLength,
  centerFromPitches,
  chainById,
  STRAND_FACTORS,
  chainPitches,
  chordalVariation,
  driveFlags,
  evenPitches,
  lubrication,
  nearestStockTeeth,
  pitchDiameter,
  shaftLoad,
  teethInMesh,
  timingProfile,
  vBeltTensions,
} from '@/lib/machine/beltchain'
import { attempt, read } from '@/modules/calculators/read'
import { useApp } from '@/state/useApp'

const EXAMPLE: Record<string, string> = {
  solve: 'forward',
  kind: 'timing',
  profile: 'htd5',
  section: 'B',
  chain: '40',
  teeth1: '20',
  teeth2: '40',
  speed: '1500 rpm',
  loadFrom: 'power',
  power: '1.5 kW',
  torque: '8 N m',
  service: '1.3',
  designFactor: '1.5',
  center: '250 mm',
  length: '120',
  'use:length': 'no',
  width: '15',
  'use:width': 'no',
  strands: '1',
  'use:strands': 'no',
  friction: '0.5',
  efficiency: '0.97',
  gearRatio: '3',
  gearEff: '0.98',
  'use:gearbox': 'no',
  targetRatio: '2',
  linear: '1 m/s',
  'use:linear': 'no',
  span: '400 mm',
  'use:stiffness': 'no',
}

const CONVEYOR: Record<string, string> = {
  ...EXAMPLE,
  kind: 'chain',
  chain: '50',
  teeth1: '17',
  teeth2: '34',
  speed: '300 rpm',
  power: '5 kW',
  service: '1.3',
  designFactor: '1.5',
  center: '600 mm',
}

const LINEAR: Record<string, string> = {
  ...EXAMPLE,
  kind: 'timing',
  profile: 'gt2',
  teeth1: '20',
  teeth2: '20',
  speed: '600 rpm',
  power: '0.08 kW',
  service: '1.2',
  center: '200 mm',
  'use:stiffness': 'yes',
  span: '180 mm',
}

const FAN: Record<string, string> = {
  ...EXAMPLE,
  kind: 'vbelt',
  section: 'B',
  teeth1: '20',
  teeth2: '40',
  speed: '1750 rpm',
  power: '7.5 kW',
  service: '1.3',
  center: '500 mm',
  friction: '0.5',
}

const SYMBOLS = [
  ['p', 'Pitch', 'Timing-belt or chain pitch. The pitch diameter is p N / π.', 'mm'],
  ['C', 'Center distance', 'Distance between pulley or sprocket centers.', 'mm'],
  ['L', 'Length', 'Belt length in teeth, or chain length in pitches. Stock timing belts snap to an even tooth count.', '1'],
  ['θ', 'Wrap', 'Contact angle on a pulley. The small one should clear 120°.', 'degrees'],
  ['z', 'Teeth in mesh', 'Wrap over a full turn, times the tooth count. Six is the screening minimum.', '1'],
  ['Te', 'Effective tension', 'Power divided by belt speed. It is F1 − F2.', 'N'],
  ['fφ', 'Friction wrap', 'F1 / F2 = e^(f φ) when centrifugal tension is removed.', '1'],
  ['Δv/v', 'Chordal ripple', '1 − cos(π / N) on a roller chain. Smaller sprockets ripple more.', '1'],
] as const

export function BeltChainCalc() {
  const { values, set, replace } = useDraft('beltdrive', EXAMPLE)
  const { prefillCalc, go } = useApp()
  const result = useMemo(() => attempt(() => compute(values)), [values])
  return (
    <CalculatorShell
      calculatorId="beltdrive"
      kicker="Motion"
      title="Belt and chain"
      latex={String.raw`L=2C+\dfrac{\pi}{2}(D+d)+\dfrac{(D-d)^{2}}{4C},\quad \dfrac{F_1}{F_2}=e^{f\varphi}`}
      assumptions={[
        'Timing-belt pitch diameter is pitch times teeth over π. The open-belt length is exact for two pulleys. Stock length snaps to the nearest even tooth count in the usual closed-loop range, and the center is solved again so the belt you can buy sets the shaft spacing.',
        'Specific tension (N per mm of width) is a screening value for GT2, GT3, HTD 3M/5M/8M, and T5/T10/AT. It is not a Gates power curve. Confirm the width on the maker’s table at your speed and pulley size. Teeth in mesh below 6 scale the capacity down by mesh/6.',
        'V-belt tension uses F1/F2 = e^(f φ), with centrifugal tension m v². Classical A–E sections use a 2 MPa screening stress on the trapezoid area to count belts. Shigley Example 17-4 is the arithmetic check: 10 hp × 1.3 service factor is 13 hp, and 4.87 hp per belt needs 3 belts.',
        'Roller-chain length is the standard pitch formula. It rounds up to an even pitch count so you do not need an offset link. Working load is the ANSI minimum tensile strength (Tsubaki G8 / DID published minima) divided by 6, times the Shigley strand factor. Example 17-5 is 90 hp × 1.3 × 1.5 = 175.5 hp; one strand of No. 140 at 300 rpm on 17 teeth is the reported 72.2 hp, so three strands (factor 2.5) cover it. A 17/34 pair at 25 pitches of center calculates to 75.8 pitches and buys as 76.',
        'Chordal ripple is 1 − cos(π/N). Lubrication is manual under 3 m/s, bath under 8 m/s, and a stream above that. The drive summary multiplies gearbox and belt efficiency.',
      ]}
      summary={result.ok ? `${result.value.recommendation} Ratio ${result.value.ratio.toFixed(2)}.` : ''}
      inputs={values}
      results={result.ok ? <Results value={result.value} onMotor={(speed, torque) => prefillCalc('motor', { drive: 'rotary', friction: `${torque.toFixed(3)} N m`, shaftSpeed: `${((speed * 60) / (2 * Math.PI)).toFixed(1)} rpm`, 'use:shaftSpeed': 'yes', efficiency: '0.97' })} onTrain={(ratio) => prefillCalc('train', { targetRatio: ratio.toFixed(3), solve: 'ratio' })} /> : <Callout tone="warn">{result.error}</Callout>}
    >
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => replace(LINEAR)}>GT2 linear axis</Button>
        <Button size="sm" variant="secondary" onClick={() => replace(CONVEYOR)}>Conveyor chain</Button>
        <Button size="sm" variant="secondary" onClick={() => replace(FAN)}>V-belt fan</Button>
        <Button size="sm" variant="secondary" onClick={() => replace(EXAMPLE)}>HTD reducer</Button>
        <Button size="sm" variant="secondary" onClick={() => go({ name: 'suppliers', category: 'belts' })}>Belt and chain suppliers</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("beltdrive.0")} label="Solve for" value={values.solve ?? 'forward'} onChange={(value) => set('solve', value)}>
          <option value="forward">Size and tensions</option>
          <option value="width">Width, chain, or belt count</option>
          <option value="center">Center distance from a stock length</option>
          <option value="length">Stock length for this center</option>
          <option value="teeth">Driven teeth for a target ratio</option>
          <option value="capacity">Maximum power of this belt or chain</option>
          <option value="speed">Driver speed from a linear speed</option>
        </SelectField>
        <SelectField info={fieldNote("beltdrive.1")} label="Drive" value={values.kind ?? 'timing'} onChange={(value) => set('kind', value)}>
          <option value="timing">Timing belt</option>
          <option value="vbelt">V-belt</option>
          <option value="chain">Roller chain</option>
        </SelectField>
        {values.kind === 'vbelt' ? (
          <SelectField info={fieldNote("beltdrive.20")} label="Section" value={values.section ?? 'B'} onChange={(value) => set('section', value)}>
            {VBELT_SECTIONS.map((section) => <option key={section.id} value={section.id}>{section.name}</option>)}
          </SelectField>
        ) : values.kind === 'chain' ? (
          <SelectField info={fieldNote("beltdrive.21")} label="Chain" value={values.chain ?? '40'} onChange={(value) => set('chain', value)}>
            {CHAINS.map((chain) => <option key={chain.id} value={chain.id}>ANSI {chain.ansi}{chain.iso ? ` / ISO ${chain.iso}` : ''}</option>)}
          </SelectField>
        ) : (
          <SelectField info={fieldNote("beltdrive.2")} label="Profile" value={values.profile ?? 'htd5'} onChange={(value) => set('profile', value)}>
            {TIMING_PROFILES.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
          </SelectField>
        )}
        <UnitField info={fieldNote("beltdrive.3")} label="Driver teeth" dimension="dimensionless" value={values.teeth1 ?? ''} onChange={(value) => set('teeth1', value)} minimum={6} />
        <UnitField info={fieldNote("beltdrive.4")} label="Driven teeth" dimension="dimensionless" value={values.teeth2 ?? ''} onChange={(value) => set('teeth2', value)} minimum={6} disabled={(values.solve ?? 'forward') === 'teeth'} />
        <UnitField info={fieldNote("beltdrive.5")} label="Driver speed" dimension="angularVelocity" value={values.speed ?? ''} onChange={(value) => set('speed', value)} disabled={(values.solve ?? 'forward') === 'speed'} />
        <SelectField info={fieldNote("beltdrive.19")} label="Load from" value={values.loadFrom ?? 'power'} onChange={(value) => set('loadFrom', value)}>
          <option value="power">Power</option>
          <option value="torque">Driver torque</option>
        </SelectField>
        <UnitField info={fieldNote("beltdrive.6")} label="Power" dimension="power" value={values.power ?? ''} onChange={(value) => set('power', value)} disabled={values.loadFrom === 'torque'} />
        <UnitField info={fieldNote("beltdrive.7")} label="Driver torque" dimension="torque" value={values.torque ?? ''} onChange={(value) => set('torque', value)} disabled={values.loadFrom !== 'torque'} />
        <UnitField info={fieldNote("beltdrive.8")} label="Service factor" dimension="dimensionless" value={values.service ?? ''} onChange={(value) => set('service', value)} />
        <UnitField info={fieldNote("beltdrive.18")} label="Chain design factor" dimension="dimensionless" value={values.designFactor ?? ''} onChange={(value) => set('designFactor', value)} disabled={values.kind !== 'chain'} />
        <UnitField info={fieldNote("beltdrive.9")} label="Center distance" dimension="length" value={values.center ?? ''} onChange={(value) => set('center', value)} disabled={(values.solve ?? 'forward') === 'center' || values['use:length'] === 'yes'} />
        <KnownSwitch on={values['use:length'] === 'yes'} onChange={(on) => set('use:length', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("beltdrive.10")} label="Stock length, teeth or pitches" dimension="dimensionless" value={values.length ?? ''} onChange={(value) => set('length', value)} disabled={values['use:length'] !== 'yes' && (values.solve ?? 'forward') !== 'center'} />
        </KnownSwitch>
        <KnownSwitch on={values['use:linear'] === 'yes'} onChange={(on) => set('use:linear', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("beltdrive.17")} label="Linear speed" dimension="speed" value={values.linear ?? ''} onChange={(value) => set('linear', value)} disabled={values['use:linear'] !== 'yes' && (values.solve ?? 'forward') !== 'speed'} />
        </KnownSwitch>
        <UnitField info={fieldNote("beltdrive.12")} label="Groove friction" dimension="dimensionless" value={values.friction ?? ''} onChange={(value) => set('friction', value)} disabled={values.kind !== 'vbelt'} />
        <UnitField info={fieldNote("beltdrive.13")} label="Drive efficiency" dimension="dimensionless" value={values.efficiency ?? ''} onChange={(value) => set('efficiency', value)} />
        <UnitField info={fieldNote("beltdrive.16")} label="Target ratio" dimension="dimensionless" value={values.targetRatio ?? ''} onChange={(value) => set('targetRatio', value)} disabled={(values.solve ?? 'forward') !== 'teeth'} />
      </div>
      <KnownSwitch on={values['use:gearbox'] === 'yes'} onChange={(on) => set('use:gearbox', on ? 'yes' : 'no')}>
        <div className="grid gap-3 sm:grid-cols-2">
          <UnitField info={fieldNote("beltdrive.14")} label="Gearbox ratio" dimension="dimensionless" value={values.gearRatio ?? ''} onChange={(value) => set('gearRatio', value)} disabled={values['use:gearbox'] !== 'yes'} />
          <UnitField info={fieldNote("beltdrive.15")} label="Gearbox efficiency" dimension="dimensionless" value={values.gearEff ?? ''} onChange={(value) => set('gearEff', value)} disabled={values['use:gearbox'] !== 'yes'} />
        </div>
        {values['use:gearbox'] === 'yes' ? null : <p className="text-xs text-muted">Gearbox: Not evaluated (input off). The motor is the belt driver.</p>}
      </KnownSwitch>
      <KnownSwitch on={values['use:stiffness'] === 'yes'} onChange={(on) => set('use:stiffness', on ? 'yes' : 'no')}>
        <UnitField info={fieldNote("beltdrive.11")} label="Tight-side span" dimension="length" value={values.span ?? ''} onChange={(value) => set('span', value)} disabled={values['use:stiffness'] !== 'yes'} />
        {values['use:stiffness'] === 'yes' ? null : <p className="text-xs text-muted">Positioning error: Not evaluated (input off).</p>}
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
    </CalculatorShell>
  )
}

type DriveResult = ReturnType<typeof compute>

function Results({ value, onMotor, onTrain }: { value: DriveResult; onMotor: (speed: number, torque: number) => void; onTrain: (ratio: number) => void }) {
  return (
    <>
      <DriveSketch value={value} />
      <div className="flex gap-3">
        <ProfileSketch kind={value.kind} pitchMm={value.pitch * 1000} />
        {value.kind === 'chain' ? <ChordalPlot teeth={value.teeth1} /> : null}
      </div>
      <p className="text-sm font-medium">{value.recommendation}</p>
      <p className="text-xs text-muted">Margin {value.margin.toFixed(2)} on the screening capacity. {value.lengthNote}</p>
      {value.flags.map((flag) => <LimitBadge key={flag.text} tone={flag.tone === 'pass' ? 'pass' : flag.tone === 'warn' ? 'short' : 'fail'} word={flag.tone === 'pass' ? 'Ok' : 'Check'} detail={flag.text} />)}
      <Quantity label="Speed ratio" value={value.ratio} dimension="dimensionless" />
      <Quantity label="Driven speed" value={value.drivenSpeed} dimension="angularVelocity" />
      <Quantity label="Driven torque" value={value.drivenTorque} dimension="torque" />
      <Quantity label="Pitch diameter, driver" value={value.diameter1} dimension="length" />
      <Quantity label="Pitch diameter, driven" value={value.diameter2} dimension="length" />
      <Quantity label="Center distance" value={value.center} dimension="length" note={value.solvedCenter ? 'Solved from the stock length' : undefined} />
      <Quantity label="Belt or chain speed" value={value.beltSpeed} dimension="speed" note={value.kind === 'chain' ? `Lubrication: ${value.lube}. Chordal ripple ${(value.chordal * 100).toFixed(2)}%.` : undefined} />
      <Quantity label="Small wrap" value={value.smallWrap} dimension="angle" />
      <Quantity label="Effective tension" value={value.effective} dimension="force" />
      <Quantity label="Tight side" value={value.tight} dimension="force" />
      <Quantity label="Slack side" value={value.slack} dimension="force" />
      <Quantity label="Pretension" value={value.pretension} dimension="force" />
      <Quantity label="Shaft load" value={value.shaftForce} dimension="force" note="Vector sum, for the bearing" />
      <Quantity label="Maximum power" value={value.maxPower} dimension="power" note="This belt or chain, before the service factor" />
      {value.positionError != null ? <Quantity label="Positioning stretch" value={value.positionError} dimension="length" note="Screening modulus, tight side only" /> : null}
      <div className="rounded-md border border-line bg-panel-2 p-3 text-sm">
        <p className="font-medium">Whole drive</p>
        <p className="mt-1 text-muted">Motor {value.motorRpm.toFixed(0)} rpm, {value.motorTorque.toFixed(2)} N·m. {value.gearboxOn ? `Gearbox ${value.gearRatio.toFixed(2)} at ${(value.gearEff * 100).toFixed(0)}% . ` : ''}Belt or chain {value.ratio.toFixed(2)} at {(value.efficiency * 100).toFixed(0)}%. Load {((value.drivenSpeed * 60) / (2 * Math.PI)).toFixed(0)} rpm, {value.drivenTorque.toFixed(2)} N·m.</p>
        <p className="mt-1">Combined efficiency {(value.combined * 100).toFixed(1)}%.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => onMotor(value.driverSpeed, value.driverTorque)}>Size the motor for this driver</Button>
          <Button size="sm" variant="secondary" onClick={() => onTrain(value.ratio)}>Open this ratio in the gear train</Button>
        </div>
      </div>
    </>
  )
}

function compute(values: Record<string, string>) {
  const kind = values.kind === 'vbelt' || values.kind === 'chain' ? values.kind : 'timing'
  const solve = values.solve ?? 'forward'
  const profile = timingProfile(values.profile ?? 'htd5')
  const chain = chainById(values.chain ?? '40')
  const section = VBELT_SECTIONS.find((entry) => entry.id === values.section) ?? VBELT_SECTIONS[1]
  const pitch = kind === 'timing' ? profile.pitchMm / 1000 : kind === 'chain' ? chain.pitchMm / 1000 : 0
  let teeth1 = read(values, 'teeth1', 'dimensionless', 'Driver teeth')
  let teeth2 = read(values, 'teeth2', 'dimensionless', 'Driven teeth')
  if (solve === 'teeth') {
    const target = read(values, 'targetRatio', 'dimensionless', 'Target ratio')
    teeth2 = Math.max(6, Math.round(teeth1 * target))
  }
  const useLinear = solve === 'speed' || values['use:linear'] === 'yes'
  let driverSpeed = useLinear ? 0 : read(values, 'speed', 'angularVelocity', 'Driver speed')
  const service = read(values, 'service', 'dimensionless', 'Service factor')
  const designFactor = kind === 'chain' ? read(values, 'designFactor', 'dimensionless', 'Design factor') : 1
  const efficiency = read(values, 'efficiency', 'dimensionless', 'Efficiency')
  const gearboxOn = values['use:gearbox'] === 'yes'
  const gearRatio = gearboxOn ? read(values, 'gearRatio', 'dimensionless', 'Gearbox ratio') : 1
  const gearEff = gearboxOn ? read(values, 'gearEff', 'dimensionless', 'Gearbox efficiency') : 1

  const vbeltPitch = kind === 'vbelt'
  const d1 = vbeltPitch ? Math.max(0.06, teeth1 * 0.01) : pitchDiameter(pitch, teeth1)
  const d2 = vbeltPitch ? Math.max(0.06, teeth2 * 0.01) : pitchDiameter(pitch, teeth2)
  if (useLinear) {
    const linear = read(values, 'linear', 'speed', 'Linear speed')
    driverSpeed = linear / (d1 / 2)
  }
  let center = solve === 'center' || values['use:length'] === 'yes' ? 0 : read(values, 'center', 'length', 'Center distance')
  let lengthNote = ''
  let solvedCenter = false
  if (solve === 'center' || values['use:length'] === 'yes') {
    const stock = read(values, 'length', 'dimensionless', 'Stock length')
    center = kind === 'chain'
      ? centerFromPitches(stock, pitch, teeth1, teeth2)
      : centerFromOpenLength(stock * (kind === 'timing' ? pitch : 0.001), d1, d2)
    solvedCenter = true
    lengthNote = `Center solved from ${stock} ${kind === 'chain' ? 'pitches' : 'teeth'}.`
  }
  const geometry = openBelt(center, d1, d2)
  let stockCount = 0
  let takeUp = 0
  if (kind === 'timing') {
    const exactTeeth = geometry.length / pitch
    stockCount = nearestStockTeeth(exactTeeth, profile.pitchMm)
    const bought = centerFromOpenLength(stockCount * pitch, d1, d2)
    const neighbor = centerFromOpenLength((stockCount + 2) * pitch, d1, d2)
    takeUp = Math.abs(neighbor - bought)
    if (solve !== 'center' && values['use:length'] !== 'yes') {
      center = bought
      lengthNote = `Exact length ${exactTeeth.toFixed(1)} teeth. Nearest stock ${stockCount} teeth, center ${(bought * 1000).toFixed(1)} mm. Two more teeth move the center by ${(takeUp * 1000).toFixed(1)} mm.`
      solvedCenter = true
    }
  } else if (kind === 'chain') {
    const exact = chainPitches(center, pitch, teeth1, teeth2)
    const bought = evenPitches(exact)
    stockCount = bought.pitches
    const atStock = centerFromPitches(stockCount, pitch, teeth1, teeth2)
    lengthNote = `Exact ${exact.toFixed(2)} pitches. Buy ${stockCount} even pitches, center ${(atStock * 1000).toFixed(1)} mm.${bought.offset ? ' The next integer was odd, so this length avoids an offset link.' : ''}`
    if (solve === 'length') {
      center = atStock
      solvedCenter = true
    }
  } else {
    const step = 0.01
    const snapped = Math.max(step, Math.round(geometry.length / step) * step)
    lengthNote = `Pitch length ${(geometry.length * 1000).toFixed(0)} mm, nearest 10 mm stock ${(snapped * 1000).toFixed(0)} mm.`
  }
  const placed = openBelt(center, d1, d2)
  const mesh = teethInMesh(Math.min(placed.smallWrap, placed.largeWrap), Math.min(teeth1, teeth2))
  const beltSpeed = driverSpeed * (d1 / 2)
  const fromTorque = values.loadFrom === 'torque'
  const driverTorque = fromTorque ? read(values, 'torque', 'torque', 'Driver torque') : 0
  const power = fromTorque ? driverTorque * driverSpeed : read(values, 'power', 'power', 'Power')
  const torque = fromTorque ? driverTorque : power / driverSpeed
  const effective = (power * service * designFactor) / Math.max(beltSpeed, 1e-9)
  const friction = kind === 'vbelt' ? read(values, 'friction', 'dimensionless', 'Friction') : 0.3
  const mass = kind === 'vbelt'
    ? 1200 * (section.topMm * section.thickMm * 0.6) * 1e-6
    : kind === 'chain' ? chain.massKgPerM : 0.02
  const tensions = vBeltTensions({ power: power * service, speed: beltSpeed, wrap: Math.min(placed.smallWrap, placed.largeWrap), friction: kind === 'vbelt' ? friction : 0.35, massPerLength: mass })
  const load = shaftLoad(tensions.tight, tensions.slack, Math.min(placed.smallWrap, placed.largeWrap))
  const ratio = teeth2 / teeth1
  const drivenSpeed = driverSpeed * (teeth1 / teeth2)
  const drivenTorque = torque * ratio * efficiency
  let recommendation = ''
  let margin = 1
  let maxPower = power
  let chosenWidth: number = profile.widthsMm[0] ?? 9
  if (kind === 'timing') {
    const factor = Math.min(1, mesh / 6)
    const allow = profile.tensionPerMm * 1000 * factor
    const needMm = effective / allow
    const width = profile.widthsMm.find((entry) => entry >= needMm) ?? profile.widthsMm[profile.widthsMm.length - 1]
    const chosen = width ?? profile.widthsMm[0] ?? 9
    chosenWidth = chosen
    margin = (chosen * allow) / effective
    maxPower = (chosen * allow * beltSpeed) / service
    recommendation = `${profile.name}, ${chosen} mm wide. Need ${needMm.toFixed(1)} mm at ${profile.tensionPerMm} N/mm screening tension.`
  } else if (kind === 'vbelt') {
    const area = section.topMm * section.thickMm * 0.6 * 1e-6
    const allow = 2e6 * area
    const count = Math.max(1, Math.ceil(effective / allow - 1e-9))
    margin = (count * allow) / effective
    maxPower = (count * allow * beltSpeed) / service
    recommendation = `${count} × ${section.name} section. Screening stress 2 MPa on the trapezoid.`
  } else {
    const pull = effective
    let found = CHAINS[CHAINS.length - 1] ?? chain
    let strands = STRAND_FACTORS.length
    let bestMargin = 0
    for (const candidate of CHAINS) {
      for (let index = 0; index < STRAND_FACTORS.length; index += 1) {
        const factor = STRAND_FACTORS[index] ?? 1
        const capacity = (candidate.tensileN / 6) * factor
        if (capacity >= pull) {
          found = candidate
          strands = index + 1
          bestMargin = capacity / pull
          break
        }
      }
      if (bestMargin > 0) break
    }
    margin = bestMargin || ((found.tensileN / 6) * (STRAND_FACTORS[STRAND_FACTORS.length - 1] ?? 1)) / pull
    maxPower = ((found.tensileN / 6) * (STRAND_FACTORS[Math.min(strands, STRAND_FACTORS.length) - 1] ?? 1) * beltSpeed) / (service * designFactor)
    recommendation = `ANSI ${found.ansi}${found.iso ? ` / ISO ${found.iso}` : ''}, ${strands} strand${strands > 1 ? 's' : ''}. Working load is tensile / 6.`
  }
  const flags = driveFlags({
    kind,
    teethDriver: Math.min(teeth1, teeth2),
    teethDriven: Math.max(teeth1, teeth2),
    mesh,
    smallWrap: Math.min(placed.smallWrap, placed.largeWrap),
    speed: beltSpeed,
    ratio,
    center,
    pitch,
    sumDiameter: d1 + d2,
  })
  const span = values['use:stiffness'] === 'yes' && kind === 'timing' ? read(values, 'span', 'length', 'Span') : null
  const positionError = span != null ? (effective * span) / (profile.modulusPerMm * 1000 * chosenWidth) : null
  const motorRpm = (driverSpeed * gearRatio * 60) / (2 * Math.PI)
  const motorTorque = torque / (gearRatio * gearEff)
  return {
    kind,
    pitch,
    teeth1,
    teeth2,
    diameter1: d1,
    diameter2: d2,
    center,
    solvedCenter,
    lengthNote,
    smallWrap: Math.min(placed.smallWrap, placed.largeWrap),
    largeWrap: Math.max(placed.smallWrap, placed.largeWrap),
    beltSpeed,
    driverSpeed,
    driverTorque: torque,
    drivenSpeed,
    drivenTorque,
    ratio,
    effective,
    tight: tensions.tight,
    slack: tensions.slack,
    pretension: tensions.pretension,
    shaftForce: load,
    recommendation,
    margin,
    maxPower,
    flags,
    positionError,
    efficiency,
    gearboxOn,
    gearRatio,
    gearEff,
    combined: efficiency * gearEff,
    motorRpm,
    motorTorque,
    stockCount,
    lube: lubrication(beltSpeed),
    chordal: kind === 'chain' ? chordalVariation(Math.min(teeth1, teeth2)) : 0,
  }
}

function DriveSketch({ value }: { value: DriveResult }) {
  const pad = 48
  const left = value.diameter1 / 2
  const right = value.center + value.diameter2 / 2
  const span = Math.max(right + left, 0.05)
  const scale = 300 / span
  const x1 = pad + left * scale
  const x2 = pad + (value.center + left) * scale
  const y = 92
  const r1 = Math.max((value.diameter1 / 2) * scale, 10)
  const r2 = Math.max((value.diameter2 / 2) * scale, 10)
  const dist = Math.max(x2 - x1, r1 + r2 + 1)
  const theta = Math.acos(Math.min(1, Math.max(-1, (r1 - r2) / dist)))
  const upper = tangent(x1, y, r1, x2, y, r2, theta)
  const lower = tangent(x1, y, r1, x2, y, r2, -theta)
  const rpm1 = (value.driverSpeed * 60) / (2 * Math.PI)
  const rpm2 = (value.drivenSpeed * 60) / (2 * Math.PI)
  return (
    <svg viewBox="0 0 420 200" className="h-48 w-full rounded-md border border-line bg-panel-2" role="img" aria-label="Two pulleys and the belt or chain path">
      <line x1={upper.x1} y1={upper.y1} x2={upper.x2} y2={upper.y2} stroke="var(--accent)" strokeWidth="3" />
      <line x1={lower.x1} y1={lower.y1} x2={lower.x2} y2={lower.y2} stroke="var(--muted)" strokeWidth="2" />
      <circle cx={x1} cy={y} r={r1} fill="var(--panel)" stroke="var(--ink)" />
      <circle cx={x2} cy={y} r={r2} fill="var(--panel)" stroke="var(--ink)" />
      <path d={arrow(x1, y, r1 * 0.55)} fill="none" stroke="var(--ink)" strokeWidth="1.4" />
      <path d={arrow(x2, y, r2 * 0.45)} fill="none" stroke="var(--ink)" strokeWidth="1.4" />
      <text x={x1} y={y + r1 + 14} textAnchor="middle" fill="var(--ink)" fontSize="11">{value.teeth1} T · {(value.diameter1 * 1000).toFixed(0)} mm · {rpm1.toFixed(0)} rpm</text>
      <text x={x2} y={y + r2 + 14} textAnchor="middle" fill="var(--ink)" fontSize="11">{value.teeth2} T · {(value.diameter2 * 1000).toFixed(0)} mm · {rpm2.toFixed(0)} rpm</text>
      <text x={(x1 + x2) / 2} y={Math.min(upper.y1, upper.y2) - 6} textAnchor="middle" fill="var(--accent)" fontSize="11">Tight · {value.driverTorque.toFixed(2)} N·m</text>
      <text x={(x1 + x2) / 2} y={Math.max(lower.y1, lower.y2) + 14} textAnchor="middle" fill="var(--muted)" fontSize="11">Slack</text>
      <text x="8" y="16" fill="var(--ink)" fontSize="11">Small wrap {(value.smallWrap * 180 / Math.PI).toFixed(0)}°</text>
    </svg>
  )
}

function tangent(x1: number, y1: number, r1: number, x2: number, y2: number, r2: number, theta: number) {
  return {
    x1: x1 + r1 * Math.cos(theta),
    y1: y1 + r1 * Math.sin(theta),
    x2: x2 + r2 * Math.cos(theta),
    y2: y2 + r2 * Math.sin(theta),
  }
}

function arrow(cx: number, cy: number, radius: number) {
  const a0 = -0.6
  const a1 = 1.4
  const x0 = cx + radius * Math.cos(a0)
  const y0 = cy + radius * Math.sin(a0)
  const x1 = cx + radius * Math.cos(a1)
  const y1 = cy + radius * Math.sin(a1)
  return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${radius.toFixed(1)} ${radius.toFixed(1)} 0 1 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`
}

function ProfileSketch({ kind, pitchMm }: { kind: string; pitchMm: number }) {
  return (
    <svg viewBox="0 0 160 80" className="h-20 w-40 rounded-md border border-line bg-panel" role="img" aria-label="Selected profile">
      {kind === 'chain' ? (
        <>
          <rect x="20" y="28" width="50" height="16" fill="none" stroke="var(--ink)" />
          <circle cx="30" cy="36" r="6" fill="none" stroke="var(--accent)" />
          <circle cx="60" cy="36" r="6" fill="none" stroke="var(--accent)" />
        </>
      ) : (
        <path d={kind === 'vbelt' ? 'M30 20 L50 20 L58 60 L22 60 Z' : 'M20 30 H70 V42 H58 V58 H48 V42 H20 Z'} fill="none" stroke="var(--ink)" strokeWidth="2" />
      )}
      <text x="8" y="74" fill="var(--muted)" fontSize="11">{pitchMm.toFixed(2)} mm pitch</text>
    </svg>
  )
}

function ChordalPlot({ teeth }: { teeth: number }) {
  const points = Array.from({ length: 41 }, (_, index) => {
    const u = (index / 40) * 2 - 1
    const speed = Math.cos((u * Math.PI) / teeth) / Math.cos(0)
    const x = 10 + (index / 40) * 140
    const y = 50 - (speed - 0.9) * 200
    return `${x.toFixed(1)},${Math.min(68, Math.max(12, y)).toFixed(1)}`
  }).join(' ')
  return (
    <svg viewBox="0 0 160 80" className="h-20 w-40 rounded-md border border-line bg-panel" role="img" aria-label="Chordal speed ripple">
      <polyline fill="none" stroke="var(--accent)" strokeWidth="2" points={points} />
      <text x="8" y="12" fill="var(--muted)" fontSize="11">{(chordalVariation(teeth) * 100).toFixed(1)}% ripple</text>
    </svg>
  )
}
