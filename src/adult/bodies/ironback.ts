import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, dim, mixC, ridge, step, thorn, unit, type Hide, type Rgb } from '../../plating.ts'
import { claws, forejoints, hindjoints, foreleg, hindleg, muscle, tailMass, type Foreleg, type Hindleg } from '../limbs.ts'
import { hex } from '../tones.ts'
import { PART, type Body, type Head, type Kit, type Plan } from '../types.ts'

// Ironback: a walking fortress. Low, very broad, and roofed in horn from the
// neck to the club, with great spikes along each flank.
const fore: Foreleg = {
  blade: [712, 622, 70],
  shoulder: [694, 652, 100],
  elbow: [712, 714, 114],
  wrist: [686, 766, 116],
  ball: [664, 789, 117],
  bulk: 1.08,
  plates: 0.15,
  guard: 0.11,
  paw: { size: 1.1, reach: 0.85 },
}
const hind: Hindleg = {
  hip: [878, 646, 62],
  thigh: [866, 688, 92],
  knee: [846, 714, 106],
  hock: [886, 752, 110],
  ankle: [874, 782, 113],
  ball: [848, 791, 114],
  bulk: 1.14,
  plates: 0.14,
  paw: { size: 0.95, reach: 0.85 },
}
function build(kit: Kit): Body {
  const { at, near, j, palette: P, spikes, rng, preview } = kit
  const tail: [number, number, number, number][] = [
    [918, 660, 0, 50],
    [990, 692, 6, 37],
    [1056, 716, 30, 28],
    [1118, 726, 72, 22],
    [1166, 716, 124, 18],
  ]
  function field(f: Field) {
    const trunk = { part: PART.body, blend: 0.2, scale: 0.17 }
    f.chain([j(590, 602, 0, 34), j(632, 612, 0, 42), j(690, 630, 0, 56)], { part: PART.neck, blend: 0.16, scale: 0.12, squash: [[0, 0, 1], 1.2] })
    f.chain([j(700, 640, 0, 62), j(780, 620, 0, 74), j(860, 632, 0, 68), j(920, 660, 0, 48)], {
      ...trunk,
      squash: [[0, 0, 1], 1.5],
      flow: [1, 0, 0],
    })
    f.chain([j(710, 680, 0, 48), j(790, 690, 0, 54), j(870, 682, 0, 50)], { ...trunk, scale: 0.09, squash: [[0, 0, 1], 1.4] })
    tailMass(f, kit, tail, [0.16, 0.15, 0.13, 0.12])
    for (const s of [1, -1]) {
      foreleg(f, kit, s, fore)
      hindleg(f, kit, s, hind)
    }
  }
  const tone = muscle(kit, 0.7)
  const path = [at(640, 600), at(700, 612), at(780, 606), at(860, 620), at(920, 652), at(990, 690, 6), at(1056, 714, 30), at(1118, 725, 72)]
  const iron = (t: number, a: number): Rgb =>
    dim(mixC(mixC(dim(P.deep, 0.9), P.horn, 0.45 + 0.35 * t), P.tip, 0.45 * t ** 2), 0.85 + 0.15 * Math.abs(Math.cos(a)))
  // One keeled boss of armor, or a long flank spike.
  function boss(out: Hide, p: V, n: V, back: V, r: number, h: number) {
    const o = add(p, n, -0.35 * r)
    thorn(
      out,
      [o, add(add(p, n, h * 0.45), back, h * 0.08), add(add(p, n, h), back, h * 0.5)],
      [r * 1.12, r * 1.06, r * 0.72, r * 0.34, 0],
      iron,
      { sides: 9, steps: preview ? 6 : 10, keel: 0.22, flat: 0.8, axis: [0, 0, 1], rings: h > 0.4 ? 6 : 3, ringDepth: 0.07, anchor: p },
    )
  }
  return {
    field,
    coat: {
      size: (p, n, s) => (s.scale < 0.062 ? 0 : s.scale),
      paint(p, n, s, q, open) {
        const { top, lit, v } = tone(p, n, open, 0.4 * step(n[1], 0.2, 1))
        // Upper plates are bare, weathered horn.
        const horn = step(s.scale, 0.11, 0.15) * step(n[1], -0.3, 0.4)
        const skin = mixC(top, mixC(P.deep, P.horn, 0.25 + 0.75 * lit), (0.3 + 0.25 * v) * horn)
        return { top: skin, groove: dim(P.deep, 0.6), edge: mixC(skin, P.tip, 0.4) }
      },
    },
    plate: { thick: 0.26, stretch: () => 1, keel: 0.34, lift: 0.45 },
    belly: {
      path: [at(612, 622), at(660, 648), at(720, 672), at(790, 684), at(860, 680), at(920, 676), at(980, 696, 4)],
      down: [
        [-0.5, -0.86, 0],
        [-0.5, -0.86, 0],
        [-0.2, -1, 0],
        [0, -1, 0],
        [0, -1, 0],
        [-0.1, -1, 0],
        [-0.3, -1, 0],
      ],
      wide: [0.95, 0.95, 0.95, 0.95, 0.95, 0.9, 0.8],
      bands: 18,
      chevron: 1.4,
      lift: 0.8,
    },
    spine: {
      path: [near(8, -8), ...path],
      count: 16,
      size: (t) => ({ width: 0.32 - 0.2 * step(t, 0.5, 1), length: 0.42 - 0.14 * t, height: 0.1 }),
      blade: (t) => {
        const r = (1 - 0.5 * step(t, 0.6, 1)) * spikes
        return { length: 0.32 * r, height: 0.3 * r, width: 0.16 * r }
      },
      flanks: [],
    },
    tail: tail.map(([x, y, z]) => at(x, y, z)),
    limbs: [['fore', forejoints(fore)], ['hind', hindjoints(hind)]],
    tip: 0.17,
    ornaments(out: Hide, f: Field, head: Head) {
      const frame = ridge(path)
      // The golden nose horn it hatched with, on whatever face it wears.
      const { h, hk, youth } = kit
      const [ex, ey] = head.eye.at,
        u = head.seat.u * hk * (1 - 0.36 * youth)
      const root = f.cast(h(ex - 20 - 9 * youth, ey + 8), [-0.35, 1, 0])
      const N = (x: number, y: number): V => add(root, [x * u, y * u, 0])
      thorn(out, [N(3, -7), N(-1, 9), N(-5, 25), N(-3, 42)], [11, 9.4, 5.6, 0.3].map((r) => r * u), (t, a) => dim(mixC(mixC(hex('7a4a1c'), hex('d99a3c'), step(t, 0, 0.35)), hex('f0cf8e'), step(t, 0.5, 1)), 0.88 + 0.12 * Math.abs(Math.cos(a))), {
        sides: preview ? 9 : 14,
        steps: preview ? 10 : 26,
        rings: 7,
        ringDepth: 0.06,
        keel: 0.15,
        anchor: root,
      })
      for (const s of [1, -1]) {
        for (const [angle, count, r, h, from, to] of [
          [0.5, 11, 0.17, 0.2, 0.02, 0.86],
          [0.92, 11, 0.16, 0.22, 0.06, 0.8],
          [1.36, 10, 0.17, 0.62, 0.05, 0.78],
        ])
          for (let i = 0; i < count; i++) {
            const u = i / (count - 1)
            const { o, flow, ray } = frame(from + (to - from) * u)
            const p = f.cast(o, ray(angle * s)),
              n = f.normal(...p)
            const grow = (1 - 0.5 * step(u, 0.55, 1)) * (0.92 + 0.16 * rng())
            const out1 = angle > 1.2 ? unit(add(n, [0.1, 0.16, s * 0.7])) : n
            boss(out, p, out1, flow, r * grow, h * grow * spikes)
          }
        claws(out, kit, s, fore.ball, fore.paw, 0.9)
        claws(out, kit, s, hind.ball, hind.paw, 0.9)
      }
    },
    still: { yaw: 0.1, pitch: 0.02, roll: 0 },
  }
}
export const ironback: Plan = {
  k: 0.01,
  x0: 800,
  ground: 805,
  nape: [586, 600],
  chest: [700, 636],
  girth: 0.33,
  head: 1.04,
  hue: 15,
  span: 80,
  horns: 82,
  wing: { at: [760, 560, 58], size: 0.95 },
  build,
}
