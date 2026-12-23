import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, crystal, dim, mixC, ridge, step, thorn, type Hide } from '../../plating.ts'
import { claws, forejoints, foreleg, hindjoints, hindleg, muscle, tailMass, type Foreleg, type Hindleg } from '../limbs.ts'
import { mane } from '../mane.ts'
import { PART, type Body, type Kit, type Plan } from '../types.ts'

// Starcoil: a celestial river dragon on four short legs. Behind the hips its body
// climbs into one high loop that comes down on the end of the tail. A mane trails
// all the way along it and small stars keep it company.
type Row = [number, number, number, number]
const front: Row[] = [
  [606, 426, 0, 27],
  [652, 458, 0, 29],
  [674, 522, 0, 32],
  [654, 588, 0, 36],
]
const middle: Row[] = [
  [654, 588, 0, 36],
  [664, 646, 0, 39],
  [732, 688, 10, 37],
  [812, 684, 12, 36],
  [880, 642, 0, 36],
  [942, 568, 0, 32],
  [1008, 530, 0, 28],
  [1064, 564, 0, 25],
]
const tail: Row[] = [
  [1064, 564, 0, 25],
  [1090, 646, 12, 21],
  [1074, 722, 44, 18],
  [1030, 767, 88, 14.5],
  [978, 780, 126, 10.5],
  [934, 772, 156, 5],
]
const fore: Foreleg = {
  blade: [668, 606, 16],
  shoulder: [660, 650, 36],
  elbow: [692, 700, 50],
  wrist: [666, 752, 56],
  ball: [646, 777, 57],
  bulk: 0.68,
  plates: 0.08,
  guard: 0.07,
  paw: { size: 0.8, reach: 1.05, splay: 1.15 },
}
const hind: Hindleg = {
  hip: [884, 652, 24],
  thigh: [868, 692, 42],
  knee: [850, 718, 52],
  hock: [904, 746, 56],
  ankle: [888, 769, 58],
  ball: [864, 778, 59],
  bulk: 0.72,
  plates: 0.08,
  paw: { size: 0.76, reach: 1.05, splay: 1.1 },
}

function build(kit: Kit): Body {
  const { at, near, j, palette: P, rng, age, preview } = kit
  const px = (rows: Row[]) => rows.map(([x, y, z]) => at(x, y, z))
  const whole = [...front, ...middle.slice(1), ...tail.slice(1)]
  function field(f: Field) {
    f.chain(front.map((p) => j(...p)), { part: PART.neck, blend: 0.12, scale: 0.075 })
    f.chain(middle.map((p) => j(...p)), { part: PART.body, blend: 0.1, scale: 0.085 })
    tailMass(f, kit, tail, [0.085, 0.08, 0.07, 0.06, 0.05], 0.08)
    for (const s of [1, -1]) {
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
        [-1, 0.1, 0],
        [-0.8, -0.6, 0],
        [-0.25, -0.97, 0],
        [0.25, -0.97, 0],
        [0.6, -0.8, 0],
        [0.6, -0.8, 0],
        [0, -1, 0],
      ],
      wide: [0.9, 0.95, 0.95, 0.95, 0.9, 0.9, 0.9, 0.9, 0.85, 0.7],
      bands: 56,
      chevron: 2.2,
      lift: 0.6,
    },
    tail: px(tail),
    limbs: [['fore', forejoints(fore)], ['hind', hindjoints(hind)]],
    tip: 0.075,
    ornaments(out: Hide, f: Field) {
      const path = [near(0, -6), ...px(whole.slice(1))]
      const hair = (t: number, x: number, k: number) =>
        dim(mixC(mixC(P.skin, P.glow, 0.3), mixC(P.glow, P.tip, 0.5 + 0.5 * k), step(t, 0, 0.6)), 0.94 + 0.1 * x)
      // The crest runs down the outside of the loop, which turns to the floor. There a
      // second one takes over along the top of the tail.
      mane(out, f, kit, {
        path,
        kind: 'fur',
        from: 0,
        to: 0.8,
        count: 300,
        spread: 0.36,
        length: (t) => (0.8 - 0.36 * step(t, 0.05, 0.4) - 0.1 * t) * (1 - 0.75 * step(t, 0.7, 0.8)),
        width: 0.1,
        lift: 0.85,
        curl: [0.06, -0.1, 0],
        color: hair,
      })
      mane(out, f, kit, {
        path: px(tail.slice(1)),
        up: [0, 1, 0],
        kind: 'fur',
        from: 0.12,
        to: 0.9,
        count: 70,
        spread: 0.4,
        length: (t) => 0.34 * step(t, 0.05, 0.4),
        width: 0.1,
        lift: 0.7,
        color: hair,
      })
      const tuft = (from: V, to: V, count: number, length: number) =>
        mane(out, f, kit, {
          path: [at(...from), at(...to)],
          up: [1, 0.2, 0],
          kind: 'fur',
          count,
          spread: 0.6,
          length: () => length,
          width: 0.1,
          lift: 0.9,
          curl: [0.2, 0.1, 0],
          color: (t, q, k) => mixC(P.glow, P.tip, 0.3 + 0.5 * k * t),
        })
      for (const s of [1, -1]) {
        claws(out, kit, s, fore.ball, fore.paw, 1.1)
        claws(out, kit, s, hind.ball, hind.paw, 1.1)
        tuft([692, 688, 50 * s], [676, 736, 55 * s], 14, 0.34)
        tuft([902, 738, 56 * s], [892, 762, 58 * s], 10, 0.28)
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
  x0: 819,
  ground: 790,
  // Long as it is, all of it stands inside the ring of the pedestal.
  scale: 0.84,
  nape: [602, 424],
  chest: [658, 626],
  girth: 0.27,
  hue: 0,
  span: 96,
  horns: 98,
  wing: { at: [678, 588, 26], size: 0.9 },
  build,
}
