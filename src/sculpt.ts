import { subdivide, type Cage } from './cage.ts'
import * as T from 'three'
import { type V, vec, Part } from './mesh.ts'

// Sculpt in a local signed-distance field. Restrict work to a narrow box around
// each stroke, then use surface nets to share one vertex per crossing cell.
export class Sculpt {
  private lo: V
  private pitch: number
  private nx: number
  private ny: number
  private nz: number
  private field: Float32Array
  private fused = false
  constructor(lo: V, hi: V, pitch: number) {
    this.lo = lo
    this.pitch = pitch
    const [x, y, z] = hi.map((v, i) => Math.ceil((v - lo[i]) / pitch) + 1)
    this.nx = x
    this.ny = y
    this.nz = z
    this.field = new Float32Array(x * y * z).fill(3)
  }
  oval(center: V, r: V, blend: number) {
    const step = this.pitch,
      dist = this.field
    const [cx, cy, cz] = center.map((v, i) => (v - this.lo[i]) / step)
    const [rx, ry, rz] = r.map((v) => v / step)
    const scale = Math.min(...r),
      margin = 1 + (blend + step * 1.8) / scale
    const x0 = Math.max(0, Math.floor(cx - rx * margin)),
      x1 = Math.min(this.nx - 1, Math.ceil(cx + rx * margin))
    const y0 = Math.max(0, Math.floor(cy - ry * margin)),
      y1 = Math.min(this.ny - 1, Math.ceil(cy + ry * margin))
    const z0 = Math.max(0, Math.floor(cz - rz * margin)),
      z1 = Math.min(this.nz - 1, Math.ceil(cz + rz * margin))
    for (let z = z0; z <= z1; z++)
      for (let y = y0; y <= y1; y++) {
        const yz = ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2
        let i = (z * this.ny + y) * this.nx + x0
        for (let x = x0; x <= x1; x++, i++) {
          const a = dist[i],
            b = (Math.sqrt(yz + ((x - cx) / rx) ** 2) - 1) * scale
          const overlap = Math.max(blend - Math.abs(a - b), 0)
          dist[i] = Math.min(a, b) - (overlap * overlap) / (4 * blend)
        }
      }
  }
  stroke(points: V[], radii: number[], blend: number, ratio: V = [1, 1, 1]) {
    const line = new T.CatmullRomCurve3(points.map(vec), false, 'catmullrom', 0.46)
    const profile = new T.CatmullRomCurve3(
      radii.map((v, i) => new T.Vector3(i, v, 0)),
      false,
      'catmullrom',
      0.45,
    )
    const steps = Math.ceil(line.getLength() / 0.105)
    for (let i = 0; i <= steps; i++) {
      const u = line.getUtoTmapping(i / steps, 0)
      const r = profile.getPoint(u).y
      this.oval(line.getPoint(u).toArray(), [ratio[0] * r, ratio[1] * r, ratio[2] * r], blend)
    }
  }
  // Fuse a subdivided muscle or ribcage with the other parts of the body.
  // Cut the quad strips at grid planes, then measure each voxel against
  // that contour. The slope correction converts transverse distances into
  // approximate surface-normal distances on steep sections.
  fuse(cage: Cage, axis: 0 | 1, blend: number) {
    this.fused = true
    const rows = subdivide(cage, 2)
    const step = this.pitch,
      b = 1 - axis
    const strides = [1, this.nx, this.nx * this.ny],
      counts = [this.nx, this.ny, this.nz]
    const start = (k: number, v: number) => Math.max(0, Math.ceil((v - this.lo[k]) / step))
    const end = (k: number, v: number) => Math.min(counts[k] - 1, Math.floor((v - this.lo[k]) / step))
    const first = start(axis, rows[0][0][axis]),
      last = end(axis, rows.at(-1)![0][axis])
    let j = 1
    for (let i = first; i <= last; i++) {
      const a = this.lo[axis] + i * step
      while (j < rows.length - 1 && rows[j][0][axis] < a) j++
      const low = rows[j - 1],
        high = rows[j]
      const dist = high[0][axis] - low[0][axis]
      const t = (a - low[0][axis]) / dist
      const loop = low.map((p, k) => [p[b] + t * (high[k][b] - p[b]), p[2] + t * (high[k][2] - p[2])])
      const edges = loop.map(([u, v], k) => {
        const next = loop[(k + 1) % loop.length]
        const du = next[0] - u,
          dv = next[1] - v,
          len = du * du + dv * dv
        const slope = ((high[k][b] - low[k][b]) * dv - (high[k][2] - low[k][2]) * du) / dist
        return {
          u,
          v,
          du,
          dv,
          inv: 1 / Math.max(len, 1e-12),
          scale: Math.max(0.19, Math.sqrt(len / Math.max(len + slope * slope, 1e-12))),
        }
      })
      const ys = loop.map((p) => p[0]),
        zs = loop.map((p) => p[1])
      const margin = blend + step * 2
      const y0 = start(b, Math.min(...ys) - margin),
        y1 = end(b, Math.max(...ys) + margin)
      const z0 = start(2, Math.min(...zs) - margin),
        z1 = end(2, Math.max(...zs) + margin)
      for (let z = z0; z <= z1; z++) {
        const v = this.lo[2] + z * step
        for (let y = y0; y <= y1; y++) {
          const u = this.lo[b] + y * step
          let nearest = Infinity,
            inside = false,
            scale = 1
          for (const e of edges) {
            const x = u - e.u,
              r = v - e.v
            if (r < 0 !== r < e.dv && x < (e.du * r) / e.dv) inside = !inside
            const w = Math.min(1, Math.max(0, (x * e.du + r * e.dv) * e.inv))
            const sq = (x - e.du * w) ** 2 + (r - e.dv * w) ** 2
            if (sq < nearest) {
              nearest = sq
              scale = e.scale
            }
          }
          const at = i * strides[axis] + y * strides[b] + z * strides[2]
          const prev = this.field[at],
            next = (inside ? -1 : 1) * Math.sqrt(nearest) * scale
          const overlap = Math.max(0, blend - Math.abs(prev - next))
          this.field[at] = Math.min(prev, next) - (overlap * overlap) / (4 * blend)
        }
      }
    }
  }
  bake(
    part: Part,
    tint: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => T.Color,
  ) {
    Sculpt.paint(part, this.extract(), tint)
  }
  static paint(
    part: Part,
    g: T.BufferGeometry,
    tint: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => T.Color,
  ) {
    const xyz = g.attributes.position.array
    const normals = g.getAttribute('normal').array
    const colors = new Float32Array(xyz.length)
    for (let i = 0; i < xyz.length; i += 3)
      tint(xyz[i], xyz[i + 1], xyz[i + 2], normals[i], normals[i + 1], normals[i + 2]).toArray(
        colors,
        i,
      )
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    part.batches.set('hide', [g])
  }
  extract() {
    const f = this.field,
      X = this.nx,
      Y = this.ny,
      Z = this.nz,
      P = X * Y
    const corners = [0, 1, X, X + 1, P, P + 1, P + X, P + X + 1],
      stride = [1, X, P]
    const indices = new Int32Array(f.length).fill(-1)
    const xyz: number[] = [],
      tri: number[] = []
    for (let z = 0; z < Z - 1; z++)
      for (let y = 0; y < Y - 1; y++)
        for (let x = 0; x < X - 1; x++) {
          const j = x + y * X + z * P,
            inside = f[j] < 0
          let mask = 0
          for (let k = 0; k < 8; k++) if (f[j + corners[k]] < 0) mask |= 1 << k
          if (mask === 0 || mask === 255) continue
          let dx = 0,
            dy = 0,
            dz = 0,
            count = 0
          for (let a = 0; a < 3; a++)
            for (let k = 0; k < 8; k++) {
              if (k & (1 << a)) continue
              const n = j + corners[k],
                p = f[n],
                q = f[n + stride[a]]
              if (p < 0 === q < 0) continue
              const t = p / (p - q)
              dx += (k & 1) + (a === 0 ? t : 0)
              dy += ((k >> 1) & 1) + (a === 1 ? t : 0)
              dz += ((k >> 2) & 1) + (a === 2 ? t : 0)
              count++
            }
          indices[j] = xyz.length / 3
          xyz.push(
            this.lo[0] + this.pitch * (x + dx / count),
            this.lo[1] + this.pitch * (y + dy / count),
            this.lo[2] + this.pitch * (z + dz / count),
          )
          for (let a = 0; a < 3; a++) {
            if (f[j + stride[a]] < 0 === inside) continue
            const u = stride[(a + 1) % 3],
              v = stride[(a + 2) % 3]
            const A = indices[j],
              B = indices[j - u],
              C = indices[j - u - v],
              D = indices[j - v]
            if (B < 0 || C < 0 || D < 0) continue
            if (inside) tri.push(A, B, C, A, C, D)
            else tri.push(A, C, B, A, D, C)
          }
        }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setIndex(tri)
    if (this.fused) relax(g, this.pitch > 0.06 ? 2 : 5)
    g.computeVertexNormals()
    return g
  }
}

// Relax the muscle seams before coloring or projecting scales. Preserve
// the distal pads so stance and nail attachment points do not drift.
function relax(g: T.BufferGeometry, passes: number) {
  const p = g.attributes.position.array
  const tri = g.index!.array
  const sum = new Float32Array(p.length)
  const count = new Uint16Array(p.length / 3)
  for (let i = 0; i < tri.length; i++) count[tri[i]]++
  for (let pass = 0; pass < passes; pass++) {
    sum.fill(0)
    for (let i = 0; i < tri.length; i += 3) {
      const a = 3 * tri[i],
        b = 3 * tri[i + 1],
        c = 3 * tri[i + 2]
      for (let k = 0; k < 3; k++) {
        sum[a + k] += p[b + k]
        sum[b + k] += p[c + k]
        sum[c + k] += p[a + k]
      }
    }
    for (let i = 0; i < p.length; i += 3) {
      const weight = 0.67 * T.MathUtils.smoothstep(p[i + 1], 0.34, 0.69)
      const n = count[i / 3]
      if (!weight || !n) continue
      for (let k = i; k < i + 3; k++) p[k] += weight * (sum[k] / n - p[k])
    }
  }
}
