import { random } from '../dna.ts'
import type { Field } from '../field.ts'
import type { V } from '../mesh.ts'
import { add, cross, crystal, curve, dim, dot, mixC, mixV, step, sub, unit, vane, type Hide, type Rgb } from '../plating.ts'
import { dressing } from '../tape.ts'
import { across, brass, copper, lathe, rivet, star, steel } from './forge.ts'
import type { TailEnd } from './tails.ts'
import { hex } from './tones.ts'
import { PART, type Kit, type Paint, type WingShape } from './types.ts'

// Where wings and tail ends leave the body. What grew there swells out of the flesh, in the
// scales, fur or feathers around it. What was built is fitted to the skin it sits on.

const { cos, sin, max, min, hypot, PI } = Math
const zero: V = [0, 0, 0]

export type Tone = (p: V, n: V) => Rgb
export interface Shoulder {
  core: V // well inside the body
  socket: V
  path: V[] // from the socket to where the wing takes over
  rise: V // where that leaves the skin
  end: V
  axis: V
  r: number
  u: number // a hundred pixels of the wing's sheet
  dress: NonNullable<WingShape['root']>['dress']
}
export function shoulder(f: Field, shape: WingShape, at: V, wk: number, w: (x: number, y: number, z: number) => V): Shoulder | undefined {
  if (!shape.root) return
  const u = wk * 100,
    r = shape.root.r * wk,
    { to, on, dress } = shape.root
  let socket = at
  const first = w(...to)
  if (dress === 'plate') {
    // Machines sit on the skin, however round it is.
    const out = unit([0.1, 0.72, 0.69])
    for (let i = 0; i < 40 && f.nearest(add(socket, first)).gap < 0.05 * u; i++) socket = add(socket, out, 0.03 * u)
  }
  // Follow the wing outward until it is clear of the body.
  const line = [[0, 0, 0] as V, first, ...(on ? on.map((p) => w(...p)) : [mixV(zero, first, 4)])].map((p) => add(socket, p))
  const path = [line[0]]
  let rise = line[0],
    end = line[1]
  for (let k = 1, clear = false; k < line.length && !clear; k++) {
    const n = 12
    for (let i = 1; i <= n && !clear; i++) {
      end = mixV(line[k - 1], line[k], i / n)
      const { gap } = f.nearest(end)
      if (gap < -0.35 * r) rise = end
      // Only an arm is worth a stump. Sheets begin right at the skin.
      clear = gap > (on ? 0.45 : -0.15) * r && (k > 1 || i === n)
    }
    path.push(end)
  }
  const core: V = [socket[0], socket[1] - 0.14 * u, socket[2] * 0.4]
  return { core, socket, path, rise, end, axis: unit(sub(end, path[path.length - 2])), r, u, dress }
}
const flip = ([x, y, z]: V): V => [x, y, -z]
const other = (s: Shoulder): Shoulder => ({ ...s, core: flip(s.core), socket: flip(s.socket), path: s.path.map(flip), rise: flip(s.rise), end: flip(s.end), axis: flip(s.axis) })

// The muscle that carries a wing.
export function shoulders(f: Field, kit: Kit, s: Shoulder) {
  // Under fur the hide stays bare.
  const scale = kit.plan.pelt ? 0.056 : f.nearest(s.socket).scale,
    base = { part: PART.body, blend: 0.3 * s.u }
  for (const q of [s, other(s)]) {
    f.cone([...q.core, s.r * 1.75], [...q.socket, s.r * 1.42], { ...base, scale, flow: q.axis })
    const n = q.path.length - 1
    for (let i = 1; i <= n; i++) f.cone([...q.path[i - 1], s.r * (1.42 - (0.38 * (i - 1)) / n)], [...q.path[i], s.r * (1.42 - (0.38 * i) / n)], { ...base, blend: 0.16 * s.u, scale: scale * 0.72, flow: q.axis })
  }
}

// Points on the skin around an axis, the ones farthest up it last. Rays that would leave
// through another part of the body are left out.
function around(f: Field, from: V, to: V, n: number, reach: number, turn = 0) {
  const spots: { p: V; n: V; ray: V; t: number; i: number }[] = []
  const [a, b] = across(sub(to, from))
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      phi = i * 2.399963 + turn,
      ray = add(mixV(zero, a, cos(phi)), b, sin(phi)),
      o = mixV(from, to, t)
    const p = f.cast(o, ray, reach * 1.2)
    if (hypot(...sub(p, o)) > reach) continue
    spots.push({ p, n: f.normal(...p), ray, t, i })
  }
  return spots
}

// The skin runs into the color of a wing that is not made of it, and nothing grows on it
// below a plate.
export function stained(kit: Kit, s: Shoulder) {
  const P = kit.trim
  const tone = s.dress === 'star' || s.dress === 'gem' ? mixC(P.glow, P.tip, 0.25) : s.dress === 'tuft' ? mixC(P.deep, P.warm, 0.6) : undefined
  const ends = [s, other(s)]
  return {
    paint: (paint: Paint, p: V): Paint => {
      if (!tone) return paint
      const t = 0.8 * (1 - step(min(...ends.map((q) => hypot(...sub(p, q.end)))), 0.3 * s.r, 3.2 * s.r))
      return t ? { top: mixC(paint.top, tone, t), groove: mixC(paint.groove, dim(tone, 0.5), t), edge: paint.edge && mixC(paint.edge, dim(tone, 1.1), t) } : paint
    },
    bare: (p: V) =>
      s.dress === 'plate' &&
      ends.some((q) => {
        const way = sub(p, q.rise),
          far = hypot(...way)
        return far < s.r * 2.5 && dot(way, unit(sub(q.end, q.rise))) > cos(1.42) * far
      }),
  }
}

// What sprouts on a shoulder, so that nothing begins at a line.
export function collar(out: Hide, f: Field, kit: Kit, s: Shoulder, tone: Tone) {
  const { d, preview, trim: P } = kit
  const dress = s.dress ?? (kit.plan.soft || kit.plan.pelt ? 'fur' : undefined)
  if (!dress) return
  dressing(kit, () => {
    for (const q of [s, other(s)]) {
      const rng = random(d.seed ^ 0x5d1)
      const { u, r, axis } = q
      if (dress === 'plate') {
        pauldron(out.forged(), f, kit, q)
        continue
      }
      const n = Math.round((dress === 'gem' ? 34 : dress === 'star' ? 26 : kit.plan.pelt ? 80 : 120) * (preview ? 0.4 : 1))
      for (const { p, n: normal, t, i } of around(f, add(q.rise, axis, (0.55 * kit.cub - 0.9) * r), add(q.end, axis, -0.15 * r), n, r * 2.5)) {
        const way = unit(add(add(axis, normal, 0.2 + 0.25 * (1 - t)), [0.3, 0, 0], 1)),
          skin = tone(p, normal)
        if (dress === 'gem') {
          const L = (0.12 + 0.34 * t) * u * (0.75 + 0.5 * rng())
          crystal(out, add(p, normal, -0.02 * u), add(way, normal, 0.8 - 0.4 * t), L, (0.035 + 0.055 * t) * u, (x) => mixC(mixC(skin, P.glow, 0.25), mixC(P.glow, P.tip, 0.3), step(x, 0, 0.6)), p)
        } else if (dress === 'star') {
          star(out, add(p, normal, 0.022 * u), normal, axis, (0.028 + 0.05 * t * rng()) * u, () => mixC(P.glow, [1, 1, 1], 0.45), { points: i % 2 ? 4 : 5, deep: 0.35, waist: 0.4, finish: 'light', anchor: p })
        } else {
          const fur = dress === 'fur' && !!kit.plan.pelt,
            down = dress === 'tuft' || fur
          const L = (down ? 0.3 : 0.2 + 0.14 * t) * u * (0.8 + 0.4 * rng()),
            lit = rng()
          const far = dress === 'fur' ? mixC(skin, P.tip, 0.18) : dress === 'tuft' ? mixC(P.warm, P.tip, 0.3 + 0.4 * lit) : mixC(d.wings === 10 ? mixC(dim(P.glow, 0.5), P.deep, 0.4) : P.web, P.warm, 0.3 + 0.4 * lit)
          vane(out, add(p, normal, -0.015 * u), way, cross(normal, way), L, L * (down ? 0.16 : 0.24), (x) => mixC(dim(skin, mixV([0.8, 0, 0], [0.98, 0, 0], kit.cub)[0] + 0.1 * x), far, step(x, 0.25, 1) * (0.25 + 0.75 * t)), {
            kind: fur && kit.cub ? 3 : down ? 2 : 0,
            skin: kit.cub || fur ? normal : undefined,
            seed: i % 16,
            rows: preview ? 3 : 5,
            point: down ? 0.7 : 0.4,
            camber: 0.3,
            curl: mixV(zero, normal, -0.2),
            anchor: p,
          })
        }
      }
    }
  })
}

// A shield over the shoulder, hammered to its shape, on a leather pad. Straps hold the
// pair together across the back and the chest.
function pauldron(out: Hide, f: Field, kit: Kit, s: Shoulder) {
  const { preview, palette } = kit,
    { u, r } = s
  const heart = s.rise,
    reach = r * 2.6
  const axis = unit(sub(s.end, heart)),
    [a, b] = across(axis)
  const deep = 0.015
  const spot = (psi: number, phi: number, h: number) => {
    const ray = unit(add(mixV(zero, axis, cos(psi)), add(mixV(zero, a, cos(phi)), b, sin(phi)), sin(psi)))
    const p = f.cast(heart, ray, reach * 1.05),
      far = hypot(...sub(p, heart))
    // Where the body goes on, the plate runs out below the skin.
    return far > reach ? add(heart, ray, reach * 0.96) : add(p, f.normal(...p), h * u)
  }
  const sides = preview ? 14 : 30
  const shell = (rows: [number, number][], color: (i: number, phi: number) => Rgb) => {
    // Every step of the profile keeps its own corners, so rims stay crisp.
    for (let k = 0; k + 1 < rows.length; k++) {
      const pos: number[] = [],
        idx: number[] = [],
        col: Rgb[] = []
      for (const [psi, h] of [rows[k], rows[k + 1]])
        for (let j = 0; j < sides; j++) {
          const phi = (j / sides) * 2 * PI
          pos.push(...spot(psi, phi, h))
          col.push(color(k, phi))
        }
      for (let j = 0; j < sides; j++) {
        const m = (j + 1) % sides
        idx.push(j, sides + j, m, m, sides + j, sides + m)
      }
      out.put('claw', pos, idx, (i) => col[i])
    }
  }
  const leather = mixC(hex('6b3f22'), palette.deep, 0.2)
  shell([[1.62, deep - 0.03], [1.56, deep + 0.03], [1.3, deep + 0.035]], (i) => dim(leather, i ? 1 : 0.7))
  shell([[1.36, deep + 0.03], [1.34, deep + 0.085], [1.24, deep + 0.085], [1.22, deep + 0.055]], (i) => (i === 1 ? brass : dim(brass, 0.75)))
  shell([[1.24, deep + 0.055], [0.98, deep + 0.06], [0.72, deep + 0.065]], (_, phi) => dim(mixC(palette.skin, steel, 0.35), 0.95 + 0.08 * cos(phi * 5)))
  shell([[0.74, deep + 0.06], [0.72, deep + 0.11], [0.56, deep + 0.115], [0.5, deep + 0.03]], (i) => (i === 1 ? copper : dim(copper, 0.7)))
  // The joint itself is a ball in a cup.
  const R = [0, 1, 2, 3, 4, 5].reduce((sum, i) => sum + hypot(...sub(spot(0.5, (i / 3) * PI, 0), heart)) / 6, 0)
  lathe(out, heart, axis, Array.from({ length: 6 }, (_, i) => [cos(0.62 - 0.124 * i) * R * (1 + 0.05 * i), sin(0.62 - 0.124 * i) * R] as [number, number]), (i) => dim(steel, 0.55 + 0.08 * i), { sides: preview ? 12 : 24, soft: true, anchor: s.end })
  for (let i = 0; i < (preview ? 0 : 12); i++) {
    const phi = ((i + 0.5) / 12) * 2 * PI,
      p = spot(1.1, phi, deep + 0.055),
      way = sub(p, heart)
    if (hypot(...way) < reach * 0.94) rivet(out, p, way, 0.03 * u, brass, p)
  }
  // One strap over the withers, drawn by the near shoulder for both.
  if (s.socket[2] < 0) return
  const middle: V = [s.socket[0], s.core[1] - 0.05 * u, 0]
  const N = preview ? 14 : 40
  const pos: number[] = [],
    idx: number[] = [],
    col: Rgb[] = []
  const wide = 0.1 * u
  // It ends below the shields, not inside their cups.
  let far = 0.43 * PI
  while (far > 0.5 && hypot(...sub(f.cast(middle, [0, cos(far), sin(far)], 2), heart)) < 0.75 * reach) far -= 0.06
  for (let i = 0; i <= N; i++) {
    const phi = (2 * (i / N) - 1) * far
    ;[-1, -0.8, 0.8, 1].forEach((x, j) => {
      const ray: V = [0, cos(phi), sin(phi)],
        o: V = [middle[0] + x * wide, middle[1], 0]
      const p = f.cast(o, ray, 2)
      pos.push(...add(p, f.normal(...p), (Math.abs(x) === 1 ? -0.01 : deep + 0.035) * u))
      col.push(dim(leather, Math.abs(x) === 1 ? 0.55 : i % 2 && !preview ? 1.12 : 0.95))
      const k = i * 4 + j
      if (i && j) idx.push(k - 5, k - 4, k, k - 5, k, k - 1)
    })
  }
  out.put('claw', pos, idx, (i) => col[i])
}

// ---- Tails ----
// The color the last stretch of a tail runs into.
export function melting(kit: Kit, end: TailEnd, size: number, twin: boolean) {
  const P = kit.trim,
    white: Rgb = [1, 1, 1]
  const [tone, from, much] = (
    {
      0: [mixC(mixC(P.deep, P.web, 0.5), P.warm, 0.25), -1, 0.7],
      1: [dim(P.deep, 0.62), -1.1, 0.85],
      2: [mixC(P.deep, P.skin, 0.6), -1, 0.8],
      3: [mixC(P.skin, P.glow, 0.6), -1.2, 0.8],
      4: [mixC(P.deep, P.horn, 0.5), -1.4, 0.55],
      10: [mixC(P.glow, white, 0.12), -1.5, 0.9],
      12: [mixC(P.deep, mixC(P.web, P.glow, 0.25), 0.6), -1.1, 0.85],
    } as Record<number, [Rgb, number, number]>
  )[kit.d.tail] ?? [P.skin, 0, 0]
  // Measured along the bend of the tail, or a curled one stains the haunch it touches.
  const stops = 9,
    line = Array.from({ length: stops }, (_, i) => end.back(((-from * i) / (stops - 1)) * size))
  // A burning tail glows where the fire comes out.
  const ember = kit.d.tail === 1 ? mixC(P.glow, white, 0.25) : undefined
  return (paint: Paint, p: V): Paint => {
    if (!much) return paint
    const q = twin && p[2] * end.tip[2] < 0 ? flip(p) : p
    // Past the tip only a fluke spreads. Beside anything else lies the body of a curled cub.
    const beyond = dot(sub(q, end.tip), end.dir) / size
    let x = 0,
      off = 0
    if (beyond < 0) {
      off = Infinity
      for (let i = 1; i < stops; i++) {
        const a = line[i - 1],
          ab = sub(line[i], a),
          u = Math.min(1, max(0, dot(sub(q, a), ab) / dot(ab, ab))),
          far = hypot(...sub(q, add(a, ab, u)))
        if (far < off) (off = far), (x = (from * (i - 1 + u)) / (stops - 1))
      }
      off = max(0, off - end.r) / size
    } else off = hypot(...add(sub(q, end.tip), end.dir, -beyond * size)) / size
    const t = much * step(x, from, 0) * (1 - (beyond < 0 || kit.d.tail !== 2 ? step(off, 0.25, 0.55) : step(off, 0.8, 1.5)))
    if (!t) return paint
    const hot = ember ? step(x, -0.42, -0.06) : 0,
      into = ember ? mixC(tone, ember, hot) : tone
    return { top: mixC(paint.top, into, t), groove: mixC(paint.groove, dim(into, 0.55 + 0.35 * hot), t), edge: paint.edge && mixC(paint.edge, dim(into, 1.15 - 0.15 * hot), t) }
  }
}

// Where a cuff covers the tail.
export const fitted = (kit: Kit, end: TailEnd, size: number, twin: boolean) =>
  [8, 9, 11].includes(kit.d.tail)
    ? (p: V) => {
        const q = sub(twin && p[2] * end.tip[2] < 0 ? flip(p) : p, end.back(0.3 * size))
        return dot(q, unit(sub(end.tip, end.back(0.6 * size)))) > -0.26 * size && hypot(...q) < 0.6 * size + end.r
      }
    : undefined

// Small feathers that hand over from the skin to a train of long ones.
export function coverts(out: Hide, f: Field, kit: Kit, end: TailEnd, size: number, tone: Tone, far: (t: number) => Rgb, { from = -0.75, long = 0.4, count = 70 } = {}) {
  dressing(kit, () => {
    const rng = random(kit.d.seed ^ 0xc07)
    const n = Math.round(count * (kit.preview ? 0.4 : 1))
    for (const { p, n: normal, t, i } of around(f, end.back(-from * size), end.p, n, end.r * 3 + 0.12 * size)) {
      const skin = tone(p, normal),
        way = unit(add(end.dir, normal, 0.22 + 0.25 * t)),
        L = long * size * (0.55 + 0.6 * t) * (0.85 + 0.3 * rng()),
        lit = rng()
      vane(out, add(p, normal, -0.01), way, cross(normal, way), L, L * 0.2, (x) => mixC(dim(skin, 0.85), mixC(skin, far(lit), 0.35 + 0.65 * t), step(x, 0.1, 0.9)), { seed: i % 16, rows: 5, point: 0.45, camber: 0.3, curl: mixV(zero, normal, -0.12), anchor: end.p, hug: (q) => [q[0], max(0.015, q[1]), q[2]] })
    }
  })
}

// Metal that was fitted to one tail: a leather lining, three shells that overlap like those of
// a lobster, and a neck that narrows into the shaft going `onward`.
export function cuff(plain: Hide, f: Field, kit: Kit, end: TailEnd, size: number, onward: V[], shaft: number) {
  const { preview, trim: P } = kit
  const way = curve([end.tip, ...onward])
  const sides = preview ? 12 : 26
  const thick = 0.006 + 0.012 * size
  let a: V = unit(cross(end.dir, [0.2, 0.3, 1]))
  type Ring = { o: V; d: V; a: V; R: number[] }
  // Before zero a ring lies on the tail, after it on the way to the shaft.
  const ring = (x: number): Ring => {
    const o = x <= 0 ? end.back(-x * size) : (way.getPoint(min(1, x)).toArray() as V)
    const d = x <= 0 ? unit(sub(end.back(max(0, -x * size - 0.03)), end.back(-x * size + 0.03))) : (way.getTangent(min(1, x)).toArray() as V)
    a = unit(add(a, d, -dot(a, d)))
    const b = cross(d, a)
    const hug = (at: V) => {
      const R = Array.from({ length: sides }, (_, j) => {
        const phi = (j / sides) * 2 * PI,
          ray = add(mixV(zero, a, cos(phi)), b, sin(phi))
        return min(end.r * 2.4 + 0.1 * size, hypot(...sub(f.cast(at, ray, end.r * 3 + 0.2), at)))
      })
      const middle = R.reduce((s, r) => s + r, 0) / sides
      return R.map((r) => max(middle * 0.8, 0.55 * r + 0.45 * middle) + thick)
    }
    if (x <= 0) return { o, d, a, R: hug(o) }
    const t = step(x, 0, 0.62) // full at the tip, down to the shaft
    return { o, d, a, R: last.map((r) => r + (shaft * 1.25 - r) * t ** 0.8) }
  }
  let last = Array<number>(sides).fill(end.r + thick)
  const point = ({ o, d, a, R }: Ring, j: number, h: number) => {
    const phi = ((j % sides) / sides) * 2 * PI
    return add(add(o, a, cos(phi) * (R[j % sides] + h * size)), cross(d, a), sin(phi) * (R[j % sides] + h * size))
  }
  const band = (profile: [Ring, number][], tones: Rgb[]) => {
    for (let k = 0; k + 1 < profile.length; k++) {
      const pos: number[] = [],
        idx: number[] = []
      for (const [r, h] of [profile[k], profile[k + 1]]) for (let j = 0; j < sides; j++) pos.push(...point(r, j, h))
      for (let j = 0; j < sides; j++) {
        const m = (j + 1) % sides
        idx.push(j, m, sides + j, m, sides + m, sides + j)
      }
      plain.put('claw', pos, idx, () => tones[min(k, tones.length - 1)], { anchor: end.p })
    }
  }
  const xs = [-0.62, -0.56, -0.44, -0.4, -0.26, -0.22, -0.08, 0]
  const rings = xs.map(ring)
  last = rings[7].R
  const neck = [0, 0.14, 0.3, 0.46, 0.62].map((x) => (x ? ring(x) : rings[7]))
  const leather = mixC(hex('6b3f22'), P.deep, 0.2)
  band([[rings[0], -0.03], [rings[0], 0.012], [rings[1], 0.02], [rings[2], 0.02]], [dim(leather, 0.6), leather])
  const shells: [number, number, Rgb][] = [[2, 4, brass], [3, 6, mixC(P.skin, steel, 0.3)], [5, 7, brass]]
  shells.forEach(([i, j, tone], k) => {
    const h = 0.03 + 0.012 * k
    band([[rings[i], 0], [rings[i], h + 0.022], [rings[i + 1], h + 0.022], [rings[i + 1], h], [rings[j], h * 0.8]], [dim(tone, 0.6), mixC(tone, brass, 0.6), dim(tone, 0.7), tone])
  })
  band(neck.map((r, i) => [r, 0.034 * (1 - i / 4)] as [Ring, number]), [copper, dim(copper, 0.96), dim(copper, 0.92), dim(copper, 0.88)])
  band([[neck[4], 0], [neck[4], 0.022], [ring(0.72), 0.022], [ring(0.72), -0.01]], [dim(brass, 0.7), brass, dim(brass, 0.8)])
  if (!preview)
    for (const [r, n, h] of [[rings[4], 8, 0.036], [rings[1], 10, 0.018]] as const)
      for (let i = 0; i < n; i++) {
        const j = Math.round((i / n) * sides)
        const p = point(r, j, h)
        rivet(plain, p, sub(p, r.o), 0.022 * size, r === rings[1] ? brass : steel, end.p)
      }
  return way
}
