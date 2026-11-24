import type { ReactElement } from 'react'
import type { CalculatorId } from '@/data/catalog'
import { BeamCalc } from '@/modules/calculators/BeamCalc'
import { BoltCalc } from '@/modules/calculators/BoltCalc'
import { BucklingCalc } from '@/modules/calculators/BucklingCalc'
import { EquationCalc } from '@/modules/calculators/EquationCalc'
import { MotorCalc } from '@/modules/calculators/MotorCalc'
import { PneumaticCalc } from '@/modules/calculators/PneumaticCalc'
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
}
