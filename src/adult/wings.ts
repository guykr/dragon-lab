import type { V } from '../mesh.ts'
import { add, cross, curve, dim, mixC, mixV, step, sub, thorn, unit, vane, type Rgb } from '../plating.ts'
import { mane } from './mane.ts'
import { lock, plumes } from './pelt.ts'
import { hex } from './tones.ts'
import { PART, type Kit, type WingShape } from './types.ts'
import { blossom, fan, sheet } from './webs.ts'

const nail = (kit: Kit) => (t: number) => mixC(kit.palette.claw, hex('8d7a62'), t ** 1.5 * 0.7)

// Leathery wing with a heavy arm, from the Ember sheet.
function bat(kit: Kit): WingShape {
  const { d, age, spikes, bone } = kit
  // A pup's is small, with a strong thumb held high.
  const cub = kit.plan.pelt ? kit.cub : 0
  const mix = (own: V, young: V) => (cub ? mixV(own, young, cub) : own)
  const P = kit.trim
  const fire = (d.echo ?? d.element) === 1
  const web = (u: number, v: number, panel: number): Rgb => {
    const arch = Math.sin(Math.PI * u)
    const ember = arch * step(v, 0.12, 0.5) * (1 - 0.65 * step(v, 0.72, 1))
    const base = mixC(mixC(P.bone, P.web, 0.1 + 0.9 * ember), dim(mixC(P.web, P.deep, 0.35 * (1 - arch)), 0.92), 0.8 * cub)
    if (!fire) return base
    const lit = ember * (0.5 + 0.5 * Math.sin(v * 9 + panel * 2 + u * 4)) * age
    return mixC(base, [1.05, 0.33, 0.05], 0.5 * lit)
  }
  return {
    socket: [742, 572, 44],
    arm(f, w, k) {
      const J = (x: number, y: number, z: number, r: number) =>
        [...w(x, y, z), r * k] as [number, number, number, number]
      const skin = { part: PART.wing, blend: 0.1, scale: 0.052 }
      const M = (own: number[], young: number[]) => J(...(own.map((v, i) => v + (young[i] - v) * cub) as [number, number, number, number]))
      f.cone(M([736, 580, 36, 27], [748, 588, 34, 27]), M([772, 524, 66, 23], [772, 512, 66, 20]), skin)
      f.cone(M([772, 524, 66, 23], [772, 512, 66, 20]), M([793, 484, 86, 16], [790, 448, 88, 19]), skin)
      if (!cub) f.cone(J(752, 540, 62, 17), J(786, 500, 84, 14), { ...skin, blend: 0.06 })
      f.cone(M([793, 484, 86, 16], [790, 448, 88, 19]), M([752, 408, 102, 14], [762, 352, 102, 16]), skin)
      f.cone(M([752, 408, 102, 14], [762, 352, 102, 16]), M([722, 350, 114, 12], [722, 256, 112, 13]), skin)
      // Flexor along the back of the forearm.
      if (!cub) {
        f.cone(J(797, 470, 92, 15), J(762, 408, 108, 10), { ...skin, blend: 0.03 })
        f.cone(J(762, 408, 108, 10), J(730, 356, 117, 7), { ...skin, blend: 0.03 })
        f.cone(J(782, 500, 74, 17), J(800, 482, 80, 11), { ...skin, blend: 0.05 })
      }
      f.ball(M([724, 350, 114, 16], [718, 250, 112, 15]), skin)
      f.cone(M([722, 350, 114, 13], [718, 250, 112, 13]), M([700, 340, 114, 10], [698, 244, 110, 9]), skin)
    },
    fingers: [
      [mix([724, 350, 114], [718, 250, 112]), mix([892, 394, 205], [830, 268, 182]), mix([994, 492, 222], [942, 380, 236]), mix([1046, 674, 176], [1010, 580, 246])],
      [mix([726, 352, 114], [720, 252, 112]), mix([858, 420, 174], [800, 340, 164]), mix([934, 512, 184], [886, 486, 208]), mix([984, 626, 148], [932, 668, 216])],
      [mix([728, 354, 114], [722, 256, 112]), mix([822, 455, 146], [782, 400, 136]), mix([874, 535, 142], [832, 540, 156]), mix([910, 608, 112], [852, 684, 156])],
    ],
    inner: [
      mix([728, 356, 113], [720, 260, 111]),
      mix([752, 408, 102], [758, 352, 101]),
      mix([788, 476, 87], [790, 440, 88]),
      mix([800, 520, 72], [784, 500, 74]),
      mix([810, 560, 58], [768, 556, 58]),
      mix([822, 600, 46], [754, 616, 44]),
    ],
    claws: 40 - 8 * cub,
    thickness: 9.5 + 2.5 * cub,
    whole: 0.7 * cub,
    knuckles: [0.38, 0.65],
    web,
    k: 0.01,
    ornaments(out, w, f) {
      if (cub === 1 && f) {
        // Down on the upper arm, thinning out toward the wrist.
        const { deep, skin, tip } = kit.palette
        mane(out, f, kit, { path: [w(752, 580, 38), w(772, 512, 66), w(790, 448, 88), w(774, 395, 95)], kind: 'fur', count: 210, spread: Math.PI, young: 1, length: (t) => 0.27 - 0.13 * t, width: 0.16, lift: 0.3, color: lock(dim(mixC(deep, skin, 0.3), 0.75), mixC(skin, tip, 0.3)) })
      }
      const q = w(...mix([712, 344, 114], [708, 248, 111]))
      thorn(
        out,
        [q, q, w(...mix([684, 330, 112], [684, 240, 110])), w(...mix([662, 354, 108], [664, 256, 106]))].filter((_, i) => i !== 1),
        [0.115, 0.085, 0].map((r) => r * (0.6 + 0.4 * age)),
        nail(kit),
        { steps: 10, sides: 9 },
      )
      for (let i = cub ? 6 : 0; i < 6; i++) {
        const t = i / 5
        const o = mixV(w(748, 398, 104), w(790, 478, 88), t)
        thorn(
          out,
          [o, add(o, [-0.13, 0.05, 0.03]), add(o, [-0.2, 0.15, 0.04])].map((v) => v as V),
          [0.05, 0.036, 0].map((r) => r * spikes),
          bone,
          { steps: 5 },
        )
      }
    },
  }
}
// Finer swimmer's wing with long parallel fingers, from the Tide sheet.
function ray(kit: Kit): WingShape {
  const { age, cub } = kit
  const P = kit.trim
  // A hatchling's is small, sturdy and broad.
  // Skipper's stands open like a fan, and has a landmark of its own where a third is given.
  const perched = !!kit.plan.cub?.perched,
    mix = (own: V, young: V, fanned = young) => mixV(own, perched ? fanned : young, cub),
    soft = perched ? Math.max(Math.min(1, 1.8 * cub), 0.4 * step(kit.youth, 0.4, 0.66)) : 0
  const web = (u: number, v: number, panel: number): Rgb => {
    const arch = Math.sin(Math.PI * u)
    // Teal light in the middle of each panel, lavender toward the body.
    const teal = arch * step(v, 0.15, 0.45) * (1 - 0.5 * step(v, 0.7, 1))
    const lilac = mixC(P.web, hex('8d90bd'), 0.6 * step(Math.sin(v * 5 + panel * 1.7 + u * 2), -0.3, 1))
    const grown = mixC(mixC(P.bone, lilac, 0.25 + 0.55 * arch + 0.3 * v), mixC(P.web, P.tip, 0.2), 0.7 * teal)
    return mixC(grown, mixC(mixC(P.skin, P.deep, 0.3), mixC(P.skin, P.belly, 0.1), (0.25 + 0.75 * arch) * step(v, 0.1, 0.8)), 0.85 * cub)
  }
  return {
    socket: [728, 508, 44],
    arm(f, w, k) {
      const J = (x: number, y: number, z: number, r: number) =>
        [...w(x, y, z), r * k] as [number, number, number, number]
      const skin = { part: PART.wing, blend: 0.08, scale: 0.056 }
      const M = (own: number[], young: number[]) => J(...(own.map((v, i) => v + (young[i] - v) * cub) as [number, number, number, number]))
      f.cone(M([716, 510, 34, 24], [722, 516, 26, 34 - 5 * soft]), M([762, 496, 66, 21], [762 + 6 * soft, 486 - 6 * soft, 60, 21 - 4 * soft]), skin)
      f.cone(M([762, 496, 66, 21], [762 + 6 * soft, 486 - 6 * soft, 60, 21 - 4 * soft]), M([804, 478, 86, 15], [790 + 8 * soft, 440 - 18 * soft, 78, 15 - 0.5 * soft]), skin)
      if (!cub) f.cone(J(744, 488, 60, 13), J(798, 468, 84, 10), { ...skin, blend: 0.03 })
      f.cone(M([804, 478, 86, 15], [790 + 8 * soft, 440 - 18 * soft, 78, 15 - 0.5 * soft]), M([800, 408, 108, 16], [800, 366, 86, 12.5]), skin)
      f.cone(M([800, 408, 108, 16], [800, 366, 86, 12.5]), M([786, 336, 130, 11], [808, 312, 90, 11]), skin)
      if (!cub) f.cone(J(812, 462, 90, 11), J(806, 392, 115, 9), { ...skin, blend: 0.03 })
      f.ball(M([787, 332, 130, 13], [808, 306, 90, 13 - 2 * soft]), skin)
      if (soft < 1) f.cone(M([787, 332, 130, 11], [808, 306, 90, 11]), M([775, 316, 130, 8], [800, 292, 90, 8]), skin)
    },
    fingers: [
      [mix([787, 332, 130], [808, 306, 90]), mix([884, 386, 186], [905, 330, 122], [878, 320, 140]), mix([958, 496, 213], [972, 430, 146], [952, 390, 182]), mix([952, 740, 190], [1002, 590, 158], [988, 538, 200])],
      [mix([789, 334, 130], [810, 308, 90]), mix([858, 400, 165], [878, 395, 112], [860, 377, 122]), mix([910, 505, 178], [914, 520, 126], [906, 487, 156]), mix([912, 702, 152], [922, 685, 130], [924, 640, 168])],
      [mix([790, 336, 130], [810, 312, 90]), mix([832, 420, 146], [842, 425, 100], [836, 410, 106]), mix([864, 512, 148], [852, 550, 106], [854, 528, 122]), mix([856, 642, 116], [844, 705, 104], [844, 672, 126])],
    ],
    inner: [
      mix([792, 340, 129], [806, 320, 90]),
      mix([803, 408, 108], [800, 378, 86]),
      mix([806, 474, 87], [788, 446, 78]),
      mix([798, 530, 72], [768, 510, 66]),
      mix([794, 584, 58], [752, 580, 52], [756, 568, 50]),
      mix([796, 640, 36], [742, 650, 42], [758, 622, 42]),
    ],
    claws: 40 - (24 + 4 * soft) * cub,
    thickness: 8.6 + (1.5 - 0.7 * soft) * cub,
    whole: Math.max(cub, soft),
    soft,
    knuckles: [0.33, 0.62],
    web,
    k: 0.0074,
    ornaments(out, w) {
      if (soft < 1) thorn(
        out,
        [mix([778, 320, 130], [803, 298, 90]), mix([767, 306, 129], [796, 280, 89]), mix([752, 305, 127], [782, 276, 88])].map((p) => w(...p)),
        [7.5, 6, 0].map((r) => r * 0.0074 * (0.6 + 0.4 * age)),
        nail(kit),
        { steps: 10, sides: 9 },
      )
    },
  }
}

// Raised bird's wing. Flight feathers turn from the elbow to the wing tip
// under two rows of coverts.
function feather(kit: Kit): WingShape {
  const chick = kit.plan.cub?.plumes ? kit.cub : 0,
    many = plumes(kit)
  const { preview, rng } = kit
  const P = kit.trim
  const line = curve([
    [690, 612, 50],
    [738, 566, 90],
    [766, 488, 118],
    [782, 400, 138],
    [806, 326, 150],
  ])
  const tips = curve([
    [842, 700, 104],
    [905, 640, 158],
    [950, 560, 194],
    [990, 472, 214],
    [1018, 380, 216],
    [1028, 288, 208],
    [1002, 200, 196],
    [946, 118, 180],
  ])
  // A chick holds its wing up behind its head: the feathers turn about the elbow.
  if (chick)
    for (const p of tips.points) {
      const [x, y] = [p.x - 740, p.y - 540],
        a = -0.3 * chick
      p.set(740 + x * Math.cos(a) - y * Math.sin(a), 540 + x * Math.sin(a) + y * Math.cos(a), p.z)
    }
  return {
    socket: [690, 612, 50],
    k: 0.0073,
    plate: { thick: 0.1, stretch: () => 1.1, keel: 0, lift: 0.4, shape: () => 'feather', length: 2.8 },
    arm(f, w, k) {
      const J = (x: number, y: number, z: number, r: number) =>
        [...w(x, y, z), r * k] as [number, number, number, number]
      const skin = { part: PART.wing, blend: 0.09, scale: 0.075, flow: [0.8, -0.5, 0.1] as V }
      f.cone(J(676, 618, 34, 34), J(738, 566, 90, 24), skin)
      f.cone(J(738, 566, 90, 25), J(766, 488, 118, 18), skin)
      f.cone(J(766, 488, 118, 18), J(782, 400, 138, 14), skin)
      f.cone(J(782, 400, 138, 14), J(804, 334, 150, 8), { ...skin, flow: [0.6, 0.6, 0.1] })
      f.cone(J(752, 556, 88, 20), J(782, 470, 118, 12), { ...skin, blend: 0.06 })
    },
    ornaments(out, w) {
      const rows = [
        // share of the full length, count, start, spread across the wing, tone
        { long: 1 + 0.3 * chick, n: preview ? 12 : Math.round(19 - 9 * chick), from: 0.04, lift: 0, w: 21 + 21 * chick, tone: 0 },
        { long: 0.6 + 0.08 * chick, n: preview ? 11 : Math.round(20 - 7 * chick), from: 0.02, lift: 5, w: 16 + 7 * chick, tone: 0.16 },
        { long: 0.6, n: preview ? 8 : Math.round(18 - 5 * chick), from: 0.02, lift: -6, w: 16 + 7 * chick, tone: 0.1 },
        { long: 0.37, n: preview ? 11 : 22, from: 0, lift: 11, w: 10.5, tone: 0.12 },
        { long: 0.36, n: preview ? 0 : 18, from: 0, lift: -12, w: 10.5, tone: 0.08 },
      ]
      for (const { long, n, from, lift, w: wide, tone } of rows)
        for (let i = 0; i < n; i++) {
          const t = from + ((1 - from) * i) / (n - 1)
          const root = line.getPoint(t * 0.97).toArray() as V,
            tip = tips.getPoint(t).toArray() as V
          const next = tips.getPoint(Math.min(1, t + 0.03)).toArray() as V,
            prev = tips.getPoint(Math.max(0, t - 0.03)).toArray() as V
          const reach = long * (0.95 + 0.1 * rng())
          const a = w(root[0], root[1], root[2] + lift),
            b = w(...(mixV(root, tip, reach) as [number, number, number]))
          const dir = sub(b, a)
          const side = sub(w(next[0], next[1], next[2]), w(prev[0], prev[1], prev[2]))
          const L = Math.hypot(...dir)
          const scale = L / Math.hypot(...sub(tip, root)) / reach
          const hand = step(t, 0.55, 1)
          const mottle = rng()
          vane(
            out,
            a,
            dir,
            side,
            L,
            wide * scale * (1 + 0.12 * hand) * (0.9 + 0.2 * rng()),
            (v, x) => {
              const dark = mixC(P.deep, P.bone, 0.3 + 0.7 * mottle)
              const lit = mixC(mixC(P.web, P.tip, 0.06 + tone + 0.5 * mottle ** 3), many(mottle), 0.8 * chick)
              const c = mixC(dark, lit, step(v, 0.08, 0.8) * (0.55 + 0.45 * mottle))
              return dim(mixC(c, P.deep, 0.35 * step(v, 0.82, 1) * hand), (0.62 + 0.38 * step(v, 0, 0.35)) * (0.95 + 0.09 * x))
            },
            {
              seed: Math.floor(rng() * 16),
              rows: preview ? 6 : 11,
              point: 0.36 - 0.12 * chick + 0.25 * hand * (1 - 0.7 * chick),
              curl: [0.05 - 0.17 * hand, -0.05 + 0.15 * hand, 0.03],
              camber: 0.16,
              lean: -0.22,
            },
          )
        }
    },
  }
}

// A living branch with broad overlapping leaves.
function foliage(kit: Kit): WingShape {
  const { preview, rng, age } = kit
  const P = kit.trim
  const main: V[] = [
    [0, 0, 0],
    [52, -62, 44],
    [92, -156, 82],
    [160, -246, 112],
    [262, -300, 128],
  ]
  const twigs: V[][] = [
    main,
    [main[1], [128, -88, 84], [216, -96, 118]],
    [main[2], [176, -178, 116], [286, -188, 146]],
    [main[1], [110, -30, 70], [168, 8, 90]],
  ]
  return {
    socket: [0, 0, 0],
    k: 0.01,
    arm(f, w, k) {
      const J = ([x, y, z]: V, r: number) => [...w(x, y, z), r * k] as [number, number, number, number]
      const wood = { part: PART.wing, blend: 0.07, scale: 0.04 }
      f.chain([J([-14, 14, -10], 24), J(main[0], 21), J(main[1], 14), J(main[2], 10), J(main[3], 7), J(main[4], 3)], wood)
      for (const [i, twig] of twigs.slice(1).entries())
        f.chain(twig.map((p, q) => J(p, [8, 6, 2.6][q] - i * 0.4)), { ...wood, blend: 0.05 })
    },
    ornaments(out, w) {
      twigs.forEach((twig, n) => {
        const line = curve(twig.map((p) => w(...p)))
        const count = Math.round((n ? 9 : 17) * (preview ? 0.6 : 1))
        for (let i = 0; i < count; i++) {
          const t = 0.14 + (0.86 * i) / (count - 1)
          const p = line.getPoint(t).toArray() as V,
            along = line.getTangent(t).toArray() as V
          const s = i === count - 1 ? 0 : i % 2 ? 1 : -1
          const across = unit(cross(along, [0.25, 0.1, 1]))
          const dir = unit(add(add(along, across, s * 1.1), [0.18, -0.2, 0.12 * (rng() - 0.5)]))
          const L = (0.62 + 0.42 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) + 0.1 * rng()) * (n ? 0.8 : 1) * (0.7 + 0.3 * age)
          const tone = rng()
          const base = mixC(P.web, P.warm, 0.25 + 0.5 * tone)
          vane(
            out,
            p,
            dir,
            cross([0.2, 0.15, 1], dir),
            L,
            L * 0.29,
            (v, x) => dim(mixC(mixC(P.deep, base, 0.35), mixC(base, P.tip, 0.25 * v), step(v, 0, 0.5)), 0.95 + 0.1 * x),
            {
              kind: 1,
              seed: Math.floor(rng() * 16),
              rows: preview ? 5 : 9,
              point: 0.4,
              camber: 0.3,
              curl: [0.04, -0.2, 0.05],
              wave: 0.12,
            },
          )
        }
        const end = line.getPoint(1).toArray() as V
        if (n) blossom(out, kit, end, [0.3, 0.4, 0.9], 0.15 * (0.6 + 0.4 * age), P.glow)
      })
    },
  }
}

// Four broad moth wings with eyespots and scalloped hems.
function moth(kit: Kit): WingShape {
  const { preview, age } = kit
  const P = kit.trim
  const wings = [
    // axis, breadth direction, length, breadth
    { axis: [0.4, 0.86, 0.5] as V, side: [0.88, -0.44, 0.1] as V, L: 3.5, lead: 0.24, trail: 1.42, spot: [0.6, 0.5], hind: 0 },
    { axis: [0.93, 0.02, 0.46] as V, side: [-0.05, -0.98, 0.12] as V, L: 2.5, lead: 0.62, trail: 0.95, spot: [0.62, 0.45], hind: 1 },
  ]
  return {
    socket: [0, 0, 0],
    k: 0.01,
    ornaments(out, w) {
      const unitScale = Math.hypot(...w(100, 0, 0))
      for (const { axis, side, L, lead, trail, spot, hind } of wings) {
        const a = unit(axis),
          b = unit(side),
          n = cross(a, b)
        const edge = (t: number, u: number): V => {
          // Leading edge arches, the hem swells and scallops toward the tip.
          const r = t * L * unitScale
          const front = -lead * Math.sin(Math.PI * Math.min(1, t * 1.04)) ** 0.8
          const swell = Math.sin(Math.PI * t ** 0.72) ** 0.62
          const back = trail * swell * (1 - 0.06 * Math.abs(Math.sin(t * 24)))
          const tail = hind ? 0.75 * Math.exp(-(((t - 0.74) / 0.09) ** 2)) : 0
          const across = front + (back + tail - front) * u
          const cup = (0.16 * Math.sin(Math.PI * u) - 0.1 * t * t) * L * 0.4
          return add(add(add([0, 0, 0], a, r), b, across * unitScale), n, cup * unitScale)
        }
        sheet(
          out,
          'sail',
          edge,
          (t, u) => {
            const dx = (t - spot[0]) * L,
              dy = (u - spot[1]) * (lead + trail)
            const r = Math.hypot(dx, dy)
            const band = step(Math.abs(t + 0.12 * Math.sin(u * 6) - 0.83), 0.09, 0.02)
            let c = mixC(mixC(P.deep, P.web, 0.55), mixC(P.web, P.tip, 0.45), step(t, 0.1, 0.75))
            c = mixC(c, dim(P.deep, 0.75), 0.85 * step(t, 0.88, 0.97) + 0.5 * step(-u, -0.09, 0))
            c = mixC(c, mixC(P.glow, P.tip, 0.4), 0.55 * band)
            if (r < 0.4) {
              const ring = mixC(P.tip, P.glow, step(r, 0.34, 0.24))
              c = mixC(c, r < 0.22 ? (r < 0.09 ? [1, 0.98, 0.95] : dim(P.deep, 0.55)) : ring, step(-r, -0.4, -0.35))
            }
            return c
          },
          { rows: preview ? 22 : 54, cols: preview ? 12 : 30, lanes: 7 },
        )
        // Furry leading vein.
        thorn(
          out,
          Array.from({ length: 7 }, (_, i) => edge((i / 6) * 0.98, 0)),
          [0.085, 0.07, 0.045, 0.012].map((r) => r * unitScale),
          (t) => mixC(P.bone, P.warm, 0.3 + 0.5 * t),
          { steps: 22, sides: 7, finish: 'slick' },
        )
      }
      // A ruff of down hides the joint.
      for (let i = 0; i < (preview ? 12 : 26); i++) {
        const phi = i * 2.4
        const dir = unit([0.35 + 0.6 * Math.cos(phi), 0.5 + 0.6 * Math.sin(phi), 0.75])
        vane(out, [0, 0, -0.04], dir, cross(dir, [1, 0, 0]), (0.34 + 0.16 * kit.rng()) * unitScale * (0.6 + 0.4 * age), 0.055 * unitScale, (t) => mixC(P.warm, P.tip, t), {
          kind: 2,
          seed: i % 16,
          rows: 4,
          point: 0.7,
          curl: [0.12, -0.1, 0],
        })
      }
    },
  }
}

// Trailing veil fins on soft rays.
function koi(kit: Kit): WingShape {
  const { preview, age } = kit
  const P = kit.trim
  return {
    socket: [0, 0, 0],
    k: 0.01,
    arm(f, w, k) {
      const J = (x: number, y: number, z: number, r: number) =>
        [...w(x, y, z), r * k] as [number, number, number, number]
      const skin = { part: PART.wing, blend: 0.08, scale: 0.06 }
      f.chain([J(-12, 12, -14, 27), J(10, -16, 22, 22), J(34, -46, 48, 13)], skin)
      f.cone(J(10, -16, 22, 17), J(48, -14, 48, 10), skin)
    },
    ornaments(out, w) {
      const tips: V[] = [
        [66, -372, 118],
        [150, -372, 160],
        [236, -334, 190],
        [304, -262, 208],
        [344, -170, 212],
        [352, -74, 200],
        [322, 8, 176],
        [262, 62, 142],
      ]
      const rays = tips.map(([x, y, z], i) => {
        const a: V = [24 + 3 * i, -42 + 6 * i, 38 + (i % 2)]
        const grow = 0.62 + 0.38 * age
        const tip = mixV(a, [x, y, z], grow)
        const mid = add(mixV(a, tip, 0.5), [-16 + 2 * i, -26 + 2 * i, 26])
        const late = add(mixV(a, tip, 0.82), [-6, -14, 14])
        return [a, mid, late, tip].map((p) => w(...(p as [number, number, number])))
      })
      const u = Math.hypot(...w(100, 0, 0))
      rays.forEach((r, i) =>
        thorn(out, r, [0.05, 0.038, 0.022, 0.004].map((q) => q * u), (t) => mixC(mixC(P.bone, P.skin, 0.4), P.tip, t), {
          steps: preview ? 9 : 18,
          sides: 6,
          finish: 'slick',
          anchor: [i * 0.001, 0, 0],
        }),
      )
      fan(
        out,
        rays,
        [0.03, -0.05, -0.1],
        (a, v, panel) => {
          const pale = mixC(P.web, P.tip, 0.35 + 0.35 * Math.sin(panel * 1.7 + v * 4))
          const c = mixC(mixC(P.deep, P.web, 0.6), pale, step(v, 0.05, 0.75))
          return mixC(c, mixC(P.glow, P.tip, 0.5), 0.5 * step(v, 0.78, 1) * Math.sin(Math.PI * a))
        },
        { scallop: 0.16, preview, tear: 0.1 },
      )
    },
  }
}

// Two pairs of veined, transparent insect wings.
function lacewing(kit: Kit): WingShape {
  const { preview } = kit
  const P = kit.trim
  const pairs = [
    { axis: [0.42, 0.8, 0.52] as V, side: [0.9, -0.36, 0] as V, L: 3.8, W: 0.95, at: [0, 0, 0] as V },
    { axis: [0.84, 0.34, 0.6] as V, side: [0.3, -0.94, 0] as V, L: 3.1, W: 0.98, at: [0.22, -0.06, 0] as V },
  ]
  return {
    socket: [0, 0, 0],
    k: 0.01,
    ornaments(out, w) {
      const u = Math.hypot(...w(100, 0, 0))
      for (const { axis, side, L, W, at } of pairs) {
        const a = unit(axis),
          b = unit(side),
          n = cross(a, b)
        const edge = (t: number, v: number): V => {
          const swell = Math.sin(Math.PI * Math.min(1, 0.03 + 0.97 * t) ** 0.7) ** 0.7
          const across = (-0.32 + 1.05 * v) * W * swell
          const wave = 0.05 * Math.sin(v * 12) * swell + 0.18 * Math.sin(Math.PI * t) - 0.12 * v
          return add(add(add(at.map((q) => q * u) as V, a, t * L * u), b, across * u), n, wave * u)
        }
        sheet(out, 'gauze', edge, (t, v) => mixC(mixC(P.web, P.tip, 0.4), P.glow, 0.35 * step(t, 0.55, 1) + 0.15 * v), {
          rows: preview ? 20 : 44,
          cols: preview ? 6 : 14,
        })
        thorn(
          out,
          Array.from({ length: 8 }, (_, i) => edge((i / 7) * 0.995, 0)),
          [0.06, 0.042, 0.026, 0].map((r) => r * u),
          (t) => mixC(P.bone, P.warm, t),
          { steps: preview ? 14 : 28, sides: 6, finish: 'slick' },
        )
      }
      thorn(out, [[-0.1 * u, -0.1 * u, -0.12 * u], [0.02 * u, 0, 0.02 * u], [0.14 * u, 0.1 * u, 0.12 * u]], [0.17 * u, 0.15 * u, 0.02], (t) => mixC(P.skin, P.warm, t), {
        steps: 8,
        sides: 10,
        finish: 'slick',
      })
    },
  }
}

// In the order of the wings gene.
export function wingShape(kit: Kit): WingShape | undefined {
  switch (kit.d.wings) {
    case 0:
      return feather(kit)
    case 1:
      return kit.plan.fins ? ray(kit) : bat(kit)
    case 2:
      return moth(kit)
    case 3:
      return koi(kit)
    case 4:
      return foliage(kit)
    case 6:
      return lacewing(kit)
  }
}
