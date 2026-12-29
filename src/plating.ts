import * as T from 'three'
import type { Field, Sample } from './field.ts'
import type { Materials, V } from './mesh.ts'
import { counted, keep, keepGeometry, next, nextGeometry, replaying, skip } from './tape.ts'

export type Rgb = [number, number, number]
export type Finish = 'crust' | 'slick' | 'claw' | 'sail' | 'water' | 'light' | 'vane' | 'gem' | 'flame' | 'gauze' | 'dust' | 'veil'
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

// Frames carried along a line, so a ridge stays on the same side of the body
// through any bend. Level stretches slowly turn the ridge skyward.
export function ridge(path: V[], start: V = [1, 0.6, 0]) {
  const line = curve(path),
    N = 80
  const ups: V[] = []
  let up = start
  for (let i = 0; i <= N; i++) {
    const flow = line.getTangentAt(i / N).toArray() as V
    const level = 1 - Math.abs(flow[1])
    const next = add(up, [0, 1, 0], (i ? 0.12 : 0.8) * level)
    up = unit(add(next, flow, -dot(next, flow)))
    ups.push(up)
  }
  return (t: number) => {
    const at = clamp(t)
    const flow = line.getTangentAt(at).toArray() as V
    const near = ups[Math.round(at * N)]
    const up = unit(add(near, flow, -dot(near, flow)))
    const side = cross(flow, up)
    return {
      o: line.getPointAt(at).toArray() as V,
      flow,
      up,
      side,
      ray: (angle: number) => add(mixV([0, 0, 0], up, Math.cos(angle)), side, Math.sin(angle)),
    }
  }
}

// Collects geometry by finish and binds it to the skeleton as it arrives.
export class Hide {
  batches = new Map<
    Finish,
    { pos: number[]; nor: number[]; col: number[]; uv: number[]; idx: number[]; bone: number[]; weight: number[]; dye: number[]; mark: number[] }
  >()
  bind: Binding
  // Anything drooping below the ground lies flat on it instead.
  floor = -Infinity
  // Added to the uv of parts that come without one, see `silken`.
  silk = 0
  constructor(bind: Binding = () => [0, 0, 0, 0, 1, 0, 0, 0]) {
    this.bind = bind
  }
  put(
    finish: Finish,
    pos: ArrayLike<number>,
    idx: ArrayLike<number>,
    col: (i: number) => Rgb,
    extra: { nor?: ArrayLike<number>; uv?: ArrayLike<number>; parts?: number[]; anchor?: V; dye?: (i: number) => Rgb; mark?: ArrayLike<number> } = {},
  ) {
    if (!this.batches.has(finish))
      this.batches.set(finish, { pos: [], nor: [], col: [], uv: [], idx: [], bone: [], weight: [], dye: [], mark: [] })
    const b = this.batches.get(finish)!
    if (replaying()) return
    const at = b.pos.length / 3,
      n = pos.length / 3
    const nor = extra.nor ?? smoothNormals(pos, idx)
    // Rigid ornaments follow the skin at their root.
    const fixed = extra.anchor && this.bind(extra.anchor)
    const plain = finish === 'slick' || finish === 'crust' ? this.silk : 0
    for (let i = 0; i < n; i++) {
      const y = pos[i * 3 + 1]
      b.pos.push(pos[i * 3], y < this.floor ? this.floor + (y - this.floor) * 0.08 : y, pos[i * 3 + 2])
      b.nor.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2])
      b.col.push(...col(i))
      b.uv.push(extra.uv?.[i * 2] ?? plain, extra.uv?.[i * 2 + 1] ?? 0)
      const w = fixed ?? this.bind([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], extra.parts?.[i])
      b.bone.push(w[0], w[1], w[2], w[3])
      b.weight.push(w[4], w[5], w[6], w[7])
      // A second color and two more numbers, which only painted sheets have a use for.
      if (extra.dye) b.dye.push(...extra.dye(i))
      if (extra.mark) b.mark.push(extra.mark[i * 2], extra.mark[i * 2 + 1])
    }
    for (let i = 0; i < idx.length; i++) b.idx.push(idx[i] + at)
  }
  // The same parts in polished gold, or in brushed metal of any color. Their uv tells the
  // shader of `claw`.
  gilded() {
    return this.plated(4)
  }
  forged() {
    return this.plated(6)
  }
  private plated(grade: number): Hide {
    const gilt: Hide = Object.create(this)
    gilt.put = (finish, pos, idx, col, extra = {}) =>
      this.put(finish, pos, idx, col, finish === 'claw' ? { ...extra, uv: Array.from({ length: (pos.length / 3) * 2 }, (_, i) => (i % 2 ? grade : 0)) } : extra)
    return gilt
  }
  finish(materials: Materials, skeleton?: T.Skeleton, mirror = false) {
    const group = new T.Group()
    if (replaying()) {
      for (let n = next<number>(); n > 0; n--) {
        const finish = next<Finish>()
        group.add(this.mesh(finish, nextGeometry(), materials, skeleton))
      }
      return group
    }
    keep(this.batches.size)
    for (const [finish, b] of this.batches) {
      const g = new T.BufferGeometry()
      const flip = (list: number[]) => (mirror ? list.map((x, i) => (i % 3 === 2 ? -x : x)) : list)
      g.setAttribute('position', new T.Float32BufferAttribute(flip(b.pos), 3))
      g.setAttribute('normal', new T.Float32BufferAttribute(flip(b.nor), 3))
      g.setAttribute('color', new T.Float32BufferAttribute(b.col, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2))
      if (b.dye.length) g.setAttribute('dye', new T.Float32BufferAttribute(b.dye, 3))
      if (b.mark.length) g.setAttribute('mark', new T.Float32BufferAttribute(b.mark, 2))
      const idx = mirror ? b.idx.slice() : b.idx
      if (mirror) for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]
      g.setIndex(idx)
      if (skeleton) {
        g.setAttribute('skinIndex', new T.Uint16BufferAttribute(b.bone, 4))
        g.setAttribute('skinWeight', new T.Float32BufferAttribute(b.weight, 4))
      }
      keep(finish)
      keepGeometry(g)
      group.add(this.mesh(finish, g, materials, skeleton))
    }
    return group
  }
  private mesh(finish: Finish, g: T.BufferGeometry, materials: Materials, skeleton?: T.Skeleton) {
    let mesh: T.Mesh
    if (skeleton) {
      const skinned = new T.SkinnedMesh(g, materials[finish])
      skinned.bind(skeleton, new T.Matrix4())
      skinned.frustumCulled = false
      // Three.js bends every vertex of a new skin to find the middle by which it sorts meshes.
      // For opaque ones a few vertices tell the same order.
      if (!materials[finish].transparent)
        skinned.computeBoundingSphere = () => {
          const sphere = (skinned.boundingSphere ??= new T.Sphere()).makeEmpty(),
            v = new T.Vector3()
          for (let i = 0; i < g.attributes.position.count; i += 16) sphere.expandByPoint(skinned.getVertexPosition(i, v))
        }
      mesh = skinned
    } else mesh = new T.Mesh(g, materials[finish])
    const airy = finish === 'light' || finish === 'water' || finish === 'flame'
    mesh.castShadow = !airy && finish !== 'gauze' && finish !== 'veil'
    mesh.receiveShadow = !airy
    return mesh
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
  // Feathers and fur overlap instead of tiling, `length` times their width.
  shape?: (p: V, s: Sample) => 'plate' | 'feather' | 'fur' | 'down'
  length?: number | ((p: V, s: Sample) => number)
  nap?: (p: V, s: Sample) => number // one where fur lies fine and flat
  rows?: number // how finely a strand of fur bends
}

// Pack scales over the skin, relax them, then cut each one to its Voronoi cell.
// Neighbors share their borders exactly, so the plates tile like real hide.
// `known` holds the normal and sample at each vertex when the skin has already read them.
export function plates(out: Hide, finish: Finish, field: Field, skin: number[], coat: Coat, known?: { n: V[]; s: Sample[] }) {
  if (replaying()) return skip(coat.rng)
  const { rng, keep } = counted(coat.rng)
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
    const i0 = cellOf(p[0] - r),
      j0 = cellOf(p[1] - r),
      k0 = cellOf(p[2] - r),
      i1 = cellOf(p[0] + r),
      j1 = cellOf(p[1] + r),
      k1 = cellOf(p[2] + r)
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
  function seed(p: V, n = field.normal(...p), s = field.sample(...p)): Seed | undefined {
    const r = coat.size(p, n, s)
    if (!r) return
    let f = add(s.flow, n, -dot(s.flow, n))
    if (Math.hypot(...f) < 0.15) f = add([0, -1, 0], n, n[1])
    if (Math.hypot(...f) < 0.05) f = cross(n, [0, 0, 1])
    f = unit(f)
    return { p, n, f, b: cross(n, f), s, r, e: coat.stretch(s, p) }
  }
  let widest = 0
  for (const v of order) {
    const p: V = [skin[v * 3], skin[v * 3 + 1], skin[v * 3 + 2]]
    const c = known ? seed(p, known.n[v], known.s[v]) : seed(p)
    if (!c) continue
    let free = true
    // No seed further away than this can crowd it.
    around(p, Math.min(0.4, 0.44 * (widest + c.r) * Math.max(1, c.e)), (i) => {
      const o = seeds[i],
        dx = o.p[0] - p[0],
        dy = o.p[1] - p[1],
        dz = o.p[2] - p[2]
      const along = dx * c.f[0] + dy * c.f[1] + dz * c.f[2]
      const gap = dx * dx + dy * dy + dz * dz - along * along * (1 - 1 / c.e ** 2)
      if (gap < (0.43 * (o.r + c.r)) ** 2) {
        free = false
        return true
      }
    })
    if (!free) continue
    store(p, seeds.length)
    seeds.push(c)
    widest = Math.max(widest, c.r)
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
    const open = field.open(c.p, c.n)
    const paint = coat.paint(c.p, c.n, c.s, open)
    const shape = coat.shape?.(c.p, c.s) ?? 'plate'
    const vary = shape === 'down' ? 0.95 + rng() * 0.1 : 0.84 + rng() * 0.32
    // Light gets around in down, so its creases stay soft.
    const shade = shape === 'down' ? 0.5 + 0.44 * open : open
    if (shape !== 'plate') {
      const down = shape === 'down',
        fur = shape === 'fur' || down
      const reach = typeof coat.length === 'function' ? coat.length(c.p, c.s) : (coat.length ?? 2.6)
      const nap = (fur && coat.nap?.(c.p, c.s)) || 0
      const long = c.r * reach * (down ? 1.4 : 1) * (1 + 0.8 * nap) * (fur ? 1.7 : 1) * (0.85 + 0.3 * rng())
      const sway = (rng() - 0.5) * (fur ? 0.5 - 0.25 * nap : 0.22)
      const f = unit(add(c.f, c.b, sway))
      // Down grows out of the skin. Everything else lies on it.
      const root = down ? add(add(c.p, f, -long * 0.3), c.n, -0.006) : add(c.p, f, -long * 0.3)
      vane(out, root, add(f, c.n, down ? 0.2 - 0.08 * nap : fur ? 0.3 - 0.25 * nap : 0.16), cross(c.n, f), long, c.r * (down ? 1.12 : fur ? 0.5 : 0.82), (t, x) => {
        const tip = paint.edge ? mixC(paint.top, paint.edge, t * t * (down ? 0.6 : 1)) : paint.top
        return dim(mixC(down ? mixC(paint.groove, paint.top, 0.9) : paint.groove, tip, Math.max(nap, step(t, 0.08, 0.5))), shade * (vary + (1 - vary) * 0.45 * nap) * (0.94 + 0.12 * x * (1 - nap)))
      }, {
        kind: down ? 3 : fur ? 2 : 0,
        skin: down ? c.n : undefined,
        seed: Math.floor(rng() * 16),
        rows: down ? 3 : fur ? (coat.rows ?? 4) : 5,
        curl: add([0, 0, 0], c.n, fur ? -0.12 * (1 - nap) : -0.13),
        camber: 0.24 * (1 - 0.7 * nap),
        point: down ? 0.6 : fur ? 0.8 : 0.45,
        anchor: c.p,
        hug: (p) => {
          if (down && dot(sub(p, root), f) < 0.3 * long) return p
          const d = field.at(...p)
          const clear = 0.012 - 0.008 * nap
          return d < clear ? add(p, c.n, clear - d) : p
        },
      })
      continue
    }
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
  keep()
}

// One feather, leaf or lock of hair: a cambered strip, broad below the middle
// and drawn to a point. `side` lies in its plane and `curl` bends it as it grows.
export function vane(
  out: Hide,
  root: V,
  dir: V,
  side: V,
  length: number,
  width: number,
  color: (t: number, x: number) => Rgb,
  opts: {
    kind?: number // 0 feather, 1 leaf, 2 fur, 3 down
    skin?: V // normal of the skin below, which lights down as one soft coat
    seed?: number
    rows?: number
    curl?: V // displacement at the tip over the length
    camber?: number
    point?: number // 0 blunt, 1 lance
    lean?: number // wider trailing half
    wave?: number
    anchor?: V
    hug?: (p: V) => V
  } = {},
) {
  const { kind = 0, seed = 0, rows = 7, curl = [0, 0, 0], camber = 0.18, point = 0.4, lean = 0, wave = 0 } = opts
  const d = unit(dir)
  const a = unit(add(side, d, -dot(side, d))),
    n = cross(d, a)
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [],
    col: Rgb[] = [],
    nor: number[] = []
  const xs = [-1, 0, 1]
  for (let i = 0; i <= rows; i++) {
    const t = i / rows
    const taper = Math.min(1, t * (kind === 2 ? 9 : 3.4) + 0.12) * (1 - t ** (3.4 - 2.2 * point)) ** (0.55 + 0.35 * point)
    const broad = kind === 3 ? (0.8 + 0.8 * t * (1 - t)) * (1 - 0.9 * point * t) : taper
    const o = add(add(root, d, length * t), curl, length * t * t)
    const flutter = wave * Math.sin(t * 9 + seed) * width * t
    for (const x of xs) {
      const w = width * Math.max(broad, 0.015) * (1 + lean * x)
      const p = add(add(o, a, x * w), n, flutter - camber * w * x * x)
      pos.push(...(opts.hug ? opts.hug(p) : p))
      uv.push(x + 4 * seed, t * 0.998 + 2 * kind)
      if (opts.skin) nor.push(...unit(add(add(opts.skin, d, 0.35 * t), a, 0.3 * x)))
      col.push(color(t, x))
    }
    if (i)
      for (let j = 0; j < 2; j++) {
        const q = i * 3 + j
        idx.push(q - 3, q - 2, q, q - 2, q + 1, q)
      }
  }
  out.put('vane', pos, idx, (k) => col[k], { uv, anchor: opts.anchor ?? root, nor: opts.skin && nor })
}

// A cut crystal: a six-sided shaft with a chisel point.
export function crystal(out: Hide, root: V, dir: V, length: number, r: number, color: (t: number) => Rgb, anchor?: V) {
  const d = unit(dir)
  const a = unit(Math.abs(d[1]) > 0.9 ? cross(d, [1, 0, 0]) : cross(d, [0, 1, 0])),
    b = cross(d, a)
  const pos: number[] = [],
    idx: number[] = [],
    col: Rgb[] = []
  const rings: [number, number][] = [
    [-0.12, 0.72],
    [0.3, 1],
    [0.68, 0.86],
  ]
  rings.forEach(([t, w], i) => {
    for (let j = 0; j < 6; j++) {
      const phi = (j / 6) * Math.PI * 2 + 0.3
      const R = r * w * (j % 2 ? 1 : 0.86)
      pos.push(...add(add(add(root, d, length * t), a, Math.cos(phi) * R), b, Math.sin(phi) * R))
      col.push(color(t))
      const q = i * 6 + j,
        m = i * 6 + ((j + 1) % 6)
      if (i) idx.push(q - 6, m - 6, q, m - 6, m, q)
    }
  })
  pos.push(...add(add(root, d, length), a, r * 0.18))
  col.push(color(1))
  for (let j = 0; j < 6; j++) idx.push(12 + j, 12 + ((j + 1) % 6), 18)
  out.put('gem', pos, idx, (i) => col[i], { anchor: anchor ?? root })
}

// A tongue of fire, climbing and thinning along a path.
export function tongue(out: Hide, path: V[], r: number, color: (t: number) => Rgb, anchor?: V) {
  const line = curve(path)
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [],
    col: Rgb[] = []
  const steps = 9,
    sides = 7
  let a: V = [0, 0, 1]
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const o = line.getPoint(t).toArray() as V,
      dir = line.getTangent(t).toArray() as V
    const w = r * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t) ** 0.72) + 0.001
    const b = unit(cross(dir, a))
    a = cross(b, dir)
    for (let j = 0; j < sides; j++) {
      const phi = (j / sides) * Math.PI * 2
      pos.push(...add(add(o, a, Math.cos(phi) * w * 0.7), b, Math.sin(phi) * w))
      uv.push(j / sides, t)
      col.push(color(t))
      const q = i * sides + j,
        m = i * sides + ((j + 1) % sides)
      if (i) idx.push(q - sides, m - sides, q, m - sides, m, q)
    }
  }
  out.put('flame', pos, idx, (i) => col[i], { uv, anchor: anchor ?? path[0] })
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
