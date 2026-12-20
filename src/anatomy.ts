import { adultPlan } from './development.ts'
import { paw as sculptPaw, forelimb } from './limbs.ts'
import { jawGrowth } from './mature.ts'
import { sockets } from './eyes.ts'
import { MathUtils } from 'three'
import { Sculpt } from './sculpt.ts'
import { type V, Part, plus, lerp, grad } from './mesh.ts'
import { type DNA, random, maturity } from './dna.ts'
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
  const age = maturity(d)
  const grow = (a: number, b: number) => a + (b - a) * age
  const wolf = d.body === 10,
    bird = d.body === 12
  const insect = d.body === 5,
    sea = d.body === 7,
    coil = d.body === 4,
    cat = d.body === 6,
    heavy = d.body === 3 || d.body === 8 || d.body === 9
  const pup = d.body >= 10,
    upright = d.body === 11
  const claws = new Part()
  const juvenileHeight = insect
    ? 1.42
    : sea
      ? 1.63
      : upright
        ? 1.19
        : heavy
          ? 1.02 + (bulk - 1) * 0.45
          : pup || cat
            ? 1.01 + (bulk - 1) * 0.43
            : (wyvern ? 1.41 : 1.025) * (titan ? 0.88 : low ? 0.85 : 1.19) + max(0, bulk - 1) * 0.45
  const h = grow(
    juvenileHeight,
    juvenileHeight +
      (insect
        ? 0.36
        : heavy
          ? 0.28
          : sea
            ? 0
            : upright
              ? 0.64
              : bird
                ? 1.02
                : wolf || cat
                  ? wolf
                    ? 0.655
                    : 0.51
                  : 0.53),
  )
  const youngX = coil
    ? -2.1
    : sea
      ? -1.93
      : insect
        ? -1.32
        : upright
          ? -0.49
          : pup
            ? -1.05
            : heavy
              ? -1.69
              : cat
                ? -1.39
                : wyrm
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
  const youngY = coil
    ? 2.91
    : sea
      ? 1.85
      : insect
        ? 1.91
        : upright
          ? 2.53
          : pup
            ? h + (bird ? 1.777 : 1.51)
            : heavy
              ? h + (d.body === 3 ? 0.52 : 0.8)
              : cat
                ? h + 0.94
                : (wyrm
                    ? low
                      ? 2.24
                      : titan
                        ? 2.39
                        : 3.27
                    : h + (low ? 0.558 : titan ? 0.944 : 1.62)) +
                  0.14 * rnd()
  // A broader, longer ribcage carries a projected head. An ambush predator
  // leads with its jaw while a soaring gryphon holds the head above the breast.
  const plan = adultPlan(d)
  const hx = grow(youngX, -plan.reach)
  const hy = grow(youngY, plan.height)
  const youngSize = pup
    ? bird
      ? 1.059
      : wolf
        ? 1.062
        : 1.063
    : coil
      ? 0.75
      : insect
        ? 0.82
        : sea
          ? 1.01
          : heavy
            ? 1.03
            : cat
              ? 1
              : 1.09 * (wyrm ? 0.82 : wyvern ? 0.813 : 0.914) * (titan ? 1.15 : low ? 0.9 : 0.98)
  const headSize = grow(youngSize, plan.skull * (titan ? 1.065 : low ? 0.946 : 1))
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
  // Different centerlines define swimming, hovering, crouching and upright families.
  function path(points: V[], widths: number[]) {
    spine.splice(0, spine.length, ...points)
    radii.splice(0, radii.length, ...widths.map((w) => w * Math.sqrt(bulk)))
  }
  const head: V = [hx, hy, 0]
  if (coil)
    path(
      [
        head,
        [-1.46, 2.66, -0.2],
        [-1, 2.15, -0.57],
        [-1.24, 1.32, -0.37],
        [-1.39, 0.84, 0.47],
        [-0.95, 0.59, 1.13],
        [0.03, 0.67, 1.42],
        [0.71, 1.11, 0.97],
        [0.79, 1.93, 0.25],
        [0.39, 2.47, -0.44],
        [0.45, 2.51, -1.17],
        [1.14, 1.88, -1.46],
        [1.47, 1.02, -1.3],
        [2.15, 0.63, -0.85],
        [2.87, 0.73, 0.08],
        [3.17, 1.44, 0.74],
        [2.94, 2.23, 0.94],
        [3.21, 2.97, 0.73],
      ],
      [
        0.26, 0.33, 0.37, 0.38, 0.39, 0.36, 0.35, 0.33, 0.31, 0.285, 0.26, 0.24, 0.22, 0.2, 0.18, 0.15,
        0.12, 0.08,
      ],
    )
  if (sea)
    path(
      [
        head,
        [-1.41, 1.8, 0],
        [-0.84, 1.71, 0],
        [-0.18, 1.56, 0],
        [0.75, 1.33, -0.15],
        [1.61, 1, -0.35],
        [2.44, 0.88, -0.29],
        [2.95, 1.19, 0.22],
        [2.99, 1.86, 0.89],
        [2.59, 2.39, 1.28],
      ],
      [0.47, 0.71, 0.86, 0.91, 0.76, 0.53, 0.38, 0.27, 0.18, 0.11],
    )
  if (insect)
    path(
      [
        head,
        [-0.92, 1.56, 0],
        [-0.53, 1.4, 0],
        [-0.11, 1.39, 0],
        [0.52, 1.39, 0],
        [0.97, 1.43, 0],
        [1.64, 1.47, 0],
        [2.27, 1.34, 0],
        [2.83, 1.13, 0],
      ],
      [0.26, 0.32, 0.48, 0.44, 0.143, 0.29, 0.49, 0.37, 0.08],
    )
  if (heavy) {
    spine[2] = [-1, h + 0.29, 0]
    for (let i = 2; i <= 5; i++) radii[i] *= 1.17
  }
  if (pup || cat) {
    path(
      [
        head,
        [hx + 0.14, hy - 0.53, 0],
        [upright ? -0.21 : -0.62, h + 0.29, 0],
        [-0.28, h, 0],
        [0.26, h - 0.035, 0],
        [0.72, h - 0.1, 0],
        [1.16, 0.58, 0],
        [1.61, 0.48, 0.11],
        [2.02, 0.59, 0.28],
        [2.26, 0.97, 0.45],
      ],
      [0.4, 0.49, 0.59, 0.68, 0.59, 0.47, 0.27, 0.205, 0.15, 0.09],
    )
  }
  if (pup) {
    // Short juvenile tails keep the brush, plumes or flukes near the haunch.
    const tail: V[] = upright
      ? [
          [0.821, 0.658, 0],
          [1.163, 0.561, 0.059],
          [1.46, 0.599, 0.097],
          [2.001, 0.736, 0.07],
        ]
      : wolf
        ? [
            [1.007, 0.806, 0],
            [1.157, 0.697, 0.045],
            [1.517, 0.606, -0.01],
            [1.772, 0.692, -0.025],
          ]
        : [
            [0.982, 0.782, 0],
            [1.091, 0.692, 0.058],
            [1.237, 0.591, 0.079],
            [1.364, 0.517, 0.058],
          ]
    spine.splice(6, 4, ...tail)
  }
  // Retain homologous joints along the spine for the catalyst and species attachments.
  const settle = (i: number, target: V, width: number) => {
    spine[i] = spine[i].map((v, k) => grow(v, target[k])) as V
    radii[i] = grow(radii[i], width * Math.sqrt(bulk))
  }
  if (age > 0) {
    if (wyrm || coil || sea || insect) {
      // Stretch the swimming stroke / coils, lift the forebody and taper the trailing arc.
      for (let i = 1; i < spine.length; i++) {
        const [x, y, z] = spine[i]
        const neck = i < 4,
          offset = i === 1 ? (hx - youngX) * 0.52 : 0
        spine[i] = [
          x * (1 + (x > 0 ? 0.31 : 0.18) * age) + offset,
          y + age * (insect ? 0.37 : sea ? 0.09 * i : neck ? 0.26 : 0.18 * Math.max(0, y - 0.65)),
          z * (1 + 0.15 * age),
        ]
        radii[i] *= 1 + age * (neck ? 0.24 : 0.075)
      }
    } else {
      const chest = upright ? -0.61 : heavy ? -0.78 : -1.04
      const neckRise = upright ? 1.51 : bird ? 1.23 : wolf ? 0.76 : 0.39
      settle(
        1,
        [hx + (upright || bird ? 0.34 : 0.525), hy + (wolf || cat || heavy ? 0.086 : -0.32), 0],
        wolf ? 0.65 : bird ? 0.425 : 0.49,
      )
      settle(2, [chest - 0.32, h + neckRise, 0], wolf ? 0.885 : bird ? 0.54 : 0.606)
      settle(3, [chest, h + (upright ? 0.87 : bird ? 0.43 : 0.167), 0], plan.breast)
      settle(4, [upright ? -0.19 : 0, h + (upright ? 0.194 : -0.093), 0], upright ? 0.733 : 0.585)
      settle(5, [upright ? 0.19 : 1.08, h - 0.105, 0], 0.625)
      const count = spine.length - 6
      for (let i = 6; i < spine.length; i++) {
        const u = (i - 5) / count
        if (bird || upright || wolf) {
          // Curl around the haunch. Keep the last joint clear of the feet.
          const arc = u * (bird ? 3.47 : upright ? 2.19 : 2.39)
          settle(
            i,
            [
              (upright ? 0.19 : 1.08) + (upright ? 2.32 : bird ? 1.78 : 2.65) * sin(arc),
              0.29 + (h - 0.4) * (1 - u) ** 2 + (bird ? 0 : upright ? 0.96 : 0.72) * u ** 5,
              (1 - cos(arc)) * (bird ? 0.898 : upright ? 0.98 : 0.96),
            ],
            0.121 + 0.417 * (1 - u) ** 1.24,
          )
          continue
        }
        const x = 1.08 + 3.46 * Math.sin(1.86 * u)
        const y =
          0.38 +
          (h - 0.49) * Math.max(0, 1 - 1.52 * u) ** 1.27 +
          1.29 * Math.max(0, (u - 0.6) / 0.4) ** 2
        settle(i, [x, y, -0.57 * sin(Math.PI * u * 1.45) + 0.64 * u], 0.101 + 0.437 * (1 - u) ** 1.37)
      }
    }
  }
  const field = new Sculpt(
    [-3.04 - age, -0.68, -2.23 - age * 0.35],
    [3.78 + age * 1.45, 4.09 + age * 0.81, 2.19 + age * 0.55],
    preview ? 0.071 : pup && !age ? 0.036 : 0.044 + age * (pup ? -0.004 : 0.003),
  )
  field.stroke(spine, radii, 0.076)
  const { ink, dark, skin, light, belly, accent, gold } = c
  if (insect) {
    for (const s of [-1, 1])
      for (let i = -1; i <= 1; i++) {
        const Q = (x: number, y: number, z: number): V => [x, y, z * s]
        const knee = Q(
          i * (0.94 + 0.4 * age),
          1.34 + Math.abs(i) * 0.22 + age * 0.92,
          0.88 + age * 0.38,
        )
        const foot = Q(i * (1.24 + 0.72 * age) + 0.07, 0.11, 1.24 + 0.49 * age)
        const leg = [Q(i * 0.5 - 0.16, h, 0.07), knee, foot, plus(foot, [-0.31, -0.062, s * 0.035])]
        p.tube(leg, [0.129, 0.098, 0.049, 0.003], [dark, skin, ink, gold])
        p.oval(knee, [0.142, 0.137, 0.14], [dark, light])
        if (age > 0) {
          const normal = Q(0, 0.17, 1)
          const bend = Q(0.054, 0.077, 0.087)
          p.blade(
            leg[0],
            plus(knee, Q(0.22 * age, 0.21 * age, 0.11)),
            0.155 * age,
            [ink, skin, light, accent],
            normal,
            bend,
            0.61,
            'armor',
          )
          for (let j = 1; j <= 4; j++) {
            const point = lerp(knee, foot, j * 0.167)
            p.blade(
              point,
              plus(point, Q(0.19 * age, 0.104 * age, 0.089)),
              0.049,
              [dark, skin, accent],
              normal,
              Q(0.033, 0, 0.017),
              0.55,
              'satin',
            )
          }
        }
      }
  }
  if (upright) {
    field.oval(
      [grow(-0.13, -0.37), grow(1.14, 2.09), 0],
      [grow(0.79, 0.734), 0.951 + 0.18 * age, 0.78 + 0.023 * age],
      0.23,
    )
    for (const s of [-1, 1]) {
      const Q = (x: number, y: number, z: number): V => [x, y, z * s]
      // Fan the thigh across the flank before turning the shin back to
      // the hock, keeping the outer edge separate from the round belly.
      const thigh = Q(0.118 + 0.154 * age, 0.746 + 0.792 * age, 0.574 + 0.188 * age)
      const knee = Q(-0.15 - 0.235 * age, 0.536 + 0.61 * age, 0.655 + 0.214 * age)
      const hock = Q(0.126 + 0.389 * age, 0.291 + 0.273 * age, 0.637 + 0.19 * age)
      const pad = Q(-0.126 + 0.11 * s * age, 0.177 + 0.036 * age, 0.644 + 0.211 * age)
      field.oval(thigh, [0.449 + 0.172 * age, 0.516 + 0.181 * age, 0.344 + 0.111 * age], 0.193)
      field.stroke(
        [thigh, knee, hock, pad],
        [0.351, 0.281 + 0.099 * age, 0.189 + 0.055 * age, 0.173 + 0.044 * age],
        0.085,
      )
      if (age > 0.2) {
        // Carry the pectoral across the ribcage to the arm. A tapered
        // extensor continues from the raised thigh to the back of the hock.
        const chest = Q(-0.51 - 0.53 * age, 1.42 + 1.227 * age, 0.451)
        field.stroke(
          [plus(chest, [-0.19, -0.049, -0.24 * s]), chest, plus(chest, [0.22, 0.21, 0.31 * s])],
          [0.24 * age, 0.441 * age, 0.304 * age],
          0.134,
          [0.92, 1.04, 1],
        )
        field.stroke(
          [thigh, plus(knee, [0.119, 0.23, s * 0.12]), knee],
          [0.373 * age, 0.417 * age, 0.312 * age],
          0.102,
          [1.24, 1, 0.94],
        )
        field.stroke(
          [knee, plus(lerp(knee, hock, 0.39), [0.042, 0.082, s * 0.124]), hock],
          [0.298 * age, 0.316 * age, 0.19 * age],
          0.084,
        )
      }
      sculptPaw(field, p, c, pad, age, d.body, true)
      forelimb(field, p, c, s, age)
    }
  }
  if (!wyrm && !coil && !sea && !insect && !upright) {
    field.oval(
      [-0.365 - 0.485 * age, h + 0.068, 0],
      [(0.825 + 0.24 * age) * bulk, (0.714 + 0.144 * age) * bulk, (0.664 + 0.122 * age) * bulk],
      0.273,
    )
    field.oval(
      [0.649 + 0.45 * age, h - 0.08 * age, 0],
      [(0.686 + 0.111 * age) * bulk, (0.56 + 0.11 * age) * bulk, 0.57 * bulk],
      0.24,
    )
    for (const s of [-1, 1])
      for (const slot of wyvern ? [1] : d.body === 8 ? [-1, 0, 1] : [-1, 1]) {
        const back = slot === 1
        const x =
            slot * age * (wyvern ? 0.043 : 0.329) +
            (d.body === 8 ? slot * 1.03 : back ? (wyvern ? 0.34 : 0.76) : -0.743),
          z = (back ? 0.458 : 0.493) * bulk + plan.stance * age
        const w =
          (heavy ? 1.13 : 1) *
          (1 + age * (back ? 0.232 : wolf ? 0.74 : 0.42)) *
          (wyvern ? 0.414 : back ? 0.408 : 0.313) *
          Math.sqrt(bulk)
        const lead = d.body === 8 ? 0 : (s === 1 ? 1 : -1) * (low ? 0.229 : 0.095) * (back ? -1 : 1)
        const A = (dx: number, y: number, dz: number): V => [x + dx, y, s * (z + dz)]
        const hip = A(back ? 0.063 : 0.062, h * 0.966 + (back ? -0.083 : 0.127) * age, 0)
        const knee = A((back ? -0.244 : 0.123) * (1 + age * 0.76), h * 0.65, 0.097 + 0.12 * age)
        const heel = A(
          (back ? 0.152 : -0.053) + lead + age * (back ? 0.141 : wolf ? -0.25 : -0.09),
          0.321 + (back ? 0.225 : 0.153) * age,
          0.137 + 0.175 * age,
        )
        const paw = A(
          (back ? -0.049 : -0.239) + lead + age * (back ? 0.104 : s === 1 ? -0.57 : -0.202),
          (pup ? 0.178 : 0.191) + 0.028 * age,
          0.177 + 0.158 * age,
        )
        if (pup || (!cat && age > 0)) {
          // A long shoulder blade slopes toward the spine. The thigh is
          // deeper and rounds back to the pelvis above the bent knee.
          const anchor = A(back ? -0.112 : 0.245, h * (back ? 1.14 : 1.27), -0.121)
          const muscle = A(back ? -0.093 : 0.118, h * 0.844, 0.074)
          field.oval(
            hip,
            [
              w * (back ? 1.076 : 1.16 - age * 0.138),
              w * (1.18 + age * 0.127),
              w * (0.963 - age * 0.046),
            ],
            0.216 + age * 0.09,
          )
          field.stroke(
            [anchor, hip, muscle, knee],
            [w * 0.52, w * 0.871, w * 0.926, w * (back ? 0.778 : 0.719)],
            0.108,
            [1.034, 1, 0.93],
          )
          if (age > 0.2) {
            // The scapular spine and the two heads of the triceps converge
            // at the elbow. Keep the lower leg narrower than the upper arm.
            const power = w * age
            const high = A(back ? 0.08 : 0.41, h * (back ? 1.1 : 1.45), -0.025)
            const outer = A(back ? -0.14 : -0.162, h * 0.95, w * 0.536)
            field.stroke(
              [high, outer, plus(knee, [-0.063, 0.061, 0.068 * s])],
              [power * 0.412, power * 0.589, power * 0.49],
              0.114,
              [1, 1, 0.87],
            )
            field.stroke(
              [hip, A(0.27, h * 0.815, w * 0.509), knee],
              [power * 0.54, power * 0.539, power * 0.436],
              0.082,
            )
            field.stroke(
              [knee, plus(lerp(knee, heel, 0.34), [-0.08, 0.032, 0.071 * s]), heel],
              [power * 0.426, power * 0.59, power * 0.317],
              0.077,
              [1.12, 1, 0.97],
            )
            if (!back)
              field.stroke(
                [A(0.22, h * 1.21, -0.21), A(-0.364, h * 0.93, -0.13), A(-0.134, h * 0.704, -0.14)],
                [power * 0.47, power * 0.704, power * 0.394],
                0.17,
              )
          }
          const ankle = lerp(heel, paw, 0.26)
          ankle[1] += 0.038
          field.stroke(
            [knee, lerp(knee, heel, 0.44), heel, ankle, paw],
            [
              w * 0.671,
              w * (back ? 0.553 : 0.618),
              0.167 + (wolf ? 0.154 : 0.061) * age,
              0.179 + (wolf ? 0.136 : 0.069) * age,
              0.162 + (wolf ? 0.139 : 0.057) * age,
            ],
            0.078,
          )
          sculptPaw(field, p, c, paw, age, d.body, back)
          if (!age) continue
        } else {
          field.oval(hip, [w * 1.19, w * 1.084, w * 1.053], 0.204)
          field.stroke(
            [hip, knee, heel, paw],
            [w * 0.936, w * (back ? 0.851 : 0.776), w * 0.443, 0.194 + 0.039 * age],
            0.092,
          )
          field.oval(
            paw,
            cat ? [0.38, 0.22, 0.337] : [0.257 + 0.108 * age, 0.144 + 0.061 * age, 0.24 + 0.089 * age],
            0.09,
          )
          for (let j = -1; j <= 1; j++) {
            const toe = plus(paw, [
              -0.163 - 0.104 * age + 0.042 * abs(j),
              -0.048,
              (cat ? 0.226 : 0.165 + 0.055 * age) * j,
            ])
            field.oval(
              toe,
              cat
                ? [0.284, 0.178, 0.17]
                : [0.191 + 0.06 * age, 0.131 + 0.033 * age, 0.113 + 0.038 * age],
              0.055,
            )
            const nails = cat ? claws : p
            nails.tube(
              [
                toe,
                plus(toe, [
                  (cat ? -0.34 : -0.16) - 0.12 * age,
                  (cat ? 0.03 : -0.022) + age * 0.092,
                  0.014 * j,
                ]),
                plus(toe, [
                  -(cat ? 0.515 : wyvern ? 0.334 : 0.266) - 0.252 * age,
                  -0.13 - 0.021 * age,
                  0.046 * j,
                ]),
              ],
              [0.059, cat ? 0.093 : 0.071 + age * 0.041, 0.001],
              [ink, dark, belly],
              0.76,
              [0, 0, 1],
              'gold',
              10,
            )
          }
        }
        // The mature paws and shoulders share a continuous scaled surface.
        if (pup) continue
        // Layered shoulder scales follow the curve of the shoulder muscle.
        for (let i = 0; i < 4; i++) {
          const a = A(-0.193 + 0.116 * i, h * 0.97 + 0.061 * sin(i * 0.95), w * 0.76)
          p.blade(
            a,
            plus(a, [0.205, 0.252 - 0.033 * i, s * w * 0.33]),
            0.082,
            [dark, skin, light],
            [0, 0, s],
            [0, 0.016, s * 0.046],
            0.44,
          )
        }
      }
  }
  const frequency = wyrm ? 5.5 : 6.9
  field.bake(p, (x, y, z, nx, ny, nz) => {
    if (pup && !age && d.pattern === 3) {
      const bib = upright
        ? clamp((0.567 - abs(z)) * 14) * clamp((-x - 0.221) * 6) * clamp((y - 0.31) * 7) +
          clamp((0.54 - y) * 6) * clamp((x - 0.38) * 6) * clamp((0.357 - abs(z)) * 8)
        : clamp((-x - 0.691) * 3.14) * clamp((y - 0.694) * 1.85) * clamp((0.669 - abs(z)) * 4)
      const base = skin.clone().lerp(dark, 0.211 * clamp(1 - ny))
      if (!upright) base.lerp(light, 0.136 * clamp(1.6 * ny))
      // Contact shading under the chin, flanks and folded wing roots.
      const hood = clamp((y - 1.1) * 1.58) * clamp((0.52 - x) * 2)
      const shade = 1 - 0.39 * hood - 0.23 * clamp((y - 0.8) * 2) * clamp(1.46 - x) * clamp(x + 0.7)
      return base
        .multiplyScalar(shade)
        .lerp(wolf ? light : belly, clamp(bib) * (wolf ? 0.19 : 1))
        .multiplyScalar((0.42 + 0.58 * clamp(y * 2.1)) * (0.971 + 0.137 * ny))
    }
    if (pup && age < 0.38 && d.pattern === 3) {
      const bib = upright
        ? clamp((-nx - 0.38) * 4) * clamp((-x - 0.31) * 4) * clamp((0.64 - abs(z)) * 8)
        : clamp((-nx - 0.5) * 4) * clamp((y - 0.48) * 2)
      return grad([skin, light, belly], bib).multiplyScalar(0.87 + 0.15 * ny)
    }
    if (pup && d.pattern === 3) {
      // The breast narrows from the clavicle toward the hips. Soft folds follow the throat.
      const width = (upright ? 0.416 : 0.58) + 0.088 * sin((y - 0.96) * 2.58)
      const bib =
        clamp((width - abs(z)) * 6) *
        clamp((-nx - 0.13) * 3) *
        clamp((-x - 0.35) * 3) *
        clamp((y - 0.54) * 3)
      const plate = (1 + cos((y - 0.454 * abs(z) + 0.049 * x) * 22)) * 0.5
      const base = skin
        .clone()
        .lerp(dark, 0.3 * clamp(0.59 - ny))
        .lerp(light, 0.11 * clamp(ny))
      return base
        .lerp(belly, bib * (bird ? 0.21 : wolf ? 0.42 : 0.76))
        .multiplyScalar((0.79 + 0.21 * clamp(y * 1.29)) * (1 - 0.32 * bib * plate ** 4))
    }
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
    } else base.lerp(light, clamp((cos(wave * 1.5 + abs(ny) * 3.69) - 0.81) * 5) * flank)
    base.lerp(belly, pale * 0.88)
    const rings = clamp((cos(wave * 2.93) - 0.71) * 3.4)
    base.multiplyScalar(1 - rings * pale * 0.32)
    if (!wyrm) base.lerp(ink, 0.86 * clamp((0.54 - y) * 2.27) * clamp((1.43 - x) * 3.8))
    return base.multiplyScalar((0.67 + 0.33 * clamp(y * 2.3)) * (1 - 0.098 * hatching))
  })
  if (pup) {
    // Compress the toe pads onto a shared sole instead of balancing on the toes.
    const foot = p.batches.get('hide')![0],
      points = foot.attributes.position
    for (let i = 0; i < points.count; i++) {
      const y = points.getY(i)
      // Lift the forward edge of each ventral shield. Fade across the
      // clavicles so the overlapping ridges end before the arm sockets.
      if (age && (upright || wolf) && y > 0.56) {
        const x = points.getX(i),
          z = abs(points.getZ(i))
        const coverage =
          clamp((0.55 - z) * 6) *
          clamp((-x - 0.48) * 3) *
          clamp((-foot.attributes.normal.getX(i) - 0.2) * 3) *
          clamp((y - 0.56) * 3)
        const phase = (y - 0.454 * z + 0.049 * x) * 22
        points.setX(i, x - 0.036 * age * coverage * (0.5 - 0.5 * cos(phase)) ** 0.71)
      }
      if (y < 0.24) points.setY(i, max(0.001, y - 0.039 * (1 - MathUtils.smoothstep(y, 0.033, 0.24))))
    }
    foot.computeVertexNormals()
  }
  const socket: V = upright
    ? [0.21 - 0.604 * age, 1.59 + 1.11 * age, 0.47 + 0.091 * age]
    : wyrm || coil
      ? [spine[2][0], spine[2][1], radii[2] * 0.5]
      : [-0.441 - 0.39 * age, h + 0.361 * bulk, 0.312 * bulk + 0.113 * age]
  return { spine, radii, hx, hy, headSize, socket, claws, h, bulk }
}

export function skull(p: Part, d: DNA, c: Style, nose: number, preview: boolean) {
  const f = new Sculpt(
    [-3.32, -1.08, -1.197],
    [1.172, 1.095, 1.197],
    preview ? 0.056 : d.body >= 10 && !maturity(d) ? 0.026 : 0.032,
  )
  const growth = jawGrowth(d)
  const blunt = d.face === 2,
    bill = d.face === 1,
    long = d.face === 3
  const vault = growth * (bill ? 0.04 : blunt ? -0.195 : long ? 0.02 : -0.17)
  const jowl = growth * (blunt ? 0.084 : bill ? -0.074 : -0.034)
  f.oval(
    [0, vault * 0.28, 0],
    [0.914 + growth * (long ? 0.105 : bill ? -0.102 : 0), 0.834 + vault * 0.66, 0.919 + jowl * 0.6],
    0.13,
  )
  for (const side of [-1, 1])
    f.oval(
      [-0.253, -0.215, side * (0.606 - 0.07 * growth)],
      [0.449, 0.345 + jowl * 0.69, 0.316 + jowl],
      0.16,
    )
  if (d.body !== 5)
    for (const side of [-1, 1]) {
      // Cushion the orbital rim with a cheekbone and a continuous brow.
      f.oval([-0.456, 0.036, 0.43 * side], [0.317, 0.368, 0.344], 0.076)
      f.oval([-0.455, 0.293, 0.445 * side], [0.303, 0.172, 0.301], 0.081)
    }
  const juvenile = (d.body >= 10 ? 1 : 0.71) * (1 - maturity(d)) ** 2
  if (juvenile) {
    // Bring the cheek up underneath the orbit. The zygomatic arch fans
    // into the temple instead of ending in an isolated bump below the eye.
    for (const s of [-1, 1]) {
      f.oval(
        [-0.471, -0.207, s * 0.569],
        [0.367, 0.247, 0.271].map((v) => v * juvenile ** 0.31) as V,
        0.121 * juvenile,
      )
      f.oval(
        [-0.372, 0.304, s * 0.569],
        [0.32, 0.194, 0.233].map((v) => v * juvenile ** 0.31) as V,
        0.098 * juvenile,
      )
    }
  }
  const hasSnout = !growth && d.face !== 1 && (d.body !== 7 || d.face === 2)
  const closed = hasSnout && maturity(d) < 0.24
  if (growth) {
    for (const s of [-1, 1]) {
      f.stroke(
        [
          [-0.87, 0.217, 0.372 * s],
          [-0.54, 0.304, 0.602 * s],
          [-0.073, 0.412, 0.683 * s],
          [0.46, 0.491, 0.562 * s],
        ],
        [0.068, 0.102, 0.142, 0.094],
        0.107,
        [1, 0.823, 1],
      )
      f.oval([-0.165, -0.282, 0.555 * s], [0.53, 0.296 + jowl * 0.88, 0.281 + jowl], 0.129)
    }
    // The nasal bones share a continuous slope with the frontal bone.
    // Keep the outer orbit thin so the movable brow remains visible.
    f.stroke(
      [
        [-0.16, 0.36, 0],
        [-0.555, 0.294, 0],
        [-0.813, 0.212, 0],
        [-1.034, 0.137, 0],
      ],
      [0.389, 0.323, 0.237, bill ? 0.093 : 0.149],
      0.113,
      [1, 0.88, 1.32],
    )
  }
  const smile = d.body === 11 && d.face === 0 && !maturity(d)
  const lipHeight = (x: number) => {
    const t = clamp((-x - 0.44) / (1.416 * nose - 0.44))
    if (smile)
      return -0.156 - 0.242 * MathUtils.smoothstep(t, 0.042, 0.96) - 0.045 * sin(Math.PI * t * 2.27)
    if (d.body === 10 && !maturity(d))
      return (
        -0.21 - 0.184 * MathUtils.smoothstep(t, 0.24, 0.86) + 0.018 * MathUtils.smoothstep(t, 0.77, 1)
      )
    return (
      -0.258 -
      0.113 * sin(t * 2.42) -
      0.032 * t +
      (d.face === 2 ? 0.021 * sin(2 * Math.PI * t) : 0.024 * cos(t * 3 * Math.PI))
    )
  }
  if (closed) {
    f.oval(
      [-nose * 0.813, -0.406, 0],
      [nose * 0.561, 0.237 - (blunt ? 0.035 : 0) * juvenile, d.face === 2 ? 0.47 : 0.566],
      0.125,
    )
    if (juvenile)
      for (const s of [-1, 1]) {
        // Paired whisker pads on the cub, broader, flatter maxilla on the swimmer.
        const center: V = blunt
          ? [-1.125 * nose, -0.226, s * 0.213]
          : [-0.954 * nose, -0.203, s * 0.377]
        f.oval(center, blunt ? [0.278, 0.186, 0.216] : [0.342, 0.176, 0.233], 0.107)
      }
    f.oval([-nose * 1.154, -0.34, 0], [nose * 0.24, 0.188, d.face === 2 ? 0.303 : 0.432], 0.118)
  }
  if (hasSnout)
    f.oval(
      [-nose * 0.79, -0.176, 0],
      [nose * 0.635, d.face === 2 ? 0.298 : 0.327, d.face === 2 ? 0.51 : 0.615],
      0.149,
    )
  if (hasSnout) {
    f.oval(
      [-nose * 0.669, 0.026, 0],
      [0.508, 0.334 - juvenile * (blunt ? 0.073 : 0.026), 0.311 - juvenile * 0.034],
      0.193,
    )
    f.oval([-nose * 1.186, -0.197, 0], [nose * 0.251, 0.232, d.face === 2 ? 0.382 : 0.491], 0.102)
  }
  f.bake(p, (x, y, z, nx, ny, nz) => {
    const t = clamp((y + 0.631) * 0.71)
    const core = grad([c.belly, c.skin, c.skin, c.light], t)
    if (juvenile && bill)
      core.lerp(
        c.belly,
        juvenile * 0.76 * MathUtils.smoothstep(-y, 0.201, 0.556) * MathUtils.smoothstep(-x, 0.13, 0.77),
      )
    if (hasSnout) core.lerp(c.light, clamp((-x - 0.83) * 1.846) * (0.63 - 0.313 * juvenile))
    const m = abs(z) - 0.248 + 0.186 * cos(x * 7 + y * 6)
    if (d.pattern === 1 || (d.face === 2 && d.body < 10))
      core.lerp(c.ink, clamp((sin(m * 15 + x * 4) - 0.47) * 2) * clamp(y * 3.22) * 0.82)
    if (d.body < 10 && (d.pattern === 3 || d.element === 2))
      core.lerp(c.belly, clamp((0.32 - abs(z) - y * 0.22) * 9) * clamp((y + 0.33) * 3))
    if (closed && smile) {
      const cream =
        clamp((-0.073 - y + 0.024 * cos(x * 6)) * 7) *
        clamp((0.61 - x) * 2) *
        (1 - MathUtils.smoothstep(-x, 0.702, 1.04))
      core.lerp(c.belly, cream * 0.946)
    }
    if (closed && x < -0.42) {
      const towardNose = clamp((-x - 0.44) / (1.416 * nose - 0.44))
      const seam = y - lipHeight(x)
      if (juvenile && blunt)
        core.lerp(
          c.belly,
          0.226 *
            MathUtils.smoothstep(-x, 0.676, 1.054) *
            (1 - MathUtils.smoothstep(y, -0.233, -0.029)),
        )
      core.lerp(d.face === 2 ? c.light : c.belly, clamp(0.5 - seam * 15) * clamp(towardNose * 6))
      const width = smile
        ? 0.012 + 0.039 * MathUtils.smoothstep(-x, 0.945, 1.265)
        : d.body === 10
          ? 0.02
          : 0.035
      core.lerp(
        smile ? c.ink.clone().setHex(0x421c16) : c.ink,
        clamp((width - abs(seam)) * 42) * clamp((towardNose - (blunt ? 0.247 * juvenile : 0)) * 6),
      )
    }
    const orbit = (x + 0.673) ** 2 + (abs(z) - 0.61) ** 2 + (y - 0.052) ** 2
    const upper = MathUtils.smoothstep(y, -0.16, 0.17)
    core.lerp(
      c.ink,
      (0.948 + juvenile * (0.34 * upper - 0.301)) *
        Math.exp(-orbit / (0.116 + juvenile * (upper * 0.033 - 0.019))),
    )
    if (growth) {
      const stripe = y - 0.097 - (x + 0.68) * (blunt ? 0.47 : bill ? 0.34 : 0.12)
      const mask =
        Math.exp((-stripe * stripe) / 0.013) * clamp((x + 0.71) * 6) * clamp((abs(z) - 0.49) * 4)
      core.lerp(c.ink, growth * mask * (bill ? 0.84 : blunt ? 0.67 : 0.42))
      core.lerp(c.dark, 0.41 * growth * clamp(0.74 - y))
      core.lerp(c.ink, growth * clamp((0.34 - orbit) * 2.4) * 0.25)
      core.lerp(c.skin, growth * 0.53 * clamp((y - 0.212) * 3))
    }
    return core.multiplyScalar(0.91 + ny * 0.119)
  })

  // Draw the lip inward on hatchlings. As the jaw releases, round off the
  // underside of the upper muzzle to form the roof of the open mouth.
  if (hasSnout) {
    const g = p.batches.get('hide')![0],
      pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i)
      const start = MathUtils.smoothstep(-x, 0.44, 0.81)
      if (!start) continue
      if (closed) {
        const dy = y - lipHeight(x)
        const roll = juvenile * start * 0.017 * Math.exp(-(((dy - 0.066) / 0.069) ** 2))
        const cut =
          (smile ? 0.039 : 0.027 - 0.006 * juvenile) *
            (blunt && juvenile ? MathUtils.smoothstep(-x, 0.627, 0.919) : start) *
            Math.exp(-(dy * dy) / 0.0013) -
          roll
        const cleft = blunt
          ? juvenile * 0.023 * Math.exp(-(z * z) / 0.0023) * MathUtils.smoothstep(y, -0.414, -0.304)
          : 0
        pos.setXYZ(
          i,
          x + (cut + cleft) * MathUtils.smoothstep(-x / nose, 1.15, 1.41),
          y - cut * dy * (smile ? -10 : 11),
          z * (1 - cut * 1.91),
        )
      } else {
        const lower = -0.312 + 0.033 * Math.cos((x * 4.7) / nose)
        if (y < lower) pos.setY(i, y + start * (lower - y) * 0.68)
      }
    }
    g.computeVertexNormals()
  }
  if (smile) {
    // Seat small milk teeth along the sculpted upper lip, including the
    // round front, by finding points on the skin along radial sightlines.
    const pos = p.batches.get('hide')![0].attributes.position
    for (let j = -7; j <= 7; j++) {
      const theta = j * 0.145,
        dx = -cos(theta),
        dz = sin(theta)
      // Fit a local radius to the lip instead of snapping each tooth
      // to a single vertex, which crowds adjacent teeth at the corners.
      let radius = 0,
        weight = 0
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          y = pos.getY(i),
          z = pos.getZ(i)
        if (x > -0.871) continue
        const cross = (x + 0.828) * dz - z * dx
        if (abs(cross) > 0.068) continue
        const offset = y - lipHeight(x) - 0.022
        const k = Math.max(0, 1 - (cross * cross + offset * offset) / 0.0045) ** 3
        radius += k * ((x + 0.828) * dx + z * dz)
        weight += k
      }
      if (!weight) continue
      const r = radius / weight - 0.006
      const x = -0.828 + r * dx
      const gum: V = [x, lipHeight(x) + 0.036, r * dz]
      p.tube(
        [
          plus(gum, [-0.016 * dx, 0.016, -0.016 * dz]),
          plus(gum, [0, -0.019, 0]),
          plus(gum, [-0.005 * dx, -0.038 - 0.009 * cos(j * 3), -0.005 * dz]),
        ],
        [0.014, 0.014, 0.002],
        [c.ink, c.belly.clone().lerp(c.ink, 0.49), c.belly],
        0.79,
        [0, 0, 1],
        'satin',
        8,
        5,
      )
    }
  }
  if (d.body !== 5) sockets(p.batches.get('hide')![0], d)
}
