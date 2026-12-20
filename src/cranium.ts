import { MathUtils } from 'three'
import { mirror, subdivide, surface } from './cage.ts'
import { random, type DNA } from './dna.ts'
import type { V } from './mesh.ts'

// Artist controls in local head space. Read each half loop from the midline
// over the frontal, supraorbital shelf, socket, cheek, jaw hinge and throat.
// The two insets beside the eye keep the cheek and brow on separate planes.
type SkullSection = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
]
const vault: SkullSection[] = [
  [-1.163, 0.093, 0.093, 0, 0.093, 0, 0.093, 0, 0.093, 0, 0.093, 0, 0.093, 0, 0.093],
  [
    -1.08, 0.255, 0.236, 0.126, 0.169, 0.221, 0.111, 0.268, 0.016, 0.275, -0.064, 0.22, -0.138, 0.163,
    -0.17,
  ],
  [
    -0.885, 0.394, 0.376, 0.262, 0.301, 0.409, 0.224, 0.489, 0.085, 0.48, -0.104, 0.513, -0.222, 0.39,
    -0.256,
  ],
  [
    -0.723, 0.498, 0.478, 0.33, 0.379, 0.534, 0.296, 0.655, 0.073, 0.605, -0.098, 0.68, -0.312, 0.592,
    -0.363,
  ],
  [
    -0.558, 0.629, 0.576, 0.368, 0.472, 0.651, 0.34, 0.804, 0.12, 0.756, -0.091, 0.835, -0.421, 0.761,
    -0.499,
  ],
  [
    -0.336, 0.737, 0.716, 0.437, 0.541, 0.783, 0.346, 0.873, 0.086, 0.84, -0.117, 0.965, -0.522, 0.807,
    -0.608,
  ],
  [
    -0.065, 0.799, 0.743, 0.551, 0.514, 0.928, 0.265, 0.921, 0.025, 0.893, -0.186, 0.99, -0.565, 0.729,
    -0.683,
  ],
  [
    0.217, 0.773, 0.713, 0.585, 0.471, 0.918, 0.249, 0.89, 0.026, 0.817, -0.198, 0.884, -0.531, 0.686,
    -0.645,
  ],
  [
    0.519, 0.651, 0.564, 0.495, 0.401, 0.755, 0.186, 0.779, 0, 0.71, -0.162, 0.715, -0.45, 0.508,
    -0.548,
  ],
  [
    0.778, 0.449, 0.416, 0.35, 0.297, 0.512, 0.138, 0.566, 0, 0.548, -0.135, 0.52, -0.302, 0.379,
    -0.391,
  ],
  [
    0.943, 0.19, 0.184, 0.168, 0.107, 0.234, 0.044, 0.256, 0, 0.25, -0.065, 0.233, -0.144, 0.149,
    -0.173,
  ],
  [1.004, 0.02, 0.02, 0, 0.02, 0, 0.02, 0, 0.02, 0, 0.02, 0, 0.02, 0, 0.02],
]
// Independent shape keys. Order matches the four inherited face genes.
const targets = [
  { dome: -0.069, jaw: -0.011, breadth: -0.019, brow: 0.023, nape: 0.07 },
  { dome: 0.103, jaw: -0.052, breadth: -0.039, brow: 0.053, nape: -0.097 },
  { dome: -0.101, jaw: 0.042, breadth: 0.027, brow: 0.067, nape: -0.045 },
  { dome: 0.018, jaw: -0.064, breadth: -0.054, brow: 0.006, nape: 0.127 },
]
export function cranium(d: DNA, age: number, preview: boolean) {
  const key = targets[d.face]
  const rng = random(d.seed + 622)
  const crest = key.dome + (rng() - 0.5) * 0.048
  const breadth =
    key.breadth + (d.build === 0 ? 0.041 : d.build === 1 ? -0.027 : 0) + (rng() - 0.5) * 0.043
  const cage = vault.map((row) => {
    const x = row[0],
      fore = MathUtils.smoothstep(-x, 0.32, 0.998)
    const loop: V[] = []
    for (let i = 0; i <= 7; i++) {
      const y = row[i === 0 ? 1 : 2 * i],
        z = i === 0 || i === 7 ? 0 : row[1 + 2 * i]
      const hinge = MathUtils.smoothstep(-y, 0.041, 0.436)
      const brow = MathUtils.smoothstep(y, 0.138, 0.386) * (1 - MathUtils.smoothstep(y, 0.48, 0.691))
      const high = MathUtils.smoothstep(y, 0.21, 0.745)
      const occiput = MathUtils.smoothstep(x, 0.08, 0.969)
      const round = (1 - age) * (1 - fore)
      loop.push([
        x + age * key.nape * occiput,
        y +
          age * (crest * high + key.brow * brow * (1 - occiput) - key.jaw * hinge * 0.66) +
          round * (0.091 * high - 0.051 * hinge),
        z * (1 + age * (breadth + hinge * key.jaw) * (1 - fore) + round * 0.032),
      ])
    }
    return mirror(loop)
  })
  return surface(subdivide(cage, preview ? 2 : 3))
}
