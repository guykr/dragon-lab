import type { V } from '../mesh.ts'
import { add, cross, curve, dim, mixC, mixV, thorn, unit, vane, type Finish, type Hide, type Rgb } from '../plating.ts'
import { hex } from './tones.ts'
import type { Kit } from './types.ts'

// Skin stretched over bony rays, scalloped between their tips.
export function fan(
  out: Hide,
  rays: V[][],
  sag: V,
  color: (u: number, v: number, panel: number) => Rgb,
  { scallop = 0.3, preview = false, anchor = rays[0][0], tear = 0 } = {},
) {
  const lines = rays.map((r) => curve(r))
  const U = preview ? 5 : 11,
    N = preview ? 5 : 12
  for (let i = 1; i < lines.length; i++) {
    const pos: number[] = [],
      uv: number[] = [],
      idx: number[] = [],
      col: Rgb[] = []
    for (let a = 0; a <= U; a++)
      for (let b = 0; b <= N; b++) {
        const u = a / U,
          arch = Math.sin(Math.PI * u)
        const rag = tear * Math.max(0, Math.sin(u * 21 + i * 5)) ** 3 * arch
        const v = (b / N) * (0.95 - scallop * arch ** 0.75 - rag)
        const p = mixV(lines[i - 1].getPoint(v).toArray() as V, lines[i].getPoint(v).toArray() as V, u)
        pos.push(...add(p, sag, arch * v))
        uv.push(i + u * 0.99, v)
        col.push(color(u, b / N, i))
        const k = a * (N + 1) + b
        if (a && b) idx.push(k - N - 2, k - N - 1, k, k - N - 2, k, k - 1)
      }
    out.put('sail', pos, idx, (k) => col[k], { uv, anchor })
  }
}

// A free sheet such as an insect wing or a ribbon, given its two long edges.
export function sheet(
  out: Hide,
  finish: Finish,
  edge: (t: number, u: number) => V, // t along, u from the leading to the trailing edge
  color: (t: number, u: number) => Rgb,
  { rows = 24, cols = 8, lanes = 1, anchor }: { rows?: number; cols?: number; lanes?: number; anchor?: V } = {},
) {
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [],
    col: Rgb[] = []
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      const t = i / rows,
        u = j / cols
      pos.push(...edge(t, u))
      uv.push(u * lanes * 0.999, t)
      col.push(color(t, u))
      const k = i * (cols + 1) + j
      if (i && j) idx.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1)
    }
  // The shader of horn and claw would read these as something else.
  out.put(finish, pos, idx, (k) => col[k], { uv: finish === 'claw' ? undefined : uv, anchor: anchor ?? edge(0, 0.5) })
}

export function blossom(out: Hide, kit: Kit, p: V, n: V, r: number, tint: Rgb = kit.palette.glow, anchor: V = p) {
  const up = unit(n)
  const a = unit(Math.abs(up[1]) > 0.9 ? cross(up, [1, 0, 0]) : cross(up, [0, 1, 0])),
    b = cross(up, a)
  const pale = mixC(tint, [1, 0.95, 0.9], 0.45)
  for (let i = 0; i < 5; i++) {
    const phi = (i / 5) * Math.PI * 2 + p[0] * 9
    const out1 = add(mixV([0, 0, 0], a, Math.cos(phi)), b, Math.sin(phi))
    vane(out, add(p, up, r * 0.1), add(out1, up, 0.55), cross(up, out1), r * 1.15, r * 0.52, (t) => mixC(dim(tint, 0.8), pale, t), {
      kind: 1,
      rows: 4,
      point: 0.15,
      camber: 0.4,
      curl: add([0, 0, 0], up, -0.3),
      seed: i,
      anchor,
    })
  }
  thorn(out, [add(p, up, -r * 0.1), add(p, up, r * 0.25), add(p, up, r * 0.42)], [r * 0.2, r * 0.24, 0], () => hex('e8b64a'), {
    sides: 6,
    steps: 4,
    anchor,
  })
}
export function leaf(out: Hide, kit: Kit, p: V, dir: V, length: number, tint = 0.5, anchor: V = p) {
  const d = unit(dir)
  let side = cross(d, [0, 1, 0])
  if (Math.hypot(...side) < 0.2) side = [0, 0, 1]
  const { palette: P, rng } = kit
  const green = mixC(hex('2f5a2e'), hex('8fae4c'), tint)
  const base = kit.d.element === 0 ? green : mixC(green, P.warm, 0.72)
  vane(out, p, d, unit(side), length, length * 0.27, (t, x) => dim(mixC(dim(base, 0.6), base, t), 0.95 + 0.1 * x), {
    kind: 1,
    rows: 5,
    seed: Math.floor(rng() * 16),
    point: 0.35,
    camber: 0.35,
    curl: [0, -0.22, 0],
    anchor,
  })
}
