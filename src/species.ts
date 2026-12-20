import { crown, plumage, gills } from './hatchling.ts'
import { deepJaw, jawGrowth } from './mature.ts'
import * as T from 'three'
import { Part, grad, plus, lerp, type V, type Materials } from './mesh.ts'
import { maturity, level, random, type DNA } from './dna.ts'
import type { Style } from './dragon.ts'
import type { anatomy } from './anatomy.ts'
const { sin, cos, PI } = Math,
  sides = [-1, 1],
  zero: V = [0, 0, 0]
const color = (n: number) => new T.Color(n)

// Jittered cells in scalp space give neighboring hairs one shared curl.
// Project the attractor onto the tangent plane so tips follow the skin.
function tuftCenter(a: T.Vector3, step: number, out: T.Vector3) {
  let best = Infinity,
    variation = 0
  const ix = Math.floor(a.x / step),
    iy = Math.floor(a.y / step),
    iz = Math.floor(a.z / step)
  for (let x = ix - 1; x <= ix + 1; x++)
    for (let y = iy - 1; y <= iy + 1; y++)
      for (let z = iz - 1; z <= iz + 1; z++) {
        const hash = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)
        const seed = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b)
        const dx = (x + 0.19 + (seed & 255) * 0.00242) * step - a.x
        const dy = (y + 0.19 + ((seed >>> 8) & 255) * 0.00242) * step - a.y
        const dz = (z + 0.19 + ((seed >>> 16) & 255) * 0.00242) * step - a.z
        const distance = dx * dx + dy * dy + dz * dz
        if (distance < best) {
          best = distance
          out.set(dx, dy, dz)
          variation = (seed >> 24) / 128
        }
      }
  return variation
}

// Grow locks directly on the sculpted skin. Each tapered lock has a raised
// midrib, a directional sweep and a darker root. Batch all locks in one mesh.
export function coat(
  p: Part,
  d: DNA,
  face: boolean,
  preview: boolean,
  brush?: T.BufferGeometry,
  neck?: Pick<ReturnType<typeof anatomy>, 'hx' | 'hy' | 'headSize'>,
) {
  if (d.body !== 10 && d.body !== 12 && d.body !== 6) return
  if (d.body === 10 && d.element === 1 && maturity(d) === 1) return
  const mesh = brush ?? p.batches.get('hide')![0]
  const { position, normal, color } = mesh.attributes
  const jitter = random(d.seed + 3571),
    strandRng = random(d.seed + (face ? 911 : 771)),
    rng = random(d.seed + 119),
    pos: number[] = [],
    normals: number[] = [],
    uv: number[] = [],
    idx: number[] = [],
    rgb: number[] = []
  const feather = d.body === 12
  const n = new T.Vector3(),
    a = new T.Vector3(),
    flow = new T.Vector3(),
    side = new T.Vector3(),
    center = new T.Vector3(),
    tmp = new T.Vector3()
  const age = maturity(d)
  const baby = !age
  for (let i = 0; i < position.count; i++) {
    a.fromBufferAttribute(position, i)
    n.fromBufferAttribute(normal, i)
    const smooth = T.MathUtils.smoothstep
    const cheek = Math.abs(a.z)
    const orbit = Math.hypot(a.x + 0.68, (a.y - 0.084) * (1 + 0.47 * age), cheek - 0.644)
    // Blend from short muzzle nap to the heavy ruff, and from the paws
    // up to the chest. Keep the lid margin, nostrils and smile unobstructed.
    const ruff = brush
      ? 1
      : face
        ? smooth(a.x, -1.04, 0.126) * smooth(orbit, 0.267, 0.634)
        : smooth(a.y, 0.2, 0.91) * (1 - smooth(a.x, 1.67, 2.16))
    const clearance = brush
      ? 1
      : face
        ? smooth(orbit, 0.241, 0.352) *
          smooth(a.x, -1.23, -0.879) *
          (1 - smooth(-a.x, 0.285, 0.517) * (1 - smooth(Math.abs(a.y + 0.335), 0.082, 0.173)))
        : smooth(a.y, 0.169, 0.311) * (1 - smooth(a.x, 1.75, 2.31))
    if (face && jawGrowth(d) && a.x < -0.94 + (feather ? 0.824 : 1.09) * jawGrowth(d) - 0.14 * rng())
      continue
    const density = brush ? 0.73 : face ? (feather ? 0.245 : 0.293) : feather ? 0.176 : 0.18
    const coverage =
      feather && !face
        ? 1 -
          age *
            0.986 *
            smooth(cheek, 0.31, 0.704) *
            (1 - smooth(a.y, 1.609, 2.415)) *
            (0.16 + 0.84 * smooth(a.y, 0.434, 0.723))
        : d.body === 6
          ? 0.14
          : d.body === 10 && d.element === 1
            ? 1 - age * (brush ? 0.91 : 0.998)
            : 1
    if (rng() > coverage * density * (preview ? 2.79 : 1) * clearance) continue
    const col = new T.Color().fromBufferAttribute(color as T.BufferAttribute, i)
    const brow = face ? smooth(a.y, 0.039, 0.43) * smooth(orbit, 0.264, 0.45) : 0
    const shag =
      (0.073 + 0.927 * Math.sqrt(ruff) + 0.26 * brow * (1 - ruff)) * (0.43 + 0.57 * clearance)
    const short = face ? 1 - smooth(a.x, -0.62, -0.19) : 0
    const w =
      (1 - (feather ? 0.75 : 0.558) * short) *
      (feather ? (baby ? 0.073 : 0.055) : baby ? 0.032 : 0.029) *
      (preview ? 1.38 : 1) *
      (0.68 + rng() * 0.63) *
      (0.099 + 0.901 * Math.sqrt(shag))
    let len = (feather ? 0.349 : 0.285) * (0.66 + rng() * 0.76) * shag
    const stream = Math.sin(a.x * 8.3 + Math.abs(a.z) * 5.8 + a.y * 4.7)
    // Sweep away from the center line of the forehead, fan around the
    // eyes and comb the breast downwards. Curl adjacent locks together.
    const tuft = sin(a.y * 25 + cheek * 12 + sin(11 * a.x)) * cos(16 * a.x - 12 * cheek)
    if (baby) {
      const rootShade = face
        ? 1 - smooth(a.x, -0.345, 0.364) * 0.23
        : 1 - 0.28 * smooth(a.y, 0.721, 1.51)
      col.multiplyScalar(rootShade * (0.921 + (0.232 * stream + 0.182 * tuft) * (1 - 0.58 * short)))
      if (!brush) len *= face ? 1.057 + 0.324 * tuft : 1.007 + 0.191 * tuft
    }
    // Shorten the coat toward the wrists, ankles and underside. Let
    // the breast stay full while keeping the lower leg silhouette clear.
    const limb =
      face || brush ? 0 : (1 - smooth(a.y, 0.36, 0.92 + age * 0.25)) * smooth(cheek, 0.295, 0.622)
    if (!face && !brush) {
      const tucked = smooth(-n.y, 0.23, 0.86) * (1 - smooth(a.y, 0.63, 1.16))
      if (feather) len *= 1 - 0.44 * age * smooth(cheek, 0.321, 0.772) * (1 - smooth(a.y, 1.73, 2.54))
      len *= (1 - 0.43 * limb) * (1 - 0.49 * tucked)
    }
    const fan = face ? 1 - smooth(a.x, -0.65, 0.24) : 0
    const wave = 0.31 * stream + 0.39 * (rng() - 0.5)
    flow.set(
      face ? 1 : 0.96 + Math.max(0, a.x) * 0.39,
      face ? (a.y - 0.105) * (1.26 + 2.56 * fan) + wave * 0.63 : -1.35 + 0.67 * n.y + wave,
      (fan * 0.524 + wave) * Math.sign(a.z),
    )
    if (baby && face) {
      // Lie flat along the nose, then sweep back across the temples.
      flow.y = flow.y * 0.64 + 0.265 * tuft + 0.24 * stream
      flow.z += Math.sign(a.z) * (0.49 * fan + 0.16 * tuft)
      len *= 1 - 0.34 * short
      // At the nape a backward comb points straight out of the skull.
      // Turn it down before projection so locks cascade toward the neck.
      const nape = smooth(a.x, 0.13, 0.736)
      flow.y += nape * (-1.53 - 0.68 * a.y)
      flow.z += nape * (0.25 * a.z - 0.51 * wave * Math.sign(a.z))
      len *= 1 + nape * (feather ? 0.18 : 0.11)
      if (feather) col.multiplyScalar(1 - 0.27 * nape * smooth(-a.y, 0.06, 0.51))
    }
    if (feather && !face && age) {
      // Comb the upper collar short where a turning head sweeps over it.
      if (neck) {
        const front = 1 - smooth((a.x - neck.hx) / neck.headSize, 0.12, 0.89)
        const height = smooth((a.y - neck.hy) / neck.headSize, -1.15, -0.46)
        len *= 1 - 0.94 * jawGrowth(d) * front * height
      }
      // Follow the sternum, exposing the haunch scales beneath the coverts.
      const breast = smooth(-a.x, 0.66, 1.51) * smooth(a.y, 0.77, 1.61)
      flow.x *= 1 - 0.91 * breast * age
      len *= 1 + age * (0.24 * breast - 0.46 * smooth(cheek, 0.49, 0.93))
      col.multiplyScalar(1 + age * (0.184 * tuft + 0.177 * stream - 0.063))
    }
    if (baby && !face) flow.x *= 0.59
    flow.x *= 1 - 0.74 * limb
    if (brush) flow.set(0.38 + 0.2 * wave, 1, 0.21 * stream)
    flow.addScaledVector(n, -flow.dot(n)).normalize()
    side.crossVectors(flow, n).normalize()
    // Break up the regular rows left by sampling the sculpt vertices.
    // Sink the roots into the short nap, especially around the brows.
    if (face)
      a.addScaledVector(side, (jitter() - 0.5) * 0.027)
        .addScaledVector(flow, (jitter() - 0.5) * 0.035)
        .addScaledVector(n, -0.004 * short)
    const lock = !feather && !preview
    const wavelet = lock ? tuftCenter(a, face ? 0.139 : 0.162, center) : 0
    const gather = lock ? shag * 0.81 : 0
    const pinch = gather * center.dot(side)
    len = Math.max(0.009, len * (1 + 0.16 * wavelet) + gather * 0.67 * center.dot(flow))
    const offset = (rng() - 0.5) * (lock ? 0.91 : 1.64),
      k = pos.length / 3
    const shade = (0.75 + rng() * 0.36) * (0.94 + 0.06 * ruff) * (1 + 0.246 * wavelet)
    const lift =
      (baby ? 1.073 + 0.289 * tuft : 1) *
      (1 - short * 0.45) *
      (0.235 + (lock ? 0.201 : 0.27) * rng() + 0.072 * wavelet) *
      (0.69 + 0.31 * ruff)
    const bend = (rng() - 0.5) * 0.96 + wave
    function vertex(x: number, t: number, z: number, light: number, u = x) {
      tmp
        .copy(a)
        .addScaledVector(side, (x + offset * t + bend * t * t) * w + pinch * t * t)
        .addScaledVector(flow, t * len)
        .addScaledVector(
          n,
          z * len * (lock ? 1 + 0.29 * sin(PI * t) : baby ? 1 + 0.135 * sin(PI * t) : 1),
        )
      pos.push(tmp.x, tmp.y, tmp.z)
      tmp
        .copy(n)
        .addScaledVector(side, (feather ? 0.423 : 0.317) * x)
        .addScaledVector(flow, (t - 0.5) * 0.33)
        .normalize()
      normals.push(tmp.x, tmp.y, tmp.z)
      uv.push(u, t)
      const tint = 1 + (shade * light - 1) * (1 - 0.39 * short)
      rgb.push(col.r * tint, col.g * tint, col.b * tint)
    }
    if (feather && !preview) {
      // Cup the two vanes around a curved shaft. Stagger the shoulders
      // and curl the last quarter out of the plane of the adjacent quills.
      const curl = (strandRng() - 0.35) * 0.178
      const skew = (strandRng() - 0.5) * 0.28
      const split = strandRng() * 0.079
      const row = (t: number, width: number, z: number, light: number) => {
        const ridge = (width * w) / len
        vertex(-width * (1 + skew), t - split * width, z - 0.22 * ridge, light * 0.76, -1)
        vertex(0, t, z + 0.115 * ridge, light, 0)
        vertex(width * (1 - skew), t - 0.057 * width, z - 0.16 * ridge, light * 0.92, 1)
      }
      row(0, 0.26, -0.04, 0.54 + short * 0.27)
      row(0.36, 0.96, lift * 0.52, 0.83)
      row(0.69, 0.85, lift * 0.88, 1.12)
      row(0.91, 0.39, lift + curl * 0.51, 1.21)
      vertex(0, 1, lift + curl, 1.32)
      for (let row = 0; row < 3; row++)
        for (let j = 0; j < 2; j++) {
          const a = k + 3 * row + j
          idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3)
        }
      idx.push(k + 9, k + 10, k + 12, k + 10, k + 11, k + 12)
    } else {
      vertex(-0.51, 0, -0.031, 0.62 + short * 0.3)
      vertex(0.51, 0, -0.031, 0.62 + short * 0.3)
      vertex(-1, 0.51, lift * 0.58, 0.81)
      vertex(0, 0.54, lift * 0.69, 1.03)
      vertex(1, 0.51, lift * 0.58, 0.83)
      vertex(-0.091, 1, lift, 1.24, -0.76)
      vertex(0.113, 0.93, lift, 1.18, 0.76)
      idx.push(
        k,
        k + 1,
        k + 3,
        k,
        k + 3,
        k + 2,
        k + 1,
        k + 4,
        k + 3,
        k + 2,
        k + 3,
        k + 5,
        k + 3,
        k + 6,
        k + 5,
        k + 3,
        k + 4,
        k + 6,
      )
    }
    if (preview) continue
    // The loose fibers have their own swept midpoints and tapered ends.
    // Offset their UVs outside the vane range to skip the card cutout shader.
    const count = feather ? (baby ? 2 : 1) : baby ? (ruff > 0.4 ? 5 : 2) : ruff > 0.41 ? 3 : 2
    for (let j = 0; j < count; j++) {
      const start = pos.length / 3
      const x = strandRng() * 1.94 - 0.97
      const radius = (feather ? 0.034 : 0.131) * (0.69 + strandRng() * 0.62)
      const length = 0.79 + strandRng() * (feather ? 0.32 : 0.365)
      const height = lift * (0.9 + 0.36 * strandRng())
      const drift = (strandRng() - 0.5) * (feather ? 0.57 : 0.88) - (lock ? x * 0.8 : 0)
      const mid = x + drift * 0.46 + (0.5 - strandRng()) * 0.39
      const brightness = 0.88 + 0.72 * strandRng()
      vertex(x - radius, 0.076, 0.022, 0.61, 2)
      vertex(x + radius, 0.076, 0.022, 0.61, 2)
      if (feather) {
        vertex(x + drift, length, height, brightness, 2)
        idx.push(start, start + 1, start + 2)
      } else {
        const y = height * (0.55 + 0.25 * strandRng())
        vertex(mid - radius * 0.66, length * 0.59, y, brightness * 0.86, 2)
        vertex(mid + radius * 0.66, length * 0.59, y, brightness * 0.86, 2)
        vertex(x + drift, length, height, brightness * 1.19, 2)
        idx.push(
          start,
          start + 1,
          start + 2,
          start + 1,
          start + 3,
          start + 2,
          start + 2,
          start + 3,
          start + 4,
        )
      }
    }
  }
  const fur = new T.BufferGeometry()
  fur.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  fur.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  fur.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  fur.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  fur.setIndex(idx)
  const finish = feather ? 'plume' : 'pelt'
  if (!p.batches.has(finish)) p.batches.set(finish, [])
  p.batches.get(finish)!.push(fur)
}

export function headTraits(p: Part, d: DNA, c: Style) {
  const { ink, skin, dark, belly, light, white, gold, accent } = c
  if (d.body === 3) {
    const lance = maturity(d)
    p.tube(
      [
        [-1.04, 0, 0],
        [-1.12, 0.27, 0],
        [-1.2, 0.64, 0],
        [-1.35 - 0.54 * lance, 0.91 + 0.21 * lance, 0],
      ],
      [0.245 + 0.116 * lance, 0.183, 0.092, 0],
      [ink, gold, belly],
      1,
      [0, 0, 1],
      'facet',
      10,
    )
    p.oval([-0.25, 0.56, 0], [0.73, 0.35, 0.749], [ink, dark, light], zero, 'armor', 22)
  }
  if (d.body === 6) {
    for (let layer = 0; layer < 3; layer++)
      for (let i = 0; i < 23; i++) {
        const a = ((i + 0.39 * layer) * 2 * PI) / 23,
          r = (1.61 - layer * 0.193) * (0.955 + 0.058 * sin(i * 11))
        const at = (x: number, w: number): V => [x, w * cos(a), w * sin(a)]
        p.blade(
          at(0.47 - layer * 0.23, 0.49),
          at(0.94 - layer * 0.38, r),
          0.179,
          [ink, dark, layer === 2 ? belly : skin, layer === 2 ? light : gold],
          [1, 0, 0],
          [-0.19, 0, 0],
          0.64,
          'plume',
        )
      }
  }
  if (d.body === 7) {
    p.tube(
      [
        [-0.16, 0.66, 0],
        [-0.41, 1.56, 0],
        [-1.37, 1.52, 0],
        [-1.71, 0.88, 0],
      ],
      [0.118, 0.058, 0.047, 0.03],
      [dark, light, white],
    )
    p.oval([-1.71, 0.87, 0], [0.145, 0.198, 0.145], color(0x87fff2), zero, 'light')
    if (deepJaw(d)) {
      p.oval([-0.89, -0.574, 0], [0.93, 0.32, 0.768], [ink, ink, dark], [0, 0, 0.12])
      p.oval([-0.98, -0.723, 0], [1.018, 0.203, 0.808], [dark, light, belly], [0, 0, 0.13])
    }
  }
  if (d.body === 12 && level(d) === 1) crown(p, c)
  else if (d.body === 12 && jawGrowth(d) < 0.45) {
    for (const y of [0.78, 0.924])
      p.add(
        new T.TorusGeometry(0.422, 0.038, 7, 40).rotateX(PI / 2).translate(-0.17, y, 0),
        gold,
        'gold',
      )
    p.add(
      new T.CylinderGeometry(0.426, 0.398, 0.14, 32).translate(-0.17, 0.85, 0),
      [dark, gold],
      'gold',
    )
    for (let j = 0; j < 10; j++) {
      const a = (j * PI) / 5
      const tip: V = [-0.17 - 0.47 * cos(a), j % 2 ? 1.108 : 1.28, 0.47 * sin(a)]
      p.blade(
        [-0.17 - 0.39 * cos(a), 0.82, 0.39 * sin(a)],
        tip,
        0.147,
        [gold, belly, gold],
        [cos(a), 0, -sin(a)],
        zero,
        0.28,
        'gold',
      )
      p.oval(tip, [0.046, 0.049, 0.046], gold, zero, 'gold', 8)
    }
    p.oval([-0.626, 0.972, 0], [0.058, 0.103, 0.071], color(0xff3152), zero, 'gloss')
  }
  for (const s of sides) {
    const Q = (x: number, y: number, z: number): V => [x, y, s * z]
    if (d.body === 4)
      for (const m of [-1, 1]) {
        p.tube(
          [
            Q(-1.27, -0.25, 0.39),
            Q(-1.34, -0.41, 1.04),
            Q(-0.69, -0.71, 1.62),
            Q(0.43, -0.46 + m * 0.51, 1.89),
            Q(1.46, -0.4 + m * 0.58, 1.69),
            Q(2.14, 0.24 + m * 0.7, 1.8),
          ],
          [0.047, 0.043, 0.034, 0.028, 0.015, 0],
          [gold, light, white],
          1,
          [0, 1, 0],
        )
      }
    if (d.body === 5) {
      const tip = Q(-0.75, 1.64, 1.21)
      p.tube(
        [Q(-0.24, 0.59, 0.31), Q(-0.17, 1.14, 0.69), tip],
        [0.088, 0.036, 0.016],
        [dark, accent, light],
      )
      p.oval(tip, [0.077, 0.113, 0.084], accent, zero, 'light')
    }
    if (deepJaw(d))
      for (let j = 0; j < 9; j++) {
        const a = 0.11 + j * 0.215
        const root = Q(-0.98 - 0.935 * cos(a), -0.695 - 0.12 * cos(a), 0.762 * sin(a))
        p.tube(
          [
            root,
            plus(root, [0.012, 0.186, 0.019 * s]),
            plus(root, [0.095, 0.145 + 0.102 * maturity(d) + (j % 2 ? 0.082 : 0.193), 0]),
          ],
          [0.071, 0.044, 0],
          [light, white],
        )
      }
    if (d.body === 11 && level(d) === 1 && s === 1) {
      for (let j = 0; j < 7; j++) {
        const a = j * 0.312 + 0.032
        const start: V = [0.804 * sin(a), 0.758 * cos(a), 0]
        const end: V = [1.042 * sin(a) + 0.101, 0.932 * cos(a), 0]
        p.blade(start, end, 0.047, [skin, light, belly], [0, 0, 1], [0, 0.006, 0], 0.764)
      }
    }
    if (d.body === 10 && level(d) === 1) {
      // Dark inner ear, folded rim, and tufts on either side of the horn.
      const tip = Q(0.941, 0.518, 1.324)
      p.tube(
        [Q(-0.142, 0.149, 0.624), Q(0.143, 0.212, 0.845), Q(0.474, 0.347, 1.15), tip],
        [0.128, 0.18, 0.101, 0.002],
        [skin, light, dark],
        0.48,
        Q(-0.76, 0.712, 0.32),
        'nap',
        18,
        20,
      )
      p.blade(
        Q(0.032, 0.277, 0.903),
        Q(0.856, 0.505, 1.267),
        0.111,
        [dark, ink, skin],
        Q(-0.75, 0.91, 0.224),
        Q(-0.041, 0.074, 0.06),
        0.24,
        'nap',
      )
      const tufts = random(d.seed + 569)
      for (let i = 0; i < 31; i++) {
        const y = 0.25 - i * 0.021
        const at = Q(-0.212, y, 0.794)
        p.blade(
          at,
          Q(
            0.271 + 0.214 * cos(i * 2.6),
            y + 0.127 + tufts() * 0.18 - 0.012 * i,
            0.962 + 0.113 * tufts(),
          ),
          0.022 + 0.021 * tufts(),
          [dark, skin, tufts() < 0.29 ? light : skin],
          Q(0, 0, 1),
          Q(-0.047, -0.074 * tufts(), 0.063),
          0.41,
          'pelt',
        )
      }
    }
    if (d.body === 12 && level(d) === 1) plumage(p, d, c, s)
    if (d.body === 11 && level(d) === 1) gills(p, c, s, d.crown === 4 ? d.horns / 92 : 0.72)
    else if (d.body === 11 && jawGrowth(d) < 0.25) {
      const pole = Q(0.08, 0.025, 0.699)
      for (let j = 0; j < 3; j++) {
        const tip = Q(1.1 - 0.119 * j, 0.54 - 0.489 * j, 1.164)
        p.blade(pole, tip, 0.23, [dark, skin, light], Q(-0.6, 0, 1), Q(0.05, 0.02, 0.114), 0.37)
      }
    }
    if (level(d) >= 4 && (d.body === 2 || d.body === 7)) {
      for (let j = 0; j < Math.min(6, level(d) - 2); j++) {
        const o = Q(-0.06, 0.06 - j * 0.073, 0.73)
        const end = Q(1.125 - 0.106 * j, -0.28 - j * 0.213, 1.41 - j * 0.051)
        p.blade(
          o,
          end,
          0.181,
          [ink, dark, accent, light, gold],
          Q(-0.29, 0, 1),
          Q(-0.14, -0.082, 0.18),
          0.54,
          'gold',
        )
      }
    }
    // Each early level adds a pair of swept crown branches; later tiers
    // lengthen them, cap the tips and grow matching dorsal scales.
    if (d.crown !== 5 && d.crown !== 2) continue
    for (let j = 0; j < Math.min(3, level(d) - 1); j++) {
      const end = Q(0.98 + 0.19 * j, 0.55 + 0.16 * j + 0.29 * Math.log(level(d)), 1.3 - j * 0.156)
      p.tube(
        [Q(0.14, 0.38, 0.66), Q(0.53, 0.57, 0.91 - j * 0.057), end],
        [0.154, 0.115, 0],
        [ink, skin, gold, white],
        0.77,
        [0, 1, 0],
        'gold',
      )
    }
  }
}

// Two curved, translucent, separately veined membranes per shoulder.
export function lacewings(p: Part, c: Style, s: number) {
  for (let j = 0; j < 2; j++) {
    const point = (t: number, u: number): V => {
      const w = u * (j ? 0.485 : 0.52) * Math.pow(Math.max(0, sin(PI * t)), 0.64)
      return [
        (j ? 2.53 : 1.48) * t + w * (j ? 0.31 : 1),
        (j ? 0.82 : 2.39) * t - w * (j ? 1 : 0.63) + 0.23 * sin(t * PI),
        s * ((j ? 1.24 : 1.86) * t + 0.16 * sin(PI * t) * (1 - u * u)),
      ]
    }
    const pos: number[] = [],
      uv: number[] = [],
      idx: number[] = []
    for (let i = 0; i <= 28; i++)
      for (let k = 0; k <= 10; k++) {
        const t = i / 28,
          u = k / 5 - 1,
          n = i * 11 + k
        pos.push(...point(t, u))
        uv.push(t, u)
        if (i * k) idx.push(n - 12, n - 11, n, n - 12, n, n - 1)
      }
    p.surface(
      pos,
      uv,
      idx,
      (t, u) =>
        grad(
          [c.skin, c.light, color(0xb3fffc), color(0xa693fc), c.accent],
          0.5 + 0.46 * cos(t * 6 + u * 1.9),
        ),
      'glass',
    )
    for (const u of [-1, 0, 1]) {
      const path = Array.from({ length: 19 }, (_, i) => point(i / 18, u))
      p.tube(path, [0.05, 0.019, 0.012], [c.ink, c.skin, c.light], 1, [0, 0, 1], 'gold', 6, 24)
    }
    for (let m = 2; m < 10; m++)
      for (const u of sides)
        p.tube(
          [point(m * 0.089, 0), point(m * 0.089 + 0.055, u * 0.54), point(m * 0.089 + 0.097, u)],
          [0.012, 0.007, 0.004],
          c.light,
          1,
          [0, 0, 1],
          'satin',
          5,
          4,
        )
  }
}

type Frame = ReturnType<typeof anatomy>
export function features(body: Part, d: DNA, c: Style, f: Frame, materials: Materials, root: T.Group) {
  const { spine, radii, h, bulk, claws } = f
  const age = maturity(d)
  const { skin, dark, light, belly, accent, ink, gold, white } = c
  const floating = new Part(),
    hammer = new Part(),
    halo = new Part()
  const tail = spine.at(-1)!
  const rng = random(d.seed + 876)
  if (d.tail === 6) {
    hammer.tube([zero, [0.11, 0.29, 0], [0.26, 0.6, 0]], [0.134, 0.151, 0.172], [ink, dark, gold])
    for (let i = -1; i <= 1; i++) {
      hammer.oval(
        [0.243, 0.62, i * 0.35],
        [0.482, 0.43, 0.324],
        i ? [ink, dark, light] : gold,
        zero,
        i ? 'facet' : 'gold',
        8,
      )
      for (let k = 0; k < 5; k++) {
        const a = k * PI * 0.4
        hammer.blade(
          [0.24, 0.62, i * 0.41],
          [0.24 + 0.677 * cos(a), 0.62 + 0.627 * sin(a), i * 0.53],
          0.176,
          [dark, ink, belly],
          [0, 0, 1],
          zero,
          0.87,
          'facet',
        )
      }
    }
  }
  if (d.body === 3 || d.body === 8) {
    const lava = d.body === 8
    for (let i = 0; i < 6; i++) {
      const x = -1.063 - 0.33 * age + (0.469 + 0.149 * age) * i,
        y = h + (0.55 - 0.084 * i) * bulk
      for (const s of sides) {
        const a: V = [x, y, s * bulk * 0.451]
        body.oval(
          a,
          [0.569 + 0.097 * age, 0.489 * bulk, 0.471 * bulk],
          lava ? [ink, color(0x2b2039), color(0x675070)] : [ink, dark, light],
          [0, -s * 0.15, -0.41],
          'armor',
          17,
        )
        body.blade(
          a,
          plus(a, [0.545 + 0.24 * age, 0.68 + age * 0.29 - i * 0.052, s * 0.2]),
          0.252,
          [ink, dark, lava ? accent : belly],
          [0, 0, 1],
          [0.04, 0.096, 0.045 * s],
          0.82,
          'horn',
        )
        if (age > 0)
          for (let j = 0; j < 3; j++) {
            const start = plus(a, [-0.26, (0.31 - 0.19 * j) * bulk, s * (0.234 + 0.055 * j) * bulk])
            const end = plus(a, [
              0.39 + 0.31 * age,
              (0.29 - 0.23 * j) * bulk,
              s * (0.497 + 0.054 * j) * bulk,
            ])
            body.blade(
              start,
              end,
              0.166,
              [ink, dark, lava ? color(0x65313d) : skin, light],
              [0, 0.35, s],
              [0, 0.074, s * 0.124],
              0.38,
              'armor',
            )
          }
        if (lava)
          body.tube(
            [
              plus(a, [-0.18, 0.462 * bulk, s * 0.08]),
              plus(a, [0.062, 0.209, s * 0.436 * bulk]),
              plus(a, [0.21, -0.142, s * 0.424 * bulk]),
            ],
            [0.036, 0.041, 0.012],
            [color(0xff5316), gold, color(0xff4811)],
            1,
            [0, 0, 1],
            'light',
            6,
          )
      }
    }
    if (lava)
      for (const s of sides) {
        const core: V = [-0.17, h + 0.27, s * (bulk * 0.84 + 0.14)]
        body.oval(core, [0.473, 0.458, 0.193], [color(0xfa2210), gold, white], zero, 'light')
        for (const r of [0.45, 0.53])
          body.add(
            new T.TorusGeometry(r, 0.061, 6, 10).translate(...core),
            r === 0.45 ? gold : ink,
            'facet',
          )
        for (let i = 0; i < 9; i++) {
          const a = (i * PI * 2) / 9
          body.blade(
            plus(core, [0.45 * cos(a), 0.45 * sin(a), 0]),
            plus(core, [0.24 * cos(a + 0.44), 0.24 * sin(a + 0.44), s * 0.231]),
            0.13,
            [ink, dark, ink],
            [0, 0, 1],
            zero,
            0.6,
            'facet',
          )
        }
      }
  }
  if (d.body === 4)
    for (let i = 1; i < spine.length; i++) {
      const a = plus(spine[i], [0.019, radii[i] + 0.468, 0]),
        r = i % 3 ? 0.106 : 0.194
      floating.tube(
        [plus(a, [0, -r * 1.53, 0]), a, plus(a, [0.098, r * 2.12, 0])],
        [0, r, 0],
        [accent, light, white],
        1,
        [0, 0, 1],
        'facet',
        5,
        4,
      )
      floating.add(
        new T.TorusGeometry(r * 1.29, 0.014, 5, 18).rotateX(1.04).translate(...a),
        gold,
        'gold',
      )
    }
  if (d.body === 7) {
    for (const s of sides) {
      for (let j = 0; j < 9; j++) {
        const a: V = plus(lerp(spine[2], spine[3], j / 8), [0, -0.097, s * 0.48]),
          b: V = [
            0.21 + j * (0.33 + 0.131 * age),
            0.42 + 0.225 * j + age * 0.21,
            s * (2.86 + age * 1.23 - 0.168 * j),
          ]
        body.blade(
          a,
          b,
          0.358,
          [ink, skin, light, accent],
          [0, 1, 0.34 * s],
          [0, 0.244, s * 0.25],
          0.24,
          'pearl',
        )
        body.tube(
          [a, plus(lerp(a, b, 0.51), [0, 0.31, s * 0.29]), b],
          [0.066, 0.042, 0.014],
          [dark, light, white],
        )
      }
      for (let i = 1; i < spine.length - 1; i++)
        for (let j = 0; j < 5; j++) {
          const t = j / 5,
            r = T.MathUtils.lerp(radii[i], radii[i + 1], t)
          const a = plus(lerp(spine[i], spine[i + 1], t), [0, 0.48 * r, s * r * 0.884])
          body.oval(a, [0.05, 0.053, 0.059], j % 2 ? color(0x57ffed) : white, zero, 'light', 8)
        }
    }
    for (let j = 0; j < 8; j++)
      body.blade(
        [-0.89 + 0.26 * j, 1.77 + age * 0.28, 0],
        [0.06 + (0.36 + 0.092 * age) * j, 3.46 + age * 0.88 - 0.188 * j, 0],
        0.36,
        [dark, skin, light],
        [0, 0, 1],
        [0.083, 0.048, 0.013],
        0.28,
        'pearl',
      )
  }
  if (d.body === 9) {
    const y = h + 0.63 * bulk,
      moss = color(0x6caf41),
      leaf = color(0xbcdc52),
      bark = color(0x643527)
    body.oval([0.43, y - 0.22, 0], [1.438, 0.71, 1.116], [bark, dark, moss, leaf], zero, 'satin', 28)
    for (let j = 0; j < 13; j++) {
      const a = (j * 2 * PI) / 13
      const o: V = [0.426 + 1.18 * cos(a), y, 0.94 * sin(a)]
      body.oval(o, [0.35, 0.197, 0.32], [dark, moss, leaf], zero, 'satin', 10)
      const top = plus(o, [0, 0.28 + 0.135 * rng(), 0])
      body.tube([o, top], [0.037, 0.06], belly)
      body.oval(top, [0.141, 0.115, 0.141], [belly, accent, color(0xfa3a37)], zero, 'satin', 10)
      body.oval(plus(top, [0, 0.082, 0.061]), [0.042, 0.032, 0.033], white, zero, 'satin', 7)
    }
    for (const [x, z, size] of [
      [0.51, -0.18, 1.36],
      [1.19, 0.35, 0.81],
      [-0.12, 0.54, 0.64],
    ]) {
      const k = size * (0.78 + age * 0.39)
      const base: V = [x, y + 0.17, z]
      const Q = (x: number, y: number, z: number) => plus(base, [x * k, y * k, z * k])
      body.tube(
        [base, Q(-0.09, 0.39, 0), Q(0.1, 0.74, 0.01), Q(0, 1.32, 0)],
        [0.205 * k, 0.14 * k, 0.095 * k, 0.04 * k],
        [bark, bark, gold],
      )
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4,
          o = Q(0.395 * cos(a), 0.89 + i * 0.091, 0.42 * sin(a))
        body.tube([Q(0, 0.53, 0), o], [0.081 * k, 0.031 * k], bark)
        body.oval(
          o,
          [0.309 * k, 0.195 * k, 0.29 * k],
          [dark, i % 2 ? moss : leaf, i % 3 ? leaf : gold],
          zero,
          'satin',
          10,
        )
        for (let j = 0; j < 10; j++)
          body.blade(
            o,
            plus(o, [k * 0.59 * cos(j * 2.4), k * (-0.245 + 0.56 * rng()), k * 0.59 * sin(j * 2.4)]),
            k * 0.151,
            [dark, moss, j % 4 ? leaf : gold],
            [0, 1, 0],
            [0, k * 0.16, 0],
            0.19,
          )
      }
    }
  }
  if (d.mutation === 'Twin tails') {
    const start = spine[5]
    const end: V = [tail[0] - 0.49, Math.max(0.84, tail[1] * 0.53), tail[2] + 1.79]
    const fork: V[] = [
      start,
      plus(start, [0.23, 0.034, 0.88]),
      [end[0] - 1.12, 0.36, end[2] - 0.57],
      [end[0] - 0.52, 0.32, end[2] + 0.035],
      end,
    ]
    body.tube(
      fork,
      [radii[5] * 0.8, 0.292, 0.225, 0.161, 0.102],
      (u, v) => grad([dark, skin, light], v).multiplyScalar(0.86 + 0.14 * Math.cos(v * 68 + u * 7)),
      1,
      [0, 0, 1],
      'hide',
      20,
      50,
    )
    const path = new T.CatmullRomCurve3(
      fork.map((p) => new T.Vector3(...p)),
      false,
      'catmullrom',
      0.46,
    )
    for (let i = 1; i < 9; i++) {
      const a = path.getPoint(i * 0.11).toArray()
      body.blade(
        a,
        plus(a, [0.185, 0.52 - i * 0.036, 0.044]),
        0.099,
        [ink, light, white],
        [0, 0, 1],
        zero,
        0.58,
        'facet',
      )
    }
    body.oval(end, [0.148, 0.153, 0.151], gold, zero, 'gold', 10)
    for (let i = -2; i <= 2; i++)
      body.blade(end, plus(end, [0.42 + i * 0.22, 0.82 - 0.18 * i, 0.43]), 0.149, [skin, accent, white])
  }
  if (d.mutation === 'Solar halo') {
    for (const r of [1.14, 1.256]) halo.add(new T.TorusGeometry(r, 0.022, 7, 80), gold, 'light')
    for (let j = 0; j < 24; j++) {
      const a = (j * PI) / 12
      const Q = (r: number): V => [r * cos(a), r * sin(a), 0]
      halo.blade(
        Q(1.09),
        Q(j % 3 ? 1.39 : 1.736),
        0.088,
        [gold, white, gold],
        [0, 0, 1],
        zero,
        0.44,
        'gold',
      )
      halo.oval(Q(1.2), [0.048, 0.05, 0.057], white, zero, 'light', 8)
    }
  }
  if (d.mutation === 'Seraph wings')
    for (const s of sides)
      for (let j = 0; j < 2; j++) {
        const a: V = [f.socket[0] + j * 0.38, f.socket[1], s * f.socket[2]]
        const normal: V = [-0.48, 0, s]
        for (let i = 0; i < 10; i++) {
          const u = i / 9
          const end = plus(
            a,
            j === 0
              ? [0.31 + 2.39 * u, 3.64 - 1.39 * u ** 1.5, s * (0.97 + 1.28 * u)]
              : [2.89 - 1.87 * u, 0.84 - 1.51 * u, s * (1.43 + 1.38 * u)],
          )
          const arc: V = [-0.14, 0.272, s * 0.096]
          body.blade(a, end, 0.23, [ink, skin, light, white, gold], normal, arc, 0.41)
          const mid = plus(lerp(a, end, 0.63), [-0.153, 0.26, s * 0.201])
          body.blade(a, mid, 0.192, [dark, skin, accent, belly], normal, arc, 0.45)
          body.tube(
            [plus(a, [0, 0, s * 0.06]), plus(lerp(a, mid, 0.6), [-0.148, 0.276, s * 0.184]), mid],
            [0.038, 0.024, 0],
            gold,
            1,
            normal,
            'gold',
            5,
            7,
          )
        }
      }
  // The gryphon carries graduated coverts along the entire tail curve.
  if (d.body === 12 && d.tail === 0 && age) {
    for (let j = 5; j < spine.length - 1; j++) {
      for (let row = 0; row < 5; row++) {
        const t = row / 5
        const o = lerp(spine[j], spine[j + 1], t)
        const tangent = new T.Vector3(...spine[j + 1]).sub(new T.Vector3(...spine[j])).normalize()
        const length = (0.56 + 0.54 * rng()) * age
        const width = radii[j] * (1 - t) + radii[j + 1] * t
        for (let k = -3; k <= 3; k++) {
          const a = (k + 0.21 * rng()) * 0.55
          const normal: V = [-sin(a) * tangent.z, cos(a), sin(a) * tangent.x]
          const start = plus(o, normal.map((v) => v * width * 0.58) as V)
          const tip = plus(start, [
            tangent.x * length + normal[0] * 0.24,
            0.083 + 0.239 * normal[1],
            tangent.z * length + normal[2] * 0.24,
          ])
          tip[1] = Math.max(0.135, tip[1])
          body.blade(
            start,
            tip,
            0.124,
            [dark, skin, k % 2 ? skin : light, light],
            normal,
            normal.map((v) => v * 0.105) as V,
            0.3,
            'plume',
          )
        }
      }
    }
  }
  for (let i = 1; i < Math.min(spine.length - 1, level(d)); i++)
    for (const s of sides) {
      if (d.body >= 10 && i >= 5) continue
      const r = radii[i],
        a = plus(spine[i], [0, r * 0.7, s * r * 0.5])
      body.blade(
        a,
        plus(a, [0.39, 0.14 + 0.068 * Math.log(level(d)), s * 0.28]),
        0.191,
        [ink, skin, light],
        [0, 1, s],
        zero,
        0.66,
        'armor',
      )
    }
  if (level(d) >= 5 && d.body < 10 && d.tail !== 6) {
    const n = Math.min(level(d) - 3, 6)
    for (let j = 0; j < n; j++) {
      const a = plus(tail, [0.026, 0.09, j * 0.018])
      const tip = plus(a, [0.81 + 0.32 * sin(j * 1.44), 0.42 + j * 0.244, (j % 2 ? 1 : -1) * 0.47])
      body.tube(
        [a, plus(a, [0.536, 0.32, 0.062 * j]), plus(tip, [-0.24, -0.28, -0.08]), tip],
        [0.047, 0.089, 0.049, 0],
        [gold, skin, accent, belly],
        0.61,
        [0, 0, 1],
        'gold',
      )
    }
  }
  const bob = floating.finish(materials),
    mallet = hammer.finish(materials),
    disk = halo.finish(materials),
    nails = claws.finish(materials)
  root.add(bob, mallet, disk, nails)
  mallet.position.set(...tail)
  disk.position.set(f.hx + 0.57, f.hy + 0.78, -0.55)
  disk.rotation.y = -0.56
  return (t: number) => {
    mallet.rotation.x = 0.62 * sin(t * 1.72)
    mallet.rotation.z = -0.32 + 0.32 * cos(t * 1.72)
    bob.position.y = 0.13 * sin(t * 1.47)
    disk.rotation.z = t * 0.24
    nails.position.x = 0.147 * (1 - cos(1.79 * t))
  }
}
