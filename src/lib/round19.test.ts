import { describe, expect, it } from 'vitest'
import { analyzeTrain, outputRpmForRatio, teethForOutputRpm, TRAIN_PRESETS } from '@/lib/machine/train'
import { searchBench } from '@/lib/search'

const compound = TRAIN_PRESETS.compound

describe('gear train', () => {
  it('reduces 1500 rpm by 9 through 20/60 and a compound 15/45', () => {
    const train = analyzeTrain({
      gears: compound,
      inputRpm: 1500,
      inputTorqueNm: 10,
      inputPowerW: null,
      meshEfficiency: null,
    })
    expect(train.outputRpm).toBeCloseTo(166.6667, 3)
    expect(train.speedRatio).toBeCloseTo(9, 6)
    expect(train.torqueRatio).toBeCloseTo(9, 6)
    expect(train.outputTorqueNm).toBeCloseTo(90, 6)
    expect(train.outputDirection).toBe(1)
    expect(train.meshes).toHaveLength(2)
    expect(train.meshes[0]?.centerM).toBeCloseTo(0.08, 6)
    expect(train.meshes[0]?.pitchLineMps).toBeCloseTo(Math.PI, 6)
    expect(train.gears[2]?.rpm).toBeCloseTo(500, 6)
    expect(train.gears[2]?.shaft).toBe(train.gears[1]?.shaft)
  })

  it('keeps the ratio when an idler is inserted and flips the direction back', () => {
    const direct = analyzeTrain({
      gears: [
        { id: 'a', teeth: 20, moduleMm: 2, join: 'input' },
        { id: 'b', teeth: 60, moduleMm: 2, join: 'mesh' },
      ],
      inputRpm: 1500,
      inputTorqueNm: 4,
      inputPowerW: null,
      meshEfficiency: null,
    })
    const idler = analyzeTrain({
      gears: TRAIN_PRESETS.idler,
      inputRpm: 1500,
      inputTorqueNm: 4,
      inputPowerW: null,
      meshEfficiency: null,
    })
    expect(idler.speedRatio).toBeCloseTo(direct.speedRatio, 6)
    expect(idler.outputRpm).toBeCloseTo(direct.outputRpm, 6)
    expect(idler.torqueRatio).toBeCloseTo(direct.torqueRatio, 6)
    expect(direct.outputDirection).toBe(-1)
    expect(idler.outputDirection).toBe(1)
    expect(idler.meshes[0]?.idler).toBe(true)
  })

  it('compounds mesh efficiency into torque and power, not into speed', () => {
    const ideal = analyzeTrain({ gears: compound, inputRpm: 1500, inputTorqueNm: 10, inputPowerW: null, meshEfficiency: null })
    const lossy = analyzeTrain({ gears: compound, inputRpm: 1500, inputTorqueNm: 10, inputPowerW: null, meshEfficiency: 0.98 })
    expect(lossy.speedRatio).toBeCloseTo(ideal.speedRatio, 6)
    expect(lossy.torqueRatio).toBeCloseTo(9 * 0.98 * 0.98, 6)
    expect(lossy.outputPowerW).toBeCloseTo(ideal.outputPowerW * 0.98 * 0.98, 6)
  })

  it('solves the last tooth count for a target output speed and the speed for a target ratio', () => {
    const solved = teethForOutputRpm(compound, 1500, 1500 / 9)
    expect(solved.exact).toBeCloseTo(45, 6)
    expect(solved.nearest).toBe(45)
    const rebuilt = compound.map((gear, index) => (index === compound.length - 1 ? { ...gear, teeth: solved.nearest } : gear))
    const again = analyzeTrain({ gears: rebuilt, inputRpm: 1500, inputTorqueNm: 1, inputPowerW: null, meshEfficiency: null })
    expect(again.outputRpm).toBeCloseTo(1500 / 9, 4)
    expect(outputRpmForRatio(1500, 9)).toBeCloseTo(166.6667, 3)
  })

  it('flags a mesh whose modules differ and still keeps the tooth ratio', () => {
    const train = analyzeTrain({
      gears: [
        { id: 'a', teeth: 20, moduleMm: 2, join: 'input' },
        { id: 'b', teeth: 40, moduleMm: 2.5, join: 'mesh' },
      ],
      inputRpm: 1000,
      inputTorqueNm: 1,
      inputPowerW: null,
      meshEfficiency: null,
    })
    expect(train.meshes[0]?.moduleMismatch).toBe(true)
    expect(train.speedRatio).toBeCloseTo(2, 6)
    const idler = analyzeTrain({
      gears: TRAIN_PRESETS.idler.map((gear) => (gear.id === 'g2' ? { ...gear, teeth: 48 } : gear)),
      inputRpm: 1500,
      inputTorqueNm: 4,
      inputPowerW: null,
      meshEfficiency: null,
    })
    expect(idler.speedRatio).toBeCloseTo(3, 6)
    expect(idler.outputDirection).toBe(1)
  })

  it('is findable as a gearbox, a reduction, an idler, or a compound train', () => {
    for (const query of ['gear train', 'gearbox', 'reduction', 'ratio', 'idler', 'compound']) {
      expect(searchBench(query).some((hit) => hit.id === 'train'), query).toBe(true)
    }
  })
})
