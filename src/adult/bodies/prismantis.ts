import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, curve, dim, mixC, mixV, step, thorn, unit, type Hide, type Rgb } from '../../plating.ts'
import { muscle, tailMass } from '../limbs.ts'
import { PART, type Body, type Kit, type Plan } from '../types.ts'

// Prismantis: part mantis, part jewel beetle. An upright thorax with folded
// striking arms, four stilt legs and a ringed abdomen, all in shifting color.
type Row = [number, number, number, number]
const tail: Row[] = [
  [762, 604, 0, 44],
  [826, 636, 0, 53],
  [896, 660, 0, 51],
  [962, 670, 0, 41],
  [1022, 660, 0, 28],
  [1066, 630, 0, 14],
]
// Hip, knee, ankle and toe of the walking legs.
const legs: V[][] = [
  [[722, 604, 30], [700, 516, 104], [664, 690, 140], [650, 796, 146], [626, 801, 152]],
  [[768, 616, 32], [830, 512, 116], [884, 692, 160], [906, 796, 168], [932, 801, 176]],
]
// Shoulder, elbow, wrist and the tip of the folded blade.
const raptorial: V[] = [[646, 502, 26], [640, 592, 64], [560, 516, 62], [548, 612, 54], [560, 640, 50]]

function build(kit: Kit): Body {
  const { at, near, j, palette: P, spikes, preview, age, arms } = kit
  const strike = raptorial.map((p) => mixV(raptorial[0], p, arms))
  // Color turns with the surface, as on a beetle's back.
  const sheen = (c: Rgb, n: V, p: V, k: number): Rgb => {
    const a = 2.6 * n[1] + 1.6 * n[0] + 0.5 * p[0]
    const hue: Rgb = [0.5 + 0.5 * Math.cos(a + 0.4), 0.5 + 0.5 * Math.cos(a - 1.5), 0.5 + 0.5 * Math.cos(a - 3.4)]
    const lum = 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2]
    return mixC(c, [hue[0] * lum * 1.7, hue[1] * lum * 1.7, hue[2] * lum * 1.9], k)
  }
  const J = ([x, y, z]: V, s: number, r: number) => j(x, y, z * s, r)
  function field(f: Field) {
    const shell = { part: PART.body, blend: 0.08, scale: 0.05 }
    f.chain([j(584, 408, 0, 21), j(616, 440, 0, 23), j(642, 486, 0, 31)], { part: PART.neck, blend: 0.1, scale: 0.05 })
    f.chain([j(642, 486, 0, 34), j(676, 548, 0, 41), j(728, 594, 0, 41)], { ...shell, squash: [[0, 0, 1], 1.08] })
    f.ball(j(664, 512, 0, 38), { ...shell, squash: [[0, 0, 1], 1.2] })
    f.cone(j(728, 594, 0, 30), j(768, 606, 0, 33), shell)
    tailMass(f, kit, tail, [0.05], 0.07)
    const limb = { part: PART.limb, blend: 0.04, scale: 0.05 }
    for (const s of [1, -1]) {
      for (const [hip, knee, shin, ankle, toe] of legs) {
        f.ball(J(hip, s, 19), { ...limb, blend: 0.08 })
        f.cone(J(hip, s, 14), J(mixV(hip, knee, 0.6), s, 11), limb)
        f.cone(J(mixV(hip, knee, 0.55), s, 11), J(knee, s, 7.5), limb)
        f.ball(J(knee, s, 9.5), limb)
        f.cone(J(knee, s, 7.5), J(mixV(knee, shin, 0.4), s, 8.4), limb)
        f.cone(J(mixV(knee, shin, 0.4), s, 8.4), J(shin, s, 5.4), limb)
        f.ball(J(shin, s, 6.8), limb)
        f.cone(J(shin, s, 5.4), J(ankle, s, 4.6), limb)
        f.cone(J(ankle, s, 5.6), J(toe, s, 3.6), { ...limb, part: PART.paw })
      }
      const [a, b, c, d1, e] = strike
      f.ball(J(a, s, 21), { ...limb, blend: 0.09 })
      f.cone(J(a, s, 14), J(b, s, 11), limb)
      f.ball(J(b, s, 13), limb)
      f.cone(J(b, s, 13), J(mixV(b, c, 0.45), s, 17), { ...limb, squash: [[0, 0, 1], 0.72] })
      f.cone(J(mixV(b, c, 0.45), s, 17), J(c, s, 9), { ...limb, squash: [[0, 0, 1], 0.72] })
      f.ball(J(c, s, 10.5), limb)
      f.cone(J(c, s, 9), J(d1, s, 5.5), limb)
      f.cone(J(d1, s, 5.5), J(e, s, 3), limb)
    }
  }
  const tone = muscle(kit, 0.8)
  const shine = (t: number): Rgb => mixC(mixC(P.deep, P.skin, 0.5), mixC(P.tip, P.glow, 0.4), t)
  return {
    field,
    coat: {
      size: () => 0,
      paint(p, n, s, q, open) {
        const { top } = tone(p, n, open, 0)
        return { top: sheen(top, n, p, 0.5), groove: P.deep }
      },
    },
    plate: { thick: 0.12, stretch: () => 1, keel: 0, lift: 0.4 },
    belly: {
      path: [at(600, 424), at(626, 456), at(650, 504), at(676, 556), at(726, 602), at(766, 612), at(826, 640), at(896, 662), at(962, 672), at(1020, 662)],
      down: [
        [-0.7, -0.7, 0],
        [-0.8, -0.6, 0],
        [-0.9, -0.45, 0],
        [-0.8, -0.6, 0],
        [-0.5, -0.86, 0],
        [-0.3, -1, 0],
        [-0.3, -1, 0],
        [-0.1, -1, 0],
        [0.1, -1, 0],
        [0.3, -1, 0],
      ],
      wide: [0.95, 0.95, 0.95, 0.95, 0.9, 0.9, 1, 1, 1, 0.95],
      bands: 26,
      chevron: 0.6,
      lift: 1,
    },
    tail: tail.map(([x, y, z]) => at(x, y, z)),
    limbs: [['fore', legs[0]], ['hind', legs[1]], ['arm', strike]],
    tip: 0.12,
    ornaments(out: Hide, f: Field) {
      carapace(out, f)
      for (const s of [1, -1]) {
        // Antennae arch over the back.
        const o = near(-46, -46, 9 * s)
        const reach = 0.5 + 0.5 * age
        const A = (x: number, y: number, z: number): V => add(o, [x * reach, y * reach, z * reach * s])
        thorn(out, [A(0.04, -0.1, -0.02), A(-0.14, 0.36, 0.14), A(-0.06, 0.9, 0.34), A(0.4, 1.34, 0.56), A(1.04, 1.4, 0.74)], [0.032, 0.026, 0.02, 0.014, 0.006], shine, {
          steps: preview ? 16 : 40,
          sides: 6,
          rings: 26,
          ringDepth: 0.3,
          finish: 'slick',
          anchor: o,
        })
        // Teeth along both edges of the striking arm.
        const [, b, c, d1] = strike
        for (let i = 0; i < 7; i++) {
          const t = 0.14 + i * 0.12
          const p = f.settle(at(...(mixV(b, c, t) as V)))
          const q = add(p, [-0.13, -0.1, 0.02 * s])
          const L = (0.12 + 0.08 * Math.sin(i * 2.1) ** 2) * spikes
          const root = f.settle(q)
          thorn(out, [add(root, [0.03, 0.02, 0]), add(root, [-L * 0.55, -L * 0.5, 0]), add(root, [-L * 0.8, -L * 1.1, 0])], [0.034, 0.024, 0], shine, { steps: 5, sides: 6 })
          if (i > 4) continue
          const m = f.settle(at(...(mixV(c, d1, 0.16 + i * 0.17) as V)))
          thorn(out, [m, add(m, [L * 0.4, -L * 0.1, 0]), add(m, [L * 0.75, -L * 0.45, 0])], [0.026, 0.018, 0], shine, { steps: 5, sides: 6 })
        }
        for (const [hip, knee, shin, , toe] of legs) {
          for (let i = 0; i < 4; i++) {
            const p = f.settle(at(...(mixV(knee, shin, 0.2 + 0.18 * i).map((v, k) => (k === 2 ? v * s : v)) as V)))
            const back = Math.sign(knee[0] - hip[0]) || 1
            const L = 0.15 * spikes
            thorn(out, [p, add(p, [back * L * 0.5, -L * 0.3, 0.04 * s]), add(p, [back * L, -L * 0.9, 0.06 * s])], [0.028, 0.02, 0], shine, { steps: 5, sides: 6 })
          }
          const e = at(toe[0], toe[1], toe[2] * s)
          const dir = Math.sign(toe[0] - 780)
          for (const z of [-1, 1])
            thorn(out, [e, add(e, [dir * 0.1, 0.03, 0.06 * z]), add(e, [dir * 0.2, -0.02, 0.1 * z])], [0.034, 0.026, 0], (t) => mixC(P.claw, P.tip, t * 0.4), { steps: 6, sides: 6 })
        }
      }
    },
    still: { yaw: 0.12, pitch: 0.02, roll: 0 },
  }
  // Overlapping rings of shell from the thorax to the tail.
  function carapace(out: Hide, f: Field) {
    const line = curve([at(626, 436), at(664, 500), at(704, 556), at(762, 596), at(826, 630), at(896, 656), at(962, 668), at(1020, 658), at(1058, 636)])
    const n = 15,
      A = preview ? 12 : 26,
      U = preview ? 4 : 7
    for (let i = n - 1; i >= 0; i--) {
      const pos: number[] = [],
        idx: number[] = [],
        col: Rgb[] = []
      for (let r = 0; r <= U; r++)
        for (let a = 0; a <= A; a++) {
          const u = r / U,
            v = (2 * a) / A - 1
          const t = Math.min(0.995, (i + u * 1.32 + 0.16 * u * (1 - v * v)) / (n + 0.4))
          const o = line.getPointAt(t).toArray() as V,
            flow = line.getTangentAt(t).toArray() as V
          const up = unit(add([0.25, 1, 0], flow, -(0.25 * flow[0] + flow[1])))
          const angle = v * 1.95
          const p = f.cast(o, add(mixV([0, 0, 0], up, Math.cos(angle)), [0, 0, 1], Math.sin(angle)))
          const nrm = f.normal(...p)
          const rim = Math.abs(v) > 0.97 || (r === 0 && i > 0) ? 0 : 1
          const lift = rim * (0.02 + 0.07 * u ** 1.5 + 0.03 * Math.exp(-((v / 0.08) ** 2)))
          pos.push(...add(p, nrm, lift))
          const band = mixC(mixC(P.deep, P.skin, 0.35 + 0.65 * u), P.tip, 0.55 * step(u, 0.82, 1))
          col.push(dim(sheen(band, nrm, p, 0.62), f.open(p, nrm) * (0.62 + 0.45 * u)))
          const q = r * (A + 1) + a
          if (r && a) idx.push(q - A - 2, q - A - 1, q, q - A - 2, q, q - 1)
        }
      out.put('slick', pos, idx, (k) => col[k])
    }
  }
}
export const prismantis: Plan = {
  k: 0.0104,
  x0: 790,
  ground: 805,
  nape: [580, 406],
  chest: [668, 536],
  girth: 0.25,
  hue: 0,
  span: 118,
  horns: 65,
  skin: 'slick',
  wing: { at: [712, 548, 24], size: 1.05, yaw: 0.1 },
  build,
}
