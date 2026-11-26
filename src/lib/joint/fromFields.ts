import { materialById, ultimatePa, yieldPa } from '@/data/materials'
import { nominalMeters, tensileStressArea, type BoltGrade } from '@/lib/bolts'
import { fastenerElastic, gradeById, gripSplit, isoWasher, JOINT_THREADS, standardThreadLength } from '@/lib/joint/catalog'
import { analyzeJoint, type JointLayer, type JointResult } from '@/lib/joint/analyze'
import { jointDfm, type EngagementFamily } from '@/lib/joint/dfm'
import { circularPattern, linearPattern, parseCoordinates, rectangularPattern } from '@/lib/joint/pattern'
import { read } from '@/modules/calculators/read'

function whole(value: number, label: string): number {
  const rounded = Math.round(value)
  if (Math.abs(value - rounded) > 1e-6) throw new Error(`${label} must be a whole number.`)
  return rounded
}

function degrees(values: Record<string, string>, key: string, label: string): number {
  return (read(values, key, 'angle', label) * 180) / Math.PI
}

function layer(values: Record<string, string>, index: number, modulusOverride: number | null): JointLayer {
  if (values[`l${index}`] === 'custom') {
    return {
      name: values[`l${index}name`] || 'Custom material',
      thickness: read(values, `l${index}t`, 'length', `Layer ${index + 1} thickness`),
      modulus: modulusOverride ?? read(values, `l${index}e`, 'pressure', `Layer ${index + 1} modulus`),
      yield: read(values, `l${index}sy`, 'pressure', `Layer ${index + 1} yield`),
      ultimate: read(values, `l${index}su`, 'pressure', `Layer ${index + 1} ultimate`),
      alpha: read(values, `l${index}cte`, 'cte', `Layer ${index + 1} expansion`),
    }
  }
  const material = materialById(values[`l${index}`] ?? '')
  if (!material) throw new Error(`Pick a material for layer ${index + 1}.`)
  const yieldStrength = yieldPa(material)
  const ultimate = ultimatePa(material)
  if (yieldStrength == null || ultimate == null) throw new Error(`${material.name} has no yield and ultimate. Pick another material.`)
  return {
    name: material.name,
    thickness: read(values, `l${index}t`, 'length', `Layer ${index + 1} thickness`),
    modulus: modulusOverride ?? material.youngGPa * 1e9,
    yield: yieldStrength,
    ultimate,
    alpha: material.ctePerK,
  }
}

function strengths(grade: BoltGrade, diameter: number): { yield: number; ultimate: number; proof: number } {
  return { yield: grade.yield(diameter), ultimate: grade.ultimate(diameter), proof: grade.proof(diameter) }
}

/** Turn the calculator draft into a joint result. Throws a message a field or a callout can show. */
export function jointFromFields(values: Record<string, string>): JointResult {
  const known = (key: string) => values[`use:${key}`] !== 'no'
  const skipped: string[] = []
  if (!known('thermal')) skipped.push('thermal range')
  if (!known('gasket')) skipped.push('gasket')
  if (!known('scatter')) skipped.push('preload scatter')
  if (!known('dowels')) skipped.push('dowels')
  if (!known('plate')) skipped.push('edge distance')
  if (!known('prying')) skipped.push('prying')
  if (!known('fatigue')) skipped.push('fatigue')
  if (!known('emodulus')) skipped.push('modulus override')
  const customFastener = values.size === 'custom'
  const thread = customFastener ? undefined : JOINT_THREADS.find((entry) => entry.id === values.size)
  if (!customFastener && !thread) throw new Error('Pick a fastener size.')
  const grade = gradeById(values.grade ?? '')
  if (!customFastener && !grade) throw new Error('Pick a property class.')
  if (thread && grade && grade.system !== 'both' && grade.system !== thread.system) throw new Error('That property class does not match the thread system.')

  const diameter = thread ? nominalMeters(thread) : read(values, 'customNominal', 'length', 'Nominal')
  const pitch = thread ? (thread.unit === 'mm' ? thread.pitch / 1000 : 0.0254 / thread.pitch) : read(values, 'customPitch', 'length', 'Pitch')
  const elastic = fastenerElastic(grade?.id ?? '8.8')
  const bolt = customFastener
    ? {
        yield: read(values, 'customYield', 'pressure', 'Yield'),
        ultimate: read(values, 'customUltimate', 'pressure', 'Ultimate'),
        proof: read(values, 'customProof', 'pressure', 'Proof'),
      }
    : strengths(grade!, diameter)
  const notes: string[] = [elastic.note, grade?.note ?? 'Custom fastener. Strengths are the ones you entered.']

  const count = whole(read(values, 'layers', 'dimensionless', 'Layer count'), 'Layer count')
  if (count < 1 || count > 6) throw new Error('Use 1 to 6 layers.')
  const overrideText = (values.eOverride ?? '').trim()
  const modulusOverride = known('emodulus') && overrideText ? read(values, 'eOverride', 'pressure', 'Modulus override') : null
  const structural = Array.from({ length: count }, (_, index) => layer(values, index, modulusOverride))

  let face = 1.5 * diameter
  let washerThickness = 0
  if (values.washer === 'iso' && thread) {
    const row = isoWasher(thread.id)
    if (!row) notes.push(`No ISO 7089 washer is tabulated for ${thread.label}. The cone starts at 1.5 diameters.`)
    else {
      face = row.odM / 1000
      washerThickness = row.thicknessM / 1000
      notes.push(`ISO 7089 washer, ${row.odM} mm outside diameter and ${row.thicknessM} mm thick.`)
    }
  } else if (values.washer === 'custom') {
    face = read(values, 'washerOd', 'length', 'Washer outside diameter')
    washerThickness = read(values, 'washerT', 'length', 'Washer thickness')
    notes.push('Custom washer. The cone starts at the outside diameter you entered.')
  } else if (values.washer === 'iso') {
    notes.push('A saved fastener has no ISO washer row. The cone starts at 1.5 diameters.')
  } else {
    notes.push('No washer. The cone starts at 1.5 bolt diameters, which is Shigley’s head-face assumption.')
  }

  const washer: JointLayer = {
    name: 'Washer',
    thickness: washerThickness,
    modulus: 207e9,
    yield: 340e6,
    ultimate: 420e6,
    alpha: 12e-6,
  }
  const ends = values.washer === 'none' || washerThickness <= 0 ? 0 : values.washerEnds === 'head' ? 1 : 2
  const layers = [...structural]
  if (ends >= 1) layers.unshift(washer)
  if (ends === 2) layers.push({ ...washer })
  if (values.joint === 'tapped' && ends === 2) notes.push('A tapped hole does not use a nut-side washer. The extra washer is still in the grip because both ends were selected.')
  if (known('gasket') && values.gasket === 'yes') {
    layers.splice(Math.max(1, layers.length - 1), 0, {
      name: 'Gasket',
      thickness: read(values, 'gasketT', 'length', 'Gasket thickness'),
      modulus: read(values, 'gasketE', 'pressure', 'Gasket modulus'),
      yield: 5e6,
      ultimate: 15e6,
      alpha: read(values, 'gasketA', 'cte', 'Gasket expansion'),
    })
    notes.push('The gasket is in series with the plates. A soft gasket drops km and raises C.')
  }

  const pattern = values.pattern
  const bolts =
    pattern === 'circular'
      ? circularPattern(whole(read(values, 'count', 'dimensionless', 'Bolt count'), 'Bolt count'), read(values, 'radius', 'length', 'Bolt-circle radius'), degrees(values, 'start', 'Start angle'))
      : pattern === 'linear'
        ? linearPattern(whole(read(values, 'count', 'dimensionless', 'Bolt count'), 'Bolt count'), read(values, 'pitchX', 'length', 'Spacing'))
        : pattern === 'custom'
          ? parseCoordinates(values.points ?? '')
          : rectangularPattern(
              whole(read(values, 'cols', 'dimensionless', 'Columns'), 'Columns'),
              whole(read(values, 'rows', 'dimensionless', 'Rows'), 'Rows'),
              read(values, 'pitchX', 'length', 'Column pitch'),
              read(values, 'pitchY', 'length', 'Row pitch'),
            )

  const length = read(values, 'length', 'length', 'Bolt length')
  const grip = layers.reduce((sum, entry) => sum + entry.thickness, 0)
  const threadLength = values.threadMode === 'custom' ? read(values, 'threadLength', 'length', 'Thread length') : standardThreadLength(length, diameter, thread?.system ?? 'metric')
  const split = gripSplit(grip, length, threadLength)
  const hole = read(values, 'hole', 'length', 'Hole diameter')
  const usePoint = values.usePoint === 'yes'
  const nut = values.nut && values.nut !== 'same' ? gradeById(values.nut) : grade
  if (!nut) throw new Error('Pick a nut property class.')
  const nutStrength = values.joint === 'tapped' ? structural[structural.length - 1] : null
  const internal = nutStrength
    ? { yield: nutStrength.yield, ultimate: nutStrength.ultimate }
    : strengths(nut, diameter)

  const result = analyzeJoint({
    bolts,
    diameter,
    pitch,
    tensileArea: thread ? tensileStressArea(thread) : read(values, 'customArea', 'area', 'Tensile area'),
    shankArea: (Math.PI / 4) * diameter * diameter,
    boltModulus: elastic.modulus,
    boltAlpha: elastic.alpha,
    proof: bolt.proof,
    boltYield: bolt.yield,
    boltUltimate: bolt.ultimate,
    layers,
    faceDiameter: face,
    holeDiameter: hole,
    coneHalfAngleDeg: degrees(values, 'cone', 'Cone half-angle'),
    shankInGrip: split.shank,
    threadInGrip: split.thread,
    axial: read(values, 'axial', 'force', 'Axial load'),
    shearX: read(values, 'shearX', 'force', 'Shear X'),
    shearY: read(values, 'shearY', 'force', 'Shear Y'),
    momentZ: usePoint ? 0 : read(values, 'momentZ', 'torque', 'In-plane moment'),
    momentX: known('prying') ? read(values, 'momentX', 'torque', 'Moment about x') : 0,
    momentY: known('prying') ? read(values, 'momentY', 'torque', 'Moment about y') : 0,
    loadPoint: usePoint
      ? { x: read(values, 'loadX', 'length', 'Load point x'), y: read(values, 'loadY', 'length', 'Load point y') }
      : null,
    limitFactor: read(values, 'limitFactor', 'dimensionless', 'Limit load factor'),
    ultimateFactor: read(values, 'ultimateFactor', 'dimensionless', 'Ultimate load factor'),
    preloadMode: values.preloadMode === 'friction' ? 'friction' : 'nut-factor',
    torque: read(values, 'torque', 'torque', 'Torque'),
    nutFactor: values.preloadMode === 'friction' ? 0.2 : read(values, 'k', 'dimensionless', 'Nut factor'),
    threadFriction: values.preloadMode === 'friction' ? read(values, 'muT', 'dimensionless', 'Thread friction') : 0.15,
    headFriction: values.preloadMode === 'friction' ? read(values, 'muC', 'dimensionless', 'Under-head friction') : 0.15,
    alphaA: known('scatter') ? read(values, 'alphaA', 'dimensionless', 'Tightening factor') : 1,
    embed: read(values, 'embed', 'length', 'Embedding'),
    deltaT: known('thermal') ? read(values, 'deltaT', 'deltaTemp', 'Temperature change') : 0,
    interfaces: whole(read(values, 'interfaces', 'dimensionless', 'Friction interfaces'), 'Friction interfaces'),
    friction: read(values, 'mu', 'dimensionless', 'Joint friction'),
    factorYield: read(values, 'fsy', 'dimensionless', 'Yield factor of safety'),
    factorUltimate: read(values, 'fsu', 'dimensionless', 'Ultimate factor of safety'),
    factorSeparation: read(values, 'fsep', 'dimensionless', 'Separation factor of safety'),
    threadsInShear: values.shearPlane === 'thread',
    engagement: read(values, 'engagement', 'length', 'Thread engagement'),
    internalYield: internal.yield,
    internalUltimate: internal.ultimate,
    bearingYield: structural[0]?.yield ?? bolt.yield,
    endurance: known('fatigue') && values.enduranceMode === 'entered' ? read(values, 'se', 'pressure', 'Endurance') : null,
    threadCut: known('fatigue') && values.threadFinish === 'cut',
    evaluateFatigue: known('fatigue'),
    kMin: known('scatter') && values.kBand === 'yes' ? read(values, 'kMin', 'dimensionless', 'Low nut factor') : undefined,
    kMax: known('scatter') && values.kBand === 'yes' ? read(values, 'kMax', 'dimensionless', 'High nut factor') : undefined,
    dowelCount: known('dowels') && values.dowels === 'yes' ? whole(read(values, 'dowelN', 'dimensionless', 'Dowel count'), 'Dowel count') : 0,
    dowelDiameter: known('dowels') && values.dowels === 'yes' ? read(values, 'dowelD', 'length', 'Dowel diameter') : undefined,
    dowelThickness: known('dowels') && values.dowels === 'yes' ? read(values, 'dowelT', 'length', 'Dowel bearing thickness') : undefined,
    dowelYield: known('dowels') && values.dowels === 'yes' ? read(values, 'dowelSy', 'pressure', 'Dowel yield') : undefined,
    thermalRange: known('thermal') && (values.tCold ?? '').trim() && (values.tHot ?? '').trim()
      ? {
          cold: read(values, 'tCold', 'deltaTemp', 'Cold temperature'),
          hot: read(values, 'tHot', 'deltaTemp', 'Hot temperature'),
          steps: 5,
        }
      : undefined,
  })

  const needed = values.joint === 'tapped' ? grip - (structural[structural.length - 1]?.thickness ?? 0) + read(values, 'engagement', 'length', 'Thread engagement') : grip + 0.8 * diameter
  if (length + 1e-9 < needed) {
    notes.push(values.joint === 'tapped'
      ? 'The bolt is shorter than the top layers plus the engagement. This is a screen, not a grip-length code check.'
      : 'The bolt is shorter than the grip plus about 0.8 diameters of nut. Confirm the nut height.')
  }
  if (split.thread <= 0) notes.push('The standard thread length does not reach the grip. Shear is on the shank.')
  if (known('scatter') && values.kBand === 'yes') notes.push('Nut-factor range sets the preload band. α_A is not applied on top of it.')
  if (skipped.length) notes.push(`Not evaluated (input off): ${skipped.join(', ')}.`)
  if (result.governing) notes.push('Margins use the worst preload on the temperature range. The single temperature change is not added as well.')
  const plateWidth = known('plate') && (values.plateW ?? '').trim() ? read(values, 'plateW', 'length', 'Plate width') : null
  const plateHeight = known('plate') && (values.plateH ?? '').trim() ? read(values, 'plateH', 'length', 'Plate height') : null
  const tapped = values.joint === 'tapped' ? materialById(values[`l${count - 1}`] ?? '') : null
  const family: EngagementFamily = tapped?.family === 'aluminum' ? 'aluminum' : tapped?.family === 'polymer' || tapped?.family === 'composite' ? 'other' : 'steel'
  notes.push(...jointDfm({
    bolts,
    diameter,
    threadId: thread?.id ?? values.size ?? '',
    engagement: read(values, 'engagement', 'length', 'Thread engagement'),
    family,
    plateWidth,
    plateHeight,
  }))
  result.skipped = skipped
  result.warnings.unshift(...notes)
  return result
}
