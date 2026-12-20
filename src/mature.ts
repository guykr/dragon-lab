import { MathUtils } from 'three'
import { Part, grad, plus, lerp, type V } from './mesh.ts'
import { maturity, type DNA } from './dna.ts'
import type { Style } from './dragon.ts'
const { sin, cos, PI, sqrt, max, min } = Math
const smooth = MathUtils.smoothstep
export function jawGrowth(d: DNA) {
  return d.body === 5 || d.body === 7 ? 0 : smooth(maturity(d), 0.2, 1)
}

// The lip is a shared curve for both halves of the snout, the gums, and the
// tooth roots. Keep the lower jaw inside it and ease the seam into the cheeks.
export function adultJaw(p: Part, d: DNA, c: Style, nose: number, preview: boolean) {
  const age = jawGrowth(d),
    raptor = d.face === 1,
    broad = d.face === 2
  const fire = d.element === 1 && !raptor,
    sea = d.body === 11
  const length = raptor ? 1.324 + 0.362 * age : nose * 1.417
  const depth = raptor ? 0.937 : broad ? 1.057 : sea ? 0.981 : 1
  const span = length - 0.235
  function profile(t: number) {
    const taper = sqrt(max(0, 1 - t ** (raptor ? 4 : 8)))
    const w =
      (0.77 - 0.405 * t - 0.025 * sin(PI * t) + 0.026 * smooth(t, 0.5, 0.91)) *
      taper *
      (raptor ? 1 - 0.478 * t : broad ? 1 + 0.085 * t : 1)
    const hook = raptor ? smooth(t, 0.911, 1) : 0
    const lip = -0.237 - 0.084 * t - 0.058 * sin(PI * t) + 0.035 * sin(2 * PI * t + 0.46) - 0.137 * hook
    const open = smooth(t, 0.105, 0.88)
    const gap =
      (raptor ? 0.019 : fire ? 0.19 : broad ? 0.131 : sea ? 0.042 : 0.074) * open * (0.61 + 0.39 * age)
    const h =
      (1.076 -
        0.208 * (1 - smooth(t, 0, 0.448)) -
        0.684 * t +
        0.016 * sin(PI * t) +
        0.048 * smooth(t, 0.71, 0.89)) *
      taper
    return { x: -0.235 - span * t, w, lip, gap, h, hook, taper }
  }
  const steps = preview ? 30 : 64
  // Cross section from dorsal keel to the rolled upper lip, dark mouth
  // lining, then outward to the lower lip and around the chin.
  const section = [
    [0, 1.021],
    [0.24, 0.987],
    [0.5, 0.841],
    [0.74, 0.65],
    [0.914, 0.447],
    [0.997, 0.242],
    [1.019, 0.101],
    [1, 0.023],
    [0.979, 0],
    [0.895, -0.004],
    [0.831, -0.45],
    [0.887, -0.975],
    [0.951, -1],
    [0.96, -1.06],
    [0.928, -1.36],
    [0.79, -1.71],
    [0.53, -1.928],
    [0.27, -2.023],
    [0, -2.05],
  ]
  const { ink, dark, skin, light, belly } = c
  const shade = skin.clone().lerp(dark, 0.51)
  const lower = skin.clone().lerp(belly, 0.117)
  const col = [
    light,
    skin,
    skin,
    skin,
    shade,
    skin,
    skin,
    shade,
    ink,
    ink,
    ink,
    ink,
    ink,
    shade,
    skin,
    lower,
    lower,
    lower,
    shade,
  ]
  const hot = skin.clone().lerp(c.gold, 0.63)
  for (const s of [-1, 1]) {
    const xyz: number[] = [],
      uv: number[] = [],
      tri: number[] = []
    const n = section.length
    for (let j = 0; j <= steps; j++) {
      const t = 1 - (1 - j / steps) ** 1.45
      const { x, w, lip, gap, h, taper } = profile(t)
      const inset = (raptor ? 0.133 : 0.033) * smooth(t, 0.32, 1)
      const chin = (0.537 - 0.354 * t) * depth * taper
      for (let k = 0; k < n; k++) {
        const [z, v] = section[k]
        const bottom = v < 0
        const r = bottom ? min(1, -v) : 0
        const y =
          lip +
          (bottom && raptor ? 0.12 * r * smooth(t, 0.911, 1) : 0) +
          (bottom ? -gap * r + min(0, v + 1) * chin : h * v * depth)
        const index = xyz.length / 3
        xyz.push(x + inset * r, y, s * w * z)
        uv.push(t, k)
        if (j * k) tri.push(index - n - 1, index - n, index, index - n - 1, index, index - 1)
      }
    }
    if (s < 0) tri.reverse()
    p.surface(
      xyz,
      uv,
      tri,
      (t, k) => {
        const color = col[k].clone().multiplyScalar(0.92 + 0.104 * cos(2 * PI * t + 0.31 * k))
        if (raptor)
          color.lerp(grad([shade, ink, c.gold, ink], smooth(t, 0.716, 1)), smooth(t, 0.698, 0.966))
        if (fire && k >= 7 && k <= 13)
          color.lerp(hot, smooth(t, 0.22, 0.92) * (k === 7 || k === 13 ? 0.154 : 0.478))
        if (k === 0) color.lerp(skin, 0.59)
        return color
      },
      'armor',
    )
    if (!raptor) {
      const count = preview ? 13 : 21
      for (let j = 0; j < count; j++) {
        const t = 0.277 + 0.723 * sin(((j + 0.47) * PI) / (count * 2))
        const { x, lip, w, gap } = profile(t)
        const fang = (j === 6 || j === 10) && !sea
        const r = min(0.031, 0.014 + span * 0.017 * sqrt(1 - t * t)) * (fang ? 1.44 : 1)
        const len = gap * (fang ? 1.082 : 0.392 + 0.311 * sin(j * 7.61) ** 2) + 0.01
        const at: V = [x, lip, w * 0.963 * s]
        p.tube(
          [
            plus(at, [0, 0.059, -s * 0.048]),
            at,
            plus(at, [0.012, -len * 0.59, -s * 0.009]),
            plus(at, [0.036, -len, -s * 0.023]),
          ],
          [r, r * 0.96, r * 0.62, 0.0001],
          [dark, fire ? hot : lower, c.belly],
          1,
          [0, 0, 1],
          'satin',
          preview ? 5 : 8,
          6,
        )
      }
      if (fire) {
        // Emission stays behind the teeth. Vary the incandescent edge along
        // the bite so it breaks into embers instead of tracing the whole lip.
        const xyz: number[] = [],
          uv: number[] = [],
          tri: number[] = []
        for (let j = 0; j <= 56; j++) {
          const t = 0.24 + (0.76 * j) / 56
          const { x, w, lip, gap } = profile(t)
          for (let k = 0; k < 5; k++) {
            const r = k / 4
            const idx = xyz.length / 3
            xyz.push(x + 0.024, lip - gap * (0.16 + r * 0.78), s * w * (0.906 + 0.018 * sin(j * 0.71)))
            uv.push(t, r)
            if (j * k) tri.push(idx - 6, idx - 5, idx, idx - 6, idx, idx - 1)
          }
        }
        p.surface(
          xyz,
          uv,
          tri,
          (t, r) => {
            const heat =
              (0.827 + 0.25 * cos(73 * t + r * 4) + 0.17 * sin(131 * t)) *
              sin(PI * r) *
              smooth(t, 0.26, 0.64)
            return grad([ink, skin, c.gold, c.white], heat)
          },
          'light',
        )
      }
    }
  }
  const shell = p.batches.get('armor')!.slice(-2)
  // Share the tangent at both centerlines, where the mirrored skins meet.
  for (const g of shell) {
    const normal = g.attributes.normal
    for (let i = 0; i < normal.count; i += section.length) {
      normal.setZ(i, 0)
      normal.setZ(i + section.length - 1, 0)
    }
  }
  // Follow the rise of the nose bridge with broader shield scales.
  // Their roots sit inside the loft, including on the shorter hooked bill.
  for (let i = 0; i < 8; i++) {
    const t = 0.714 - 0.078 * i
    const { x, lip, h, w } = profile(t)
    const y = lip + h * depth * 1.016
    const width = w * (0.22 + (0.12 * i) / 7) * age
    const rise = (0.104 + 0.028 * i) * age
    p.tube(
      [
        [x - 0.102, y - 0.131, 0],
        [x, y - 0.026, 0],
        [x + 0.089, y + 0.033, 0],
        [x + 0.232, y + rise, 0],
      ],
      [0.004, width, width * 0.742, 0.001],
      [shade, skin, skin, skin.clone().lerp(light, 0.291)],
      0.39,
      [0, 1, 0],
      'armor',
      10,
      9,
    )
  }
  return { length, shell }
}

// A row of keeled scales bridges each orbital arch into the horn base.
// The short plates at the inner canthus grow into swept temple spurs.
export function facePlates(p: Part, d: DNA, c: Style, preview: boolean) {
  const a = jawGrowth(d),
    { skin, ink, dark, light, gold } = c
  const bird = d.face === 1,
    sea = d.body === 11
  const edge = skin.clone().lerp(light, 0.37)
  const plate = (from: V, to: V, w: number, normal: V, bend: V) => {
    const mid = plus(lerp(from, to, 0.38), bend)
    p.tube(
      [from, mid, plus(lerp(from, to, 0.74), bend), to],
      [0.39 * w, w, 0.618 * w, 0.001],
      (u, t) => grad([ink, skin, edge, skin], t).multiplyScalar(0.76 + 0.242 * cos(4 * PI * u)),
      0.54,
      normal,
      'armor',
      preview ? 6 : 10,
      preview ? 5 : 10,
    )
  }
  for (const s of [-1, 1]) {
    const Q = (x: number, y: number, z: number): V => [x, y, s * z]
    const N = Q(-0.36, 0.8, 0.63)
    for (let j = 0; j < 8; j++) {
      const t = j / 7
      const at = Q(-0.94 + 0.875 * t, 0.157 + 0.346 * t, 0.436 + 0.26 * sin(t * PI * 0.61))
      const len = (0.266 + 0.315 * t) * a
      plate(
        at,
        plus(at, Q(len, len * (0.64 - 0.24 * t), 0.211 * a)),
        (0.093 + 0.041 * t) * a,
        N,
        Q(-0.028, 0.087 * a, 0.112 * a),
      )
    }
    // Zygomatic ridge following the lower corner of the eye.
    p.tube(
      [
        Q(-0.83, -0.197, 0.527),
        Q(-0.591, -0.151, 0.752),
        Q(-0.245, -0.076, 0.885),
        Q(0.189, 0.024, 0.945),
        Q(0.414, 0.144, 1.004),
      ],
      [0.019, 0.054, 0.091, 0.054, 0.001].map((w) => w * a),
      [dark, skin, skin, edge],
      0.81,
      Q(0, 0, 1),
      'armor',
      10,
      18,
    )
    for (let j = 0; j < 5; j++) {
      const t = j / 4
      const at = Q(-0.621 + 0.131 * j, -0.236 - 0.046 * t, 0.689 + 0.144 * sin(t * PI * 0.69))
      plate(
        at,
        plus(at, Q(0.394 * a, 0.08 * a, 0.22 * a)),
        0.106 * a,
        Q(-0.23, 0.07, 1),
        Q(0, 0.018, 0.062),
      )
    }
    // A feathered crest, a wide swim fin, or shorter defensive cheek fins.
    if (bird) {
      for (let layer = 0; layer < 3; layer++) {
        for (let i = 0; i < 8; i++) {
          const t = i / 7
          const start = Q(-0.251 - 0.088 * layer, 0.591 - 1.038 * t, 0.61 + 0.154 * sin(PI * t))
          const len = (1.305 - 0.316 * layer + 0.114 * sin(i * 3.81)) * a
          const end = plus(start, Q(len, len * (0.693 - 1.019 * t), (0.43 + 0.091 * layer) * a))
          p.blade(
            start,
            end,
            (0.117 - 0.014 * layer) * a,
            [ink, dark, skin, layer === 1 ? light : edge, skin],
            Q(-0.413, 0, 1),
            Q(0.047, -0.085, 0.151),
            0.292,
            'plume',
          )
        }
      }
    } else if (d.body === 10 || sea) {
      const roots: V[] = [],
        tips: V[] = []
      for (let j = 0; j < 6; j++) {
        const t = j / 5
        const from = Q(-0.314 + 0.263 * t, 0.31 - 0.812 * t, 0.706 + 0.088 * sin(PI * t))
        const reach = (sea ? 1.626 : 0.916) * (1 - 0.696 * t + 0.055 * cos(j * 3.2)) * a
        roots.push(from)
        tips.push(plus(from, Q(reach, (0.505 - 1.032 * t) * a, (0.692 - 0.427 * t) * a)))
      }
      // Scalloped membrane, with a cupped leading edge between each rib.
      for (let j = 0; j < 5; j++) {
        const pos: number[] = [],
          uv: number[] = [],
          tri: number[] = []
        for (let v = 0; v <= 8; v++)
          for (let u = 0; u <= 10; u++) {
            const t = u / 10,
              r = v / 8,
              arc = sin(PI * t)
            const start = lerp(roots[j], roots[j + 1], t)
            const end = lerp(tips[j], tips[j + 1], t)
            const q = lerp(start, end, r * (1 - 0.219 * arc * r ** 3))
            const k = pos.length / 3
            pos.push(...plus(q, Q(0, -0.034 * r * arc, 0.076 * sin(r * PI) - 0.031 * r * arc)))
            uv.push(t, r)
            if (u * v) tri.push(k - 12, k - 11, k, k - 12, k, k - 1)
          }
        p.surface(
          pos,
          uv,
          tri,
          (u, v) =>
            grad([ink, skin, sea ? light : edge, dark], v).multiplyScalar(
              0.48 + 0.411 * sin(PI * u) + 0.102 * sin(51 * u),
            ),
          'satin',
        )
      }
      for (let j = 0; j < 6; j++) {
        const start = roots[j],
          end = tips[j]
        p.tube(
          [start, plus(lerp(start, end, 0.431), Q(0.015, 0, 0.088)), end],
          [0.084, 0.042, 0.001].map((w) => w * a),
          [dark, skin, edge, sea ? light : skin],
          0.87,
          Q(0, 0, 1),
          'armor',
          10,
          14,
        )
      }
    }
    if (bird && d.body === 12) {
      // An openwork diadem replaces the circular hatchling crown.
      for (let i = 0; i < 3; i++) {
        const start = Q(-0.64 + i * 0.139, 0.506 + i * 0.021, 0.036 + i * 0.167)
        p.tube(
          [
            start,
            plus(start, Q(0.041, 0.198, 0.071)),
            plus(start, Q(0.193, 0.301, 0.163)),
            plus(start, Q(0.224, 0.59 - 0.081 * i, 0.106)),
          ],
          [0.012, 0.024, 0.017, 0.001],
          [dark, gold, gold, light],
          1,
          [1, 0, 0],
          'gold',
          8,
          14,
        )
      }
    }
  }
  // The central line of the forehead continues up into a serrated crest.
  if (d.body >= 10) {
    for (let j = 0; j < 7; j++) {
      const t = j / 6,
        x = -1.037 + t * 1.312
      const y = 0.087 + 0.486 * sin(t * PI * 0.619)
      const start: V = [x, y, 0]
      const length = a * (0.286 + (0.611 + (bird ? 0.153 : 0)) * t)
      const end = plus(start, [
        length * 0.521,
        length * (bird ? 1.562 * t : 1.05 + 0.133 * sin(j * 2.3)),
        0,
      ])
      if (bird && j < 3) continue
      if (bird)
        p.blade(
          start,
          end,
          0.147 * a,
          [ink, skin, light, skin],
          [0, 0, 1],
          [-0.053, 0.011, 0],
          0.34,
          'plume',
        )
      else
        p.tube(
          [start, lerp(start, end, 0.402), end],
          [0.115 * a, (0.082 + 0.051 * t) * a, 0.001],
          [dark, skin, edge],
          0.77,
          [0, 0, 1],
          'armor',
          9,
          12,
        )
    }
  }
}
