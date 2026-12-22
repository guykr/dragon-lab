import type { Field } from '../../field.ts'
import { dim, mixC, step, type Hide } from '../../plating.ts'
import { claws, hindjoints, hindleg, muscle, tailMass, type Hindleg } from '../limbs.ts'
import { PART, type Body, type Kit, type Plan } from '../types.ts'

// Wyvern: two strong legs under a body balanced like a bird of prey. Its wings
// are its arms, so they are larger than anyone else's.
const leg: Hindleg = {
  hip: [806, 588, 38],
  thigh: [786, 648, 60],
  knee: [764, 688, 72],
  hock: [830, 738, 78],
  ankle: [806, 780, 82],
  ball: [768, 792, 84],
  bulk: 1.2,
  plates: 0.115,
  paw: { size: 1.08, toes: 3, reach: 1.15, splay: 1.25 },
}
function build(kit: Kit): Body {
  const { at, near, j, palette: P, spike, spikes, age } = kit
  const tail: [number, number, number, number][] = [
    [866, 600, 0, 34],
    [936, 622, 0, 25],
    [1010, 650, -16, 18],
    [1084, 664, -52, 13],
    [1152, 652, -104, 9],
    [1204, 618, -156, 5],
  ]
  function field(f: Field) {
    const neck = { part: PART.neck, blend: 0.15, scale: 0.085 }
    const trunk = { part: PART.body, blend: 0.2, scale: 0.08 }
    f.chain([j(560, 422, 0, 27), j(600, 448, 0, 29), j(642, 492, 0, 35), j(696, 544, 0, 46)], neck)
    f.chain([j(706, 556, 0, 54), j(772, 580, 0, 48), j(850, 596, 0, 38)], trunk)
    f.ball(j(690, 580, 0, 42), { ...trunk, flow: [0.6, -0.7, 0] })
    f.ball(j(728, 530, 0, 38), { ...trunk, squash: [[0, 0, 1], 1.4] })
    tailMass(f, kit, tail, [0.1, 0.09, 0.08, 0.07, 0.055])
    for (const s of [1, -1]) {
      // Flight muscle over the shoulder.
      f.cone(j(690, 566, 34 * s, 32), j(742, 530, 48 * s, 28), { ...trunk, blend: 0.09, scale: 0.12, flow: [1, 0.4, 0] })
      f.cone(j(688, 590, 26 * s, 28), j(760, 612, 28 * s, 24), { ...trunk, blend: 0.1 })
      hindleg(f, kit, s, leg)
    }
  }
  const tone = muscle(kit)
  return {
    field,
    coat: {
      size: (p, n, s) => (s.scale < 0.062 ? 0 : s.scale),
      paint(p, n, s, q, open) {
        const { top, v } = tone(p, n, open, step(n[1], 0.1, 0.95))
        // Smoked shoulders and thighs.
        const soot = step(s.scale, 0.095, 0.125) * (0.25 + 0.4 * v) * age
        return { top: mixC(top, dim(P.deep, 0.8), soot), groove: mixC(dim(P.deep, 0.8), top, 0.15), edge: mixC(top, P.tip, 0.36) }
      },
    },
    plate: {
      thick: 0.22,
      stretch: (s) => (s.part === PART.neck ? 0.8 : s.part === PART.tail ? 0.7 : 1.2),
      keel: 0.24,
      lift: 0.65,
    },
    belly: {
      path: [at(574, 438), at(612, 470), at(656, 520), at(690, 566), at(730, 580), at(790, 592), at(846, 600), at(910, 616), at(976, 640, -8), at(1050, 660, -34)],
      down: [
        [-0.6, -0.8, 0],
        [-0.66, -0.75, 0],
        [-0.74, -0.66, 0],
        [-0.7, -0.72, 0],
        [-0.25, -1, 0],
        [-0.1, -1, 0],
        [0, -1, 0],
        [-0.2, -1, 0],
        [-0.2, -1, 0],
        [-0.1, -1, 0],
      ],
      wide: [0.9, 0.9, 0.88, 0.82, 0.78, 0.76, 0.8, 0.9, 0.9, 0.85],
      bands: 36,
      chevron: 2.6,
      lift: 0.7,
    },
    spine: {
      path: [near(4, -6), at(606, 440), at(652, 484), at(714, 528), at(780, 560), at(856, 584), at(936, 618), at(1010, 648, -16), at(1084, 662, -52), at(1152, 650, -104)],
      count: 24,
      size: (t) => {
        const w = 0.22 * (1 - step(t, 0.5, 1)) + 0.05
        return { width: 0.6 * w, length: 0.3 - 0.13 * t, height: 0.045 }
      },
      blade: (t) => {
        const wings = Math.exp(-(((t - 0.36) / 0.08) ** 2))
        const r = (1 - 0.55 * step(t, 0.5, 1)) * (1 - 0.6 * wings) * spikes
        return { length: 0.42 * r, height: 0.38 * r, width: 0.12 * r }
      },
      flanks: [
        { angle: 0.62, from: 0.03, to: 0.3, count: 9, size: 0.15 },
        { angle: 0.9, from: 0.48, to: 0.92, count: 13, size: 0.15, rise: 0.34 },
      ],
    },
    tail: tail.map(([x, y, z]) => at(x, y, z)),
    limbs: [['hind', hindjoints(leg)]],
    tip: 0.085,
    ornaments(out: Hide, f: Field) {
      for (const s of [1, -1]) {
        for (let i = 0; i < 4; i++)
          spike(out, f, at(838 - 7 * i, 716 + 14 * i, 80 * s), [1, 0.45 - 0.08 * i, 0.15 * s], (0.28 - 0.05 * i) * spikes, 0.055, [0, 0.4, 0])
        for (let i = 0; i < 3; i++)
          spike(out, f, at(752 - 6 * i, 634 + 20 * i, (92 - 3 * i) * s), [-0.35, 0.1, 0.9 * s], (0.2 - 0.03 * i) * spikes, 0.06, [0.6, 0, 0])
        claws(out, kit, s, leg.ball, leg.paw, 1.25)
      }
    },
    still: { yaw: 0.1, pitch: 0.04, roll: 0 },
  }
}
export const wyvern: Plan = {
  k: 0.01,
  x0: 790,
  ground: 805,
  nape: [556, 420],
  chest: [696, 558],
  girth: 0.27,
  span: 112,
  horns: 105,
  wing: { at: [728, 530, 44], size: 1.22, yaw: 0.12 },
  build,
}
