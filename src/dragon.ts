import { coat, headTraits, features, lacewings } from './species.ts'
import { elemental, mantle, infuseWing } from './elements.ts'
import { anatomy, skull } from './anatomy.ts'
import * as T from 'three'
import { Part, grad, plus, times, lerp, type V, type Materials, type Tint } from './mesh.ts'
import { growth, level, random, swatches, type DNA } from './dna.ts'

const { sin, cos, PI } = Math
const sides = [-1, 1]
const hex = (s: string) => new T.Color('#' + s)
const mix = (a: T.Color, b: T.Color, t: number) => a.clone().lerp(b, t)
function style(d: DNA) {
  const coat =
    d.body === 10 && d.element === 2
      ? ['373849', '797782', 'b1afad', 'ede0c9', '948379', 'ff9926', '212331']
      : d.body === 11 && d.element === 4
        ? ['154975', '2d8cc1', '73bcdf', 'fff1d9', '92ccec', '2acbfc', '143558']
        : d.body === 12 && d.element === 1
          ? ['6c3317', 'b9722e', 'eab45d', 'fff0cd', 'e1a74f', 'ffae21', '43211c']
          : swatches[d.element]
  const [dark, skin, light, belly, accent, iris, ink] = coat.map((s) =>
    hex(s).offsetHSL(d.hue / 360, 0, 0),
  )
  const gold = hex('ffbd54'),
    white = hex('fffbea'),
    black = hex('100c22')
  if (d.echo !== undefined && d.echo !== d.element) {
    const echo = swatches[d.echo]
    iris.copy(hex(echo[2]))
    accent.lerp(hex(echo[4]), 0.57)
    dark.lerp(hex(echo[0]), 0.44)
  }
  return { dark, skin, light, belly, accent, iris, ink, gold, white, black }
}
export type Style = ReturnType<typeof style>

function flower(p: Part, o: V, w: number, s: number, c: Style) {
  for (let j = 0; j < 5; j++) {
    const a = (j * 2 * PI) / 5
    p.oval(
      plus(o, [cos(a) * w * 0.6, sin(a) * w * 0.6, 0]),
      [w * 0.65, w * 0.45, w * 0.38],
      [c.accent, c.white],
      [0, 0, a],
      'satin',
      10,
    )
  }
  p.oval(plus(o, [0, 0, s * w * 0.32]), [w * 0.43, w * 0.43, w * 0.32], c.gold, [0, 0, 0], 'gold', 10)
}

// Local space is centered between the eyes, facing toward negative X.
function face(d: DNA, c: Style, materials: Materials, preview: boolean) {
  const { dark, skin, light, belly, accent, iris, ink, gold, white, black } = c
  const h = new Part(),
    blink = new Part(),
    rng = random(d.seed + 29)
  const baby = level(d) === 1,
    soft = baby && d.body >= 10
  const long = d.face === 3,
    beak = d.face === 1,
    cat = d.face === 2,
    raptor = (d.body === 1 && !cat) || beak,
    M = (d.horns / 100) * (baby ? 0.77 : 1 + 0.145 * Math.log(level(d)))
  const brow = soft ? -0.045 : raptor ? 0.14 : long ? 0.03 : 0,
    nose = long ? 1.17 : raptor ? 1.05 : 0.93
  const fork = 0.84 + rng() * 0.39,
    sweep = rng() * 0.29
  skull(h, d, c, nose, preview)
  coat(h, d, true, preview)
  headTraits(h, d, c)
  // Scooped lower jaw, dark lip and a soft muzzle.
  if (d.body === 7 && !beak && !cat) {
    h.oval([-0.89, -0.19, 0], [0.75, 0.285, 0.72], [dark, light])
  } else if (beak) {
    h.tube(
      [
        [-0.344, -0.24, 0],
        [-0.81, -0.235, 0],
        [-1.176, -0.258, 0],
        [-1.396, -0.425, 0],
        [-1.42, -0.624, 0],
      ],
      [0.184, 0.373, 0.216, 0.108, 0],
      [gold, belly, gold, ink],
      1.27,
      [0, 0, 1],
      'gloss',
      24,
      36,
    )
    h.oval([-0.761, -0.493, 0], [0.463, 0.166, 0.339], [gold, ink], [0, 0, 0.06], 'satin', 28)
  } else if (cat) {
    h.oval([-0.644, -0.39, 0], [0.438, 0.26, 0.507], belly)
    for (const s of sides)
      h.oval(
        [-0.791, -0.246, s * 0.198],
        soft ? [0.343, 0.232, 0.314] : [0.373, 0.258, 0.334],
        soft ? [belly, light] : [belly, white],
        [0, 0, 0],
        'satin',
        30,
      )
    h.oval([-1.135, -0.113, 0], [0.092, 0.084, 0.148], ink, [0, 0, -0.39], 'gloss', 20)
    h.tube(
      [
        [-1.146, -0.117, 0],
        [-1.111, -0.247, 0],
        [-1.071, -0.382, 0],
      ],
      [0.016, 0.015, 0.009],
      ink,
    )
  } else {
    h.oval(
      [-0.51, -0.397, 0],
      [nose * 0.788, 0.342, 0.708],
      [belly, belly, light],
      [0, 0, -0.055],
      'satin',
      36,
    )
    h.oval([-nose * 0.76, -0.332, 0], [nose * 0.63, 0.162, 0.616], ink, [0, 0, 0.038], 'satin', 32)
  }
  for (const s of sides) {
    const P = (x: number, y: number, z: number): V => [x, y, s * z]

    if (cat && soft) {
      h.tube(
        [P(-1.112, -0.262, 0), P(-1.082, -0.34, 0.2), P(-0.985, -0.309, 0.44)],
        [0.011, 0.015, 0.002],
        ink,
      )
    } else if (cat) {
      for (let i = 0; i < 3; i++) {
        const a = P(-1.018, -0.256 - 0.052 * i, 0.407)
        h.tube(
          [a, P(-1.03, -0.147 - 0.143 * i, 0.882), P(-0.85, -0.067 - 0.225 * i, 1.282)],
          [0.012, 0.011, 0],
          belly,
          1,
          [0, 1, 0],
        )
      }
      h.tube(
        [P(-1.078, -0.364, 0), P(-1.108, -0.394, 0.245), P(-1.042, -0.352, 0.399)],
        [0.009, 0.017, 0],
        ink,
      )
    } else if (beak) {
      h.oval(P(-1.03, -0.166, 0.359), [0.096, 0.041, 0.034], dark, [0, -s * 0.475, 0.35])
    } else {
      h.oval(
        P(-nose * 1.297, -0.064, 0.345),
        [0.075, 0.048, 0.089],
        dark,
        [0, s * 0.25, -0.56],
        'satin',
        18,
      )
      h.oval(
        P(-nose * 1.32, -0.051, 0.356),
        [0.056, 0.034, 0.065],
        ink,
        [0, s * 0.25, -0.56],
        'satin',
        16,
      )
      h.tube(
        [
          P(-nose * 1.028, -0.313, 0.568),
          P(-nose * 1.014, -0.424, 0.583),
          P(-nose * 0.972, -0.515, 0.555),
        ],
        [0.059, 0.048, 0],
        white,
      )
      h.tube(
        [
          P(-nose * 1.35, -0.351, 0.025),
          P(-nose * 1.237, -0.377, 0.303),
          P(-nose * 1.08, -0.37, 0.516),
          P(-nose * 0.896, -0.311, 0.606),
          P(-nose * 0.752, -0.256, 0.639),
        ],
        [0.014, 0.016, 0.015, 0.019, 0.001],
        ink,
      )
      for (let i = 0; i < 3; i++)
        h.oval(
          P(-0.72 - i * 0.133, 0.115 - i * 0.039, 0.414 - i * 0.017),
          [0.029, 0.024, 0.026],
          belly,
          [0, 0, 0],
          'satin',
          10,
        )
    }
    // Glossy, nested iris with a permanent specular catchlight for small previews.
    const eye = soft ? P(-0.65, 0.022, 0.566) : P(-0.59, 0.071, 0.618)
    const E = (x: number, y: number, z: number) => plus(eye, P(x, y, z))
    const lens = (p: V, r: V, t: Tint) => blink.oval(p, r, t, [0, -s * 0.76, -0.05], 'gloss', 30)
    if (d.body === 5) {
      blink.oval(eye, [0.412, 0.439, 0.314], [ink, iris, ink], [0, -s * 0.76, 0], 'facet', 13)
      for (let j = -3; j <= 3; j++)
        for (let k = -3; k <= 3; k++) {
          if (j * j + k * k > 10) continue
          const a = 0.34 * j,
            b = k * 0.365 + 0.14 * (j % 2)
          blink.oval(
            E(
              -0.236 * cos(a) * cos(b) + 0.266 * sin(a),
              0.419 * sin(b),
              0.23 * cos(a) * cos(b) + 0.269 * sin(a),
            ),
            [0.066, 0.068, 0.062],
            j % 2 ? [ink, iris] : [dark, accent],
            [0, 0, 0],
            'facet',
            6,
          )
        }
    } else {
      lens(eye, [0.302, 0.344 - brow * 0.35, 0.153], ink)
      if (soft) {
        blink.oval(
          E(-0.051, 0, 0.052),
          [0.269, 0.301, 0.132],
          (u, v) => {
            const streak = 0.88 + 0.093 * sin(140 * v + 81 * u) + 0.045 * sin(386 * u)
            return grad([ink, iris, iris, dark, ink], v).multiplyScalar(streak)
          },
          [0, -s * 0.76, -0.05],
          'gloss',
          56,
        )
      } else
        lens(
          E(-0.048, 0.001, 0.047),
          [0.257, 0.297 - brow * 0.34, 0.128],
          [iris, iris, mix(iris, ink, 0.26), ink],
        )
      lens(
        E(-0.096, 0.034, 0.072),
        [
          baby ? 0.146 : long ? 0.107 : raptor ? 0.147 : 0.195,
          baby ? 0.181 : 0.251 - brow * 0.3,
          0.108,
        ],
        black,
      )
      blink.oval(
        E(-0.186, 0.142, 0.071),
        soft ? [0.044, 0.044, 0.044] : [0.071, 0.072, 0.07],
        white,
        [0, 0, 0],
        'light',
        16,
      )
      blink.oval(E(-0.12, -0.084, 0.152), [0.028, 0.028, 0.029], white, [0, 0, 0], 'light', 12)
    }
    if (soft) {
      h.tube(
        [P(-0.88, 0.173, 0.39), P(-0.706, 0.363, 0.511), P(-0.45, 0.402, 0.715), P(-0.187, 0.28, 0.85)],
        [0.024, 0.047, 0.062, 0.016],
        [skin, light, skin],
      )
    } else
      h.tube(
        [
          P(-0.86, 0.294 - brow, 0.325),
          P(-0.67, 0.404 - brow, 0.516),
          P(-0.46, 0.448 - brow * 0.35, 0.707),
          P(-0.18, 0.421, 0.815),
          P(0.06, 0.465, 0.87),
        ],
        [0.025, 0.094, 0.108, 0.074, 0],
        [skin, light, light],
        1,
        [0, 0, 1],
      )
    if (!soft)
      for (let i = 0; i < 4; i++) {
        const r = i === 1 ? 0.062 : 0.037
        h.oval(
          P(
            -0.457 + 0.136 * i,
            -0.241 + 0.08 * (i % 2),
            0.886 + (i === 1 ? 0.029 : i === 2 ? 0.017 : -0.002),
          ),
          [r, r * 0.77, r * 0.55],
          i === 1 ? accent : belly,
          [0, 0, 0],
          'satin',
          14,
        )
      }
    // Swallow-shaped cheek fringe
    if (!soft)
      for (let j = 0; j < 3; j++) {
        h.blade(
          P(0.026, 0.135 - j * 0.165, 0.736),
          P(
            (beak ? 1.421 : 1.04) - j * 0.102,
            0.26 - j * (long ? 0.518 : 0.344),
            (cat ? 1.13 : 0.96) - j * 0.046,
          ),
          0.203 - j * 0.023,
          [skin, light, beak ? gold : cat ? belly : j === 0 ? belly : light],
          P(-0.23, 0, 1),
          P(0, -0.075, 0.085),
          0.52,
        )
      }
    if (long) {
      h.blade(
        P(-0.58, -0.559, 0.134),
        P(-0.327, -1.189, 0.119),
        0.14,
        [belly, light, skin],
        P(1, 0, 0.25),
        P(-0.169, 0, 0),
        0.61,
      )
      h.tube(
        [
          P(-1.12, -0.16, 0.51),
          P(-1.16, -0.24, 0.96),
          P(-0.49, -0.52, 1.26),
          P(0.34, -0.61, 1.47),
          P(0.92, -0.36, 1.49),
        ],
        [0.054, 0.042, 0.027, 0.021, 0],
        [gold, belly, white],
        1,
        [0, 1, 0],
        'gold',
      )
    }
    if (d.crown !== 3 && (!soft || d.crown === 5)) {
      const ear = P(cat ? 0.54 : 0.85, d.crown === 5 ? 1.65 : cat ? 1.15 : 0.7, 1.16)
      h.blade(
        P(0.04, 0.15, 0.62),
        ear,
        d.crown === 5 ? 0.29 : cat ? 0.393 : 0.23,
        [skin, dark, ink],
        P(-0.7, 0, 0.72),
        P(0.018, 0.08, 0.056),
        0.58,
      )
      h.blade(
        P(0.1, 0.21, 0.776),
        plus(ear, P(-0.114, -0.081, -0.002)),
        d.crown === 5 ? 0.173 : cat ? 0.248 : 0.145,
        [light, accent, belly],
        P(-0.7, 0, 0.72),
        P(-0.062, 0.08, 0.112),
        0.43,
      )
    }
    const C = (x: number, y: number, z: number) =>
      plus(P(0.13, 0.535, 0.446), times(P(x + sweep * y, y, z), M))
    const horn = (points: V[], r: number[], color: Tint = [ink, gold, belly]) =>
      h.tube(
        points,
        r.map((v) => v * M),
        color,
        1,
        [0, 0, 1],
        'gold',
        14,
      )
    switch (d.crown) {
      case 0: {
        horn(
          [
            C(0, 0, 0),
            C(0.067, 0.358, 0.147),
            C(0.436, 0.656, 0.238),
            C(0.626, 1.05, 0.3),
            C(0.58, 1.39, 0.382),
          ],
          [0.175, 0.127, 0.085, 0.052, 0],
        )
        horn(
          [C(0.15, 0.439, 0.167), C(0.002, 0.71, 0.185), C(-0.016, fork, 0.265)],
          [0.092, 0.055, 0],
          [gold, belly],
        )
        horn(
          [C(0.48, 0.719, 0.256), C(0.84, 0.861, 0.39), C(1, 1.13, 0.45)],
          [0.081, 0.057, 0],
          [gold, belly],
        )
        h.blade(C(0.56, 0.903, 0.288), C(0.287, 1.23, 0.44), 0.118 * M, [dark, light, belly])
        if (d.element === 0) {
          flower(h, C(0.19, 0.49, 0.266), 0.166 * M, s, c)
          flower(h, C(0.793, 0.86, 0.384), 0.099 * M, s, c)
        }
        break
      }
      case 1: {
        const path: V[] = [C(0, -0.144, -0.072), C(-0.253, 0.088, 0.105)],
          r = [0.14, 0.206]
        for (let j = 0; j <= 32; j++) {
          const t = j / 32,
            v = t * 5.97 - 1.27,
            rad = 0.65 - t * 0.43
          path.push(C(0.28 + rad * sin(v), 0.026 + rad * cos(v), 0.142 + 0.689 * t))
          r.push((0.23 + 0.02 * (j % 2)) * (1 - t * t))
        }
        horn(path, r, [ink, dark, ink, gold, belly])
        break
      }
      case 2:
        for (let i = 0; i < 4; i++) {
          const p = P(-0.27 + i * 0.25, 0.664, 0.284 + i * 0.083)
          h.tube(
            [
              p,
              plus(p, P(0.12, 0.33, 0.087)),
              plus(p, times(P(0.36 + i * 0.16, i === 1 ? 1.13 : 0.735, 0.184 + i * 0.087), M)),
            ],
            [0.102, 0.173, 0],
            [dark, light, white],
            0.86,
            [0, 0, 1],
            'facet',
            5,
            4,
          )
        }
        break
      case 3:
        for (let j = 0; j < 5; j++) {
          const a = P(0.074, 0.421 - j * 0.188, 0.652),
            b = plus(a, times(P(0.48 + 0.135 * j, 0.88 - 0.356 * j, 0.746), M))
          h.blade(a, b, 0.177 * M, [skin, accent, belly], P(-0.72, 0, 0.87), P(0.01, 0.1, 0), 0.53)
          h.tube([a, lerp(a, b, 0.73), b], [0.046, 0.019, 0], belly)
        }
        break
      case 4:
        if (soft) {
          const hornColor =
            d.body === 11
              ? [dark, skin, light]
              : d.body === 10
                ? [dark, ink, dark]
                : [dark, gold, belly]
          horn(
            [C(0, 0, 0), C(0.42, 0.278, 0.18), C(0.904, 0.571, 0.31), C(1.12, 0.984, 0.43)],
            [0.362, 0.254, 0.138, 0],
            hornColor,
          )
          break
        }
        horn(
          [C(0, 0, 0), C(0.37, 0.315, 0.145), C(0.91, 0.57, 0.18), C(1.225, 1.04, 0.113)],
          [0.237, 0.185, 0.113, 0],
          [dark, ink, ink, gold],
        )
        horn(
          [C(0.24, 0.14, 0.069), C(0.735, 0.202, 0.36), C(1, 0.46, 0.44)],
          [0.132, 0.106, 0],
          [dark, ink, gold],
        )
        break
      case 5:
        horn(
          [C(-0.27, 0, -0.22), C(-0.18, 0.482, -0.16), C(-0.1, 0.72, -0.13)],
          [0.104, 0.064, 0],
          [gold, white],
        )
    }
  }
  if (!soft && d.body !== 5) {
    mantle(h, d, c)
    // Forehead gem and layered crest
    for (let j = 0; j < 3; j++)
      h.blade(
        [-0.52 + j * 0.268, 0.58 + j * 0.015, 0],
        [0.145 + j * 0.37, 1.047 + 0.072 * j, 0],
        0.177,
        [skin, light, j === 2 ? accent : belly],
        [0, 1, 0],
        [0, 0.103, 0],
        0.63,
      )
    h.oval([-0.796, 0.381, 0], [0.064, 0.154, 0.112], gold, [0, 0, -0.53], 'gold', 8)
    h.oval([-0.841, 0.414, 0], [0.038, 0.088, 0.069], accent, [0, 0, -0.53], 'gloss', 10)
  }
  const head = h.finish(materials),
    eyes = blink.finish(materials)
  head.add(eyes)
  return { head, eyes }
}

// Curved, scalloped panels between finger bones, with pigment bands near the edge.
function wing(d: DNA, c: Style, s: number, materials: Materials) {
  const p = new Part(),
    { ink, dark, skin, light, belly, accent, gold } = c
  const W = (x: number, y: number, z: number): V => [x, y, s * z],
    N = W(-0.46, 0, 1)
  const edgeTips: V[] = []
  const base = W(0, 0, 0),
    arm = W(0.245, 0.782, 0.58),
    wrist = W(0.466, 1.22, 0.843)
  const span = 0.9 + random(d.seed + 158)() * 0.31
  function membrane(start: V, end: V, pole: V, shade: T.Color) {
    const pos = [],
      uv = [],
      idx = []
    for (let j = 0; j <= 12; j++) {
      const t = j / 12,
        rim = lerp(lerp(start, end, t), pole, sin(t * PI) * 0.153)
      for (let k = 0; k <= 10; k++) {
        const a = k / 10,
          point = lerp(pole, rim, a)
        point[2] += s * sin(PI * t) * sin(PI * a) * 0.115
        pos.push(...point)
        uv.push(t, a)
        const i = j * 11 + k
        if (j * k) idx.push(i - 12, i - 1, i, i - 12, i, i - 11)
      }
    }
    p.surface(
      pos,
      uv,
      idx,
      (u, v) => {
        const vein = Math.pow(Math.abs(Math.cos(PI * (u * 3 + v * 0.4))), 14)
        const rim = Math.pow(1 - Math.sin(PI * u), 4)
        return grad([dark, shade, shade, accent, belly], v ** 1.3).multiplyScalar(
          1 - 0.26 * vein - 0.41 * rim,
        )
      },
      'satin',
    )
  }
  if (d.wings === 6) lacewings(p, c, s)
  else if (d.wings === 1) {
    const tip = W(1.986, 1.924 * span, 1.69)
    const ribs = [
      tip,
      W(2.181, 1.016, 1.735),
      W(1.961, 0.288, 1.482),
      W(1.394, -0.11, 0.996),
      W(0.84, -0.23, 0.538),
      base,
    ]
    edgeTips.push(...ribs.slice(0, 4))
    for (let j = 1; j < ribs.length; j++) {
      membrane(ribs[j - 1], ribs[j], wrist, j % 2 ? skin : mix(skin, light, 0.24))
      p.tube([wrist, lerp(wrist, ribs[j], 0.8), ribs[j]], [0.071, 0.031, 0], [ink, dark, belly])
    }
    p.tube(
      [base, arm, wrist, W(1.183, 1.671 * span, 1.284), tip],
      [0.21, 0.15, 0.118, 0.087, 0],
      [skin, dark, ink, gold],
    )
    p.tube(
      [wrist, W(0.455, 1.525, 0.932), W(0.61, 1.699, 1.077)],
      [0.102, 0.071, 0],
      [ink, gold, belly],
    )
  } else if (d.wings === 2) {
    for (const upper of [false, true]) {
      const angle = upper ? 0.898 : 0.077,
        rad = upper ? 1.329 : 1.047
      const P = (x: number, y: number, z: number) =>
        W(x * cos(angle) - y * sin(angle), x * sin(angle) + y * cos(angle), x * 0.55 + z)
      const o = P(rad, 0, 0),
        r = upper ? 0.69 : 0.629
      const edge = (t: number) => P(rad + cos(t) * rad, r * sin(t) * (1 + 0.088 * cos(6 * t)), 0.028)
      for (let j = 0; j < 12; j++) {
        const a = (PI * j) / 6
        // Fan the wing surface all the way to the rim, pattern it around the eyespot.
        const uv = [],
          pos = [],
          idx = []
        for (let i = 0; i <= 5; i++) {
          const theta = a + (PI * i) / 30,
            pt = edge(theta)
          for (let k = 0; k <= 24; k++) {
            const f = k / 24,
              vertex = lerp(o, pt, f)
            vertex[2] += s * 0.048 * (1 - f) * f
            pos.push(...vertex)
            uv.push(i / 5, f)
            const q = i * 25 + k
            if (i * k) idx.push(q - 26, q - 25, q, q, q - 1, q - 26)
          }
        }
        p.surface(
          pos,
          uv,
          idx,
          (u, v) =>
            mix(
              grad([c.iris, c.iris, ink, accent, accent, skin, skin, dark, light, ink], v),
              ink,
              (1 - sin(PI * u)) * 0.27,
            ),
          'satin',
        )
        p.tube([edge(a), edge(a + PI / 12), edge(a + PI / 6)], [0.048, 0.05, 0.048], ink)
        const pt = lerp(o, edge(a), 0.77)
        p.oval(pt, [0.054, 0.055, 0.056], belly, [0, 0, 0], 'gold', 10)
      }
      p.oval(plus(o, W(-0.02, 0.01, 0.022)), [0.078, 0.078, 0.074], belly, [0, 0, 0], 'light', 14)
    }
  } else if (d.wings !== 5) {
    const fin = d.wings === 3,
      leaf = d.wings === 4
    const n = leaf ? 6 : 11
    for (let j = 0; j < n; j++) {
      const t = j / (n - 1),
        root = lerp(wrist, base, t)
      const end = fin
        ? W(1.234 + 0.676 * sin(PI * t), 1.67 - 1.86 * t, 1.332 - t * 0.58)
        : W(1.93 + 0.185 * sin(PI * t) - t * 0.758, 2.063 * span * (1 - t) - 0.26 * t, 1.79 - t * 0.99)
      edgeTips.push(end)
      const bend = W(0.029, 0.133, 0.033)
      const paint = leaf
        ? [dark, skin, j % 2 ? light : skin, belly]
        : fin
          ? [dark, skin, accent, belly]
          : [dark, dark, j % 2 ? skin : mix(light, skin, 0.25), light, belly]
      p.blade(
        root,
        end,
        leaf ? 0.306 : 0.21,
        (u, v) =>
          grad(paint, v).multiplyScalar(
            0.8 + 0.2 * Math.abs(cos(2 * PI * u)) + 0.098 * cos(v * 19 + sin(u * PI) * 5),
          ),
        N,
        bend,
        0.337,
      )
      const shaft = plus(lerp(root, end, 0.59), plus(bend, times(N, 0.062)))
      p.tube([root, shaft, end], [0.024, 0.016, 0], [dark, light, belly], 1, N, 'satin', 5, 10)
      for (let k = 0; k < 4; k++) {
        const t = 0.186 + 0.154 * k,
          centre = plus(lerp(root, end, t), plus(times(bend, sin(t * PI)), times(N, 0.062)))
        p.tube(
          [centre, plus(centre, W(0.148, 0.139, 0.03))],
          [0.01, 0],
          mix(light, belly, 0.23),
          1,
          N,
          'satin',
          4,
          3,
        )
      }
      if (leaf || fin)
        p.tube(
          [root, plus(lerp(root, end, 0.42), plus(bend, times(N, 0.079))), end],
          [0.042, 0.021, 0.002],
          belly,
        )
      if (!fin && !leaf)
        p.blade(
          plus(root, W(-0.07, -0.03, 0.065)),
          plus(lerp(root, end, 0.665), W(-0.052, 0.046, 0.17)),
          0.2,
          [dark, skin, light],
          N,
          bend,
          0.48,
        )
    }
    p.tube([base, arm, wrist, W(0.971, 1.6, 1.279)], [0.227, 0.191, 0.146, 0], [skin, skin, light])
    for (let j = 0; j < 6; j++) {
      const a = lerp(arm, base, j / 6)
      p.blade(
        a,
        plus(a, W(0.905, 0.348, 0.557)),
        0.158,
        [dark, skin, light],
        N,
        W(0, 0.046, 0.169),
        0.5,
      )
    }
  }
  if (level(d) > 1 || d.body < 10) infuseWing(p, d, c, s, wrist, edgeTips)
  if (level(d) >= 3 && edgeTips.length) {
    // The wrist sprouts a hooked spur, a fan of coverts and finally
    // long outer flight feathers. Everything follows the wing beat.
    const maturity = Math.log2(level(d) / 2)
    const hook = plus(wrist, W(0.27, 0.32 + 0.3 * maturity, 0.29))
    p.tube(
      [arm, wrist, plus(wrist, W(0.017, 0.31, 0.16)), hook],
      [0.117, 0.178, 0.125, 0],
      [dark, gold, belly, gold],
      1,
      N,
      'gold',
    )
    p.oval(plus(wrist, W(-0.047, 0.033, 0.169)), [0.111, 0.148, 0.09], accent, [0, 0, -0.29], 'gloss')
    for (let i = 0; i < Math.min(10, level(d)); i++) {
      const a = lerp(arm, base, i / 10)
      const b = plus(a, W(0.679 + 0.14 * maturity, 0.581 - i * 0.1, 0.742))
      p.blade(a, b, 0.125, [ink, skin, light, gold], N, W(-0.09, 0, 0.21), 0.53, 'gold')
    }
    if (level(d) >= 6) {
      const tip = edgeTips[0]
      for (let j = 0; j < 3; j++) {
        const end = plus(tip, W(0.62 - j * 0.32, 0.92 - 0.25 * j, 0.29 - 0.06 * j))
        p.blade(
          lerp(wrist, tip, 0.43 - j * 0.143),
          end,
          0.145,
          [ink, skin, accent, gold, belly],
          N,
          W(0.06, -0.18, 0.14),
          0.56,
        )
      }
    }
  }
  const g = p.finish(materials)
  const k = (d.span / 100) * (d.body === 1 ? 1.13 : d.body === 2 ? 0.77 : 1)
  g.scale.setScalar(
    k *
      (level(d) === 1 && d.body >= 10 ? (d.body === 11 ? 0.671 : 0.82) : 1) *
      (d.body === 3 ? 0.49 : 1) *
      (1 + 0.097 * Math.log(level(d))),
  )
  return g
}

function tailTip(p: Part, d: DNA, c: Style, o: V) {
  const { dark, skin, light, belly, accent, gold, ink } = c
  const P = (x: number, y: number, z: number): V => plus(o, [x, y, z])
  if (level(d) === 1 && d.body >= 10) {
    if (d.tail === 0) {
      const wolf = d.body === 10
      for (let i = 0; i < 38; i++) {
        const a = i * 2.4,
          r = Math.sqrt(i / 38)
        p.blade(
          P(-0.29, -0.32, 0),
          P(0.49 + 0.45 * r * cos(a), wolf ? 0.86 - 0.42 * r : 0.34 - 0.58 * r, 0.51 * r * sin(a)),
          wolf ? 0.151 : 0.146,
          [dark, skin, light, belly],
          [0, 0, 1],
          [0.14, -0.11, 0.19 * r * sin(a)],
          0.61,
        )
      }
      return
    }
    if (d.tail === 2) {
      for (const s of sides)
        p.tube(
          [P(-0.1, -0.23, 0), o, P(0.07 + 0.285 * s, 0.37, 0.03), P(0.16 + 0.627 * s, 0.71, 0.06)],
          [0.095, 0.117, 0.122, 0],
          [skin, skin, light],
          0.53,
        )
      return
    }
  }
  p.oval(o, [0.151, 0.135, 0.148], gold, [0, 0, 0], 'gold')
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.49,
      b = Math.abs(i)
    const end = P(sin(a) * 0.822, 0.964 - b * 0.229, -0.175 + i * 0.072)
    switch (d.tail) {
      case 0:
        p.blade(o, end, 0.165, [dark, skin, light, belly], [0, 0, 1], [0.084, 0, 0.066 * b], 0.47)
        break
      case 1:
        p.tube(
          [o, P(0.15 * i, 0.32, 0.057 * b), P(0.237 * i - 0.089, 0.646 - 0.09 * b, 0.061 * b), end],
          [0.09, 0.153, 0.093, 0],
          [ink, skin, accent, belly],
          0.87,
        )
        break
      case 2:
        if (i !== 0)
          p.blade(
            o,
            P(i * 0.349, 0.247 + b * 0.29, 0.012),
            0.181,
            [skin, accent, belly],
            [0, 0, 1],
            [i * 0.1, -0.06, 0],
          )
        break
      case 3:
        p.tube(
          [o, lerp(o, end, 0.29), lerp(o, end, 0.71), end],
          [0.063, 0.167, 0.139, 0],
          [dark, light, belly],
          1,
          [0, 0, 1],
          'facet',
          5,
          5,
        )
        break
      case 4:
        p.tube([o, lerp(o, end, 0.3), end], [0.18, 0.147, 0], [ink, dark, gold])
        break
      case 5:
        if (b < 2)
          p.tube(
            [
              o,
              P(0.13 * i + 0.16, 0.354, 0.12 * i),
              P(0.264 * i - 0.093, 0.823, 0.156 * i),
              P(0.318 * i + 0.072, 1.261, 0.084 * i),
            ],
            [0.082, 0.104, 0.057, 0],
            [skin, light, accent, belly],
            0.34,
          )
        break
    }
  }
  if (d.tail === 0 && (d.echo ?? d.element) === 0) flower(p, P(0, 0.191, 0.18), 0.219, 1, c)
}

export function dragon(d: DNA, materials: Materials, preview = false) {
  const c = style(d)
  const wyvern = d.body === 1
  const body = new Part(),
    root = new T.Group()
  const frame = anatomy(d, body, c, preview)
  const { hx, hy, spine, radii, headSize, socket } = frame
  coat(body, d, false, preview)
  const advance = features(body, d, c, frame, materials, root)
  root.scale.setScalar(0.86 * growth(d))
  const fx = elemental(d, c, materials, spine, radii, hy, hx, headSize)
  root.add(fx.group)
  fx.group.visible = level(d) > 1 || d.body < 10
  const secondary = d.echo === undefined ? c : style({ ...d, element: d.echo, hue: 0, echo: undefined })
  if (d.tail !== 6) tailTip(body, d, secondary, spine.at(-1)!)
  const { head, eyes } = face(d, c, materials, preview)
  head.position.set(hx, hy, 0)
  head.scale.setScalar(headSize)
  if (d.face === 3) head.scale.multiply(new T.Vector3(1.13, 0.91, 0.966))
  if (d.face === 2) head.scale.multiplyScalar(1.064)
  const wings = sides.map((s) => {
    const g = wing(
      d,
      {
        ...c,
        light: mix(c.light, secondary.light, 0.66),
        skin: mix(c.skin, secondary.skin, 0.26),
        accent: secondary.accent,
        belly: mix(c.belly, secondary.light, 0.44),
      },
      s,
      materials,
    )
    g.position.set(socket[0], socket[1], s * socket[2])
    g.scale.y *= d.build === 0 ? 0.74 : d.build === 1 ? 0.883 : 1.09
    g.scale.z *= d.build === 1 ? 1.12 : 1
    g.scale.x *= d.build === 0 ? 0.88 : d.build === 1 ? 0.918 : 0.95
    if (d.element === 4) {
      g.scale.y *= 0.708
      g.scale.x *= 1.11
    }
    if (d.element === 3) {
      g.scale.z *= 1.125
      g.scale.y *= 1.084
    }
    if (level(d) === 1 && d.body >= 10) {
      g.position.x += 0.276
      g.position.y += 0.134
      g.scale.y *= d.body === 12 ? 1.32 : 1.21
    }
    return g
  })
  root.add(body.finish(materials), head, ...wings)
  function pose(t: number) {
    advance(t)
    fx.tick(t)
    const b = sin(t * 1.83)
    head.position.y = hy + b * 0.032
    head.rotation.set(
      0.032 * sin(t * 0.86),
      (level(d) === 1 && d.body >= 10 ? 0.528 : wyvern ? 0.294 : 0.412) + 0.071 * sin(t * 0.763),
      0.021 * b - 0.031,
    )
    const closed = Math.min(1, Math.max(0, (cos((t - 2.2) * 1.571) - 0.983) * 61))
    eyes.scale.y = 1 - 0.949 * closed
    wings.forEach((g, i) => {
      g.rotation.x = sides[i] * b * 0.034
      g.rotation.z = (d.build === 1 ? 0.033 : d.build === 0 ? -0.084 : 0.049) + 0.033 * b
    })
  }
  pose(0)
  return { root, pose, c, sparkles: fx.points }
}
