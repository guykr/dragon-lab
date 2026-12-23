import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, cross, dim, mixC, mixV, step, thorn, tongue, unit, type Hide, type Rgb } from '../../plating.ts'
import { claws, forejoints, hindjoints, foreleg, hindleg, muscle, tailMass, type Foreleg, type Hindleg } from '../limbs.ts'
import { blaze } from '../tails.ts'
import { hex } from '../tones.ts'
import { PART, type Body, type Kit, type Plan } from '../types.ts'

// Caldera: a mountain that walks. Basalt columns climb its back to an open
// crater, and what is inside shows through every crack.
const fore: Foreleg = {
  blade: [716, 604, 58],
  shoulder: [698, 646, 90],
  elbow: [716, 710, 102],
  wrist: [686, 764, 104],
  ball: [662, 788, 105],
  bulk: 1.18,
  plates: 0.17,
  guard: 0.13,
  paw: { size: 1.18, toes: 3, reach: 0.8 },
}
const hind: Hindleg = {
  hip: [890, 640, 50],
  thigh: [876, 688, 82],
  knee: [856, 714, 94],
  hock: [900, 750, 98],
  ankle: [888, 782, 100],
  ball: [862, 791, 102],
  bulk: 1.18,
  plates: 0.16,
  paw: { size: 1, toes: 3, reach: 0.8 },
}
const mouth: V = [806, 506, 0] // the crater
function build(kit: Kit): Body {
  const { at, j, d, age, cub, rng, preview, palette: P, spikes, k } = kit
  const fire = d.element === 1
  const melt: Rgb = fire ? [1.25, 0.34, 0.03] : mixC(P.glow, [1.2, 1.2, 1.2], 0.2)
  const tail: [number, number, number, number][] = [
    [926, 660, 0, 48],
    [992, 700, 0, 37],
    [1056, 736, -24, 28],
    [1118, 750, -66, 20],
    [1170, 738, -114, 14],
  ]
  function field(f: Field) {
    const trunk = { part: PART.body, blend: 0.18, scale: 0.16 }
    f.chain([j(588, 562, 0, 34), j(632, 578, 0, 43), j(690, 612, 0, 58)], { part: PART.neck, blend: 0.16, scale: 0.13 })
    f.chain([j(704, 636, 0, 66), j(790, 640, 0, 72), j(876, 644, 0, 62)], { ...trunk, squash: [[0, 0, 1], 1.24], flow: [1, 0, 0] })
    // The cone and its crater.
    f.cone(j(800, 600, 0, 82), j(806, 532, 0, 46), { ...trunk, blend: 0.22, flow: [0, -1, 0] })
    // A shallow bowl at first.
    f.cone(j(806, 500 - 18 * cub, 0, 30), j(806, 540 - 26 * cub, 0, 20), { part: PART.body, blend: 0.05, cut: true })
    tailMass(f, kit, tail, [0.16, 0.15, 0.13, 0.11])
    for (const s of [1, -1]) {
      foreleg(f, kit, s, fore)
      hindleg(f, kit, s, hind)
    }
  }
  const tone = muscle(kit, 0.6)
  const crater = at(...mouth)
  // Heat runs down from the crater along wandering cracks.
  const heat = (p: V) => {
    const vein = Math.sin(p[0] * 7.3 + 2.1 * Math.sin(p[1] * 5.7) + 1.3 * Math.sin(p[2] * 6.1)) * Math.sin(p[1] * 6.1 + 1.7 * Math.sin(p[2] * 4.9 + p[0] * 2))
    const near = 1 - step(Math.hypot(p[0] - crater[0], 0.8 * (p[1] - crater[1]), p[2]), 0.6, 2.5)
    return step(vein + 0.75 * near, 0.34, 0.85) * (0.35 + 0.65 * age)
  }
  const rock: Rgb = fire ? hex('3a302d') : mixC(dim(P.deep, 0.8), hex('3b3a40'), 0.5)
  return {
    field,
    coat: {
      size: (p, n, s) => (s.scale < 0.062 || Math.hypot(p[0] - crater[0], p[2]) < 34 * k && p[1] > crater[1] - 0.4 && n[1] > -0.2 && Math.hypot(p[0] - crater[0], p[2]) < 26 * k ? 0 : s.scale),
      base: (p) => (Math.hypot(p[0] - crater[0], p[2]) < 27 * k && p[1] > crater[1] - 0.55 ? mixC(dim(rock, 0.6), melt, step(-p[1], -crater[1] + 0.05, -crater[1] + 0.3)) : undefined),
      paint(p, n, s, q, open) {
        const { top, lit, v } = tone(p, n, open, 0.4 * step(n[1], 0.2, 1))
        const stone = mixC(dim(rock, 0.7), mixC(rock, P.horn, 0.35 * v), lit)
        const cover = step(s.scale, 0.1, 0.14) * (0.55 + 0.45 * step(n[1], -0.5, 0.4))
        const skin = mixC(top, stone, 0.82 * cover * (0.4 + 0.6 * age))
        return { top: skin, groove: mixC(dim(P.deep, 0.45), melt, heat(p) * cover), edge: mixC(skin, P.tip, 0.28) }
      },
    },
    plate: { thick: 0.3, stretch: () => 1, keel: 0.1, lift: 0.4 },
    belly: {
      path: [at(612, 584), at(656, 612), at(706, 656), at(790, 668), at(870, 664), at(926, 676), at(990, 708)],
      down: [
        [-0.55, -0.84, 0],
        [-0.6, -0.8, 0],
        [-0.4, -0.92, 0],
        [0, -1, 0],
        [0, -1, 0],
        [-0.2, -1, 0],
        [-0.4, -0.92, 0],
      ],
      wide: [0.95, 0.95, 0.9, 0.85, 0.85, 0.9, 0.85],
      bands: 18,
      chevron: 1.6,
      lift: 0.9,
    },
    tail: tail.map(([x, y, z]) => at(x, y, z)),
    limbs: [['fore', forejoints(fore)], ['hind', hindjoints(hind)]],
    tip: 0.14,
    ornaments(out: Hide, f: Field) {
      // Basalt columns stand in rings around the cone.
      const rings: [number, number, number][] = [
        [46, 20, 13],
        [68, 24, 15],
        [92, 24, 15],
      ]
      rings.forEach(([radius, tall, r], ring) => {
        const n = [13, 16, 17][ring]
        for (let i = 0; i < n; i++) {
          const a = ((i + 0.5 * ring) / n) * Math.PI * 2
          const c = Math.cos(a),
            s = Math.sin(a)
          const o = at(806 + radius * c * 1.05, 520, radius * s)
          const p = f.cast([o[0], at(0, 620)[1], o[2]], [0, 1, 0])
          const lean = unit([0.34 * c, 1, 0.34 * s])
          column(out, f, add(p, lean, -0.12), lean, (tall * (0.75 + 0.85 * rng()) * k + 0.12) * (0.4 + 0.6 * age), r * k * (0.85 + 0.3 * rng()))
        }
      })
      // More columns march down the neck and tail.
      for (const [x, y, r, h] of [
        [634, 540, 11, 20],
        [664, 558, 14, 26],
        [700, 566, 15, 28],
        [908, 590, 15, 26],
        [944, 622, 14, 24],
        [980, 652, 13, 22],
        [1014, 682, 11, 18],
        [1048, 706, 10, 15],
      ])
        for (const z of [-0.75, 0.75]) {
          const o = at(x, y + 42, z * r * 1.3 + (x > 1010 ? -12 : 0))
          const p = f.cast(o, [0, 1, 0])
          const lean = unit([0.4, 1, 0.24 * z])
          column(out, f, add(p, lean, -0.1), lean, (h * (0.8 + 0.5 * rng()) * k + 0.1) * spikes, r * k)
        }
      // Lava lake, spatter and flame.
      const pool = at(806, 528 - 16 * cub)
      thorn(out, [add(pool, [0, 1, 0], -0.1), pool, add(pool, [0, 1, 0], 0.07)], [30 * k, 29 * k, 0], (t) => mixC(melt, fire ? [1.7, 1.0, 0.25] : [1.4, 1.4, 1.4], step(t, 0.4, 1)), {
        finish: 'light',
        sides: 18,
        steps: 8,
        anchor: pool,
      })
      const fires = blaze(P.glow, d.element)
      const n = preview ? 5 : 10
      for (let i = 0; i < n; i++) {
        const a = i * 2.4,
          q = 15 * k * Math.sqrt(i / n)
        const o: V = add(pool, [Math.cos(a) * q, 0.02, Math.sin(a) * q])
        const L = (0.95 - 0.55 * (i / n)) * (0.8 + 0.4 * rng()) * (0.25 + 0.75 * age)
        tongue(out, [o, add(o, [0.05, L * 0.5, 0.06 * Math.sin(a * 2)]), add(o, [0.18 + 0.1 * rng(), L, 0.14 * Math.cos(a * 3)])], 0.13, fires, pool)
      }
      // Rivulets find their way down between the columns.
      for (let i = 0; i < (preview ? 3 : 6); i++) {
        const a = [2.6, -2.5, 0.5, -0.4, 1.7, -1.6][i]
        const path = Array.from({ length: 6 }, (_, q) => {
          const r = 32 + q * (15 - 7 * cub),
            w = a + 0.22 * Math.sin(q * 1.9 + i)
          const o = at(806 + r * Math.cos(w), 640, r * Math.sin(w) * 0.95)
          const p = f.cast(o, unit([0.25 * Math.cos(w), 1, 0.4 * Math.sin(w)]))
          return add(p, f.normal(...p), 0.012)
        })
        thorn(out, path, [0.05, 0.046, 0.038, 0.03, 0.012].map((r) => r * (0.5 + 0.5 * age)), (t) => dim(melt, 1.15 - 0.35 * t), { finish: 'light', sides: 7, steps: 26, anchor: pool })
      }
      for (const s of [1, -1]) {
        claws(out, kit, s, fore.ball, fore.paw, 0.95)
        claws(out, kit, s, hind.ball, hind.paw, 0.95)
      }
    },
    still: { yaw: 0.1, pitch: 0.02, roll: 0 },
  }
  // A hexagonal prism with a flat, slightly tilted top.
  function column(out: Hide, f: Field, root: V, up: V, length: number, r: number) {
    const a = unit(cross(up, [0.3, 0.1, 1])),
      b = cross(up, a)
    const pos: number[] = [],
      idx: number[] = [],
      col: Rgb[] = []
    const shade = 0.8 + 0.4 * rng(),
      turn = rng()
    const spot = add(root, up, 0.12)
    const warm = heat(spot) * 0.7
    const rings: [number, number][] = [
      [0, 1],
      [0.35, 1],
      [0.94, 0.97],
      [1, 0.86],
    ]
    rings.forEach(([t, w], i) => {
      for (let q = 0; q < 6; q++) {
        const phi = ((q + turn) / 6) * Math.PI * 2
        const tilt = 0.14 * r * Math.cos(phi) * t
        pos.push(...add(add(add(root, up, length * t + tilt), a, Math.cos(phi) * r * w), b, Math.sin(phi) * r * w))
        const stone = dim(mixC(dim(rock, 0.75), mixC(rock, P.horn, 0.4), t), shade)
        col.push(i ? stone : mixC(stone, melt, warm))
        const at = i * 6 + q,
          m = i * 6 + ((q + 1) % 6)
        if (i) idx.push(at - 6, m - 6, at, m - 6, m, at)
      }
    })
    pos.push(...add(root, up, length * 1.0))
    col.push(dim(mixC(rock, P.tip, 0.22), shade))
    for (let q = 0; q < 6; q++) idx.push(18 + q, 18 + ((q + 1) % 6), 24)
    // Hard edges: every face keeps its own corners.
    const flatPos: number[] = [],
      flatCol: Rgb[] = []
    for (const i of idx) {
      flatPos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
      flatCol.push(col[i])
    }
    out.put('claw', flatPos, idx.map((_, i) => i), (i) => flatCol[i], { anchor: mixV(root, spot, 0.5) })
  }
}
export const caldera: Plan = {
  k: 0.01,
  x0: 810,
  ground: 805,
  nape: [584, 560],
  chest: [700, 624],
  girth: 0.33,
  head: 1.03,
  hue: -8,
  span: 92,
  horns: 85,
  wing: { at: [724, 582, 60], size: 0.92 },
  build,
}
