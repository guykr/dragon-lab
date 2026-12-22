import { shadeCreases } from './occlusion.ts'
import { hatchlingWing, flukes } from './hatchling.ts'
import { deepJaw, jawGrowth, facePlates } from './mature.ts'
import { cursorGaze, eyes, expression, type GazeInput } from './eyes.ts'
import { matureSnout, bill, muzzle, sweptHorn } from './face.ts'
import { coat, headTraits, features, lacewings } from './species.ts'
import { elemental, mantle, infuseWing } from './elements.ts'
import { bindBreath } from './breath.ts'
import { anatomy, skull } from './anatomy.ts'
import { accents } from './sparks.ts'
import { scutes } from './scutes.ts'
import { adultPlan } from './development.ts'
import { sculptAdult, sculpted } from './adult.ts'
import * as T from 'three'
import { Part, grad, plus, times, lerp, type V, type Materials, type Tint } from './mesh.ts'
import { growth, level, maturity, random, swatches, type DNA } from './dna.ts'

const { sin, cos, PI } = Math
const sides = [-1, 1]
const hex = (s: string) => new T.Color('#' + s)
const mix = (a: T.Color, b: T.Color, t: number) => a.clone().lerp(b, t)
function style(d: DNA) {
  const coat =
    d.body === 10 && d.element === 2
      ? ['373849', '777883', 'aaa8a8', 'ded6cb', '948379', 'ff9926', '212331']
      : d.body === 11 && d.element === 4
        ? ['154975', '247eae', '69b4d9', 'fff1e2', '92ccec', '23abd0', '143558']
        : d.body === 12 && d.element === 1
          ? ['6c3317', 'ad6628', 'e6a154', 'fff0cd', 'e1a74f', 'ffae21', '43211c']
          : swatches[d.element]
  const [dark, skin, light, belly, accent, iris, ink] = coat.map((s) =>
    hex(s).offsetHSL(d.hue / 360, 0, 0),
  )
  const gold = hex('ffbd54'),
    white = hex('fffbea'),
    black = hex('100c22')
  if (d.body >= 10 && !maturity(d)) {
    if (d.body === 10 && d.element === 2) {
      skin.lerp(hex('786e68'), 0.41)
      dark.lerp(hex('292323'), 0.63)
    }
    if (d.body === 12 && d.element === 1) skin.lerp(hex('985326'), 0.49)
    iris.offsetHSL(d.element === 4 ? 0 : -0.019, 0.035, -0.055)
  }
  const mature = maturity(d)
  // Shift the pigments with age while preserving inherited hue and echo.
  if (mature) {
    const tones =
      d.body === 10 && d.element === 1
        ? ['451717', 'a73b23', 'd56c48', 'd58b52', 'ff7426', 'ff790d', '241319']
        : d.body === 12 && d.element === 3
          ? ['291c41', '664180', 'aa78d7', 'e1c4ff', 'a367fb', 'c457ff', '190e24']
          : d.body === 11 && d.element === 4
            ? ['103754', '287fae', '8bd0e8', 'c0d1c5', '5cedff', '3fccff', '081829']
            : undefined
    if (tones)
      [dark, skin, light, belly, accent, iris, ink].forEach((color, i) =>
        color.lerp(hex(tones[i]).offsetHSL(d.hue / 360, 0, 0), mature),
      )
    else
      [dark, skin, light, belly].forEach((color) => color.offsetHSL(0, -0.09 * mature, -0.035 * mature))
  }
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
  const { dark, skin, light, belly, accent, iris, ink, gold, white } = c
  const h = new Part(),
    brows = [new Part(), new Part()],
    jaw = new Part(),
    pores = new Part(),
    blink = new Part(),
    rng = random(d.seed + 29)
  const age = maturity(d),
    soft = age < 0.39
  const long = d.face === 3,
    beak = d.face === 1,
    cat = d.face === 2,
    raptor = (d.body === 1 && !cat) || beak,
    M = (d.horns / 100) * (0.82 + 0.742 * age)
  const nose = (long ? 1.13 : cat ? 0.823 : raptor ? 1.04 : 0.924) + age * (cat ? 0.382 : 0.464)
  const fork = 0.84 + rng() * 0.39,
    sweep = rng() * 0.29
  skull(h, d, c, nose, preview)
  coat(h, d, true, preview)
  scutes(h, d, true, preview)
  headTraits(h, d, c)
  const grow = jawGrowth(d)
  // Scooped lower jaw, dark lip and a soft muzzle.
  if (deepJaw(d)) {
    h.oval(
      [-0.926, -0.19, 0],
      [0.85, 0.31, 0.727],
      [dark, skin, skin, light],
      [0, 0, 0.08],
      'pearl',
      26,
    )
    for (const s of sides) {
      h.oval([-1.631, -0.13, s * 0.25], [0.061, 0.027, 0.049], ink, [0, s * 0.51, 0.21], 'satin', 10)
      for (let j = 0; j < 8; j++) {
        const t = 0.18 + j * 0.184
        const origin: V = [-0.928 - 0.795 * cos(t), -0.281 - 0.062 * cos(t), s * 0.672 * sin(t)]
        h.tube(
          [
            origin,
            plus(origin, [0.015, -0.083, 0]),
            plus(origin, [0.034, -(0.109 + 0.134 * age) * (1 + 0.24 * cos(j * 3)), 0.012 * s]),
          ],
          [0.049, 0.031, 0.002],
          [dark, light, belly],
          1,
          [0, 0, 1],
          'satin',
          7,
          6,
        )
      }
    }
  } else if (grow) matureSnout(h, jaw, pores, d, c, nose, preview)
  else if (beak) bill(h, c, soft && !age)
  else muzzle(h, d, c, nose)
  for (const s of sides) {
    const P = (x: number, y: number, z: number): V => [x, y, s * z]
    if (cat && !soft && d.body !== 10)
      for (let i = 0; i < 3; i++) {
        const start = P(-nose * 1.203, -0.246 - 0.039 * i, 0.39)
        h.tube(
          [start, P(-nose * 1.112, -0.186 - 0.105 * i, 0.88), P(-0.83, -0.055 - 0.239 * i, 1.363)],
          [0.012, 0.009, 0],
          belly,
          1,
          [0, 1, 0],
        )
      }
    const eye = soft ? P(-0.65, 0.022, 0.566) : P(-0.59, 0.071, 0.618)
    const E = (x: number, y: number, z: number) => plus(eye, P(x, y, z))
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
    }
    if (!soft && !grow)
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
    if (!soft && d.body < 10)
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
    if (d.crown !== 3 && (!soft || d.crown === 5) && (d.body < 10 || d.crown === 5)) {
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
        if (d.body >= 10) {
          sweptHorn(h, c, d, s)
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
  if (!soft && (d.body === 2 || d.body === 4 || d.body === 9)) {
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
  if (grow) {
    facePlates(h, brows, d, c, preview)
    const a = h.batches.get('armor')!
    a.push(...h.batches.get('hide')!)
    h.batches.delete('hide')
  } else if (d.body === 10 || d.body === 12) {
    // The skull and jaw are covered in fine down beneath the longer locks.
    h.batches.set('nap', [...h.batches.get('hide')!, ...(h.batches.get('nap') ?? [])])
    h.batches.delete('hide')
  }
  if (!age && d.body === 11) {
    // Keep the pearl gill rays alongside the skull when batching.
    h.batches.set('pearl', [...h.batches.get('hide')!, ...(h.batches.get('pearl') ?? [])])
    h.batches.delete('hide')
  }
  // Local scale flow is shared by the moving and stationary facial skin.
  // Keratin, eyes and plumage retain their own separate materials.
  const finishes = grow ? { ...materials, armor: materials.faceArmor } : materials
  const head = h.finish(finishes)
  if (d.body === 5) head.add(blink.finish(materials))
  function control(part: Part, name: string) {
    const group = part.finish(finishes)
    group.name = name
    head.add(group)
    const weights = group.children.map((mesh) => (mesh as T.Mesh).morphTargetInfluences!)
    return (value: number) => {
      for (const target of weights) target[0] = value
    }
  }
  const bite = grow && !deepJaw(d) && control(jaw, 'Bite')
  const flare = grow && !deepJaw(d) && control(pores, 'Nostrils')
  const arches = grow ? brows.map((part, i) => control(part, i ? 'Right brow' : 'Left brow')) : []
  const look = d.body === 5 ? () => {} : eyes(head, d, c, finishes, preview)
  // A single animal has the same pigment phase on every animated piece.
  // Store it with the geometry so siblings can share a material and a scene.
  // Mix adjacent clutch seeds before the first draw of the linear generator.
  const key = Math.imul(d.seed + 9739, 2654435761)
  const signature = random(key ^ (key >>> 16))
  const phase = Math.floor(signature() * 65536)
  const intensity = 0.119 + 0.129 * signature()
  const favoredSide = signature() < 0.5 ? -1 : 1
  const poise = grow * favoredSide * intensity
  if (grow)
    head.traverse((mesh) => {
      if (
        !(mesh instanceof T.Mesh) ||
        (mesh.material !== materials.faceArmor && mesh.material !== materials.bill)
      )
        return
      const values = new Uint16Array(mesh.geometry.attributes.position.count).fill(phase)
      mesh.geometry.setAttribute('pigmentPhase', new T.BufferAttribute(values, 1, true))
    })
  function emote(mood: ReturnType<ReturnType<typeof expression>>) {
    look(mood)
    if (bite && flare) {
      bite(mood.bite)
      flare(mood.flare)
    }
    arches.forEach((lift, i) =>
      lift(mood.raise - mood.squint * 0.46 + sides[i] * (mood.asym + poise * (1 - 0.38 * mood.closed))),
    )
  }
  return { head, emote }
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
  if (level(d) === 1 && d.body >= 10 && d.wings === 1) hatchlingWing(p, d, c, s)
  else if (d.wings === 6) lacewings(p, c, s)
  else if (d.wings === 1) {
    // The fingers and the membranes share a curved seam. The unsupported
    // edge recedes toward the wrist between each pair of tips.
    const age = maturity(d)
    const arch = W(0.18 - 0.23 * age, (1.45 + (d.body === 11 ? 0.693 : 0.94) * age) * span, 1.32)
    const ribs = [
      W(2.36, 1.281, 3.202),
      W(2.656, 0.297, 2.78),
      W(2.39, -0.27, 2.07),
      W(1.69, -0.24, 1.19),
      W(0.98, -0.18, 0.56),
      base,
    ]
    const ray = (finger: number, t: number) => {
      const q = lerp(arch, ribs[finger], t)
      const bend = sin(PI * t)
      return finger === 5
        ? plus(q, W(0.163 * bend, 0.014 * bend, -0.217 * bend))
        : plus(
            q,
            W(
              (0.207 - 0.026 * finger) * bend,
              (0.549 - 0.084 * finger) * bend,
              (0.22 - 0.02 * finger) * bend,
            ),
          )
    }
    for (let j = 0; j < ribs.length; j++) {
      const path = Array.from({ length: 17 }, (_, i) => ray(j, i / 16))
      const thick = j === 5 ? 0.166 : j === 0 ? 0.105 : 0.061
      p.tube(
        path,
        path.map(
          (_, i) =>
            thick *
            (j === 5
              ? 0.79 + i / 35 - 0.27 * sin((i * PI) / 16) ** 2
              : (1.14 - i / 14.24) * (0.97 + 0.037 * cos(i * 2.88))),
        ),
        [dark, skin, dark, ink],
        1,
        N,
        'armor',
        10,
        24,
      )
      if (!j) {
        // Small hooks along the metacarpal, continuous with the leading edge.
        for (let k = 2; k < 14; k += 3) {
          const start = path[k]
          const len = (0.06 + 0.053 * age) * (1 - 0.039 * k)
          p.tube(
            [start, plus(start, W(0.036, len, 0.028)), plus(start, W(0.105, len * 1.8, 0.064))],
            [0.075, 0.039, 0.001],
            [skin, dark, light],
            1,
            N,
            'satin',
            7,
            6,
          )
        }
        continue
      }
      const pos = [],
        uv = [],
        idx = []
      // Keep seams fixed on the fingers. The trailing edge flutters more
      // than the wrist, with a few shallow splits in the thinner web.
      const steps = age ? 36 : 18,
        stride = steps + 1
      for (let i = 0; i <= steps; i++) {
        const u = i / steps,
          arching = sin(PI * u)
        for (let k = 0; k <= steps; k++) {
          const v = k / steps,
            split = 0.024 * sin(14 * u + j * 8) ** 14 + 0.009 * sin(37 * u + 2.11 * j)
          const t = v * (1 - ((j === 1 ? 0.175 : 0.207) + age * split) * arching * v ** 2)
          const point = lerp(ray(j - 1, t), ray(j, t), u)
          const billow = arching * sin(PI * t)
          const folds = sin(u * 21 + 2.7 * t) + 0.51 * sin(u * 39 - 7 * t + j)
          point[2] += s * (0.156 * billow + 0.018 * folds * arching * t)
          point[1] += 0.064 * billow + 0.022 * arching * folds * v * v
          pos.push(...point)
          uv.push(u, v)
          const at = i * stride + k
          if (i * k) idx.push(at - stride - 1, at - 1, at, at - stride - 1, at, at - stride)
        }
      }
      p.surface(
        pos,
        uv,
        idx,
        (u, v) => {
          const vein = cos(PI * (u * 5 + 0.56 * v)) ** 18
          const thin = sin(PI * u) ** 0.53
          return grad([dark, skin, light, mix(skin, accent, 0.32)], v).multiplyScalar(
            0.48 + thin * 0.68 - 0.083 * vein,
          )
        },
        'web',
      )
    }
    p.tube(
      [ray(5, 0.098), arch, plus(arch, W(-0.16, 0.12, 0.146)), plus(arch, W(-0.334, 0.07, 0.22))],
      [0.082, 0.139, 0.072, 0.001],
      [skin, dark, skin, belly],
      1,
      N,
      'satin',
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
    const quill = random(d.seed + 841)
    const n = leaf ? 6 : fin ? 11 : 11 + Math.round(4 * maturity(d))
    for (let j = 0; j < n; j++) {
      const t = j / (n - 1),
        root = lerp(wrist, base, t)
      const end = fin
        ? W(1.234 + 0.676 * sin(PI * t), 1.67 - 1.86 * t, 1.332 - t * 0.58)
        : W(1.93 + 0.185 * sin(PI * t) - t * 0.758, 2.063 * span * (1 - t) - 0.26 * t, 1.79 - t * 0.99)
      edgeTips.push(end)
      if (!leaf && !fin) {
        // A stepped fan of long primaries, then two staggered rows of
        // overlapping coverts. Both wings share the same seeded variations.
        end[0] += 0.183 * quill() + 0.184 * sin(j * 2.53) + 0.146 * sin(PI * t)
        end[1] += 0.65 * (1 - t) ** 3 - 0.32 * t + 0.105 * quill()
        end[2] += s * (0.16 * t - (0.072 * j) / n)
        const adult = maturity(d)
        const bend = W(
          0.161 - 0.15 * adult,
          -0.165 + 0.19 * t + 0.102 * adult * sin(j * 4.7),
          0.038 + 0.111 * adult * cos(3.1 * j),
        )
        const pale = j % 4 === 2 || j === 1
        p.blade(
          root,
          end,
          0.218 + 0.021 * quill() - 0.038 * adult,
          [
            dark,
            dark,
            skin,
            pale ? mix(belly, light, 0.34) : light,
            pale ? light : mix(light, skin, 0.56),
          ],
          N,
          bend,
          0.182,
          'plume',
        )
        for (let row = 0; row < (adult > 0.3 ? 4 : 2); row++) {
          const t1 = adult > 0.3 ? 0.747 - row * 0.15 : row === 0 ? 0.711 : 0.442
          const anchor = plus(root, W(-0.062 * row, 0.045, 0.053 + row * 0.039))
          const tip = plus(
            lerp(root, end, t1 + quill() * 0.103),
            W(-0.074, 0.068 + 0.108 * row, 0.133 + 0.068 * row),
          )
          p.blade(
            anchor,
            tip,
            0.196 - 0.024 * row - 0.037 * adult,
            [ink, dark, pale ? light : skin, row ? mix(skin, light, 0.6) : pale ? belly : light],
            N,
            W(0.06, -0.09, 0.09),
            0.31,
            'plume',
          )
        }
        continue
      }
      const bend = W(0.029, 0.133, 0.033)
      const paint = leaf ? [dark, skin, j % 2 ? light : skin, belly] : [dark, skin, accent, belly]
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
        'satin',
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
    }
    p.tube([base, arm, wrist, W(0.971, 1.6, 1.279)], [0.191, 0.132, 0.115, 0], [dark, skin, light])
    if (!fin && !leaf) {
      const age = maturity(d)
      if (age)
        for (const side of [-1, 1])
          for (let j = 0; j < 33; j++) {
            const t = j / 33
            const stem = t < 0.55 ? lerp(base, arm, t / 0.55) : lerp(arm, wrist, (t - 0.55) / 0.45)
            const start = plus(stem, W(-0.063, -0.06, 0.091 * side))
            const tip = plus(
              stem,
              W(0.2 + 0.151 * quill(), 0.38 + 0.25 * quill(), side * (0.147 + 0.24 * quill())),
            )
            p.blade(
              start,
              tip,
              0.087 + 0.038 * quill(),
              [dark, skin, mix(skin, light, 0.32), mix(skin, light, 0.22 + 0.48 * quill())],
              W(-0.75, 0.21, side),
              W(-0.083, 0.045, 0.08 * side),
              0.28,
              'plume',
            )
          }
      // Wrap the bent leading edge in short staggered coverts. Attach
      // these to the elbow itself so the wrist stays covered in profile.
      for (const side of [-1, 1])
        for (let i = 0; i < 13; i++) {
          const t = (i + 0.34 * quill()) / 13
          const joint = t < 0.62 ? lerp(base, arm, t / 0.62) : lerp(arm, wrist, (t - 0.62) / 0.38)
          const lift = (0.145 - 0.053 * t) * side
          const start = plus(joint, W(-0.072, 0.01, lift * 0.5))
          const tip = plus(
            joint,
            W(0.31 + 0.18 * quill(), 0.018 + 0.403 * t + 0.11 * quill(), lift + 0.21),
          )
          p.blade(
            start,
            tip,
            0.132 - 0.026 * t,
            [dark, skin, i % 4 ? mix(skin, light, 0.64) : light],
            N,
            W(-0.084, 0.04, lift * 0.89),
            0.285,
            'plume',
          )
        }
      for (let i = 0; i < 14; i++) {
        const anchor = lerp(base, wrist, i / 14)
        const start = plus(anchor, W(-0.118, 0, 0.143))
        p.blade(
          start,
          plus(start, W(0.368 + quill() * 0.23, 0.25 + quill() * 0.395, 0.397)),
          0.106,
          [dark, skin, i % 3 ? light : belly],
          N,
          W(-0.076, 0.05, 0.089),
          0.38,
          'plume',
        )
      }
    }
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
        'plume',
      )
    }
  }
  if (d.wings !== 0 && (level(d) >= 3 || d.body < 10)) infuseWing(p, d, c, s, wrist, edgeTips)
  const g = p.finish(materials)
  const k = (d.span / 100) * (d.body === 1 ? 1.13 : d.body === 2 ? 0.77 : 1)
  g.scale.setScalar(
    k *
      (d.body >= 10 ? 1 - (d.body === 11 ? 0.316 : 0.171) * (1 - maturity(d)) ** 2 : 1) *
      (d.body === 3 ? 0.49 : 1) *
      (1 + 0.097 * Math.log(level(d))),
  )
  return g
}

function tailTip(p: Part, d: DNA, c: Style, o: V, preview: boolean) {
  const { dark, skin, light, belly, accent, gold, ink } = c
  const P = (x: number, y: number, z: number): V => plus(o, [x, y, z])
  if (d.body >= 10) {
    if (d.tail === 2) return flukes(p, c, o, maturity(d))
    if (d.tail === 0) {
      if (d.body === 10) {
        if (d.element === 1 && maturity(d) > 0.6) {
          for (let i = -2; i <= 2; i++)
            p.blade(
              P(-0.26, -0.21, -0.14),
              P(-0.18 + 0.05 * Math.abs(i), 0.38 - 0.074 * Math.abs(i), 0.13 * i),
              0.114,
              [ink, skin, accent],
              [0, 0, 1],
              [0.105, 0.064, 0.082],
              0.54,
              'armor',
            )
          return
        }
        if (level(d) === 1) {
          p.tube(
            [
              P(-0.54, 0.018, 0),
              P(-0.278, -0.125, 0),
              o,
              P(0.091, 0.267, 0),
              P(-0.02, 0.52, 0),
              P(-0.22, 0.669, 0.018),
            ],
            [0.125, 0.231, 0.309, 0.321, 0.215, 0.013],
            [dark, skin, skin, light, belly],
            1,
            [0, 0, 1],
            'nap',
            preview ? 23 : 40,
            preview ? 24 : 48,
          )
          coat(p, d, false, preview, p.batches.get('nap')!.at(-1)!)
          return
        }
        p.tube(
          [
            P(-0.33, -0.27, 0),
            P(-0.062, -0.053, 0),
            P(0.29, 0.065, 0),
            P(0.478, 0.289, 0),
            P(0.466, 0.56, 0),
          ],
          [0.098, 0.182, 0.239, 0.175, 0.005],
          [dark, skin, light, belly],
          1,
          [0, 0, 1],
          'nap',
          preview ? 23 : 42,
          preview ? 21 : 43,
        )
        coat(p, d, false, preview, p.batches.get('nap')!.at(-1)!)
        return
      }
      const tailRng = random(d.seed + 47)
      if (level(d) === 1) {
        for (let i = 0; i < 74; i++) {
          const t = i / 74,
            a = i * 2.4,
            r = Math.sqrt(t)
          const end = P(
            0.791 - 0.302 * t + 0.239 * tailRng(),
            0.024 + 0.409 * r * cos(a) + 0.15 * tailRng(),
            0.465 * r * sin(a),
          )
          p.blade(
            P(-0.481, 0.179, 0),
            end,
            0.121,
            [dark, skin, i % 4 === 0 ? belly : light, skin, light],
            [0, 0, 1],
            [0, 0.137, 0.149 * r * sin(a)],
            0.31,
            'plume',
          )
        }
        return
      }
      if (d.body === 12) {
        const growth = maturity(d)
        for (let i = 0; i < 54; i++) {
          const a = i * 2.4,
            r = Math.sqrt(i / 54),
            lift = 0.27 * (1 - r) + tailRng() * 0.11
          p.blade(
            P((0.37 + 0.82 * tailRng()) * growth, 0.071 + 0.14 * tailRng(), -0.135 + 0.22 * tailRng()),
            P(
              -0.41 - (1.09 + 1.45 * tailRng()) * growth + 0.37 * r * cos(a),
              lift + 0.27 * r * cos(a),
              0.68 * r * sin(a),
            ),
            0.171,
            [ink, dark, skin, i % 4 ? light : accent],
            [0, 0.4, 1],
            [0, 0.06 + 0.16 * r * cos(a), 0.37 * r * sin(a)],
            0.39,
            'plume',
          )
        }
        return
      }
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
  if (sculpted(d)) {
    const { torso, wings, ...model } = sculptAdult(
      d,
      c,
      style({ ...d, generation: 0, echo: undefined }),
      materials,
      preview,
    )
    const sparks = accents(d, materials, torso, model.head, wings, 0.3)
    const pose = (t: number, gaze?: GazeInput) => {
      model.pose(t, gaze)
      sparks.update(t)
    }
    return { ...model, pose, sparkles: new T.Points(), accents: sparks.all }
  }
  const age = maturity(d)
  const plan = adultPlan(d)
  const wyvern = d.body === 1
  const body = new Part(),
    root = new T.Group()
  const frame = anatomy(d, body, c, preview)
  const { hx, hy, spine, radii, headSize, socket } = frame
  coat(body, d, false, preview, undefined, frame)
  scutes(body, d, false, preview)
  const advance = features(body, d, c, frame, materials, root)
  root.scale.setScalar(0.86 * growth(d))
  const fx = elemental(d, c, materials, spine, radii, hy, hx, headSize)
  root.add(fx.group)
  fx.group.visible = level(d) > 1 || d.body < 10
  const secondary = d.echo === undefined ? c : style({ ...d, element: d.echo, hue: 0, echo: undefined })
  if (d.tail !== 6) tailTip(body, d, secondary, spine.at(-1)!, preview)
  const emotion = expression(d)
  const { head, emote } = face(d, c, materials, preview)
  head.position.set(hx, hy, 0)
  head.scale.set(
    headSize * (1 + age * (d.face === 1 ? 0.36 : 0.142)),
    headSize * (1 - 0.126 * age),
    headSize,
  )
  if (d.face === 3) head.scale.multiply(new T.Vector3(1.13, 0.91, 0.966))
  if (d.face === 2) head.scale.multiplyScalar(1.025)
  const adult = jawGrowth(d)
  head.scale.y *= 1 + adult * [-0.032, 0.133, -0.067, 0.052][d.face]
  head.scale.z *= 1 + adult * [-0.083, -0.114, 0.026, -0.103][d.face]
  head.scale.x *= 1 + adult * [0, -0.18, 0, -0.08][d.face]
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
      if (d.wings === 1) {
        const small = d.body === 11
        g.position.set(small ? 0.302 : -0.124, small ? 1.356 : 1.615, s * (small ? 0.318 : 0.369))
        g.scale
          .set(small ? 0.497 : 0.73, small ? 0.641 : 0.968, small ? 0.462 : 0.581)
          .multiplyScalar(d.span / (small ? 78 : 84))
      } else if (d.wings === 0) {
        g.position.set(-0.339, 1.397, 0.399 * s)
        g.scale.set(0.894, 1.009, 0.813).multiplyScalar(d.span / 103)
      } else {
        g.position.x += 0.276
        g.position.y += 0.134
        g.scale.y *= d.body === 12 ? 1.26 : 1.21
      }
    }
    g.scale.multiply(
      new T.Vector3(
        1 + age * (d.body === 11 ? -0.21 : d.body === 10 ? 0.02 : 0.31),
        1 + age * (d.body === 12 ? 0.323 : d.body === 11 ? 0.327 : d.body === 10 ? 0.744 : 0.4),
        1 + age * (plan.spread - 1),
      ),
    )
    if (d.body < 10 && d.wings !== 5) g.scale.multiplyScalar(1 - 0.24 * (1 - age) ** 2)
    if (d.wings === 1) g.rotation.y = -s * age * (d.body === 11 ? -0.287 : d.body === 1 ? 0.49 : 0.64)
    if (d.body === 12) {
      g.position.x += 0.59 * age
      g.rotation.y = s * 0.317 * age
      g.scale.x *= 1 + age * 0.24
    }
    if (d.body === 11) {
      g.position.x += 0.221 * age
      g.scale.z *= 1 - 0.24 * age
      g.scale.x *= 1 - 0.408 * age
    }
    return g
  })
  if (age > 0) {
    const hide = body.batches.get('hide')!
    const skin = hide.shift()!
    if (!hide.length) body.batches.delete('hide')
    body.batches.set('armor', [skin, ...(body.batches.get('armor') ?? [])])
  } else if (d.body === 11) {
    body.batches.set('pearl', body.batches.get('hide')!)
    body.batches.delete('hide')
  }
  const torso = body.finish(materials)
  root.add(torso, head, ...wings)
  const breathe = !preview && age ? bindBreath(torso, spine, plan.breast, age) : undefined
  const sparks = accents(d, materials, torso, head, wings)
  const follow = cursorGaze(head, d)
  function pose(t: number, gaze?: GazeInput) {
    advance(t)
    fx.tick(t)
    sparks.update(t)
    const b = sin(t * 1.83)
    breathe?.(b)
    head.position.set(hx, hy + b * 0.032, 0)
    const mood = emotion(t)
    head.rotation.set(
      mood.roll + 0.032 * sin(t * 0.86),
      (d.body >= 10
        ? 0.373 + (d.body === 10 ? -0.04 : d.body === 12 ? -0.14 : -0.02) * age - 0.149 * (1 - age) ** 3
        : wyvern
          ? 0.262
          : 0.4 - age * 0.181) +
        mood.yaw +
        0.071 * sin(t * 0.763),
      mood.pitch +
        (d.body >= 10 ? 0.086 * (1 - age) ** 3 : 0) +
        0.021 * b -
        0.033 +
        age * (d.body === 12 ? 0.222 : d.body === 10 ? 0.333 : d.body === 11 ? 0.178 : 0.112),
    )
    follow(mood, gaze)
    emote(mood)
    wings.forEach((g, i) => {
      g.rotation.x = sides[i] * b * 0.034
      g.rotation.z =
        (d.build === 1 ? 0.033 : d.build === 0 ? -0.084 : 0.049) + 0.033 * b + age * plan.wingLift
    })
  }
  pose(0)
  if (!preview) shadeCreases(root)
  return { root, head, age, pose, c, sparkles: fx.points, accents: sparks.all, portrait: undefined }
}
