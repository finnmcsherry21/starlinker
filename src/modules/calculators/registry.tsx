import type { ReactElement } from 'react'
import type { CalculatorId } from '@/data/catalog'
import { BeamCalc } from '@/modules/calculators/BeamCalc'
import { BoltCalc } from '@/modules/calculators/BoltCalc'
import { BucklingCalc } from '@/modules/calculators/BucklingCalc'
import { KtCalc, PatternCalc, ShaftCalc, WeldCalc } from '@/modules/calculators/ElementCalcs'
import { EquationCalc } from '@/modules/calculators/EquationCalc'
import { FitsCalc, PressCalc } from '@/modules/calculators/FitCalcs'
import { BallscrewCalc, BearingCalc } from '@/modules/calculators/LifeCalcs'
import { MotorCalc } from '@/modules/calculators/MotorCalc'
import { AirCalc, BudgetCalc, FixtureCalc, HertzCalc, PlateCalc, SafetyCalc, VacuumCalc } from '@/modules/calculators/PlantCalcs'
import { PneumaticCalc } from '@/modules/calculators/PneumaticCalc'
import { CabinetCalc, CarrierCalc, CliCalc, DoeCalc, FractureCalc, FrameCalc, MechanismCalc, MohrCalc, PipingCalc, PokaCalc, PpapCalc, RobotCalc, SmedCalc, StockCalc, WeibullCalc, WorksheetCalc } from '@/modules/calculators/GapCalcs'
import { BalanceCalc, CostCalc, DriveCalc, FinishCalc, FrequencyCalc, GageCalc, GdtCalc, NioshCalc } from '@/modules/calculators/QualityCalcs'
import { SectionCalc } from '@/modules/calculators/SectionCalc'
import { SpringCalc } from '@/modules/calculators/SpringCalc'
import { StressCalc } from '@/modules/calculators/StressCalc'
import { ThermalCalc } from '@/modules/calculators/ThermalCalc'

export const CALCULATOR_VIEWS: Record<CalculatorId, () => ReactElement> = {
  beam: BeamCalc,
  section: SectionCalc,
  stress: StressCalc,
  buckling: BucklingCalc,
  thermal: ThermalCalc,
  bolts: BoltCalc,
  spring: SpringCalc,
  pneumatic: PneumaticCalc,
  motor: MotorCalc,
  equation: EquationCalc,
  bearing: BearingCalc,
  ballscrew: BallscrewCalc,
  drive: DriveCalc,
  frequency: FrequencyCalc,
  fits: FitsCalc,
  press: PressCalc,
  shaft: ShaftCalc,
  kt: KtCalc,
  weld: WeldCalc,
  pattern: PatternCalc,
  plate: PlateCalc,
  hertz: HertzCalc,
  air: AirCalc,
  vacuum: VacuumCalc,
  budget: BudgetCalc,
  fixture: FixtureCalc,
  safety: SafetyCalc,
  niosh: NioshCalc,
  balance: BalanceCalc,
  cost: CostCalc,
  gage: GageCalc,
  finish: FinishCalc,
  gdt: GdtCalc,
  mohr: MohrCalc,
  frame: FrameCalc,
  fracture: FractureCalc,
  stock: StockCalc,
  worksheets: WorksheetCalc,
  mechanisms: MechanismCalc,
  robot: RobotCalc,
  carrier: CarrierCalc,
  piping: PipingCalc,
  cabinet: CabinetCalc,
  poka: PokaCalc,
  cli: CliCalc,
  weibull: WeibullCalc,
  doe: DoeCalc,
  smed: SmedCalc,
  ppap: PpapCalc,
}
