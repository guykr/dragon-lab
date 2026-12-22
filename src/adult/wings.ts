import type { V } from '../mesh.ts'
import { add, cross, curve, dim, mixC, mixV, step, sub, thorn, unit, vane, type Rgb } from '../plating.ts'
import { hex } from './tones.ts'
import { PART, type Kit, type WingShape } from './types.ts'
import { blossom, fan, sheet } from './webs.ts'

const nail = (kit: Kit) => (t: number) => mixC(kit.palette.claw, hex('8d7a62'), t ** 1.5 * 0.7)

// Leathery wing with a heavy arm, from the Ember sheet.
function bat(kit: Kit): WingShape {
  const { d, age, spikes, bone } = kit
  const P = kit.trim
  const fire = (d.echo ?? d.element) === 1
  const web = (u: number, v: number, panel: number): Rgb => {
    const arch = Math.sin(Math.PI * u)
    const ember = arch * step(v, 0.12, 0.5) * (1 - 0.65 * step(v, 0.72, 1))
    const base = mixC(P.bone, P.web, 0.1 + 0.9 * ember)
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
      f.cone(J(736, 580, 36, 27), J(772, 524, 66, 23), skin)
      f.cone(J(772, 524, 66, 23), J(793, 484, 86, 16), skin)
      f.cone(J(752, 540, 62, 17), J(786, 500, 84, 14), { ...skin, blend: 0.06 })
      f.cone(J(793, 484, 86, 16), J(752, 408, 102, 14), skin)
      f.cone(J(752, 408, 102, 14), J(722, 350, 114, 12), skin)
      // Flexor along the back of the forearm.
      f.cone(J(797, 470, 92, 15), J(762, 408, 108, 10), { ...skin, blend: 0.03 })
      f.cone(J(762, 408, 108, 10), J(730, 356, 117, 7), { ...skin, blend: 0.03 })
      f.cone(J(782, 500, 74, 17), J(800, 482, 80, 11), { ...skin, blend: 0.05 })
      f.ball(J(724, 350, 114, 16), skin)
      f.cone(J(722, 350, 114, 13), J(700, 340, 114, 10), skin)
    },
    fingers: [
      [
        [724, 350, 114],
        [892, 394, 205],
        [994, 492, 222],
        [1046, 674, 176],
      ],
      [
        [726, 352, 114],
        [858, 420, 174],
        [934, 512, 184],
        [984, 626, 148],
      ],
      [
        [728, 354, 114],
        [822, 455, 146],
        [874, 535, 142],
        [910, 608, 112],
      ],
    ],
    inner: [
      [728, 356, 113],
      [752, 408, 102],
      [788, 476, 87],
      [800, 520, 72],
      [810, 560, 58],
      [822, 600, 46],
    ],
    claws: 40,
    thickness: 9.5,
    knuckles: [0.38, 0.65],
    web,
    k: 0.01,
    ornaments(out, w) {
      const q = w(712, 344, 114)
      thorn(
        out,
        [q, add(q, w(690, 332, 112), 1), w(684, 330, 112), w(662, 354, 108)].filter((_, i) => i !== 1),
        [0.115, 0.085, 0].map((r) => r * (0.6 + 0.4 * age)),
        nail(kit),
        { steps: 10, sides: 9 },
      )
      for (let i = 0; i < 6; i++) {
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
  const { age } = kit
  const P = kit.trim
  const web = (u: number, v: number, panel: number): Rgb => {
    const arch = Math.sin(Math.PI * u)
    // Teal light in the middle of each panel, lavender toward the body.
    const teal = arch * step(v, 0.15, 0.45) * (1 - 0.5 * step(v, 0.7, 1))
    const lilac = mixC(P.web, hex('8d90bd'), 0.6 * step(Math.sin(v * 5 + panel * 1.7 + u * 2), -0.3, 1))
    return mixC(mixC(P.bone, lilac, 0.25 + 0.55 * arch + 0.3 * v), mixC(P.web, P.tip, 0.2), 0.7 * teal)
  }
  return {
    socket: [728, 508, 44],
    arm(f, w, k) {
      const J = (x: number, y: number, z: number, r: number) =>
        [...w(x, y, z), r * k] as [number, number, number, number]
      const skin = { part: PART.wing, blend: 0.08, scale: 0.056 }
      f.cone(J(716, 510, 34, 24), J(762, 496, 66, 21), skin)
      f.cone(J(762, 496, 66, 21), J(804, 478, 86, 15), skin)
      f.cone(J(744, 488, 60, 13), J(798, 468, 84, 10), { ...skin, blend: 0.03 })
      f.cone(J(804, 478, 86, 15), J(800, 408, 108, 16), skin)
      f.cone(J(800, 408, 108, 16), J(786, 336, 130, 11), skin)
      f.cone(J(812, 462, 90, 11), J(806, 392, 115, 9), { ...skin, blend: 0.03 })
      f.ball(J(787, 332, 130, 13), skin)
      f.cone(J(787, 332, 130, 11), J(775, 316, 130, 8), skin)
    },
    fingers: [
      [
        [787, 332, 130],
        [884, 386, 186],
        [958, 496, 213],
        [952, 740, 190],
      ],
      [
        [789, 334, 130],
        [858, 400, 165],
        [910, 505, 178],
        [912, 702, 152],
      ],
      [
        [790, 336, 130],
        [832, 420, 146],
        [864, 512, 148],
        [856, 642, 116],
      ],
    ],
    inner: [
      [792, 340, 129],
      [803, 408, 108],
      [806, 474, 87],
      [798, 530, 72],
      [794, 584, 58],
      [796, 640, 36],
    ],
    claws: 40,
    thickness: 8.6,
    knuckles: [0.33, 0.62],
    web,
    k: 0.0074,
    ornaments(out, w) {
      thorn(
        out,
        [w(778, 320, 130), w(767, 306, 129), w(752, 305, 127)],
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
        { long: 1, n: preview ? 12 : 19, from: 0.04, lift: 0, w: 21, tone: 0 },
        { long: 0.6, n: preview ? 11 : 20, from: 0.02, lift: 5, w: 16, tone: 0.16 },
        { long: 0.6, n: preview ? 8 : 18, from: 0.02, lift: -6, w: 16, tone: 0.1 },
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
              const lit = mixC(P.web, P.tip, 0.06 + tone + 0.5 * mottle ** 3)
              const c = mixC(dark, lit, step(v, 0.08, 0.8) * (0.55 + 0.45 * mottle))
              return dim(mixC(c, P.deep, 0.35 * step(v, 0.82, 1) * hand), (0.62 + 0.38 * step(v, 0, 0.35)) * (0.95 + 0.09 * x))
            },
            {
              seed: Math.floor(rng() * 16),
              rows: preview ? 6 : 11,
              point: 0.36 + 0.25 * hand,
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
