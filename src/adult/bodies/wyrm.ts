import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { mixC, step } from '../../plating.ts'
import { muscle, tailMass } from '../limbs.ts'
import { PART, type Body, type Kit, type Plan } from '../types.ts'

// Wyrm: a great serpent, reared like a cobra over one full coil.
const rise: [number, number, number, number][] = [
  [604, 366, 0, 28],
  [648, 396, 0, 31],
  [684, 454, 0, 36],
  [686, 526, 0, 42],
  [664, 596, 2, 47],
  [664, 668, 14, 51],
]
const coil: [number, number, number, number][] = [
  [664, 668, 14, 51],
  [712, 732, 60, 53],
  [806, 752, 124, 53],
  [926, 753, 126, 52],
  [1012, 755, 44, 50],
  [1002, 757, -74, 47],
  [902, 760, -146, 43],
]
const tail: [number, number, number, number][] = [
  [902, 760, -146, 43],
  [780, 766, -158, 37],
  [668, 773, -140, 31],
  [580, 780, -88, 24],
  [548, 784, -14, 17],
  [560, 774, 52, 11],
  [600, 742, 92, 6],
]
function build(kit: Kit): Body {
  const { at, near, j, palette: P, spikes } = kit
  const px = (row: [number, number, number, number][]) => row.map(([x, y, z]) => at(x, y, z))
  function field(f: Field) {
    f.chain(rise.map((p) => j(...p)), { part: PART.neck, blend: 0.14, scale: 0.095 })
    f.chain(coil.map((p) => j(...p)), { part: PART.body, blend: 0.1, scale: 0.12 })
    // A hood of muscle behind the head.
    for (const s of [1, -1]) f.cone(j(640, 420, 14 * s, 20), j(684, 520, 20 * s, 30), { part: PART.neck, blend: 0.12, scale: 0.1 })
    tailMass(f, kit, tail, [0.12, 0.11, 0.1, 0.085, 0.07, 0.055], 0.08)
  }
  const tone = muscle(kit)
  const whole = [...rise, ...coil.slice(1), ...tail.slice(1)]
  const down: V[] = [
    [-0.55, -0.85, 0],
    [-0.8, -0.6, 0],
    [-0.97, -0.25, 0],
    [-1, 0.06, 0],
    [-0.97, 0.22, 0],
    [-0.9, -0.3, 0],
    [-0.4, -0.9, 0],
  ]
  return {
    field,
    coat: {
      size: (p, n, s) => s.scale,
      paint(p, n, s, q, open) {
        const { top, lit } = tone(p, n, open, step(n[1], 0.35, 1))
        // Broad pale saddles ring the body.
        const ring = step(Math.sin(p[1] * 2.6 + p[0] * 2.2 + p[2] * 1.4), 0.55, 0.9)
        const skin = mixC(top, P.tip, 0.34 * ring * lit)
        return { top: skin, groove: mixC(P.deep, skin, 0.25), edge: mixC(skin, P.tip, 0.4) }
      },
    },
    plate: { thick: 0.2, stretch: () => 1.18, keel: 0.26, lift: 0.7 },
    belly: {
      path: [at(616, 380), at(652, 412), at(680, 466), at(680, 530), at(660, 600), at(664, 668, 14), at(706, 726, 54)],
      down,
      wide: [0.95, 0.98, 1, 1, 0.98, 0.9, 0.7],
      bands: 27,
      chevron: 1.7,
      lift: 0.8,
    },
    spine: {
      path: [near(6, -8), ...px(whole.slice(1, -1))],
      count: 44,
      size: (t) => ({ width: 0.13 - 0.07 * t, length: 0.3 - 0.13 * t, height: 0.05 }),
      blade: (t) => {
        const r = (1 - 0.55 * step(t, 0.45, 1)) * (0.7 + 0.3 * Math.sin(t * 60) ** 2) * spikes
        return { length: 0.36 * r, height: 0.36 * r, width: 0.11 * r }
      },
      flanks: [{ angle: 0.62, from: 0.02, to: 0.9, count: 38, size: 0.13, rise: 0.36 }],
    },
    tail: px(tail),
    tip: 0.075,
    ornaments() {},
    still: { yaw: 0.08, pitch: 0.06, roll: 0 },
  }
}
export const wyrm: Plan = {
  k: 0.01,
  x0: 790,
  ground: 805,
  nape: [600, 364],
  chest: [668, 610],
  girth: 0.28,
  span: 86,
  horns: 112,
  wing: { at: [694, 520, 34], size: 0.95, yaw: 0.1 },
  build,
}
