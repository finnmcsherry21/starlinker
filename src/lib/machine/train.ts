import { requireFinite } from '@/lib/validate'

export type TrainJoin = 'input' | 'mesh' | 'compound' | 'idler'

export type TrainGear = {
  id: string
  teeth: number
  /** Module in millimetres. Meshing gears have to share it. */
  moduleMm: number
  join: TrainJoin
}

export type TrainGearResult = {
  id: string
  teeth: number
  moduleMm: number
  join: TrainJoin
  shaft: number
  diameterM: number
  rpm: number
  direction: 1 | -1
  torqueNm: number
  powerW: number
  moduleMismatch: boolean
}

export type TrainMesh = {
  driverId: string
  drivenId: string
  idler: boolean
  teethRatio: number
  centerM: number
  pitchLineMps: number
  efficiency: number
  moduleMismatch: boolean
}

export type TrainAnalysis = {
  gears: TrainGearResult[]
  meshes: TrainMesh[]
  inputRpm: number
  outputRpm: number
  /** Input speed divided by output speed. Greater than 1 is a reduction. */
  speedRatio: number
  /** Output torque divided by input torque, after mesh losses. */
  torqueRatio: number
  outputDirection: 1 | -1
  inputPowerW: number
  outputPowerW: number
  outputTorqueNm: number
}

export type TrainRequest = {
  gears: TrainGear[]
  inputRpm: number
  inputTorqueNm: number | null
  inputPowerW: number | null
  /** Null is a perfect mesh. Otherwise every external mesh keeps this fraction of the power. */
  meshEfficiency: number | null
}

function positive(name: string, value: number): number {
  const number = requireFinite(name, value)
  if (!(number > 0)) throw new Error(`${name} must be positive.`)
  return number
}

export function analyzeTrain(input: TrainRequest): TrainAnalysis {
  if (input.gears.length < 2) throw new Error('A train needs at least two gears.')
  const rpmIn = positive('Input speed', input.inputRpm)
  const efficiency = input.meshEfficiency == null ? 1 : requireFinite('Mesh efficiency', input.meshEfficiency)
  if (!(efficiency > 0) || efficiency > 1) throw new Error('Mesh efficiency must be between 0 and 1.')
  const omega = (rpmIn * 2 * Math.PI) / 60
  let torque: number
  let power: number
  if (input.inputPowerW != null) {
    power = positive('Input power', input.inputPowerW)
    torque = power / omega
  } else if (input.inputTorqueNm != null) {
    torque = positive('Input torque', input.inputTorqueNm)
    power = torque * omega
  } else {
    throw new Error('Enter an input torque or an input power.')
  }

  const gears: TrainGearResult[] = []
  const meshes: TrainMesh[] = []
  let shaft = 0
  let direction: 1 | -1 = 1

  input.gears.forEach((gear, index) => {
    const teeth = positive(`${gear.id || 'Gear'} teeth`, gear.teeth)
    const moduleMm = positive(`${gear.id || 'Gear'} module`, gear.moduleMm)
    const diameterM = (moduleMm * teeth) / 1000
    const join: TrainJoin = index === 0 ? 'input' : gear.join === 'compound' || gear.join === 'idler' ? gear.join : 'mesh'
    if (index === 0) {
      gears.push({
        id: gear.id,
        teeth,
        moduleMm,
        join: 'input',
        shaft,
        diameterM,
        rpm: rpmIn,
        direction,
        torqueNm: torque,
        powerW: power,
        moduleMismatch: false,
      })
      return
    }
    const previous = gears[index - 1]
    if (!previous) throw new Error('The train is missing a gear.')
    if (join === 'compound') {
      gears.push({
        id: gear.id,
        teeth,
        moduleMm,
        join,
        shaft: previous.shaft,
        diameterM,
        rpm: previous.rpm,
        direction: previous.direction,
        torqueNm: previous.torqueNm,
        powerW: previous.powerW,
        moduleMismatch: false,
      })
      return
    }
    shaft += 1
    const moduleMismatch = Math.abs(moduleMm - previous.moduleMm) > 1e-9
    const teethRatio = teeth / previous.teeth
    const rpm = previous.rpm * (previous.teeth / teeth)
    direction = previous.direction === 1 ? -1 : 1
    const nextTorque = previous.torqueNm * teethRatio * efficiency
    const nextPower = previous.powerW * efficiency
    const centerM = (previous.diameterM + diameterM) / 2
    const pitchLineMps = Math.PI * previous.diameterM * (previous.rpm / 60)
    meshes.push({
      driverId: previous.id,
      drivenId: gear.id,
      idler: join === 'idler',
      teethRatio,
      centerM,
      pitchLineMps,
      efficiency,
      moduleMismatch,
    })
    gears.push({
      id: gear.id,
      teeth,
      moduleMm,
      join,
      shaft,
      diameterM,
      rpm,
      direction,
      torqueNm: nextTorque,
      powerW: nextPower,
      moduleMismatch,
    })
  })

  const output = gears[gears.length - 1]
  if (!output) throw new Error('A train needs at least two gears.')
  return {
    gears,
    meshes,
    inputRpm: rpmIn,
    outputRpm: output.rpm,
    speedRatio: rpmIn / output.rpm,
    torqueRatio: output.torqueNm / torque,
    outputDirection: output.direction,
    inputPowerW: power,
    outputPowerW: output.powerW,
    outputTorqueNm: output.torqueNm,
  }
}

/** Teeth on the last meshing gear that hit a target output speed. The driver of that mesh stays put. */
export function teethForOutputRpm(gears: TrainGear[], inputRpm: number, targetRpm: number, meshEfficiency: number | null = null): { exact: number; nearest: number } {
  const target = positive('Target speed', targetRpm)
  const probed = analyzeTrain({
    gears,
    inputRpm,
    inputTorqueNm: 1,
    inputPowerW: null,
    meshEfficiency,
  })
  let lastMesh = -1
  for (let index = probed.gears.length - 1; index >= 1; index -= 1) {
    const gear = probed.gears[index]
    if (gear && gear.join !== 'compound') {
      lastMesh = index
      break
    }
  }
  if (lastMesh < 1) throw new Error('The last gear has to mesh with something before its tooth count can set the speed.')
  const driven = probed.gears[lastMesh]
  const driver = probed.gears[lastMesh - 1]
  if (!driven || !driver) throw new Error('The last mesh is incomplete.')
  const exact = (driver.teeth * driver.rpm) / target
  return { exact, nearest: Math.max(1, Math.round(exact)) }
}

/** Output speed if the whole train were replaced by this input-over-output ratio. */
export function outputRpmForRatio(inputRpm: number, ratio: number): number {
  const speed = positive('Input speed', inputRpm)
  const reduction = positive('Ratio', ratio)
  return speed / reduction
}

export const TRAIN_PRESETS: Record<'single' | 'compound' | 'idler', TrainGear[]> = {
  single: [
    { id: 'g1', teeth: 20, moduleMm: 2, join: 'input' },
    { id: 'g2', teeth: 60, moduleMm: 2, join: 'mesh' },
  ],
  compound: [
    { id: 'g1', teeth: 20, moduleMm: 2, join: 'input' },
    { id: 'g2', teeth: 60, moduleMm: 2, join: 'mesh' },
    { id: 'g3', teeth: 15, moduleMm: 2, join: 'compound' },
    { id: 'g4', teeth: 45, moduleMm: 2, join: 'mesh' },
  ],
  idler: [
    { id: 'g1', teeth: 20, moduleMm: 2, join: 'input' },
    { id: 'g2', teeth: 30, moduleMm: 2, join: 'idler' },
    { id: 'g3', teeth: 60, moduleMm: 2, join: 'mesh' },
  ],
}

export type TrainRow = {
  id: string
  /** Raw dimensionless entry, so a half-typed tooth count can stay in the field. */
  teeth: string
  /** Raw length entry, for example `2 mm`. */
  module: string
  join: TrainJoin
}

export function rowsFromGears(gears: TrainGear[]): TrainRow[] {
  return gears.map((gear) => ({
    id: gear.id,
    teeth: String(gear.teeth),
    module: `${gear.moduleMm} mm`,
    join: gear.join,
  }))
}

export function serializeRows(rows: TrainRow[]): string {
  return rows.map((row) => [row.id, row.teeth, row.module, row.join].join('|')).join('\n')
}

export function parseRows(raw: string): TrainRow[] {
  const lines = raw.split('\n').map((line) => line.trim()).filter(Boolean)
  if (lines.length === 0) return rowsFromGears(TRAIN_PRESETS.compound)
  return lines.map((line, index) => {
    const [id, teeth, module, join] = line.split('|')
    const role: TrainJoin = join === 'compound' || join === 'idler' || join === 'input' || join === 'mesh' ? join : 'mesh'
    return {
      id: id || `g${index + 1}`,
      teeth: teeth ?? '',
      module: module ?? '',
      join: index === 0 ? 'input' : role === 'input' ? 'mesh' : role,
    }
  })
}

/** Replace the last gear that actually meshes. A compound gear shares a shaft, so its tooth count does not set the speed. */
export function withLastMeshTeeth(rows: TrainRow[], teeth: number): TrainRow[] {
  let index = rows.length - 1
  while (index > 0 && rows[index]?.join === 'compound') index -= 1
  return rows.map((row, rowIndex) => (rowIndex === index ? { ...row, teeth: String(teeth) } : row))
}
