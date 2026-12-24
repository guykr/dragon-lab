import type { V } from '../mesh.ts'
import { add, cross, dim, mixC, mixV, step, thorn, unit, vane, type Finish, type Hide, type Rgb } from '../plating.ts'
import { random } from '../dna.ts'
import { PART, type Kit, type WingShape } from './types.ts'

// Wings that are one painted sheet: a moth's, a koi's and a piece of night sky.

const { sin, cos, exp, PI, hypot, min, max } = Math

// The plane a wing is laid out in, back and up from the shoulder, leaning outward.
export function spread(back: V, up: V) {
  const e1 = unit(back),
    e2 = unit(add(up, e1, -(up[0] * e1[0] + up[1] * e1[1] + up[2] * e1[2])))
  return { e1, e2, n: unit(cross(e1, e2)) }
}

export interface Lobe {
  o: V
  from: number // angles of its first and last vein, in degrees up from the back
  to: number
  reach: (v: number, a: number) => number // length of the vein at `v`, at angle `a`
  swirl?: (s: number, v: number, r: number) => number // how far a vein has turned by `s`, in degrees
  lift: (s: number, v: number, r: number) => number // off the plane
  hang?: (s: number, v: number) => number // straight down
  lanes: number
  crowd?: (v: number) => number // spreads the columns, denser where the hem is busy
}
// A sheet that fans out from one point, with its veins as lanes for the shader.
export function lobe(
  out: Hide,
  finish: Finish,
  plane: ReturnType<typeof spread>,
  u: number,
  { o, from, to, reach, swirl = () => 0, lift, hang = () => 0, lanes, crowd = (v) => v }: Lobe,
  paint: { ground: (s: number, v: number) => Rgb; ink: (s: number, v: number) => Rgb; mark: (x: number, y: number) => [number, number] },
  rows: number,
  cols: number,
) {
  const { e1, e2, n } = plane
  const point = (s: number, v: number): [V, number, number] => {
    const a0 = from + (to - from) * v,
      r = s * reach(v, a0),
      a = ((a0 + swirl(s, v, r)) * PI) / 180
    const x = r * cos(a),
      y = r * sin(a)
    const p = add(add(add(o, e1, x * u), e2, y * u), n, lift(s, v, r) * u)
    p[1] -= hang(s, v) * u
    return [p, x, y]
  }
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [],
    mark: number[] = [],
    at: [number, number][] = []
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      const s = 0.02 + 0.98 * (i / rows),
        v = crowd(j / cols)
      const [p, x, y] = point(s, v)
      pos.push(...p)
      uv.push(v * lanes * 0.9999, s)
      mark.push(...paint.mark(x, y))
      at.push([s, v])
      const k = i * (cols + 1) + j
      if (i && j) idx.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1)
    }
  out.put(finish, pos, idx, (i) => paint.ground(...at[i]), { uv, mark, dye: (i) => paint.ink(...at[i]), anchor: o })
  return (s: number, v: number) => point(s, v)[0]
}

const bell = (x: number, wide: number) => exp(-((x / wide) ** 2))

// A giant silk moth: hooked forewings, hindwings that end in long ribbons, and an eye on each.
export function moth(kit: Kit): WingShape {
  const { preview, age, d } = kit
  const P = kit.trim
  return {
    socket: [0, 0, 0],
    root: { to: [4, -8, 8], r: 15, dress: 'tuft' },
    k: 0.01,
    ornaments(out, w) {
      const rng = random(d.seed ^ 0x307)
      const u = hypot(...w(100, 0, 0))
      const plane = spread([0.93, 0, 0.36], [-0.05, 0.86, 0.5])
      const ribbon = 0.5 + 0.5 * age
      // Scallops: the hem swells between two veins.
      const hem = (v: number, lanes: number, deep: number) => 1 - deep * (1 - sin(PI * ((v * lanes) % 1)) ** 0.6)
      const paint = (cx: number, cy: number, R: number, shade: number) => ({
        ground: (s: number, v: number): Rgb => {
          const base = mixC(mixC(P.web, P.warm, 0.45 + 0.25 * v), P.tip, 0.12 + 0.22 * step(s, 0.2, 0.7))
          return dim(mixC(base, P.deep, 0.35 * step(s, 0.3, 0)), shade)
        },
        ink: (): Rgb => mixC(P.glow, P.tip, 0.18),
        mark: (x: number, y: number): [number, number] => [(x - cx) / R, (y - cy) / R],
      })
      const tail = 0.7 // where along the hem the ribbon hangs
      const long = 2.5 * ribbon
      const hind = lobe(
        out,
        'dust',
        plane,
        u,
        {
          o: [0.04 * u, -0.03 * u, -0.07 * u],
          from: 38,
          to: -66,
          reach: (v) => (1.62 + 0.55 * sin(PI * min(1, v * 1.05 + 0.12)) + long * (bell(v - tail, 0.052) + 0.18 * bell(v - tail, 0.13))) * hem(v, 9, 0.05),
          // The ribbon narrows, widens into a paddle again and curls away.
          swirl: (_, v, r) => -(v - tail) * 104 * step(r, 1.7, 2.3) * (0.3 - 0.62 * bell(r - 1.9 - long * 0.78, 0.55)) + 13 * step(r, 1.9, 4.6) * sin(r * 1.25),
          lift: (s, v, r) => 0.2 * sin(PI * v) * s - 0.1 * s * s + 0.13 * sin((r - 1.8) * 1.9) * step(r, 1.8, 3) + 0.045 * s ** 4 * sin(v * 9 * 2 * PI) * (1 - bell(v - tail, 0.12)),
          lanes: 9,
          crowd: (v) => v + 0.105 * sin(2 * PI * (v - tail + 0.5)) * 0.9 * (1 - (2 * v - 1) ** 4),
        },
        paint(1.12, -0.3, 0.32, 0.96),
        preview ? 22 : 64,
        preview ? 36 : 84,
      )
      const fore = lobe(
        out,
        'dust',
        plane,
        u,
        {
          o: [-0.03 * u, 0.02 * u, 0],
          from: 104,
          to: 14,
          // Drawn out into a hooked tip, hollow below it.
          reach: (v) => (2.05 + 1.35 * bell(v - 0.2, 0.17) - 0.24 * bell(v - 0.5, 0.13) + 0.3 * bell(v - 0.86, 0.2)) * hem(v, 9, 0.035),
          swirl: (s, v) => -9 * s * s * (1 - v) + 7 * sin(PI * s) * (1 - v) ** 3,
          lift: (s, v) => 0.3 * sin(PI * v) * s ** 0.8 - 0.26 * s * s + 0.12 * s * (1 - v) + 0.04 * s ** 4 * sin(v * 9 * 2 * PI),
          lanes: 9,
        },
        paint(0.93, 0.96, 0.33, 1),
        preview ? 20 : 52,
        preview ? 30 : 78,
      )
      // A furred edge in front, and down over the joint.
      const edge = Array.from({ length: 9 }, (_, i) => fore(max(0.02, i / 8), 0))
      thorn(out, edge, [0.1, 0.085, 0.066, 0.045, 0.012].map((r) => r * u), (t, a) => dim(mixC(P.deep, P.warm, 0.55 + 0.3 * t), 0.85 + 0.15 * cos(a)), { steps: preview ? 14 : 30, sides: 7 })
      const tuft = (p: V, dir: V, L: number, tone: number, i: number) =>
        vane(out, p, dir, cross(dir, [0.9, 0.2, 0.1]), L * u, 0.055 * u, (t) => mixC(mixC(P.deep, P.warm, 0.5 + 0.4 * tone), P.tip, 0.15 + 0.75 * t * tone), { kind: 2, seed: i % 16, rows: 4, point: 0.7, curl: [0.1, -0.16, 0], anchor: [0, 0, 0] })
      for (let i = 0; i < (preview ? 12 : 34); i++) {
        const t = 0.03 + 0.7 * (i / (preview ? 12 : 34))
        const p = fore(t, 0)
        tuft(p, unit(add(add(mixV([0, 0, 0], plane.e2, 0.75), plane.e1, 0.42 + 0.3 * (rng() - 0.5)), plane.n, 0.35 * (i % 2 ? 1 : -1))), (0.3 - 0.2 * t) * (0.8 + 0.4 * rng()), rng(), i)
      }
      for (let i = 0; i < (preview ? 26 : 74); i++) {
        const phi = i * 2.4,
          q = (i / (preview ? 26 : 74)) ** 0.5
        const dir = unit([0.35 + 0.75 * q * cos(phi), 0.25 + 0.75 * q * sin(phi), 0.8 - 0.4 * q])
        tuft([0.13 * u * q * cos(phi), 0.15 * u * q * sin(phi), -0.05 * u], dir, (0.36 + 0.22 * rng()) * (0.7 + 0.3 * age), rng(), i)
      }
      // The body side of the hindwing is fringed too.
      for (let i = 0; i < (preview ? 0 : 16); i++) tuft(hind(0.05 + 0.035 * i, 1), unit(add(mixV([0, 0, 0], plane.e1, 0.35), plane.e2, -0.9)), 0.17 + 0.1 * rng(), rng(), i)
    },
  }
}

// The fins of a show koi: wide sheets of silk over a scaled root, white with red and a little ink.
export function koi(kit: Kit): WingShape {
  const { preview, age, d } = kit
  const P = kit.trim
  return {
    socket: [0, 0, 0],
    root: { to: [2, -5, 8], r: 23 },
    k: 0.01,
    arm(f, w, k) {
      const J = (x: number, y: number, z: number, r: number) => [...w(x, y, z), r * k] as [number, number, number, number]
      const skin = { part: PART.wing, blend: 0.08, scale: 0.06 }
      f.chain([J(-12, 12, -14, 27), J(4, -8, 14, 22), J(20, -26, 30, 11)], skin)
    },
    ornaments(out, w) {
      const u = hypot(...w(100, 0, 0))
      const plane = spread([0.92, -0.02, 0.4], [-0.02, 0.86, 0.5])
      const grow = 0.72 + 0.28 * age
      const own = (d.seed % 997) * 0.37
      const white = dim(mixC(P.tip, [1, 0.93, 0.86], 0.42), 0.82),
        red = dim(mixC(P.warm, P.glow, 0.55), 0.85)
      const paint = (shade: number, shift: number) => ({
        ground: (s: number): Rgb => dim(mixC(white, P.web, 0.42 * step(s, 0.35, 1) + 0.1), shade),
        ink: (s: number): Rgb => dim(mixC(red, P.web, 0.25 * s), shade),
        mark: (): [number, number] => [own + shift, 0],
      })
      const fins = [
        // The lowest first, so the clear parts lie over one another in order.
        { from: -8, to: -72, L: 1.75, lanes: 7, z: -0.1, wave: 3, bend: -20, shade: 0.86 },
        { from: 44, to: -26, L: 2.5, lanes: 8, z: -0.05, wave: 3.5, bend: -34, shade: 0.93 },
        { from: 108, to: 26, L: 3.15, lanes: 10, z: 0, wave: 4, bend: -46, shade: 1 },
      ]
      const root = w(12, -16, 24)
      fins.forEach(({ from, to, L, lanes, z, wave, bend, shade }, k) => {
        const ruffle = (s: number, v: number) => s ** 2.4 * sin(v * wave * 2 * PI + k * 1.9 + s * 2.6)
        const fin = lobe(
          out,
          'veil',
          plane,
          u,
          {
            o: add(root, plane.n, z * u),
            from,
            to,
            // Longest near the front, with a hem that runs in soft waves.
            reach: (v) => L * grow * (0.7 + 0.42 * sin(PI * min(1, 0.2 + v * 0.95)) ** 1.2 + 0.055 * sin(v * wave * 2 * PI + 1 + k) + 0.03 * sin(v * 23 + k)) * (0.82 + 0.18 * step(v, 0, 0.12)) * (1 - 0.2 * step(v, 0.8, 1)),
            swirl: (s, v) => bend * s ** 1.9 * (1 - 0.45 * v) + 5 * ruffle(s, v),
            lift: (s, v) => 0.34 * sin(PI * s * 0.62) * (1 - 0.5 * v) + 0.17 * ruffle(s, v) + 0.1 * z,
            hang: (s, v) => 0.3 * s ** 3 * (0.4 + 0.6 * sin(PI * v)),
            lanes,
          },
          paint(shade, k * 3.7),
          preview ? 16 : 44,
          preview ? 26 : 78,
        )
        // The first ray of each fin is a stout spine.
        thorn(
          out,
          Array.from({ length: 8 }, (_, i) => fin(0.02 + (0.97 * i) / 7, 0)),
          [0.075 - 0.012 * (2 - k), 0.05, 0.028, 0.004].map((q) => q * u),
          (t) => mixC(mixC(red, P.bone, 0.3), white, step(t, 0.1, 0.8)),
          { steps: preview ? 12 : 30, sides: 7, finish: 'slick', anchor: root },
        )
      })
    },
  }
}
