import type { V } from '../mesh.ts'
import { add, cross, curve, dim, mixC, mixV, thorn, unit, type Finish, type Hide, type Rgb } from '../plating.ts'
import type { Palette, WingShape } from './types.ts'

// Curved panels hung between the fingers, torn along the trailing edge.
export function membranes(
  out: Hide,
  shape: WingShape,
  w: (x: number, y: number, z: number) => V,
  k: number,
  palette: Palette,
  finish: Finish,
  preview: boolean,
) {
  const { fingers, inner, web, thickness = 7, claws = 20, knuckles = [], whole = 0, soft = 0, slim = 0 } = shape
  if (!fingers || !inner || !web) return
  // Keep the bones straight between knuckles instead of arcing through them.
  const bones = (row: V[]) =>
    row.flatMap((p, i) =>
      i && i < row.length - 1 ? [mixV(row[i - 1], p, 0.84), p, mixV(p, row[i + 1], 0.16)] : [p],
    )
  const lines = [...fingers, inner].map((row) => curve((Math.max(soft, slim) > 0.5 ? row : bones(row)).map((p) => w(...p))))
  const tip = 0.9
  fingers.forEach((_, f) => {
    const line = lines[f]
    const steps = preview ? 14 : 34,
      sides = preview ? 6 : 9
    const pos: number[] = [],
      idx: number[] = [],
      col: Rgb[] = []
    let a: V = [0, 0, 1]
    const thick = thickness * k * (f ? 0.8 : 1.12)
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * 0.93
      const o = line.getPointAt(t).toArray() as V,
        dir = line.getTangentAt(t).toArray() as V
      // Knuckles
      const joint = [0.02, ...knuckles].reduce((s, q) => s + Math.exp(-(((t - q) / 0.022) ** 2)), 0)
      const r = thick * (1 - (0.66 + 0.16 * slim) * t) * (1 + 0.6 * joint * (1 - 0.8 * whole) * (1 - soft) * (1 - 0.7 * slim))
      const b = unit(cross(dir, a))
      a = cross(b, dir)
      for (let j = 0; j < sides; j++) {
        const phi = (j / sides) * Math.PI * 2
        const grain = 1 + 0.06 * (1 - whole) * Math.sin(t * 90 + j * 2.4)
        pos.push(...add(add(o, a, Math.cos(phi) * r * grain), b, Math.sin(phi) * r * grain))
        const tone = dim(mixC(palette.bone, palette.skin, 0.35 * joint), 0.86 + 0.24 * Math.sin(phi) + 0.2 * joint)
        col.push(soft ? mixC(tone, dim(mixC(palette.skin, palette.deep, 0.12 + 0.2 * t), 1.12), soft) : tone)
        const q = i * sides + j,
          next = i * sides + ((j + 1) % sides)
        if (i) idx.push(q - sides, next - sides, q, next - sides, next, q)
      }
    }
    out.put(finish, pos, idx, (i) => col[i])
    // Finger claw
    const p0 = line.getPointAt(0.915).toArray() as V,
      dir = line.getTangentAt(0.97).toArray() as V
    const L = claws * k
    thorn(
      out,
      [p0, add(p0, dir, L * 0.5), add(add(p0, dir, L), [-0.24, -0.05, -0.12], L * (1 - 0.8 * slim))],
      soft > 0.5 ? [thick * 0.4, thick * 0.26, 0] : [thick * (0.5 - 0.26 * slim), thick * (0.46 - 0.26 * slim), 0],
      (t) => mixC(mixC(palette.claw, palette.tip, t * 0.5), mixC(palette.skin, palette.deep, 0.35 + 0.3 * t), soft),
      { steps: 6 },
    )
  })
  const U = preview ? 10 : 26,
    N = preview ? 14 : 34
  for (let f = 1; f < lines.length; f++) {
    const [A, B] = [lines[f - 1], lines[f]]
    const last = f === lines.length - 1
    const pos: number[] = [],
      uv: number[] = [],
      idx: number[] = [],
      col: Rgb[] = []
    const seed = f * 7.31
    for (let i = 0; i <= U; i++) {
      const u = i / U,
        arch = Math.sin(Math.PI * u)
      // Scallops with a few ragged tears.
      const tear =
        0.05 * Math.max(0, Math.sin(u * 23 + seed)) ** 6 + 0.035 * Math.max(0, Math.sin(u * 41 + seed * 2)) ** 4
      const depth = 1 - ((last ? 0.16 : 0.185) * (1 + 0.5 * slim) + (last ? 0.05 : 0.12) * soft) * arch ** 0.7 - tear * arch * (1 - whole)
      for (let j = 0; j <= N; j++) {
        const v = (j / N) * depth
        const a = A.getPointAt(Math.min(1, v * tip)).toArray() as V,
          b = B.getPointAt(Math.min(1, v * (last ? 1 : tip))).toArray() as V
        const p = mixV(a, b, u)
        const slack = arch * Math.sin(Math.PI * Math.min(1, v * 0.9)) * k
        const fold = Math.sin(u * 15 + v * 5 + seed) * arch * v * k
        pos.push(p[0] + 4 * slack, p[1], p[2] - 13 * slack + 1.6 * fold)
        uv.push(f + u * 0.999, v)
        col.push(web(u, v / depth, f))
        const q = i * (N + 1) + j
        if (i && j) idx.push(q - N - 2, q - N - 1, q, q - N - 2, q, q - 1)
      }
    }
    out.put('sail', pos, idx, (i) => col[i], { uv })
  }
}
