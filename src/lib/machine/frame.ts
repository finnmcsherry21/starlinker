import { requireFinite } from '@/lib/validate'

export type FrameNode = { x: number; y: number; fixU: boolean; fixV: boolean; fixR: boolean }
export type FrameMember = { i: number; j: number; modulus: number; area: number; inertia: number }
export type FrameLoad = { node: number; fx: number; fy: number; moment: number }

function localStiffness(length: number, modulus: number, area: number, inertia: number): number[][] {
  const ea = (modulus * area) / length
  const ei = modulus * inertia
  const l2 = length ** 2
  const l3 = length ** 3
  return [
    [ea, 0, 0, -ea, 0, 0],
    [0, (12 * ei) / l3, (6 * ei) / l2, 0, (-12 * ei) / l3, (6 * ei) / l2],
    [0, (6 * ei) / l2, (4 * ei) / length, 0, (-6 * ei) / l2, (2 * ei) / length],
    [-ea, 0, 0, ea, 0, 0],
    [0, (-12 * ei) / l3, (-6 * ei) / l2, 0, (12 * ei) / l3, (-6 * ei) / l2],
    [0, (6 * ei) / l2, (2 * ei) / length, 0, (-6 * ei) / l2, (4 * ei) / length],
  ]
}

function multiply(left: number[][], right: number[][]): number[][] {
  return left.map((row) => right[0].map((_, column) => row.reduce((sum, value, index) => sum + value * right[index][column], 0)))
}

function transpose(matrix: number[][]): number[][] {
  return matrix[0].map((_, column) => matrix.map((row) => row[column]))
}

function solveLinear(matrix: number[][], force: number[]): number[] {
  const size = force.length
  const rows = matrix.map((row, index) => [...row, force[index]])
  for (let column = 0; column < size; column += 1) {
    let pivot = column
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(rows[row][column]) > Math.abs(rows[pivot][column])) pivot = row
    }
    if (Math.abs(rows[pivot][column]) < 1e-14) throw new Error('The frame can move as a rigid body. Add a support.')
    ;[rows[column], rows[pivot]] = [rows[pivot], rows[column]]
    const scale = rows[column][column]
    for (let entry = column; entry <= size; entry += 1) rows[column][entry] /= scale
    for (let row = 0; row < size; row += 1) {
      if (row === column) continue
      const factor = rows[row][column]
      for (let entry = column; entry <= size; entry += 1) rows[row][entry] -= factor * rows[column][entry]
    }
  }
  return rows.map((row) => row[size])
}

/**
 * Plane frame of Euler beam elements, three degrees of freedom per node.
 * A one-element cantilever with a tip load returns PL³/3EI.
 */
export function frame2d(nodes: FrameNode[], members: FrameMember[], loads: FrameLoad[]): { ux: number; uy: number; rotation: number }[] {
  if (nodes.length < 2) throw new Error('A frame needs two nodes.')
  const size = nodes.length * 3
  const stiffness = Array.from({ length: size }, () => Array<number>(size).fill(0))
  const force = Array<number>(size).fill(0)
  for (const member of members) {
    const start = nodes[member.i]
    const end = nodes[member.j]
    if (!start || !end) throw new Error('A member points at a missing node.')
    const dx = end.x - start.x
    const dy = end.y - start.y
    const length = Math.hypot(dx, dy)
    if (!(length > 0)) throw new Error('A member has zero length.')
    const modulus = requireFinite('Modulus', member.modulus)
    const area = requireFinite('Area', member.area)
    const inertia = requireFinite('Inertia', member.inertia)
    if (!(modulus > 0) || !(area > 0) || !(inertia > 0)) throw new Error('Modulus, area, and inertia must be positive.')
    const local = localStiffness(length, modulus, area, inertia)
    const cosine = dx / length
    const sine = dy / length
    const transform = [
      [cosine, sine, 0, 0, 0, 0],
      [-sine, cosine, 0, 0, 0, 0],
      [0, 0, 1, 0, 0, 0],
      [0, 0, 0, cosine, sine, 0],
      [0, 0, 0, -sine, cosine, 0],
      [0, 0, 0, 0, 0, 1],
    ]
    const global = multiply(transpose(transform), multiply(local, transform))
    const dofs = [member.i * 3, member.i * 3 + 1, member.i * 3 + 2, member.j * 3, member.j * 3 + 1, member.j * 3 + 2]
    dofs.forEach((row, rowIndex) => {
      dofs.forEach((column, columnIndex) => {
        stiffness[row][column] += global[rowIndex][columnIndex]
      })
    })
  }
  for (const load of loads) {
    const base = load.node * 3
    force[base] += requireFinite('Fx', load.fx)
    force[base + 1] += requireFinite('Fy', load.fy)
    force[base + 2] += requireFinite('Moment', load.moment)
  }
  nodes.forEach((node, index) => {
    ;[node.fixU, node.fixV, node.fixR].forEach((fixed, offset) => {
      if (!fixed) return
      const dof = index * 3 + offset
      for (let row = 0; row < size; row += 1) {
        stiffness[row][dof] = 0
        stiffness[dof][row] = 0
      }
      stiffness[dof][dof] = 1
      force[dof] = 0
    })
  })
  const displacement = solveLinear(stiffness, force)
  return nodes.map((_, index) => ({
    ux: displacement[index * 3],
    uy: displacement[index * 3 + 1],
    rotation: displacement[index * 3 + 2],
  }))
}
