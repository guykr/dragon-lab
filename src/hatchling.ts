import { Color, TorusGeometry } from 'three'
import { Part, grad, plus, lerp, type V } from './mesh.ts'
import type { Style } from './dragon.ts'
import { random, type DNA } from './dna.ts'
const { sin, cos, PI } = Math

// Interpolate curved finger bones first so adjacent panels share an edge.
// Draw the free edge back into the web between the tips.
function fan(
  p: Part,
  roots: V[],
  tips: V[],
  bows: V[],
  s: number,
  c: Style,
  soft: number,
  cheek = false,
) {
  const { skin, light, dark, belly } = c
  const bone = (j: number, t: number) =>
    plus(lerp(roots[j], tips[j], t), bows[j].map((v) => 4 * t * (1 - t) * v) as V)
  for (let j = 0; j < tips.length; j++) {
    const r = cheek ? 0.058 : j === 0 ? 0.09 : 0.052
    p.tube(
      Array.from({ length: 7 }, (_, k) => bone(j, k / 6)),
      [r * 1.31, r * 0.87, r * 0.63, r * 0.343, 0.002],
      (u, v) =>
        grad([dark, skin, skin, light], v).multiplyScalar(
          (0.92 + 0.096 * sin(PI * u * 12 + v * 11) + 0.041 * cos(PI * u * 18 - v * 31)) *
            (1 - 0.24 * sin(PI * v)),
        ),
      0.81,
      [0, 0, 1],
      'satin',
      10,
      18,
    )
    if (!j) continue
    const pos: number[] = [],
      uv: number[] = [],
      idx: number[] = []
    const cols = 16
    for (let k = 0; k <= 16; k++)
      for (let i = 0; i <= cols; i++) {
        const u = i / cols,
          v = k / 16
        const arc = sin(PI * u)
        const t = v * (1 - soft * arc * v ** 3)
        const a = lerp(bone(j - 1, t), bone(j, t), u)
        a[2] += s * arc * sin(PI * t) * (cheek ? 0.031 : 0.069)
        // Folds radiate from the wrist, flattening at each finger.
        a[2] +=
          s *
          arc *
          t *
          (cheek ? 0.009 : 0.023) *
          (sin(u * PI * 6 + t * 5) + 0.45 * cos(u * PI * 10 - t * 7))
        const q = pos.length / 3
        pos.push(...a)
        uv.push(u, v)
        if (i * k) idx.push(q - cols - 2, q - cols - 1, q, q - cols - 2, q, q - 1)
      }
    p.surface(
      pos,
      uv,
      idx,
      (u, v) => {
        const edge = sin(PI * u)
        const tint = grad([dark, skin, light, belly], 0.1 + v * (0.28 + 0.51 * edge))
        return tint.multiplyScalar(
          (0.52 + 0.41 * edge) * (0.92 + 0.082 * sin(u * 58 + v * 4) + 0.063 * sin(u * 99 - v * 2)),
        )
      },
      'web',
    )
  }
}

export function hatchlingWing(p: Part, d: DNA, c: Style, s: number) {
  const wolf = d.body === 10
  const Q = (x: number, y: number, z: number): V => [x, y, z * s]
  const wrist = Q(0.61, 1.29, 1.07)
  const hand = Q(0.834, 1.365, 1.213)
  const membrane = wolf
    ? {
        ...c,
        dark: new Color(0x2d2226),
        skin: new Color(0x604d46),
        light: new Color(0xa4816d),
        belly: new Color(0xffd7ab),
      }
    : c
  const tips = [
    Q(2.39, 0.41, 1.92),
    Q(1.99, -0.03, 1.91),
    Q(1.43, -0.36, 1.64),
    Q(0.83, -0.404, 1.24),
    Q(0.36, -0.257, 0.66),
    Q(0, 0, 0),
  ]
  const bows = [
    Q(0.27, 0.31, 0.115),
    Q(0.085, 0.171, 0.129),
    Q(0.018, 0.097, 0.133),
    Q(-0.049, 0.074, 0.127),
    Q(-0.011, 0.018, 0.082),
    Q(-0.039, -0.102, 0.09),
  ]
  fan(
    p,
    tips.map(() => wrist),
    tips,
    bows,
    s,
    membrane,
    0.21,
  )
  p.tube(
    [Q(0, 0, 0), Q(0.085, 0.26, 0.42), Q(0.32, 0.57, 0.746), wrist, hand],
    [0.166, 0.114, 0.085, 0.09, 0.002],
    (u, v) =>
      grad([c.skin, membrane.skin, membrane.dark, membrane.skin], v).multiplyScalar(
        0.94 + 0.116 * cos(PI * u * 10 + v * 11) + 0.076 * sin(v * 138 + 4 * u),
      ),
    0.89,
    [0, 0, 1],
    'satin',
    14,
    27,
  )
}

// The dorsal sail flows into the finer scalloped gill fans on each side.
export function gills(p: Part, c: Style, s: number, crest: number) {
  const Q = (x: number, y: number, z: number): V => [x, y, z * s]
  const roots = [
    Q(-0.466, 0.37, 0.505),
    Q(-0.512, 0.292, 0.594),
    Q(-0.422, 0.031, 0.61),
    Q(-0.283, -0.19, 0.593),
    Q(-0.047, -0.39, 0.551),
    Q(0.087, -0.51, 0.427),
  ]
  const tips = [
    Q(0.32 + 0.76 * crest, 0.566 + 0.453 * crest, 0.663 + 0.268 * crest),
    Q(0.81, 0.433, 1.009),
    Q(1.027, 0.145, 1.076),
    Q(0.839, -0.184, 1.002),
    Q(0.696, -0.508, 0.939),
    Q(0.439, -0.69, 0.655),
  ]
  fan(
    p,
    roots,
    tips,
    [
      Q(0.041, 0.123, 0.05),
      Q(0.01, 0.022, 0.052),
      Q(-0.012, 0.04, 0.088),
      Q(-0.029, 0.026, 0.079),
      Q(0.019, 0.022, 0.084),
      Q(0.033, -0.014, 0.073),
    ],
    s,
    c,
    0.24,
    true,
  )
  p.tube(
    [
      Q(-0.425, 0.426, 0.384),
      Q(0.071, 0.512, 0.586),
      Q(0.178 + 0.401 * crest, 0.62 + 0.249 * crest, 0.641 + 0.132 * crest),
      tips[0],
    ],
    [0.106, 0.287, 0.162, 0.012],
    [c.skin, c.skin, c.skin, c.light],
    0.845,
    [0, 0, 1],
    'pearl',
    22,
    26,
  )
  // Blend the top rays into the brow and temple.
  for (let i = 1; i < 4; i++)
    p.tube(
      [
        Q(-0.547, 0.518 - i * 0.205, 0.536),
        Q(-0.226, 0.544 - i * 0.195, 0.746),
        Q(0.269, 0.534 - i * 0.218, 0.952),
        tips[i],
      ],
      [0.036, 0.081 - 0.009 * i, 0.049, 0.002],
      [c.dark, c.skin, c.skin, c.light],
      0.79,
      [0, 0, 1],
      'pearl',
      12,
      24,
    )
}

export function flukes(p: Part, c: Style, o: V, age = 0) {
  // Share the equator between lobes so both the normal and the light
  // diffusion are continuous when seen from behind.
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  for (let i = -24; i <= 24; i++) {
    const t = Math.abs(i) / 24
    const x = 0.454 * t ** 1.74 - 0.073 * t
    const y = Math.sign(i) * (0.633 * t + 0.037 * sin(PI * t))
    for (let j = 0; j < 24; j++) {
      const a = (PI * j) / 12,
        q = pos.length / 3
      pos.push(
        o[0] +
          x * (1 + age * 0.21) +
          y * age * 0.46 +
          cos(a) * (0.194 - 0.158 * t + 0.033 * cos(PI * t)) * (1 - t ** 5),
        o[1] + y * (1 + age * 0.39),
        o[2] + age * (x * 0.41 - y * 0.22) + 0.154 * (1 - t ** 1.3) * sin(a),
      )
      uv.push(j / 24, t)
      if (i > -24) {
        const r = q + (j === 23 ? -23 : 1)
        idx.push(q - 24, q, r - 24, r - 24, q, r)
      }
    }
  }
  p.surface(
    pos,
    uv,
    idx,
    (u, t) =>
      grad([c.skin, c.skin, c.light], t).multiplyScalar(
        0.78 + 0.23 * Math.abs(sin(2 * PI * u)) + 0.036 * sin(51 * u + 2 * t),
      ),
    'satin',
  )
}

export function plumage(p: Part, d: DNA, c: Style, s: number) {
  const Q = (x: number, y: number, z: number): V => [x, y, z * s]
  const rng = random(d.seed + 389)
  const { light, dark, belly, skin, gold } = c
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 9; i++) {
      const t = i / 8
      const from = Q(-0.166 - 0.126 * row, 0.54 - 0.978 * t, 0.538 + 0.171 * sin(t * PI))
      const length = (1.227 - 0.249 * row) * (0.87 + 0.137 * rng())
      const tip = plus(
        from,
        Q(length, length * (0.55 - 0.804 * t) + 0.132 * rng(), 0.372 + 0.063 * row + 0.083 * rng()),
      )
      const pale = (i + row) % 4 === 1
      p.blade(
        from,
        tip,
        0.126 - 0.017 * row + 0.012 * rng(),
        [dark, skin, pale ? belly : light, pale ? light : skin, light],
        Q(-0.24, 0, 1),
        Q(0.066, -0.032 - 0.129 * rng(), 0.105),
        0.176,
        'plume',
      )
      if (!row && i % 2 === 0 && i < 8)
        p.tube(
          [from, lerp(from, tip, 0.69), plus(tip, Q(0.162, 0.119, 0.004))],
          [0.053, 0.044, 0],
          [dark, gold, light],
          0.67,
          [0, 1, 0],
          'gold',
          7,
          14,
        )
    }
}

export function crown(p: Part, c: Style) {
  const { gold, ink, light } = c
  const firstGold = p.batches.get('gold')?.length ?? 0
  const firstGem = p.batches.get('gloss')?.length ?? 0
  const burnish = new Color(0xa65210),
    sun = new Color(0xffdc80)
  const at = (a: number, y: number, r: number): V => [-0.32 - r * cos(a), y, r * sin(a)]
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  for (let i = 0; i <= 120; i++) {
    const a = (i * PI) / 60
    const point = (1 - Math.abs(sin(4 * a))) ** 1.63
    for (let k = 0; k <= 6; k++) {
      const v = k / 6,
        q = pos.length / 3
      pos.push(
        ...at(a, 0.747 + v * (0.251 + point * (0.231 + 0.066 * cos(8 * a))), 0.305 + 0.06 * v * v),
      )
      uv.push(i / 120, v)
      if (i * k) idx.push(q - 8, q - 7, q, q - 8, q, q - 1)
    }
  }
  p.surface(
    pos,
    uv,
    idx,
    (u, v) =>
      grad([ink, burnish, gold, burnish, sun], v).multiplyScalar(0.86 + 0.139 * cos(128 * PI * u)),
    'gold',
  )
  for (const y of [0.784, 0.871, 0.945]) {
    p.add(
      new TorusGeometry(0.313 + (y - 0.784) * 0.1, y === 0.871 ? 0.009 : 0.016, 8, 48)
        .rotateX(PI / 2)
        .translate(-0.32, y, 0),
      [burnish, gold, sun],
      'gold',
    )
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4
    p.oval(at(a, 1.293, 0.362), [0.021, 0.032, 0.021], sun, [0, 0, 0], 'gold', 9)
    for (const j of [-1, 1])
      p.tube(
        [at(a + j * 0.371, 0.982, 0.352), at(a + j * 0.154, 1.048, 0.364), at(a, 1.287, 0.364)],
        [0.013, 0.009, 0.006],
        [gold, sun, gold],
        1,
        [0, 1, 0],
        'gold',
        6,
        10,
      )
    p.oval(at(a, 1.016, 0.354), [0.046, 0.074, 0.046], gold, [0, 0, 0], 'gold', 10)
    p.oval(
      at(a, 1.017, 0.375),
      [0.031, 0.063, 0.031],
      i % 2 ? light : new Color(0xc8210d),
      [0, 0, 0],
      'gloss',
      10,
    )
  }
  // Tiny raised lozenges on the lower band catch the moving key light.
  for (let i = 0; i < 32; i++) {
    const a = (i * PI) / 16
    const b = at(a, 0.904, 0.334)
    p.oval(b, [0.014, 0.024, 0.014], i % 4 ? gold : sun, [0, 0, 0], 'gold', 7)
    const arch = [at(a - 0.097, 0.868, 0.331), at(a, 0.93, 0.339), at(a + 0.097, 0.868, 0.331)]
    p.tube(arch, [0.005, 0.007, 0.005], sun, 1, [0, 1, 0], 'gold', 5, 5)
  }
  // Set the circlet into the down at the slope of the forehead.
  for (const piece of [
    ...p.batches.get('gold')!.slice(firstGold),
    ...p.batches.get('gloss')!.slice(firstGem),
  ]) {
    piece.translate(0.32, -0.747, 0).scale(0.863, 0.85, 0.863).rotateZ(0.196).translate(-0.36, 0.764, 0)
  }
}
