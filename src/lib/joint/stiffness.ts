/**
 * Bolt and member stiffness, Shigley Chapter 8.
 * The bolt is the shank and the thread inside the grip, in series.
 * Members are 30° frusta (unless you change the angle) growing from both ends and meeting at mid-grip.
 */

export type StiffnessLayer = { thickness: number; modulus: number }

export function boltStiffness(shankArea: number, tensileArea: number, modulus: number, shankLength: number, threadLength: number): number {
  if (!(shankArea > 0) || !(tensileArea > 0) || !(modulus > 0)) throw new Error('Bolt area and modulus must be positive.')
  if (shankLength < 0 || threadLength < 0) throw new Error('Grip lengths cannot be negative.')
  if (shankLength + threadLength <= 0) throw new Error('The grip length must be positive.')
  if (shankLength <= 0) return (tensileArea * modulus) / threadLength
  if (threadLength <= 0) return (shankArea * modulus) / shankLength
  return (shankArea * tensileArea * modulus) / (shankArea * threadLength + tensileArea * shankLength)
}

/** One hollow frustum. D is the small-end (bearing face) diameter. */
export function frustumStiffness(modulus: number, diameter: number, face: number, thickness: number, alphaRad: number): number {
  if (!(modulus > 0) || !(diameter > 0) || !(thickness > 0)) throw new Error('Modulus, diameter, and thickness must be positive.')
  if (!(face > diameter)) throw new Error('The bearing face must be larger than the bolt hole diameter used in the cone.')
  const tan = Math.tan(alphaRad)
  if (!(tan > 0)) throw new Error('The cone half-angle must be between 0° and 90°.')
  const top = (2 * thickness * tan + face - diameter) * (face + diameter)
  const bottom = (2 * thickness * tan + face + diameter) * (face - diameter)
  if (!(top > 0) || !(bottom > 0)) throw new Error('The cone does not fit this face diameter and thickness.')
  return (Math.PI * modulus * diameter * tan) / Math.log(top / bottom)
}

/**
 * Member stack. Each end grows a cone to the midplane; a layer that crosses the midplane is split.
 * Layers are in series. Identical plates reproduce Shigley's two-frustum formula.
 */
export function memberStiffness(layers: StiffnessLayer[], diameter: number, face: number, alphaRad: number): number {
  if (layers.length < 1) throw new Error('Add at least one clamped layer.')
  const grip = layers.reduce((sum, layer) => sum + layer.thickness, 0)
  if (!(grip > 0)) throw new Error('Grip must be positive.')
  const mid = grip / 2
  const fromEnd = (ordered: StiffnessLayer[]) => {
    let depth = 0
    let currentFace = face
    const rates: number[] = []
    for (const layer of ordered) {
      if (!(layer.thickness > 0) || !(layer.modulus > 0)) throw new Error('Each layer needs a positive thickness and modulus.')
      let remaining = layer.thickness
      while (remaining > 1e-12 && depth < mid - 1e-12) {
        const take = Math.min(remaining, mid - depth)
        rates.push(frustumStiffness(layer.modulus, diameter, currentFace, take, alphaRad))
        currentFace += 2 * take * Math.tan(alphaRad)
        depth += take
        remaining -= take
      }
    }
    return rates
  }
  const rates = [...fromEnd(layers), ...fromEnd([...layers].reverse())]
  if (rates.length < 1) throw new Error('The member stack produced no cone.')
  const compliance = rates.reduce((sum, rate) => sum + 1 / rate, 0)
  return 1 / compliance
}

/** Parallel combination kb·km/(kb+km). Embedding and temperature act through this spring. */
export function jointSpring(boltStiffnessN: number, memberStiffnessN: number): number {
  if (!(boltStiffnessN > 0) || !(memberStiffnessN > 0)) throw new Error('Bolt and member stiffness must be positive.')
  return (boltStiffnessN * memberStiffnessN) / (boltStiffnessN + memberStiffnessN)
}

export function jointFactor(boltStiffnessN: number, memberStiffnessN: number): number {
  return boltStiffnessN / (boltStiffnessN + memberStiffnessN)
}
