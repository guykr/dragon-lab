import { BufferGeometry, Float32BufferAttribute } from 'three'
import type { V } from './mesh.ts'

// Each row is a closed edge loop. Consecutive rows have matching vertices
// and bound a strip of quads. The first and last loops collapse to poles.
export type Cage = V[][]
export function mirror(half: V[]) {
  return half.concat(
    half
      .slice(1, -1)
      .reverse()
      .map(([x, y, z]): V => [x, y, -z]),
  )
}

// Uniform cubic B-spline subdivision in both mesh directions. Unlike a
// spline through every handle this stays inside the convex hull of a joint.
function refine(row: V[], loop: boolean) {
  const result: V[] = []
  const last = row.length - 1
  for (let i = 0; i <= last; i++) {
    const a = row[i ? i - 1 : last],
      b = row[i],
      c = row[i === last ? 0 : i + 1]
    result.push(!loop && (!i || i === last) ? b : (b.map((v, k) => (a[k] + 6 * v + c[k]) * 0.125) as V))
    if (loop || i < last) result.push([(b[0] + c[0]) / 2, (b[1] + c[1]) / 2, (b[2] + c[2]) / 2])
  }
  return result
}
const transpose = (rows: Cage) => rows[0].map((_, i) => rows.map((row) => row[i]))
export function subdivide(base: Cage, passes: number) {
  let rows = base
  for (let k = 0; k < passes; k++) {
    const hoops = rows.map((r) => refine(r, true))
    rows = transpose(transpose(hoops).map((r) => refine(r, false)))
  }
  return rows
}

// Share both poles and the back seam so normals are continuous and every
// undirected edge belongs to exactly two faces.
export function surface(rows: Cage) {
  const n = rows[0].length
  const xyz = [...rows[0][0]],
    index: number[] = []
  for (let j = 1; j < rows.length - 1; j++) {
    const start = xyz.length / 3
    for (let i = 0; i < n; i++) {
      xyz.push(...rows[j][i])
      const a = start + i,
        b = start + ((i + 1) % n)
      if (j === 1) index.push(0, b, a)
      else index.push(a - n, b - n, b, a - n, b, a)
    }
  }
  const end = xyz.length / 3
  xyz.push(...rows.at(-1)![0])
  for (let i = 0; i < n; i++) index.push(end, end - n + i, end - n + ((i + 1) % n))
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
