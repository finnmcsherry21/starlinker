import { fieldNote } from '@/data/fieldNotes'
import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { Callout, Quantity, SafetyBadge } from '@/components/Readout'
import { KnownSwitch } from '@/components/InfoTip'
import { UnitField, SelectField } from '@/components/UnitField'
import { Button, Segmented } from '@/components/ui'
import { useDraft } from '@/hooks/useDraft'
import { formatQuantity } from '@/lib/format'
import { recommendDrive, sizeBelt, sizeRotary, sizeScrew, type ShaftSizing } from '@/lib/motors'
import { safetyFactor } from '@/lib/stress'
import { attempt, read } from '@/modules/calculators/read'

const EXAMPLE: Record<string, string> = {
  drive: 'screw',
  distance: '150 mm',
  angle: '90 deg',
  move: '0.6 s',
  accel: '0.15 s',
  cycle: '1.2 s',
  mass: '20 kg',
  force: '100 N',
  vertical: 'no',
  lead: '10 mm',
  pulley: '40 mm',
  efficiency: '0.9',
  screwDiameter: '16 mm',
  screwLength: '500 mm',
  density: '7800 kg/m^3',
  extra: '0 kg m^2',
  rotaryInertia: '0.02 kg m^2',
  friction: '0.4 N m',
  sf: '1.5',
  motorCont: '1.2 N m',
  motorPeak: '3 N m',
  motorJ: '1e-4 kg m^2',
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

export function MotorCalc() {
  const { values, set, replace } = useDraft('motor', EXAMPLE)
  const result = useMemo(() => attempt(() => compute(values)), [values])
  const summary = result.ok
    ? `${result.value.advice.kind}. Peak ${formatQuantity(result.value.sizing.torquePeak, 'torque').primary}, ${formatQuantity(result.value.sizing.shaftSpeed, 'angularVelocity').primary}.`
    : ''

  return (
    <CalculatorShell
      calculatorId="motor"
      kicker="Motion"
      title="Motor sizing"
      latex={String.raw`T_{load}=\dfrac{F\ell}{2\pi\eta}\qquad J_{m}=m\left(\dfrac{\ell}{2\pi}\right)^{2}\qquad T_{rms}=\sqrt{\dfrac{\sum T^{2}t}{t_{cycle}}}`}
      assumptions={[
        'Symmetric trapezoid. If the accel time is more than half the move, it is shortened to a triangle.',
        'The external force opposes acceleration. Gravity, when the axis is vertical, is added to that force and is also the holding torque during dwell.',
        'Decel torque is load minus inertia. RMS includes dwell at the holding torque. This is a constant-load estimate, not a measured cycle.',
        'Stepper versus servo is a heuristic from speed, inertia ratio, and duty. Check a real torque-speed curve.',
      ]}
      summary={summary}
      inputs={values}
      results={
        result.ok ? (
          <>
            <Quantity label="Peak shaft speed" value={result.value.sizing.shaftSpeed} dimension="angularVelocity" />
            <Quantity label="Peak linear or travel speed" value={result.value.travelSpeed} dimension={values.drive === 'rotary' ? 'angularVelocity' : 'speed'} />
            <Quantity label="Load torque" value={result.value.sizing.loadTorque} dimension="torque" />
            <Quantity label="Inertia torque" value={Math.abs(result.value.sizing.torqueAccel - result.value.sizing.loadTorque)} dimension="torque" />
            <Quantity label="Peak torque" value={result.value.sizing.torquePeak} dimension="torque" />
            <Quantity label="RMS torque" value={result.value.sizing.torqueRms} dimension="torque" />
            <Quantity label="Holding torque" value={result.value.sizing.holdTorque} dimension="torque" />
            <Quantity label="Peak mechanical power" value={result.value.sizing.powerPeak} dimension="power" />
            <Quantity label="Reflected inertia" value={result.value.sizing.inertia} dimension="massMoment" />
            {result.value.inertiaRatio != null ? (
              <Quantity label="Inertia ratio" value={result.value.inertiaRatio} dimension="dimensionless" note="Load / motor" />
            ) : null}
            <Callout>
              {result.value.advice.kind === 'servo' ? 'Servo is the better first read.' : 'A stepper is a reasonable first read.'}{' '}
              {result.value.advice.reasons[0]}
            </Callout>
            <ul className="list-disc space-y-1 pl-4 text-xs text-muted">
              {result.value.advice.reasons.slice(1).map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
            {result.value.profile.clamped ? (
              <Callout tone="warn">Accel time was longer than half the move, so the profile was cut to a triangle.</Callout>
            ) : null}
            {result.value.motorPeak != null && result.value.motorCont != null ? (
              <>
                <SafetyBadge
                  sf={safetyFactor(result.value.motorPeak, result.value.sizing.torquePeak * result.value.sf)}
                  target={1}
                  label="candidate peak torque against factored peak demand"
                />
                <SafetyBadge
                  sf={safetyFactor(result.value.motorCont, result.value.sizing.torqueRms * result.value.sf)}
                  target={1}
                  label="candidate continuous torque against factored RMS"
                />
              </>
            ) : (
              <Callout>Enter a candidate motor to turn the safety factor into a pass or fail. Required peak is the peak torque times {values.sf}.</Callout>
            )}
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented info={fieldNote("motorcalc.0")}
          label="Drive"
          value={values.drive}
          onChange={(drive) => set('drive', drive)}
          options={[
            { value: 'screw', label: 'Screw' },
            { value: 'belt', label: 'Belt' },
            { value: 'rotary', label: 'Rotary' },
          ]}
        />
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => replace(SLOW)}>Slow stepper example</Button>
          <Button variant="ghost" size="sm" onClick={() => replace(EXAMPLE)}>Index example</Button>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {values.drive === 'rotary' ? (
          <UnitField info={fieldNote("motorcalc.1")} label="Move angle" dimension="angle" value={values.angle} onChange={(value) => set('angle', value)} />
        ) : (
          <UnitField info={fieldNote("motorcalc.2")} label="Move distance" dimension="length" value={values.distance} onChange={(value) => set('distance', value)} />
        )}
        <UnitField info={fieldNote("motorcalc.3")} label="Move time" dimension="time" value={values.move} onChange={(value) => set('move', value)} />
        <UnitField info={fieldNote("motorcalc.4")} label="Accel time" dimension="time" value={values.accel} onChange={(value) => set('accel', value)} hint="Decel uses the same time." />
        <UnitField info={fieldNote("motorcalc.5")} label="Cycle time" dimension="time" value={values.cycle} onChange={(value) => set('cycle', value)} hint="Includes the dwell after the move." />
        <UnitField info={fieldNote("motorcalc.6")} label="Efficiency" dimension="dimensionless" value={values.efficiency} onChange={(value) => set('efficiency', value)} hint="Ballscrew ~0.9. Acme often 0.3–0.5. Belt ~0.95." />
        <UnitField info={fieldNote("motorcalc.7")} label="Torque safety factor" dimension="dimensionless" value={values.sf} onChange={(value) => set('sf', value)} />
        {values.drive !== 'rotary' ? (
          <>
            <UnitField info={fieldNote("motorcalc.8")} label="Moving mass" dimension="mass" value={values.mass} onChange={(value) => set('mass', value)} />
            <UnitField info={fieldNote("motorcalc.9")} label="Process plus friction force" dimension="force" value={values.force} onChange={(value) => set('force', value)} />
            <SelectField info={fieldNote("motorcalc.10")} label="Axis" value={values.vertical} onChange={(value) => set('vertical', value)}>
              <option value="no">Horizontal</option>
              <option value="yes">Vertical, gravity added</option>
            </SelectField>
          </>
        ) : (
          <>
            <UnitField info={fieldNote("motorcalc.11")} label="Load inertia" dimension="massMoment" value={values.rotaryInertia} onChange={(value) => set('rotaryInertia', value)} />
            <UnitField info={fieldNote("motorcalc.12")} label="Friction torque" dimension="torque" value={values.friction} onChange={(value) => set('friction', value)} />
          </>
        )}
        {values.drive === 'screw' ? (
          <>
            <UnitField info={fieldNote("motorcalc.13")} label="Lead" dimension="length" value={values.lead} onChange={(value) => set('lead', value)} hint="Advance per revolution." />
            <UnitField info={fieldNote("motorcalc.14")} label="Screw diameter" dimension="length" value={values.screwDiameter} onChange={(value) => set('screwDiameter', value)} hint="Solid round approximation. 0 skips it." />
            <UnitField info={fieldNote("motorcalc.15")} label="Screw length" dimension="length" value={values.screwLength} onChange={(value) => set('screwLength', value)} />
            <UnitField info={fieldNote("motorcalc.16")} label="Screw density" dimension="density" value={values.density} onChange={(value) => set('density', value)} />
          </>
        ) : null}
        {values.drive === 'belt' ? (
          <UnitField info={fieldNote("motorcalc.17")} label="Pulley pitch diameter" dimension="length" value={values.pulley} onChange={(value) => set('pulley', value)} />
        ) : null}
        {values.drive !== 'rotary' ? (
          <UnitField info={fieldNote("motorcalc.18")} label="Extra inertia at the motor" dimension="massMoment" value={values.extra} onChange={(value) => set('extra', value)} hint="Coupling, pulley, or gearbox reflected to the motor." />
        ) : null}
        <KnownSwitch on={values['use:motorCont'] !== 'no'} onChange={(on) => set('use:motorCont', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("motorcalc.19")} label="Candidate continuous torque" dimension="torque" value={values.motorCont} onChange={(value) => set('motorCont', value)} optional disabled={values['use:motorCont'] === 'no'} hint="Blank, or the switch off, skips the pass/fail." />
        </KnownSwitch>
        <KnownSwitch on={values['use:motorPeak'] !== 'no'} onChange={(on) => set('use:motorPeak', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("motorcalc.20")} label="Candidate peak torque" dimension="torque" value={values.motorPeak} onChange={(value) => set('motorPeak', value)} optional disabled={values['use:motorPeak'] === 'no'} />
        </KnownSwitch>
        <KnownSwitch on={values['use:motorJ'] !== 'no'} onChange={(on) => set('use:motorJ', on ? 'yes' : 'no')}>
          <UnitField info={fieldNote("motorcalc.21")} label="Candidate rotor inertia" dimension="massMoment" value={values.motorJ} onChange={(value) => set('motorJ', value)} optional disabled={values['use:motorJ'] === 'no'} />
        </KnownSwitch>
      </div>
    </CalculatorShell>
  )
}

function compute(values: Record<string, string>) {
  const motionTime = {
    moveTime: read(values, 'move', 'time', 'Move time'),
    accelTime: read(values, 'accel', 'time', 'Accel time'),
  }
  const cycleTime = read(values, 'cycle', 'time', 'Cycle time')
  const efficiency = read(values, 'efficiency', 'dimensionless', 'Efficiency')
  let sizing: ShaftSizing
  let travelSpeed = 0
  if (values.drive === 'belt') {
    const sized = sizeBelt({
      motion: { ...motionTime, distance: read(values, 'distance', 'length', 'Distance') },
      cycleTime,
      mass: read(values, 'mass', 'mass', 'Mass'),
      processForce: read(values, 'force', 'force', 'Force'),
      vertical: values.vertical === 'yes',
      pulleyDiameter: read(values, 'pulley', 'length', 'Pulley'),
      efficiency,
      extraInertia: read(values, 'extra', 'massMoment', 'Extra inertia'),
    })
    sizing = sized
    travelSpeed = sized.profile.peakVelocity
  } else if (values.drive === 'rotary') {
    sizing = sizeRotary({
      motion: { ...motionTime, distance: read(values, 'angle', 'angle', 'Angle') },
      cycleTime,
      inertia: read(values, 'rotaryInertia', 'massMoment', 'Inertia'),
      frictionTorque: read(values, 'friction', 'torque', 'Friction torque'),
      efficiency,
    })
    travelSpeed = sizing.profile.peakVelocity
  } else {
    const sized = sizeScrew({
      motion: { ...motionTime, distance: read(values, 'distance', 'length', 'Distance') },
      cycleTime,
      mass: read(values, 'mass', 'mass', 'Mass'),
      processForce: read(values, 'force', 'force', 'Force'),
      vertical: values.vertical === 'yes',
      lead: read(values, 'lead', 'length', 'Lead'),
      efficiency,
      screwDiameter: read(values, 'screwDiameter', 'length', 'Screw diameter'),
      screwLength: read(values, 'screwLength', 'length', 'Screw length'),
      screwDensity: read(values, 'density', 'density', 'Density'),
      extraInertia: read(values, 'extra', 'massMoment', 'Extra inertia'),
    })
    sizing = sized
    travelSpeed = sized.profile.peakVelocity
  }
  const motorPeak = values['use:motorPeak'] !== 'no' && values.motorPeak.trim() ? read(values, 'motorPeak', 'torque', 'Peak torque') : null
  const motorCont = values['use:motorCont'] !== 'no' && values.motorCont.trim() ? read(values, 'motorCont', 'torque', 'Continuous torque') : null
  const motorJ = values['use:motorJ'] !== 'no' && values.motorJ.trim() ? read(values, 'motorJ', 'massMoment', 'Motor inertia') : null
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
    travelSpeed,
    advice,
    profile: sizing.profile,
    motorPeak,
    motorCont,
    inertiaRatio: motorJ && motorJ > 0 ? sizing.inertia / motorJ : null,
    sf: read(values, 'sf', 'dimensionless', 'Safety factor'),
  }
}
