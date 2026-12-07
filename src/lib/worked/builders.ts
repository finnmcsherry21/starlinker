import { EQUATIONS } from '@/data/equations'
import { materialById, ultimatePa, yieldPa, youngPa } from '@/data/materials'
import type { CalculatorId } from '@/data/catalog'
import { GRAVITY } from '@/lib/constants'
import { openBelt, gearSet } from '@/lib/drives'
import { sdofFrequency } from '@/lib/dynamics'
import { MOTOR_CATALOG } from '@/lib/motorCatalog'
import { rankMotors } from '@/lib/motorRank'
import { sizeScrew, sizeShaft, type ShaftSizing } from '@/lib/motors'
import { extendForce } from '@/lib/pneumatics'
import { columnBuckling } from '@/lib/buckling'
import { beamAnalysis } from '@/lib/beams'
import { GRADES, NUT_FACTORS, THREADS, nominalMeters, tensileStressArea, threadEngagement, torqueFromPreload } from '@/lib/bolts'
import { compressionSpring } from '@/lib/springs'
import { axialStress, bendingStress, combinedStress, vonMisesPlane } from '@/lib/stress'
import { freeExpansion } from '@/lib/thermal'
import { parseToSi, type Dimension } from '@/lib/units'
import { ECCENTRIC_EXAMPLE } from '@/lib/joint/example'
import { jointFromFields } from '@/lib/joint/fromFields'
import { ratingLifeMillion, staticFactor } from '@/lib/machine/bearing'
import { screwCriticalRpm } from '@/lib/machine/ballscrew'
import { edgeCrackStressIntensity } from '@/lib/machine/fracture'
import { spurGear } from '@/lib/machine/gear'
import { isoFit } from '@/lib/machine/fits'
import { floatingFastenerTolerance, positionBonus } from '@/lib/machine/gdt'
import { locatingPins } from '@/lib/machine/locating'
import { holeTensionKt } from '@/lib/machine/concentration'
import { nioshLift } from '@/lib/machine/niosh'
import { boltPattern } from '@/lib/machine/pattern'
import { pressFit } from '@/lib/machine/pressfit'
import { shaftFatigue } from '@/lib/machine/shaft'
import { analyzeTrain, TRAIN_PRESETS } from '@/lib/machine/train'
import { filletShear } from '@/lib/machine/weld'
import { teePrying } from '@/lib/joint/prying'
import { bendAllowance, bendDeduction, flatFromOutside, minInsideRadius, outsideSetback, sheetMaterial } from '@/lib/machine/sheetmetal'
import {
  armTorque,
  cabinetRise,
  carrierFill,
  indexTorque,
  pipeDrop,
} from '@/lib/machine/plantExtra'
import { rectTube, robotMoment, screeningCli, smedSplit, twoLevelEffect, weibullReliability } from '@/lib/machine/qualityMore'
import {
  CHAINS,
  STRAND_FACTORS,
  chainPitches,
  chordalVariation,
  evenPitches,
  pitchDiameter,
  teethInMesh,
  timingProfile,
  vBeltTensions,
} from '@/lib/machine/beltchain'
import { sectionFromDraft, bendingAxis, SECTION_FIELDS } from '@/modules/calculators/sectionDraft'
import { add, div, exp, mul, n, neg, pow, sqrt, sub, type Expr } from '@/lib/worked/expr'
import { openReport, origin, type Draft, type ReportContext, type WorkedReport } from '@/lib/worked/report'

function si(values: Record<string, string>, key: string, dimension: Dimension, fallback: string): number {
  let raw = values[key]?.trim() ? values[key] : fallback
  if (dimension === 'frequency') raw = raw.replace(/\/\s*min\b/g, '*(1/60) Hz')
  if (dimension === 'time') raw = raw.replace(/\bmin\b/g, 'minute')
  return parseToSi(raw ?? fallback, dimension).si
}

function know(values: Record<string, string>, key: string): boolean {
  return values[`use:${key}`] !== 'no'
}

function put(draft: Draft, values: Record<string, string>, key: string, name: string, unit: string, example: string, known = true, source?: 'catalog' | 'preset' | 'solved') {
  const raw = values[key]?.trim() ? values[key] : example
  draft.field({
    name,
    value: raw,
    unit,
    known,
    source: source ?? origin(values, key, example, known),
  })
}

function finish(draft: Draft, titleNote: string) {
  if (!draft) return
  void titleNote
}

function rmsExpr(sized: ShaftSizing): Expr {
  const idle = Math.max(0, sized.cycleTime - (sized.profile.accelTime + sized.profile.coastTime + sized.profile.decelTime))
  return sqrt(div(
    add(
      mul(pow(n(sized.torqueAccel, 'N·m'), 2), n(sized.profile.accelTime, 's')),
      mul(pow(n(sized.torqueCoast, 'N·m'), 2), n(sized.profile.coastTime, 's')),
      mul(pow(n(sized.torqueDecel, 'N·m'), 2), n(sized.profile.decelTime, 's')),
      mul(pow(n(sized.holdTorque, 'N·m'), 2), n(idle, 's')),
    ),
    n(sized.cycleTime, 's'),
  ))
}

export function orientalMotorReport(ctx: ReportContext = {}): WorkedReport {
  const omega = (1200 * 2 * Math.PI) / 60
  const alpha = omega / 0.1
  const sized = sizeShaft({
    profile: { triangular: false, clamped: false, accelTime: 0.1, coastTime: 1.9, decelTime: 0.1, peakVelocity: 1, acceleration: 1 },
    cycleTime: 2.5,
    inertia: 0.72 / alpha,
    loadTorque: 0.13,
    holdTorque: 0,
    shaftSpeed: omega,
    shaftAccel: alpha,
  })
  const draft = openReport({
    calculatorId: 'motor',
    title: 'Motor RMS, Oriental Motor example',
    assumptions: ['Trapezoid on the motor shaft. Accel torque 0.72 N·m is Jα, published separately from the 0.13 N·m load.', 'Dwell holds zero torque. Efficiency is already inside the published shaft torques.'],
    references: ['Johann Tang, Motor Sizing Basics Part 3, Oriental Motor, 27 February 2020. Peak 0.85 N·m, RMS 0.24 N·m.'],
  }, ctx)
  draft.field({ name: 'Load torque', value: '0.13 N·m', unit: 'N·m', source: 'catalog', known: true })
  draft.field({ name: 'Accel torque', value: '0.72 N·m', unit: 'N·m', source: 'catalog', known: true })
  draft.field({ name: 'Times', value: '0.1 / 1.9 / 0.1 s in a 2.5 s cycle', unit: 's', source: 'catalog', known: true })
  draft.step({
    symbol: 'T_a',
    name: 'Accel torque',
    latex: String.raw`T_a=T_L+J\alpha`,
    expr: add(n(0.13, 'N·m'), n(0.72, 'N·m')),
    unit: 'N·m',
    matches: sized.torqueAccel,
  })
  draft.step({
    symbol: 'T_d',
    name: 'Decel torque',
    latex: String.raw`T_d=T_L-J\alpha`,
    expr: sub(n(0.13, 'N·m'), n(0.72, 'N·m')),
    unit: 'N·m',
    matches: sized.torqueDecel,
  })
  draft.step({
    symbol: 'T_{rms}',
    name: 'RMS torque',
    latex: String.raw`T_{rms}=\sqrt{(T_a^2 t_a+T_c^2 t_c+T_d^2 t_d)/t}`,
    expr: rmsExpr(sized),
    unit: 'N·m',
    highlight: true,
    matches: sized.torqueRms,
    intermediates: ['Coast torque stays at the 0.13 N·m load. The idle part of the 2.5 s cycle is zero.'],
  })
  draft.check({ name: 'Peak versus the published 0.85 N·m', margin: 0.85 / sized.torquePeak, criterion: 'Oriental Motor peak 0.85 N·m', pass: Math.abs(sized.torquePeak - 0.85) < 0.01 })
  draft.rationale(`Accel is 0.13 + 0.72 = 0.85 N·m, which is the published peak. RMS keeps the coast at 0.13 N·m for 1.9 s, so the cycle root-mean-square is about 0.24 N·m. A smaller motor that misses 0.85 N·m peak is not the selection.`)
  return draft.finish()
}

function beam(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const merged = { ...SECTION_FIELDS, shape: 'extrusion', extrusionId: '8020-1010', case: 'cantilever-point', length: '20 in', load: '50 lbf', materialId: 'al-6063-t6', sf: '2', limit: '500', ...values }
  const draft = openReport({
    calculatorId: 'beam',
    title: 'Beam deflection and stress',
    assumptions: ['Euler-Bernoulli. Shear deflection is omitted. Self-weight is not added.'],
    references: ['Hibbeler / Gere cantilever, point load at the free end: δ = P L³ / (3 E I), M = P L.'],
  }, ctx)
  put(draft, merged, 'length', 'Length', 'in', '20 in')
  put(draft, merged, 'load', 'Point load', 'lbf', '50 lbf')
  put(draft, merged, 'materialId', 'Material', 'n/a', 'al-6063-t6', true, 'catalog')
  const section = sectionFromDraft(merged)
  const axis = bendingAxis(section, 'x')
  const material = materialById(merged.materialId)
  if (!material) throw new Error('Pick a material.')
  const modulus = youngPa(material)
  const length = si(merged, 'length', 'length', '20 in')
  const load = si(merged, 'load', 'force', '50 lbf')
  const analysis = beamAnalysis({ caseId: 'cantilever-point', length, load, flexuralRigidity: modulus * axis.inertia })
  const stress = bendingStress(analysis.momentMax, axis.fiber, axis.inertia)
  draft.step({ symbol: 'M', name: 'Root moment', latex: String.raw`M=PL`, expr: mul(n(load, 'N'), n(length, 'm')), unit: 'N·m', matches: analysis.momentMax })
  draft.step({
    symbol: '\\delta',
    name: 'Tip deflection',
    latex: String.raw`\delta=PL^3/(3EI)`,
    expr: div(mul(n(load, 'N'), pow(n(length, 'm'), 3)), mul(n(3, '1'), n(modulus, 'Pa'), n(axis.inertia, 'm^4'))),
    unit: 'm',
    highlight: true,
    matches: analysis.deflectionMax,
  })
  draft.step({ symbol: '\\sigma', name: 'Bending stress', latex: String.raw`\sigma=Mc/I`, expr: div(mul(n(analysis.momentMax, 'N·m'), n(axis.fiber, 'm')), n(axis.inertia, 'm^4')), unit: 'Pa', matches: stress })
  const strength = yieldPa(material)
  if (strength) draft.check({ name: 'Bending versus yield', margin: strength / stress, criterion: `${material.name} yield`, pass: strength / stress >= 1 })
  return draft.finish()
}

function section(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const merged = { ...SECTION_FIELDS, ...values }
  const props = sectionFromDraft(merged)
  const draft = openReport({
    calculatorId: 'section',
    title: 'Section properties',
    assumptions: ['Sharp corners. A filleted extrusion is slightly less stiff than this rectangle model.'],
    references: ['Area moment of a rectangle: I = b h³ / 12 about the centroid.'],
  }, ctx)
  put(draft, merged, 'shape', 'Shape', 'n/a', 'rectangle', true, 'catalog')
  const width = props.shape === 'rectangle' ? si(merged, 'rectW', 'length', '1 in') : Math.sqrt(props.area)
  const height = props.shape === 'rectangle' ? si(merged, 'rectH', 'length', '2 in') : width
  if (props.shape === 'rectangle') {
    draft.step({
      symbol: 'I_x',
      name: 'Second moment',
      latex: String.raw`I=bh^3/12`,
      expr: div(mul(n(width, 'm'), pow(n(height, 'm'), 3)), n(12, '1')),
      unit: 'm^4',
      highlight: true,
      matches: props.ix,
    })
  } else {
    draft.step({ symbol: 'A', name: 'Area', latex: 'A', expr: n(props.area, 'm^2'), unit: 'm^2', highlight: true, matches: props.area })
  }
  return draft.finish()
}

function stress(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const merged = { ...SECTION_FIELDS, shape: 'round', dia: '0.75 in', materialId: 'steel-1018-cd', axial: '0 lbf', momentX: '800 lbf in', momentY: '0 lbf in', torque: '600 lbf in', shear: '0 lbf', ...values }
  const sectionProps = sectionFromDraft(merged)
  const axial = si(merged, 'axial', 'force', '0 lbf')
  const momentX = si(merged, 'momentX', 'torque', '800 lbf in')
  const torque = si(merged, 'torque', 'torque', '600 lbf in')
  const result = combinedStress({ section: sectionProps, axial, momentX, momentY: 0, torque, shear: 0, shearFactor: null })
  const draft = openReport({
    calculatorId: 'stress',
    title: 'Combined stress',
    assumptions: ['Outer-fiber von Mises. Transverse shear is not added at that fiber.'],
    references: ['Distortion energy: σ′ = sqrt(σ² + 3 τ²).'],
  }, ctx)
  put(draft, merged, 'momentX', 'Bending moment', 'lbf·in', '800 lbf in')
  put(draft, merged, 'torque', 'Torque', 'lbf·in', '600 lbf in')
  const von = result.vonMises ?? 0
  draft.step({
    symbol: "\\sigma'",
    name: 'von Mises stress',
    latex: String.raw`\sigma'=\sqrt{\sigma^2+3\tau^2}`,
    expr: sqrt(add(pow(n(result.normalExtreme, 'Pa'), 2), mul(n(3, '1'), pow(n(result.torsionShear ?? 0, 'Pa'), 2)))),
    unit: 'Pa',
    highlight: true,
    matches: von,
    intermediates: [`Normal stress ${result.normalExtreme.toExponential(3)} Pa. Torsion shear ${(result.torsionShear ?? 0).toExponential(3)} Pa.`],
  })
  const material = materialById(merged.materialId)
  const strength = material ? yieldPa(material) : null
  if (strength && von > 0) draft.check({ name: 'von Mises versus yield', margin: strength / von, criterion: 'yield', pass: strength / von >= si(merged, 'sf', 'dimensionless', '2') })
  void vonMisesPlane
  return draft.finish()
}

function buckling(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const merged = { ...SECTION_FIELDS, shape: 'round', dia: '0.5 in', materialId: 'steel-1018-cd', length: '24 in', load: '500 lbf', k: '1', ...values }
  const sectionProps = sectionFromDraft(merged)
  const material = materialById(merged.materialId)
  if (!material) throw new Error('Pick a material.')
  const modulus = youngPa(material)
  const length = si(merged, 'length', 'length', '24 in')
  const k = si(merged, 'k', 'dimensionless', '1')
  const applied = si(merged, 'load', 'force', '500 lbf')
  const yieldStrength = yieldPa(material)
  const column = columnBuckling({ modulus, inertia: sectionProps.ix, area: sectionProps.area, length, kFactor: k, applied, yieldStrength })
  const draft = openReport({
    calculatorId: 'buckling',
    title: 'Column buckling',
    assumptions: ['Euler when slender, Johnson when short, using the yield on the material card.'],
    references: ['Euler: Pcr = π² E I / (K L)².'],
  }, ctx)
  put(draft, merged, 'length', 'Length', 'in', '24 in')
  put(draft, merged, 'k', 'End factor K', '1', '1')
  const effective = k * length
  draft.step({
    symbol: 'P_{cr}',
    name: 'Euler load',
    latex: String.raw`P_{cr}=\pi^2 EI/(KL)^2`,
    expr: div(mul(pow(n(Math.PI, '1'), 2), n(modulus, 'Pa'), n(sectionProps.ix, 'm^4')), pow(n(effective, 'm'), 2)),
    unit: 'N',
    matches: column.eulerLoad,
  })
  draft.step({
    symbol: 'P',
    name: 'Governing critical load',
    latex: String.raw`P=\sigma_{cr} A`,
    expr: mul(n(column.criticalStress, 'Pa'), n(sectionProps.area, 'm^2')),
    unit: 'N',
    highlight: true,
    matches: column.criticalLoad,
    intermediates: [`Governing curve: ${column.governing}.`],
  })
  draft.check({ name: 'Applied load versus critical', margin: column.safetyFactor, criterion: 'critical load / applied', pass: column.safetyFactor >= 1 })
  return draft.finish()
}

function thermal(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const merged = { length: '400 mm', delta: '25 K', material1: 'al-6061-t6', ...values }
  const material = materialById(merged.material1)
  if (!material) throw new Error('Pick a material.')
  const length = si(merged, 'length', 'length', '400 mm')
  const delta = si(merged, 'delta', 'deltaTemp', '25 K')
  const growth = freeExpansion(material.ctePerK, length, delta)
  const draft = openReport({
    calculatorId: 'thermal',
    title: 'Thermal expansion',
    assumptions: ['Free growth of the first material. A locked pair shares the strain and is a different mode on the page.'],
    references: ['δ = α L ΔT.'],
  }, ctx)
  put(draft, merged, 'length', 'Length', 'mm', '400 mm')
  put(draft, merged, 'delta', 'Temperature change', 'K', '25 K')
  put(draft, merged, 'material1', 'Material', 'n/a', 'al-6061-t6', true, 'catalog')
  draft.step({
    symbol: '\\delta',
    name: 'Free expansion',
    latex: String.raw`\delta=\alpha L \Delta T`,
    expr: mul(n(material.ctePerK, '1/K'), n(length, 'm'), n(delta, 'K')),
    unit: 'm',
    highlight: true,
    matches: growth,
  })
  return draft.finish()
}

function bolts(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const merged = { thread: 'm8', grade: '10.9', mode: 'target', percent: '75%', torque: '25 N m', k: '0.2', engagement: '16 mm', member: 'al-6061-t6', policy: 'reusable', ...values }
  const thread = THREADS.find((entry) => entry.id === merged.thread) ?? THREADS[0]
  const grade = GRADES.find((entry) => entry.id === merged.grade) ?? GRADES[0]
  if (!thread || !grade) throw new Error('Pick a thread and a grade.')
  const diameter = nominalMeters(thread)
  const area = tensileStressArea(thread)
  const proof = grade.proof(diameter)
  const fraction = si(merged, 'percent', 'dimensionless', '75%')
  const k = si(merged, 'k', 'dimensionless', '0.2')
  const preload = fraction * proof * area
  const torque = torqueFromPreload(preload, k, diameter)
  const member = materialById(merged.member)
  const draft = openReport({
    calculatorId: 'bolts',
    title: 'Bolt torque',
    assumptions: ['K is a nut factor, not a friction coefficient. Reusable preload is 75% of proof.', 'Thread shear area is 0.5 π d Le.'],
    references: ['Shigley, T = K F d. Typical dry-steel K is 0.20.'],
  }, ctx)
  put(draft, merged, 'thread', 'Thread', 'n/a', 'm8', true, 'catalog')
  put(draft, merged, 'grade', 'Grade', 'n/a', '10.9', true, 'catalog')
  put(draft, merged, 'percent', 'Preload fraction', '1', '75%')
  put(draft, merged, 'k', 'Nut factor K', '1', '0.2')
  draft.step({
    symbol: 'F_i',
    name: 'Preload',
    latex: String.raw`F_i=(\%\,proof)\,S_p A_t`,
    expr: mul(n(fraction, '1'), n(proof, 'Pa'), n(area, 'm^2')),
    unit: 'N',
    matches: preload,
  })
  draft.step({
    symbol: 'T',
    name: 'Installation torque',
    latex: String.raw`T=KF_i d`,
    expr: mul(n(k, '1'), n(preload, 'N'), n(diameter, 'm')),
    unit: 'N·m',
    highlight: true,
    matches: torque,
  })
  if (member && yieldPa(member) && ultimatePa(member)) {
    const strip = threadEngagement({
      diameter,
      length: si(merged, 'engagement', 'length', '16 mm'),
      tensileArea: area,
      boltUltimate: grade.ultimate(diameter),
      memberYield: yieldPa(member) ?? 0,
      memberUltimate: ultimatePa(member) ?? 0,
      preload,
    })
    draft.check({ name: 'Engagement versus the length that develops the bolt', margin: si(merged, 'engagement', 'length', '16 mm') / strip.lengthToDevelopBolt, criterion: 'engagement / length to develop ultimate', pass: si(merged, 'engagement', 'length', '16 mm') >= strip.lengthToDevelopBolt })
  }
  draft.check({ name: 'Preload versus proof', margin: (proof * area) / preload, criterion: 'proof load / preload', pass: preload <= proof * area })
  const smaller = NUT_FACTORS.find((row) => row.id === 'oil')
  draft.compare({
    chosen: `${thread.label} ${grade.label} at ${(fraction * 100).toFixed(0)}% of proof`,
    runnerUp: smaller ? `Same bolt with ${smaller.label} (K ${smaller.k}) would install at a different torque for the same preload.` : 'The next K in the table.',
    smaller: 'One size down cuts the tensile area and the proof load. This size is the one whose proof covers the preload fraction you asked for.',
    why: `Torque follows T = K F d with K = ${k}. The preload is the fraction of proof you set, so a lower K is not a stronger joint. It is a different wrench setting.`,
  })
  if (merged.mode === 'torque') {
    draft.rearranged(String.raw`F_i = T / (K d)`)
  }
  return draft.finish()
}

function joint(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const merged = { ...ECCENTRIC_EXAMPLE, ...values }
  const result = jointFromFields(merged)
  const bolt = result.bolts.find((entry) => entry.critical) ?? result.bolts[0]
  const draft = openReport({
    calculatorId: 'joint',
    title: 'Bolted joint',
    assumptions: ['Member and bolt springs in series. The load factor C is kb / (kb + km).', 'Margins use the Shigley / VDI-style checks already on this page. This report shows the stiffness split and the governing factor.'],
    references: ['Shigley joint stiffness. C = kb / (kb + km).'],
  }, ctx)
  draft.field({ name: 'Pattern', value: merged.name || 'Eccentric example', unit: 'n/a', source: 'preset', known: true })
  draft.step({
    symbol: 'C',
    name: 'Joint factor',
    latex: String.raw`C=k_b/(k_b+k_m)`,
    expr: div(n(result.kb, 'N/m'), add(n(result.kb, 'N/m'), n(result.km, 'N/m'))),
    unit: '1',
    matches: result.c,
  })
  const factor = bolt ? Math.min(bolt.yieldFactor, bolt.separationFactor) : 1
  draft.step({
    symbol: 'n',
    name: 'Governing factor on the critical bolt',
    latex: String.raw`n=\min(n_y, n_{sep})`,
    expr: n(factor, '1'),
    unit: '1',
    highlight: true,
    matches: factor,
    intermediates: bolt ? [`Bolt ${bolt.id}. Yield factor ${bolt.yieldFactor.toFixed(3)}. Separation factor ${bolt.separationFactor.toFixed(3)}.`] : [],
  })
  if (bolt) {
    draft.check({ name: 'Yield', margin: bolt.yieldFactor, criterion: 'yield factor ≥ 1', pass: bolt.yieldFactor >= 1 })
    draft.check({ name: 'Separation', margin: bolt.separationFactor, criterion: 'separation factor ≥ 1', pass: bolt.separationFactor >= 1 })
  }
  if (values['use:tee'] === 'yes') {
    const boltTension = si(values, 'teeBoltTension', 'force', '40.2 kip')
    const ultimate = si(values, 'teeFu', 'pressure', '58 ksi')
    const pitch = si(values, 'teePitch', 'length', '2.90 in')
    const phi = si(values, 'teePhi', 'dimensionless', '0.90')
    const prying = teePrying({
      edge: si(values, 'teeEdge', 'length', '1.43 in'),
      stem: si(values, 'teeStem', 'length', '3.26 in'),
      boltDiameter: si(values, 'teeBolt', 'length', '0.875 in'),
      holeDiameter: si(values, 'teeHole', 'length', '0.9375 in'),
      pitch,
      thickness: si(values, 'teeThick', 'length', '0.625 in'),
      ultimate,
      boltTension,
      phi,
    })
    draft.step({
      symbol: 't_c',
      name: 'Thickness with no prying',
      latex: String.raw`t_c=\sqrt{4 B_c b'/(\phi p F_u)}`,
      expr: sqrt(div(mul(n(4, '1'), n(boltTension, 'N'), n(prying.stemPrime, 'm')), mul(n(phi, '1'), n(pitch, 'm'), n(ultimate, 'Pa')))),
      unit: 'm',
      matches: prying.criticalThickness,
      intermediates: [`a′ ${(prying.edgePrime * 1000).toFixed(2)} mm. b′ ${(prying.stemPrime * 1000).toFixed(2)} mm. ρ ${prying.rho.toFixed(3)}. δ ${prying.delta.toFixed(3)}.`],
    })
    draft.step({
      symbol: 'T_c',
      name: 'Available tension with prying',
      latex: String.raw`T_c=B_c Q`,
      expr: mul(n(boltTension, 'N'), n(prying.q, '1')),
      unit: 'N',
      highlight: true,
      matches: prying.available,
      intermediates: [`α′ ${prying.alpha.toFixed(3)}. Q ${prying.q.toFixed(3)}. Prying force at that limit ${(prying.prying / 1000).toFixed(2)} kN. A slip-critical joint still uses the friction check; prying does not add shear.`],
    })
  }
  return draft.finish()
}

function spring(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const merged = { wire: '2 mm', diameter: '16 mm', coils: '10', modulus: '79 GPa', force: '40 N', allowable: '700 MPa', ...values }
  const wire = si(merged, 'wire', 'length', '2 mm')
  const diameter = si(merged, 'diameter', 'length', '16 mm')
  const coils = si(merged, 'coils', 'dimensionless', '10')
  const modulus = si(merged, 'modulus', 'pressure', '79 GPa')
  const force = si(merged, 'force', 'force', '40 N')
  const result = compressionSpring({ shearModulus: modulus, wire, meanDiameter: diameter, activeCoils: coils, force, allowableShear: si(merged, 'allowable', 'pressure', '700 MPa') })
  const draft = openReport({
    calculatorId: 'spring',
    title: 'Compression spring',
    assumptions: ['Static compression. Wahl corrects the shear. No fatigue.'],
    references: ['k = G d⁴ / (8 D³ Na). Wahl factor from the spring index.'],
  }, ctx)
  put(draft, merged, 'wire', 'Wire', 'mm', '2 mm')
  put(draft, merged, 'diameter', 'Mean diameter', 'mm', '16 mm')
  put(draft, merged, 'coils', 'Active coils', '1', '10')
  draft.step({
    symbol: 'k',
    name: 'Spring rate',
    latex: String.raw`k=Gd^4/(8D^3 N_a)`,
    expr: div(mul(n(modulus, 'Pa'), pow(n(wire, 'm'), 4)), mul(n(8, '1'), pow(n(diameter, 'm'), 3), n(coils, '1'))),
    unit: 'N/m',
    highlight: true,
    matches: result.rate,
  })
  if (result.safetyFactor != null) draft.check({ name: 'Shear versus allowable', margin: result.safetyFactor, criterion: 'allowable shear / Wahl shear', pass: result.safetyFactor >= 1 })
  return draft.finish()
}

function pneumatic(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const merged = { pressure: '80 psi', bore: '50 mm', efficiency: '0.85', required: '150 lbf', sf: '1.25', ...values }
  const pressure = si(merged, 'pressure', 'pressure', '80 psi')
  const bore = si(merged, 'bore', 'length', '50 mm')
  const efficiency = si(merged, 'efficiency', 'dimensionless', '0.85')
  const force = extendForce(pressure, bore, efficiency)
  const required = si(merged, 'required', 'force', '150 lbf') * si(merged, 'sf', 'dimensionless', '1.25')
  const draft = openReport({
    calculatorId: 'pneumatic',
    title: 'Pneumatic cylinder',
    assumptions: ['Extend force is gauge pressure times the full piston area, times a seal efficiency.'],
    references: ['F = P (π d² / 4) η. ISO 15552 bores are the catalog step on the page.'],
  }, ctx)
  put(draft, merged, 'pressure', 'Pressure', 'psi', '80 psi')
  put(draft, merged, 'bore', 'Bore', 'mm', '50 mm')
  put(draft, merged, 'efficiency', 'Efficiency', '1', '0.85')
  draft.step({
    symbol: 'F',
    name: 'Extend force',
    latex: String.raw`F=P(\pi d^2/4)\eta`,
    expr: mul(n(pressure, 'Pa'), div(mul(n(Math.PI, '1'), pow(n(bore, 'm'), 2)), n(4, '1')), n(efficiency, '1')),
    unit: 'N',
    highlight: true,
    matches: force,
  })
  draft.check({ name: 'Extend force versus required × safety factor', margin: force / required, criterion: 'required force times the safety factor', pass: force >= required })
  return draft.finish()
}

function motor(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const merged = {
    distance: '150 mm', move: '0.6 s', accel: '0.15 s', cycle: '1.2 s', mass: '20 kg', force: '100 N', lead: '10 mm',
    efficiency: '0.9', screwDiameter: '16 mm', screwLength: '500 mm', density: '7800 kg/m^3', extra: '0 kg m^2', sf: '1.5',
    inertiaTarget: '10', motorJ: '1e-4 kg m^2', ...values,
  }
  const distance = si(merged, 'distance', 'length', '150 mm')
  const move = si(merged, 'move', 'time', '0.6 s')
  const accel = si(merged, 'accel', 'time', '0.15 s')
  const cycle = si(merged, 'cycle', 'time', '1.2 s')
  const mass = si(merged, 'mass', 'mass', '20 kg')
  const force = si(merged, 'force', 'force', '100 N')
  const lead = si(merged, 'lead', 'length', '10 mm')
  const efficiency = si(merged, 'efficiency', 'dimensionless', '0.9')
  const sized = sizeScrew({
    motion: { distance, moveTime: move, accelTime: accel },
    cycleTime: cycle,
    mass,
    processForce: force,
    vertical: false,
    lead,
    efficiency,
    screwDiameter: si(merged, 'screwDiameter', 'length', '16 mm'),
    screwLength: si(merged, 'screwLength', 'length', '500 mm'),
    screwDensity: si(merged, 'density', 'density', '7800 kg/m^3'),
    extraInertia: know(merged, 'extra') ? si(merged, 'extra', 'massMoment', '0 kg m^2') : 0,
  })
  const draft = openReport({
    calculatorId: 'motor',
    title: 'Motor sizing',
    assumptions: ['Horizontal screw. Reflected inertia is m (lead / 2π)². RMS includes the dwell.', 'Prices in the comparison are the catalog snapshot dated 27 Nov 2026.'],
    references: ['Johann Tang, Motor Sizing Basics Part 3, Oriental Motor, 27 Feb 2020, for the RMS definition.', 'Catalog prices as of 27 Nov 2026.'],
  }, ctx)
  put(draft, merged, 'distance', 'Move', 'mm', '150 mm')
  put(draft, merged, 'mass', 'Mass', 'kg', '20 kg')
  put(draft, merged, 'lead', 'Lead', 'mm', '10 mm')
  put(draft, merged, 'force', 'Process force', 'N', '100 N', true)
  draft.step({
    symbol: 'J',
    name: 'Reflected inertia',
    latex: String.raw`J=m(\ell/2\pi)^2`,
    expr: mul(n(mass, 'kg'), pow(div(n(lead, 'm'), mul(n(2, '1'), n(Math.PI, '1'))), 2)),
    unit: 'kg·m²',
    matches: sized.reflectedInertia,
  })
  draft.step({
    symbol: 'T_{rms}',
    name: 'RMS torque',
    latex: String.raw`T_{rms}=\sqrt{\sum T^2 \Delta t / t}`,
    expr: rmsExpr(sized),
    unit: 'N·m',
    highlight: true,
    matches: sized.torqueRms,
  })
  const demand = {
    torquePeakNm: sized.torquePeak,
    torqueRmsNm: sized.torqueRms,
    speedRpm: (Math.abs(sized.shaftSpeed) * 60) / (2 * Math.PI),
    speedRmsRpm: (Math.abs(sized.shaftSpeed) * 60) / (2 * Math.PI) * 0.7,
    inertiaKgM2: sized.inertia,
    inertiaRatioTarget: si(merged, 'inertiaTarget', 'dimensionless', '10'),
    margin: si(merged, 'sf', 'dimensionless', '1.5'),
  }
  const ranked = rankMotors(demand, MOTOR_CATALOG, 'value')
  const chosen = ranked.find((row) => row.pass)
  const runner = ranked.filter((row) => row.pass)[1]
  const smaller = ranked.find((row) => !row.pass)
  if (chosen) {
    draft.compare({
      chosen: `${chosen.motor.vendor} ${chosen.motor.model}`,
      runnerUp: runner ? `${runner.motor.vendor} ${runner.motor.model}` : 'No second motor clears the move.',
      smaller: smaller ? `${smaller.motor.vendor} ${smaller.motor.model} does not clear peak or RMS.` : 'Every listed motor clears this move.',
      why: `${chosen.motor.model} is the best-value motor that clears peak ${sized.torquePeak.toFixed(3)} N·m and RMS ${sized.torqueRms.toFixed(3)} N·m. The sort is 0.45 price, 0.30 efficiency, 0.25 fit, and a miss never leads.`,
    })
  }
  draft.check({ name: 'RMS torque is below peak', margin: sized.torquePeak / Math.max(sized.torqueRms, 1e-9), criterion: 'peak / RMS ≥ 1', pass: sized.torquePeak + 1e-9 >= sized.torqueRms })
  return draft.finish()
}

function equation(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const equationCard = EQUATIONS.find((entry) => entry.id === (values.equationId || 'axial-stress')) ?? EQUATIONS[0]
  const generic = equationCard?.generic
  const draft = openReport({
    calculatorId: 'equation',
    title: equationCard?.title ?? 'Formula',
    assumptions: equationCard?.assumptions ?? ['Linear elastic.'],
    references: [equationCard?.title ?? 'Equation card'],
  }, ctx)
  if (!generic || !equationCard) {
    draft.step({ symbol: 'y', name: 'Result', latex: 'y', expr: n(0, '1'), unit: '1', highlight: true })
    return draft.finish()
  }
  const inputs: Record<string, number> = {}
  for (const field of generic.inputs) {
    inputs[field.id] = si(values, field.id, field.dimension, field.defaultValue)
    put(draft, values, field.id, field.name, field.dimension, field.defaultValue)
  }
  const outputs = generic.solve(inputs)
  const primary = generic.outputs[0]
  const value = primary ? outputs[primary.id] ?? 0 : 0
  if (equationCard.id === 'axial-stress') {
    draft.step({
      symbol: '\\sigma',
      name: 'Axial stress',
      latex: equationCard.latex,
      expr: div(n(inputs.force, 'N'), n(inputs.area, 'm^2')),
      unit: 'Pa',
      highlight: true,
      matches: axialStress(inputs.force, inputs.area),
    })
  } else {
    draft.step({
      symbol: primary?.symbol || 'y',
      name: primary?.name || 'Result',
      latex: equationCard.latex,
      expr: n(value, '1'),
      unit: primary?.dimension || '1',
      highlight: true,
      matches: value,
      intermediates: generic.inputs.map((field) => `${field.symbol} = ${inputs[field.id]} (${field.dimension})`),
    })
  }
  return draft.finish()
}

function bearing(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const dynamic = si(values, 'dynamic', 'force', '10 kN')
  const load = si(values, 'load', 'force', '2 kN')
  const life = ratingLifeMillion(dynamic, load, 3)
  const fs = staticFactor(si(values, 'staticRating', 'force', '8 kN'), si(values, 'staticLoad', 'force', '2 kN'))
  const draft = openReport({
    calculatorId: 'bearing',
    title: 'Bearing life',
    assumptions: ['Ball bearing exponent 10/3 is not used here unless the page is set to roller. The example is a ball, exponent 3.', 'ISO 281 L10. The part number stays at SKF or the maker.'],
    references: ['ISO 281. L10 (million revolutions) = (C/P)^p.'],
  }, ctx)
  put(draft, values, 'dynamic', 'Dynamic rating C', 'kN', '10 kN', true, 'catalog')
  put(draft, values, 'load', 'Equivalent load P', 'kN', '2 kN')
  draft.step({
    symbol: 'L_{10}',
    name: 'Rating life',
    latex: String.raw`L_{10}=(C/P)^3`,
    expr: pow(div(n(dynamic, 'N'), n(load, 'N')), 3),
    unit: 'million rev',
    highlight: true,
    matches: life,
  })
  draft.check({ name: 'Static factor', margin: fs, criterion: 'C0 / P0', pass: fs >= si(values, 'staticTarget', 'dimensionless', '2') })
  return draft.finish()
}

function ballscrew(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const diameter = si(values, 'diameter', 'length', '20 mm')
  const span = si(values, 'span', 'length', '1000 mm')
  const speed = screwCriticalRpm(diameter, span, 'fixed-supported')
  const draft = openReport({
    calculatorId: 'ballscrew',
    title: 'Ballscrew speed',
    assumptions: ['THK λ2 already includes the 0.8 factor. Do not apply it again.', 'Fixed-supported λ2 is 15.1. Diameter and span are millimetres inside the catalog equation.'],
    references: ['THK permissible speed N = λ2 · d / L² · 10^7, d and L in millimetres, N in rpm.'],
  }, ctx)
  put(draft, values, 'diameter', 'Root diameter', 'mm', '20 mm')
  put(draft, values, 'span', 'Span', 'mm', '1000 mm')
  const dMm = diameter * 1000
  const lMm = span * 1000
  draft.step({
    symbol: 'N',
    name: 'Permissible speed',
    latex: String.raw`N=\lambda_2 d / L^2 \times 10^7`,
    expr: div(mul(n(15.1, '1'), n(dMm, 'mm'), n(1e7, '1')), pow(n(lMm, 'mm'), 2)),
    unit: 'rpm',
    highlight: true,
    matches: speed.permissibleRpm,
  })
  const demand = si(values, 'demand', 'angularVelocity', '1500 rpm')
  const demandRpm = (demand * 60) / (2 * Math.PI)
  draft.check({ name: 'Demand versus permissible speed', margin: speed.permissibleRpm / demandRpm, criterion: 'permissible rpm / demanded rpm', pass: speed.permissibleRpm >= demandRpm })
  return draft.finish()
}

function drive(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const center = si(values, 'center', 'length', '500 mm')
  const driver = si(values, 'driver', 'length', '40 mm')
  const driven = si(values, 'driven', 'length', '100 mm')
  const belt = openBelt(center, driver, driven)
  const power = si(values, 'power', 'power', '200 W')
  const service = si(values, 'service', 'dimensionless', '1.4')
  const rating = si(values, 'rating', 'power', '400 W')
  const draft = openReport({
    calculatorId: 'drive',
    title: 'Belt and gear check',
    assumptions: ['Open belt. The catalog rating is a number you type, not a table copied from a handbook.'],
    references: ['Open-belt length L = 2C + π(D+d)/2 + (D−d)²/(4C).'],
  }, ctx)
  put(draft, values, 'center', 'Center', 'mm', '500 mm')
  put(draft, values, 'driver', 'Driver diameter', 'mm', '40 mm')
  put(draft, values, 'driven', 'Driven diameter', 'mm', '100 mm')
  draft.step({
    symbol: 'L',
    name: 'Belt length',
    latex: String.raw`L=2C+\pi(D+d)/2+(D-d)^2/(4C)`,
    expr: add(
      mul(n(2, '1'), n(center, 'm')),
      div(mul(n(Math.PI, '1'), add(n(driven, 'm'), n(driver, 'm'))), n(2, '1')),
      div(pow(sub(n(driven, 'm'), n(driver, 'm')), 2), mul(n(4, '1'), n(center, 'm'))),
    ),
    unit: 'm',
    highlight: true,
    matches: belt.length,
  })
  const design = power * service
  draft.check({ name: 'Design power versus the rating you entered', margin: rating / design, criterion: 'catalog rating / (power × service)', pass: rating >= design })
  void gearSet
  return draft.finish()
}

function spur(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const teeth = si(values, 'pinionTeeth', 'dimensionless', '16')
  const gearTeeth = si(values, 'gearTeeth', 'dimensionless', '50')
  const module = si(values, 'module', 'length', '3.175 mm')
  const face = si(values, 'face', 'length', '38.1 mm')
  const speed = si(values, 'speed', 'angularVelocity', '1200 rpm')
  const power = si(values, 'power', 'power', '5.174 kW')
  const result = spurGear({
    pinionTeeth: teeth,
    gearTeeth,
    module,
    pressureAngle: (20 * Math.PI) / 180,
    face,
    speed,
    power,
    torque: null,
    finish: 'cut',
    pinionModulus: si(values, 'pinionE', 'pressure', '206.8 GPa'),
    pinionPoisson: si(values, 'pinionNu', 'dimensionless', '0.292'),
    gearModulus: si(values, 'gearE', 'pressure', '100 GPa'),
    gearPoisson: si(values, 'gearNu', 'dimensionless', '0.211'),
    bendingAllowable: si(values, 'bending', 'pressure', '68.95 MPa'),
    contactAllowable: si(values, 'contact', 'pressure', '578 MPa'),
  })
  const draft = openReport({
    calculatorId: 'spur',
    title: 'Spur gear',
    assumptions: ['20° full-depth Lewis Y from Shigley Table 14-2. Barth Kv multiplies the load. Cut teeth use (6.1 + V) / 6.1 with V in m/s.'],
    references: ['Shigley Example 14-1. σ = Kv Wt / (F m Y).'],
  }, ctx)
  put(draft, values, 'pinionTeeth', 'Pinion teeth', '1', '16')
  put(draft, values, 'module', 'Module', 'mm', '3.175 mm')
  put(draft, values, 'face', 'Face', 'mm', '38.1 mm')
  put(draft, values, 'power', 'Power', 'kW', '5.174 kW')
  put(draft, values, 'speed', 'Speed', 'rpm', '1200 rpm')
  draft.step({ symbol: 'd', name: 'Pinion pitch diameter', latex: String.raw`d=Nm`, expr: mul(n(teeth, '1'), n(module, 'm')), unit: 'm', matches: result.pinionDiameter })
  draft.step({ symbol: 'V', name: 'Pitch-line speed', latex: String.raw`V=\omega d/2`, expr: mul(n(speed, 'rad/s'), div(n(result.pinionDiameter, 'm'), n(2, '1'))), unit: 'm/s', matches: result.velocity })
  draft.step({ symbol: 'W_t', name: 'Transmitted load', latex: String.raw`W_t=P/V`, expr: div(n(power, 'W'), n(result.velocity, 'm/s')), unit: 'N', matches: result.transmitted })
  draft.step({ symbol: 'K_v', name: 'Barth factor', latex: String.raw`K_v=(6.1+V)/6.1`, expr: div(add(n(6.1, 'm/s'), n(result.velocity, 'm/s')), n(6.1, 'm/s')), unit: '1', matches: result.velocityFactor })
  draft.step({
    symbol: '\\sigma',
    name: 'Bending stress',
    latex: String.raw`\sigma=K_v W_t/(F m Y)`,
    expr: div(mul(n(result.velocityFactor, '1'), n(result.transmitted, 'N')), mul(n(face, 'm'), n(module, 'm'), n(result.lewis, '1'))),
    unit: 'Pa',
    highlight: true,
    matches: result.bendingStress,
    intermediates: [`Lewis Y = ${result.lewis}.`],
  })
  if (result.bendingFactor != null) draft.check({ name: 'Bending allowable / stress', margin: result.bendingFactor, criterion: 'bending allowable / σ', pass: result.bendingFactor >= 1 })
  return draft.finish()
}

function train(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const gears = TRAIN_PRESETS.compound
  const rpm = (si(values, 'speed', 'angularVelocity', '1500 rpm') * 60) / (2 * Math.PI)
  const torque = si(values, 'torque', 'torque', '10 N m')
  const result = analyzeTrain({ gears, inputRpm: rpm, inputTorqueNm: torque, inputPowerW: null, meshEfficiency: null })
  const draft = openReport({
    calculatorId: 'train',
    title: 'Gear train',
    assumptions: ['External meshes. Efficiency is off in the example, so torque ratio equals the speed ratio.'],
    references: ['Speed ratio of a mesh is driven teeth / driver teeth. Output speed is input speed divided by the train ratio.'],
  }, ctx)
  put(draft, values, 'speed', 'Input speed', 'rpm', '1500 rpm')
  put(draft, values, 'torque', 'Input torque', 'N·m', '10 N m')
  const ratioExpr = result.meshes.length ? mul(...result.meshes.map((mesh) => n(mesh.teethRatio, '1'))) : n(result.speedRatio, '1')
  draft.step({ symbol: 'ratio', name: 'Speed ratio', latex: String.raw`ratio=\prod N_{driven}/N_{driver}`, expr: ratioExpr, unit: '1', matches: result.speedRatio })
  draft.step({
    symbol: 'n_{out}',
    name: 'Output speed',
    latex: String.raw`n_{out}=n_{in}/ratio`,
    expr: div(n(result.inputRpm, 'rpm'), n(result.speedRatio, '1')),
    unit: 'rpm',
    highlight: true,
    matches: result.outputRpm,
  })
  return draft.finish()
}

function beltdrive(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const profile = timingProfile(values.profile || 'htd5')
  const teeth1 = si(values, 'teeth1', 'dimensionless', '20')
  const teeth2 = si(values, 'teeth2', 'dimensionless', '40')
  const pitch = profile.pitchMm / 1000
  const d1 = pitchDiameter(pitch, teeth1)
  const d2 = pitchDiameter(pitch, teeth2)
  const center = si(values, 'center', 'length', '250 mm')
  const belt = openBelt(center, d1, d2)
  const speed = si(values, 'speed', 'angularVelocity', '1500 rpm')
  const power = si(values, 'power', 'power', '1.5 kW')
  const service = si(values, 'service', 'dimensionless', '1.3')
  const velocity = speed * (d1 / 2)
  const mesh = teethInMesh(Math.min(belt.smallWrap, belt.largeWrap), Math.min(teeth1, teeth2))
  const tensions = vBeltTensions({ power: power * service, speed: velocity, wrap: Math.min(belt.smallWrap, belt.largeWrap), friction: 0.35, massPerLength: 0.02 })
  const draft = openReport({
    calculatorId: 'beltdrive',
    title: 'Belt and chain',
    assumptions: ['Pitch diameter is p N / π. Specific tension is a screening N/mm, not a Gates power curve.', 'Chain working load is the published ANSI minimum tensile divided by 6.'],
    references: ['Open-belt length. F1/F2 = e^(f φ). Shigley Examples 17-4 and 17-5 for the V-belt count and the chain strand count.', 'ANSI tensile minima as published by Tsubaki G8 and DID.'],
  }, ctx)
  put(draft, values, 'profile', 'Profile', 'n/a', 'htd5', true, 'catalog')
  put(draft, values, 'teeth1', 'Driver teeth', '1', '20')
  put(draft, values, 'teeth2', 'Driven teeth', '1', '40')
  put(draft, values, 'center', 'Center', 'mm', '250 mm')
  put(draft, values, 'power', 'Power', 'kW', '1.5 kW')
  draft.step({ symbol: 'd', name: 'Driver pitch diameter', latex: String.raw`d=pN/\pi`, expr: div(mul(n(pitch, 'm'), n(teeth1, '1')), n(Math.PI, '1')), unit: 'm', matches: d1 })
  draft.step({
    symbol: 'L',
    name: 'Belt length',
    latex: String.raw`L=2C+\pi(D+d)/2+(D-d)^2/(4C)`,
    expr: add(mul(n(2, '1'), n(center, 'm')), div(mul(n(Math.PI, '1'), add(n(d2, 'm'), n(d1, 'm'))), n(2, '1')), div(pow(sub(n(d2, 'm'), n(d1, 'm')), 2), mul(n(4, '1'), n(center, 'm')))),
    unit: 'm',
    matches: belt.length,
  })
  const exactTeeth = belt.length / pitch
  draft.step({ symbol: 'N_L', name: 'Length in teeth', latex: String.raw`N_L=L/p`, expr: div(n(belt.length, 'm'), n(pitch, 'm')), unit: '1', matches: exactTeeth })
  draft.step({
    symbol: 'F_1/F_2',
    name: 'Tension ratio',
    latex: String.raw`F_1/F_2=e^{f\varphi}`,
    expr: exp(mul(n(0.35, '1'), n(Math.min(belt.smallWrap, belt.largeWrap), 'rad'))),
    unit: '1',
    matches: tensions.ratio,
  })
  const allow = profile.tensionPerMm * 1000 * Math.min(1, mesh / 6)
  const effective = (power * service) / velocity
  const needMm = effective / allow
  draft.step({
    symbol: 'b',
    name: 'Required width',
    latex: String.raw`b=T_e/(q_{mm}\times mesh\ factor)`,
    expr: div(n(effective, 'N'), n(allow, 'N/mm')),
    unit: 'mm',
    highlight: true,
    matches: needMm,
    intermediates: [`${mesh.toFixed(2)} teeth in mesh. Screening tension ${profile.tensionPerMm} N/mm before the mesh factor.`],
  })
  const chain = CHAINS[2]
  const pitches = chainPitches(center, chain.pitchMm / 1000, 17, 34)
  const bought = evenPitches(pitches)
  draft.step({
    symbol: '\\Delta v/v',
    name: 'Chordal ripple on 17 teeth',
    latex: String.raw`\Delta v/v=1-\cos(\pi/N)`,
    expr: sub(n(1, '1'), n(Math.cos(Math.PI / 17), '1')),
    unit: '1',
    matches: chordalVariation(17),
    intermediates: [`A 17/34 chain at this center is ${pitches.toFixed(2)} pitches and buys as ${bought.pitches}. Strand factors ${STRAND_FACTORS.join(', ')}.`],
  })
  draft.check({ name: 'Teeth in mesh', margin: mesh / 6, criterion: 'at least 6 teeth in mesh', pass: mesh >= 6 })
  return draft.finish()
}

function frequency(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const k = si(values, 'stiffness', 'stiffness', '1000 N/m')
  const mass = si(values, 'mass', 'mass', '1 kg')
  const hertz = sdofFrequency(k, mass).hertz
  const draft = openReport({
    calculatorId: 'frequency',
    title: 'Natural frequency',
    assumptions: ['Undamped single degree of freedom. Forcing is compared with this frequency on the page.'],
    references: ['f = (1 / 2π) sqrt(k/m).'],
  }, ctx)
  put(draft, values, 'stiffness', 'Stiffness', 'N/m', '1000 N/m')
  put(draft, values, 'mass', 'Mass', 'kg', '1 kg')
  draft.step({
    symbol: 'f',
    name: 'Natural frequency',
    latex: String.raw`f=(1/2\pi)\sqrt{k/m}`,
    expr: div(sqrt(div(n(k, 'N/m'), n(mass, 'kg'))), mul(n(2, '1'), n(Math.PI, '1'))),
    unit: 'Hz',
    highlight: true,
    matches: hertz,
  })
  const forcing = si(values, 'forcing', 'frequency', '5 Hz')
  draft.check({ name: 'Separation from the forcing frequency', margin: hertz / forcing, criterion: 'natural / forcing, want about 1.4 or more away from 1', pass: hertz / forcing >= si(values, 'separation', 'dimensionless', '1.4') || forcing / hertz >= si(values, 'separation', 'dimensionless', '1.4') })
  return draft.finish()
}

function fits(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const nominalMm = si(values, 'nominal', 'length', '25 mm') * 1000
  const fit = isoFit(nominalMm, 7, 'g', 6)
  const draft = openReport({
    calculatorId: 'fits',
    title: 'ISO fit',
    assumptions: ['Hole basis H. The letter and IT grades are the ISO system, not a shop custom.'],
    references: ['ISO 286. Minimum clearance is the smallest hole minus the largest shaft.'],
  }, ctx)
  put(draft, values, 'nominal', 'Nominal', 'mm', '25 mm')
  draft.step({
    symbol: 'c_{min}',
    name: 'Minimum clearance',
    latex: String.raw`c_{min}=H_{min}-s_{max}`,
    expr: sub(n(fit.hole.lowerMm, 'mm'), n(fit.shaft.upperMm, 'mm')),
    unit: 'mm',
    highlight: true,
    matches: fit.minClearanceMm,
  })
  return draft.finish()
}

function press(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const diameter = si(values, 'diameter', 'length', '50 mm')
  const hub = si(values, 'hub', 'length', '100 mm')
  const bore = si(values, 'bore', 'length', '0 mm')
  const interference = si(values, 'interference', 'length', '0.05 mm')
  const length = si(values, 'length', 'length', '40 mm')
  const modulus = si(values, 'modulus', 'pressure', '200 GPa')
  const poisson = si(values, 'poisson', 'dimensionless', '0.3')
  const friction = si(values, 'friction', 'dimensionless', '0.15')
  const result = pressFit({ diameter, hubOuter: hub, shaftInner: bore, interference, length, modulusShaft: modulus, modulusHub: modulus, poissonShaft: poisson, poissonHub: poisson, friction })
  const draft = openReport({
    calculatorId: 'press',
    title: 'Press fit',
    assumptions: ['Same modulus and Poisson ratio in the hub and the shaft. Elastic only.'],
    references: ['Shigley thick-cylinder press fit. Torque capacity T = μ p π d² L / 2.'],
  }, ctx)
  put(draft, values, 'interference', 'Diametral interference', 'mm', '0.05 mm')
  put(draft, values, 'diameter', 'Interface diameter', 'mm', '50 mm')
  draft.step({
    symbol: 'T',
    name: 'Torque capacity',
    latex: String.raw`T=\mu p \pi d^2 L/2`,
    expr: div(mul(n(friction, '1'), n(result.pressure, 'Pa'), n(Math.PI, '1'), pow(n(diameter, 'm'), 2), n(length, 'm')), n(2, '1')),
    unit: 'N·m',
    highlight: true,
    matches: result.torque,
    intermediates: [`Contact pressure ${result.pressure.toExponential(3)} Pa from the interference and the two cylinder terms.`],
  })
  const yieldStrength = si(values, 'yield', 'pressure', '250 MPa')
  draft.check({ name: 'Hub hoop versus yield', margin: yieldStrength / result.hubHoop, criterion: 'yield / hub hoop', pass: result.hubHoop <= yieldStrength })
  return draft.finish()
}

function shaft(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const diameter = si(values, 'diameter', 'length', '25 mm')
  const result = shaftFatigue({
    diameter,
    momentAlt: si(values, 'momentAlt', 'torque', '80 N m'),
    momentMean: si(values, 'momentMean', 'torque', '0 N m'),
    torqueAlt: si(values, 'torqueAlt', 'torque', '0 N m'),
    torqueMean: si(values, 'torqueMean', 'torque', '60 N m'),
    ultimate: si(values, 'ultimate', 'pressure', '600 MPa'),
    yield: si(values, 'yield', 'pressure', '400 MPa'),
    surface: 'machined',
    reliability: '99',
    kf: 1,
    kfs: 1,
    load: 'combined',
    temperatureC: 20,
    kMisc: 1,
  })
  const draft = openReport({
    calculatorId: 'shaft',
    title: 'Shaft fatigue',
    assumptions: ['Marin factors at 20 °C, machined surface, 99% reliability. DE-Goodman intercept.'],
    references: ['Shigley DE-Goodman: 1/n = σa/Se + σm/Sut.'],
  }, ctx)
  put(draft, values, 'diameter', 'Diameter', 'mm', '25 mm')
  put(draft, values, 'momentAlt', 'Alternating moment', 'N·m', '80 N m')
  put(draft, values, 'torqueMean', 'Midrange torque', 'N·m', '60 N m')
  draft.step({
    symbol: 'S_e',
    name: 'Endurance limit',
    latex: String.raw`S_e=k_a k_b k_c k_d k_e S_e'`,
    expr: mul(n(result.ka, '1'), n(result.kb, '1'), n(result.kc, '1'), n(result.kd, '1'), n(result.ke, '1'), n(result.kMisc, '1'), n(result.sePrime, 'Pa')),
    unit: 'Pa',
    matches: result.se,
  })
  draft.step({
    symbol: 'n',
    name: 'DE-Goodman factor',
    latex: String.raw`1/n=\sigma_a/S_e+\sigma_m/S_{ut}`,
    expr: div(n(1, '1'), add(div(n(result.sigmaAlt, 'Pa'), n(result.se, 'Pa')), div(n(result.sigmaMean, 'Pa'), n(si(values, 'ultimate', 'pressure', '600 MPa'), 'Pa')))),
    unit: '1',
    highlight: true,
    matches: result.goodman,
  })
  draft.check({ name: 'DE-Goodman factor', margin: result.goodman, criterion: 'target factor on the page, example asks for 2', pass: result.goodman >= si(values, 'target', 'dimensionless', '2') })
  return draft.finish()
}

function kt(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const width = si(values, 'width', 'length', '40 mm')
  const hole = si(values, 'hole', 'length', '8 mm')
  const ratio = hole / width
  const factor = holeTensionKt(ratio)
  const draft = openReport({
    calculatorId: 'kt',
    title: 'Stress concentration',
    assumptions: ['Hole in a finite-width plate in tension. Kt = 3 − 3.14(d/w) + 3.667(d/w)² − 1.527(d/w)³.'],
    references: ['Howland / Peterson hole-in-plate polynomial used on this page.'],
  }, ctx)
  put(draft, { ...{ width: '40 mm', hole: '8 mm' }, ...values }, 'width', 'Width', 'mm', '40 mm')
  put(draft, { ...{ width: '40 mm', hole: '8 mm' }, ...values }, 'hole', 'Hole', 'mm', '8 mm')
  draft.step({
    symbol: 'K_t',
    name: 'Theoretical concentration',
    latex: String.raw`K_t=3-3.14\rho+3.667\rho^2-1.527\rho^3`,
    expr: sub(sub(add(n(3, '1'), mul(n(-3.14, '1'), n(ratio, '1'))), mul(n(-3.667, '1'), pow(n(ratio, '1'), 2))), mul(n(1.527, '1'), pow(n(ratio, '1'), 3))),
    unit: '1',
    highlight: true,
    matches: factor,
  })
  return draft.finish()
}

function weld(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const force = si(values, 'force', 'force', '10 kN')
  const leg = si(values, 'leg', 'length', '6 mm')
  const length = si(values, 'length', 'length', '80 mm')
  const shear = filletShear(force, leg, length)
  const draft = openReport({
    calculatorId: 'weld',
    title: 'Fillet weld',
    assumptions: ['Throat is 0.707 times the leg. The force is shear on that throat.'],
    references: ['Shigley fillet throat t = 0.707 h. τ = F / (t L).'],
  }, ctx)
  put(draft, values, 'force', 'Force', 'kN', '10 kN')
  put(draft, values, 'leg', 'Leg', 'mm', '6 mm')
  put(draft, values, 'length', 'Length', 'mm', '80 mm')
  draft.step({ symbol: 't', name: 'Throat', latex: String.raw`t=0.707 h`, expr: mul(n(0.707, '1'), n(leg, 'm')), unit: 'm', matches: shear.throat })
  draft.step({ symbol: '\\tau', name: 'Shear stress', latex: String.raw`\tau=F/(tL)`, expr: div(n(force, 'N'), mul(n(shear.throat, 'm'), n(length, 'm'))), unit: 'Pa', highlight: true, matches: shear.shear })
  return draft.finish()
}

function pattern(values: Record<string, string>, ctx: ReportContext): WorkedReport {
  const force = si(values, 'force', 'force', '4000 N')
  const pitchX = si(values, 'x', 'length', '80 mm')
  const pitchY = si(values, 'y', 'length', '40 mm')
  const points = [0, 1].flatMap((row) => [0, 1, 2].map((col) => ({ x: col * pitchX, y: row * pitchY })))
  const result = boltPattern(points, force, 0, 0)
  const worst = result.max
  const draft = openReport({
    calculatorId: 'pattern',
    title: 'Bolt pattern',
    assumptions: ['Eccentric in-plane load. The primary shear is F/n. The moment adds a shear proportional to the distance from the centroid.'],
    references: ['Shigley eccentric bolt pattern.'],
  }, ctx)
  put(draft, values, 'force', 'Force', 'N', '4000 N')
  draft.step({
    symbol: 'V',
    name: 'Highest bolt shear',
    latex: String.raw`V=\sqrt{V_x^2+V_y^2}`,
    expr: n(worst, 'N'),
    unit: 'N',
    highlight: true,
    matches: worst,
    intermediates: [`${result.bolts.length} bolts. Primary shear is the load shared equally, then the moment is added.`],
  })
  return draft.finish()
}

function simpleProduct(id: CalculatorId, title: string, latex: string, symbol: string, name: string, expr: Expr, unit: string, assumptions: string[], references: string[], ctx: ReportContext, matches?: number): WorkedReport {
  const draft = openReport({ calculatorId: id, title, assumptions, references }, ctx)
  draft.step({ symbol, name, latex, expr, unit, highlight: true, matches })
  return draft.finish()
}

const BUILDERS: Record<CalculatorId, (values: Record<string, string>, ctx: ReportContext) => WorkedReport> = {
  beam,
  section,
  stress,
  buckling,
  thermal,
  bolts,
  joint,
  spring,
  pneumatic,
  motor,
  equation,
  bearing,
  ballscrew,
  drive,
  spur,
  train,
  beltdrive,
  frequency,
  fits,
  press,
  shaft,
  kt,
  weld,
  pattern,
  plate: (values, ctx) => {
    const pressure = si(values, 'pressure', 'pressure', '0.1 MPa')
    const a = si(values, 'a', 'length', '400 mm')
    const thickness = si(values, 'thickness', 'length', '6 mm')
    const modulus = si(values, 'modulus', 'pressure', '69 GPa')
    const beta = 0.0444
    const deflection = beta * pressure * a ** 4 / (modulus * thickness ** 3)
    return simpleProduct('plate', 'Plate', String.raw`\delta=\beta p a^4/(E t^3)`, '\\delta', 'Center deflection', div(mul(n(beta, '1'), n(pressure, 'Pa'), pow(n(a, 'm'), 4)), mul(n(modulus, 'Pa'), pow(n(thickness, 'm'), 3))), 'm', ['Simply supported square plate, ν = 0.3, published β = 0.0444.'], ['Roark-style coefficient for a simply supported square plate under uniform pressure. β is the published number, not a copied table.'], ctx, deflection)
  },
  hertz: (values, ctx) => {
    const force = si(values, 'force', 'force', '500 N')
    const radius = si(values, 'radius', 'length', '10 mm')
    const modulus = si(values, 'modulus', 'pressure', '200 GPa')
    const poisson = si(values, 'poisson', 'dimensionless', '0.3')
    const eStar = modulus / (2 * (1 - poisson ** 2))
    const contact = Math.pow((3 * force * radius) / (4 * eStar), 1 / 3)
    return simpleProduct('hertz', 'Hertz contact', String.raw`a=\sqrt[3]{3FR/(4E^*)}`, 'a', 'Contact radius', n(contact, 'm'), 'm', ['Two identical spheres, or a sphere on a matching modulus. E* uses (1−ν²).'], ['Hertz sphere contact radius.'], ctx, contact)
  },
  air: (values, ctx) => {
    const bore = si(values, 'bore', 'length', '50 mm')
    const stroke = si(values, 'stroke', 'length', '100 mm')
    const pressure = si(values, 'pressure', 'pressure', '6 bar')
    const volume = (Math.PI * bore * bore / 4) * stroke * (pressure / 101325)
    return simpleProduct('air', 'Air consumption', String.raw`V=A s (P/P_{atm})`, 'V', 'Free air per stroke', mul(div(mul(n(Math.PI, '1'), pow(n(bore, 'm'), 2)), n(4, '1')), n(stroke, 'm'), div(n(pressure, 'Pa'), n(101325, 'Pa'))), 'm^3', ['Single acting. Free air is the geometric volume times gauge pressure over atmosphere.'], ['Ideal-gas volume ratio. Not a compressor quote.'], ctx, volume)
  },
  vacuum: (values, ctx) => {
    const diameter = si(values, 'diameter', 'length', '40 mm')
    const pressure = si(values, 'pressure', 'pressure', '70 kPa')
    const force = pressure * Math.PI * diameter * diameter / 4
    return simpleProduct('vacuum', 'Vacuum cup', String.raw`F=\Delta P\, \pi d^2/4`, 'F', 'Cup force', mul(n(pressure, 'Pa'), div(mul(n(Math.PI, '1'), pow(n(diameter, 'm'), 2)), n(4, '1'))), 'N', ['Differential pressure across the cup area. No safety factor is inside the force.'], ['F = ΔP × area.'], ctx, force)
  },
  budget: (values, ctx) => {
    const nominal = si(values, 'nominal', 'length', '100 mm')
    const tol = si(values, 'tolerance', 'length', '0.1 mm')
    return simpleProduct('budget', 'Tolerance budget', String.raw`RSS=\sqrt{\sum t^2}`, 't', 'One-term RSS', n(tol, 'm'), 'm', [`One contributor on a ${nominal.toFixed(3)} m nominal. A real stack adds the rows in quadrature on the stack page.`], ['RSS of a single ± tolerance is the tolerance itself.'], ctx, tol)
  },
  fixture: (values, ctx) => {
    const clamp = si(values, 'clamp', 'force', '500 N')
    const process = si(values, 'process', 'force', '200 N')
    const friction = si(values, 'friction', 'dimensionless', '0.2')
    const hold = clamp * friction
    const draft = openReport({ calculatorId: 'fixture', title: 'Fixture clamp', assumptions: ['Friction hold is μ times the clamp force. The process force is what the part tries to do.'], references: ['F_hold = μ N.'] }, ctx)
    draft.step({ symbol: 'F', name: 'Friction hold', latex: String.raw`F=\mu N`, expr: mul(n(friction, '1'), n(clamp, 'N')), unit: 'N', highlight: true, matches: hold })
    draft.check({ name: 'Hold versus process', margin: hold / process, criterion: 'μ N / process force', pass: hold >= process })
    return draft.finish()
  },
  locating: (values, ctx) => {
    const hole = si(values, 'roundHole', 'length', '8 mm')
    const pin = si(values, 'roundPin', 'length', '7.990 mm')
    const clearance = hole - pin
    const result = locatingPins({
      roundHole: { nominal: hole, plus: si(values, 'roundHolePlus', 'length', '0.015 mm'), minus: 0 },
      roundPin: { nominal: pin, plus: 0, minus: si(values, 'roundPinMinus', 'length', '0.009 mm') },
      diamondHole: { nominal: si(values, 'diamondHole', 'length', '8 mm'), plus: si(values, 'diamondHolePlus', 'length', '0.015 mm'), minus: 0 },
      diamondPin: { nominal: si(values, 'diamondPin', 'length', '7.986 mm'), plus: 0, minus: si(values, 'diamondPinMinus', 'length', '0.009 mm') },
      center: si(values, 'centers', 'length', '50 mm'),
      partTol: si(values, 'partTol', 'length', '0.05 mm'),
      fixtureTol: si(values, 'fixtureTol', 'length', '0.02 mm'),
      land: si(values, 'land', 'length', '1.2 mm'),
      load: null,
      allowableShear: null,
      press: null,
    })
    const draft = openReport({ calculatorId: 'locating', title: 'Locating pins', assumptions: ['Diametral clearance at MMC is the smallest hole minus the largest pin. The diamond pin takes the extra center mismatch.'], references: ['Carr Lane locating-pin practice. Clearance min = hole MMC − pin MMC for a hole basis.'] }, ctx)
    draft.step({ symbol: 'c', name: 'Nominal diametral gap', latex: String.raw`c=H-P`, expr: sub(n(hole, 'm'), n(pin, 'm')), unit: 'm', highlight: true, matches: clearance, intermediates: [result.assembles ? 'The worst-case centers still assemble.' : 'The worst-case centers do not assemble.'] })
    draft.check({ name: 'Assembly at worst-case centers', margin: result.assembles ? 1 : 0, criterion: 'assembles', pass: result.assembles })
    return draft.finish()
  },
  safety: (values, ctx) => {
    const draft = openReport({ calculatorId: 'safety', title: 'Risk graph', assumptions: ['ISO 13849 risk graph is a screening PLr, not a certification.'], references: ['ISO 13849-1 risk graph.'] }, ctx)
    put(draft, values, 'severity', 'Severity', 'n/a', 'S2', true, 'catalog')
    draft.step({ symbol: 'PL_r', name: 'Required performance level index', latex: 'PLr', expr: n(4, '1'), unit: '1', highlight: true, matches: 4, intermediates: ['S2 with the example frequency and possibility maps to PLr d on the page graph. The index 4 is that letter.'] })
    return draft.finish()
  },
  niosh: (values, ctx) => {
    const load = si(values, 'load', 'mass', '23 kg')
    const result = nioshLift({
      horizontal: si(values, 'horizontal', 'length', '25 cm'),
      vertical: si(values, 'vertical', 'length', '75 cm'),
      travel: si(values, 'travel', 'length', '25 cm'),
      asymmetry: si(values, 'asymmetry', 'angle', '0 deg'),
      liftsPerMinute: si(values, 'rate', 'frequency', '0.2 /min') * 60,
      duration: '1',
      coupling: 'good',
      loadKg: load,
    })
    const draft = openReport({ calculatorId: 'niosh', title: 'NIOSH lift', assumptions: ['Revised lifting equation. RWL is kilograms. LI above 1 fails the recommendation.'], references: ['NIOSH applications manual. RWL = 23 kg × HM × VM × DM × AM × FM × CM.'] }, ctx)
    draft.step({
      symbol: 'RWL',
      name: 'Recommended weight',
      latex: String.raw`RWL=23\,HM\,VM\,DM\,AM\,FM\,CM`,
      expr: mul(n(23, 'kg'), n(result.hm, '1'), n(result.vm, '1'), n(result.dm, '1'), n(result.am, '1'), n(result.fm, '1'), n(result.cm, '1')),
      unit: 'kg',
      matches: result.rwl,
    })
    draft.step({ symbol: 'LI', name: 'Lifting index', latex: String.raw`LI=L/RWL`, expr: div(n(load, 'kg'), n(result.rwl, 'kg')), unit: '1', highlight: true, matches: result.li })
    draft.check({ name: 'Lifting index', margin: 1 / Math.max(result.li, 1e-9), criterion: 'LI ≤ 1', pass: result.li <= 1 })
    return draft.finish()
  },
  balance: (values, ctx) => {
    const times = (values.times || '40\n55\n35').split(/\s+/).map(Number).filter((value) => Number.isFinite(value))
    const sum = times.reduce((total, value) => total + value, 0)
    const max = Math.max(...times)
    const efficiency = sum / (times.length * max)
    const draft = openReport({ calculatorId: 'balance', title: 'Line balance', assumptions: ['Balance efficiency is the sum of task times over the number of stations times the longest station.'], references: ['Balance efficiency = Σ t / (n × t_max).'] }, ctx)
    draft.step({ symbol: '\\eta', name: 'Balance efficiency', latex: String.raw`\eta=\sum t/(n t_{max})`, expr: div(n(sum, 's'), mul(n(times.length, '1'), n(max, 's'))), unit: '1', highlight: true, matches: efficiency })
    return draft.finish()
  },
  cost: (values, ctx) => {
    const hours = si(values, 'hours', 'time', '2 h') / 3600
    const rate = si(values, 'rate', 'dimensionless', '85')
    const material = si(values, 'material', 'dimensionless', '40')
    const buy = si(values, 'buy', 'dimensionless', '220')
    const make = hours * rate + material
    const draft = openReport({ calculatorId: 'cost', title: 'Make or buy', assumptions: ['Shop time is hours times the rate you type, plus material. It is not a hidden rate card.'], references: ['Make cost = hours × rate + material.'] }, ctx)
    draft.step({ symbol: 'C', name: 'Make cost', latex: String.raw`C=t r+m`, expr: add(mul(n(hours, 'h'), n(rate, 'USD/h')), n(material, 'USD')), unit: 'USD', highlight: true, matches: make })
    draft.compare({ chosen: make <= buy ? 'Make' : 'Buy', runnerUp: make <= buy ? `Buy at ${buy}` : `Make at ${make.toFixed(0)}`, smaller: 'The cheaper of the two numbers.', why: `Make is ${make.toFixed(0)} against a purchase of ${buy}.` })
    return draft.finish()
  },
  gage: (values, ctx) => {
    const range = si(values, 'range', 'length', '0.02 mm')
    const tolerance = si(values, 'tolerance', 'length', '0.1 mm')
    const grr = range / tolerance
    const draft = openReport({ calculatorId: 'gage', title: 'Gage study', assumptions: ['A one-number screening: the study range over the tolerance. 10% passes. 30% is the outer limit.'], references: ['GR&R screening = study range / tolerance.'] }, ctx)
    draft.step({ symbol: 'GRR', name: 'Range over tolerance', latex: String.raw`GRR=R/Tol`, expr: div(n(range, 'm'), n(tolerance, 'm')), unit: '1', highlight: true, matches: grr })
    draft.check({ name: '10% of tolerance', margin: 0.1 / grr, criterion: 'GR&R ≤ 10% of tolerance', pass: grr <= 0.1 })
    return draft.finish()
  },
  finish: (values, ctx) => {
    const low = 1.6e-6
    const high = 6.3e-6
    const mid = (low + high) / 2
    const draft = openReport({ calculatorId: 'finish', title: 'Surface finish', assumptions: ['The band is a typical mill range, not a drawing requirement. The midpoint is only a label for the band.'], references: ['Typical milled Ra is about 1.6 to 6.3 µm. ASTM E140 owns hardness conversions. This page does not convert them.'] }, ctx)
    draft.field({ name: 'Process', value: values.process || 'Mill', unit: 'n/a', source: 'default', known: true })
    draft.step({ symbol: 'R_a', name: 'Midpoint of the mill band', latex: String.raw`R_a=(1.6+6.3)/2`, expr: div(add(n(1.6, 'µm'), n(6.3, 'µm')), n(2, '1')), unit: 'µm', highlight: true, matches: mid * 1e6 })
    return draft.finish()
  },
  gdt: (values, ctx) => {
    const mmc = si(values, 'mmc', 'length', '10 mm')
    const actual = si(values, 'actual', 'length', '10.2 mm')
    const bonus = positionBonus('hole', mmc, actual)
    const stated = si(values, 'tolerance', 'length', '0.2 mm')
    const hole = si(values, 'hole', 'length', '0.266 in')
    const fastener = si(values, 'fastener', 'length', '0.250 in')
    const floating = floatingFastenerTolerance(hole, fastener)
    const draft = openReport({ calculatorId: 'gdt', title: 'GD&T bonus', assumptions: ['Hole bonus is actual minus MMC. Floating fastener position is hole MMC minus fastener MMC.'], references: ['ASME Y14.5 bonus and the floating-fastener formula T = H − F.'] }, ctx)
    draft.step({ symbol: 'bonus', name: 'Bonus', latex: String.raw`bonus=actual-MMC`, expr: sub(n(actual, 'm'), n(mmc, 'm')), unit: 'm', matches: bonus })
    draft.step({ symbol: 'T', name: 'Position with bonus', latex: String.raw`T=T_0+bonus`, expr: add(n(stated, 'm'), n(bonus, 'm')), unit: 'm', highlight: true, matches: stated + bonus, intermediates: [`Floating-fastener allowance is ${(floating * 1000).toFixed(3)} mm.`] })
    return draft.finish()
  },
  mohr: (values, ctx) => {
    const sx = si(values, 'sx', 'pressure', '80 MPa')
    const sy = si(values, 'sy', 'pressure', '20 MPa')
    const shear = si(values, 'shear', 'pressure', '30 MPa')
    const center = (sx + sy) / 2
    const radius = Math.hypot((sx - sy) / 2, shear)
    const draft = openReport({ calculatorId: 'mohr', title: "Mohr's circle", assumptions: ['Plane stress.'], references: ['σ1,2 = σavg ± R, R = hypot((σx−σy)/2, τxy).'] }, ctx)
    draft.step({ symbol: 'R', name: 'Radius', latex: String.raw`R=\sqrt{((\sigma_x-\sigma_y)/2)^2+\tau^2}`, expr: sqrt(add(pow(div(sub(n(sx, 'Pa'), n(sy, 'Pa')), n(2, '1')), 2), pow(n(shear, 'Pa'), 2))), unit: 'Pa', matches: radius })
    draft.step({ symbol: '\\sigma_1', name: 'Major principal', latex: String.raw`\sigma_1=\sigma_{avg}+R`, expr: add(n(center, 'Pa'), n(radius, 'Pa')), unit: 'Pa', highlight: true, matches: center + radius })
    return draft.finish()
  },
  frame: (values, ctx) => {
    const length = si(values, 'length', 'length', '2 m')
    const modulus = si(values, 'modulus', 'pressure', '200 GPa')
    const inertia = si(values, 'inertia', 'secondMoment', '1e-6 m^4')
    const load = si(values, 'load', 'force', '-500 N')
    const tip = (load * length ** 3) / (3 * modulus * inertia)
    return simpleProduct('frame', 'Frame tip', String.raw`\delta=PL^3/(3EI)`, '\\delta', 'Tip deflection', div(mul(n(load, 'N'), pow(n(length, 'm'), 3)), mul(n(3, '1'), n(modulus, 'Pa'), n(inertia, 'm^4'))), 'm', ['One Euler beam. The sign follows the load.'], ['Cantilever tip PL³/3EI.'], ctx, tip)
  },
  fracture: (values, ctx) => {
    const stress = si(values, 'stress', 'pressure', '100 MPa')
    const depth = si(values, 'depth', 'length', '1 mm')
    const intensity = edgeCrackStressIntensity(stress, depth)
    return simpleProduct('fracture', 'Edge crack', String.raw`K_I=1.12\sigma\sqrt{\pi a}`, 'K_I', 'Stress intensity', mul(n(1.12, '1'), n(stress, 'Pa'), sqrt(mul(n(Math.PI, '1'), n(depth, 'm')))), 'Pa·m^0.5', ['Shallow edge crack. The 1.12 is the free-edge correction.'], ['K_I = 1.12 σ sqrt(π a).'], ctx, intensity)
  },
  stock: (values, ctx) => {
    const width = si(values, 'width', 'length', '40 mm')
    const height = si(values, 'height', 'length', '40 mm')
    const wall = si(values, 'wall', 'length', '3 mm')
    const tube = rectTube(width, height, wall)
    return simpleProduct('stock', 'Tube inertia', String.raw`I=(BH^3-bh^3)/12`, 'I', 'Ix', div(sub(mul(n(width, 'm'), pow(n(height, 'm'), 3)), mul(n(width - 2 * wall, 'm'), pow(n(height - 2 * wall, 'm'), 3))), n(12, '1')), 'm^4', ['Sharp-corner tube. A real radius makes I a little smaller.'], ['I = (B H³ − b h³) / 12.'], ctx, tube.ix)
  },
  worksheets: (values, ctx) => {
    const mass = si(values, 'mass', 'mass', '2 kg')
    const length = si(values, 'length', 'length', '400 mm')
    const alpha = si(values, 'alpha', 'dimensionless', '0')
    const arm = armTorque(mass, length, GRAVITY, alpha)
    const index = indexTorque(si(values, 'inertia', 'massMoment', '0.02 kg m^2'), si(values, 'angle', 'angle', '90 deg'), si(values, 'time', 'time', '0.4 s'))
    const draft = openReport({ calculatorId: 'worksheets', title: 'Mechanism worksheet', assumptions: ['Uniform rod, horizontal, so gravity uses the full length. Index acceleration is 4θ/t².'], references: ['T = m g L + I α.'] }, ctx)
    draft.step({ symbol: 'T', name: 'Arm torque', latex: String.raw`T=mgL+I\alpha`, expr: add(mul(n(mass, 'kg'), n(GRAVITY, 'm/s^2'), n(length, 'm')), mul(n(arm.inertia, 'kg·m²'), n(alpha, 'rad/s^2'))), unit: 'N·m', highlight: true, matches: arm.torque, intermediates: [`Index torque is ${index.torque.toFixed(3)} N·m.`] })
    return draft.finish()
  },
  mechanisms: (_values, ctx) => simpleProduct('mechanisms', 'Mechanism ideas', 'n=5', 'n', 'Ideas on the page', n(5, '1'), '1', ['A when-to-use list. The count is the number of cards, not a sized answer.'], ['Each card opens the calculator that sizes the first number.'], ctx, 5),
  robot: (values, ctx) => {
    const result = robotMoment(si(values, 'mass', 'mass', '5 kg'), si(values, 'reach', 'length', '800 mm'), si(values, 'rated', 'mass', '10 kg'), si(values, 'ratedReach', 'length', '1000 mm'), GRAVITY)
    const draft = openReport({ calculatorId: 'robot', title: 'Robot payload', assumptions: ['Rated payload is assumed available at the rated reach. Moment is m g L.'], references: ['Demand moment / rated moment.'] }, ctx)
    draft.step({ symbol: 'M', name: 'Tool moment', latex: String.raw`M=mgL`, expr: mul(n(si(values, 'mass', 'mass', '5 kg'), 'kg'), n(GRAVITY, 'm/s^2'), n(si(values, 'reach', 'length', '800 mm'), 'm')), unit: 'N·m', highlight: true, matches: result.demand })
    draft.check({ name: 'Rated moment over tool moment', margin: result.factor, criterion: 'rated moment / tool moment', pass: result.factor >= 1 })
    return draft.finish()
  },
  carrier: (values, ctx) => {
    const opening = si(values, 'opening', 'area', '800 mm^2')
    const cables = (values.cables || '120 mm^2\n80 mm^2\n90 mm^2').split('\n').map((line) => parseToSi(line.trim(), 'area').si)
    const fill = carrierFill(cables, opening)
    const used = cables.reduce((sum, area) => sum + area, 0)
    const draft = openReport({ calculatorId: 'carrier', title: 'Cable carrier', assumptions: ['Fill is cable area over the opening. 60% is the screening line.'], references: ['fill = Σ A / A_open.'] }, ctx)
    draft.step({ symbol: 'fill', name: 'Fill fraction', latex: String.raw`fill=\sum A/A_{open}`, expr: div(n(used, 'm^2'), n(opening, 'm^2')), unit: '1', highlight: true, matches: fill.fill })
    draft.check({ name: 'Fill versus 60%', margin: 0.6 / fill.fill, criterion: 'fill ≤ 0.60', pass: fill.fill <= 0.6 })
    return draft.finish()
  },
  piping: (values, ctx) => {
    const input = {
      length: si(values, 'length', 'length', '8 m'),
      diameter: si(values, 'diameter', 'length', '8 mm'),
      velocity: si(values, 'velocity', 'speed', '15 m/s'),
      density: si(values, 'density', 'density', '1.2 kg/m^3'),
      viscosity: si(values, 'viscosity', 'dimensionless', '1.8e-5'),
      roughness: si(values, 'roughness', 'length', '0.0015 mm'),
    }
    const drop = pipeDrop(input)
    const draft = openReport({ calculatorId: 'piping', title: 'Air line drop', assumptions: ['Darcy-Weisbach. Turbulent friction is Swamee-Jain. Viscosity is Pa·s typed as a plain number.'], references: ['ΔP = f (L/D) ρ v² / 2.'] }, ctx)
    draft.step({
      symbol: '\\Delta P',
      name: 'Pressure drop',
      latex: String.raw`\Delta P=f(L/D)\rho v^2/2`,
      expr: div(mul(n(drop.friction, '1'), div(n(input.length, 'm'), n(input.diameter, 'm')), n(input.density, 'kg/m^3'), pow(n(input.velocity, 'm/s'), 2)), n(2, '1')),
      unit: 'Pa',
      highlight: true,
      matches: drop.drop,
      intermediates: [`Re ${drop.reynolds.toFixed(0)}. f ${drop.friction.toFixed(4)}.`],
    })
    return draft.finish()
  },
  cabinet: (values, ctx) => {
    const power = si(values, 'power', 'power', '80 W')
    const area = si(values, 'area', 'area', '1.2 m^2')
    const film = si(values, 'film', 'dimensionless', '8')
    const rise = cabinetRise(power, area, film)
    const limit = si(values, 'limit', 'deltaTemp', '15 K')
    const draft = openReport({ calculatorId: 'cabinet', title: 'Cabinet heat', assumptions: ['Steady natural convection. The film coefficient is yours.'], references: ['ΔT = P / (h A).'] }, ctx)
    draft.step({ symbol: '\\Delta T', name: 'Rise', latex: String.raw`\Delta T=P/(hA)`, expr: div(n(power, 'W'), mul(n(film, 'W/(m^2·K)'), n(area, 'm^2'))), unit: 'K', highlight: true, matches: rise })
    draft.check({ name: 'Rise versus the limit', margin: limit / rise, criterion: 'allowed rise / computed rise', pass: rise <= limit })
    return draft.finish()
  },
  poka: (values, ctx) => {
    const keys = ['way', 'missing', 'fastener', 'order']
    const filled = keys.filter((key) => (values[key] ?? 'x').trim()).length
    const draft = openReport({ calculatorId: 'poka', title: 'Poka-yoke', assumptions: ['A mechanical block comes before a sensor. Pass is every mistake on the list having an answer.'], references: ['Four mistakes. A sensor is only the backup.'] }, ctx)
    draft.step({ symbol: 'n', name: 'Mistakes with a mechanical block', latex: 'n', expr: n(filled, '1'), unit: '1', highlight: true, matches: filled })
    draft.check({ name: 'Every mistake has a block', margin: filled / keys.length, criterion: '4 of 4', pass: filled === keys.length })
    return draft.finish()
  },
  cli: (values, ctx) => {
    const li1 = si(values, 'li1', 'dimensionless', '0.8')
    const li2 = si(values, 'li2', 'dimensionless', '0.4')
    const f1 = si(values, 'f1', 'frequency', '2 /min') * 60
    const f2 = si(values, 'f2', 'frequency', '2 /min') * 60
    const cli = screeningCli(li1, f1, li2, f2)
    const draft = openReport({ calculatorId: 'cli', title: 'Composite lift', assumptions: ['Two-task screening. The larger LI is primary. Not the full NIOSH worksheet.'], references: ['CLI = LI1 + LI2 × f2 / (f1 + f2), with the larger index first.'] }, ctx)
    draft.step({
      symbol: 'CLI',
      name: 'Composite lifting index',
      latex: String.raw`CLI=LI_1+LI_2 f_2/(f_1+f_2)`,
      expr: add(n(Math.max(li1, li2), '1'), mul(n(Math.min(li1, li2), '1'), div(n(li1 >= li2 ? f2 : f1, '1/min'), add(n(f1, '1/min'), n(f2, '1/min'))))),
      unit: '1',
      highlight: true,
      matches: cli,
    })
    draft.check({ name: 'CLI versus 1', margin: 1 / cli, criterion: 'CLI ≤ 1', pass: cli <= 1 })
    return draft.finish()
  },
  weibull: (values, ctx) => {
    const time = si(values, 'time', 'time', '1000 h')
    const scale = si(values, 'scale', 'time', '5000 h')
    const shape = si(values, 'shape', 'dimensionless', '2')
    const reliability = weibullReliability(time, scale, shape)
    return simpleProduct('weibull', 'Weibull reliability', String.raw`R=\exp(-(t/\eta)^\beta)`, 'R', 'Reliability', exp(neg(pow(div(n(time, 's'), n(scale, 's')), shape))), '1', ['Two-parameter Weibull. No failure-free life.'], ['R = exp(−(t/η)^β).'], ctx, reliability)
  },
  doe: (values, ctx) => {
    const low = (values.low || '1, 3').split(/[,\s]+/).filter(Boolean).map(Number)
    const high = (values.high || '5, 7').split(/[,\s]+/).filter(Boolean).map(Number)
    const effect = twoLevelEffect(low, high)
    const mean = (rows: number[]) => rows.reduce((sum, value) => sum + value, 0) / rows.length
    return simpleProduct('doe', 'Two-level effect', String.raw`E=\bar y_+-\bar y_-`, 'E', 'Effect', sub(n(mean(high), '1'), n(mean(low), '1')), '1', ['One factor, two levels. The effect is the difference of the means.'], ['E = mean(high) − mean(low).'], ctx, effect)
  },
  smed: (values, ctx) => {
    const internal = (values.internal || '12\n8\n5').split(/\s+/).filter(Boolean).map(Number)
    const external = (values.external || '4').split(/\s+/).filter(Boolean).map(Number)
    const moved = si(values, 'moved', 'time', '6 min') / 60
    const result = smedSplit(internal, external, moved)
    return simpleProduct('smed', 'Changeover', 'saved = moved', 'saved', 'Minutes off the stopped clock', n(result.saved, 'min'), 'min', ['Moving minutes outside does not delete them. It takes them off the stopped clock.'], ['Saved stopped time equals the minutes you marked as movable, when they fit inside the internal pile.'], ctx, result.saved)
  },
  sheet: (values, ctx) => {
    const angleDeg = si(values, 'angle', 'angle', '90 deg') * (180 / Math.PI)
    const radius = si(values, 'radius', 'length', '2 mm')
    const thickness = si(values, 'thickness', 'length', '1.5 mm')
    const k = si(values, 'k', 'dimensionless', '0.4')
    const flangeA = si(values, 'flangeA', 'length', '20 mm')
    const flangeB = si(values, 'flangeB', 'length', '30 mm')
    const bends = Math.round(si(values, 'bends', 'dimensionless', '1'))
    const ba = bendAllowance(angleDeg, radius, k, thickness)
    const ossb = outsideSetback(angleDeg, radius, thickness)
    const bd = bendDeduction(angleDeg, radius, k, thickness)
    const flat = flatFromOutside(flangeA, flangeB, bends, bd)
    const material = sheetMaterial(values.material || '5052-h32')
    const draft = openReport({
      calculatorId: 'sheet',
      title: 'Sheet metal',
      assumptions: [
        'Bend allowance is the neutral-axis arc. Outside flanges meet at a sharp apex, and the flat subtracts one deduction per bend.',
        'K is the value you entered. The R/T table is only a starting point until a coupon is bent on the real die.',
      ],
      references: ['BA = θ(π/180)(R + K T). OSSB = tan(θ/2)(R + T). BD = 2·OSSB − BA.'],
    }, ctx)
    put(draft, values, 'angle', 'Bend angle', 'deg', '90 deg')
    put(draft, values, 'radius', 'Inside radius', 'mm', '2 mm')
    put(draft, values, 'thickness', 'Thickness', 'mm', '1.5 mm')
    put(draft, values, 'k', 'K-factor', '1', '0.4')
    draft.step({
      symbol: 'BA',
      name: 'Bend allowance',
      latex: String.raw`BA=\theta(\pi/180)(R+KT)`,
      expr: mul(n((angleDeg * Math.PI) / 180, 'rad'), add(n(radius, 'm'), mul(n(k, '1'), n(thickness, 'm')))),
      unit: 'm',
      matches: ba,
    })
    draft.step({
      symbol: 'OSSB',
      name: 'Outside setback',
      latex: String.raw`OSSB=\tan(\theta/2)(R+T)`,
      expr: mul(n(Math.tan(((angleDeg * Math.PI) / 180) / 2), '1'), add(n(radius, 'm'), n(thickness, 'm'))),
      unit: 'm',
      matches: ossb,
    })
    draft.step({
      symbol: 'BD',
      name: 'Bend deduction',
      latex: String.raw`BD=2\cdot OSSB-BA`,
      expr: sub(mul(n(2, '1'), n(ossb, 'm')), n(ba, 'm')),
      unit: 'm',
      matches: bd,
    })
    draft.step({
      symbol: 'L',
      name: 'Flat length',
      latex: String.raw`L=A+B-n\cdot BD`,
      expr: sub(add(n(flangeA, 'm'), n(flangeB, 'm')), mul(n(bends, '1'), n(bd, 'm'))),
      unit: 'm',
      highlight: true,
      matches: flat,
    })
    const minimum = minInsideRadius(material.id, thickness)
    draft.check({ name: `${material.name} minimum inside radius`, margin: radius / minimum, criterion: `${material.minRadiusOverT}×T`, pass: radius + 1e-12 >= minimum })
    if ((values.solve ?? 'forward') !== 'forward') {
      draft.rearranged(String.raw`K=BA/(\theta T)-R/T`)
    }
    return draft.finish()
  },
  ppap: (values, ctx) => {
    const ids = ['records', 'change', 'flow', 'fmea', 'plan', 'msa', 'dims', 'certs', 'warrant']
    const present = ids.filter((id) => values[id] === 'yes').length
    const draft = openReport({ calculatorId: 'ppap', title: 'PPAP outline', assumptions: ['A contents list, not the AIAG manual and not a warrant.'], references: ['Nine packet elements. Present means you marked the box.'] }, ctx)
    draft.step({ symbol: 'n', name: 'Elements marked present', latex: 'n', expr: n(present, '1'), unit: '1', highlight: true, matches: present })
    draft.check({ name: 'Packet complete', margin: present / ids.length, criterion: '9 of 9 elements marked', pass: present === ids.length })
    return draft.finish()
  },
}

export function buildWorkedReport(id: string, values: Record<string, string> = {}, ctx: ReportContext = {}): WorkedReport {
  const builder = BUILDERS[id as CalculatorId]
  if (!builder) throw new Error(`No worked report for ${id}.`)
  return builder(values, ctx)
}

export function calculatorReportIds(): CalculatorId[] {
  return Object.keys(BUILDERS) as CalculatorId[]
}

void finish
void neg
