import { shadeCreases } from './occlusion.ts'
import { hatchlingWing, flukes } from './hatchling.ts'
import { cursorGaze, eyes, eyeWidth, expression, type GazeInput } from './eyes.ts'
import { bill, muzzle, sweptHorn } from './face.ts'
import { coat, headTraits, features, lacewings } from './species.ts'
import { elemental, infuseWing } from './elements.ts'
import { anatomy, skull } from './anatomy.ts'
import { accents } from './sparks.ts'
import { fluke, lure, lureRoot, plumed } from './breeds.ts'
import { sculptAdult, sculpted } from './adult.ts'
import { fasten, legwork, owner, weigher } from './legs.ts'
import { shared, tailbones, type Line } from './tails.ts'
import { moveBody, moveHead, type Motion } from './gestures.ts'
import * as T from 'three'
import { flipper, muzzle as stretch, raise, turn, youngStance } from './shape.ts'
import { Part, grad, plus, times, lerp, type V, type Materials, type Tint } from './mesh.ts'
import { tintInfant } from './coats.ts'
import { FADE } from './markings.ts'
import { coats, growth, knob, maturity, random, swatches, type DNA } from './dna.ts'

const { sin, cos, PI } = Math
const sides = [-1, 1]
const hex = (s: string) => new T.Color('#' + s)
// Swimmers have wet, smooth skin.
const sleek = (d: DNA) => d.body === 7 || d.body === 11
const mix = (a: T.Color, b: T.Color, t: number) => a.clone().lerp(b, t)
export function style(d: DNA) {
  const coat =
    d.body === 10 && d.element === 2
      ? ['373849', '777883', 'aaa8a8', 'ded6cb', '948379', 'ff9926', '212331']
      : d.body === 11 && d.element === 4
        ? ['154975', '247eae', '69b4d9', 'fff1e2', '92ccec', '23abd0', '143558']
        : d.body === 12 && d.element === 1
          ? ['6c3317', 'ad6628', 'e6a154', 'fff0cd', 'e1a74f', 'ffae21', '43211c']
          : swatches[d.element]
  const [dark, skin, light, belly, accent, iris, ink] = coat.map((s) => turn(hex(s), d.hue))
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
  // What a coat fades into: a color its element does not wear already.
  const flare = turn(hex(['ff6f9c', 'c23a9a', 'b27cf4', 'ff7fc4', 'ff7a5c'][d.element]), d.hue)
  tintInfant(d, { dark, skin, light, belly, accent, iris, ink })
  if (coats.includes(d.mutation as (typeof coats)[number])) flare.lerp(accent, 0.6)
  iris.offsetHSL(knob(d, 'iris') / 360, 0, 0)
  return { dark, skin, light, belly, accent, iris, ink, flare, gold, white, black }
}
export type Style = ReturnType<typeof style>
const faded = (c: Style, flare: T.Color): Style => ({
  ...c,
  dark: mix(c.dark, flare.clone().multiplyScalar(0.45), 0.8),
  skin: mix(c.skin, flare, 0.8),
  light: mix(c.light, flare, 0.45),
  belly: mix(c.belly, flare, 0.25),
})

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
    rng = random(d.seed + 29)

  const long = d.face === 3,
    beak = d.face === 1,
    cat = d.face === 2,
    raptor = (d.body === 1 && !cat) || beak,
    M = (d.horns / 100) * 0.82
  const nose = long ? 1.13 : cat ? 0.823 : raptor ? 1.04 : 0.924
  const fork = 0.84 + rng() * 0.39,
    sweep = rng() * 0.29
  skull(h, d, c, nose, preview)
  coat(h, d, true, preview)
  headTraits(h, d, c)

  // Bill or soft muzzle.
  if (beak) bill(h, c, true)
  else muzzle(h, d, c, nose)
  for (const s of sides) {
    const P = (x: number, y: number, z: number): V => [x, y, s * z]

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
    if (d.crown !== 3 && d.crown === 5 && (d.body < 10 || d.crown === 5)) {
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
        // Soft gills in the colors of the coat, warming toward the tips.
        for (let j = 0; j < 3; j++) {
          const a = P(0.05, 0.42 - j * 0.2, 0.72),
            t = [0.95, 0.42, -0.12][j]
          const Q = (x: number, y: number, z: number) => plus(a, times(P(x, y, z), M))
          plumed(
            h,
            [a, Q(0.24, 0.2 * t + 0.07, 0.36), Q(0.58, 0.62 * t + 0.1, 0.62), Q(1.02 - 0.12 * j, 1.05 * t + 0.02, 0.7)],
            0.082 * M,
            0.24 * M,
            [skin, mix(skin, accent, 0.55), accent, belly],
            P(-0.35, 1, -0.2),
          )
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

  if (d.body === 10 || d.body === 12) {
    // The skull and jaw are covered in fine down beneath the longer locks.
    h.batches.set('nap', [...h.batches.get('hide')!, ...(h.batches.get('nap') ?? [])])
    h.batches.delete('hide')
  }
  if (sleek(d)) {
    // Keep the pearl gill rays alongside the skull when batching.
    h.batches.set('pearl', [...h.batches.get('hide')!, ...(h.batches.get('pearl') ?? [])])
    h.batches.delete('hide')
  }
  // Local scale flow is shared by the moving and stationary facial skin.
  // Keratin, eyes and plumage retain their own separate materials.
  const finishes = materials
  for (const batch of h.batches.values())
    for (const g of batch) stretch(g, knob(d, 'muzzle') / 100, eyeWidth(d))
  const head = h.finish(finishes)
  const look = eyes(head, d, c, finishes, preview)
  // A leviathan's lure hangs from a joint of its own.
  const lamp = new T.Group(),
    halo: T.Points[] = []
  if (d.body === 7) {
    const rod = new Part()
    halo.push(lure(rod, c))
    lamp.add(rod.finish(materials), ...halo)
    lamp.traverse((o) => (o.castShadow = false))
    lamp.position.set(...lureRoot)
    head.add(lamp)
  }
  return { head, emote: look, lamp, halo }
}

// Curved, scalloped panels between finger bones, with pigment bands near the edge.
function wing(d: DNA, c: Style, s: number, materials: Materials) {
  const p = new Part(),
    { ink, dark, skin, light, belly, accent } = c
  const W = (x: number, y: number, z: number): V => [x, y, s * z],
    N = W(-0.46, 0, 1)
  const edgeTips: V[] = []
  const base = W(0, 0, 0),
    arm = W(0.245, 0.782, 0.58),
    wrist = W(0.466, 1.22, 0.843)
  const span = 0.9 + random(d.seed + 158)() * 0.31
  if (d.body >= 10 && d.wings === 1) hatchlingWing(p, d, c, s)
  else if (d.wings === 6) lacewings(p, c, s)
  else if (d.wings === 1) {
    const arch = W(0.18, 1.45 * span, 1.32)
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
          const len = 0.06 * (1 - 0.039 * k)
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
      // than the wrist.
      const steps = 18,
        stride = steps + 1
      for (let i = 0; i <= steps; i++) {
        const u = i / steps,
          arching = sin(PI * u)
        for (let k = 0; k <= steps; k++) {
          const v = k / steps
          const t = v * (1 - (j === 1 ? 0.175 : 0.207) * arching * v ** 2)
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
    const n = leaf ? 6 : fin ? 11 : 11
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

        const bend = W(0.161, -0.165 + 0.19 * t, 0.038)
        const pale = j % 4 === 2 || j === 1
        p.blade(
          root,
          end,
          0.218 + 0.021 * quill(),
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
        for (let row = 0; row < 2; row++) {
          const t1 = row === 0 ? 0.711 : 0.442
          const anchor = plus(root, W(-0.062 * row, 0.045, 0.053 + row * 0.039))
          const tip = plus(
            lerp(root, end, t1 + quill() * 0.103),
            W(-0.074, 0.068 + 0.108 * row, 0.133 + 0.068 * row),
          )
          p.blade(
            anchor,
            tip,
            0.196 - 0.024 * row,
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
  if (d.wings !== 0 && d.body < 10) infuseWing(p, d, c, s, wrist, edgeTips)
  const g = p.finish(materials)
  const k = (d.span / 100) * (d.body === 1 ? 1.13 : d.body === 2 ? 0.77 : 1)
  g.scale.setScalar(k * (d.body >= 10 ? 1 - (d.body === 11 ? 0.316 : 0.171) : 1) * (d.body === 3 ? 0.49 : 1))
  return g
}

function tailTip(p: Part, d: DNA, c: Style, o: V, dir: V, preview: boolean) {
  const { dark, skin, light, belly, accent, gold, ink } = c
  const P = (x: number, y: number, z: number): V => plus(o, [x, y, z])
  if (d.body >= 10) {
    if (d.tail === 2) return flukes(p, c, o)
    if (d.tail === 0) {
      if (d.body === 10) {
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
      const tailRng = random(d.seed + 47)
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
  }
  if (d.tail === 2) return fluke(p, c, o, dir)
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

// How far along a spine one of its joints lies, as a fraction of its length.
function along(spine: V[], index: number) {
  const curve = new T.CatmullRomCurve3(spine.map((p) => new T.Vector3(...p)), false, 'catmullrom', 0.46)
  curve.arcLengthDivisions = 400
  const lengths = curve.getLengths()
  return lengths[Math.round((400 * index) / (spine.length - 1))] / lengths[400]
}

// The lowest point along the middle of a body, ahead of its tail.
function underside(torso: T.Group, before: number): V {
  let low: V = [0, Infinity, 0]
  torso.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const p = o.geometry.getAttribute('position')
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) < low[1] && p.getX(i) < before - 0.2 && Math.abs(p.getZ(i)) < 0.1) low = [p.getX(i), p.getY(i), 0]
  })
  return low
}

// `up` puts a body that rests sitting on its feet, see `rises`.
export function dragon(d: DNA, materials: Materials, preview = false, up = false) {
  const c = style(d)
  if (sculpted(d)) {
    const { wings, glows, ...model } = sculptAdult(
      d,
      c,
      style({ ...d, generation: 0, echo: undefined, iris: undefined }),
      materials,
      preview,
      up,
    )
    const sparks = accents(d, materials, model.torso, model.head, wings, 0.3)
    const pose = (t: number, gaze?: GazeInput, motion?: Motion) => {
      model.pose(t, gaze, motion)
      sparks.update(t)
    }
    return { ...model, pose, sparkles: new T.Points(), accents: sparks.all, glows }
  }

  const wyvern = d.body === 1
  const body = new Part(),
    root = new T.Group()
  const frame = anatomy(d, body, c, preview)
  const { hx, spine, radii } = frame
  const big = 1 + 0.6 * (knob(d, 'skull') / 100 - 1),
    headSize = frame.headSize * big
  const rise = youngStance(d, frame.h) ?? (() => 0)
  const hy = frame.hy + rise(hx, frame.hy) + 0.45 * (big - 1)
  const socket = plus(frame.socket, [0, rise(frame.socket[0], frame.socket[1]), 0])
  coat(body, d, false, preview)
  const { advance, glow, nails, slide, bob, float, mallet, twin, second } = features(body, d, c, frame, materials, root)
  const size = 0.86 * growth(d)
  root.scale.setScalar(size)
  raise(root, rise)
  const fx = elemental(
    d,
    c,
    materials,
    spine.map((p) => plus(p, [0, rise(p[0], p[1]), 0])),
    radii,
    hy,
    hx,
    headSize,
  )
  root.add(fx.group)
  fx.group.visible = d.body < 10
  const secondary = d.echo === undefined ? c : style({ ...d, element: d.echo, hue: 0, echo: undefined })
  // Whatever comes after these is the tip of the tail, by the list it goes on.
  const before = body.counts()
  // A fading coat ends in a tail of the color it melts into.
  const ending = d.pattern === FADE ? faded(secondary, c.flare) : secondary
  if (d.tail < 6) tailTip(body, d, ending, spine.at(-1)!, plus(spine.at(-1)!, times(spine.at(-2)!, -1)), preview)
  const emotion = expression(d)
  const { head, emote, lamp, halo } = face(d, c, materials, preview)
  head.position.set(hx, hy, 0)
  head.scale.setScalar(headSize)
  if (d.face === 3) head.scale.multiply(new T.Vector3(1.13, 0.91, 0.966))
  if (d.face === 2) head.scale.multiplyScalar(1.025)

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
    if (d.body >= 10) {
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
    if (d.body < 10 && d.wings !== 5) g.scale.multiplyScalar(0.76)
    if (d.wings === 1) g.rotation.y = 0
    if (d.body === 12) g.rotation.y = 0
    return g
  })
  if (sleek(d)) {
    body.batches.set('pearl', body.batches.get('hide')!)
    body.batches.delete('hide')
  }
  // Whether a vertex is on the second tail, and which tail it is the tip of, if any.
  const parts = [...body.batches.values()].map((list) => {
    const [from, knot, to] = second.get(list) ?? [0, 0, 0],
      last = before.get(list) ?? 0
    return (i: number) => ({ apart: i >= from && i < to, tip: i >= last ? 0 : i >= knot && i < to ? 1 : undefined })
  })
  const torso = body.finish(materials)
  raise(new T.Group().add(torso), rise)
  if (d.body === 7) for (const m of torso.children) flipper((m as T.Mesh).geometry, knob(d, 'arms') / 100)
  // Legs, standing as high as the trunk was raised.
  const lift = ([x, y, z]: V): V => [
    x,
    y + rise(x, y),
    d.body === 7 ? z * (1 + (knob(d, 'arms') / 100 - 1) * T.MathUtils.smoothstep(Math.abs(z), 0.5, 1.1)) : z,
  ]
  const limbs = frame.limbs.map((l) => ({ ...l, joints: l.joints.map(lift) }))
  const masses = frame.masses.map((m) => ({ ...m, a: lift(m.a), b: lift(m.b) }))
  raise(new T.Group().add(nails), rise)
  const ground = new T.Bone(),
    legs = legwork(limbs, masses, ground)
  // The tail bends along the line it was sculpted on.
  const main: Line = { points: spine.map(lift), root: along(spine, frame.root) }
  const tail = tailbones(twin ? [main, { points: twin.map(lift), root: 0.24 }] : [main], ground, legs.stand.height || 0.6)
  const { last } = tail
  const girth = radii[Math.round(frame.root)]
  if (limbs.length) legs.stand.behind = tail.roots.map((p) => [...p, girth])
  // A second tail hangs steeply from the hip, and would crease if the body sank far.
  if (twin && legs.stand.behind) {
    const [x, y, z] = tail.bends[1]
    legs.stand.behind.push([x, y, z, y - 0.15 * legs.stand.height])
  }
  // On two legs a round belly hangs in front of the hips and is first to touch down.
  if (limbs.length && !limbs.some((l) => l.slot === 'fore'))
    legs.stand.behind!.push([...underside(torso, tail.roots[0][0]), 0])
  // Each sheath rides on the toes of its foot.
  const sheaths = limbs.map((_, i) => {
    const b = new T.Bone()
    legs.bones[4 * i + 3].add(b)
    return b
  })
  const sheathed = legs.bones.map((b, i) => (i % 4 === 3 ? sheaths[(i - 3) / 4] : b))
  root.add(torso, nails, ground, head, ...wings)
  // What hangs on the tail goes with it.
  mallet.position.sub(new T.Vector3(...last.joints[2]))
  last.bones[2].add(mallet)
  const drift = [ground, ...tail.bones].map((b) => {
    const f = new T.Bone()
    b.add(f)
    return f
  })
  const sparks = accents(d, materials, torso, head, wings)
  const standing = new T.Matrix4().makeScale(size, size, size)
  const follow = cursorGaze(head, d)
  const sweep = (knob(d, 'sweep') * PI) / 180
  function pose(t: number, gaze?: GazeInput, motion?: Motion) {
    moveBody(root, undefined, size)
    legs.solve(root, standing)
    advance(t)
    for (const b of sheaths) b.position.x = slide.value
    for (const b of drift) b.position.y = float.value
    fx.tick(t)
    sparks.update(t)
    const b = sin(t * 1.83)
    head.position.set(hx, hy + b * 0.032, 0)
    const mood = emotion(t)
    head.rotation.set(
      mood.roll + 0.032 * sin(t * 0.86),
      (d.body >= 10 ? 0.224 : wyvern ? 0.262 : 0.4) + mood.yaw + 0.071 * sin(t * 0.763),
      mood.pitch + (d.body >= 10 ? 0.086 : 0) + 0.021 * b - 0.033,
    )
    follow(mood, gaze)
    moveBody(root, motion, size, legs.stand)
    if (motion) legs.solve(root, standing, motion)
    tail.pose(t, motion, root, size)
    moveHead(head, mood, motion)
    emote(mood)
    lamp.rotation.set(0.07 * sin(t * 1.21), 0, 0.09 * sin(t * 0.97))
    wings.forEach((g, i) => {
      g.rotation.x = sides[i] * (b * 0.034 - (motion?.wing ?? 0))
      g.rotation.z = (d.build === 1 ? 0.033 : d.build === 0 ? -0.084 : 0.049) + 0.033 * b - sweep
    })
  }
  pose(0)
  // The swaying lure leaves no baked shadow on the brow.
  lamp.visible = false
  if (!preview) shadeCreases(root)
  lamp.visible = true
  // Bind the shaded meshes last, where they stand.
  root.updateMatrixWorld(true)
  const still = (bones: T.Bone[]) =>
    new T.Skeleton(bones, bones.map((b) => b.matrixWorld.clone().invert().multiply(root.matrixWorld)))
  const frameBones = still([ground, ...legs.bones, ...tail.bones]),
    joints = legs.bones.length
  const pull = weigher(limbs, masses)
  fasten(torso, frameBones, (p, k, i) => {
    // The second tail lies close to the legs, but never follows them.
    const { apart, tip } = parts[k](i)
    return shared(apart ? undefined : pull(p), tail.weigh(p, tip, apart ? 1 : undefined), joints)
  })
  fasten(nails, still([ground, ...sheathed]), (p) => shared({ limb: owner(limbs, p, p), w: [0, 0, 0, 1] }, undefined, joints))
  const hung = (p: V) => shared(undefined, tail.weigh(p), joints)
  fasten(fx.group, frameBones, hung)
  fasten(fx.active, frameBones, hung)
  fasten(bob, still([drift[0], ...legs.bones, ...drift.slice(1)]), (p) => hung(p) ?? [0, 0, 0, 0, 1, 0, 0, 0])
  tail.carry(fx.points, true)
  for (const g of glow) tail.carry(g)
  const tip = lift(spine.at(-1)!)
  return { root, head, torso, tip, legs, age: 0, pose, c, sparkles: fx.points, accents: sparks.all, glows: [...glow, ...halo], portrait: undefined }
}
