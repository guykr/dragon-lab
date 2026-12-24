import type { V } from '../mesh.ts'
import { add, cross, dim, dot, mixC, mixV, sub, thorn, unit, type Finish, type Hide, type Rgb } from '../plating.ts'
import { hex } from './tones.ts'

// Shapes with hard edges, for everything that was built instead of grown. Pass a hide that
// is `forged` to have them drawn as metal.
export const brass = hex('d6a044'),
  copper = hex('cc7446'),
  steel = hex('a9b6c2'),
  iron = hex('4a505a')

const { cos, sin, PI } = Math
export const flat = (o: V, a: V, b: V) => (x: number, y: number): V => add(add(o, a, x), b, y)
// Two directions across an axis.
export function across(axis: V): [V, V] {
  const n = unit(axis),
    a = unit(cross(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n))
  return [a, cross(n, a)]
}

// Flat faces that share no corner, so every edge stays sharp. `away` says where the outside
// of a face lies, because some finishes are only drawn from there.
export function facets(out: Hide, faces: V[][], color: (face: number, corner: number) => Rgb, anchor: V, finish: Finish = 'claw', away?: (face: number, middle: V) => V) {
  const pos: number[] = [],
    nor: number[] = [],
    idx: number[] = [],
    col: Rgb[] = []
  faces.forEach((face, f) => {
    const first = pos.length / 3
    let n = unit(cross(sub(face[1], face[0]), sub(face[2], face[0])))
    const middle = dim(face.reduce((sum, p) => add(sum, p), [0, 0, 0] as V), 1 / face.length)
    const turned = away && dot(n, away(f, middle)) < 0
    if (turned) n = dim(n, -1)
    face.forEach((p, c) => {
      pos.push(...p)
      nor.push(...n)
      col.push(color(f, c))
      if (c > 1) idx.push(first, first + c - (turned ? 0 : 1), first + c - (turned ? 1 : 0))
    })
  })
  out.put(finish, pos, idx, (i) => col[i], { nor, anchor })
}

// A turned part: a profile of [way along the axis, radius] spun around it. Round one way,
// crisp the other, unless it is `soft`.
export function lathe(
  out: Hide,
  o: V,
  axis: V,
  profile: [number, number][],
  color: (ring: number, angle: number) => Rgb,
  { sides = 14, soft = false, anchor = o, finish = 'claw' }: { sides?: number; soft?: boolean; anchor?: V; finish?: Finish } = {},
) {
  const n = unit(axis),
    [a, b] = across(n)
  const pos: number[] = [],
    nor: number[] = [],
    idx: number[] = [],
    col: Rgb[] = []
  const tilt = (i: number) => {
    const [x0, r0] = profile[Math.max(0, i)],
      [x1, r1] = profile[Math.min(profile.length - 1, i + 1)]
    return [x1 - x0, r1 - r0]
  }
  const ring = (i: number, [dx, dr]: number[]) => {
    const [x, r] = profile[i]
    for (let j = 0; j <= sides; j++) {
      const phi = (j / sides) * PI * 2,
        out1 = add(mixV([0, 0, 0], a, cos(phi)), b, sin(phi))
      pos.push(...add(add(o, n, x), out1, r))
      // The profile runs forward, so outward lies to its left.
      nor.push(...unit(add(mixV([0, 0, 0], out1, dx), n, -dr)))
      col.push(color(i, phi))
    }
  }
  for (let i = 0; i + 1 < profile.length; i++) {
    const first = pos.length / 3
    if (soft) {
      const [here, last, next] = [tilt(i), i ? tilt(i - 1) : tilt(i), i + 2 < profile.length ? tilt(i + 1) : tilt(i)]
      ring(i, [here[0] + last[0], here[1] + last[1]])
      ring(i + 1, [here[0] + next[0], here[1] + next[1]])
    } else {
      ring(i, tilt(i))
      ring(i + 1, tilt(i))
    }
    for (let j = 0; j < sides; j++) {
      const q = first + j,
        r = q + sides + 1
      idx.push(q, r, q + 1, q + 1, r, r + 1)
    }
  }
  // Turn whatever winds against its normal, or it would be lit from behind.
  const at = (list: number[], i: number): V => [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]]
  for (let t = 0; t < idx.length; t += 3) {
    const [p, q, r] = idx.slice(t, t + 3)
    if (dot(cross(sub(at(pos, q), at(pos, p)), sub(at(pos, r), at(pos, p))), add(add(at(nor, p), at(nor, q)), at(nor, r))) < 0) [idx[t + 1], idx[t + 2]] = [r, q]
  }
  out.put(finish, pos, idx, (i) => col[i], { nor, anchor })
}
export const rivet = (out: Hide, p: V, n: V, r: number, tone: Rgb, anchor: V = p) =>
  lathe(out, add(p, unit(n), -0.2 * r), n, [[0, r], [0.45 * r, 0.86 * r], [0.75 * r, 0.45 * r], [0.85 * r, 0]], (i) => dim(tone, 0.75 + 0.12 * i), { sides: 7, soft: true, anchor })

// A bar with a square section between two points. `n` is its flat side.
export function bar(out: Hide, a: V, b: V, n: V, wide: number, thick: number, tone: Rgb, anchor: V = a) {
  const d = unit(sub(b, a)),
    up = unit(add(n, d, -dot(n, d))),
    side = cross(d, up)
  const corner = (o: V, s: number, t: number) => add(add(o, side, s * wide * 0.5), up, t * thick * 0.5)
  const four = (o: V) => [corner(o, -1, -1), corner(o, 1, -1), corner(o, 1, 1), corner(o, -1, 1)]
  const [p, q] = [four(a), four(b)]
  facets(out, [0, 1, 2, 3].map((i) => [p[i], p[(i + 1) % 4], q[(i + 1) % 4], q[i]]).concat([p, q]), (f) => dim(tone, f % 2 ? 0.8 : 1), anchor, 'claw', (_, q) => sub(q, mixV(a, b, 0.5)))
}
export const pipe = (out: Hide, path: V[], r: number, tone: Rgb, { steps = 12, sides = 8, anchor = path[0] } = {}) =>
  thorn(out, path, [r, r], (_, a) => dim(tone, 0.86 + 0.14 * cos(a)), { steps, sides, anchor })

// A toothed wheel with spokes and a hub, facing along `axis`.
export function gear(
  out: Hide,
  o: V,
  axis: V,
  R: number,
  thick: number,
  tone: Rgb,
  { teeth = 12, spokes = 5, turn = 0, hub = brass, anchor = o }: { teeth?: number; spokes?: number; turn?: number; hub?: Rgb; anchor?: V } = {},
) {
  const n = unit(axis),
    [a, b] = across(n)
  const spot = (phi: number, r: number, h: number) => add(add(add(o, a, cos(phi) * r), b, sin(phi) * r), n, h * thick * 0.5)
  const outline: [number, number][] = Array.from({ length: teeth * 4 }, (_, i) => {
    const [at, r] = [
      [0, 0.82],
      [0.16, 1],
      [0.46, 1],
      [0.62, 0.82],
    ][i % 4]
    return [((Math.floor(i / 4) + at) / teeth) * PI * 2 + turn, r * R]
  })
  const inner = 0.62 * R,
    faces: V[][] = [],
    tones: Rgb[] = [],
    outs: V[] = []
  outline.forEach(([phi, r], i) => {
    const [phi2, r2] = outline[(i + 1) % outline.length]
    for (const h of [1, -1]) {
      faces.push([spot(phi, inner, h), spot(phi, r, h), spot(phi2, r2, h), spot(phi2, inner, h)])
      outs.push(dim(n, h))
      tones.push(tone)
    }
    faces.push([spot(phi, r, 1), spot(phi2, r2, 1), spot(phi2, r2, -1), spot(phi, r, -1)])
    // The flank of a tooth looks the way the outline turns.
    outs.push(cross(sub(spot(phi2, r2, 0), spot(phi, r, 0)), n))
    tones.push(dim(tone, i % 4 === 1 ? 1.12 : 0.62))
    faces.push([spot(phi, inner, 1), spot(phi2, inner, 1), spot(phi2, inner, -1), spot(phi, inner, -1)])
    outs.push(sub(o, spot(phi, inner, 0)))
    tones.push(dim(tone, 0.5))
  })
  facets(out, faces, (f) => tones[f], anchor, 'claw', (f) => outs[f])
  for (let i = 0; i < spokes; i++) {
    const phi = (i / spokes) * PI * 2 + turn
    bar(out, spot(phi, 0.1 * R, 0), spot(phi, 0.7 * R, 0), n, 0.16 * R, thick * 0.66, dim(tone, 0.86), anchor)
  }
  const h = thick * 0.5
  lathe(out, o, n, [[-1.5 * h, 0], [-1.5 * h, 0.2 * R], [1.5 * h, 0.2 * R], [1.9 * h, 0.13 * R], [1.9 * h, 0]], (i) => dim(hub, i > 2 ? 1.1 : 0.8), { sides: 10, anchor })
}

// A long plate with beveled edges and a ridge down the middle. `width` is half of it, from
// the root to the tip.
export function plate(
  out: Hide,
  o: V,
  dir: V,
  side: V,
  L: number,
  width: (t: number) => number,
  thick: number,
  tone: (t: number, x: number) => Rgb,
  { rows = 7, anchor = o, bend = 0, finish = 'claw' as Finish } = {},
) {
  const d = unit(dir),
    s = unit(add(side, d, -dot(side, d))),
    n = cross(d, s)
  // Around the section: over the ridge and back below.
  const section: [number, number][] = [
    [-1, 0],
    [-0.7, 0.8],
    [0, 1.3],
    [0.7, 0.8],
    [1, 0],
    [0, -0.8],
  ]
  const spot = (i: number, k: number) => {
    const t = i / rows,
      [x, h] = section[k % 6]
    return add(add(add(o, d, t * L), s, x * width(t)), n, (h * thick * (1 - 0.6 * t)) / 2 + bend * L * t * t)
  }
  const faces: V[][] = [],
    tones: Rgb[][] = []
  for (let i = 0; i < rows; i++)
    for (let k = 0; k < 6; k++) {
      faces.push([spot(i, k), spot(i + 1, k), spot(i + 1, k + 1), spot(i, k + 1)])
      // One color to a face, so paint ends at an edge.
      const c = dim(tone((i + 0.5) / rows, (section[k][0] + section[(k + 1) % 6][0]) / 2), k === 0 || k === 3 ? 1.25 : k > 3 ? 0.75 : 1)
      tones.push([c, c, c, c])
    }
  facets(out, faces, (f, c) => tones[f][c], anchor, finish, (f, q) => {
    const t = (Math.floor(f / 6) + 0.5) / rows
    return sub(q, add(add(o, d, t * L), n, bend * L * t * t))
  })
}
// A star with raised middle, facing along `axis`.
export function star(out: Hide, o: V, axis: V, up: V, R: number, tone: (rim: number) => Rgb, { points = 5, deep = 0.32, waist = 0.46, finish = 'gem' as Finish, anchor = o } = {}) {
  const n = unit(axis),
    a = unit(add(up, n, -dot(up, n))),
    b = cross(n, a)
  const rim = Array.from({ length: points * 2 }, (_, i) => {
    const phi = (i / points) * PI,
      r = i % 2 ? waist * R : R
    return add(add(o, a, cos(phi) * r), b, sin(phi) * r)
  })
  const faces: V[][] = []
  for (const s of [1, -1]) rim.forEach((p, i) => faces.push([add(o, n, s * deep * R), p, rim[(i + 1) % rim.length]]))
  facets(out, faces, (f, c) => tone(c && (f + c) % 2 ? 1 : c ? 0.35 : 0), anchor, finish, (_, q) => sub(q, o))
}
export const enamel = (tone: Rgb, much = 0.5) => mixC(tone, steel, 1 - much)

// ---- Steam ----
// A pressure gauge: a brass case, a pale dial with a red end, and a needle that trembles.
export function gauge(out: Hide, o: V, axis: V, up: V, R: number, load: number, tone: Rgb, { preview = false, anchor = o } = {}) {
  const n = unit(axis),
    a = unit(add(up, n, -dot(up, n))),
    b = cross(n, a)
  const at = (phi: number, r: number, h: number) => add(add(add(o, a, cos(phi) * r * R), b, sin(phi) * r * R), n, h * R)
  lathe(out, o, n, [[-0.1 * R, 0.8 * R], [0, 1.02 * R], [0.34 * R, 1.02 * R], [0.42 * R, 0.95 * R], [0.42 * R, 0.82 * R], [0.26 * R, 0.8 * R]], (i) => dim(brass, i === 4 ? 0.6 : 0.95 + 0.05 * i), { sides: preview ? 12 : 22, anchor })
  const cream = hex('f4ead0'),
    N = preview ? 12 : 24
  // The dial does not shine, so it is not metal.
  const plain: Hide = Object.getPrototypeOf(out)
  facets(plain, Array.from({ length: N }, (_, i) => [at(0, 0, 0.27), at((i / N) * 2 * PI, 0.82, 0.27), at(((i + 1) / N) * 2 * PI, 0.82, 0.27)]), (i) => (i / N > 0.62 && i / N < 0.84 ? mixC(tone, hex('c8321f'), 0.7) : cream), anchor, 'claw', () => n)
  const start = 0.62 * 2 * PI
  for (let i = 0; i < (preview ? 0 : 9); i++) {
    const phi = -start + (i / 8) * start * 1.6 + 0.4
    facets(plain, [[at(phi - 0.05, 0.6, 0.3), at(phi - 0.05, 0.76, 0.3), at(phi + 0.05, 0.76, 0.3), at(phi + 0.05, 0.6, 0.3)]], () => hex('2a221c'), anchor, 'claw', () => n)
  }
  const phi = -2 + 4 * load
  facets(plain, [[at(phi + 1.6, 0.09, 0.33), at(phi, 0.7, 0.33), at(phi - 1.6, 0.09, 0.33)]], () => hex('231a18'), anchor, 'claw', () => n)
  rivet(out, at(0, 0, 0.3), n, 0.12 * R, brass, anchor)
}
// A round handle on a spindle.
export function valve(out: Hide, o: V, axis: V, R: number, tone: Rgb, { preview = false, anchor = o } = {}) {
  const n = unit(axis),
    [a, b] = across(n),
    c = add(o, n, 0.7 * R)
  const at = (phi: number, r: number) => add(add(c, a, cos(phi) * r * R), b, sin(phi) * r * R)
  pipe(out, [o, add(c, n, 0.12 * R)], 0.13 * R, steel, { steps: 1, anchor })
  thorn(out, Array.from({ length: 17 }, (_, i) => at((i / 16) * 2 * PI, 1)), [0.16 * R, 0.16 * R], (_, q) => dim(tone, 0.85 + 0.15 * cos(q)), { steps: preview ? 12 : 26, sides: preview ? 5 : 7, anchor })
  for (let i = 0; i < 4; i++) bar(out, c, at((i * PI) / 2, 0.95), n, 0.2 * R, 0.13 * R, dim(tone, 0.85), anchor)
}
// A riveted chimney with a flared lip and embers below it.
export function chimney(out: Hide, o: V, axis: V, L: number, R: number, tone: Rgb, glow: Rgb, { preview = false, anchor = o } = {}) {
  const sides = preview ? 10 : 18
  lathe(out, o, axis, [[0, 1.3 * R], [0.05 * L, 1.3 * R], [0.09 * L, R], [0.68 * L, 0.86 * R], [0.72 * L, R], [0.76 * L, R], [0.8 * L, 0.88 * R], [0.94 * L, 1.36 * R], [L, 1.36 * R], [L, 1.1 * R], [0.84 * L, 0.7 * R]], (i) => (i < 2 || i > 3 ? (i > 8 ? iron : brass) : tone), { sides, anchor })
  const plain: Hide = Object.getPrototypeOf(out)
  lathe(plain, add(o, unit(axis), 0.86 * L), axis, [[0, 0.8 * R], [0.02 * L, 0]], () => mixC(glow, [1.2, 0.8, 0.4], 0.4), { sides, finish: 'light', anchor })
  for (let i = 0; i < (preview ? 0 : 7); i++) {
    const [a, b] = across(axis),
      phi = (i / 7) * 2 * PI,
      ray = add(mixV([0, 0, 0], a, cos(phi)), b, sin(phi))
    rivet(out, add(add(o, unit(axis), 0.18 * L), ray, 0.97 * R), ray, 0.13 * R, brass, anchor)
  }
}
