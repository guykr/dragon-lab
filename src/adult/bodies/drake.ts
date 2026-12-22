import type { Field } from '../../field.ts'
import { mixC, step, type Hide } from '../../plating.ts'
import { claws, forejoints, hindjoints, foreleg, hindleg, muscle, tailMass, type Foreleg, type Hindleg } from '../limbs.ts'
import { PART, type Body, type Kit, type Plan } from '../types.ts'

// Drake: the classic silhouette. A high arched neck, a deep chest over a tucked
// waist, long legs and a tail that lifts at the end.
const fore: Foreleg = {
  blade: [720, 548, 38],
  shoulder: [702, 594, 60],
  elbow: [722, 672, 67],
  wrist: [692, 754, 70],
  ball: [670, 789, 71],
  bulk: 0.86,
  plates: 0.125,
  guard: 0.08,
  paw: { size: 0.88 },
}
const hind: Hindleg = {
  hip: [856, 592, 34],
  thigh: [838, 648, 52],
  knee: [822, 686, 62],
  hock: [886, 730, 68],
  ankle: [870, 778, 72],
  ball: [844, 791, 74],
  bulk: 0.98,
  plates: 0.105,
  paw: { size: 0.78 },
}
function build(kit: Kit): Body {
  const { at, near, j, palette: P, spike, spikes } = kit
  const tail: [number, number, number, number][] = [
    [872, 600, 0, 37],
    [934, 640, 0, 28],
    [996, 692, 14, 21],
    [1056, 734, 44, 15],
    [1116, 746, 92, 11],
    [1168, 726, 142, 7.5],
    [1202, 690, 178, 4],
  ]
  function field(f: Field) {
    const neck = { part: PART.neck, blend: 0.16, scale: 0.088 }
    const trunk = { part: PART.body, blend: 0.2, scale: 0.078 }
    f.chain([j(566, 400, 0, 28), j(596, 440, 0, 31), j(634, 486, 0, 37), j(684, 556, 0, 48)], neck)
    f.chain([j(700, 596, 0, 57), j(772, 598, 0, 50), j(852, 594, 0, 42)], { ...trunk, squash: [[0, 0, 1], 1.02] })
    f.ball(j(676, 604, 0, 44), { ...trunk, flow: [0.5, -0.8, 0] })
    f.ball(j(718, 562, 0, 36), { ...trunk, squash: [[0, 0, 1], 1.25] })
    tailMass(f, kit, tail, [0.1, 0.095, 0.085, 0.072, 0.066, 0.05])
    for (const s of [1, -1]) {
      f.cone(j(612, 462, 14 * s, 20), j(684, 566, 36 * s, 26), { ...neck, blend: 0.1 })
      f.cone(j(668, 590, 26 * s, 28), j(704, 636, 40 * s, 22), { ...trunk, blend: 0.1, flow: [0.7, -0.6, 0] })
      foreleg(f, kit, s, fore)
      hindleg(f, kit, s, hind)
    }
  }
  const tone = muscle(kit)
  return {
    field,
    coat: {
      size: (p, n, s) => (s.scale < 0.062 ? 0 : s.scale),
      paint(p, n, s, q, open) {
        const { top } = tone(p, n, open, step(n[1], 0.2, 1))
        return { top, groove: mixC(P.deep, top, 0.22), edge: mixC(top, P.tip, 0.36) }
      },
    },
    plate: {
      thick: 0.2,
      stretch: (s) => (s.part === PART.neck ? 0.85 : s.part === PART.tail ? 0.75 : 1.12),
      keel: 0.18,
      lift: 0.6,
    },
    belly: {
      path: [at(576, 420), at(606, 462), at(648, 520), at(676, 582), at(720, 606), at(790, 606), at(850, 602), at(900, 622), at(960, 664, 6), at(1026, 716, 28), at(1086, 742, 66)],
      down: [
        [-0.7, -0.7, 0],
        [-0.78, -0.6, 0],
        [-0.86, -0.5, 0],
        [-0.85, -0.5, 0],
        [-0.2, -1, 0],
        [0, -1, 0],
        [0.05, -1, 0],
        [-0.3, -0.95, 0],
        [-0.55, -0.84, 0],
        [-0.45, -0.9, 0],
        [-0.1, -1, 0],
      ],
      wide: [0.9, 0.9, 0.9, 0.84, 0.76, 0.74, 0.8, 0.9, 0.95, 0.95, 0.9],
      bands: 40,
      chevron: 2.6,
      lift: 0.7,
    },
    spine: {
      path: [near(4, -8), at(600, 432), at(644, 484), at(700, 550), at(778, 584), at(852, 582), at(934, 636), at(996, 690, 14), at(1056, 733, 44), at(1116, 746, 92), at(1168, 726, 142)],
      count: 26,
      size: (t) => {
        const w = 0.22 * (1 - step(t, 0.55, 1)) + 0.05
        return { width: 0.62 * w, length: 0.3 - 0.13 * t, height: 0.045 }
      },
      blade: (t) => {
        const wings = Math.exp(-(((t - 0.36) / 0.07) ** 2))
        const r = (1 - 0.6 * step(t, 0.55, 1)) * (1 - 0.65 * wings) * spikes
        return { length: 0.34 * r, height: 0.32 * r, width: 0.11 * r }
      },
      flanks: [
        { angle: 0.6, from: 0.03, to: 0.28, count: 9, size: 0.14, rise: 0.34 },
        { angle: 0.8, from: 0.46, to: 0.9, count: 14, size: 0.14, rise: 0.3 },
      ],
    },
    tail: tail.map(([x, y, z]) => at(x, y, z)),
    limbs: [['fore', forejoints(fore)], ['hind', hindjoints(hind)]],
    tip: 0.075,
    ornaments(out: Hide, f: Field) {
      for (const s of [1, -1]) {
        for (let i = 0; i < 4; i++)
          spike(out, f, at(738 - 9 * i, 668 + 14 * i, 76 * s), [0.9, 0.4 - 0.08 * i, 0.25 * s], (0.3 - 0.05 * i) * spikes, 0.06, [0, 0.45, 0])
        for (let i = 0; i < 3; i++)
          spike(out, f, at(892 - 5 * i, 716 + 15 * i, 70 * s), [1, 0.4, 0.1 * s], (0.18 - 0.03 * i) * spikes, 0.045)
        claws(out, kit, s, fore.ball, fore.paw)
        claws(out, kit, s, hind.ball, hind.paw)
      }
    },
    still: { yaw: 0.1, pitch: 0.02, roll: 0 },
  }
}
export const drake: Plan = {
  k: 0.01,
  x0: 780,
  ground: 805,
  nape: [562, 398],
  chest: [690, 580],
  girth: 0.28,
  span: 105,
  horns: 102,
  wing: { at: [738, 552, 38], size: 1 },
  build,
}
