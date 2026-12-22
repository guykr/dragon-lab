import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, dim, mixC, mixV, ridge, step, thorn, type Hide, type Rgb } from '../../plating.ts'
import { muscle, tailMass } from '../limbs.ts'
import { PART, type Body, type Kit, type Plan } from '../types.ts'
import { fan } from '../webs.ts'

// Leviathan: hauled ashore on four broad flippers, sail raised, with lights
// from the deep along its flanks.
const fore: V[] = [[716, 660, 62], [676, 718, 124], [652, 766, 176], [672, 786, 232], [726, 792, 272]]
const hind: V[] = [[898, 710, 54], [908, 754, 104], [930, 784, 150], [972, 796, 188]]

function build(kit: Kit): Body {
  const { at, near, j, palette: P, trim, age, preview, arms } = kit
  // Flippers reach outward along the ground.
  const [front, rear] = [fore, hind].map((row) =>
    row.map(([x, y, z]): V => [row[0][0] + (x - row[0][0]) * arms, y, row[0][2] + (z - row[0][2]) * arms]),
  )
  const tail: [number, number, number, number][] = [
    [940, 704, 0, 50],
    [1012, 738, 0, 37],
    [1080, 760, -22, 27],
    [1144, 762, -64, 19],
    [1196, 744, -112, 12],
    [1228, 712, -150, 7],
  ]
  const back = [at(640, 470), at(676, 548), at(736, 602), at(810, 618), at(886, 646), at(950, 686), at(1016, 726), at(1082, 754, -22), at(1144, 758, -64)]
  function field(f: Field) {
    const trunk = { part: PART.body, blend: 0.2, scale: 0.08 }
    f.chain([j(560, 424, 0, 28), j(606, 444, 0, 32), j(642, 496, 0, 39), j(674, 566, 0, 50)], { part: PART.neck, blend: 0.16, scale: 0.082 })
    f.chain([j(700, 634, 0, 66), j(776, 676, 0, 74), j(862, 692, 0, 70), j(936, 706, 0, 52)], { ...trunk, squash: [[0, 0, 1], 1.18], flow: [1, -0.1, 0] })
    f.ball(j(686, 624, 0, 54), { ...trunk, flow: [0.4, -0.9, 0] })
    tailMass(f, kit, tail, [0.095, 0.09, 0.08, 0.07, 0.055])
    // Flippers: a round shoulder flattening into a long swept blade.
    for (const s of [1, -1])
      for (const [row, radii] of [
        [front, [38, 34, 40, 36, 12]],
        [rear, [34, 30, 30, 12]],
      ] as [V[], number[]][])
        for (let i = 1; i < row.length; i++) {
          const [a, b] = [row[i - 1], row[i]]
          f.cone(j(a[0], a[1], a[2] * s, radii[i - 1]), j(b[0], b[1], b[2] * s, radii[i]), {
            part: i < 2 ? PART.limb : PART.paw,
            blend: 0.1,
            scale: i < 3 ? 0.075 : 0.05,
            squash: i < 2 ? [[0, 1, 0], 0.85] : [[0.1, 0.95, 0.28 * s], 0.42],
          })
        }
  }
  const tone = muscle(kit)
  // Rows of living lights.
  const lamps = [at(630, 500), at(668, 588), at(722, 652), at(800, 664), at(880, 672), at(950, 698), at(1020, 734)]
  const web = (u: number, v: number): Rgb => {
    const pale = mixC(mixC(trim.deep, trim.web, 0.6), mixC(trim.web, trim.tip, 0.5), step(v, 0, 0.8))
    return mixC(pale, trim.glow, 0.5 * step(v, 0.7, 1) * Math.sin(Math.PI * u))
  }
  return {
    field,
    coat: {
      size: (p, n, s) => (s.scale < 0.062 ? 0 : s.scale),
      paint(p, n, s, q, open) {
        const { top } = tone(p, n, open, 0.6 * step(n[1], 0, 0.9))
        const skin = mixC(top, P.belly, 0.35 * step(-n[1], 0.1, 0.8))
        return { top: skin, groove: mixC(dim(P.deep, 0.8), skin, 0.2), edge: mixC(skin, P.tip, 0.42) }
      },
    },
    plate: { thick: 0.15, stretch: (s) => (s.part === PART.neck ? 0.95 : 1.1), keel: 0.08, lift: 0.55 },
    belly: {
      path: [at(576, 442), at(612, 470), at(646, 520), at(672, 580), at(690, 640), at(740, 680), at(810, 700), at(890, 708), at(960, 718), at(1030, 746), at(1090, 762, -28)],
      down: [
        [-0.6, -0.8, 0],
        [-0.75, -0.65, 0],
        [-0.88, -0.45, 0],
        [-0.95, -0.3, 0],
        [-0.9, -0.45, 0],
        [-0.5, -0.86, 0],
        [-0.1, -1, 0],
        [0, -1, 0],
        [-0.1, -1, 0],
        [-0.2, -1, 0],
        [0, -1, 0],
      ],
      wide: [0.95, 0.95, 0.95, 0.92, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.85],
      bands: 38,
      chevron: 2,
      lift: 0.9,
    },
    tail: tail.map(([x, y, z]) => at(x, y, z)),
    tip: 0.1,
    ornaments(out: Hide, f: Field) {
      // The hatchling's lure, grown long.
      const root = f.settle(near(-44, -40))
      const reach = 0.5 + 0.5 * age
      const L = (x: number, y: number): V => add(root, [x * reach, y * reach, 0])
      thorn(out, [L(0.03, -0.06), L(-0.04, 0.34), L(-0.3, 0.74), L(-0.72, 0.78), L(-0.94, 0.5)], [0.05, 0.036, 0.026, 0.018, 0.014], (t) => mixC(mixC(P.deep, P.skin, 0.6), P.tip, t), { steps: preview ? 14 : 34, sides: 7, finish: 'slick', anchor: root })
      const bulb = 0.075 * (0.7 + 0.3 * age)
      thorn(out, [L(-0.93, 0.53), add(L(-0.95, 0.46), [0, -bulb, 0]), add(L(-0.96, 0.44), [0, -bulb * 2.6, 0])], [bulb * 0.3, bulb, bulb * 0.8, 0], () => mixC(P.glow, [1.3, 1.45, 1.45], 0.45), { steps: 10, sides: 12, finish: 'light', anchor: root })
      // The sail: tall over the shoulders, low on the neck and tail.
      const frame = ridge([near(12, -4), ...back])
      const n = 17
      const rays = Array.from({ length: n }, (_, i) => {
        const t = 0.05 + (0.87 * i) / (n - 1)
        const { o, flow, up } = frame(t)
        const p = add(f.cast(o, up), up, -0.04)
        const H = (0.3 + 1.12 * Math.exp(-(((t - 0.42) / 0.19) ** 2)) + 0.22 * Math.exp(-(((t - 0.08) / 0.07) ** 2))) * (0.35 + 0.65 * age)
        const dir = add(up, flow, 0.42 + 0.35 * t)
        return [p, add(p, dir, H * 0.52), add(add(p, dir, H), flow, H * 0.16)] as V[]
      })
      rays.forEach((r) => thorn(out, r, [0.055, 0.036, 0], (t) => mixC(mixC(P.deep, P.skin, 0.5), trim.tip, t), { steps: 10, sides: 7, finish: 'slick' }))
      // Each panel follows its own stretch of spine.
      for (let i = 1; i < n; i++) fan(out, [rays[i - 1], rays[i]], [0, 0, 0.02], web, { scallop: 0.2, preview, anchor: mixV(rays[i - 1][0], rays[i][0], 0.5) })
      for (const s of [1, -1]) {
        for (const [row, fingers, reach] of [
          [front, 6, 0.95],
          [rear, 5, 0.7],
        ] as [V[], number, number][]) {
          // Webbed trailing edge with a claw on each finger.
          const spread = Array.from({ length: fingers }, (_, i) => {
            const t = i / (fingers - 1)
            const k = 1 + t * (row.length - 2)
            const a = Math.min(row.length - 2, Math.floor(k))
            const [x, y, z] = mixV(row[a], row[a + 1], k - a)
            const o = at(x, y, z * s)
            const L = reach * (0.2 + Math.sin(Math.PI * (0.2 + 0.74 * t))) * (0.6 + 0.4 * age)
            const dir: V = [0.95 - 0.35 * t, 0, (0.1 + 0.75 * t) * s]
            const flat = (p: V): V => [p[0], Math.max(0.03, p[1]), p[2]]
            return [o, flat(add(add(o, dir, L * 0.55), [0, 1, 0], -0.14 * (1 - t))), flat(add(add(o, dir, L * 1.08), [0, 1, 0], -0.4 * (1 - t)))] as V[]
          })
          spread.forEach((r) => thorn(out, r, [0.055, 0.038, 0], (t) => mixC(mixC(P.deep, P.skin, 0.7), P.tip, t * 0.8), { steps: 9, sides: 7, finish: 'slick' }))
          fan(out, spread, [0, 0.02, 0], web, { scallop: 0.2, preview })
        }
        // Lights sit in dark cups.
        const line = ridge(lamps)
        const m = preview ? 9 : 17
        for (let i = 0; i < m; i++) {
          const t = 0.02 + (0.96 * i) / (m - 1)
          const { o, ray } = line(t)
          const p = f.cast(o, ray(1.42 * s)),
            nrm = f.normal(...p)
          const r = (0.034 + 0.022 * Math.sin(i * 2.3) ** 2) * (1 - 0.4 * t)
          thorn(out, [add(p, nrm, -0.04), add(p, nrm, 0.03), add(p, nrm, 0.045)], [r * 1.7, r * 1.6, r * 1.2], () => dim(P.deep, 0.5), { sides: 10, steps: 3, finish: 'slick', anchor: p })
          thorn(out, [p, add(p, nrm, 0.045), add(p, nrm, 0.045 + r * 0.7)], [r * 1.05, r, 0], () => mixC(P.glow, [1.3, 1.4, 1.4], 0.4), { sides: 10, steps: 5, finish: 'light', anchor: p })
        }
      }
    },
    still: { yaw: 0.1, pitch: 0.02, roll: 0 },
  }
}
export const leviathan: Plan = {
  k: 0.01,
  x0: 830,
  ground: 805,
  nape: [556, 422],
  chest: [690, 606],
  girth: 0.28,
  hue: 8,
  span: 100,
  horns: 84,
  skin: 'slick',
  fins: true,
  wing: { at: [748, 598, 48], size: 0.95 },
  build,
}
