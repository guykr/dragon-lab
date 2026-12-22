import type { Field } from '../field.ts'
import type { V } from '../mesh.ts'
import { add, crystal, dim, mixC, ridge, unit, type Hide } from '../plating.ts'
import { mane } from './mane.ts'
import type { Kit } from './types.ts'
import { blossom } from './webs.ts'

// What an element grows along any back: leaves and flowers, or ice.
export function flourish(out: Hide, f: Field, kit: Kit, path: V[]) {
  const { d, rng, age, preview, palette: P } = kit
  const frame = ridge(path)
  if (d.element === 0) {
    mane(out, f, kit, {
      path,
      kind: 'leaf',
      from: 0.02,
      to: 0.92,
      count: 58,
      spread: 1.05,
      length: (t) => 0.32 - 0.12 * t,
      width: 0.27,
      lift: 0.7,
      curl: [0, -0.16, 0],
      color: (t, x, tone) => {
        const green = mixC(P.skin, P.tip, 0.15 + 0.5 * tone)
        return dim(mixC(dim(green, 0.55), green, t), 0.95 + 0.1 * x)
      },
    })
    const n = preview ? 5 : 11
    for (let i = 0; i < n; i++) {
      const { o, ray } = frame(0.04 + (0.86 * (i + rng() * 0.6)) / n)
      const p = f.cast(o, ray((rng() * 2 - 1) * 1.1)),
        up = f.normal(...p)
      blossom(out, kit, add(p, up, 0.05), up, (0.1 + 0.06 * rng()) * (0.5 + 0.5 * age), P.glow, p)
    }
  }
  if (d.element === 2) {
    const n = preview ? 9 : 22
    for (let i = 0; i < n; i++) {
      const t = 0.03 + (0.9 * i) / n
      const { o, flow, ray } = frame(t)
      const p = f.cast(o, ray((rng() * 2 - 1) * 0.8)),
        up = f.normal(...p)
      const tint = mixC(P.glow, P.tip, 0.5)
      for (let k = 0; k < 3; k++) {
        const L = (0.36 - 0.18 * t) * (k ? 0.55 : 1) * (0.8 + 0.4 * rng()) * (0.4 + 0.6 * age)
        const lean = unit(add(add(up, flow, 0.5 + 0.4 * rng()), [rng() - 0.5, 0, rng() - 0.5], k ? 0.9 : 0.2))
        crystal(out, add(p, up, -0.04), lean, L, L * 0.17, (t) => mixC(dim(tint, 0.5), tint, t), p)
      }
    }
  }
}
