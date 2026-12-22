import { MathUtils, Color, Vector3, Ray, type BufferGeometry } from 'three'
import { type V, Part, grad, plus } from './mesh.ts'
import type { DNA } from './dna.ts'
import type { Style } from './dragon.ts'
const { sin, cos, PI } = Math
const sides = [-1, 1]

// The lantern fish jaw is one matched upper/lower pair. Inherited bills
// and whiskered muzzles must replace both halves, even on a hatchling.
export const deepJaw = (d: DNA) => d.body === 7 && d.face === 0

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

  const up = new Vector3().crossVectors(across, n)
  if (Number.isFinite(near)) {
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
  const lift = [0.058, 0.076, 0.116, 0.173, 0.178, 0.068, -0.34]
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
        .addScaledVector(up, (y * 0.63 + 0.156 * x * x) * r)
        .addScaledVector(n, w * (lift[j] + 0.077 * y))
      const k = xyz.length / 3
      xyz.push(q.x, q.y, q.z)
      uv.push(i / 24, j / (radii.length - 1))
      if (i * j) tri.push(k - 26, k - 25, k, k - 26, k, k - 1)
    }
  p.surface(xyz, uv, tri, palette, 'satin')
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
  const cat = d.face === 2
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
  return
}

export function sweptHorn(p: Part, c: Style, d: DNA, s: number) {
  const k = d.horns / 100
  const path: V[] = []
  const width: number[] = []
  const wolf = d.body === 10,
    blue = d.body === 11

  if (blue) return // The gill sail forms the blue hatchling's swept crest.
  if (!wolf) {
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
      growth = k
    path.push([
      0.041 + (0.966 * t + 0.155 * sin(t * PI)) * growth,
      0.533 + (0.39 * t + 0.315 * t ** 5) * growth,
      s * (0.47 + (0.413 * sin(t * PI * 0.67) + 0.11 * t) * growth),
    ])
    width.push(0.25 * (1 - t) ** 0.864 * (1 + 0.042 * cos(2 * PI * t * 12)))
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
