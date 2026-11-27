import { fieldNote } from '@/data/fieldNotes'
import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { Callout, Quantity, SafetyBadge } from '@/components/Readout'
import { KnownSwitch } from '@/components/InfoTip'
import { UnitField, SelectField } from '@/components/UnitField'
import { Button, Segmented } from '@/components/ui'
import { useDraft } from '@/hooks/useDraft'
import { useApp } from '@/state/useApp'
import { formatQuantity } from '@/lib/format'
import { MOTOR_CATALOG, MOTOR_PRICE_AS_OF, MOTOR_VENDORS } from '@/lib/motorCatalog'
import { pickBadges, rankMotors, type MotorSort } from '@/lib/motorRank'
import {
  reflectToMotor,
  sampleCycle,
  sizeBelt,
  sizeRotary,
  sizeScrew,
  sizeShaft,
  solveProfile,
  speedRms,
  summarizeSamples,
  recommendDrive,
  type ProfileKind,
  type ProfileSample,
  type ShaftSizing,
  type SolvedMotion,
} from '@/lib/motors'
import { safetyFactor } from '@/lib/stress'
import { attempt, read } from '@/modules/calculators/read'

const EXAMPLE: Record<string, string> = {
  drive: 'screw',
  profile: 'trapezoid',
  distance: '150 mm',
  angle: '90 deg',
  move: '0.6 s',
  accel: '0.15 s',
  cycle: '1.2 s',
  dwell: '0.6 s',
  maxSpeed: '0.5 m/s',
  shaftSpeed: '1500 rpm',
  peakAccel: '4 m/s^2',
  accelFraction: '0.333',
  'use:maxSpeed': 'no',
  'use:shaftSpeed': 'no',
  'use:peakAccel': 'no',
  'use:accelFraction': 'no',
  'use:dwell': 'no',
  mass: '20 kg',
  force: '100 N',
  vertical: 'no',
  lead: '10 mm',
  pulley: '40 mm',
  pinion: '40 mm',
  efficiency: '0.9',
  screwDiameter: '16 mm',
  screwLength: '500 mm',
  density: '7800 kg/m^3',
  extra: '0 kg m^2',
  beltMass: '0.4 kg',
  'use:beltMass': 'no',
  mu: '0.08',
  'use:mu': 'no',
  gearRatio: '5',
  gearEff: '0.9',
  'use:gearbox': 'no',
  inertiaTarget: '10',
  rotaryInertia: '0.02 kg m^2',
  friction: '0.4 N m',
  sf: '1.5',
  motorCont: '1.2 N m',
  motorPeak: '3 N m',
  motorJ: '1e-4 kg m^2',
  sort: 'value',
}

const SLOW: Record<string, string> = {
  ...EXAMPLE,
  distance: '40 mm',
  move: '0.5 s',
  accel: '0.15 s',
  cycle: '2 s',
  mass: '5 kg',
  force: '20 N',
  lead: '10 mm',
  motorCont: '0.4 N m',
  motorPeak: '0.8 N m',
  motorJ: '5e-5 kg m^2',
}

const HORIZONTAL: Record<string, string> = {
  ...EXAMPLE,
  drive: 'screw',
  vertical: 'no',
  distance: '250 mm',
  move: '0.5 s',
  accel: '0.12 s',
  cycle: '1 s',
  mass: '12 kg',
  force: '40 N',
  lead: '10 mm',
}

const VERTICAL: Record<string, string> = {
  ...EXAMPLE,
  drive: 'screw',
  vertical: 'yes',
  distance: '200 mm',
  move: '0.6 s',
  accel: '0.15 s',
  cycle: '1.4 s',
  mass: '8 kg',
  force: '20 N',
  lead: '5 mm',
}

const GANTRY: Record<string, string> = {
  ...EXAMPLE,
  drive: 'belt',
  vertical: 'no',
  distance: '600 mm',
  move: '0.45 s',
  accel: '0.12 s',
  cycle: '0.9 s',
  mass: '15 kg',
  force: '30 N',
  pulley: '50 mm',
  efficiency: '0.95',
  beltMass: '0.4 kg',
  'use:beltMass': 'yes',
}

const INDEXER: Record<string, string> = {
  ...EXAMPLE,
  drive: 'rotary',
  angle: '180 deg',
  move: '0.4 s',
  accel: '0.12 s',
  cycle: '1 s',
  rotaryInertia: '0.008 kg m^2',
  friction: '0.2 N m',
  efficiency: '0.95',
}

const SYMBOLS = [
  ['s', 'Move', 'Distance or angle of one move.', 'm or rad'],
  ['t', 'Move time', 'Time from rest to rest. Dwell is extra.', 's'],
  ['ta', 'Accel time', 'Equal to the decel time. A one-third profile uses t/3.', 's'],
  ['v', 'Peak speed', 's / (t − ta) for a symmetric trapezoid.', 'm/s or rad/s'],
  ['a', 'Acceleration', 'v / ta. An S-curve peak is π/2 times that.', 'm/s² or rad/s²'],
  ['J', 'Reflected inertia', 'm (lead / 2π)² for a screw. A gearbox divides it by n².', 'kg·m²'],
  ['Trms', 'RMS torque', 'Square root of the mean of T² over the whole cycle, dwell included.', 'N·m'],
  ['n', 'Gearbox ratio', 'Motor turns per load turn.', '1'],
] as const

export function MotorCalc() {
  const { values, set, replace } = useDraft('motor', EXAMPLE)
  const { go } = useApp()
  const result = useMemo(() => attempt(() => compute(values)), [values])
  const summary = result.ok
    ? `${result.value.advice.kind}. Peak ${formatQuantity(result.value.sizing.torquePeak, 'torque').primary}, ${formatQuantity(result.value.sizing.shaftSpeed, 'angularVelocity').primary}.`
    : ''
  const sort = (values.sort === 'price' || values.sort === 'efficiency' || values.sort === 'margin' ? values.sort : 'value') as MotorSort
  const profileSolve = values.profileSolve ?? 'forward'
  const distanceOff = profileSolve === 'distance' || values['use:distance'] === 'no'
  const moveOff = profileSolve === 'move' || values['use:move'] === 'no'
  const accelOff = profileSolve === 'accel' || values['use:accel'] === 'no'

  return (
    <CalculatorShell
      calculatorId="motor"
      kicker="Motion"
      title="Motor sizing"
      latex={String.raw`v=\dfrac{s}{t-t_a}\qquad J=m\left(\dfrac{\ell}{2\pi}\right)^{2}\qquad T_{rms}=\sqrt{\dfrac{\sum T^{2}t}{t_{cycle}}}`}
      assumptions={[
        'Symmetric trapezoid, triangle, or half-sine S-curve. Accel time equals decel time. If accel would take more than half the move, the profile becomes a triangle.',
        'A one-third profile has peak speed 1.5 s/t and acceleration 4.5 s/t². The S-curve keeps that peak speed and raises the acceleration peak by π/2.',
        'Screw inertia at the motor is m (lead / 2π)² plus the screw’s own spin inertia. Belt and rack use mass times radius squared. A gearbox divides inertia by n² and divides load torque by n η.',
        'RMS torque includes the dwell. Gravity on a vertical axis is the holding torque during that dwell. The margin multiplies peak and RMS before a motor is accepted. Oriental Motor’s worked cycle (Johann Tang, Motor Sizing Basics Part 3, 27 Feb 2020) is the check: load torque 0.13 N·m, acceleration torque 0.72 N·m, 0.1 s accel, 1.9 s coast, 0.1 s decel, and a 2.5 s cycle give 0.85 N·m peak and 0.24 N·m RMS.',
        'A motor in the catalog has to cover that margined peak, the margined RMS, the peak speed, and the inertia-ratio target. Best value then prefers a motor whose RMS sits near 50–90% of continuous torque, whose speed is not far below rated, and whose price includes the drive.',
        `List prices are a snapshot from the vendor sites on ${MOTOR_PRICE_AS_OF}. They are not a quote. A stepper’s efficiency is a typical 40–70% because current does not follow the load.`,
      ]}
      summary={summary}
      inputs={values}
      results={
        result.ok ? (
          <MotorResults values={values} result={result.value} sort={sort} />
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented info={fieldNote("motorcalc.0")}
          label="Drive"
          value={values.drive ?? 'screw'}
          onChange={(drive) => set('drive', drive)}
          options={[
            { value: 'screw', label: 'Screw' },
            { value: 'belt', label: 'Belt' },
            { value: 'reduction', label: 'Reduction' },
            { value: 'rack', label: 'Rack' },
            { value: 'rotary', label: 'Direct' },
          ]}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" size="sm" onClick={() => replace(HORIZONTAL)}>Horizontal ballscrew</Button>
        <Button variant="ghost" size="sm" onClick={() => replace(VERTICAL)}>Vertical axis</Button>
        <Button variant="ghost" size="sm" onClick={() => replace(GANTRY)}>Belt gantry</Button>
        <Button variant="ghost" size="sm" onClick={() => replace(INDEXER)}>Rotary indexer</Button>
        <Button variant="ghost" size="sm" onClick={() => replace(SLOW)}>Slow stepper example</Button>
        <Button variant="ghost" size="sm" onClick={() => replace(EXAMPLE)}>Index example</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("motorcalc.35")} label="Solve for" value={values.profileSolve ?? 'forward'} onChange={(value) => set('profileSolve', value)}>
          <option value="forward">Speeds and torques</option>
          <option value="distance">Distance or angle</option>
          <option value="move">Move time</option>
          <option value="accel">Accel time</option>
        </SelectField>
        <SelectField info={fieldNote("motorcalc.22")} label="Motion profile" value={values.profile ?? 'trapezoid'} onChange={(value) => set('profile', value)}>
          <option value="trapezoid">Trapezoid</option>
          <option value="triangle">Triangle</option>
          <option value="scurve">S-curve</option>
        </SelectField>
        {values.drive === 'rotary' || values.drive === 'reduction' ? (
          <KnownSwitch on={!distanceOff} onChange={(on) => set('use:distance', on ? 'yes' : 'no')}>
            <UnitField info={fieldNote("motorcalc.1")} label="Move angle" dimension="angle" value={values.angle ?? ''} onChange={(value) => set('angle', value)} disabled={distanceOff} />
          </KnownSwitch>
        ) : (
          <KnownSwitch on={!distanceOff} onChange={(on) => set('use:distance', on ? 'yes' : 'no')}>
            <UnitField info={fieldNote("motorcalc.2")} label="Move distance" dimension="length" value={values.distance ?? ''} onChange={(value) => set('distance', value)} disabled={distanceOff} />
          </KnownSwitch>
        )}
        <KnownSwitch on={!moveOff} onChange={(on) => set('use:move', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("motorcalc.3")} label="Move time" dimension="time" value={values.move ?? ''} onChange={(value) => set('move', value)} disabled={moveOff} />
        </KnownSwitch>
        <KnownSwitch on={!accelOff} onChange={(on) => set('use:accel', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("motorcalc.4")} label="Accel time" dimension="time" value={values.accel ?? ''} onChange={(value) => set('accel', value)} disabled={accelOff} hint="Decel uses the same time. Off, and the fraction or the peak acceleration is used." />
        </KnownSwitch>
        <KnownSwitch on={values['use:accelFraction'] === 'yes'} onChange={(on) => set('use:accelFraction', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("motorcalc.26")} label="Accel fraction" dimension="dimensionless" value={values.accelFraction ?? ''} onChange={(value) => set('accelFraction', value)} disabled={values['use:accelFraction'] !== 'yes'} />
        </KnownSwitch>
        <KnownSwitch on={values['use:cycle'] !== 'no'} onChange={(on) => set('use:cycle', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("motorcalc.5")} label="Cycle time" dimension="time" value={values.cycle ?? ''} onChange={(value) => set('cycle', value)} disabled={values['use:cycle'] === 'no'} hint="Includes the dwell after the move." />
        </KnownSwitch>
        <KnownSwitch on={values['use:dwell'] === 'yes'} onChange={(on) => set('use:dwell', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("motorcalc.27")} label="Dwell time" dimension="time" value={values.dwell ?? ''} onChange={(value) => set('dwell', value)} disabled={values['use:dwell'] !== 'yes'} />
          {values['use:dwell'] === 'yes' ? null : <p className="text-xs text-muted">Dwell time: Not evaluated (input off). Cycle time sets the dwell.</p>}
        </KnownSwitch>
        {values.drive === 'rotary' || values.drive === 'reduction' ? (
          <KnownSwitch on={values['use:shaftSpeed'] === 'yes'} onChange={(on) => set('use:shaftSpeed', on ? 'yes' : 'no')}>
            <UnitField info={fieldNote("motorcalc.23")} label="Maximum speed" dimension="angularVelocity" value={values.shaftSpeed ?? ''} onChange={(value) => set('shaftSpeed', value)} disabled={values['use:shaftSpeed'] !== 'yes'} />
          </KnownSwitch>
        ) : (
          <KnownSwitch on={values['use:maxSpeed'] === 'yes'} onChange={(on) => set('use:maxSpeed', on ? 'yes' : 'no')}>
            <UnitField info={fieldNote("motorcalc.23")} label="Maximum speed" dimension="speed" value={values.maxSpeed ?? ''} onChange={(value) => set('maxSpeed', value)} disabled={values['use:maxSpeed'] !== 'yes'} />
          </KnownSwitch>
        )}
        {values.drive === 'rotary' || values.drive === 'reduction' ? null : (
          <KnownSwitch on={values['use:peakAccel'] === 'yes'} onChange={(on) => set('use:peakAccel', on ? 'yes' : 'no')}>
            <UnitField info={fieldNote("motorcalc.25")} label="Peak acceleration" dimension="acceleration" value={values.peakAccel ?? ''} onChange={(value) => set('peakAccel', value)} disabled={values['use:peakAccel'] !== 'yes'} />
          </KnownSwitch>
        )}
        <UnitField info={fieldNote("motorcalc.6")} label="Efficiency" dimension="dimensionless" value={values.efficiency ?? ''} onChange={(value) => set('efficiency', value)} hint="Ballscrew about 0.9. Belt about 0.95. Rack about 0.9." />
        <UnitField info={fieldNote("motorcalc.7")} label="Torque safety factor" dimension="dimensionless" value={values.sf ?? ''} onChange={(value) => set('sf', value)} />
        <UnitField info={fieldNote("motorcalc.33")} label="Inertia ratio target" dimension="dimensionless" value={values.inertiaTarget ?? '10'} onChange={(value) => set('inertiaTarget', value)} optional />
        {values.drive !== 'rotary' && values.drive !== 'reduction' ? (
          <>
            <UnitField info={fieldNote("motorcalc.8")} label="Moving mass" dimension="mass" value={values.mass ?? ''} onChange={(value) => set('mass', value)} />
            <UnitField info={fieldNote("motorcalc.9")} label="Process plus friction force" dimension="force" value={values.force ?? ''} onChange={(value) => set('force', value)} />
            <SelectField info={fieldNote("motorcalc.10")} label="Axis" value={values.vertical ?? 'no'} onChange={(value) => set('vertical', value)}>
              <option value="no">Horizontal</option>
              <option value="yes">Vertical, gravity added</option>
            </SelectField>
            <KnownSwitch on={values['use:mu'] === 'yes'} onChange={(on) => set('use:mu', on ? 'yes' : 'no')}>
              <UnitField info={fieldNote("motorcalc.32")} label="Slide friction" dimension="dimensionless" value={values.mu ?? ''} onChange={(value) => set('mu', value)} disabled={values['use:mu'] !== 'yes'} />
              {values['use:mu'] === 'yes' ? null : <p className="text-xs text-muted">Slide friction: Not evaluated (input off).</p>}
            </KnownSwitch>
          </>
        ) : (
          <>
            <UnitField info={fieldNote("motorcalc.11")} label="Load inertia" dimension="massMoment" value={values.rotaryInertia ?? ''} onChange={(value) => set('rotaryInertia', value)} />
            <UnitField info={fieldNote("motorcalc.12")} label="Friction torque" dimension="torque" value={values.friction ?? ''} onChange={(value) => set('friction', value)} />
          </>
        )}
        {values.drive === 'screw' ? (
          <>
            <UnitField info={fieldNote("motorcalc.13")} label="Lead" dimension="length" value={values.lead ?? ''} onChange={(value) => set('lead', value)} hint="Advance per revolution." />
            <UnitField info={fieldNote("motorcalc.14")} label="Screw diameter" dimension="length" value={values.screwDiameter ?? ''} onChange={(value) => set('screwDiameter', value)} hint="Solid round approximation. 0 skips it." />
            <UnitField info={fieldNote("motorcalc.15")} label="Screw length" dimension="length" value={values.screwLength ?? ''} onChange={(value) => set('screwLength', value)} />
            <UnitField info={fieldNote("motorcalc.16")} label="Screw density" dimension="density" value={values.density ?? ''} onChange={(value) => set('density', value)} />
          </>
        ) : null}
        {values.drive === 'belt' || values.drive === 'reduction' ? (
          <UnitField info={fieldNote("motorcalc.17")} label="Pulley pitch diameter" dimension="length" value={values.pulley ?? ''} onChange={(value) => set('pulley', value)} />
        ) : null}
        {values.drive === 'reduction' ? (
          <>
            <UnitField info={fieldNote("motorcalc.36")} label="Driven pulley diameter" dimension="length" value={values.drivenPulley ?? '80 mm'} onChange={(value) => set('drivenPulley', value)} />
            <UnitField info={fieldNote("motorcalc.37")} label="Output shaft torque" dimension="torque" value={values.outputTorque ?? '10 N m'} onChange={(value) => set('outputTorque', value)} />
            <KnownSwitch on={values['use:driverJ'] === 'yes'} onChange={(on) => set('use:driverJ', on ? 'yes' : 'no')}>
              <UnitField info={fieldNote("motorcalc.38")} label="Driver pulley inertia" dimension="massMoment" value={values.driverJ ?? '1e-4 kg m^2'} onChange={(value) => set('driverJ', value)} disabled={values['use:driverJ'] !== 'yes'} />
            </KnownSwitch>
            <KnownSwitch on={values['use:drivenJ'] === 'yes'} onChange={(on) => set('use:drivenJ', on ? 'yes' : 'no')}>
              <UnitField info={fieldNote("motorcalc.39")} label="Driven pulley inertia" dimension="massMoment" value={values.drivenJ ?? '4e-4 kg m^2'} onChange={(value) => set('drivenJ', value)} disabled={values['use:drivenJ'] !== 'yes'} />
            </KnownSwitch>
          </>
        ) : null}
        {values.drive === 'belt' ? (
          <>
            <KnownSwitch on={values['use:beltMass'] === 'yes'} onChange={(on) => set('use:beltMass', on ? 'yes' : 'no')}>
              <UnitField info={fieldNote("motorcalc.30")} label="Belt mass" dimension="mass" value={values.beltMass ?? ''} onChange={(value) => set('beltMass', value)} disabled={values['use:beltMass'] !== 'yes'} />
              {values['use:beltMass'] === 'yes' ? null : <p className="text-xs text-muted">Belt mass: Not evaluated (input off).</p>}
            </KnownSwitch>
          </>
        ) : null}
        {values.drive === 'rack' ? (
          <UnitField info={fieldNote("motorcalc.31")} label="Pinion pitch diameter" dimension="length" value={values.pinion ?? ''} onChange={(value) => set('pinion', value)} />
        ) : null}
        {values.drive !== 'rotary' ? (
          <KnownSwitch on={values['use:extra'] !== 'no'} onChange={(on) => set('use:extra', on ? 'yes' : 'no')}>
            <UnitField info={fieldNote("motorcalc.18")} label="Extra inertia at the motor" dimension="massMoment" value={values.extra ?? ''} onChange={(value) => set('extra', value)} disabled={values['use:extra'] === 'no'} hint="Coupling or brake, already at the motor shaft." />
            {values['use:extra'] === 'no' ? <p className="text-xs text-muted">Extra inertia: Not evaluated (input off).</p> : null}
          </KnownSwitch>
        ) : null}
      </div>
      <KnownSwitch on={values['use:gearbox'] === 'yes'} onChange={(on) => set('use:gearbox', on ? 'yes' : 'no')}>
        <div className="grid gap-3 sm:grid-cols-2">
          <UnitField info={fieldNote("motorcalc.28")} label="Gearbox ratio" dimension="dimensionless" value={values.gearRatio ?? ''} onChange={(value) => set('gearRatio', value)} disabled={values['use:gearbox'] !== 'yes'} />
          <UnitField info={fieldNote("motorcalc.29")} label="Gearbox efficiency" dimension="dimensionless" value={values.gearEff ?? ''} onChange={(value) => set('gearEff', value)} disabled={values['use:gearbox'] !== 'yes'} />
        </div>
        {values['use:gearbox'] === 'yes' ? (
          <Button variant="secondary" size="sm" onClick={() => go({ name: 'calculators', calc: 'train', params: {} })}>Open the gear train</Button>
        ) : <p className="text-xs text-muted">Gearbox: Not evaluated (input off). The motor shaft is the mechanism shaft.</p>}
      </KnownSwitch>
      <div className="grid gap-3 sm:grid-cols-2">
        <KnownSwitch on={values['use:motorCont'] !== 'no'} onChange={(on) => set('use:motorCont', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("motorcalc.19")} label="Candidate continuous torque" dimension="torque" value={values.motorCont ?? ''} onChange={(value) => set('motorCont', value)} optional disabled={values['use:motorCont'] === 'no'} hint="Blank, or the switch off, skips the pass/fail." />
        </KnownSwitch>
        <KnownSwitch on={values['use:motorPeak'] !== 'no'} onChange={(on) => set('use:motorPeak', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("motorcalc.20")} label="Candidate peak torque" dimension="torque" value={values.motorPeak ?? ''} onChange={(value) => set('motorPeak', value)} optional disabled={values['use:motorPeak'] === 'no'} />
        </KnownSwitch>
        <KnownSwitch on={values['use:motorJ'] !== 'no'} onChange={(on) => set('use:motorJ', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("motorcalc.21")} label="Candidate rotor inertia" dimension="massMoment" value={values.motorJ ?? ''} onChange={(value) => set('motorJ', value)} optional disabled={values['use:motorJ'] === 'no'} />
        </KnownSwitch>
        <SelectField info={fieldNote("motorcalc.34")} label="Rank motors" value={sort} onChange={(value) => set('sort', value)}>
          <option value="value">Best value</option>
          <option value="price">Cheapest</option>
          <option value="efficiency">Most efficient</option>
          <option value="margin">Best margin</option>
        </SelectField>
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

type Computed = ReturnType<typeof compute>

function MotorResults({ values, result, sort }: { values: Record<string, string>; result: Computed; sort: MotorSort }) {
  const { prefillCalc, go } = useApp()
  const ranked = rankMotors(
    {
      torquePeakNm: result.sizing.torquePeak,
      torqueRmsNm: result.sizing.torqueRms,
      speedRpm: (Math.abs(result.sizing.shaftSpeed) * 60) / (2 * Math.PI),
      speedRmsRpm: (Math.abs(result.speedRms) * 60) / (2 * Math.PI),
      inertiaKgM2: result.sizing.inertia,
      inertiaRatioTarget: result.inertiaTarget,
      margin: result.sf,
    },
    MOTOR_CATALOG,
    sort,
  )
  const badges = pickBadges(ranked)
  const passing = ranked.filter((motor) => motor.pass)
  const misses = ranked.filter((motor) => !motor.pass).slice(0, 4)
  return (
    <>
      {result.solved.solved.length > 0 ? <Callout>Solved from the inputs you left on: {result.solved.solved.join(', ')}.</Callout> : null}
      <ProfilePlot samples={result.samples} cycle={result.sizing.cycleTime} />
      <Quantity label="Peak shaft speed" value={result.sizing.shaftSpeed} dimension="angularVelocity" />
      <Quantity label="RMS shaft speed" value={result.speedRms} dimension="angularVelocity" note="Dwell counts as zero" />
      <Quantity label="Peak travel speed" value={result.travelSpeed} dimension={values.drive === 'rotary' || values.drive === 'reduction' ? 'angularVelocity' : 'speed'} />
      <Quantity label="Load torque" value={result.sizing.loadTorque} dimension="torque" />
      <Quantity label="Peak torque" value={result.sizing.torquePeak} dimension="torque" note={`Includes the ${result.sf} margin only in the catalog check`} />
      <Quantity label="RMS torque" value={result.sizing.torqueRms} dimension="torque" note="Full cycle, dwell included" />
      <Quantity label="Holding torque" value={result.sizing.holdTorque} dimension="torque" />
      <Quantity label="Peak mechanical power" value={result.powerPeak} dimension="power" />
      <Quantity label="Average mechanical power" value={result.powerAverage} dimension="power" />
      <Quantity label="Reflected inertia" value={result.sizing.inertia} dimension="massMoment" note="At the motor shaft" />
      {result.inertiaRatio != null ? (
        <Quantity label="Inertia ratio" value={result.inertiaRatio} dimension="dimensionless" note={`Candidate rotor. Target ${result.inertiaTarget}:1`} />
      ) : (
        <p className="text-xs text-muted">Inertia ratio against the candidate rotor: Not evaluated (input off).</p>
      )}
      <Callout>
        {result.advice.kind === 'servo' ? 'Servo is the better first read.' : 'A stepper is a reasonable first read.'}{' '}
        {result.advice.reasons[0]}
      </Callout>
      <Button size="sm" variant="secondary" onClick={() => go({ name: 'suppliers', category: 'motors' })}>Open motor suppliers</Button>
      <Button size="sm" variant="secondary" onClick={() => prefillCalc('beltdrive', {
        loadFrom: 'torque',
        torque: `${result.sizing.torquePeak.toFixed(3)} N m`,
        speed: `${((Math.abs(result.sizing.shaftSpeed) * 60) / (2 * Math.PI)).toFixed(1)} rpm`,
        power: `${(result.powerPeak / 1000).toFixed(3)} kW`,
      })}>Size a belt or chain for this shaft</Button>
      <ul className="list-disc space-y-1 pl-4 text-xs text-muted">
        {result.advice.reasons.slice(1).map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
      {result.solved.clamped ? <Callout tone="warn">Accel time was longer than half the move, so the profile was cut to a triangle.</Callout> : null}
      {result.kind === 'scurve' ? <Callout>S-curve acceleration is a half-sine. Peak acceleration is π/2 times the trapezoid value for the same distance and time.</Callout> : null}
      <div className="mt-3">
        <p className="text-sm font-medium">{passing.length} of {MOTOR_CATALOG.length} motors clear the move</p>
        <p className="mt-1 text-sm font-medium">Prices as of 27 Nov 2026</p>
        <p className="mt-1 text-xs text-muted">
          Prices are vendor list prices as of {MOTOR_PRICE_AS_OF}, from {MOTOR_VENDORS.join(', ')}. A separate drive is added when the motor does not include one. Best value is 45% price, 30% efficiency at this operating point, and 25% fit. Fit penalizes RMS torque outside 50–90% of continuous and a servo running far below rated speed.
        </p>
      </div>
      <MotorTable rows={passing} badges={badges} empty="Nothing in the catalog covers peak torque, RMS torque, speed, and the inertia ratio together." />
      {misses.length > 0 ? (
        <>
          <p className="mt-3 text-sm font-medium">Why the next motors miss</p>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted">
            {misses.map((motor) => (
              <li key={motor.motor.id}>
                <span className="text-ink">{motor.motor.model}</span>
                {motor.nearMiss ? ' (close)' : ''}: {motor.reasons[0]}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {result.motorPeak != null && result.motorCont != null ? (
        <>
          <SafetyBadge sf={safetyFactor(result.motorPeak, result.sizing.torquePeak * result.sf)} target={1} label="candidate peak torque against factored peak demand" />
          <SafetyBadge sf={safetyFactor(result.motorCont, result.sizing.torqueRms * result.sf)} target={1} label="candidate continuous torque against factored RMS" />
        </>
      ) : (
        <Callout>The catalog is the motor list. The candidate fields above are for a motor you already have. Required peak is the peak torque times {values.sf}.</Callout>
      )}
    </>
  )
}

function MotorTable({ rows, badges, empty }: { rows: ReturnType<typeof rankMotors>; badges: Map<string, string[]>; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-muted">{empty}</p>
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead>
          <tr className="text-left text-[11px] tracking-wide text-muted uppercase">
            <th className="py-1 pr-3 font-medium">Motor</th>
            <th className="py-1 pr-3 font-medium">Price</th>
            <th className="py-1 pr-3 font-medium">Torque</th>
            <th className="py-1 pr-3 font-medium">Speed</th>
            <th className="py-1 pr-3 font-medium">Use</th>
            <th className="py-1 pr-3 font-medium">Efficiency</th>
            <th className="py-1 font-medium">Value</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.motor.id} className="border-t border-line align-top">
              <td className="py-1.5 pr-3">
                <a className="font-medium text-accent-2 underline" href={row.motor.url} target="_blank" rel="noreferrer">{row.motor.model}</a>
                <div className="text-xs text-muted">{row.motor.vendor} · {row.motor.family} · {row.motor.frame}</div>
                <div className="text-xs text-muted">{row.motor.encoder}</div>
                {(badges.get(row.motor.id) ?? []).map((badge) => (
                  <span key={badge} className="mr-1 mt-1 inline-block rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-ink uppercase">{badge}</span>
                ))}
              </td>
              <td className="py-1.5 pr-3">
                <div className="num">{row.totalPriceUsd == null ? 'Price on request' : `$${row.totalPriceUsd.toFixed(0)}`}</div>
                <div className="text-xs text-muted">{row.priceNote}</div>
              </td>
              <td className="num py-1.5 pr-3">{row.motor.torqueContNm.toFixed(2)} / {row.motor.torquePeakNm.toFixed(2)} N·m</td>
              <td className="num py-1.5 pr-3">{row.motor.speedRatedRpm} rpm</td>
              <td className="py-1.5 pr-3 text-xs text-muted">RMS {(row.usage * 100).toFixed(0)}% · speed {(row.speedUse * 100).toFixed(0)}%{row.inertiaRatio == null ? '' : ` · J ${row.inertiaRatio.toFixed(1)}:1`}</td>
              <td className="py-1.5 pr-3 text-xs">{(row.efficiency.value * 100).toFixed(0)}% {row.efficiency.source === 'published' ? 'published' : row.efficiency.source === 'copper' ? 'copper estimate' : 'typical'}</td>
              <td className="num py-1.5">{row.valueScore.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ProfilePlot({ samples, cycle }: { samples: ProfileSample[]; cycle: number }) {
  const width = 640
  const height = 168
  const series = [
    { name: 'Speed', color: 'var(--accent)', values: samples.map((sample) => sample.speed), unit: 'shaft' },
    { name: 'Acceleration', color: 'var(--accent-2)', values: samples.map((sample) => sample.accel), unit: 'shaft' },
    { name: 'Torque', color: 'var(--ink)', values: samples.map((sample) => sample.torque), unit: 'N·m' },
  ]
  return (
    <div className="grid gap-2">
      {series.map((line) => {
        const peak = Math.max(...line.values.map((value) => Math.abs(value)), 1e-9)
        const points = samples.map((sample, index) => {
          const x = 16 + (sample.t / Math.max(cycle, 1e-9)) * (width - 32)
          const y = height / 2 - ((line.values[index] ?? 0) / peak) * (height / 2 - 16)
          return `${x.toFixed(1)},${y.toFixed(1)}`
        }).join(' ')
        return (
          <svg key={line.name} viewBox={`0 0 ${width} ${height}`} className="h-28 w-full rounded-md border border-line bg-panel-2" role="img" aria-label={`${line.name} over one cycle`}>
            <line x1="16" y1={height / 2} x2={width - 16} y2={height / 2} stroke="var(--line)" />
            <polyline fill="none" stroke={line.color} strokeWidth="2" points={points} />
            <text x="20" y="18" fill="var(--ink)" fontSize="12">{line.name}</text>
            <text x={width - 16} y="18" textAnchor="end" fill="var(--muted)" fontSize="11">{peak.toPrecision(3)} · dwell to {cycle.toFixed(2)} s</text>
          </svg>
        )
      })}
    </div>
  )
}

function compute(values: Record<string, string>) {
  const drive = values.drive === 'belt' || values.drive === 'rack' || values.drive === 'rotary' || values.drive === 'reduction' ? values.drive : 'screw'
  const know = (key: string) => values[`use:${key}`] !== 'no'
  const kind: ProfileKind = values.profile === 'triangle' || values.profile === 'scurve' ? values.profile : 'trapezoid'
  const profileSolve = values.profileSolve ?? 'forward'
  const rotary = drive === 'rotary' || drive === 'reduction'
  const solved: SolvedMotion = solveProfile({
    kind,
    distance: profileSolve !== 'distance' && know('distance') ? (rotary ? read(values, 'angle', 'angle', 'Move angle') : read(values, 'distance', 'length', 'Move distance')) : null,
    moveTime: profileSolve !== 'move' && know('move') ? read(values, 'move', 'time', 'Move time') : null,
    accelTime: profileSolve !== 'accel' && know('accel') && kind !== 'triangle' ? read(values, 'accel', 'time', 'Accel time') : null,
    accelFraction: values['use:accelFraction'] === 'yes' && !know('accel') ? read(values, 'accelFraction', 'dimensionless', 'Accel fraction') : null,
    maxSpeed: rotary
      ? (values['use:shaftSpeed'] === 'yes' ? read(values, 'shaftSpeed', 'angularVelocity', 'Maximum speed') : null)
      : (values['use:maxSpeed'] === 'yes' ? read(values, 'maxSpeed', 'speed', 'Maximum speed') : null),
    peakAccel: !rotary && values['use:peakAccel'] === 'yes' ? read(values, 'peakAccel', 'acceleration', 'Peak acceleration') : null,
  })
  const dwell = values['use:dwell'] === 'yes' ? read(values, 'dwell', 'time', 'Dwell time') : null
  const cycleTime = know('cycle') ? read(values, 'cycle', 'time', 'Cycle time') : solved.moveTime + (dwell ?? 0)
  const efficiency = read(values, 'efficiency', 'dimensionless', 'Efficiency')
  let sizing: ShaftSizing
  if (drive === 'belt' || drive === 'rack') {
    const mass = read(values, 'mass', 'mass', 'Mass') + (drive === 'belt' && values['use:beltMass'] === 'yes' ? read(values, 'beltMass', 'mass', 'Belt mass') : 0)
    const sized = sizeBelt({
      motion: { distance: solved.distance, moveTime: solved.moveTime, accelTime: solved.accelTime },
      cycleTime,
      mass,
      processForce: axisForce(values),
      vertical: values.vertical === 'yes',
      pulleyDiameter: drive === 'rack' ? read(values, 'pinion', 'length', 'Pinion') : read(values, 'pulley', 'length', 'Pulley'),
      efficiency,
      extraInertia: know('extra') ? read(values, 'extra', 'massMoment', 'Extra inertia') : 0,
    })
    sizing = sized
  } else if (drive === 'reduction') {
    const driver = read(values, 'pulley', 'length', 'Pulley')
    const driven = read(values, 'drivenPulley', 'length', 'Driven pulley')
    const ratio = driven / driver
    const output = sizeRotary({
      motion: { distance: solved.distance, moveTime: solved.moveTime, accelTime: solved.accelTime },
      cycleTime,
      inertia: values['use:drivenJ'] === 'yes' ? read(values, 'drivenJ', 'massMoment', 'Driven inertia') : 0,
      frictionTorque: read(values, 'outputTorque', 'torque', 'Output torque'),
      efficiency: 1,
    })
    const reflected = reflectToMotor(output, ratio, efficiency)
    sizing = sizeShaft({
      profile: reflected.profile,
      cycleTime,
      inertia: reflected.inertia + (values['use:driverJ'] === 'yes' ? read(values, 'driverJ', 'massMoment', 'Driver inertia') : 0) + (know('extra') ? read(values, 'extra', 'massMoment', 'Extra inertia') : 0),
      loadTorque: reflected.loadTorque,
      holdTorque: reflected.holdTorque,
      shaftSpeed: reflected.shaftSpeed,
      shaftAccel: reflected.shaftAccel,
    })
  } else if (rotary) {
    sizing = sizeRotary({
      motion: { distance: solved.distance, moveTime: solved.moveTime, accelTime: solved.accelTime },
      cycleTime,
      inertia: read(values, 'rotaryInertia', 'massMoment', 'Inertia'),
      frictionTorque: read(values, 'friction', 'torque', 'Friction torque'),
      efficiency,
    })
  } else {
    sizing = sizeScrew({
      motion: { distance: solved.distance, moveTime: solved.moveTime, accelTime: solved.accelTime },
      cycleTime,
      mass: read(values, 'mass', 'mass', 'Mass'),
      processForce: axisForce(values),
      vertical: values.vertical === 'yes',
      lead: read(values, 'lead', 'length', 'Lead'),
      efficiency,
      screwDiameter: read(values, 'screwDiameter', 'length', 'Screw diameter'),
      screwLength: read(values, 'screwLength', 'length', 'Screw length'),
      screwDensity: read(values, 'density', 'density', 'Density'),
      extraInertia: know('extra') ? read(values, 'extra', 'massMoment', 'Extra inertia') : 0,
    })
  }
  if (values['use:gearbox'] === 'yes') {
    sizing = reflectToMotor(sizing, read(values, 'gearRatio', 'dimensionless', 'Gearbox ratio'), read(values, 'gearEff', 'dimensionless', 'Gearbox efficiency'))
  }
  const peakAlpha = kind === 'scurve' ? sizing.shaftAccel * (Math.PI / 2) : sizing.shaftAccel
  const samples = sampleCycle({
    kind,
    profile: sizing.profile,
    peakAlpha,
    cycleTime,
    loadTorque: sizing.loadTorque,
    holdTorque: sizing.holdTorque,
    inertia: sizing.inertia,
    shaftSpeed: sizing.shaftSpeed,
  })
  const stats = summarizeSamples(samples, cycleTime)
  if (kind === 'scurve') {
    sizing = { ...sizing, torquePeak: stats.torquePeak, torqueRms: stats.torqueRms, powerPeak: stats.powerPeak }
  }
  const travelToShaft = solved.peakVelocity === 0 ? 1 : sizing.shaftSpeed / solved.peakVelocity
  const speedRmsShaft = kind === 'scurve' ? stats.speedRms : speedRms(sizing.profile, cycleTime) * travelToShaft
  const motorPeak = know('motorPeak') && values.motorPeak?.trim() ? read(values, 'motorPeak', 'torque', 'Peak torque') : null
  const motorCont = know('motorCont') && values.motorCont?.trim() ? read(values, 'motorCont', 'torque', 'Continuous torque') : null
  const motorJ = know('motorJ') && values.motorJ?.trim() ? read(values, 'motorJ', 'massMoment', 'Motor inertia') : null
  const rpm = (Math.abs(sizing.shaftSpeed) * 60) / (2 * Math.PI)
  const moveTime = sizing.profile.accelTime + sizing.profile.coastTime + sizing.profile.decelTime
  const advice = recommendDrive({
    rpm,
    inertiaRatio: motorJ && motorJ > 0 ? sizing.inertia / motorJ : null,
    torqueRms: sizing.torqueRms,
    torquePeak: sizing.torquePeak,
    holdTorque: sizing.holdTorque,
    duty: cycleTime > 0 ? moveTime / cycleTime : 1,
  })
  return {
    sizing,
    travelSpeed: solved.peakVelocity,
    advice,
    solved,
    kind,
    samples,
    speedRms: speedRmsShaft,
    powerPeak: kind === 'scurve' ? stats.powerPeak : Math.max(sizing.powerPeak, stats.powerPeak),
    powerAverage: stats.powerAverage,
    motorPeak,
    motorCont,
    inertiaRatio: motorJ && motorJ > 0 ? sizing.inertia / motorJ : null,
    inertiaTarget: values.inertiaTarget?.trim() ? read(values, 'inertiaTarget', 'dimensionless', 'Inertia ratio target') : 10,
    sf: read(values, 'sf', 'dimensionless', 'Safety factor'),
  }
}

function axisForce(values: Record<string, string>): number {
  const force = read(values, 'force', 'force', 'Force')
  if (values['use:mu'] !== 'yes') return force
  const mass = read(values, 'mass', 'mass', 'Mass')
  return force + read(values, 'mu', 'dimensionless', 'Slide friction') * mass * 9.80665
}
