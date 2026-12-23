import type { Field } from '../field.ts'
import type { V } from '../mesh.ts'
import { add, clamp, cross, curve, dim, mixC, mixV, step, sub, thorn, unit, type Finish, type Hide, type Rgb } from '../plating.ts'
import { hex } from './tones.ts'
import type { Kit } from './types.ts'
import { fan } from './webs.ts'

// What a swimmer hatches with instead of horns and spines: fins like a shark's for
// ears, a webbed frill with its rays rooted on the cheeks, and a fluke.

const { sin, cos, exp, PI, max, abs } = Math

// A thick, soft-edged blade between a leading and a trailing edge. `shape` may bend
// each point of it into something else, given how far out and around it lies.
function blade(
  out: Hide,
  lead: V[],
  trail: V[],
  thick: number,
  color: (u: number, v: number, side: number) => Rgb,
  opts: { anchor: V; preview: boolean; bow?: number; finish?: Finish; shape?: (p: V, u: number, a: number) => V },
) {
  const { anchor, preview, bow = 0, finish = 'slick', shape } = opts
  const L = curve(lead),
    T = curve(trail)
  const rows = preview ? 10 : 30,
    sides = preview ? 12 : 28
  const pos: number[] = [],
    idx: number[] = [],
    col: Rgb[] = []
  for (let i = 0; i <= rows; i++) {
    const u = i / rows
    const l = L.getPoint(u).toArray() as V,
      t = T.getPoint(u).toArray() as V,
      along = L.getTangent(u).toArray() as V
    const chord = sub(t, l),
      n = unit(cross(chord, along))
    const h = thick * max(0, 1 - u) ** 0.62
    for (let j = 0; j < sides; j++) {
      // Round in front, drawn out thin behind.
      const a = (j / sides) * 2 * PI,
        v = (0.5 - 0.5 * cos(a)) ** 1.25,
        s = sin(a)
      const p = add(add(l, chord, v), n, h * s * (1 - 0.62 * v) + bow * thick * sin(PI * v) * (1 - u))
      pos.push(...(shape ? shape(p, u, a) : p))
      col.push(color(u, v, s))
      const q = i * sides + j,
        m = i * sides + ((j + 1) % sides)
      if (i) idx.push(q - sides, m - sides, q, m - sides, m, q)
    }
  }
  // Keep the skin facing out whichever way the edges run.
  const c = add(L.getPoint(0.3).toArray() as V, sub(T.getPoint(0.3).toArray() as V, L.getPoint(0.3).toArray() as V), 0.4)
  let out1 = 0
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, d] = [0, 1, 2].map((k) => [0, 1, 2].map((m) => pos[idx[i + k] * 3 + m]) as V)
    const n = cross(sub(b, a), sub(d, a)),
      o = sub(a, c)
    out1 += n[0] * o[0] + n[1] * o[1] + n[2] * o[2]
  }
  if (out1 < 0) for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]
  out.put(finish, pos, idx, (i) => col[i], { anchor })
}

const pearl = (kit: Kit): Rgb => mixC(mixC(kit.palette.belly, hex('dcb9a6'), 0.5), kit.palette.skin, 0.3)
export const wet = (kit: Kit): Rgb => mixC(kit.palette.skin, kit.palette.tip, 0.12)

// One fin of an ear, turning into the horn that `horn` draws by its axis and radius.
// `cub` is how much of the fin is left.
export function earFin(out: Hide, kit: Kit, s: number, cub: number, horn: { path: V[]; r: number[]; color: (t: number) => Rgb }) {
  const { face, hs, palette: P, preview } = kit
  // The tip follows the inherited size of the horns.
  const big = 1 - 0.16 * cub + 0.8 * (clamp(kit.d.horns / kit.plan.horns, 0.4, 1.8) - 1),
    root: V = [0.15, 0.56, 0.52]
  const at = (list: V[]) => list.map((p, i) => face(...mixV(root, p, 1 + ((big - 1) * i) / 4).map((c, k) => (k === 2 ? c * s : c)) as V))
  // On a broad head they lie further back and bend down a little toward the tip.
  const back = kit.plan.cub?.perched ? 1 : 0
  const swept = ([x, y, z]: number[]): V => {
    const u = back * step(y, 0.7, 1.46)
    return [x + 0.08 * u, y - 0.17 * u, z - 0.03 * u]
  }
  const lead = at([[-0.36, 0.72, 0.4], [0.12, 1.02, 0.58], [0.62, 1.25, 0.8], [1.08, 1.4, 1.0], [1.5, 1.46, 1.12]].map(swept))
  const trail = at([[0.62, 0.1, 0.74], [0.86, 0.4, 0.88], [1.04, 0.78, 0.99], [1.24, 1.16, 1.07], [1.5, 1.46, 1.12]].map(swept))
  const skin = wet(kit),
    pale = pearl(kit)
  const axis = curve(horn.path)
  const own = (u: number, v: number, side: number): Rgb => {
    // Blue along the front, paling to thin skin behind and inside.
    const inner = side * s > 0 ? 1 : 0
    const thin = (0.6 + 0.08 * inner) * step(v, 0.5 - 0.14 * inner, 1 - 0.08 * inner) * step(u, 0.08, 0.45) * (1 - 0.8 * step(u, 0.62, 0.95)) * (1 - 0.6 * back * step(v, 0.86, 1))
    return dim(mixC(mixC(skin, P.deep, 0.24 * step(u, 0.3, 1)), pale, thin), 0.96 + 0.08 * (1 - v))
  }
  blade(out, lead, trail, 0.26 * hs, (u, v, side) => (cub === 1 ? own(u, v, side) : mixC(horn.color(step(u, 0.15, 0.95)), own(u, v, side), step(cub, 0, 0.6) * 0.8)), {
    anchor: face(0, 0.6, 0.45 * s),
    preview,
    bow: 0.25 * -s,
    finish: cub === 1 ? 'slick' : 'claw',
    shape: (p, u, a) => {
      if (cub === 1) return p
      const o = axis.getPoint(u).toArray() as V,
        dir = axis.getTangent(u).toArray() as V
      const x = u * (horn.r.length - 1),
        k = Math.min(horn.r.length - 2, Math.floor(x)),
        r = horn.r[k] + (horn.r[k + 1] - horn.r[k]) * (x - k)
      const across = unit(cross(dir, [0, 0, s])),
        side = unit(cross(across, dir))
      const down = across[1] < 0 ? across : (across.map((c) => -c) as V)
      const round = add(add(o, down, -cos(a) * r), side, sin(a) * r * s * (side[2] * s < 0 ? -1 : 1))
      return mixV(round, p, cub)
    },
  })
}

// Rays of the frill. They start as ridges on the cheek and stand out behind it.
export function frill(out: Hide, f: Field, kit: Kit, s: number, grown: V[][], sag: V) {
  const { cub, face, hs, palette: P, preview } = kit
  const broad = !!kit.plan.cub?.perched
  const side = ([x, y, z]: V): V => face(x, y, z * s)
  const root = (p: V, out1: number): V => {
    const q = f.settle(side(p))
    return add(q, f.normal(...q), out1 * hs)
  }
  const drawn: [V, V, V, V][] = [
    [[0.0, 0.34, 0.86], [0.42, 0.32, 0.86], [0.88, 0.3, 1.04], [1.32, 0.36, 1.26]],
    [[0.02, 0.06, 0.92], [0.44, -0.02, 0.86], [0.84, -0.08, 1.04], [1.22, -0.12, 1.24]],
    [[0.06, -0.22, 0.9], [0.4, -0.32, 0.84], [0.72, -0.44, 0.96], [1.02, -0.56, 1.1]],
    [[0.02, -0.46, 0.82], [0.28, -0.6, 0.74], [0.5, -0.74, 0.82], [0.72, -0.92, 0.92]],
  ]
  const old = grown.map((r) => curve(r))
  const rays = drawn.map(([a, b, c, d], i) => {
    const young = [root(a, -0.05), root(b, 0.0), side(c), side(d)]
    return young.map((p, k) => mixV(old[i].getPoint(k / 3).toArray() as V, p, cub))
  })
  const skin = wet(kit),
    pale = broad ? mixC(pearl(kit), dim(mixC(P.belly, hex('b99a8c'), 0.65), 0.8), cub) : pearl(kit)
  rays.forEach((r, i) =>
    thorn(out, r, [0.04, 0.085, 0.082, 0.062, 0.036, 0].map((x) => x * hs * (1 - 0.13 * i)), (t) => mixC(skin, P.deep, 0.25 * step(t, 0.55, 1)), {
      steps: preview ? 10 : 22,
      sides: preview ? 7 : 11,
      finish: 'slick',
      anchor: r[0],
    }),
  )
  fan(out, rays.map((r) => r.map((p, k) => add(p, unit(sub(r[3], r[0])), k ? 0 : 0.1 * hs))), sag, (u, v) => {
    const arch = sin(PI * u)
    return mixC(mixC(skin, P.deep, 0.1), pale, (0.06 + 0.58 * (broad ? step(v, 0.42, 0.95) : step(v, 0.15, 0.8))) * (0.35 + 0.65 * arch ** 0.6) * (1 - 0.35 * step(v, 0.8, 1)))
  }, { scallop: 0.27, preview })
  // A short ray of its own over the temple, and one below the frill.
  for (const [a, b, c, r] of [
    [[-0.12, 0.6, 0.72], [0.3, 0.64, 0.76], [0.74, 0.74, 0.98], 0.055],
    [[-0.02, -0.66, 0.68], [0.2, -0.76, 0.62], [0.42, -0.94, 0.68], 0.036],
  ].slice(0, broad ? 1 : 2) as [V, V, V, number][])
    thorn(out, [root(a, -0.05), root(b, 0.0), side(c)], [0.4, 1, 0.75, 0].map((x) => x * r * hs * cub), (t) => mixC(skin, P.deep, 0.25 * t), { steps: preview ? 8 : 16, sides: preview ? 6 : 10, finish: 'slick', anchor: root(a, 0) })
}

// Two lobes of a shark's tail, standing upright. `much` is their size.
export function fluke(out: Hide, kit: Kit, p: V, dir: V, r: number, much: number) {
  const { trim: P, preview } = kit
  const d = unit(dir),
    upright = unit(sub([0, 1, 0], d.map((x) => x * d[1]) as V))
  // It lies flat on a tail that drags along the ground.
  const flat = 1 - step(p[1], 0.25, 0.5),
    up = unit(add(mixV([0, 0, 0], upright, cos((flat * PI) / 2) + 0.12), cross(d, upright), sin((flat * PI) / 2)))
  const q = (x: number, y: number): V => {
    const o = add(add(p, d, x * much), up, y * much)
    return [o[0], max(0.02, o[1]), o[2]]
  }
  const skin = wet({ ...kit, palette: P }),
    pale = pearl({ ...kit, palette: P })
  const color = (u: number, v: number): Rgb => {
    const vein = 0.5 + 0.5 * sin(v * 26 + u * 5)
    return mixC(mixC(skin, P.deep, 0.12), mixC(pale, skin, 0.3), step(v, 0.35, 0.95) * step(u, 0.05, 0.3) * (1 - 0.6 * step(u, 0.75, 1)) * (0.6 + 0.12 * vein))
  }
  const base = r / much
  blade(out, [q(-0.62, base * 0.1), q(-0.12, 0.22), q(0.16, 0.6), q(0.46, 0.93), q(0.86, 1.16)], [q(0.34, -0.1), q(0.44, 0.16), q(0.54, 0.48), q(0.67, 0.84), q(0.86, 1.16)], 0.15 * much, color, { anchor: p, preview })
  blade(out, [q(-0.62, -base * 0.1), q(-0.12, -0.17), q(0.14, -0.42), q(0.42, -0.62), q(0.78, -0.76)], [q(0.34, 0.12), q(0.42, -0.06), q(0.5, -0.28), q(0.62, -0.53), q(0.78, -0.76)], 0.14 * much, color, { anchor: p, preview })
}

// Small thorns in a line from the crown to the tail, before there are shields.
export function thornlets(out: Hide, f: Field, kit: Kit, path: V[]) {
  const { cub, face, hs, palette: P, preview } = kit
  const line = curve(path)
  if (kit.plan.cub?.perched) {
    // One small, even crest: every blade starts where the last one ends, lowest between
    // the wings and gone before the fluke.
    const blade = (q: V, up: V, back: V, w: number, L: number) => {
      const lean = unit(add(up, back, 0.55))
      thorn(out, [add(q, up, -0.35 * L), add(add(q, up, 0.1 * L), back, 0.04 * L), add(add(q, up, 0.5 * L), back, 0.32 * L), add(add(q, lean, L), back, 0.35 * L)], [0.62 * w, 0.55 * w, 0.27 * w, 0], (t) => mixC(mixC(wet(kit), P.deep, 0.22), P.tip, 0.4 * step(t, 0.45, 1)), { finish: 'slick', steps: preview ? 4 : 7, sides: preview ? 5 : 8, flat: 0.34, anchor: q })
    }
    const mid = face(0.1, 0),
      m = preview ? 8 : 13
    for (let i = 0; i < m; i++) {
      const a = 1.3 - (2.25 * i) / (m - 1)
      const ray = unit(sub(face(0.1 + cos(a), sin(a), 0), mid)),
        q = f.cast(mid, ray)
      const w = (2.25 / (m - 1)) * hs * 0.95
      blade(q, ray, [ray[1], -ray[0], 0], w, (0.1 + 0.035 * sin(i * 2.3 + 1)) * hs * (0.55 + 0.45 * sin((PI * (i + 1)) / (m + 1))))
    }
    // The shields of level two bring blades of their own.
    if (cub < 1) return gild(out, f, kit)
    const from = 0.24,
      n = preview ? 14 : 26,
      w = (line.getLength() * (0.93 - from)) / n
    for (let i = 0; i < n; i++) {
      const t = from + ((0.93 - from) * (i + 0.5)) / n
      const o = line.getPointAt(t).toArray() as V,
        dir = line.getTangentAt(t).toArray() as V
      const ray = unit(sub([0.35, 1, 0], dir.map((x) => x * (dir[1] + 0.35 * dir[0])) as V))
      const q = f.cast(o, ray)
      blade(q, ray, dir, w, (0.115 + 0.03 * sin(i * 2.1)) * (1 - 0.35 * exp(-(((t - 0.42) / 0.1) ** 2))) * (1 - 0.55 * step(t, 0.68, 0.93)))
    }
    return gild(out, f, kit)
  }
  const n = preview ? 11 : 17
  for (let i = 0; i < n; i++) {
    const t = 0.16 + (0.76 * i) / (n - 1)
    const o = line.getPoint(t).toArray() as V,
      dir = line.getTangent(t).toArray() as V
    const ray = unit(sub([0.35, 1, 0], dir.map((x) => x * (dir[1] + 0.35 * dir[0])) as V))
    const q = f.cast(o, ray)
    const L = (0.05 + 0.05 * abs(sin(i * 2.1))) * cub
    thorn(out, [add(q, ray, -0.02), add(add(q, ray, 0.5 * L), dir, 0.25 * L), add(add(q, ray, L), dir, 0.8 * L)], [0.45 * L, 0.3 * L, 0], (t) => mixC(P.skin, P.tip, 0.5 * t), { finish: 'slick', steps: 5, sides: 6, anchor: q })
  }
  // They run on down the back of the head.
  for (let i = 0; i < 7; i++) {
    const a = 0.62 - 0.27 * i,
      mid = face(0.1, 0)
    const ray = unit(sub(face(0.1 + Math.cos(a), sin(a), 0), mid))
    const q = f.cast(mid, ray),
      L = (0.065 + 0.03 * abs(sin(i * 2.3 + 1))) * hs * cub
    const down: V = [ray[1] * -0.2 + 0.1, -0.5 * abs(ray[0]), 0]
    thorn(out, [add(q, ray, -0.02), add(add(q, ray, 0.6 * L), down, 0.35 * L), add(add(q, ray, 1.1 * L), down, 1.1 * L)], [0.42 * L, 0.27 * L, 0], (t) => mixC(P.skin, P.tip, 0.5 * t), { finish: 'slick', steps: 5, sides: 6, anchor: q })
  }
  gild(out, f, kit)
}
// A golden few on the crown.
function gild(out: Hide, f: Field, { cub, face, hs, palette: P }: Kit) {
  for (const [x, z, k] of [[-0.08, 0.02, 0.6], [0.14, -0.06, 0.9], [0.2, 0.06, 0.6], [0.44, 0, 0.7]]) {
    const q = f.cast(face(0, 0.1), sub(face(x, 1.1, z), face(0, 0.1))),
      L = 0.1 * k * hs * cub
    thorn(out, [add(q, [0, -0.02, 0]), add(q, [0.2 * L, 0.55 * L, 0]), add(q, [0.75 * L, L, 0])], [0.3 * L, 0.2 * L, 0], (t) => mixC(P.skin, hex('c79a5c'), step(t, 0.2, 0.7)), { finish: 'slick', steps: 5, sides: 6, anchor: q })
  }
}
