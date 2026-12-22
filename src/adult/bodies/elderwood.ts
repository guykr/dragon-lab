import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, dim, mixC, mixV, step, thorn, unit, vane, type Hide, type Rgb } from '../../plating.ts'
import { claws, forejoints, hindjoints, foreleg, hindleg, muscle, tailMass, type Foreleg, type Hindleg } from '../limbs.ts'
import { mane } from '../mane.ts'
import { hex } from '../tones.ts'
import { PART, type Body, type Kit, type Plan } from '../types.ts'
import { blossom } from '../webs.ts'

// Elderwood: an old forest on the move. Bark for hide, roots for feet, moss
// down the neck, and a small grove on its back.
const fore: Foreleg = {
  blade: [718, 560, 44],
  shoulder: [702, 612, 74],
  elbow: [724, 684, 82],
  wrist: [694, 758, 85],
  ball: [670, 788, 86],
  bulk: 1,
  plates: 0.13,
  guard: 0.1,
  paw: { size: 1.02, reach: 1.1, splay: 1.2 },
}
const hind: Hindleg = {
  hip: [880, 610, 42],
  thigh: [862, 664, 64],
  knee: [844, 700, 74],
  hock: [902, 740, 80],
  ankle: [888, 780, 84],
  ball: [860, 790, 86],
  bulk: 1.06,
  plates: 0.12,
  paw: { size: 0.9, reach: 1.1, splay: 1.2 },
}
function build(kit: Kit): Body {
  const { at, near, j, age, rng, preview, palette: P, spikes, d } = kit
  const tail: [number, number, number, number][] = [
    [912, 624, 0, 42],
    [976, 668, 0, 31],
    [1036, 716, -20, 23],
    [1094, 744, -58, 16],
    [1144, 744, -106, 11],
    [1180, 722, -146, 7],
  ]
  const bark = mixC(hex('6b5138'), P.horn, 0.35),
    dark = mixC(hex('2e2219'), P.deep, 0.25)
  const moss = d.element === 0 ? P.skin : mixC(P.skin, hex('5f7a3a'), 0.35)
  function field(f: Field) {
    const trunk = { part: PART.body, blend: 0.2, scale: 0.12 }
    f.chain([j(578, 440, 0, 30), j(616, 470, 0, 36), j(658, 528, 0, 46), j(692, 580, 0, 54)], { part: PART.neck, blend: 0.16, scale: 0.1 })
    f.chain([j(704, 608, 0, 62), j(784, 602, 0, 62), j(870, 612, 0, 50)], { ...trunk, squash: [[0, 0, 1], 1.12], flow: [1, 0, 0] })
    f.ball(j(674, 614, 0, 46), { ...trunk, flow: [0.4, -0.9, 0] })
    f.ball(j(784, 566, 0, 46), { ...trunk, blend: 0.24, squash: [[0, 0, 1], 1.3], flow: [1, 0, 0] })
    tailMass(f, kit, tail, [0.11, 0.1, 0.09, 0.075, 0.06])
    for (const s of [1, -1]) {
      foreleg(f, kit, s, fore)
      hindleg(f, kit, s, hind)
      // Roots wind over the shoulder and ribs.
      const root = { part: PART.body, blend: 0.05, scale: 0.05 }
      f.chain([j(640, 520, 40 * s, 7), j(690, 560, 58 * s, 10), j(756, 588, 72 * s, 10), j(830, 590, 62 * s, 8), j(900, 622, 42 * s, 5)], root)
      f.chain([j(700, 580, 66 * s, 8), j(716, 640, 98 * s, 8), j(702, 700, 104 * s, 6)], { ...root, part: PART.limb })
    }
  }
  const tone = muscle(kit, 0.5)
  return {
    field,
    coat: {
      size: (p, n, s) => (s.scale < 0.062 ? 0 : s.scale),
      paint(p, n, s, q, open) {
        const { top, lit, v } = tone(p, n, open, 0.5 * step(n[1], 0.2, 1))
        // Bark over most of the body, moss wherever rain would settle.
        const wood = mixC(dark, mixC(bark, hex('a08a68'), 0.35 * v), lit)
        const damp = step(n[1] + 0.5 * Math.sin(p[0] * 3.1 + 2 * Math.sin(p[2] * 2.7)) + 0.3 * v, 0.35, 0.95)
        const skin = mixC(mixC(wood, top, 0.22), mixC(moss, P.warm, 0.3 * v), 0.8 * damp * lit)
        return { top: skin, groove: dim(dark, 0.75), edge: mixC(skin, mixC(P.tip, bark, 0.5), 0.35) }
      },
    },
    plate: { thick: 0.26, stretch: (s) => (s.part === PART.limb ? 2.1 : 1.8), keel: 0.3, lift: 0.35 },
    belly: {
      path: [at(592, 460), at(630, 500), at(664, 556), at(690, 612), at(740, 624), at(810, 624), at(880, 628), at(930, 644), at(986, 684)],
      down: [
        [-0.7, -0.7, 0],
        [-0.8, -0.6, 0],
        [-0.86, -0.5, 0],
        [-0.75, -0.66, 0],
        [-0.15, -1, 0],
        [0, -1, 0],
        [0, -1, 0],
        [-0.3, -1, 0],
        [-0.5, -0.86, 0],
      ],
      wide: [0.85, 0.85, 0.82, 0.8, 0.76, 0.76, 0.8, 0.85, 0.85],
      bands: 26,
      chevron: 2.2,
      lift: 0.8,
    },
    tail: tail.map(([x, y, z]) => at(x, y, z)),
    limbs: [['fore', forejoints(fore)], ['hind', hindjoints(hind)]],
    tip: 0.095,
    ornaments(out: Hide, f: Field) {
      const grass = (t: number, x: number, q: number): Rgb => {
        const g = mixC(moss, P.tip, 0.1 + 0.45 * q)
        return dim(mixC(dim(g, 0.42), g, step(t, 0, 0.8)), 0.94 + 0.1 * x)
      }
      const neck = [near(6, -4), at(620, 452), at(668, 512), at(712, 552)]
      mane(out, f, kit, { path: neck, kind: 'fur', count: 210, spread: 1.05, length: (t) => 0.46 - 0.1 * t, width: 0.085, lift: 0.5, curl: [0.05, -0.32, 0], color: grass })
      mane(out, f, kit, { path: [at(716, 550), at(784, 536), at(860, 566), at(920, 612), at(980, 660), at(1036, 706, -20)], kind: 'fur', count: 190, spread: 1.15, length: () => 0.24, width: 0.13, lift: 1, color: grass })
      mane(out, f, kit, { path: [at(716, 550), at(784, 536), at(860, 566), at(920, 612), at(1030, 700, -18), at(1120, 742, -80)], kind: 'leaf', count: 64, spread: 1.1, length: () => 0.3, width: 0.28, lift: 1, curl: [0, -0.2, 0], color: grass })
      // The grove.
      for (const [x, z, h] of [
        [752, 20, 0.86],
        [800, -26, 1.12],
        [846, 22, 0.8],
        [886, -12, 0.58],
      ])
        tree(out, f, at(x, 600, z), h * (0.25 + 0.75 * age))
      for (const [x, z, h] of [
        [726, -40, 0.2],
        [738, -52, 0.14],
        [776, 58, 0.22],
        [790, 66, 0.15],
        [828, -62, 0.2],
        [872, 50, 0.19],
        [884, 44, 0.12],
        [944, 12, 0.16],
        [1000, -8, 0.13],
      ])
        mushroom(out, f, at(x, 640, z), h * (0.4 + 0.6 * age))
      const flowers = preview ? 5 : 13
      for (let i = 0; i < flowers; i++) {
        const o = at(720 + 240 * rng(), 640, (rng() * 2 - 1) * 52)
        const p = f.cast(o, unit([0, 1, o[2] * 0.8])),
          n = f.normal(...p)
        blossom(out, kit, add(p, n, 0.1), n, 0.1 + 0.04 * rng(), P.glow, p)
      }
      for (const s of [1, -1]) {
        // Rootlets trail from the elbow, hock and brow of the shoulder.
        for (let i = 0; i < 5; i++) {
          const p = f.settle(at(740 - 9 * i, 676 + 15 * i, (92 - i) * s))
          const L = (0.34 - 0.04 * i) * spikes
          thorn(out, [add(p, [-0.05, 0, 0]), add(p, [L * 0.6, -0.02, 0.05 * s]), add(p, [L, -L * 0.55, 0.12 * s])], [0.05, 0.03, 0], (t) => mixC(dark, bark, t), { steps: 9, sides: 6, rings: 5, anchor: p })
        }
        claws(out, kit, s, fore.ball, fore.paw, 0.9)
        claws(out, kit, s, hind.ball, hind.paw, 0.9)
      }
    },
    still: { yaw: 0.1, pitch: 0.03, roll: 0 },
  }
  function tree(out: Hide, f: Field, from: V, H: number) {
    const p = f.cast(from, [0, 1, 0])
    const lean = (rng() - 0.3) * 0.4
    const wood = (t: number): Rgb => mixC(dark, mixC(bark, hex('a08a68'), 0.3), 0.25 + 0.75 * t)
    const top: V = add(p, [lean * H, H, (rng() - 0.5) * 0.3 * H])
    const mid = add(mixV(p, top, 0.5), [0.07 * H, 0, 0.05 * H])
    thorn(out, [add(p, [-0.02, -0.1, 0]), add(p, [0, 0.06, 0]), mid, top], [0.115 * H + 0.02, 0.075 * H + 0.012, 0.055 * H, 0.03 * H], wood, { steps: 14, sides: 8, rings: 9, ringDepth: 0.1, anchor: p })
    const boughs = 6
    for (let i = 0; i < boughs; i++) {
      const a = i * 2.4 + rng(),
        t = 0.52 + (0.46 * i) / boughs
      const o = mixV(mid, top, (t - 0.5) * 2)
      const R = H * (0.52 - 0.3 * (t - 0.5)) * (0.85 + 0.3 * rng())
      const tip = add(o, [Math.cos(a) * R, 0.34 * R + 0.1 * H, Math.sin(a) * R])
      thorn(out, [o, add(mixV(o, tip, 0.55), [0, 0.06 * H, 0]), tip], [0.034 * H, 0.022 * H, 0.004], wood, { steps: 7, sides: 6, anchor: p })
      const leaves = preview ? 7 : 17
      for (let q = 0; q < leaves; q++) {
        const c = add(mixV(o, tip, 0.45 + 0.6 * rng()), [(rng() - 0.5) * 0.26 * H, (rng() - 0.35) * 0.24 * H, (rng() - 0.5) * 0.26 * H])
        const dir = unit([Math.cos(a) + (rng() - 0.5) * 1.6, 0.5 * rng() - 0.1, Math.sin(a) + (rng() - 0.5) * 1.6])
        const L = (0.17 + 0.07 * rng()) * (0.5 + 0.5 * H)
        const sun = rng()
        const green = mixC(moss, P.warm, 0.1 + 0.7 * sun)
        vane(out, c, dir, unit([-dir[2], 0.3, dir[0]]), L, L * 0.36, (t) => mixC(dim(green, 0.6), green, t), { kind: 1, seed: q % 16, rows: 4, point: 0.3, camber: 0.3, curl: [0, -0.2, 0], anchor: p })
      }
      if (i % 2) blossom(out, kit, add(tip, [0, 0.04, 0]), [0.2, 1, 0.2], 0.075, P.glow, p)
    }
  }
  function mushroom(out: Hide, f: Field, from: V, H: number) {
    const p = f.cast(from, unit([0, 1, from[2] * 0.7])),
      n = unit(add(f.normal(...p), [0, 1, 0], 0.9))
    const cream = hex('e8d9b8'),
      cap = mixC(hex('b5432a'), P.glow, d.element === 0 ? 0.15 : 0.5)
    thorn(out, [add(p, n, -0.05), add(p, n, H * 0.6), add(p, n, H)], [H * 0.2, H * 0.15, H * 0.17], (t) => dim(cream, 0.6 + 0.4 * t), { steps: 6, sides: 8, anchor: p })
    const r = H * 0.62
    thorn(out, [add(p, n, H * 0.82), add(p, n, H * 1.05), add(p, n, H * 1.32)], [r * 0.3, r * 1.04, r * 0.98, r * 0.74, 0], (t) => (t < 0.18 ? dim(cream, 0.7) : mixC(dim(cap, 0.75), cap, t)), {
      steps: 9,
      sides: 14,
      finish: 'slick',
      anchor: p,
    })
  }
}
const mixTo = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

export const elderwood: Plan = {
  k: 0.01,
  x0: 800,
  ground: 805,
  nape: [574, 438],
  chest: [696, 594],
  girth: 0.3,
  hue: -30,
  span: 89,
  horns: 88,
  wing: { at: [738, 556, 56], size: 0.98 },
  build,
}
