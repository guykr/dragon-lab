import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, crystal, dim, mixC, ridge, step, thorn, type Hide } from '../../plating.ts'
import { claws, forejoints, foreleg, muscle, tailMass, type Foreleg } from '../limbs.ts'
import { mane } from '../mane.ts'
import { PART, type Body, type Kit, type Plan } from '../types.ts'

// Starcoil: a celestial river dragon, afloat in one long loop with a mane that
// trails to its tail and small stars in orbit around it.
type Row = [number, number, number, number]
const front: Row[] = [
  [606, 336, 0, 27],
  [650, 368, 0, 29],
  [668, 430, 0, 32],
  [642, 500, 0, 35],
]
const middle: Row[] = [
  [642, 500, 0, 35],
  [648, 584, 20, 36],
  [718, 648, 48, 36],
  [816, 650, 52, 35],
  [896, 590, 34, 33],
  [962, 512, 10, 31],
  [1044, 488, 0, 28],
  [1112, 540, 0, 25],
]
const tail: Row[] = [
  [1112, 540, 0, 25],
  [1122, 626, 26, 21],
  [1062, 700, 62, 17],
  [972, 730, 92, 13],
  [884, 734, 108, 9],
  [816, 712, 110, 4],
]
const arm = (x: number, y: number, z: number, reach: number): Foreleg => {
  const out = (dx: number, dy: number, dz: number): V => [x + dx * reach, y + dy * reach, z + dz]
  return {
    blade: [x + 8, y - 24, z - 14],
    shoulder: [x, y, z],
    elbow: out(26, 40, 18),
    wrist: out(-14, 74, 22),
    ball: out(-30, 92, 22),
    bulk: 0.6,
    plates: 0.07,
    paw: { size: 0.72, reach: 1.1, splay: 1.2 },
  }
}

function build(kit: Kit): Body {
  const { at, near, j, palette: P, rng, age, preview, arms } = kit
  const limbs = [arm(650, 528, 26, arms), arm(892, 596, 34, arms)]
  const px = (rows: Row[]) => rows.map(([x, y, z]) => at(x, y, z))
  const whole = [...front, ...middle.slice(1), ...tail.slice(1)]
  function field(f: Field) {
    f.chain(front.map((p) => j(...p)), { part: PART.neck, blend: 0.12, scale: 0.075 })
    f.chain(middle.map((p) => j(...p)), { part: PART.body, blend: 0.1, scale: 0.085 })
    tailMass(f, kit, tail, [0.085, 0.08, 0.07, 0.055, 0.05], 0.08)
    for (const s of [1, -1]) for (const l of limbs) foreleg(f, kit, s, l)
  }
  const tone = muscle(kit)
  return {
    field,
    coat: {
      size: (p, n, s) => (s.scale < 0.062 ? 0 : s.scale),
      paint(p, n, s, q, open) {
        const { top, lit } = tone(p, n, open, 0.6 * step(n[1], 0.1, 0.9))
        // Night gathers along the back, with a drift of nebula through it.
        const drift = 0.5 + 0.5 * Math.sin(p[0] * 1.7 + Math.sin(p[1] * 2.1) * 2 + p[2] * 2.4)
        let skin = mixC(top, dim(P.deep, 0.9), 0.3 * step(n[1], -0.1, 0.9))
        skin = mixC(skin, P.glow, 0.4 * drift ** 2 * lit)
        return { top: skin, groove: dim(P.deep, 0.7), edge: mixC(skin, P.tip, 0.5) }
      },
    },
    plate: { thick: 0.18, stretch: () => 1.1, keel: 0.14, lift: 0.6 },
    belly: {
      path: px([...front.slice(0), ...middle.slice(1, 7)]),
      down: [
        [-0.6, -0.8, 0],
        [-0.9, -0.4, 0],
        [-1, 0, 0],
        [-0.95, 0.3, 0],
        [-0.92, -0.4, 0],
        [-0.3, -0.95, 0],
        [0.25, -0.95, 0],
        [0.7, -0.7, 0],
        [0.6, -0.8, 0],
        [0, -1, 0],
      ],
      wide: [0.9, 0.95, 0.95, 0.95, 0.9, 0.9, 0.9, 0.9, 0.85, 0.7],
      bands: 56,
      chevron: 2.2,
      lift: 0.6,
    },
    tail: px(tail),
    limbs: limbs.map((l) => ['arm', forejoints(l)]),
    tip: 0.075,
    ornaments(out: Hide, f: Field) {
      const path = [near(0, -6), ...px(whole.slice(1))]
      mane(out, f, kit, {
        path,
        kind: 'fur',
        from: 0,
        to: 0.94,
        count: 340,
        spread: 0.36,
        length: (t) => 0.8 - 0.36 * step(t, 0.05, 0.4) - 0.1 * t,
        width: 0.1,
        lift: 0.85,
        curl: [0.06, -0.1, 0],
        color: (t, x, k) => dim(mixC(mixC(P.skin, P.glow, 0.3), mixC(P.glow, P.tip, 0.5 + 0.5 * k), step(t, 0, 0.6)), 0.94 + 0.1 * x),
      })
      for (const s of [1, -1])
        for (const l of limbs) {
          claws(out, kit, s, l.ball, l.paw, 1.1)
          const [x, y, z] = l.elbow
          mane(out, f, kit, {
            path: [at(x, y - 16, z * s), at(x - 16, y + 14, (z + 2) * s)],
            up: [1, 0.2, 0],
            kind: 'fur',
            count: 12,
            spread: 0.6,
            length: () => 0.36,
            width: 0.1,
            lift: 0.9,
            curl: [0.2, 0.1, 0],
            color: (t, q, k) => mixC(P.glow, P.tip, 0.3 + 0.5 * k * t),
          })
        }
      // Stars ride along, each held by the stretch of body beneath it.
      const frame = ridge(path)
      const n = preview ? 9 : 18
      for (let i = 0; i < n; i++) {
        const { o, ray } = frame(0.08 + (0.84 * (i + rng())) / n)
        const a = rng() * Math.PI * 2
        const c = add(o, ray(a), 0.72 + 0.5 * rng())
        c[1] = Math.max(0.3, c[1])
        const r = (0.045 + 0.075 * rng() ** 2) * (0.4 + 0.6 * age)
        star(out, c, r, o)
      }
    },
    still: { yaw: 0.1, pitch: 0.02, roll: 0 },
  }
  function star(out: Hide, c: V, r: number, anchor: V) {
    const tint = (t: number) => mixC(mixC(P.glow, P.tip, 0.5), [1.25, 1.15, 1.3], t)
    for (const dir of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]] as V[])
      thorn(out, [add(c, dir, -r * 0.2), add(c, dir, r * 0.5), add(c, dir, r * (dir[1] ? 2.3 : 1.5))], [r * 0.42, r * 0.24, 0], tint, {
        sides: 4,
        steps: 3,
        finish: 'gem',
        anchor,
      })
    if (r > 0.1) crystal(out, add(c, [0, -r, 0]), [0, 1, 0], r * 2, r * 0.5, tint, anchor)
  }
}
export const starcoil: Plan = {
  k: 0.0104,
  x0: 830,
  ground: 790,
  nape: [602, 334],
  chest: [644, 520],
  girth: 0.27,
  hue: 0,
  span: 96,
  horns: 98,
  wing: { at: [660, 470, 26], size: 0.9 },
  build,
}
