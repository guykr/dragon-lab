import { Color } from 'three'
import { type V, Part, grad, lerp, plus } from './mesh.ts'
import { maturity, type DNA } from './dna.ts'
import type { Style } from './dragon.ts'
const { sin, cos, PI, abs } = Math
const sides = [-1, 1]
const rgb = (x: number) => new Color(x)

// Convex cornea with a dark limbal ring. The striae radiate from the pupil,
// independent of UV seams on the skull. The lids follow a slanted almond curve.
export function eye(p: Part, lids: Part, d: DNA, c: Style, s: number, preview: boolean) {
  const a = maturity(d),
    r = 0.258 - 0.039 * a,
    h = 0.263 - 0.104 * a
  const lens = (u: number, v: number, z: number): V => [
    -0.693 + 0.684 * r * u - 0.729 * z,
    0.087 + 0.026 * a + h * v + 0.084 * u * a,
    s *
      (0.647 +
        0.729 * r * u +
        0.684 * z +
        (d.face === 0 || d.face === 3 ? 0.068 : 0) * (0.54 - 0.51 * v)),
  ]
  const iris = (u: number, v: number) => {
    const radius = Math.hypot(u, v)
    const theta = Math.atan2(v, u)
    const slit = Math.hypot((u + 0.066) / (0.487 - 0.295 * a), (v - 0.022) / (0.55 + 0.116 * a))
    const sparkle = sin(theta * 31 + radius * 3) * sin(theta * 19 - radius * 8)
    const shade = 0.571 - 0.48 * v + 0.133 * sparkle + 0.126 * cos(61 * theta)
    const pigment = c.iris
      .clone()
      .lerp(c.white, 0.022 + 0.054 * sparkle)
      .multiplyScalar(shade)
    const limbus = grad([pigment, c.ink, c.black], (radius - 0.8) * 5.6)
    const shadeTop = rgb(0x161320).lerp(rgb(0x04030b), 0.62 - v)
    const col = grad([shadeTop, shadeTop, limbus], (slit - 0.798) * 4.65)
    // Broad reflection of the key light and the cooler sky.
    const softbox = Math.exp(-((u + 0.22) ** 2 / 0.16 + (v - 0.52) ** 2 / 0.029))
    return col.lerp(rgb(0xb0ceef), softbox * 0.38 + Math.max(0, v) * 0.05)
  }
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  const segments = preview ? 48 : 112,
    rings = preview ? 12 : 24
  for (let i = 0; i <= rings; i++) {
    const t = i / rings
    for (let j = 0; j <= segments; j++) {
      const phi = (2 * PI * j) / segments,
        u = t * cos(phi),
        v = t * sin(phi) * (1 - 0.47 * a * abs(cos(phi)))
      pos.push(...lens(u, v, 0.025 + 0.089 * (1 - t * t)))
      uv.push(u, v)
      const k = i * (segments + 1) + j
      if (i * j) idx.push(k - segments - 2, k - segments - 1, k, k - segments - 2, k, k - 1)
    }
  }
  p.surface(pos, uv, idx, iris, 'light')
  for (const [u, v, w] of [
    [-0.34, 0.39, 0.04],
    [-0.11, 0.48, 0.015],
    [0.36, -0.47, 0.012],
  ]) {
    const q = w * (0.78 - 0.35 * a)
    p.oval(
      lens(u, v, 0.031 + 0.089 * (1 - u * u - v * v)),
      [q, q * 0.89, q * 0.52],
      c.white,
      [0, -0.82 * s, 0],
      'light',
      10,
    )
  }
  for (const upper of [-1, 1]) {
    const edge: V[] = [],
      rim: V[] = [],
      width: number[] = []
    for (let i = 0; i <= 12; i++) {
      const t = (PI * i) / 12,
        x = cos(t),
        y = upper * sin(t) * (1 - 0.47 * a * abs(x))
      edge.push(lens(x, y, 0.061))
      rim.push(lens(x * 1.07, y * 1.09, 0.009))
      width.push(0.037 + 0.022 * sin(t))
    }
    lids.tube(rim, width, [c.dark, upper > 0 ? c.skin : c.light, c.dark], 1, [0, 0, 1], 'hide', 8, 16)
    lids.tube(
      edge,
      width.map((w) => w * 0.413),
      c.black,
      1,
      [0, 0, 1],
      'satin',
      7,
      16,
    )
  }
  lids.tube(
    [
      lens(-1.38, 0.37, -0.084),
      lens(-0.87, 0.87, 0.009),
      lens(0, 1.106, 0.024),
      lens(0.91, 0.98, 0.037),
      lens(1.98, 0.47, -0.11),
    ],
    [0.022, 0.041 + 0.053 * a, 0.059 + 0.041 * a, 0.06 + 0.072 * a, 0.003],
    [c.skin, c.light, c.skin],
    1,
    [0, 0, 1],
    'hide',
  )
}

// Mandible hinged behind the cheek. Both tooth rows follow its opening.
export function muzzle(p: Part, d: DNA, c: Style, nose: number) {
  const a = maturity(d),
    cat = d.face === 2
  const gape = 0.277 * a ** 1.6
  const length = nose * 1.405,
    w = cat ? 0.482 : 0.603
  const tip = -length
  const jaw: V[] = [
    [-0.26, -0.36, 0],
    [-0.66, -0.503, 0],
    [tip * 0.74, -0.551 - gape * 0.62, 0],
    [tip * 0.92, -0.495 - gape, 0],
    [tip, -0.39 - gape, 0],
  ]
  for (const o of jaw) o[1] += 0.053 * (1 - a)
  if (a >= 0.24)
    p.tube(
      jaw,
      [0.268, 0.265, 0.218, 0.144, 0.033],
      [c.skin, c.belly, c.belly, c.light],
      cat ? 1.97 : 2.24,
      [0, 0, 1],
      'hide',
      24,
      30,
    )
  if (a >= 0.24)
    p.tube(
      [
        [-0.57, -0.29, 0],
        [tip * 0.76, -0.374 - gape * 0.31, 0],
        [tip * 0.9, -0.392 - gape * 0.47, 0],
        [tip, -0.36 - gape * 0.54, 0],
      ],
      [0.08, 0.108 + gape * 0.46, 0.084 + gape * 0.42, 0.018],
      [c.black, rgb(0x421822), c.black],
      (w * 0.91) / (0.108 + gape * 0.46),
      [0, 0, 1],
      'satin',
      20,
    )
  for (const s of sides) {
    const Q = (x: number, y: number, z: number): V => [x, y, z * s]
    const lip: V[] = [
      Q(tip * 0.977, -0.3, 0.01),
      Q(tip * 0.946, -0.351, 0.321),
      Q(tip * 0.82, -0.377, w * 0.941),
      Q(tip * 0.665, -0.334, w * 1.06),
      Q(-0.58, -0.274, w * 0.94),
    ]
    if (a >= 0.24) p.tube(lip, [0.008, 0.013, 0.018, 0.014, 0.002], c.ink, 1, [0, 1, 0], 'satin', 8)
    if (a >= 0.24) {
      for (let j = 0; j < 7; j++) {
        const o = lerp(lip[1], lip[3], j / 6)
        o[1] -= 0.053
        o[2] += s * (sin((j * PI) / 6) * 0.056 + 0.019)
        const len = (j === 3 ? 0.414 : j === 5 ? 0.261 : 0.146) * a + 0.022
        p.tube(
          [
            plus(o, [0, 0.12, -s * 0.097]),
            plus(o, [0.021, -len * 0.49, 0.029 * s]),
            plus(o, [0.06, -len, 0.018 * s]),
          ],
          [j === 3 ? 0.076 : 0.048, j === 3 ? 0.06 : 0.034, 0],
          [c.belly, c.white, c.white],
          1,
          [0, 0, 1],
          'satin',
          8,
          6,
        )
      }
    }
    if (!cat) {
      const nostril = Q(tip * 0.92, -0.063, 0.315)
      p.oval(nostril, [0.097, 0.053, 0.086], c.dark, [0, s * 0.32, -0.51], 'hide')
      p.oval(
        plus(nostril, [-0.016, 0.017, 0.018 * s]),
        [0.077, 0.046, 0.072],
        c.black,
        [0, s * 0.32, -0.51],
        'satin',
      )
    }
  }
  if (cat) {
    const o: V = [tip, -0.137, 0]
    p.oval(o, [0.128, 0.101, 0.166], c.ink, [0, 0, -0.29], 'gloss')
    for (const s of sides) p.oval(plus(o, [-0.086, 0.001, 0.079 * s]), [0.041, 0.038, 0.047], c.black)
    p.tube([o, [tip - 0.024, -0.24, 0], [tip, -0.35, 0]], [0.02, 0.01, 0.007], c.ink)
  }
}

export function sweptHorn(p: Part, c: Style, d: DNA, s: number) {
  const a = maturity(d),
    k = d.horns / 100
  const path: V[] = []
  const width: number[] = []
  const wolf = d.body === 10,
    blue = d.body === 11
  const colors = blue
    ? [c.dark, c.skin, c.light]
    : wolf
      ? [c.ink, c.dark, c.ink, c.dark]
      : [c.dark, c.gold, c.gold, c.belly]
  for (let i = 0; i <= 48; i++) {
    const t = i / 48,
      growth = (1 + 0.91 * a) * k
    path.push([
      0.041 + (0.966 * t + 0.155 * sin(t * PI)) * growth,
      0.533 + (0.39 * t + 0.315 * t ** 5) * growth,
      s * (0.47 + (0.413 * sin(t * PI * 0.67) + 0.11 * t) * growth),
    ])
    width.push((0.25 + 0.056 * a) * (1 - t) ** 0.864 * (1 + 0.042 * cos(2 * PI * t * 12)))
  }
  p.tube(
    path,
    width,
    (u, t) =>
      grad(colors, t).multiplyScalar(0.84 + 0.11 * sin(71 * u + t * 6) + 0.15 * cos(t * PI * 24)),
    1,
    [0, 0, 1],
    blue ? 'hide' : wolf ? 'satin' : 'gold',
    22,
    64,
  )
  if (!blue)
    for (let j = 6; j < 38; j += 4) {
      const o = path[j],
        w = width[j]
      const row: V[] = []
      for (let n = 0; n <= 18; n++) {
        const theta = (n * PI) / 9
        row.push(plus(o, [-0.33 * w * cos(theta), 0.939 * w * cos(theta), s * w * sin(theta)]))
      }
      p.tube(row, [0.012, 0.009, 0.012], wolf ? c.dark : c.gold, 1, [1, 0, 0], 'gold', 5, 20)
    }
}
