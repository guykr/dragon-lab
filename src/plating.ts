import * as T from 'three'
import type { Field, Sample } from './field.ts'
import type { Materials, V } from './mesh.ts'

export type Rgb = [number, number, number]
export type Finish = 'crust' | 'slick' | 'claw' | 'sail' | 'water' | 'light'
type Binding = (p: V, part?: number) => number[] // four bones, then four weights

export const add = (a: V, b: V, s = 1): V => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const unit = (a: V): V => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
export const mixV = (a: V, b: V, t: number): V => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]
export const mixC = (a: Rgb, b: Rgb, t: number) => mixV(a, b, t) as Rgb
export const dim = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k]
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const step = (x: number, a: number, b: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const curve = (points: V[]) =>
  new T.CatmullRomCurve3(
    points.map((p) => new T.Vector3(...p)),
    false,
    'centripetal',
  )

// Collects geometry by finish and binds it to the skeleton as it arrives.
export class Hide {
  batches = new Map<
    Finish,
    { pos: number[]; nor: number[]; col: number[]; uv: number[]; idx: number[]; bone: number[]; weight: number[] }
  >()
  bind: Binding
  constructor(bind: Binding = () => [0, 0, 0, 0, 1, 0, 0, 0]) {
    this.bind = bind
  }
  put(
    finish: Finish,
    pos: ArrayLike<number>,
    idx: ArrayLike<number>,
    col: (i: number) => Rgb,
    extra: { nor?: ArrayLike<number>; uv?: ArrayLike<number>; parts?: number[]; anchor?: V } = {},
  ) {
    if (!this.batches.has(finish))
      this.batches.set(finish, { pos: [], nor: [], col: [], uv: [], idx: [], bone: [], weight: [] })
    const b = this.batches.get(finish)!
    const at = b.pos.length / 3,
      n = pos.length / 3
    const nor = extra.nor ?? smoothNormals(pos, idx)
    // Rigid ornaments follow the skin at their root.
    const fixed = extra.anchor && this.bind(extra.anchor)
    for (let i = 0; i < n; i++) {
      b.pos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
      b.nor.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2])
      b.col.push(...col(i))
      b.uv.push(extra.uv?.[i * 2] ?? 0, extra.uv?.[i * 2 + 1] ?? 0)
      const w = fixed ?? this.bind([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], extra.parts?.[i])
      b.bone.push(w[0], w[1], w[2], w[3])
      b.weight.push(w[4], w[5], w[6], w[7])
    }
    for (let i = 0; i < idx.length; i++) b.idx.push(idx[i] + at)
  }
  finish(materials: Materials, skeleton?: T.Skeleton, mirror = false) {
    const group = new T.Group()
    for (const [finish, b] of this.batches) {
      const g = new T.BufferGeometry()
      const flip = (list: number[]) => (mirror ? list.map((x, i) => (i % 3 === 2 ? -x : x)) : list)
      g.setAttribute('position', new T.Float32BufferAttribute(flip(b.pos), 3))
      g.setAttribute('normal', new T.Float32BufferAttribute(flip(b.nor), 3))
      g.setAttribute('color', new T.Float32BufferAttribute(b.col, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2))
      const idx = mirror ? b.idx.slice() : b.idx
      if (mirror) for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]
      g.setIndex(idx)
      let mesh: T.Mesh
      if (skeleton) {
        g.setAttribute('skinIndex', new T.Uint16BufferAttribute(b.bone, 4))
        g.setAttribute('skinWeight', new T.Float32BufferAttribute(b.weight, 4))
        const skinned = new T.SkinnedMesh(g, materials[finish])
        skinned.bind(skeleton, new T.Matrix4())
        skinned.frustumCulled = false
        mesh = skinned
      } else mesh = new T.Mesh(g, materials[finish])
      mesh.castShadow = finish !== 'light' && finish !== 'water'
      mesh.receiveShadow = finish !== 'light'
      group.add(mesh)
    }
    return group
  }
}

export function smoothNormals(pos: ArrayLike<number>, idx: ArrayLike<number>) {
  const out = new Float32Array(pos.length)
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3]
    const ux = pos[b] - pos[a],
      uy = pos[b + 1] - pos[a + 1],
      uz = pos[b + 2] - pos[a + 2]
    const vx = pos[c] - pos[a],
      vy = pos[c + 1] - pos[a + 1],
      vz = pos[c + 2] - pos[a + 2]
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    for (const o of [a, b, c]) for (let k = 0; k < 3; k++) out[o + k] += n[k]
  }
  for (let i = 0; i < out.length; i += 3) {
    const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1
    for (let k = 0; k < 3; k++) out[i + k] /= l
  }
  return out
}

export interface Coat {
  rng: () => number
  // Return zero to leave the skin bare, for instance inside the mouth.
  size: (p: V, n: V, s: Sample) => number
  paint: (p: V, n: V, s: Sample, open: number) => { top: Rgb; groove: Rgb; edge?: Rgb }
  thick: number
  stretch: (s: Sample, q: V) => number // length along the growth direction over width
  keel: number
  lift: number // how far the free edge rises over the next row
  rows?: boolean
}

// Pack scales over the skin, relax them, then cut each one to its Voronoi cell.
// Neighbors share their borders exactly, so the plates tile like real hide.
export function plates(out: Hide, finish: Finish, field: Field, skin: number[], coat: Coat) {
  const { rng } = coat
  const order = Uint32Array.from({ length: skin.length / 3 }, (_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const t = order[i]
    order[i] = order[j]
    order[j] = t
  }
  interface Seed {
    p: V
    n: V
    f: V
    b: V
    s: Sample
    r: number
    e: number
  }
  let seeds: Seed[] = []
  const HASH = 0.16
  let hash = new Map<number, number[]>()
  const cellOf = (x: number) => Math.floor(x / HASH) + 512
  const code = (i: number, j: number, k: number) => i + 1024 * (j + 1024 * k)
  function around(p: V, r: number, visit: (i: number) => boolean | void) {
    const [i0, j0, k0] = p.map((x) => cellOf(x - r)),
      [i1, j1, k1] = p.map((x) => cellOf(x + r))
    for (let k = k0; k <= k1; k++)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const list = hash.get(code(i, j, k))
          if (list) for (const s of list) if (visit(s)) return
        }
  }
  function store(p: V, i: number) {
    const c = code(cellOf(p[0]), cellOf(p[1]), cellOf(p[2]))
    if (!hash.has(c)) hash.set(c, [])
    hash.get(c)!.push(i)
  }
  function seed(p: V): Seed | undefined {
    const n = field.normal(...p)
    const s = field.sample(...p)
    const r = coat.size(p, n, s)
    if (!r) return
    let f = add(s.flow, n, -dot(s.flow, n))
    if (Math.hypot(...f) < 0.15) f = add([0, -1, 0], n, n[1])
    if (Math.hypot(...f) < 0.05) f = cross(n, [0, 0, 1])
    f = unit(f)
    return { p, n, f, b: cross(n, f), s, r, e: coat.stretch(s, p) }
  }
  for (const v of order) {
    const p: V = [skin[v * 3], skin[v * 3 + 1], skin[v * 3 + 2]]
    const c = seed(p)
    if (!c) continue
    let free = true
    around(p, 0.4, (i) => {
      const o = seeds[i],
        d = sub(o.p, p)
      const along = dot(d, c.f)
      const gap = dot(d, d) - along * along * (1 - 1 / c.e ** 2)
      if (gap < (0.43 * (o.r + c.r)) ** 2) {
        free = false
        return true
      }
    })
    if (!free) continue
    store(p, seeds.length)
    seeds.push(c)
  }
  // Cell of one seed in its tangent plane.
  function cell(i: number) {
    const c = seeds[i],
      R = c.r * 1.05
    let poly: [number, number][] = []
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) * Math.PI) / 4
      poly.push([Math.cos(a) * R * c.e, Math.sin(a) * R])
    }
    around(c.p, c.r * 2.1 * Math.max(1, c.e), (j) => {
      if (j === i) return
      const o = seeds[j]
      if (dot(o.n, c.n) < -0.2) return
      const d = sub(o.p, c.p)
      const x = dot(d, c.f) / c.e ** 2,
        y = dot(d, c.b)
      const reach = (dot(d, c.f) * x + y * y) * (c.r / (c.r + o.r))
      const next: [number, number][] = []
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k],
          b = poly[(k + 1) % poly.length]
        const da = a[0] * x + a[1] * y - reach,
          db = b[0] * x + b[1] * y - reach
        if (da <= 0) next.push(a)
        if (da * db < 0) {
          const t = da / (da - db)
          next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
        }
      }
      poly = next
      return poly.length < 3
    })
    return poly
  }
  // One Lloyd step evens out the spacing.
  const relaxed: Seed[] = []
  for (let i = 0; i < seeds.length; i++) {
    const c = seeds[i],
      poly = cell(i)
    if (poly.length < 3) continue
    const u = poly.reduce((s, q) => s + q[0], 0) / poly.length,
      v = poly.reduce((s, q) => s + q[1], 0) / poly.length
    const p = field.settle(add(add(c.p, c.f, u * 0.8), c.b, v * 0.8), 1)
    const moved = seed(p)
    if (moved) relaxed.push(moved)
  }
  seeds = relaxed
  hash = new Map()
  seeds.forEach((s, i) => store(s.p, i))

  for (let i = 0; i < seeds.length; i++) {
    const c = seeds[i],
      raw = cell(i)
    // Merge slivers so every plate stays a clean shape.
    const poly = raw.filter((a, k) => {
      const b = raw[(k + 1) % raw.length]
      return Math.hypot(a[0] - b[0], a[1] - b[1]) > c.r * 0.16
    })
    if (poly.length < 3) continue
    const n = poly.length
    const shade = field.open(c.p, c.n)
    const paint = coat.paint(c.p, c.n, c.s, shade)
    const vary = 0.84 + rng() * 0.32
    const reach = Math.max(...poly.map((q) => Math.abs(q[0]))) || 1
    const pos: number[] = [],
      col: Rgb[] = [],
      idx: number[] = []
    const place = (u: number, v: number, h: number) => {
      const q = add(add(c.p, c.f, u), c.b, v)
      const d = field.at(...q)
      pos.push(...add(q, c.n, h - d))
    }
    const small = c.r < 0.052
    const height = coat.thick * c.r * (0.85 + rng() * 0.3)
    const [cu, cv] = [0, 1].map((k) => poly.reduce((s, q) => s + q[k], 0) / n)
    for (const [u, v] of poly) {
      place(cu + (u - cu) * 0.985, cv + (v - cv) * 0.985, -0.012 * c.r - 0.003)
      col.push(dim(paint.groove, shade * 0.8))
    }
    for (const [u, v] of poly) {
      const rear = clamp(0.5 + (0.5 * u) / reach)
      const inset = 0.87 + 0.1 * rear * coat.lift
      place(cu + (u - cu) * inset, cv + (v - cv) * inset, height * (0.55 + coat.lift * (rear - 0.35)))
      const worn = paint.edge ? mixC(paint.top, paint.edge, rear * rear) : paint.top
      col.push(dim(worn, shade * vary * (0.8 + 0.36 * rear)))
    }
    if (small) {
      // Fine grain: a single raised pebble.
      for (let k = 1; k < n - 1; k++) idx.push(n, n + k, n + k + 1)
    } else {
      place(cu + reach * 0.12, cv, height * (0.9 + coat.keel))
      col.push(dim(paint.top, shade * vary * (1.02 + 0.2 * coat.keel)))
    }
    for (let k = 0; k < n; k++) {
      const m = (k + 1) % n
      idx.push(k, m, n + k, m, n + m, n + k)
      if (!small) idx.push(n + k, n + m, 2 * n)
    }
    out.put(finish, pos, idx, (k) => col[k], { anchor: c.p })
  }
  return seeds.length
}

// A curved horn, thorn, tooth or claw. Rings bulge like grown keratin.
export function thorn(
  out: Hide,
  path: V[],
  radii: number[],
  color: (t: number, a: number) => Rgb,
  opts: {
    finish?: Finish
    sides?: number
    steps?: number
    flat?: number // thickness across `axis` relative to the width
    axis?: V
    rings?: number
    ringDepth?: number
    keel?: number
    anchor?: V
  } = {},
) {
  const { sides = 7, steps = 7, flat = 1, axis = [0, 0, 1], rings = 0, ringDepth = 0.1, keel = 0 } = opts
  const line = curve(path)
  const pos: number[] = [],
    idx: number[] = [],
    col: Rgb[] = []
  let a = unit(axis)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const o = line.getPoint(t).toArray() as V,
      dir = line.getTangent(t).toArray() as V
    const x = t * (radii.length - 1),
      k = Math.min(radii.length - 2, Math.floor(x))
    let r = radii[k] + (radii[k + 1] - radii[k]) * (x - k)
    const ring = rings ? (t * rings) % 1 : 0
    if (rings) r *= 1 + ringDepth * (Math.sqrt(ring) - 0.6) * (1 - t * t)
    const b = unit(cross(dir, a))
    a = cross(b, dir)
    for (let j = 0; j < sides; j++) {
      const phi = (j / sides) * Math.PI * 2
      const ridge = 1 + keel * Math.abs(Math.cos(phi)) ** 6
      pos.push(
        ...add(add(o, a, Math.cos(phi) * Math.max(r, 0.0006) * flat), b, Math.sin(phi) * Math.max(r, 0.0006) * ridge),
      )
      const tone = color(t, phi)
      col.push(rings ? dim(tone, 1 - (0.5 - 0.54 * Math.min(1, ring * 3.4)) * (1 - t) ** 0.6) : tone)
      const q = i * sides + j,
        next = i * sides + ((j + 1) % sides)
      if (i) idx.push(q - sides, next - sides, q, next - sides, next, q)
    }
  }
  out.put(opts.finish ?? 'claw', pos, idx, (i) => col[i], { anchor: opts.anchor ?? path[0] })
}

// A broad dorsal shield with a raised, backswept keel.
export function shield(
  out: Hide,
  finish: Finish,
  field: Field,
  at: V,
  flow: V,
  size: { width: number; length: number; height: number; sweep?: number },
  color: (u: number, v: number) => Rgb,
) {
  const n = field.normal(...at)
  const f = unit(add(flow, n, -dot(flow, n))),
    b = cross(n, f)
  const U = 6,
    W = 8
  const pos: number[] = [],
    idx: number[] = [],
    col: Rgb[] = []
  for (let i = 0; i <= U; i++) {
    const u = i / U
    for (let j = 0; j <= W; j++) {
      const v = (2 * j) / W - 1,
        s = Math.abs(v)
      // Straight shoulders in front, a pointed lobe behind.
      const half = size.width * (0.8 + 0.2 * Math.sin(Math.PI * Math.min(1, u * 1.2)))
      const lobe = u * (1 - 0.42 * s ** 1.3 * u)
      const along = (lobe - 0.42) * size.length + (size.sweep ?? 0.35) * size.height * u ** 2 * (1 - s) ** 1.6
      const q = add(add(at, f, along), b, v * half)
      const d = clamp(field.at(...q), -0.3, 0.3)
      const edge = i === 0 || s === 1 ? -0.02 : 0.028 + 0.05 * u * size.length * (1 - s)
      const h = edge + size.height * u ** 1.5 * (1 - s) ** 1.7
      const p = add(q, n, h - d)
      pos.push(...p)
      col.push(color(u, v))
      const k = i * (W + 1) + j
      if (i && j) idx.push(k - W - 2, k - W - 1, k, k - W - 2, k, k - 1)
    }
  }
  // Close the overhang so no light leaks beneath the free edge.
  const base = U * (W + 1)
  const under = pos.length / 3
  for (let j = 0; j <= W; j++) {
    const q: V = [pos[(base + j) * 3], pos[(base + j) * 3 + 1], pos[(base + j) * 3 + 2]]
    const d = field.at(...q)
    pos.push(...add(add(q, n, -d - 0.02), f, -size.length * 0.12))
    col.push(dim(color(1, (2 * j) / W - 1), 0.32))
    if (j) idx.push(base + j - 1, base + j, under + j, base + j - 1, under + j, under + j - 1)
  }
  out.put(finish, pos, idx, (i) => col[i], { anchor: at })
}

// Spikes rooted under the skin, bending toward `lean` as they taper.
export function spiker(rng: () => number, base: (t: number) => Rgb) {
  return (
    out: Hide,
    f: Field,
    p: V,
    dir: V,
    len: number,
    r: number,
    lean: V = [0, 0, 0],
    ink: (t: number) => Rgb = base,
    flat = 0.6,
  ) => {
    r = Math.min(r, len * 0.4)
    const o = f.settle(p)
    const n = f.normal(...o)
    let a = unit(dir)
    // Lift points that would lie flat, and start them below the skin.
    a = unit(add(a, n, Math.max(0, 0.4 - dot(a, n))))
    const root = add(add(o, n, -1.05 * r), a, -0.8 * r)
    const L = len * (0.9 + 0.2 * rng()) + 1.2 * r
    thorn(
      out,
      [root, add(add(root, a, L * 0.5 + 0.5 * r), lean, L * 0.1), add(add(root, a, L), lean, L * 0.42)],
      [r * 1.15, r * 1.42, r * 0.98, r * 0.5, 0],
      ink,
      { flat, keel: 0.3, steps: 8, sides: 8, anchor: o },
    )
  }
}
