import { MathUtils } from 'three'
import { Sculpt } from './sculpt.ts'
import { type V, Part, plus, grad } from './mesh.ts'
import { type DNA, random } from './dna.ts'
import type { Style } from './dragon.ts'
const { sin, cos, abs, max } = Math
const clamp = (t: number) => MathUtils.clamp(t, 0, 1)

// The long axis runs from muzzle (-X) to tail (+X). Body, limbs and toes are
// all sculpted into the same field. Horns, claws and wings remain articulate.
export function anatomy(d: DNA, p: Part, c: Style, preview: boolean) {
  const rnd = random(d.seed),
    wyrm = d.body === 2,
    wyvern = d.body === 1
  const titan = d.build === 0,
    low = d.build === 1
  const bulk = (titan ? 1.19 : low ? 0.84 : 0.95) * Math.sqrt(d.size / 100)
  const h = (wyvern ? 1.41 : 1.025) * (titan ? 0.88 : low ? 0.85 : 1.19) + max(0, bulk - 1) * 0.45
  const hx = wyrm
    ? low
      ? -1.77
      : titan
        ? -0.96
        : -1.41
    : wyvern
      ? low
        ? -1.98
        : -1.6
      : low
        ? -1.78
        : -1.31
  const hy =
    (wyrm ? (low ? 2.24 : titan ? 2.39 : 3.27) : h + (low ? 0.558 : titan ? 0.944 : 1.62)) +
    0.14 * rnd()
  const headSize = (wyrm ? 0.82 : wyvern ? 0.813 : 0.914) * (titan ? 1.15 : low ? 0.9 : 0.98)
  const spine: V[] = wyrm
    ? [
        [hx, hy, 0],
        [hx + 0.58, hy - 0.262, -0.167],
        [-0.448, hy * 0.66, -0.38],
        [-0.886, hy * 0.4, -0.149],
        [-0.904, 0.55, 0.35],
        [-0.18, 0.434, 0.99],
        [0.93, 0.384, 1.013],
        [1.932, 0.361, 0.42],
        [2.16, 0.462, -0.532],
        [1.845, 0.647, -1.16],
        [1.305, 0.94, -1.367],
        [1.121, 1.423, -1.324],
        [1.654, 1.93, -1.096],
        [2.48, 2.11, -0.719],
        [2.858, 2.581, -0.422],
      ]
    : [
        [hx, hy, 0],
        [hx + 0.228, hy - 0.267, 0],
        [-0.849, h + (low ? 0.17 : 0.446), 0],
        [-0.544, h + 0.072, 0],
        [0.11, h - 0.078, 0],
        [0.784, h - 0.052, 0],
        [1.413, h * 0.712, -0.104],
        [1.921, h * 0.416, 0.061],
        [2.36, 0.35, 0.49],
        [2.74, 0.42, 0.965],
        [2.992, 0.792, 1.13],
        [2.975, 1.313, 1.01],
      ]
  const tailLength = 0.885 + rnd() * 0.21
  const reach = (low ? 1.28 : titan ? 0.81 : 1.04) * (0.91 + rnd() * 0.18)
  for (let i = wyrm ? 9 : 6; i < spine.length; i++) {
    const o = spine[i]
    o[0] = 1 + (o[0] - 1) * tailLength
    if (wyrm) o[1] = 0.6 + (o[1] - 0.6) * (low ? 0.68 : titan ? 0.83 : 1.06)
    else o[1] *= reach
  }
  const radii = (
    wyrm
      ? [
          0.286, 0.381, 0.421, 0.489, 0.503, 0.416, 0.369, 0.33, 0.295, 0.273, 0.233, 0.21, 0.186,
          0.154, 0.105,
        ]
      : [0.344, 0.383, 0.491, 0.669, 0.605, 0.518, 0.353, 0.269, 0.211, 0.177, 0.141, 0.084]
  ).map((r, i) => r * (1 + (bulk - 1) * (i < 6 ? 0.91 : 0.41)) * (wyvern ? 0.87 : 1))
  const field = new Sculpt([-2.89, -0.7, -2.12], [3.74, 4.04, 2.04], preview ? 0.073 : 0.044)
  field.stroke(spine, radii, 0.076)
  const { ink, dark, skin, light, belly, accent, gold } = c
  if (!wyrm) {
    field.oval([-0.365, h + 0.068, 0], [0.825 * bulk, 0.714 * bulk, 0.664 * bulk], 0.273)
    field.oval([0.649, h, 0], [0.686 * bulk, 0.56 * bulk, 0.57 * bulk], 0.24)
    for (const s of [-1, 1])
      for (const back of wyvern ? [true] : [false, true]) {
        const x = back ? (wyvern ? 0.34 : 0.76) : -0.743,
          z = (back ? 0.458 : 0.493) * bulk
        const w = (wyvern ? 0.414 : back ? 0.408 : 0.313) * Math.sqrt(bulk)
        const lead = (s === 1 ? 1 : -1) * (low ? 0.229 : 0.095) * (back ? -1 : 1)
        const A = (dx: number, y: number, dz: number): V => [x + dx, y, s * (z + dz)]
        const hip = A(back ? 0.063 : 0.062, h * 0.966, 0)
        const knee = A(back ? -0.244 : 0.123, h * 0.65, 0.097)
        const heel = A((back ? 0.152 : -0.053) + lead, 0.321, 0.137)
        const paw = A((back ? -0.049 : -0.239) + lead, 0.191, 0.177)
        field.oval(hip, [w * 1.19, w * 1.084, w * 1.053], 0.204)
        field.stroke(
          [hip, knee, heel, paw],
          [w * 0.936, w * (back ? 0.851 : 0.776), w * 0.443, 0.194],
          0.092,
        )
        field.oval(paw, [0.257, 0.144, 0.24], 0.09)
        for (let j = -1; j <= 1; j++) {
          const toe = plus(paw, [-0.163 + 0.042 * abs(j), -0.048, 0.165 * j])
          field.oval(toe, [0.191, 0.131, 0.113], 0.055)
          p.tube(
            [
              toe,
              plus(toe, [-0.16, -0.022, 0.014 * j]),
              plus(toe, [-(wyvern ? 0.334 : 0.266), -0.13, 0.046 * j]),
            ],
            [0.059, 0.071, 0.001],
            [dark, gold, belly],
            0.76,
            [0, 0, 1],
            'gold',
            10,
          )
        }
        // Layered shoulder scales follow the curve of the shoulder muscle.
        for (let i = 0; i < 4; i++) {
          const a = A(-0.193 + 0.116 * i, h * 0.97 + 0.061 * sin(i * 0.95), w * 0.76)
          p.blade(
            a,
            plus(a, [0.205, 0.252 - 0.033 * i, s * w * 0.41]),
            0.107,
            [dark, skin, i === 0 ? gold : light],
            [0, 0, s],
            [0, 0.016, s * 0.046],
            0.44,
          )
        }
      }
  }
  const frequency = wyrm ? 5.5 : 6.9
  field.bake(p, (x, y, z, nx, ny, nz) => {
    const front = clamp((-x - 0.34) * 1.4)
    const tummy = clamp(0.5 + (0.87 * ny + 0.69 * nx * front) * 0.52)
    const wave = wyrm ? y * 6.17 + x * 2.314 + z * 0.718 : x * frequency - y * 1.932 + z * 0.24
    const stripe = sin(wave + 1.2 * ny + 0.32 * sin(y * 7.23))
    const flank = clamp(1 - abs(ny) * 1.16)
    const base = grad([belly, light, skin, dark], tummy)
    const hatching = clamp(1.04 - ny * 1.26)
    const pale = clamp((0.34 - tummy) * 6)
    if (d.pattern === 0) {
      const spot = sin(1.19 * wave + 2.32 * ny) * cos(1.6 * wave + 7.9 * y + 2 * nz)
      base.lerp(cos(wave) > 0.18 ? accent : belly, clamp((spot - 0.685) * 4.6) * flank)
    } else if (d.pattern === 1) base.lerp(ink, clamp((stripe + ny * 0.54 - 0.467) * 3.96) * (1 - pale))
    else if (d.pattern === 2) {
      base.lerp(ink, 0.69 * (1 - pale))
      base.lerp(light, clamp((sin(wave * 1.7 + 7 * ny) * cos(15 * z + 8 * y) - 0.749) * 4))
    } else base.lerp(gold, clamp((cos(wave * 1.5 + abs(ny) * 3.69) - 0.81) * 5) * flank)
    base.lerp(belly, pale * 0.88)
    const rings = clamp((cos(wave * 2.93) - 0.71) * 3.4)
    base.multiplyScalar(1 - rings * pale * 0.32)
    if (!wyrm) base.lerp(ink, 0.86 * clamp((0.54 - y) * 2.27) * clamp((1.43 - x) * 3.8))
    return base.multiplyScalar((0.67 + 0.33 * clamp(y * 2.3)) * (1 - 0.098 * hatching))
  })
  const socket: V = wyrm
    ? [spine[2][0], spine[2][1], radii[2] * 0.5]
    : [-0.441, h + 0.361 * bulk, 0.312 * bulk]
  return { spine, radii, hx, hy, headSize, socket }
}

export function skull(p: Part, d: DNA, c: Style, nose: number, preview: boolean) {
  const f = new Sculpt([-2.1, -1.08, -1.197], [1.172, 1.095, 1.197], preview ? 0.056 : 0.032)
  f.oval([0, 0, 0], [0.914, 0.834, 0.919], 0.13)
  for (const side of [-1, 1]) f.oval([-0.253, -0.215, side * 0.606], [0.449, 0.345, 0.316], 0.16)
  const hasSnout = d.face === 0 || d.face === 3
  if (hasSnout) f.oval([-nose * 0.79, -0.176, 0], [nose * 0.635, 0.327, 0.66], 0.149)
  f.bake(p, (x, y, z, nx, ny, nz) => {
    const t = clamp((y + 0.631) * 0.71)
    const core = grad([c.belly, c.skin, c.skin, c.light], t)
    if (hasSnout) core.lerp(c.light, clamp((-x - 0.83) * 1.846) * 0.63)
    const m = abs(z) - 0.248 + 0.186 * cos(x * 7 + y * 6)
    if (d.pattern === 1 || d.face === 2)
      core.lerp(c.ink, clamp((sin(m * 15 + x * 4) - 0.47) * 2) * clamp(y * 3.22) * 0.82)
    if (d.pattern === 3 || d.element === 2)
      core.lerp(c.belly, clamp((0.32 - abs(z) - y * 0.22) * 9) * clamp((y + 0.33) * 3))
    return core.multiplyScalar(0.956 + ny * 0.104)
  })
}
