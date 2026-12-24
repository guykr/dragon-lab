import type { Field } from '../field.ts'
import type { V } from '../mesh.ts'
import { random } from '../dna.ts'
import { add, cross, crystal, curve, dim, mixC, mixV, Hide, step, sub, thorn, tongue, unit, vane, type Rgb } from '../plating.ts'
import type { Brow } from './clockwork.ts'
import { lobe, spread } from './flutter.ts'
import { across, facets, lathe, star } from './forge.ts'
import { coverts, type Tone } from './roots.ts'
import { blaze, type TailEnd } from './tails.ts'
import { hex } from './tones.ts'
import type { Kit, WingShape } from './types.ts'

// What magic grows: cut crystal, fire, moonlight and pieces of the night.

const { sin, cos, PI, hypot, min, max, abs } = Math
const zero: V = [0, 0, 0]
const white: Rgb = [1, 1, 1]

// A long, flat, double-pointed gem with sharp facets.
function shard(out: Hide, o: V, dir: V, side: V, L: number, wide: number, thick: number, tone: (t: number) => Rgb, anchor: V) {
  const d = unit(dir),
    s = unit(add(side, d, -(side[0] * d[0] + side[1] * d[1] + side[2] * d[2]))),
    n = cross(d, s)
  const at = (t: number, x: number, h: number) => add(add(add(o, d, t * L), s, x * wide), n, h * thick)
  const outline = [at(0, 0, 0), at(0.2, 0.8, 0), at(0.62, 1, 0), at(1, 0.12, 0), at(0.7, -0.86, 0), at(0.24, -0.72, 0)]
  const ts = [0, 0.2, 0.62, 1, 0.7, 0.24]
  const faces: V[][] = [],
    spots: number[][] = []
  for (const h of [1, -1]) {
    const [a, b] = [at(0.24, 0.1, h), at(0.68, 0.06, h * 0.8)]
    // Two ridge points, with every edge of the outline cut toward the nearer one.
    const near = [a, a, b, b, b, a]
    outline.forEach((p, i) => {
      const j = (i + 1) % 6
      faces.push([p, outline[j], near[i === 0 ? 0 : i]])
      spots.push([ts[i], ts[j], near[i] === a ? 0.24 : 0.68])
      if (near[i] !== near[j]) {
        faces.push([outline[j], near[j], near[i]])
        spots.push([ts[j], near[j] === a ? 0.24 : 0.68, near[i] === a ? 0.24 : 0.68])
      }
    })
  }
  facets(out, faces, (f, c) => dim(tone(spots[f][c]), 0.62 + 0.72 * ((f * 7) % 5) * 0.25), anchor, 'gem', (_, q) => sub(q, at(0.45, 0, 0)))
}

// Splinters of a prism that hang in the air and only move together.
export function prism(kit: Kit): WingShape {
  const { preview, age, d } = kit
  const P = kit.trim
  return {
    socket: [0, 0, 0],
    root: { to: [6, -14, 13], r: 19, dress: 'gem' },
    k: 0.01,
    ornaments(out, w) {
      const rng = random(d.seed ^ 0x9a1)
      const u = hypot(...w(100, 0, 0))
      const { e1, e2, n } = spread([0.95, 0, 0.3], [-0.04, 0.88, 0.48])
      const at = (a: number, r: number, h = 0): V => add(add(mixV(zero, e1, cos(a) * r * u), e2, sin(a) * r * u), n, h * u)
      const hue = (t: number, row: number): Rgb => mixC(mixC(dim(P.web, 0.55), P.glow, 0.5 + 0.12 * row), mixC(P.glow, P.tip, 0.4), step(t, 0.05, 0.9))
      const rows = [
        { n: preview ? 8 : 11, from: 1.86, to: -0.5, r: 1.2, L: 2.95, wide: 0.3, h: -0.04 },
        { n: preview ? 6 : 9, from: 1.72, to: -0.3, r: 0.62, L: 1.5, wide: 0.24, h: 0.09 },
        { n: preview ? 4 : 6, from: 1.5, to: -0.1, r: 0.25, L: 0.82, wide: 0.17, h: 0.19 },
      ]
      rows.forEach(({ n: count, from, to, r, L, wide, h }, k) => {
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1),
            a = from + (to - from) * t + 0.05 * (rng() - 0.5)
          const long = L * (0.62 + 0.55 * sin(PI * min(1, 0.22 + t * 0.62)) ** 2) * (0.9 + 0.2 * rng()) * (0.8 + 0.2 * age)
          const o = at(a, r * (1 + 0.1 * (rng() - 0.5)), h + 0.16 * sin(PI * t))
          const dir = sub(at(a - 0.12, r + 1, h + 0.05), at(a, r, h))
          shard(out, o, dir, cross(n, dir), long * u, wide * (0.85 + 0.3 * rng()) * u, 0.1 * u, (q) => hue(q, k), zero)
          // A splinter has come loose at some of the tips.
          if (k === 0 && i % 2 && !preview) shard(out, add(o, unit(dir), (long + 0.12) * u), dir, cross(n, dir), 0.27 * u, 0.06 * u, 0.035 * u, () => mixC(P.glow, white, 0.4), zero)
        }
      })
      // Threads of light hold it all to one large stone.
      for (const [r, h] of [[0.98, 0], [0.5, 0.12]])
        thorn(out, Array.from({ length: 9 }, (_, i) => at(1.9 - i * 0.3, r, h + 0.14 * sin((PI * i) / 8))), [0.004, 0.022, 0.022, 0.004].map((q) => q * u), () => mixC(P.glow, white, 0.35), { steps: preview ? 14 : 34, sides: 6, finish: 'light', anchor: zero })
      star(out, at(0.7, 0.12, 0.2), n, e2, 0.27 * u, (rim) => mixC(P.glow, white, 0.5 - 0.4 * rim), { points: 4, waist: 0.6, deep: 0.45, anchor: zero })
    },
  }
}

// A firebird's: feathers that start white hot and end in open flame.
export function phoenix(kit: Kit): WingShape {
  const { preview, age, d } = kit
  const P = kit.trim
  return {
    socket: [0, 0, 0],
    root: { to: [-1, -14, 26], on: [[1, -28, 43], [4, -60, 46]], r: 18, dress: 'feather' },
    k: 0.01,
    ornaments(out, w) {
      const rng = random(d.seed ^ 0xf1e)
      const u = hypot(...w(100, 0, 0)),
        element = d.echo ?? d.element
      const { e1, e2, n } = spread([0.94, 0, 0.34], [-0.05, 0.87, 0.49])
      const at = (x: number, y: number, h = 0): V => add(add(mixV(zero, e1, x * u), e2, y * u), n, h * u)
      const arm = curve([at(-0.05, -0.06, -0.1), at(0.12, 0.62, 0.12), at(-0.06, 1.24, 0.2), at(0.12, 1.8, 0.14)])
      const fire = blaze(P.glow, element)
      const ember = mixC(dim(P.glow, 0.5), P.deep, 0.55)
      const rows = [
        { n: preview ? 11 : 17, L: 2.1, wide: 0.17, h: -0.03, heat: 0 },
        { n: preview ? 9 : 15, L: 1.28, wide: 0.15, h: 0.06, heat: 0.35 },
        { n: preview ? 8 : 14, L: 0.82, wide: 0.12, h: 0.13, heat: 0.7 },
      ]
      // Flames lick out behind the longest feathers, drawn first and seen between them.
      const F = preview ? 8 : 15
      for (let i = 0; i < F; i++) {
        const t = (i + 0.5) / F,
          a = 1.72 - 2.15 * t ** 0.9
        const o = add(arm.getPoint(max(0, 1 - t * 1.02)).toArray() as V, n, -0.07 * u)
        const dir = add(mixV(zero, e1, cos(a)), e2, sin(a))
        const L = (1.6 + 0.75 * sin(PI * min(1, 0.25 + t * 0.7)) + 0.4 * rng()) * (0.8 + 0.2 * age) * u
        const start = add(o, dir, 0.5 * L)
        tongue(out, [start, add(add(start, dir, 0.42 * L), e2, 0.05 * L), add(add(start, dir, 0.8 * L), e2, (0.14 + 0.1 * rng()) * L)], (0.19 + 0.06 * rng()) * u, fire, zero)
      }
      for (const { n: count, L, wide, h, heat } of rows)
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1),
            a = 1.76 - 2.3 * t ** 0.92 + 0.04 * (rng() - 0.5)
          const o = add(arm.getPoint(1 - 0.94 * t).toArray() as V, n, h * u)
          const dir = add(add(mixV(zero, e1, cos(a)), e2, sin(a)), n, 0.05)
          const long = L * (0.86 + 0.3 * sin(PI * min(1, 0.2 + t * 0.7)) - 0.16 * t) * (0.92 + 0.16 * rng()) * (0.8 + 0.2 * age)
          const tone = rng()
          vane(
            out,
            o,
            dir,
            cross(n, dir),
            long * u,
            wide * u * (1 - 0.2 * t),
            (v, x) => {
              const hot = mixC(fire(0), [1.25, 1.12, 0.8], 0.35 + 0.3 * heat)
              const c = mixC(mixC(hot, fire(0.35), step(v, 0.02, 0.4)), fire(0.95), step(v, 0.34, 0.78 + 0.1 * tone))
              return dim(mixC(c, ember, 0.8 * step(v, 0.8, 1) * (1 - heat)), 0.92 + 0.12 * x)
            },
            { seed: Math.floor(rng() * 16), rows: preview ? 6 : 11, point: 0.62, camber: 0.2, lean: -0.16, curl: add(mixV(zero, e2, 0.13 + 0.05 * tone), n, 0.05), anchor: zero },
          )
        }
      thorn(out, [at(0.06, -0.12, -0.14), ...[0.13, 0.32, 0.55, 0.78, 1].map((t) => add(arm.getPoint(t).toArray() as V, n, 0.17 * u))], [0.12, 0.17, 0.15, 0.11, 0.075, 0.02].map((q) => q * u), (t) => mixC(ember, P.warm, 0.35 + 0.5 * t), { steps: preview ? 12 : 26, sides: 9, anchor: zero })
      // Down over the arm.
      for (let i = 0; i < (preview ? 16 : 46); i++) {
        const t = i / (preview ? 16 : 46),
          o = arm.getPoint(t).toArray() as V,
          a = 0.5 + 1.1 * t + 0.9 * (rng() - 0.5)
        vane(out, add(o, n, 0.2 * u), add(add(mixV(zero, e1, cos(a)), e2, sin(a)), n, 0.18), e2, (0.3 + 0.14 * rng()) * u, 0.075 * u, (v) => mixC(mixC(P.warm, ember, 0.45), fire(0.3), step(v, 0.1, 0.9)), { seed: i % 16, rows: 4, point: 0.5, camber: 0.3, curl: mixV(zero, n, -0.18), anchor: zero })
      }
    },
  }
}

// A cloak of night: drifting nebula between ribs of light, with a constellation drawn on it.
export function starry(kit: Kit): WingShape {
  const { preview, age, d } = kit
  const P = kit.trim
  return {
    socket: [0, 0, 0],
    root: { to: [2, -4, 4], r: 13, dress: 'star' },
    k: 0.01,
    ornaments(out, w) {
      const rng = random(d.seed ^ 0x57a)
      const u = hypot(...w(100, 0, 0)),
        lanes = 6
      const plane = spread([0.94, 0, 0.36], [-0.05, 0.87, 0.49])
      const night = mixC(dim(P.deep, 0.3), hex('15104a'), 0.6),
        light = mixC(P.glow, white, 0.3),
        own = (d.seed % 911) * 0.41
      const reach = (v: number) => (2.7 + 1.2 * (1 - v) ** 1.3) * (0.82 + 0.18 * age) * (1 - 0.17 * sin(PI * ((v * lanes) % 1)) ** 0.8)
      const sky = lobe(
        out,
        'veil',
        plane,
        u,
        {
          o: zero,
          from: 106,
          to: -34,
          reach,
          swirl: (s, v) => 13 * sin(PI * s) * (1 - v) - 9 * s * s,
          lift: (s, v) => 0.3 * sin(PI * v) * s + 0.2 * sin(PI * s * 0.8) - 0.13 * s * s * sin(PI * ((v * lanes) % 1)),
          lanes,
        },
        { ground: () => night, ink: (s) => mixC(P.glow, P.web, 0.35 * s), mark: () => [own, 1] },
        preview ? 14 : 34,
        preview ? 24 : 66,
      )
      const gold = (t: number) => mixC(mixC(P.bone, P.glow, 0.4), light, t)
      for (let i = 0; i <= lanes; i++) {
        const v = min(0.9999, i / lanes)
        thorn(out, Array.from({ length: 7 }, (_, k) => sky(k / 6, v)), [i ? 0.045 : 0.1, i ? 0.03 : 0.06, 0.018, 0.006].map((q) => q * u), gold, { steps: preview ? 10 : 24, sides: 6, finish: 'light', anchor: zero })
        star(out, sky(1.015, v), plane.n, plane.e2, (0.15 - 0.012 * i) * u, (rim) => mixC(light, white, 0.8 - 0.9 * rim), { deep: 0.4, finish: 'light', anchor: zero })
      }
      // Seven stars and the lines between them, different for every dragon.
      const spots = Array.from({ length: 7 }, (_, i) => sky(0.42 + 0.34 * rng(), 0.08 + 0.13 * i))
      spots.forEach((p, i) => {
        const o = add(p, plane.n, 0.03 * u)
        star(out, o, plane.n, plane.e2, (0.075 + 0.05 * rng()) * u, () => mixC(light, white, 0.6), { points: 4, waist: 0.34, deep: 0.4, finish: 'light', anchor: zero })
        if (i) thorn(out, [add(spots[i - 1], plane.n, 0.03 * u), o], [0.009 * u, 0.009 * u], () => light, { steps: 1, sides: 5, finish: 'light', anchor: zero })
      })
      star(out, add(sky(0.03, 0.4), plane.n, 0.12 * u), plane.n, plane.e2, 0.25 * u, (rim) => mixC(P.glow, white, 0.7 - 0.7 * rim), { points: 8, waist: 0.55, deep: 0.45, finish: 'light', anchor: zero })
    },
  }
}

// ---- Crowns ----
// One spiral horn, a gold ring around its foot and a silky forelock.
export function unicorn(plain: Hide, f: Field, kit: Kit, { skin, q, anchor }: Brow) {
  const { preview, palette: P, crown } = kit
  const rng = random(kit.d.seed ^ 0x0c0)
  const o = skin([-0.55, 0.85, 0]),
    n = f.normal(...o),
    axis = unit(add(n, [-0.32, 0.62, 0])),
    [a, b] = across(axis),
    size = 0.45 + 0.55 * crown
  const L = 88 * q * size,
    R = 7.4 * q * size
  const pearl = mixC(hex('fff2e2'), P.tip, 0.18)
  const steps = preview ? 34 : 110,
    sides = preview ? 10 : 20
  const pos: number[] = [],
    idx: number[] = [],
    col: Rgb[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const r = R * (1 - t) ** 0.86 + 0.0006
    for (let j = 0; j < sides; j++) {
      const phi = (j / sides) * 2 * PI
      // Two ropes wound around each other.
      const rope = abs(sin(phi - t * 21)) ** 0.7
      const w = r * (0.72 + 0.34 * rope)
      pos.push(...add(add(add(o, axis, -0.06 * L + t * L * 1.06), a, cos(phi) * w), b, sin(phi) * w))
      col.push(dim(mixC(mixC(P.glow, P.deep, 0.35), mixC(pearl, white, 0.4 * t), step(rope, 0.05, 0.6)), 0.9 + 0.15 * t))
      const k = i * sides + j,
        m = i * sides + ((j + 1) % sides)
      if (i) idx.push(k - sides, m - sides, k, m - sides, m, k)
    }
  }
  plain.forged().put('claw', pos, idx, (i) => col[i], { anchor })
  const gold = plain.gilded()
  lathe(gold, add(o, axis, -1 * q), axis, [[-2, 1.2], [0, 1.42], [2.4, 1.42], [3.6, 1.2]].map(([x, r]) => [x * q * size, r * R] as [number, number]), (i) => mixC(hex('a8691a'), hex('ffdc82'), 0.5 + 0.15 * i), { sides: preview ? 12 : 26, soft: true, anchor })
  for (let i = 0; i < 5; i++) {
    const phi = PI + ((i - 2) * PI) / 3.4,
      ray = add(mixV(zero, a, cos(phi)), b, sin(phi))
    crystal(plain, add(add(o, axis, 0.3 * q), ray, 1.32 * R), ray, 3.4 * q * size, 2 * q * size, () => mixC(P.glow, white, 0.2), anchor)
  }
  // The forelock parts around the horn and falls back between the ears.
  const N = preview ? 26 : 92
  for (let i = 0; i < N; i++) {
    const t = i / N,
      s = i % 2 ? 1 : -1,
      z = s * (0.06 + 0.3 * rng())
    const p = skin([-0.42 + 1.15 * t, 1, z])
    const m = f.normal(...p)
    const tone = rng()
    vane(plain, add(p, m, -0.6 * q), add(add([0.9, 0.3, s * (0.25 + 0.5 * tone)], m, 0.55), [0, 0, 0]), [0, 0.2, 1], (24 + 15 * rng()) * q * (0.7 + 0.3 * size), 2.5 * q, (v) => mixC(mixC(P.glow, P.warm, 0.35 + 0.3 * tone), mixC(P.tip, white, 0.45), step(v, 0.05, 0.85)), { kind: 2, seed: i % 16, rows: preview ? 4 : 7, point: 0.75, curl: [0.1, -0.42, 0.1 * s], anchor })
  }
}

// Raw crystal breaking out of the skull, tallest over the horns.
export function shards(plain: Hide, f: Field, kit: Kit, { skin, q, anchor }: Brow) {
  const { preview, palette: P } = kit
  const rng = random(kit.d.seed ^ 0x5a4)
  const size = 0.45 + 0.55 * kit.crown
  const grow = (dir: V, L: number, r: number, lean: V) => {
    const p = skin(dir),
      n = f.normal(...p),
      heat = rng()
    crystal(plain, add(p, n, -2 * q), add(n, lean), L * q * size, r * q * size, (t) => mixC(mixC(dim(P.glow, 0.32), P.web, 0.3), mixC(P.glow, P.tip, 0.35 + 0.3 * heat), step(t, 0, 0.75)), anchor)
  }
  for (const s of [1, -1]) {
    const cluster: [number, number, number, number, V][] = [
      [0.02, 0.4, 66, 7.2, [0.42, 0.85, 0.16 * s]],
      [0.26, 0.5, 46, 6.2, [0.95, 0.5, 0.35 * s]],
      [-0.2, 0.34, 36, 5.4, [-0.25, 0.7, 0.1 * s]],
      [0.1, 0.62, 31, 5, [0.2, 0.2, 0.8 * s]],
      [0.42, 0.34, 27, 4.8, [1, 0.3, 0]],
    ]
    for (const [x, z, L, r, lean] of cluster) grow([x, 1, z * s], L * (0.9 + 0.2 * rng()), r, lean)
    for (let i = 0; i < (preview ? 4 : 11); i++) grow([-0.4 + 1.1 * rng(), 1, s * (0.2 + 0.6 * rng())], 9 + 10 * rng(), 2.2 + 1.4 * rng(), [0.4 * rng(), 0.3, 0.3 * s * rng()])
  }
  for (const [x, L] of [[-0.5, 17], [-0.26, 25], [0, 30], [0.3, 24]]) grow([x, 1, 0], L, 4, [0.4, 0.4, 0])
}

// Charred horns with fire still burning along them.
export function burning(out: Hide, kit: Kit, H: (x: number, y: number, z: number) => V, u: number) {
  const { preview, palette: P, crown, d } = kit
  const fire = blaze(P.glow, d.element),
    anchor = H(-4, -8, -4)
  const path = [H(-4, -7, -3), H(12, 14, 10), H(34, 32, 22), H(50, 58, 28), H(48, 88, 24)]
  const r = [11, 10.5, 8.6, 5.6, 0.4].map((q) => q * u * (0.55 + 0.45 * crown))
  const char = mixC(hex('1d1717'), P.deep, 0.25)
  thorn(out, path, r, (t, a) => {
    // Cracks that still glow.
    const crack = step(abs(sin(a + 5 * t + 0.7 * sin(t * 19) + 0.35 * sin(t * 47 + a))), 0.3, 0.03) * (0.45 + 0.55 * t)
    return mixC(mixC(char, dim(char, 2), t), mixC(P.glow, [1.3, 0.9, 0.5], 0.25), crack)
  }, { steps: preview ? 18 : 54, sides: preview ? 10 : 20, rings: 9, ringDepth: 0.07, keel: 0.1, anchor })
  const line = curve(path),
    N = preview ? 5 : 11
  const rng = random(d.seed ^ 0xb1a)
  for (let i = 0; i < N; i++) {
    const t = 0.24 + (0.76 * i) / (N - 1),
      o = line.getPoint(t).toArray() as V
    const L = (20 + 25 * t + 9 * rng()) * u * (0.12 + 0.88 * crown)
    const back = 0.45 + 0.35 * rng()
    tongue(out, [add(o, [0, -0.12, 0], L), add(add(o, [0, 0.42, 0], L), [back * 0.3, 0, 0], L), add(o, [back, 1, 0], L)], (5.4 + 3.6 * t) * u * (0.4 + 0.6 * crown), fire, anchor)
  }
}

// A sickle moon that floats above the brow, with three stars going around it.
export function moon(_out: Hide, _f: Field, kit: Kit, { skin, q }: Brow) {
  const { preview, palette: P } = kit
  const size = 0.62 + 0.38 * kit.crown
  const o = add(skin([-0.05, 1, 0]), [-0.04, 1, 0], 45 * q * size)
  const R = 23 * q * size
  const face = unit([-0.5, 0.05, 0.86]),
    side = unit(cross([0, 1, 0], face)),
    up = cross(face, side)
  const sickle = new Hide(),
    metal = sickle.gilded()
  // Open to the top and a little to one side.
  const arc = (a: number, r: number, h = 0): V => add(add(mixV(zero, side, cos(a) * r), up, sin(a) * r), face, h)
  const N = preview ? 26 : 72,
    ring = preview ? 8 : 14
  const pos: number[] = [],
    idx: number[] = [],
    col: Rgb[] = []
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      a = -PI / 2 - 0.35 + (t - 0.5) * 4.75
    const w = R * 0.33 * sin(PI * t) ** 0.8 + 0.0006
    for (let j = 0; j < ring; j++) {
      const b = (j / ring) * 2 * PI
      pos.push(...arc(a, R - w + cos(b) * w, sin(b) * w * 0.55))
      const crater = 0.85 + 0.15 * sin(a * 9 + 3 * sin(b * 2))
      col.push(dim(mixC(mixC(hex('ffe9a8'), P.tip, 0.3), white, 0.2 + 0.3 * abs(cos(b))), crater))
      const k = i * ring + j,
        m = i * ring + ((j + 1) % ring)
      if (i) idx.push(k - ring, m - ring, k, m - ring, m, k)
    }
  }
  metal.put('claw', pos, idx, (i) => col[i], { anchor: zero })
  // A star hangs from its upper horn on a thread.
  star(sickle.forged(), arc(-PI / 2 - 0.35, 0.18 * R), face, up, 0.32 * R, (rim) => mixC(P.glow, white, 0.6 - 0.5 * rim), { finish: 'claw' })
  kit.turning.push({ hide: sickle, at: o, axis: [0, 1, 0], speed: 0.045, on: 'head' })
  const orbit = new Hide()
  const tilt = unit([0.22, 1, 0.16]),
    [a, b] = across(tilt)
  for (let i = 0; i < 3; i++) {
    const phi = (i / 3) * 2 * PI + 0.7
    const p = add(mixV(zero, a, cos(phi) * R * 1.45), b, sin(phi) * R * 1.45)
    star(orbit, p, unit(p), tilt, (0.23 - 0.03 * i) * R, (rim) => mixC(mixC(P.glow, P.tip, 0.4), white, 0.55 - 0.45 * rim), { deep: 0.45 })
  }
  thorn(orbit, Array.from({ length: 33 }, (_, i) => add(mixV(zero, a, cos((i / 32) * 2 * PI) * R * 1.45), b, sin((i / 32) * 2 * PI) * R * 1.45)), [0.016 * R, 0.016 * R], () => mixC(P.glow, white, 0.4), { steps: preview ? 30 : 72, sides: 5, finish: 'gem', anchor: zero })
  kit.turning.push({ hide: orbit, at: o, axis: tilt, speed: -0.11, on: 'head' })
}

// ---- Tails ----
type End = TailEnd & { size: number; side: V; skin: Tone }
// A cut star over a spiral of light, with its own small moons.
export function comet(plain: Hide, f: Field, kit: Kit, { p, tip, dir, r, size, side, back }: End) {
  const { preview } = kit,
    P = kit.trim
  const light = mixC(P.glow, white, 0.35)
  const o = add(p, dir, 0.55 * size)
  o[1] = max(o[1], 0.62 * size)
  // Along the tail, and on up the stalk that carries the star.
  const stalk = add(mixV(tip, o, 0.42), dir, 0.05 * size)
  const way = curve([back(0.85 * size), back(0.45 * size), p, stalk, o])
  const turns = 2.6,
    K = preview ? 22 : 54
  const skinned = (t: number, phi: number) => {
    const q = way.getPoint(t).toArray() as V,
      [a, b] = across(way.getTangent(t).toArray() as V),
      ray = add(mixV(zero, a, cos(phi)), b, sin(phi))
    return { p: f.cast(q, ray, 3 * r + 0.1 * size), ray }
  }
  // Fur would swallow the ribbons.
  for (const k of kit.plan.pelt ? [] : [0, PI])
    thorn(plain, Array.from({ length: 25 }, (_, i) => {
      const t = 0.04 + (0.9 * i) / 24,
        { p, ray } = skinned(t, t * turns * 2 * PI + k)
      return add(p, ray, 0.014 * size)
    }), [0.004 * size, 0.02 * size, 0.022 * size, 0.004 * size], () => light, { steps: K, sides: 6, finish: 'light', anchor: p })
  // Splinters of the star break through the skin, larger and larger toward it.
  const rng = random(kit.d.seed ^ 0xc03)
  for (let i = 0; i < (preview ? 9 : 24); i++) {
    const t = (i + 0.5) / (preview ? 9 : 24),
      s = skinned(0.12 + 0.76 * t, i * 2.4)
    crystal(plain, add(s.p, s.ray, -0.01 * size), add(way.getTangent(0.12 + 0.76 * t).toArray() as V, s.ray, 1.1 - 0.5 * t), (0.07 + 0.2 * t * (0.6 + 0.8 * rng())) * size, (0.02 + 0.026 * t) * size, (x) => mixC(mixC(P.glow, P.skin, 0.4 * (1 - t)), mixC(P.glow, white, 0.55), step(x, 0, 0.8)), p)
  }
  const up = unit([dir[0] * 0.3, 1, dir[2] * 0.3])
  star(plain, o, side, up, 0.48 * size, (rim) => mixC(mixC(P.glow, P.tip, 0.25), white, 0.55 - 0.55 * rim), { deep: 0.34, waist: 0.5, anchor: p })
  star(plain, o, side, up, 0.3 * size, (rim) => mixC(P.tip, white, 0.7 - 0.3 * rim), { deep: 0.66, waist: 0.5, anchor: p })
  const orbit = new Hide()
  const tilt = unit(add([0, 1, 0], side, 0.35)),
    [c, e] = across(tilt)
  for (let i = 0; i < 4; i++) {
    const phi = (i / 4) * 2 * PI + 0.4,
      q = add(mixV(zero, c, cos(phi) * 0.62 * size), e, sin(phi) * 0.62 * size)
    star(orbit, q, unit(q), tilt, (i % 2 ? 0.075 : 0.12) * size, () => light, { deep: 0.45, points: i % 2 ? 4 : 5 })
  }
  kit.turning.push({ hide: orbit, at: o, axis: tilt, speed: 0.16, on: 'tail' })
}

// A raised train with an eye at the end of every feather.
export function peacock(plain: Hide, f: Field, kit: Kit, end: End) {
  const { p, dir, r, size, side, skin } = end
  const { preview } = kit,
    P = kit.trim
  const rng = random(kit.d.seed ^ 0x9ea)
  const back = unit([dir[0], 0, dir[2]])
  const rows = [
    { n: preview ? 7 : 11, L: 1.72, lean: 0.5, wide: 1.42, eye: 0.115 },
    { n: preview ? 6 : 10, L: 1.26, lean: 0.62, wide: 1.3, eye: 0.1 },
    { n: preview ? 0 : 7, L: 0.84, lean: 0.8, wide: 1.1, eye: 0.085 },
  ]
  for (const { n, L, lean, wide, eye } of rows)
    for (let i = 0; i < n; i++) {
      const x = n > 1 ? (2 * i) / (n - 1) - 1 : 0,
        phi = x * wide
      const ray = unit(add(add(mixV(zero, side, sin(phi)), [0, 1, 0], max(0.12, cos(phi))), back, lean))
      const o = add(add(p, dir, -0.1 * size), ray, r * 0.5)
      const long = L * size * (1 - 0.13 * abs(x)) * (0.96 + 0.08 * rng())
      const across1 = unit(cross(ray, cross(side, [0, 1, 0]))),
        flat = unit(cross(ray, back))
      const wing = hypot(...flat) > 0.2 ? flat : across1
      const bend = add(mixV(zero, back, 0.14), [0, 1, 0], -0.05)
      const tone = rng()
      const green = mixC(mixC(P.web, P.glow, 0.25), P.warm, 0.3 * tone)
      vane(plain, o, ray, wing, long, eye * 1.5 * size, (t) => mixC(mixC(P.deep, P.bone, 0.4), mixC(green, P.tip, 0.35 * t), step(t, 0.1, 0.8)), { seed: i % 16, rows: preview ? 7 : 13, point: 0.12, camber: 0.12, curl: bend, anchor: p })
      // The eye is a small painted dish near the tip.
      const at = add(add(o, ray, 0.86 * long), bend, 0.74 * long),
        n1 = unit(cross(ray, wing)),
        A = preview ? 14 : 26
      for (const s of [1, -1]) {
        const pos: number[] = [...add(at, n1, s * 0.02 * size)],
          mark: number[] = [0, 0],
          idx: number[] = []
        for (const [k, q] of [0.5, 1.12].entries())
          for (let j = 0; j < A; j++) {
            const a = (j / A) * 2 * PI
            pos.push(...add(add(add(at, wing, cos(a) * q * eye * size), unit(add(ray, bend, 1.4)), sin(a) * q * eye * 1.28 * size), n1, s * (0.02 - 0.012 * k) * size))
            mark.push(cos(a) * q, sin(a) * q)
            const m = (j + 1) % A
            if (k) idx.push(1 + j, 1 + A + j, 1 + A + m, 1 + j, 1 + A + m, 1 + m)
            else idx.push(0, 1 + j, 1 + m)
          }
        plain.put('dust', pos, idx, () => mixC(green, P.tip, 0.3), { uv: pos.map((_, i) => 0.5).slice(0, (pos.length / 3) * 2), mark, dye: () => mixC(P.glow, dim(P.web, 0.7), 0.35), anchor: p })
      }
    }
  // Coverts climb the tail and turn from its own color to the train's.
  coverts(plain, f, kit, end, size, skin, (tone) => mixC(mixC(P.web, P.glow, 0.25), P.warm, 0.4 * tone), { long: 0.46, count: 110 })
}
