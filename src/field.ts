import { replaying } from './tape.ts'
import type { V } from './mesh.ts'

// A creature is a list of tapered capsules, blended in order into one distance
// field. Each capsule also carries the grain and size of the scales that grow
// on it, so the covering follows the limb underneath without a UV seam.
export type Joint = [x: number, y: number, z: number, r: number]
export interface Style3 {
  blend?: number // width of the crease where this mass joins the rest
  squash?: [axis: V, factor: number] // flatten (<1) or widen (>1) along an axis
  scale?: number // size of the scales
  flow?: V // direction of growth, defaults to a -> b
  part?: number
  cut?: boolean // carve instead of adding
}

// A second shape that a run of masses gives way to. It joins the body in their
// place, and in between the two are averaged, so one grows into the other.
export interface Morph {
  from: number // the masses it replaces
  to: number
  // How much of the other shape shows at a point. Zero keeps the masses.
  share: (x: number, y: number, z: number) => number
  at: (x: number, y: number, z: number) => number
  center: V
  radius: number
  blend: number
  part: number
  scale: number
  flow: V
}

const STRIDE = 18
// First corner of each edge of a cell, four edges along each axis in turn.
const EDGES = [0, 2, 4, 6, 0, 4, 1, 5, 0, 1, 2, 3]
export interface Sample {
  flow: V
  scale: number
  part: number
}

const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

export class Field {
  rows: number[] = []
  count = 0
  morph?: Morph
  // Show only the reworked shape and what grows on it, or only the masses before it.
  only?: 'head' | 'trunk'
  private data = new Float64Array(0)
  private blocks = new Map<number, Uint16Array>()
  private everything = new Uint16Array(0)
  private origin: V = [0, 0, 0]
  private size = 1
  private dims: V = [1, 1, 1]

  cone(a: Joint, b: Joint, s: Style3 = {}) {
    const [axis, factor] = s.squash ?? [[0, 0, 1] as V, 1]
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const flow = s.flow ?? (d > 1e-6 ? [b[0] - a[0], b[1] - a[1], b[2] - a[2]] : [1, 0, 0])
    const n = Math.hypot(...flow) || 1
    this.rows.push(...a, ...b, s.blend ?? 0.12, ...axis, factor)
    this.rows.push(flow[0] / n, flow[1] / n, flow[2] / n)
    this.rows.push(s.scale ?? 0.08, s.cut ? -1 - (s.part ?? 0) : (s.part ?? 0))
    this.count++
    return this
  }
  ball(p: Joint, s: Style3 = {}) {
    return this.cone(p, p, s)
  }
  chain(points: Joint[], s: Style3 = {}) {
    for (let i = 1; i < points.length; i++) this.cone(points[i - 1], points[i], s)
    return this
  }
  // Rework the masses added since `from`: sink them below the skin and widen their
  // creases. A mass with a negative radius no longer shows.
  soften(from: number, edit: (a: Joint, b: Joint, blend: number, cut: boolean) => { fade: number; depth: number; blend: number }) {
    for (let i = from; i < this.count; i++) {
      const o = i * STRIDE,
        r = this.rows
      const { fade, depth, blend } = edit(r.slice(o, o + 4) as Joint, r.slice(o + 4, o + 8) as Joint, r[o + 8], r[o + 17] < 0)
      r[o + 3] -= fade * (r[o + 3] + depth)
      r[o + 7] -= fade * (r[o + 7] + depth)
      r[o + 8] = blend
    }
  }
  // Thicken or thin every mass by where its ends are, and lift them to match.
  swell(edit: (p: V, r: number, part: number) => { much: number; lift: number }) {
    for (let i = 0; i < this.count; i++)
      for (const o of [i * STRIDE, i * STRIDE + 4]) {
        const r = this.rows,
          part = r[i * STRIDE + 17]
        const { much, lift } = edit([r[o], r[o + 1], r[o + 2]], r[o + 3], part < 0 ? -1 - part : part)
        r[o + 1] += lift
        r[o + 3] *= much
      }
  }
  // Take over the solid masses of another field, turned around the z axis.
  absorb(other: Field, [ox, oy]: [number, number], angle: number, blend: number) {
    const cos = Math.cos(angle),
      sin = Math.sin(angle)
    for (let i = 0; i < other.count; i++) {
      const row = other.rows.slice(i * STRIDE, (i + 1) * STRIDE)
      if (row[17] < 0) continue
      for (const [k, x0, y0] of [[0, ox, oy], [4, ox, oy], [9, 0, 0], [13, 0, 0]]) {
        const x = row[k] - x0,
          y = row[k + 1] - y0
        row[k] = x0 + x * cos - y * sin
        row[k + 1] = y0 + x * sin + y * cos
      }
      row[8] += blend
      this.rows.push(...row)
      this.count++
    }
  }
  // The capsules themselves, for whatever has to know where the flesh is.
  masses() {
    return Array.from({ length: this.count }, (_, i) => {
      const r = this.rows.slice(i * STRIDE, (i + 1) * STRIDE)
      return { a: r.slice(0, 3) as V, b: r.slice(4, 7) as V, ra: r[3], rb: r[7], part: r[17] }
    }).filter((m) => m.part >= 0)
  }
  // Draw every mass toward the midline and lift it.
  tuck(narrow: number, lift: number) {
    for (let i = 0; i < this.count; i++)
      for (const k of [0, 4]) {
        this.rows[i * STRIDE + k + 1] += lift
        this.rows[i * STRIDE + k + 2] *= narrow
      }
  }
  // Repeat the masses of one part on the other side of the body.
  mirror(part: number) {
    for (let i = 0, n = this.count; i < n; i++) {
      const row = this.rows.slice(i * STRIDE, (i + 1) * STRIDE)
      if (row[17] !== part) continue
      for (const k of [2, 6, 11, 15]) row[k] = -row[k]
      this.rows.push(...row)
      this.count++
    }
    return this
  }
  // Mirror across the sagittal plane.
  pair(build: (side: number) => void) {
    build(1)
    build(-1)
    return this
  }

  private prim(o: number, x: number, y: number, z: number) {
    const D = this.data
    const bx = D[o + 4] - D[o],
      by = D[o + 5] - D[o + 1],
      bz = D[o + 6] - D[o + 2]
    const px = x - D[o],
      py = y - D[o + 1],
      pz = z - D[o + 2]
    const len = bx * bx + by * by + bz * bz
    let t = len > 1e-9 ? (px * bx + py * by + pz * bz) / len : 0
    t = t < 0 ? 0 : t > 1 ? 1 : t
    let qx = px - t * bx,
      qy = py - t * by,
      qz = pz - t * bz
    const f = D[o + 12]
    if (f !== 1) {
      const c = (qx * D[o + 9] + qy * D[o + 10] + qz * D[o + 11]) * (1 / f - 1)
      qx += c * D[o + 9]
      qy += c * D[o + 10]
      qz += c * D[o + 11]
    }
    const r = D[o + 3] + t * (D[o + 7] - D[o + 3])
    return (Math.sqrt(qx * qx + qy * qy + qz * qz) - r) * (f < 1 ? f : 1)
  }
  private run(list: Uint16Array, i: number, to: number, d: number, x: number, y: number, z: number) {
    const D = this.data
    for (; i < to; i++) {
      const o = list[i] * STRIDE
      const v = this.prim(o, x, y, z)
      const k = D[o + 8]
      d = D[o + 16] < 0 ? -smin(-d, v, k) : smin(d, v, k)
    }
    return d
  }
  private fold(list: Uint16Array, x: number, y: number, z: number) {
    const m = this.morph
    if (!m) return this.run(list, 0, list.length, 1e3, x, y, z)
    let i = 0
    while (i < list.length && list[i] < m.from) i++
    let j = i
    while (j < list.length && list[j] < m.to) j++
    const body = this.only === 'head' ? 1e3 : this.run(list, 0, i, 1e3, x, y, z)
    if (this.only === 'trunk') return body
    let d = smin(body, this.other(m, x, y, z), m.blend)
    const t = m.share(x, y, z)
    if (t < 1) d = t * d + (1 - t) * this.run(list, i, j, body, x, y, z)
    return this.run(list, j, list.length, d, x, y, z)
  }
  private other(m: Morph, x: number, y: number, z: number) {
    // Far away any distance will do.
    const far = Math.hypot(x - m.center[0], y - m.center[1], z - m.center[2]) - m.radius
    return far > 0.4 ? far : m.at(x, y, z)
  }
  private key(x: number, y: number, z: number) {
    const i = Math.floor((x - this.origin[0]) / this.size),
      j = Math.floor((y - this.origin[1]) / this.size),
      k = Math.floor((z - this.origin[2]) / this.size)
    if (i < 0 || j < 0 || k < 0 || i >= this.dims[0] || j >= this.dims[1] || k >= this.dims[2])
      return -1
    return i + this.dims[0] * (j + this.dims[1] * k)
  }
  private near(x: number, y: number, z: number) {
    return this.blocks.get(this.key(x, y, z)) ?? this.everything
  }
  at(x: number, y: number, z: number) {
    return this.fold(this.near(x, y, z), x, y, z)
  }
  normal(x: number, y: number, z: number, e = 0.006): V {
    const list = this.near(x, y, z)
    // Four tetrahedral taps instead of six axis taps.
    const a = this.fold(list, x + e, y - e, z - e),
      b = this.fold(list, x - e, y - e, z + e),
      c = this.fold(list, x - e, y + e, z - e),
      d = this.fold(list, x + e, y + e, z + e)
    const nx = a - b - c + d,
      ny = -a - b + c + d,
      nz = -a + b - c + d
    const l = Math.hypot(nx, ny, nz) || 1
    return [nx / l, ny / l, nz / l]
  }
  // Slide a nearby point onto the skin.
  settle(p: V, steps = 3): V {
    let [x, y, z] = p
    for (let i = 0; i < steps; i++) {
      const d = this.at(x, y, z)
      const n = this.normal(x, y, z)
      x -= n[0] * d
      y -= n[1] * d
      z -= n[2] * d
    }
    return [x, y, z]
  }
  // March outward from inside the body to the skin.
  cast(from: V, dir: V, reach = 3): V {
    let t = 0
    const at = (t: number) => this.at(from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t)
    const step = 0.025
    while (t < reach && at(t) < 0) t += step
    let lo = Math.max(0, t - step),
      hi = t
    for (let i = 0; i < 7; i++) {
      const m = (lo + hi) / 2
      if (at(m) < 0) lo = m
      else hi = m
    }
    return [from[0] + dir[0] * hi, from[1] + dir[1] * hi, from[2] + dir[2] * hi]
  }
  // Fraction of open sky just above the skin.
  open(p: V, n: V) {
    const list = this.near(...p),
      only = this.only
    this.only = undefined // whatever is shown, all of it casts shade
    let shade = 0
    // A cub's skull is drawn out in places and understates how far away it is there.
    const rise = this.morph ? Math.min(1, Math.max(0.42, this.fold(list, p[0] + n[0] * 0.04, p[1] + n[1] * 0.04, p[2] + n[2] * 0.04) / 0.04)) : 1
    for (const [h, w] of [
      [0.05, 0.3],
      [0.13, 0.32],
      [0.28, 0.27],
      [0.5, 0.2],
    ]) {
      const d = this.fold(list, p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)
      shade += w * Math.max(0, 1 - Math.max(d, 0) / (h * rise))
    }
    this.only = only
    return Math.max(0.12, 1 - shade)
  }
  // Blend the covering of the nearest masses.
  sample(x: number, y: number, z: number): Sample {
    const list = this.near(x, y, z),
      D = this.data
    let best = 1e3,
      part = 0
    const ds: number[] = []
    // Masses that another shape has fully replaced have no say.
    const m = this.morph,
      gone = m && m.share(x, y, z) > 0.9 ? m : undefined
    for (let i = 0; i < list.length; i++) {
      const o = list[i] * STRIDE
      const hidden = m && this.only && (this.only === 'head') === list[i] < m.from
      const d = hidden || D[o + 16] < 0 || (gone && list[i] >= gone.from && list[i] < gone.to) ? 1e3 : this.prim(o, x, y, z)
      ds.push(d)
      if (d < best) {
        best = d
        part = D[o + 16]
      }
    }
    const own = m && this.only !== 'trunk' ? this.other(m, x, y, z) : 1e3
    if (own < best) {
      best = own
      part = m!.part
    }
    let fx = 0,
      fy = 0,
      fz = 0,
      scale = 0,
      sum = 0
    for (let i = 0; i < list.length; i++) {
      const w = Math.exp((best - ds[i]) * 26)
      if (w < 0.01) continue
      const o = list[i] * STRIDE
      fx += w * D[o + 13]
      fy += w * D[o + 14]
      fz += w * D[o + 15]
      scale += w * this.scales[list[i]]
      sum += w
    }
    const w = m ? Math.exp((best - own) * 26) : 0
    if (w > 0.01) {
      fx += w * m!.flow[0]
      fy += w * m!.flow[1]
      fz += w * m!.flow[2]
      scale += w * m!.scale
      sum += w
    }
    const l = Math.hypot(fx, fy, fz) || 1
    return { flow: [fx / l, fy / l, fz / l], scale: scale / sum, part }
  }
  private scales = new Float64Array(0)

  // Extract the skin inside a box with surface nets. Only blocks that the
  // surface can reach are sampled, so detail costs area rather than volume.
  mesh(
    cell: number,
    inside: (x: number, y: number, z: number) => boolean = () => true,
    box?: [V, V],
  ): { pos: number[]; idx: number[] } {
    this.prepare(cell, box)
    // Only skin and plates read the mesh, and a tape already holds both.
    if (replaying()) return { pos: [], idx: [] }
    const B = 8,
      N = B + 1
    const { origin, size, dims } = this
    const [nx, ny] = [dims[0] * B + 1, dims[1] * B + 1]
    const verts = new Map<number, number>()
    const pos: number[] = [],
      idx: number[] = [],
      crossings: number[] = []
    const grid = new Float64Array(N * N * N)
    const half = size / 2,
      R = half * Math.sqrt(3)
    // Averaged shapes may change faster than the distance does.
    const steep = this.morph ? 2 : 1.25
    const id = (i: number, j: number, k: number) => i + nx * (j + ny * k)
    for (let bk = 0; bk < dims[2]; bk++)
      for (let bj = 0; bj < dims[1]; bj++)
        for (let bi = 0; bi < dims[0]; bi++) {
          const list = this.blocks.get(bi + dims[0] * (bj + dims[1] * bk))
          if (!list) continue
          const x0 = origin[0] + bi * size,
            y0 = origin[1] + bj * size,
            z0 = origin[2] + bk * size
          if (Math.abs(this.fold(list, x0 + half, y0 + half, z0 + half)) > R * steep) continue
          for (let k = 0, q = 0; k < N; k++)
            for (let j = 0; j < N; j++)
              for (let i = 0; i < N; i++, q++)
                grid[q] = this.fold(list, x0 + i * cell, y0 + j * cell, z0 + k * cell)
          for (let k = 0; k < B; k++)
            for (let j = 0; j < B; j++)
              for (let i = 0; i < B; i++) {
                const o = i + N * (j + N * k)
                let mask = 0
                for (let c = 0; c < 8; c++)
                  if (grid[o + (c & 1) + N * ((c >> 1) & 1) + N * N * (c >> 2)] < 0) mask |= 1 << c
                if (!mask || mask === 255) continue
                let sx = 0,
                  sy = 0,
                  sz = 0,
                  hits = 0
                for (let e = 0; e < 12; e++) {
                  const axis = e >> 2,
                    a = EDGES[e],
                    b = a + (1 << axis)
                  if (((mask >> a) & 1) === ((mask >> b) & 1)) continue
                  const va = grid[o + (a & 1) + N * ((a >> 1) & 1) + N * N * (a >> 2)],
                    vb = grid[o + (b & 1) + N * ((b >> 1) & 1) + N * N * (b >> 2)]
                  const cut = va / (va - vb)
                  sx += axis === 0 ? cut : a & 1
                  sy += axis === 1 ? cut : (a >> 1) & 1
                  sz += axis === 2 ? cut : a >> 2
                  hits++
                }
                const gi = bi * B + i,
                  gj = bj * B + j,
                  gk = bk * B + k
                const x = x0 + (i + sx / hits) * cell,
                  y = y0 + (j + sy / hits) * cell,
                  z = z0 + (k + sz / hits) * cell
                if (!inside(x, y, z)) continue
                verts.set(id(gi, gj, gk), pos.length / 3)
                pos.push(x, y, z)
                for (let axis = 0; axis < 3; axis++)
                  if ((mask & 1) !== ((mask >> (1 << axis)) & 1))
                    crossings.push(gi, gj, gk, axis, mask & 1)
              }
        }
    for (let c = 0; c < crossings.length; c += 5) {
      const i = crossings[c],
        j = crossings[c + 1],
        k = crossings[c + 2],
        axis = crossings[c + 3],
        solid = crossings[c + 4]
      const at = (u: number, v: number) => {
        const p = [i, j, k]
        p[(axis + 1) % 3] -= u
        p[(axis + 2) % 3] -= v
        return verts.get(id(p[0], p[1], p[2]))
      }
      const q = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]
      if (q.some((v) => v === undefined)) continue
      const [a, b, d, e] = q as number[]
      if (solid) idx.push(a, b, d, a, d, e)
      else idx.push(a, d, b, a, e, d)
    }
    // One projection step puts every vertex on the true surface.
    for (let i = 0; i < pos.length; i += 3) {
      const p = this.settle([pos[i], pos[i + 1], pos[i + 2]], 1)
      pos[i] = p[0]
      pos[i + 1] = p[1]
      pos[i + 2] = p[2]
    }
    return { pos, idx }
  }

  // Index the masses near each block, conservatively including their blends.
  private prepare(cell: number, box?: [V, V]) {
    const size = cell * 8
    this.data = new Float64Array(this.count * STRIDE)
    this.scales = new Float64Array(this.count)
    const lo: V = [1e9, 1e9, 1e9],
      hi: V = [-1e9, -1e9, -1e9]
    for (let i = 0; i < this.count; i++) {
      const o = i * STRIDE,
        r = this.rows
      for (let j = 0; j < 16; j++) this.data[o + j] = r[o + j]
      this.scales[i] = r[o + 16]
      this.data[o + 16] = r[o + 17]
    }
    for (let i = 0; i < this.count; i++) {
      const o = i * STRIDE
      if (this.data[o + 16] < 0) continue
      const f = Math.max(1, this.data[o + 12])
      for (const e of [0, 4])
        for (let k = 0; k < 3; k++) {
          const r = this.data[o + e + 3] * f + 0.08
          lo[k] = Math.min(lo[k], this.data[o + e + k] - r)
          hi[k] = Math.max(hi[k], this.data[o + e + k] + r)
        }
    }
    const m = this.morph
    if (m)
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], m.center[k] - m.radius)
        hi[k] = Math.max(hi[k], m.center[k] + m.radius)
      }
    if (box)
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.max(lo[k], box[0][k])
        hi[k] = Math.min(hi[k], box[1][k])
      }
    this.size = size
    this.origin = [lo[0] - cell, lo[1] - cell, lo[2] - cell]
    this.dims = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k] + 2 * cell) / size)) as V
    this.everything = Uint16Array.from({ length: this.count }, (_, i) => i)
    this.blocks.clear()
    const R = (size / 2) * Math.sqrt(3)
    const ds = new Float64Array(this.count)
    // A mass matters as far out as its neighbors blend, not only itself. Under a cub's
    // round skull that leaves pinholes where one block sees a mass and the next does not.
    // The grown skull it is averaged with also counts away from its own surface.
    let around = 0
    if (m) for (let n = 0; n < this.count; n++) around = Math.max(around, this.data[n * STRIDE + 8] + 0.12)
    for (let k = 0; k < this.dims[2]; k++)
      for (let j = 0; j < this.dims[1]; j++)
        for (let i = 0; i < this.dims[0]; i++) {
          const x = this.origin[0] + (i + 0.5) * size,
            y = this.origin[1] + (j + 0.5) * size,
            z = this.origin[2] + (k + 0.5) * size
          let best = 1e3
          for (let n = 0; n < this.count; n++) {
            ds[n] = this.prim(n * STRIDE, x, y, z)
            if (this.data[n * STRIDE + 16] >= 0 && ds[n] < best) best = ds[n]
          }
          const other = m ? this.other(m, x, y, z) : 1e3
          if (Math.min(best, other) > R * 1.5 + 0.06) continue
          const widest = other < 0.5 ? around : 0
          const list: number[] = []
          for (let n = 0; n < this.count; n++) {
            const cut = this.data[n * STRIDE + 16] < 0
            const reach = Math.max(widest, this.data[n * STRIDE + 8]) + 2 * R + 0.02
            if (ds[n] < (cut ? reach : best + reach)) list.push(n)
          }
          this.blocks.set(i + this.dims[0] * (j + this.dims[1] * k), Uint16Array.from(list))
        }
  }
}
