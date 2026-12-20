import { MathUtils } from 'three'
import { mirror, type Cage } from './cage.ts'
import { maturity, type DNA } from './dna.ts'
import { adultPlan } from './development.ts'
import type { V } from './mesh.ts'
import type { Sculpt } from './sculpt.ts'

// Longitudinal rows run from the base of the neck to the pelvic arch.
// The two center seams are the spinous processes and sternum. Paired
// handles describe the scapula, ribs, external oblique, and keel.
type Section = [number, number, number, number, number, number, number, number, number, number, number]
const thorax: Section[] = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0.066, 0.58, 0.52, 0.27, 0.23, 0.46, -0.21, 0.43, -0.47, 0.24, -0.57],
  [0.16, 0.866, 0.79, 0.505, 0.432, 0.798, -0.13, 0.876, -0.652, 0.658, -0.894],
  [0.253, 1.04, 0.918, 0.654, 0.492, 0.968, -0.123, 1.071, -0.754, 0.74, -1.084],
  [0.35, 1.013, 0.842, 0.713, 0.35, 0.979, -0.205, 0.965, -0.831, 0.61, -1.046],
  [0.46, 0.864, 0.751, 0.547, 0.29, 0.828, -0.277, 0.831, -0.75, 0.51, -0.947],
  [0.61, 0.671, 0.536, 0.426, 0.19, 0.665, -0.232, 0.637, -0.531, 0.347, -0.643],
  [0.705, 0.654, 0.51, 0.394, 0.238, 0.593, -0.176, 0.563, -0.494, 0.358, -0.565],
  [0.811, 0.737, 0.638, 0.51, 0.177, 0.736, -0.236, 0.714, -0.51, 0.445, -0.597],
  [0.914, 0.626, 0.494, 0.407, 0.16, 0.517, -0.242, 0.479, -0.382, 0.341, -0.498],
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
]
export function ribcage(d: DNA, spine: V[], radii: number[], h: number, bulk: number) {
  const age = maturity(d),
    plan = adultPlan(d)
  const tall = d.body === 11,
    arch = d.body === 2 || d.body === 4
  const swimming = d.body === 7,
    insect = d.body === 5
  const vertical = tall || arch
  const power = Math.sqrt(bulk)
  const length = 0.79 + age * 0.21
  const depth = (d.body === 10 ? 1.068 : d.body === 12 ? 0.897 : 1) * power
  const start = spine[1],
    end = spine[3]
  const mesh = thorax.map(([u, top, a, az, b, bz, c, cz, e, ez, bottom]) => {
    const half: V[] = []
    for (const [i, [y, z]] of [
      [top, 0],
      [a, az],
      [b, bz],
      [c, cz],
      [e, ez],
      [bottom, 0],
    ].entries()) {
      const chest = 1 - MathUtils.smoothstep(u, 0.31, 0.72)
      const sternum = i === 5 ? 1 : i === 4 ? 0.46 : 0
      const lift = age * chest * sternum * MathUtils.smoothstep(u, 0, 0.13)
      const width = z * power * (0.86 + 0.14 * age) * (1 + chest * (plan.breast - 0.805) * 0.76)
      if (tall) {
        // Rotate the rig upright. The ventral seam faces forward (-X).
        half.push([
          -0.945 + u * 1.13 + y * (0.697 + 0.138 * age) * power - 0.048 * lift,
          h + (0.726 - u) * 2.429 * length,
          width * (0.922 + 0.252 * MathUtils.smoothstep(u, 0.28, 0.66)),
        ])
      } else if (arch) {
        // The raised, curved forebody carries the same sternum. Do not
        // propagate the rib cage around a coil or across its neighboring turn.
        const v = u * 2,
          j = Math.min(1, Math.floor(v)),
          t = v - j
        const from = spine[j + 1],
          to = spine[j + 2],
          r = radii[j + 1] * (1 - t) + radii[j + 2] * t
        half.push([
          from[0] * (1 - t) + to[0] * t + y * r * 1.28,
          start[1] * (1 - u) + end[1] * u,
          from[2] * (1 - t) + to[2] * t + z * r * 1.23,
        ])
      } else if (swimming || insect) {
        const x = start[0] + (spine[insect ? 4 : 5][0] - start[0]) * u
        const size = (insect ? 0.553 : 1.076) * power
        half.push([x, start[1] + u * (spine[insect ? 4 : 5][1] - start[1]) + y * size, z * size])
      } else {
        const lean = d.body === 10 ? 0.184 : d.body === 12 ? 0.085 : 0
        const x = (u * 3.68 - 1.964) * length - lean * chest
        const height = h + 0.107 * chest - 0.091 * u + 0.056 * Math.sin(2 * Math.PI * u)
        half.push([x, height + y * depth * (0.807 + 0.193 * age) - 0.092 * lift, width])
      }
    }
    const row = mirror(half)
    // A lateral bend is a translation of the entire loop.
    if (arch) for (let j = half.length; j < row.length; j++) row[j][2] += 2 * half[0][2]
    return row
  })
  return { mesh: vertical ? mesh.reverse() : mesh, axis: vertical ? (1 as const) : (0 as const) }
}

// A second cage wraps the upper arm or haunch. Its proximal loops follow
// the shoulder girdle, its distal loops bind to the elbow or stifle.
// In transverse section the outer head is fuller than the adductor.
const muscle = [
  [-0.777, 0, 0, 0.173, 0],
  [-0.693, 0.618, 0.604, 0.164, -0.054],
  [-0.137, 1.083, 1.036, 0.079, -0.115],
  [0.297, 1.128, 1.048, 0.058, -0.146],
  [0.521, 1.021, 0.963, 0.036, -0.083],
  [0.741, 0.914, 0.847, 0.033, 0.046],
  [0.932, 0.787, 0.715, 0.006, 0.094],
  [1.203, 0.613, 0.531, -0.018, 0.071],
  [1.336, 0, 0, 0, 0],
]
const outline = [
  [1, 0],
  [0.92, 0.51],
  [0.44, 0.981],
  [0.147, 0.93],
  [-0.276, 1.113],
  [-0.826, 0.762],
  [-1.043, 0.217],
  [-0.968, -0.498],
  [-0.411, -0.792],
  [0.315, -0.859],
  [0.917, -0.578],
]
export function upperLimb(hip: V, knee: V, side: number, w: number, back: boolean, age: number): Cage {
  return muscle
    .map(([u, length, width, sweep, twist]) => {
      const t = MathUtils.clamp(u, 0, 1)
      const x = hip[0] + t * (knee[0] - hip[0]) + sweep * w * (back ? -1 : 1)
      const y = hip[1] + u * (knee[1] - hip[1]) * (back && u < 0 ? 1.76 : 1)
      const z = hip[2] + (knee[2] - hip[2]) * t + side * w * 0.621 * Math.min(0, u)
      return outline.map(([s, v]): V => [
        x + w * length * (s + twist * v) * (back ? 1.09 : 0.978),
        y,
        z + side * w * width * (v + 0.112 * age * s * s) * (back ? 1 : 0.974),
      ])
    })
    .reverse()
}
export function trunk(field: Sculpt, d: DNA, spine: V[], radii: number[], h: number, bulk: number) {
  const stage = MathUtils.smoothstep(maturity(d), 0.15, 0.854)
  if (!stage) {
    field.stroke(spine, radii, 0.076)
    return
  }
  const { mesh, axis } = ribcage(d, spine, radii, h, bulk)
  const long = d.body === 2 || d.body === 4
  const core = radii.map((r, i) => {
    if (i < 2 || i > (long || d.body === 5 ? 3 : 5)) return r
    const cut = long || d.body === 5 || d.body === 7 ? 0.083 : i === 2 ? 0.099 : i === 3 ? 0.184 : 0.053
    return r * (1 - cut * stage)
  })
  field.stroke(spine, core, 0.076)
  field.fuse(mesh, axis, 0.126)
}
