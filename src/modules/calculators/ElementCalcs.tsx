import { fieldNote } from '@/data/fieldNotes'
import { useMemo } from 'react'
import { CalculatorShell } from '@/components/CalculatorShell'
import { Button } from '@/components/ui'
import { Callout, LimitBadge, Quantity, limitTone } from '@/components/Readout'
import { SelectField, UnitField } from '@/components/UnitField'
import { useDraft } from '@/hooks/useDraft'
import {
  KEYSEAT_KT,
  ellipticalHoleKt,
  fatigueNotch,
  grooveBendingKt,
  holeTensionKt,
  shoulderBendingKt,
  shoulderTorsionKts,
} from '@/lib/machine/concentration'
import { UNC_TAP_DRILLS, boltPattern, metricTapDrill } from '@/lib/machine/pattern'
import { deGoodmanDiameter, deGoodmanFactor, iterateDeGoodmanDiameter, keyStress, shaftFatigue, solveShaftDiameter, type FatigueCriterion, type MarinLoad, type Reliability, type SurfaceFinish } from '@/lib/machine/shaft'
import { adhesiveShear, bracketWeld, electrodeAllowable, filletCapacity, filletForceForShear, filletLegForShear, filletShear, filletVolume, grooveStress, weldFatigueShear } from '@/lib/machine/weld'
import { attempt, read } from '@/modules/calculators/read'

const SHAFT: Record<string, string> = {
  solve: 'check',
  criterion: 'goodman',
  diameter: '25 mm',
  momentAlt: '80 N m',
  momentMean: '0 N m',
  torqueAlt: '0 N m',
  torqueMean: '60 N m',
  ultimate: '600 MPa',
  yield: '400 MPa',
  surface: 'machined',
  reliability: '99',
  kf: '1',
  kfs: '1',
  target: '2',
  keyWidth: '6 mm',
  keyHeight: '6 mm',
  keyLength: '20 mm',
}

export function ShaftCalc() {
  const { values, set, replace } = useDraft('shaft', SHAFT)
  const result = useMemo(
    () =>
      attempt(() => {
        const preliminary = (values.enduranceSource ?? 'marin') === 'entered'
        const common = {
          momentAlt: read(values, 'momentAlt', 'torque', 'Alternating moment'),
          momentMean: read(values, 'momentMean', 'torque', 'Midrange moment'),
          torqueAlt: read(values, 'torqueAlt', 'torque', 'Alternating torque'),
          torqueMean: read(values, 'torqueMean', 'torque', 'Midrange torque'),
          ultimate: read(values, 'ultimate', 'pressure', 'Ultimate'),
          yield: read(values, 'yield', 'pressure', 'Yield'),
          surface: values.surface as SurfaceFinish,
          reliability: values.reliability as Reliability,
          kf: read(values, 'kf', 'dimensionless', 'Kf'),
          kfs: read(values, 'kfs', 'dimensionless', 'Kfs'),
          load: (values.marinLoad ?? 'combined') as MarinLoad,
          temperatureC: Number(values.temperatureC?.trim() ? values.temperatureC : '20'),
          kMisc: read({ ...values, kMisc: values.kMisc?.trim() ? values.kMisc : '1' }, 'kMisc', 'dimensionless', 'Miscellaneous factor'),
        }
        const target = read(values, 'target', 'dimensionless', 'Target')
        const entered = { ...values, se: values.se?.trim() ? values.se : '210 MPa' }
        const loads = {
          momentAlt: common.momentAlt,
          momentMean: common.momentMean,
          torqueAlt: common.torqueAlt,
          torqueMean: common.torqueMean,
          kf: common.kf,
          kfs: common.kfs,
          endurance: preliminary ? read(entered, 'se', 'pressure', 'Endurance') : 0,
          ultimate: common.ultimate,
        }
        const marinIterate = !preliminary && values.solve === 'diameter' && (values.criterion ?? 'goodman') === 'goodman'
        const iterated = marinIterate ? iterateDeGoodmanDiameter({ ...common, factor: target }, read(values, 'diameter', 'length', 'Diameter')) : null
        const diameter = preliminary
          ? values.solve === 'diameter'
            ? deGoodmanDiameter({ ...loads, factor: target })
            : read(values, 'diameter', 'length', 'Diameter')
          : iterated
            ? iterated.diameter
            : values.solve === 'diameter'
              ? solveShaftDiameter(common, values.criterion as FatigueCriterion, target)
              : read(values, 'diameter', 'length', 'Diameter')
        const fatigue = preliminary ? null : shaftFatigue({ ...common, diameter })
        const chosen = preliminary
          ? deGoodmanFactor({ ...loads, diameter })
          : values.criterion === 'gerber' ? fatigue!.gerber : values.criterion === 'asme' ? fatigue!.asme : fatigue!.goodman
        const torque = common.torqueAlt + common.torqueMean
        const key = keyStress(
          torque,
          diameter,
          read(values, 'keyWidth', 'length', 'Key width'),
          read(values, 'keyHeight', 'length', 'Key height'),
          read(values, 'keyLength', 'length', 'Key length'),
        )
        const keyFactor = Math.min((0.5 * common.yield) / key.shear, common.yield / key.bearing)
        return { fatigue, chosen, diameter, target, key, keyFactor, preliminary, endurance: loads.endurance, iterations: iterated?.iterations ?? [] }
      }),
    [values],
  )

  return (
    <CalculatorShell
      calculatorId="shaft"
      kicker="Machine elements"
      title="Shaft and key"
      latex="\sigma'_a=\sqrt{\sigma_a^2+3\tau_a^2}"
      assumptions={[
        'Steel rotating-bending endurance, Se′ = 0.5 Sut up to 1400 MPa, then 700 MPa. Not for aluminum.',
        'Se = ka kb kc kd ke kf Se′. Table 6-2 sets ka. kb is 1 for axial and depends on diameter for bending, so a DE-Goodman diameter is iterated. kc is 1 for combined distortion-energy, 0.85 axial, 0.59 torsion. The notch factors Kf and Kfs are not the Marin kf.',
        'Kf and Kfs multiply alternating and midrange components.',
        'Preliminary DE-Goodman uses the Se you enter. It does not iterate the Marin size factor. Shigley Eq. (7-8).',
        'Key shear is compared with 0.5 Sy. Key bearing is compared with Sy.',
      ]}
      summary={result.ok ? `${values.criterion} ${result.value.chosen.toFixed(2)} on a ${(result.value.diameter * 1000).toFixed(2)} mm shaft.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <Quantity label="Diameter" value={result.value.diameter} dimension="length" />
            {result.value.fatigue ? (
              <>
                <Quantity label="Alternating von Mises" value={result.value.fatigue.sigmaAlt} dimension="pressure" />
                <Quantity label="Midrange von Mises" value={result.value.fatigue.sigmaMean} dimension="pressure" />
                <Quantity label="Corrected endurance" value={result.value.fatigue.se} dimension="pressure" />
                <p className="text-xs text-muted">ka {result.value.fatigue.ka.toFixed(3)} · kb {result.value.fatigue.kb.toFixed(3)} · kc {result.value.fatigue.kc.toFixed(2)} · kd {result.value.fatigue.kd.toFixed(3)} · ke {result.value.fatigue.ke.toFixed(3)} · kf {result.value.fatigue.kMisc.toFixed(2)}</p>
              </>
            ) : (
              <Quantity label="Entered endurance Se" value={result.value.endurance} dimension="pressure" note="Preliminary DE-Goodman. Se is not recomputed from the diameter." />
            )}
            <LimitBadge tone={limitTone(result.value.chosen, result.value.target)} word={result.value.preliminary ? 'DE-Goodman' : values.criterion} detail={`${result.value.preliminary ? 'DE-Goodman' : values.criterion} ${result.value.chosen.toFixed(2)} against ${values.target}. Target ${values.target}.`} />
            {result.value.iterations.length ? (
              <ol className="list-decimal space-y-1 pl-5 text-xs text-muted">
                {result.value.iterations.map((step, index) => (
                  <li key={`${step.nextM}-${index}`}>Pass {index + 1}: guess {(step.guessM * 1000).toFixed(2)} mm, kb {step.kb.toFixed(3)}, Se {(step.se / 1e6).toFixed(1)} MPa, next {(step.nextM * 1000).toFixed(2)} mm.</li>
                ))}
              </ol>
            ) : null}
            {result.value.fatigue ? <LimitBadge tone={limitTone(result.value.fatigue.yieldFactor, result.value.target)} word="First-cycle yield" detail="Sy / (σ′a + σ′m). Same target as the fatigue factor." /> : null}
            <Quantity label="Key shear" value={result.value.key.shear} dimension="pressure" />
            <Quantity label="Key bearing" value={result.value.key.bearing} dimension="pressure" />
            <LimitBadge tone={limitTone(result.value.keyFactor, result.value.target)} word="Key" detail={`Shear uses 0.5 Sy, bearing uses Sy. Target ${values.target}.`} />
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => replace({ ...SHAFT, ...values, enduranceSource: 'entered', solve: 'diameter', criterion: 'goodman', momentAlt: '70 N m', momentMean: '55 N m', torqueAlt: '45 N m', torqueMean: '35 N m', ultimate: '700 MPa', yield: '560 MPa', se: '210 MPa', kf: '2.2', kfs: '1.8', target: '2' })}>Shigley 7-1</Button>
        <Button variant="secondary" size="sm" onClick={() => replace({ ...SHAFT, ...values, enduranceSource: 'marin', solve: 'diameter', criterion: 'goodman', marinLoad: 'combined', temperatureC: '20', kMisc: '1', momentAlt: '200 N m', momentMean: '0 N m', torqueAlt: '0 N m', torqueMean: '300 N m', ultimate: '630 MPa', yield: '530 MPa', surface: 'machined', reliability: '99', kf: '2.7', kfs: '2.2', target: '2', diameter: '40 mm' })}>Shigley 1045</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("elementcalcs.0")} label="Endurance" value={values.enduranceSource ?? 'marin'} onChange={(value) => set('enduranceSource', value)}>
          <option value="marin">Marin factors from Sut</option>
          <option value="entered">Entered Se, preliminary DE-Goodman</option>
        </SelectField>
        <SelectField info={fieldNote("elementcalcs.1")} label="Solve for" value={values.solve} onChange={(value) => set('solve', value)}>
          <option value="check">Factor at this diameter</option>
          <option value="diameter">Diameter for the target</option>
        </SelectField>
        <SelectField info={fieldNote("elementcalcs.2")} label="Criterion" value={values.criterion} onChange={(value) => set('criterion', value)}>
          <option value="goodman">DE-Goodman</option>
          <option value="gerber">Gerber</option>
          <option value="asme">ASME-elliptic</option>
        </SelectField>
        <UnitField info={fieldNote("elementcalcs.3")} label="Diameter" dimension="length" value={values.diameter} onChange={(value) => set('diameter', value)} />
        <UnitField info={fieldNote("elementcalcs.4")} label="Target factor" dimension="dimensionless" value={values.target} onChange={(value) => set('target', value)} />
        <UnitField info={fieldNote("elementcalcs.5")} label="Alternating moment" dimension="torque" value={values.momentAlt} onChange={(value) => set('momentAlt', value)} />
        <UnitField info={fieldNote("elementcalcs.6")} label="Midrange moment" dimension="torque" value={values.momentMean} onChange={(value) => set('momentMean', value)} />
        <UnitField info={fieldNote("elementcalcs.7")} label="Alternating torque" dimension="torque" value={values.torqueAlt} onChange={(value) => set('torqueAlt', value)} />
        <UnitField info={fieldNote("elementcalcs.8")} label="Midrange torque" dimension="torque" value={values.torqueMean} onChange={(value) => set('torqueMean', value)} />
        {(values.enduranceSource ?? 'marin') === 'entered' ? <UnitField info={fieldNote("elementcalcs.9")} label="Endurance Se" dimension="pressure" value={values.se ?? '210 MPa'} onChange={(value) => set('se', value)} /> : null}
        <UnitField info={fieldNote("elementcalcs.10")} label="Ultimate" dimension="pressure" value={values.ultimate} onChange={(value) => set('ultimate', value)} />
        <UnitField info={fieldNote("elementcalcs.11")} label="Yield" dimension="pressure" value={values.yield} onChange={(value) => set('yield', value)} />
        <SelectField info={fieldNote("elementcalcs.12")} label="Surface" value={values.surface} onChange={(value) => set('surface', value)}>
          <option value="ground">Ground</option>
          <option value="machined">Machined</option>
          <option value="cold-drawn">Cold-drawn</option>
          <option value="hot-rolled">Hot-rolled</option>
          <option value="as-forged">As-forged</option>
        </SelectField>
        <SelectField info={fieldNote("elementcalcs.13")} label="Reliability" value={values.reliability} onChange={(value) => set('reliability', value)}>
          <option value="50">50%</option>
          <option value="90">90%</option>
          <option value="95">95%</option>
          <option value="99">99%</option>
          <option value="99.9">99.9%</option>
          <option value="99.99">99.99%</option>
        </SelectField>
        {(values.enduranceSource ?? 'marin') === 'marin' ? (
          <>
            <SelectField info={fieldNote("elementcalcs.14")} label="Load factor kc" value={values.marinLoad ?? 'combined'} onChange={(value) => set('marinLoad', value)}>
              <option value="combined">Combined bending and torsion, kc = 1</option>
              <option value="bending">Bending, kc = 1</option>
              <option value="axial">Axial, kc = 0.85 and kb = 1</option>
              <option value="torsion">Torsion, kc = 0.59</option>
            </SelectField>
            <UnitField info={fieldNote("elementcalcs.15")} label="Temperature, °C" dimension="dimensionless" value={values.temperatureC ?? '20'} onChange={(value) => set('temperatureC', value)} hint="Room temperature keeps kd at 1. The Shigley polynomial is in °F." />
            <UnitField info={fieldNote("elementcalcs.16")} label="Miscellaneous kf" dimension="dimensionless" value={values.kMisc ?? '1'} onChange={(value) => set('kMisc', value)} minimum={0} hint="Marin miscellaneous factor. 1 unless corrosion or plating is known." />
          </>
        ) : null}
        <UnitField info={fieldNote("elementcalcs.17")} label="Kf" dimension="dimensionless" value={values.kf} onChange={(value) => set('kf', value)} />
        <UnitField info={fieldNote("elementcalcs.18")} label="Kfs" dimension="dimensionless" value={values.kfs} onChange={(value) => set('kfs', value)} />
        <UnitField info={fieldNote("elementcalcs.19")} label="Key width" dimension="length" value={values.keyWidth} onChange={(value) => set('keyWidth', value)} />
        <UnitField info={fieldNote("elementcalcs.20")} label="Key height" dimension="length" value={values.keyHeight} onChange={(value) => set('keyHeight', value)} />
        <UnitField info={fieldNote("elementcalcs.21")} label="Key length" dimension="length" value={values.keyLength} onChange={(value) => set('keyLength', value)} />
      </div>
    </CalculatorShell>
  )
}

const KT: Record<string, string> = {
  geometry: 'shoulder-bending',
  major: '40 mm',
  minor: '32 mm',
  radius: '2 mm',
  width: '40 mm',
  hole: '12 mm',
  across: '6 mm',
  along: '3 mm',
  ultimate: '600 MPa',
  limit: '3',
}

export function KtCalc() {
  const { values, set } = useDraft('kt', KT)
  const result = useMemo(
    () =>
      attempt(() => {
        const major = read(values, 'major', 'length', 'Major')
        const minor = read(values, 'minor', 'length', 'Minor')
        const radius = read(values, 'radius', 'length', 'Radius')
        let kt = 1
        if (values.geometry === 'hole') kt = holeTensionKt(read(values, 'hole', 'length', 'Hole') / read(values, 'width', 'length', 'Width'))
        else if (values.geometry === 'ellipse') kt = ellipticalHoleKt(read(values, 'across', 'length', 'Across'), read(values, 'along', 'length', 'Along'))
        else if (values.geometry === 'shoulder-bending') kt = shoulderBendingKt(major, minor, radius)
        else if (values.geometry === 'shoulder-torsion') kt = shoulderTorsionKts(major, minor, radius)
        else if (values.geometry === 'groove') kt = grooveBendingKt(major, minor, radius)
        else if (values.geometry === 'key-end') kt = KEYSEAT_KT.endMilledBending
        else kt = KEYSEAT_KT.sledRunnerBending
        const notchRadius = values.geometry === 'hole' ? read(values, 'hole', 'length', 'Hole') / 2 : radius
        const fatigue = fatigueNotch(kt, notchRadius, read(values, 'ultimate', 'pressure', 'Ultimate'))
        const limit = read(values, 'limit', 'dimensionless', 'Kf limit')
        return { kt, ...fatigue, limit }
      }),
    [values],
  )

  return (
    <CalculatorShell
      calculatorId="kt"
      kicker="Machine elements"
      title="Stress concentration"
      latex="K_f=1+q(K_t-1)"
      assumptions={[
        'Nominal stress is on the small section. Kt multiplies that nominal value.',
        'Shoulder and groove fits are refused outside their h/r range.',
        'Keyseat numbers are the usual end-milled 2.14 and sled-runner 1.79 bending factors, not a function of key size.',
        'The Neuber constant is the steel bending polynomial. Pass is Kf at or under the limit you set. Default 3.',
      ]}
      summary={result.ok ? `Kt ${result.value.kt.toFixed(3)}, Kf ${result.value.kf.toFixed(3)}.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <ShoulderSketch />
            <p className="num text-lg">Kt {result.value.kt.toFixed(3)}</p>
            <p className="text-sm text-muted">Notch sensitivity q {result.value.q.toFixed(3)}</p>
            <LimitBadge tone={limitTone(result.value.limit, result.value.kf)} word="Kf" detail={`Kf ${result.value.kf.toFixed(3)} against a limit of ${values.limit}. Target is to stay at or under it.`} />
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("elementcalcs.22")} label="Geometry" value={values.geometry} onChange={(value) => set('geometry', value)}>
          <option value="hole">Round hole in a plate</option>
          <option value="ellipse">Elliptical hole</option>
          <option value="shoulder-bending">Shaft shoulder, bending</option>
          <option value="shoulder-torsion">Shaft shoulder, torsion</option>
          <option value="groove">U-groove, bending</option>
          <option value="key-end">End-milled keyseat, bending</option>
          <option value="key-sled">Sled-runner keyseat, bending</option>
        </SelectField>
        <UnitField info={fieldNote("elementcalcs.23")} label="Major D" dimension="length" value={values.major} onChange={(value) => set('major', value)} />
        <UnitField info={fieldNote("elementcalcs.24")} label="Minor d" dimension="length" value={values.minor} onChange={(value) => set('minor', value)} />
        <UnitField info={fieldNote("elementcalcs.25")} label="Fillet or groove radius" dimension="length" value={values.radius} onChange={(value) => set('radius', value)} />
        <UnitField info={fieldNote("elementcalcs.26")} label="Plate width" dimension="length" value={values.width} onChange={(value) => set('width', value)} />
        <UnitField info={fieldNote("elementcalcs.27")} label="Hole diameter" dimension="length" value={values.hole} onChange={(value) => set('hole', value)} />
        <UnitField info={fieldNote("elementcalcs.28")} label="Ellipse across the load" dimension="length" value={values.across} onChange={(value) => set('across', value)} />
        <UnitField info={fieldNote("elementcalcs.29")} label="Ellipse along the load" dimension="length" value={values.along} onChange={(value) => set('along', value)} />
        <UnitField info={fieldNote("elementcalcs.30")} label="Ultimate, for Kf" dimension="pressure" value={values.ultimate} onChange={(value) => set('ultimate', value)} />
        <UnitField info={fieldNote("elementcalcs.31")} label="Kf limit" dimension="dimensionless" value={values.limit} onChange={(value) => set('limit', value)} />
      </div>
    </CalculatorShell>
  )
}

function ShoulderSketch() {
  return (
    <svg viewBox="0 0 220 80" className="h-20 w-full text-ink" role="img" aria-label="Stepped shaft with a fillet between the large and small diameters">
      <path d="M10 20 H90 Q110 20 110 40 H200 V55 H110 Q110 70 90 70 H10 Z" fill="none" stroke="currentColor" strokeWidth="2" />
      <text x="30" y="16" fontSize="11" fill="currentColor">D</text>
      <text x="150" y="36" fontSize="11" fill="currentColor">d</text>
      <text x="96" y="16" fontSize="11" fill="currentColor">r</text>
    </svg>
  )
}

const WELD: Record<string, string> = {
  mode: 'fillet',
  force: '10 kN',
  leg: '6 mm',
  length: '100 mm',
  spacing: '60 mm',
  eccentricity: '50 mm',
  allowable: '90 MPa',
  width: '25 mm',
  overlap: '20 mm',
  adhesiveAllow: '5 MPa',
}

export function WeldCalc() {
  const { values, set } = useDraft('weld', WELD)
  const result = useMemo(
    () =>
      attempt(() => {
        const length = read(values, 'length', 'length', 'Length')
        const allowable = read(values, 'allowable', 'pressure', 'Weld allowable')
        const solve = values.solve ?? 'forward'
        let force = read(values, 'force', 'force', 'Force')
        let leg = read(values, 'leg', 'length', 'Leg')
        if (solve === 'leg') leg = filletLegForShear(force, length, allowable)
        if (solve === 'force') force = filletForceForShear(leg, length, allowable)
        const fillet = values.mode === 'bracket'
          ? bracketWeld({
              force,
              eccentricity: read(values, 'eccentricity', 'length', 'Eccentricity'),
              length,
              spacing: read(values, 'spacing', 'length', 'Spacing'),
              leg,
            })
          : null
        const line = filletShear(force, leg, length)
        const shear = fillet ? fillet.shear : line.shear
        const adhesive = adhesiveShear(force, read(values, 'width', 'length', 'Width'), read(values, 'overlap', 'length', 'Overlap'))
        const adhesiveAllow = read(values, 'adhesiveAllow', 'pressure', 'Adhesive allowable')
        const count = values.mode === 'bracket' ? 2 : 1
        const volume = filletVolume(leg, length, count)
        const ksi = values.electrode === 'E60' ? 60 : 70
        const electrode = electrodeAllowable(ksi * 6.894757293168361e6)
        const capacity = filletCapacity(leg, length, electrode, count)
        const groove = grooveStress(force, values.thickness?.trim() ? read(values, 'thickness', 'length', 'Thickness') : leg, length)
        const fatigue = weldFatigueShear(values.endurance?.trim() ? read(values, 'endurance', 'pressure', 'Endurance') : 65.4e6, 2.7)
        return { shear, allowable, throat: line.throat, adhesive, adhesiveAllow, fillet, volume, capacity, electrode, groove, fatigue, solve, force, leg }
      }),
    [values],
  )

  return (
    <CalculatorShell
      calculatorId="weld"
      kicker="Machine elements"
      title="Weld and adhesive"
      latex="a=0.707\,w"
      assumptions={[
        'Equal-leg fillet. Throat is 0.707 times the leg.',
        'The bracket is two vertical welds treated as lines. Primary and secondary shears are combined as a resultant.',
        '90 MPa is a screening shear allowable, not an AWS design value. Change it.',
        'Adhesive stress is the average shear. A short overlap can peel apart at a lower load.',
      ]}
      summary={result.ok ? `Weld shear ${(result.value.shear / 1e6).toFixed(2)} MPa.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <WeldSketch />
            {result.value.solve === 'leg' ? <Quantity label="Solved leg" value={result.value.leg} dimension="length" /> : null}
            {result.value.solve === 'force' ? <Quantity label="Solved force" value={result.value.force} dimension="force" /> : null}
            <Quantity label="Throat" value={result.value.throat} dimension="length" />
            <p className="border-b border-line py-2.5 text-sm">Weld metal <span className="num">{(result.value.volume * 1e9).toFixed(1)} mm³</span></p>
            <Quantity label="Weld shear" value={result.value.shear} dimension="pressure" />
            <Quantity label="E60/E70 capacity" value={result.value.capacity} dimension="force" note="0.30 FEXX on the throat, Shigley Table 9-6" />
            <Quantity label="Groove stress" value={result.value.groove.stress} dimension="pressure" note="Force over plate thickness times length" />
            <Quantity label="Fatigue allowable shear" value={result.value.fatigue} dimension="pressure" note="Se / 2.7, Shigley Table 9-5" />
            <LimitBadge
              tone={limitTone(result.value.allowable, result.value.shear)}
              word="Fillet"
              detail={`Shear against ${values.allowable}. Target is to stay at or under that allowable.`}
            />
            <Quantity label="Adhesive average shear" value={result.value.adhesive} dimension="pressure" />
            <LimitBadge
              tone={limitTone(result.value.adhesiveAllow, result.value.adhesive)}
              word="Adhesive"
              detail={`Average shear against ${values.adhesiveAllow}. Peel is not in this check.`}
            />
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField info={fieldNote("elementcalcs.32")} label="Solve for" value={values.solve ?? 'forward'} onChange={(value) => set('solve', value)}>
          <option value="forward">Shear, from the load and the leg</option>
          <option value="leg">Leg size, from the allowable shear</option>
          <option value="force">Force, from the allowable shear</option>
        </SelectField>
        <SelectField info={fieldNote("elementcalcs.33")} label="Weld model" value={values.mode} onChange={(value) => set('mode', value)}>
          <option value="fillet">Single fillet line</option>
          <option value="bracket">Two vertical welds</option>
        </SelectField>
        <UnitField info={fieldNote("elementcalcs.34")} label="Force" dimension="force" value={values.force} onChange={(value) => set('force', value)} />
        <UnitField info={fieldNote("elementcalcs.35")} label="Leg size" dimension="length" value={values.leg} onChange={(value) => set('leg', value)} />
        <UnitField info={fieldNote("elementcalcs.36")} label="Weld length" dimension="length" value={values.length} onChange={(value) => set('length', value)} />
        <UnitField info={fieldNote("elementcalcs.37")} label="Spacing" dimension="length" value={values.spacing} onChange={(value) => set('spacing', value)} />
        <UnitField info={fieldNote("elementcalcs.38")} label="Eccentricity" dimension="length" value={values.eccentricity} onChange={(value) => set('eccentricity', value)} />
        <UnitField info={fieldNote("elementcalcs.39")} label="Weld shear allowable" dimension="pressure" value={values.allowable} onChange={(value) => set('allowable', value)} />
        <UnitField info={fieldNote("elementcalcs.40")} label="Bond width" dimension="length" value={values.width} onChange={(value) => set('width', value)} />
        <UnitField info={fieldNote("elementcalcs.41")} label="Overlap" dimension="length" value={values.overlap} onChange={(value) => set('overlap', value)} />
        <UnitField info={fieldNote("elementcalcs.42")} label="Adhesive shear allowable" dimension="pressure" value={values.adhesiveAllow} onChange={(value) => set('adhesiveAllow', value)} />
        <SelectField info={fieldNote("elementcalcs.43")} label="Electrode" value={values.electrode ?? 'E70'} onChange={(value) => set('electrode', value)}>
          <option value="E60">E60xx</option>
          <option value="E70">E70xx</option>
        </SelectField>
        <UnitField info={fieldNote("elementcalcs.44")} label="Groove thickness" dimension="length" value={values.thickness ?? '8 mm'} onChange={(value) => set('thickness', value)} />
        <UnitField info={fieldNote("elementcalcs.45")} label="Weld endurance" dimension="pressure" value={values.endurance ?? '65.4 MPa'} onChange={(value) => set('endurance', value)} hint="Table 9-5 divides this by Kfs = 2.7." />
      </div>
    </CalculatorShell>
  )
}

function WeldSketch() {
  return (
    <svg viewBox="0 0 180 70" className="h-16 w-full text-ink" role="img" aria-label="Equal-leg fillet between a horizontal plate and a vertical plate">
      <path d="M10 50 H120 V15" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M70 50 L100 50 L70 20 Z" fill="currentColor" opacity="0.25" />
      <text x="108" y="40" fontSize="11" fill="currentColor">leg</text>
    </svg>
  )
}

const PATTERN: Record<string, string> = {
  spacingX: '60 mm',
  spacingY: '60 mm',
  forceX: '0 N',
  forceY: '4000 N',
  moment: '400 N m',
  allowable: '8 kN',
  nominal: '8 mm',
  pitch: '1.25 mm',
}

export function PatternCalc() {
  const { values, set } = useDraft('pattern', PATTERN)
  const result = useMemo(
    () =>
      attempt(() => {
        const sx = read(values, 'spacingX', 'length', 'Spacing X')
        const sy = read(values, 'spacingY', 'length', 'Spacing Y')
        const pattern = boltPattern(
          [
            { x: sx / 2, y: sy / 2 },
            { x: sx / 2, y: -sy / 2 },
            { x: -sx / 2, y: sy / 2 },
            { x: -sx / 2, y: -sy / 2 },
          ],
          read(values, 'forceX', 'force', 'Force X'),
          read(values, 'forceY', 'force', 'Force Y'),
          read(values, 'moment', 'torque', 'Moment'),
        )
        const drill = metricTapDrill(read(values, 'nominal', 'length', 'Nominal'), read(values, 'pitch', 'length', 'Pitch'))
        const allowable = read(values, 'allowable', 'force', 'Allowable')
        return { pattern, drill, allowable }
      }),
    [values],
  )

  return (
    <CalculatorShell
      calculatorId="pattern"
      kicker="Machine elements"
      title="Bolt pattern and tap drill"
      latex="F_i = F/n + Mr_i/\sum r^2"
      assumptions={[
        'Four bolts on a rectangle. The load is in the plane of the pattern.',
        'The tap drill is nominal minus pitch, then rounded to 0.1 mm.',
        'Thread engagement is on the bolt calculator, not here.',
      ]}
      summary={result.ok ? `Max bolt ${(result.value.pattern.max / 1000).toFixed(2)} kN. Drill ${(result.value.drill.shop * 1000).toFixed(1)} mm.` : ''}
      inputs={values}
      results={
        result.ok ? (
          <>
            <Quantity label="Max bolt force" value={result.value.pattern.max} dimension="force" />
            <Quantity label="Tap drill, exact" value={result.value.drill.exact} dimension="length" />
            <Quantity label="Tap drill, shop" value={result.value.drill.shop} dimension="length" />
            <LimitBadge
              tone={limitTone(result.value.allowable, result.value.pattern.max)}
              word="Pattern"
              detail={`Max bolt against ${values.allowable}. Target is to stay at or under that force.`}
            />
            <ul className="text-xs text-muted">
              {UNC_TAP_DRILLS.map((drill) => (
                <li key={drill.name}>{drill.name}: {drill.drillName} ({drill.drillIn} in)</li>
              ))}
            </ul>
          </>
        ) : (
          <Callout tone="warn">{result.error}</Callout>
        )
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <UnitField info={fieldNote("elementcalcs.46")} label="Spacing X" dimension="length" value={values.spacingX} onChange={(value) => set('spacingX', value)} />
        <UnitField info={fieldNote("elementcalcs.47")} label="Spacing Y" dimension="length" value={values.spacingY} onChange={(value) => set('spacingY', value)} />
        <UnitField info={fieldNote("elementcalcs.48")} label="Force X" dimension="force" value={values.forceX} onChange={(value) => set('forceX', value)} />
        <UnitField info={fieldNote("elementcalcs.49")} label="Force Y" dimension="force" value={values.forceY} onChange={(value) => set('forceY', value)} />
        <UnitField info={fieldNote("elementcalcs.50")} label="Moment" dimension="torque" value={values.moment} onChange={(value) => set('moment', value)} />
        <UnitField info={fieldNote("elementcalcs.51")} label="Allowable bolt force" dimension="force" value={values.allowable} onChange={(value) => set('allowable', value)} />
        <UnitField info={fieldNote("elementcalcs.52")} label="Thread nominal" dimension="length" value={values.nominal} onChange={(value) => set('nominal', value)} />
        <UnitField info={fieldNote("elementcalcs.53")} label="Pitch" dimension="length" value={values.pitch} onChange={(value) => set('pitch', value)} />
      </div>
    </CalculatorShell>
  )
}
