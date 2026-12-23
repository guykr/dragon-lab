import type { V } from '../mesh.ts'
import { curve, dim, mixC, step, type Hide, type Rgb } from '../plating.ts'

// One half of a beak, lofted between the line of its ridge and its cutting
// edge. Horn needs a crisp rim and a true point, which a skin field melts away.
// Profiles are drawn in head pixels from the root: x back, y down.
export interface Mandible {
  ridge: [number, number][]
  edge: [number, number][]
  wide: number[] // half width along the way, zero at the tip
  lower?: boolean
}
const smooth = (points: [number, number][]) => curve(points.map(([x, y]) => [x, y, 0] as V))

export function mandible(
  out: Hide,
  { ridge, edge, wide, lower = false }: Mandible,
  place: (x: number, y: number, z: number) => V,
  tone: { horn: Rgb; pale: Rgb; dark: Rgb },
  opts: { preview: boolean; anchor: V; nostril?: V; flare?: number },
) {
  const { preview, anchor, nostril, flare = 1 } = opts
  const steps = preview ? 16 : 40,
    sides = preview ? 14 : 36
  const top = smooth(ridge),
    rim = smooth(edge)
  const pos: number[] = [],
    idx: number[] = [],
    col: Rgb[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const a = top.getPoint(t),
      b = rim.getPoint(t)
    const x = t * (wide.length - 1),
      k = Math.min(wide.length - 2, Math.floor(x)),
      f = x - k
    const w = wide[k] + (wide[k + 1] - wide[k]) * f
    for (let j = 0; j <= sides; j++) {
      // Up one flank, over the ridge, down the other and back under the palate.
      const u = j / sides
      const over = u < 0.8
      const phi = over ? (u / 0.8) * Math.PI : 0
      const side = over ? -Math.cos(phi) : 1 - ((u - 0.8) / 0.2) * 2
      // Flanks stand almost upright above the edge, then close in a blunt keel.
      const rise = over ? Math.sin(phi) ** 0.86 : 0.13 * (1 - side * side)
      const z = w * Math.sign(side) * Math.abs(side) ** 0.82
      const p: V = [b.x + (a.x - b.x) * rise, b.y + (a.y - b.y) * rise, z]
      let ink = mixC(tone.horn, tone.pale, 0.55 * step(rise, 0.45, 1) * (1 - 0.5 * t))
      // The tip and the cutting edge wear dark.
      ink = mixC(ink, tone.dark, 0.72 * step(t, 0.66, 1) + 0.38 * (1 - step(rise, 0, 0.2)) * (over ? 1 : 0))
      ink = dim(ink, over ? 0.98 + 0.05 * Math.sin(t * 34 + rise * 3) * (1 - t) : 0.4)
      if (nostril) {
        const [nx, ny, nz] = nostril
        // A slanted slit with a soft rim.
        const dx = p[0] - nx,
          dy = p[1] - ny
        const r = Math.hypot(dx * 0.6 + dy * 0.3, dy - dx * 0.35) / flare
        if (over && Math.abs(z) > nz) {
          const hole = 1 - step(r, 0.7, 2.3)
          p[2] -= Math.sign(z) * 2.2 * hole
          p[2] += Math.sign(z) * 0.5 * Math.exp(-(((r - 3) / 0.9) ** 2))
          ink = mixC(ink, [0.012, 0.007, 0.006], hole)
        }
      }
      pos.push(...place(...p))
      col.push(ink)
      const q = i * (sides + 1) + j
      if (i && j) {
        const quad = [q - sides - 2, q - sides - 1, q, q - sides - 2, q, q - 1]
        idx.push(...(lower ? quad : [quad[0], quad[2], quad[1], quad[3], quad[5], quad[4]]))
      }
    }
  }
  out.put('claw', pos, idx, (i) => col[i], { anchor })
}
