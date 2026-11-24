import type { Dimension } from '@/lib/units'
import { fromSi, tryFromSi } from '@/lib/units'

export function sig(value: number, digits = 4): string {
  if (!Number.isFinite(value)) return '—'
  if (value === 0) return '0'
  const absolute = Math.abs(value)
  if (absolute >= 1e6 || absolute < 1e-3) {
    return value.toExponential(digits - 1).replace('e+', 'e')
  }
  const rounded = Number(absolute.toPrecision(digits))
  const text = rounded.toString()
  return value < 0 ? `-${text}` : text
}

export function formatSf(value: number): string {
  if (!Number.isFinite(value)) return '—'
  if (value >= 10000) return '> 10000'
  if (value >= 100) return value.toFixed(0)
  if (value >= 10) return value.toFixed(1)
  return value.toFixed(2)
}

export type QuantityText = {
  primary: string
  secondary: string
}

function pair(primary: string, secondary: string): QuantityText {
  return { primary, secondary }
}

export function formatQuantity(value: number, dimension: Dimension): QuantityText {
  if (!Number.isFinite(value)) return pair('—', '—')
  switch (dimension) {
    case 'length': {
      const mm = fromSi(value, 'm', 'mm')
      const inches = fromSi(value, 'm', 'in')
      return pair(`${sig(mm)} mm`, `${sig(inches)} in`)
    }
    case 'area': {
      const mm2 = fromSi(value, 'm^2', 'mm^2')
      const in2 = fromSi(value, 'm^2', 'in^2')
      return pair(`${sig(mm2)} mm²`, `${sig(in2)} in²`)
    }
    case 'force': {
      const n = value
      const lbf = fromSi(value, 'N', 'lbf')
      const primary = Math.abs(n) >= 5000 ? `${sig(n / 1000)} kN` : `${sig(n)} N`
      return pair(primary, `${sig(lbf)} lbf`)
    }
    case 'mass': {
      const lb = fromSi(value, 'kg', 'lb')
      return pair(`${sig(value)} kg`, `${sig(lb)} lb`)
    }
    case 'time':
      return Math.abs(value) < 1
        ? pair(`${sig(value * 1000)} ms`, `${sig(value)} s`)
        : pair(`${sig(value)} s`, `${sig(value * 1000)} ms`)
    case 'pressure': {
      const mpa = value / 1e6
      const psi = fromSi(value, 'Pa', 'psi')
      const us = Math.abs(psi) >= 1000 ? `${sig(psi / 1000)} ksi` : `${sig(psi)} psi`
      const primary = Math.abs(mpa) >= 1000 ? `${sig(mpa / 1000)} GPa` : `${sig(mpa)} MPa`
      return pair(primary, us)
    }
    case 'torque': {
      const lbfIn = fromSi(value, 'N m', 'lbf in')
      const lbfFt = fromSi(value, 'N m', 'lbf ft')
      const secondary = Math.abs(lbfIn) >= 1000 ? `${sig(lbfFt)} lbf·ft` : `${sig(lbfIn)} lbf·in`
      return pair(`${sig(value)} N·m`, secondary)
    }
    case 'secondMoment': {
      const mm4 = fromSi(value, 'm^4', 'mm^4')
      const in4 = fromSi(value, 'm^4', 'in^4')
      return pair(`${sig(in4)} in⁴`, `${sig(mm4)} mm⁴`)
    }
    case 'sectionModulus': {
      const mm3 = fromSi(value, 'm^3', 'mm^3')
      const in3 = fromSi(value, 'm^3', 'in^3')
      return pair(`${sig(in3)} in³`, `${sig(mm3)} mm³`)
    }
    case 'angle': {
      const deg = fromSi(value, 'rad', 'deg')
      return pair(`${sig(deg)}°`, `${sig(value)} rad`)
    }
    case 'angularVelocity': {
      const rpm = fromSi(value, 'rad/s', 'rpm')
      return pair(`${sig(rpm)} rpm`, `${sig(value)} rad/s`)
    }
    case 'speed': {
      const inchesPerS = fromSi(value, 'm/s', 'in/s')
      const primary = Math.abs(value) >= 1 ? `${sig(value)} m/s` : `${sig(value * 1000)} mm/s`
      return pair(primary, `${sig(inchesPerS)} in/s`)
    }
    case 'acceleration':
      return pair(`${sig(value)} m/s²`, `${sig(value / 9.80665)} g`)
    case 'density': {
      const gcc = value / 1000
      const lbIn = tryFromSi(value, 'kg/m^3', 'lb/in^3')
      return pair(`${sig(gcc)} g/cm³`, lbIn == null ? '—' : `${sig(lbIn)} lb/in³`)
    }
    case 'massMoment': {
      const gcm2 = value * 1e7
      return pair(`${sig(value)} kg·m²`, `${sig(gcm2)} g·cm²`)
    }
    case 'stiffness': {
      const nPerMm = value / 1000
      const lbfPerIn = tryFromSi(value, 'N/m', 'lbf/in')
      return pair(`${sig(nPerMm)} N/mm`, lbfPerIn == null ? '—' : `${sig(lbfPerIn)} lbf/in`)
    }
    case 'frequency':
      return pair(`${sig(value)} Hz`, `${sig(value * 60)} /min`)
    case 'power': {
      const hp = tryFromSi(value, 'W', 'hp')
      return pair(`${sig(value)} W`, hp == null ? '—' : `${sig(hp)} hp`)
    }
    case 'cte': {
      const micro = value * 1e6
      return pair(`${sig(micro)} µm/m·K`, `${sig(micro / 1.8)} µin/in·°F`)
    }
    case 'deltaTemp': {
      const f = (value * 9) / 5
      return pair(`${sig(value)} K`, `${sig(f)} °F`)
    }
    case 'thermalConductivity':
      return pair(`${sig(value)} W/m·K`, 'thermal conductivity')
    case 'dimensionless':
      return Math.abs(value) > 0 && Math.abs(value) < 1
        ? pair(sig(value), `${sig(value * 100)}%`)
        : pair(sig(value), '')
    case 'forcePerLength': {
      const lbfPerIn = tryFromSi(value, 'N/m', 'lbf/in')
      return pair(`${sig(value)} N/m`, lbfPerIn == null ? '—' : `${sig(lbfPerIn)} lbf/in`)
    }
    case 'linearDensity': {
      const lbPerFt = tryFromSi(value, 'kg/m', 'lb/ft')
      return pair(`${sig(value)} kg/m`, lbPerFt == null ? '—' : `${sig(lbPerFt)} lb/ft`)
    }
    case 'perLength': {
      const perIn = tryFromSi(value, 'm^-1', 'in^-1')
      return pair(`${sig(value)} /m`, perIn == null ? '—' : `${sig(perIn)} /in`)
    }
  }
}
