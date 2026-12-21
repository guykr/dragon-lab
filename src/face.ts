import { blendMuzzle } from './junction.ts'
import { adultJaw, flex, jawGrowth } from './mature.ts'
import { MathUtils, Color, Vector3, Ray, type BufferGeometry } from 'three'
import { type V, Part, grad, lerp, plus } from './mesh.ts'
import { maturity, type DNA } from './dna.ts'
import type { Style } from './dragon.ts'
const { sin, cos, PI, abs } = Math
const sides = [-1, 1]
const rgb = (x: number) => new Color(x)

// Locate a pore on the actual sculpt, including combinations with unusually
// long muzzles. A curled rim surrounds the shadowed interior of each naris.
function nostril(
  p: Part,
  g: BufferGeometry,
  at: V,
  axis: V,
  w: number,
  pigment: Color,
  c: Style,
  slit = false,
) {
  const n = new Vector3(...axis).normalize(),
    o = new Vector3(...at)
  const ray = new Ray(o.clone().addScaledVector(n, 0.38), n.clone().negate())
  const a = new Vector3(),
    b = a.clone(),
    e = a.clone(),
    hit = a.clone()
  const pos = g.attributes.position,
    idx = g.index!
  let near = Infinity
  for (let i = 0; i < idx.count; i += 3) {
    a.fromBufferAttribute(pos, idx.getX(i))
    b.fromBufferAttribute(pos, idx.getX(i + 1))
    e.fromBufferAttribute(pos, idx.getX(i + 2))
    if (ray.intersectTriangle(a, b, e, false, hit)) {
      const dist = hit.distanceToSquared(ray.origin)
      if (dist < near) {
        near = dist
        o.copy(hit)
        // Follow the actual skin tangent on rounded snouts and sloping bills.
        n.crossVectors(b.sub(a), e.sub(a)).normalize()
        if (n.dot(ray.direction) > 0) n.negate()
      }
    }
  }
  const across = new Vector3().crossVectors(n, new Vector3(0, 1, 0)).normalize()
  if (slit) across.applyAxisAngle(n, Math.sign(at[2]) * 0.61)
  const up = new Vector3().crossVectors(across, n)
  if (!slit && Number.isFinite(near)) {
    // Hollow the skin beneath the opening so its center stays dark, even
    // where the nasal bridge turns sharply away from the tangent plane.
    for (let i = 0; i < pos.count; i++) {
      a.fromBufferAttribute(pos, i).sub(o)
      if (a.lengthSq() > w * w * 2.25) continue
      const radius = Math.hypot(a.dot(across), a.dot(up) * 1.4) / w
      const amount = (1 - MathUtils.smoothstep(radius, 0.31, 1.13)) * 0.31 * w
      a.add(o).addScaledVector(n, -amount)
      pos.setXYZ(i, a.x, a.y, a.z)
    }
    g.computeVertexNormals()
  }
  const radii = [0, 0.42, 0.63, 0.77, 0.93, 1.16, 1.54]
  const lift = slit
    ? [0.087, 0.095, 0.16, 0.341, 0.367, 0.237, -0.31]
    : [0.058, 0.076, 0.116, 0.173, 0.178, 0.068, -0.34]
  const palette = [c.black, c.black, c.ink, c.dark, pigment, pigment, pigment]
  const xyz: number[] = [],
    uv: number[] = [],
    tri: number[] = []
  for (let j = 0; j < radii.length; j++)
    for (let i = 0; i <= 24; i++) {
      const angle = (i * PI) / 12
      const x = cos(angle),
        y = sin(angle),
        r = radii[j] * w
      const q = o
        .clone()
        .addScaledVector(across, x * r * (1 - 0.17 * y))
        .addScaledVector(up, (y * (slit ? 0.361 : 0.63) + 0.156 * x * x) * r)
        .addScaledVector(n, w * (lift[j] + 0.077 * y))
      const k = xyz.length / 3
      xyz.push(q.x, q.y, q.z)
      uv.push(i / 24, j / (radii.length - 1))
      if (i * j) tri.push(k - 26, k - 25, k, k - 26, k, k - 1)
    }
  p.surface(xyz, uv, tri, palette, 'satin')
  if (slit) {
    const delta = new Vector3()
    flex(p.batches.get('satin')!.at(-1)!, (i, x, y, z) => {
      delta.set(x, y, z).sub(o)
      const spread = 1 - MathUtils.smoothstep(i / 25, 4, 6)
      return up
        .clone()
        .multiplyScalar(0.58 * delta.dot(up) * spread)
        .addScaledVector(across, 0.19 * delta.dot(across) * spread)
        .addScaledVector(n, 0.11 * w * spread)
        .toArray()
    })
  }
}

export function matureSnout(
  p: Part,
  jaw: Part,
  pores: Part,
  d: DNA,
  c: Style,
  nose: number,
  preview: boolean,
) {
  const { pore, shell, stride } = adultJaw(jaw, p, d, c, nose, preview)
  const beak = d.face === 1
  for (const [i, s] of sides.entries()) {
    nostril(
      pores,
      shell[i],
      [pore[0], pore[1], pore[2] * s],
      [-0.28, 0.56, s * 0.78],
      beak ? 0.037 : d.face === 2 ? 0.071 : 0.066,
      beak ? c.gold.clone().lerp(c.dark, 0.5) : c.skin.clone().lerp(c.dark, 0.29),
      c,
      true,
    )
  }
  blendMuzzle(p.batches.get('hide')![0], shell, stride, jawGrowth(d))
}
export function bill(p: Part, c: Style, chick = false) {
  const first = p.batches.get('satin')?.length ?? 0
  const { gold, belly, ink, dark } = c
  p.tube(
    [
      [-0.48, -0.346, 0],
      [-0.78, -0.437, 0],
      [-1.043, -0.442, 0],
      [-1.226, -0.386, 0],
    ],
    [0.153, 0.165, 0.113, 0.009],
    [dark, gold, gold, ink],
    2.04,
    [0, 0, 1],
    'satin',
    28,
    26,
  )
  p.tube(
    [
      [-0.324, -0.2, 0],
      [-0.781, -0.219, 0],
      [-1.106, -0.241, 0],
      [-1.272, -0.348, 0],
      [-1.327, -0.551, 0],
    ],
    [0.196, 0.289, 0.202, 0.118, 0.001],
    (u, v) =>
      grad([dark, gold, gold, gold, ink], v)
        .lerp(belly, 0.31 * Math.max(0, sin(2 * PI * u)))
        .multiplyScalar(0.92 + 0.043 * cos(u * 102 + v * 6)),
    1.293,
    [0, 0, 1],
    'satin',
    40,
    38,
  )
  const shell = p.batches.get('satin')!.at(-1)!
  for (const s of sides) {
    nostril(
      p,
      shell,
      [-1.081, -0.161, 0.253 * s],
      [-0.52, 0.397, 0.745 * s],
      chick ? 0.053 : 0.061,
      gold,
      c,
    )
    p.tube(
      [
        [-0.653, -0.363, 0.298 * s],
        [-0.855, -0.394, 0.29 * s],
        [-1.079, -0.395, 0.204 * s],
        [-1.217, -0.419, 0.111 * s],
      ],
      [0.002, 0.017, 0.013, 0.002],
      [dark, ink, dark],
      1,
      [0, 1, 0],
      'satin',
      7,
    )
  }
  // Keep the nostrils and both mandibles in the same compact chick profile.
  if (chick)
    for (const piece of p.batches.get('satin')!.slice(first))
      piece.translate(0.779, 0.308, 0).scale(0.732, 0.835, 0.73).translate(-0.779, -0.308, 0)
}

export function muzzle(p: Part, d: DNA, c: Style, nose: number) {
  const a = maturity(d),
    cat = d.face === 2
  const tip = -nose * 1.415
  const skull = p.batches.get('hide')![0]
  if (cat) {
    // Tapered nose leather, with rounded lobes above the central groove.
    p.tube(
      [
        [tip + 0.064, -0.031, 0],
        [tip - 0.006, -0.094, 0],
        [tip - 0.015, -0.155, 0],
        [tip + 0.005, -0.224, 0],
        [tip + 0.012, -0.264, 0],
      ],
      [0.021, 0.081, 0.088, 0.052, 0.009],
      [c.dark, c.ink, c.ink, c.black],
      1.64,
      [0, 0, 1],
      'satin',
      32,
      24,
    )
    const pad = p.batches.get('satin')!.at(-1)!
    for (const s of sides)
      nostril(p, pad, [tip - 0.077, -0.136, 0.088 * s], [-0.856, 0.22, 0.467 * s], 0.047, c.ink, c)
    p.tube(
      [
        [tip - 0.025, -0.218, 0],
        [tip - 0.012, -0.277, 0],
        [tip + 0.063, -0.368, 0],
      ],
      [0.012, 0.009, 0.002],
      c.ink,
    )
  } else
    for (const s of sides)
      nostril(
        p,
        skull,
        [tip * 0.934, -0.082, 0.32 * s],
        [-0.52, 0.65, 0.552 * s],
        0.062,
        c.skin.clone().lerp(c.light, 0.55),
        c,
      )
  if (a < 0.24) return
  // A broad hinge narrows towards the chin. The tongue and inner gum sit
  // inside the arc of the canines, recessed from the lip.
  const gape = 0.302 * a ** 1.53,
    w = cat ? 0.475 : 0.573
  const jaw: V[] = [
    [-0.21, -0.392, 0],
    [-0.618, -0.472, 0],
    [tip * 0.617, -0.498 - gape * 0.49, 0],
    [tip * 0.824, -0.501 - gape * 0.88, 0],
    [tip * 0.943, -0.47 - gape, 0],
    [tip * 0.984, -0.414 - gape, 0],
  ]
  p.tube(
    jaw,
    [0.22, 0.241, 0.204, 0.181, 0.119, 0.009],
    (u, t) =>
      grad([c.skin, c.light, c.belly, c.belly], t).lerp(
        rgb(0x371d29),
        Math.min(1, Math.max(0, (sin(u * 2 * PI) - 0.18) * 2.8)),
      ),
    w / 0.208,
    [0, 0, 1],
    'hide',
    32,
    36,
  )
  const tongue = rgb(0x631c2d),
    gum = rgb(0x492331)
  p.tube(
    [
      [-0.53, -0.36, 0],
      [tip * 0.62, -0.419 - gape * 0.28, 0],
      [tip * 0.675, -0.453 - gape * 0.459, 0],
      [tip * 0.767, -0.519 - gape * 0.83, 0],
    ],
    [0.157, 0.134 + gape * 0.294, 0.11 + gape * 0.198, 0.009],
    [c.black, gum, c.black],
    w / (0.205 + gape * 0.34),
    [0, 0, 1],
    'satin',
    24,
  )
  // The tongue follows the floor of the jaw, joining the shadow in the throat.
  p.tube(
    [
      [tip * 0.506, -0.387 - gape * 0.31, 0],
      [tip * 0.684, -0.393 - gape * 0.562, 0],
      [tip * 0.812, -0.402 - gape * 0.793, 0],
      [tip * 0.88, -0.394 - gape * 0.978, 0],
      [tip * 0.912, -0.433 - gape, 0],
    ],
    [0.129, 0.104, 0.094, 0.071, 0.003],
    [c.black, gum, tongue, gum],
    w * 4.87,
    [0, 0, 1],
    'satin',
    24,
    21,
  )
  for (const s of sides) {
    // Shorter teeth on the inside of the lower lip.
    for (let j = 0; j < 6; j++) {
      const t = j / 5,
        x = tip * (0.94 - 0.292 * t)
      const y = -0.407 - gape * (1 - 0.39 * t)
      const z = s * w * (0.38 + 0.456 * Math.sin(1.72 * t))
      p.tube(
        [
          [x, y - 0.061, z * 0.8],
          [x, y, z],
          [x + 0.029, y + 0.095 * a, z * 0.955],
        ],
        [0.031, 0.031, 0.001],
        [gum, c.belly, c.white],
        1,
        [0, 0, 1],
        'satin',
        7,
        6,
      )
    }
    for (let j = 0; j < 9; j++) {
      const t = j / 8
      const x = tip * (0.962 - 0.403 * t)
      const z = s * w * (0.165 + 0.67 * Math.sin(t ** 0.82 * PI * 0.638))
      const y = -0.324 + 0.032 * cos((x * 4.7) / nose)
      const length = (j === 3 ? 0.39 : j === 6 ? 0.217 : 0.112 + 0.038 * sin(PI * t)) * a + 0.024
      const radius = (j === 3 ? 0.073 : j === 6 ? 0.053 : 0.034) * (0.76 + 0.24 * a)
      p.tube(
        [
          [x, y + 0.143, z * 0.899],
          [x, y - 0.014, z],
          [x + 0.012, y - 0.48 * length, z + s * 0.012],
          [x + 0.051, y - length, z - s * 0.031],
        ],
        [radius * 0.6, radius, radius * 0.75, 0.001],
        [gum, c.belly, c.white, c.belly],
        1,
        [0, 0, 1],
        'satin',
        10,
        9,
      )
    }
  }
}

export function sweptHorn(p: Part, c: Style, d: DNA, s: number) {
  const a = maturity(d),
    k = d.horns / 100
  const path: V[] = []
  const width: number[] = []
  const wolf = d.body === 10,
    blue = d.body === 11
  if (a > 0.24) {
    const age = MathUtils.smoothstep(a, 0.2, 1)
    const bronze = rgb(0x984c27),
      pale = rgb(0xffdc94)
    const tint = blue
      ? [c.dark, c.skin, c.dark, c.light]
      : wolf
        ? [c.ink, bronze, bronze, pale]
        : [c.ink, bronze, c.gold, bronze, pale]
    for (let i = 0; i <= 80; i++) {
      const t = i / 80
      const angle = PI * t * 0.792
      const x = blue
        ? 2.634 * t
        : wolf
          ? 0.81 * sin(angle) + 0.105 * t
          : 1.194 * sin(angle * 1.093) + 0.061 * t
      const y = blue ? 0.778 * t + 0.391 * t ** 3 : wolf ? 2.401 * t ** 1.629 : 2.482 * t ** 1.572
      const z = blue ? 0.679 * t : (wolf ? 1.122 : 1.253) * sin(t * PI * 0.808)
      const baby: V = [
        0.041 + (0.966 * t + 0.155 * sin(PI * t)) * k,
        0.533 + (0.39 * t + 0.315 * t ** 5) * k,
        s * (0.47 + (0.413 * sin(t * PI * 0.67) + 0.11 * t) * k),
      ]
      path.push(
        lerp(
          baby,
          [
            -0.181 + x * k,
            0.387 + y * k - 0.136 * (1 - MathUtils.smoothstep(t, 0, 0.193)),
            s * (0.467 + z * k - 0.084 * (1 - MathUtils.smoothstep(t, 0, 0.193))),
          ],
          age,
        ),
      )
      width.push(
        (0.25 + (wolf ? 0.128 : 0.064) * age) *
          (1 - t) ** 0.803 *
          (0.51 + 0.49 * MathUtils.smoothstep(t, 0, 0.105)) *
          (1 + (blue ? 0.006 : 0.026) * cos(2 * PI * (t * 13 + t * t * 4))),
      )
    }
    p.tube(
      path,
      width,
      (u, t) =>
        grad(tint, t).multiplyScalar(
          0.774 +
            0.11 * cos(2 * PI * (t * 13 + t * t * 4)) +
            0.132 * cos(u * PI * 18 + t * 4) +
            0.048 * sin(u * 49 * PI),
        ),
      1,
      [0, 0, 1],
      blue ? 'armor' : 'horn',
      28,
      100,
    )
    return
  }
  if (!a && blue) return // The gill sail forms the blue hatchling's swept crest.
  if (!a && !wolf) {
    for (let j = 0; j <= 48; j++) {
      const t = j / 48
      path.push([
        -0.235 + k * (1.458 * t - 0.366 * t ** 5),
        0.654 + k * (0.635 * t + 0.436 * t ** 4),
        s * (0.398 + k * (0.548 * t + 0.093 * sin(PI * t))),
      ])
      width.push(0.154 * (1 - t) ** 0.82 * (1 + 0.045 * cos(t * PI * 32)))
    }
    p.tube(
      path,
      width,
      (u, t) =>
        grad([c.dark, c.gold, c.gold, c.light, c.gold], t).multiplyScalar(
          0.84 + 0.173 * sin(PI * u * 16 + t * 5) + 0.09 * cos(t * PI * 36),
        ),
      1,
      [0, 0, 1],
      'gold',
      26,
      60,
    )
    for (let i = 11; i < 40; i += 6)
      p.tube(
        [path[i], plus(path[i], [0.089, 0.115, 0.042 * s]), plus(path[i], [0.106, 0.212, 0.077 * s])],
        [0.052, 0.03, 0],
        [c.dark, c.gold, c.light],
        1,
        [1, 0, 0],
        'gold',
        7,
        9,
      )
    return
  }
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
    blue ? 'hide' : wolf ? 'horn' : 'gold',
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
