import type { Field } from '../field.ts'
import type { V } from '../mesh.ts'
import { add, cross, dim, mixC, ridge, step, unit, vane, type Hide, type Rgb } from '../plating.ts'
import { dressing } from '../tape.ts'
import { bridging } from './pelt.ts'
import { PART, type Kit } from './types.ts'

export interface Growth {
  path: V[] // a line inside the body
  from?: number
  to?: number
  count: number
  spread: number // angle either side of the ridge
  length: (t: number) => number
  width?: number // over the length
  lift?: number // 0 lies flat, 1 stands up
  curl?: V
  kind?: 'feather' | 'fur' | 'leaf' | 'down'
  up?: V // which side of the path it starts on
  color?: (t: number, x: number, tone: number) => Rgb
  even?: boolean // regular rows for a crest
  drape?: number
  // Skip a vane whose skin is farther than this from the path. A path inside a
  // young head can otherwise reach right through the body and out underneath.
  reach?: number // how far along a lock on top of the neck is held, so it lies on when the head tilts back
  skip?: (p: V, n: V) => boolean // leaves out places that other feathers cover
  rows?: number // how finely each one bends, for short ones that need little
  paws?: boolean // also grows on the feet
  nape?: boolean // also grows on the back of a cub's head
  clumps?: number // down only: how many tufts its locks gather in
  young?: number // length at hatching, relative to a grown one
}

// Feathers or locks of hair growing out of the skin along a ridge.
export const mane = (out: Hide, f: Field, kit: Kit, g: Growth) => dressing(kit, (kit) => grow(out, f, kit, g))
function grow(out: Hide, f: Field, kit: Kit, g: Growth) {
  const { rng, palette: P, preview } = kit
  const frame = ridge(g.path, g.up)
  const { from = 0, to = 1, lift = 0.35, width = 0.16, kind = 'feather', curl = [0, -0.1, 0], young = 0.45, drape = 0 } = g
  const count = Math.round(g.count * (preview ? 0.55 : 1))
  const ink = g.color ?? ((t: number, x: number, tone: number) =>
    dim(mixC(mixC(P.deep, P.skin, 0.35 + 0.4 * tone), mixC(P.warm, P.tip, 0.25 + 0.45 * tone), step(t, 0.1, 1)), 0.94 + 0.12 * x))
  // The middle of each tuft and the point where its locks meet.
  const tufts = Array.from({ length: g.clumps ? Math.round(g.clumps * (preview ? 0.6 : 1)) : 0 }, () => {
    const t = from + (to - from) * rng(),
      { o, flow, ray } = frame(t)
    const p = f.cast(o, ray((rng() * 2 - 1) * g.spread)),
      n = f.normal(...p)
    const L = g.length(t) * (0.85 + 0.45 * rng()) * (young + (1 - young) * kit.age)
    const dir = unit(add(add(flow, n, lift * 1.15), cross(n, flow), (rng() - 0.5) * 0.5))
    return { p, L, end: add(add(p, dir, L), [L * curl[0], L * curl[1], 0]) }
  })
  for (let i = 0; i < count; i++) {
    const t = from + (to - from) * ((i + (g.even ? 0.5 : rng())) / count)
    const a = g.even ? (i % 3 === 0 ? 0 : (i % 3 === 1 ? 1 : -1) * g.spread) : (rng() * 2 - 1) * g.spread
    const { o, flow, ray } = frame(t)
    const p = f.cast(o, ray(a)),
      n = f.normal(...p)
    const tone = rng()
    // On a cub's belly and elbows long locks would sweep the ground.
    const part = kit.cub ? f.sample(...p).part : -1
    const hang = kit.cub ? 1 - 0.6 * kit.cub * Math.max(step(-n[1], 0.35, 0.9), part === PART.limb ? step(o[1] - p[1], 0.2, 0.45) : 0) : 1
    let L = hang * g.length(t) * (0.85 + 0.3 * rng()) * (young + (1 - young) * kit.age) * (preview && kind === 'fur' ? 1.1 : 1)
    let dir = unit(add(add(flow, n, lift), cross(n, flow), (rng() - 0.5) * 0.3)),
      deep = 0
    if (tufts.length) {
      let best = 9,
        at = tufts[0]
      for (const c of tufts) {
        const e = Math.hypot(c.p[0] - p[0], c.p[1] - p[1], c.p[2] - p[2])
        if (e < best) [best, at] = [e, c]
      }
      const off = best / at.L
      if (off < 0.8) {
        // Those at the edge of a tuft are shorter and lie in its shade.
        const to = add(at.end, p, -1)
        dir = unit(add(dir, unit(to), 1.6))
        L = Math.min(L * 1.15, Math.hypot(...to) * (0.95 - 0.3 * off)) * (0.85 + 0.2 * tone)
        deep = step(off, 0.15, 0.6)
      }
    }
    // Nothing on the body grows out of a cub's big head or its feet.
    if ((part === PART.head && !g.nape) || (part === PART.paw && !g.paws) || g.skip?.(p, n)) continue
    if (Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) > (g.reach ?? Infinity)) continue
    const hue = (q: number, x: number): Rgb => (deep ? dim(ink(q, x, tone * (1 - 0.5 * deep)), 1 - 0.42 * deep) : ink(q, x, tone))
    vane(out, add(p, n, kind === 'down' ? -0.014 : -0.03), dir, add(cross(n, dir), n, (rng() - 0.5) * (g.even ? 0.6 : 1.7)), L, L * width * (preview ? 1.4 : 1), (q, x) => (kit.worn ? kit.worn(p, hue(q, x)) : hue(q, x)), {
      kind: { feather: 0, leaf: 1, fur: 2, down: 3 }[kind],
      skin: kind === 'down' ? n : undefined,
      seed: Math.floor(rng() * 16),
      rows: preview ? (kind === 'down' ? 3 : 5) : (g.rows ?? (kind === 'fur' ? (bridging(kit) ? 6 : 7) : 8)),
      point: kind === 'fur' ? 0.85 : kind === 'down' ? 0.9 : 0.6,
      camber: 0.28,
      curl,
      wave: kind === 'fur' ? 0.3 : 0,
      anchor: drape ? add(p, flow, drape * L * Math.max(0, n[1])) : p,
    })
  }
}
