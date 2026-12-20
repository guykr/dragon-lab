import { Color, MathUtils, Vector3, Float32BufferAttribute, type BufferGeometry } from 'three'
import { Part, grad, plus, lerp, type V } from './mesh.ts'
import { maturity, random, type DNA } from './dna.ts'
import type { Style } from './dragon.ts'
const { sin, cos, PI, sqrt, max, min } = Math
const smooth = MathUtils.smoothstep
// The lantern fish jaw is one matched upper/lower pair. Inherited bills
// and whiskered muzzles must replace both halves, even on a hatchling.
export const deepJaw = (d: DNA) => d.body === 7 && d.face === 0
export function jawGrowth(d: DNA) {
  return smooth(maturity(d), 0.2, 1)
}

// A relative pose target on each moving surface. Three batches these by material
// with the same vertex order as the rest mesh, including in shadow passes.
export function flex(g: BufferGeometry, displace: (i: number, x: number, y: number, z: number) => V) {
  const p = g.attributes.position
  const delta = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) delta.set(displace(i, p.getX(i), p.getY(i), p.getZ(i)), i * 3)
  g.morphTargetsRelative = true
  g.morphAttributes.position = [new Float32BufferAttribute(delta, 3)]
}

// The lip is a shared curve for both halves of the snout, the gums, and the
// tooth roots. Keep the lower jaw inside it and ease the seam into the cheeks.
export function adultJaw(p: Part, rigid: Part, d: DNA, c: Style, nose: number, preview: boolean) {
  const age = jawGrowth(d),
    raptor = d.face === 1,
    broad = d.face === 2
  const eastern = d.face === 3,
    fire = d.element === 1 && !raptor,
    sea = d.body === 11
  const length = raptor
    ? 1.324 + 0.348 * age
    : nose * (1.417 + age * (broad ? 0.065 : eastern ? 0.062 : sea ? 0.064 : 0))
  const depth = 1 + age * (raptor ? -0.098 : broad ? -0.089 : eastern ? -0.139 : sea ? -0.087 : -0.052)
  const variation = random(d.seed + 11903)
  const span = length - 0.235 + age * (variation() - 0.5) * 0.095
  const breadth = age * (variation() - 0.5) * 0.127
  function profile(t: number) {
    const taper = sqrt(max(0, 1 - t ** (raptor ? 4 : broad ? 6.1 : eastern ? 5.4 : 7.9)))
    const forward = smooth(t, 0.29, 0.89)
    const flare = sin(PI * smooth(t, 0.54, 1))
    // Keep the broad jaw strong behind the canine and draw the bridge to a wedge.
    const plan = broad
      ? -0.038 * t - 0.281 * smooth(t, 0.49, 0.99)
      : raptor
        ? -0.667 * t
        : eastern
          ? -0.429 * forward + 0.057 * flare
          : -0.305 * smooth(t, 0.16, 0.71) + 0.042 * flare
    const w =
      (0.77 - 0.405 * t - 0.025 * sin(PI * t) + 0.026 * smooth(t, 0.5, 0.91)) *
      taper *
      (1 + age * plan + breadth * forward) *
      (raptor ? 1 - 0.66 * smooth(t, 0.824, 1) : 1)
    const hook = raptor ? smooth(t, 0.832, 1) : 0
    // A hooked tomium, scalloped muzzle, upswept river snout or serpentine arch.
    const curl = raptor
      ? 0.015 * sin(PI * t) - 0.237 * hook
      : broad
        ? -0.062 * flare - 0.026 * sin(PI * t) + 0.116 * cos(t * PI) - 0.061 * forward
        : eastern
          ? 0.139 * sin(t * PI * 2 + 0.55)
          : -0.017 * flare + 0.101 * (1 - forward) - 0.094 * t
    // The corner is drawn up behind the canine, falling again where the
    // lips meet the chin. Counteract the offset at the nasal ridge.
    const lift =
      age *
      (raptor ? 0.016 : broad ? 0.036 : sea ? 0.028 : 0.026) *
      (Math.exp(-(((t - 0.38) / 0.144) ** 2)) - 0.38 * Math.exp(-(((t - 0.635) / 0.137) ** 2)))
    const lip =
      lift - 0.237 - 0.084 * t - 0.058 * sin(PI * t) + 0.035 * sin(2 * PI * t + 0.46) + age * curl
    const open = smooth(t, 0.265, 0.77)
    const gap =
      (raptor ? 0.019 : fire ? 0.165 : broad ? 0.069 : sea ? 0.062 : 0.074) * open * (0.61 + 0.39 * age)
    const h =
      (1.076 -
        (raptor ? 0.18 : 0.172) * (1 - smooth(t, 0, 0.448)) -
        0.684 * t +
        0.016 * sin(PI * t) +
        0.048 * smooth(t, 0.71, 0.89) +
        age *
          (raptor
            ? -0.059 * flare + 0.153 * hook
            : broad
              ? 0.071 * sin(t * PI) + 0.009 * flare
              : sea
                ? 0.042 * flare
                : -0.034 * flare)) *
      taper
    return {
      x: -0.235 - span * t + (raptor ? 0.072 * age * hook ** 2 : 0),
      w,
      lip,
      gap,
      h: h - lift / depth,
      hook,
      taper,
    }
  }
  // Skin, teeth and mouth lining open around the same hinge. The upper lip
  // contracts more on one side while the mandible moves as a unit.
  function bite(t: number, lower: number, side: number): V {
    const turn = smooth(t, 0.12, 0.93)
    const curl =
      (broad ? 0.068 : raptor ? 0.013 : 0.046) * sin(PI * smooth(t, 0.26, 1)) * (1 + 0.31 * side)
    const drop = turn * (broad ? 0.172 : raptor ? 0.098 : sea ? 0.122 : 0.184)
    return [lower * turn * 0.069, (1 - lower) * curl - lower * drop, 0]
  }
  const steps = preview ? 30 : 64
  // Cross section from dorsal keel to the rolled upper lip, dark mouth
  // lining, then outward to the lower lip and around the chin.
  const section = [
    [0, 1.021],
    [0.24, 0.965],
    [0.5, 0.841],
    [0.74, 0.694],
    [0.914, 0.416],
    [0.997, 0.242],
    [1.019, 0.101],
    [1, 0.023],
    [0.979, 0],
    [0.895, -0.004],
    [0.831, -0.45],
    [0.887, -0.975],
    [0.951, -1],
    [0.96, -1.06],
    [0.928, -1.36],
    [0.79, -1.71],
    [0.53, -1.928],
    [0.27, -2.023],
    [0, -2.05],
  ]
  // Lateral displacement at each landmark of the lip section.
  const relief = [
    0, 0, 0, 0.009, 0.052, 0.027, 0.047, 0.008, 0, 0, 0, 0, 0.008, 0.026, 0.051, 0.029, 0.009, 0, 0,
  ]
  const { ink, dark, skin, light, belly } = c
  const shade = skin.clone().lerp(dark, 0.34)
  const lower = skin.clone().lerp(belly, 0.117)
  const col = [
    light,
    skin,
    skin,
    skin,
    shade,
    skin,
    skin,
    shade,
    ink,
    ink,
    ink,
    ink,
    ink,
    shade,
    skin,
    lower,
    lower,
    lower,
    shade,
  ]
  // Both mandibles share the same unscaled keratin finish.
  const finish = raptor ? 'bill' : 'armor'
  const coal = new Color(0xff4b08)
  const hot = skin.clone().lerp(c.gold, 0.63)
  for (const s of [-1, 1]) {
    const xyz: number[] = [],
      uv: number[] = [],
      tri: number[] = []
    const n = section.length
    for (let j = 0; j <= steps; j++) {
      const t = 1 - (1 - j / steps) ** 1.45
      const { x, w, lip, gap, h, taper, hook } = profile(t)
      const inset = (raptor ? 0.145 : broad ? 0.098 : 0.067) * smooth(t, 0.32, 1)
      const chin =
        (0.537 - 0.354 * t) *
        (raptor ? 1 - 0.334 * (1 - smooth(t, 0, 0.54)) : 1) *
        depth *
        taper *
        (1 + age * smooth(t, 0.26, 0.92) * (broad ? -0.137 : raptor ? -0.558 : sea ? -0.021 : -0.22))
      // Model a contracting cheek pad and roll the lip over the roots of
      // the teeth. Keep the leading edge of the bill slender and rigid.
      const muscle =
        age *
        smooth(t, 0.1, 0.31) *
        (1 - smooth(t, 0.36, broad ? 0.708 : 0.606)) *
        (raptor ? 0.41 : broad ? 1.24 : 0.88)
      const roll = age * smooth(t, 0.225, 0.39) * (1 - smooth(t, 0.71, 0.933)) * (raptor ? 0 : 1)
      // Set the upper nasal sidewalls in from the lip. Preserve the
      // lower jaw width and both centerline seams as the bite opens.
      const plane = raptor
        ? 0
        : age * smooth(t, 0.13, 0.46) * (1 - smooth(t, 0.77, 1)) * (broad ? 0.183 : 0.108)
      for (let k = 0; k < n; k++) {
        const [z, v] = section[k]
        const bottom = v < 0
        const r = bottom ? min(1, -v) : 0
        const y =
          lip +
          (bottom && raptor ? 0.242 * age * r * hook : 0) +
          (bottom ? -gap * r + min(0, v + 1) * chin : h * v * depth)
        const index = xyz.length / 3
        xyz.push(
          x + inset * r + (fire && k === 10 ? 0.062 * smooth(t, 0.7, 1) : 0),
          y,
          s *
            (w * z * (1 - plane * smooth(v, 0.21, 0.84)) +
              muscle * relief[k] +
              roll * (k === 5 ? -0.005 : k === 6 ? 0.009 : k === 13 ? 0.009 : 0)),
        )
        uv.push(t, k)
        if (j * k) tri.push(index - n - 1, index - n, index, index - n - 1, index, index - 1)
      }
    }
    // Wind both halves outward for the normal-based contact shading pass.
    if (s > 0) tri.reverse()
    p.surface(
      xyz,
      uv,
      tri,
      (t, k) => {
        const color = col[k].clone().multiplyScalar(0.92 + 0.104 * cos(2 * PI * t + 0.31 * k))
        if (raptor) {
          // Keep the dark seam between the upper hook and lower bill.
          if (k >= 8 && k <= 12) return ink
          // Pigment follows the growth of the sheath. Darken the cere at
          // the transition to the cheek without putting scales on the beak.
          const root = k >= 13 ? 0.67 + 0.009 * (k - 13) : 0.759 - 0.07 * sin((PI * k) / 8)
          const keratin = c.gold
            .clone()
            .lerp(ink, age * (d.element === 3 ? 0.947 : 0.31))
            .lerp(belly, 0.13 * max(0, 1 - k / 5))
            .lerp(ink, smooth(t, 0.81, 1) * 0.96)
          if (k >= 13) keratin.multiplyScalar(0.8)
          const rim = Math.exp(-(((t - root + 0.014) / 0.028) ** 2))
          color.lerp(dark, age * (0.51 * rim + 0.37 * smooth(k, 3, 7)))
          return color.lerp(keratin, smooth(t, root - 0.028, root + 0.078))
        }
        // Blend the bridge into the shadow below the eye socket.
        const rootShadow = (1 - smooth(t, 0.21, 0.49)) * smooth(k, 1, 4) * (1 - smooth(k, 5, 8))
        color.lerp(ink, 0.49 * rootShadow * age)
        const tension = age * smooth(t, 0.23, 0.35) * (1 - smooth(t, 0.48, 0.72))
        if (k === 5 || k === 14) color.lerp(dark, (k === 5 ? 0.55 : 0.25) * tension)
        if (k === 4 || k === 6) color.lerp(light, (k === 4 ? 0.09 : 0.13) * tension)
        if (k === 7 || k === 13) color.lerp(ink, 0.71 * (1 - smooth(t, 0.38, 0.69)))
        if (fire && k >= 7 && k <= 13)
          color.lerp(
            hot,
            smooth(t, 0.22, 0.92) * (k === 7 || k === 13 ? 0.17 : 0.23 + 0.19 * sin(83 * t + 2 * k)),
          )
        if (k <= 4) {
          color.lerp(light, 0.21 * (1 - k / 5))
          color.multiplyScalar(1 - age * (k === 3 ? 0.25 : k === 4 ? 0.34 : 0) * smooth(t, 0.17, 0.45))
        }
        return color
      },
      finish,
    )
    flex(p.batches.get(finish)!.at(-1)!, (i, _x, _y, z) => {
      const k = i % n
      const t = 1 - (1 - Math.floor(i / n) / steps) ** 1.45
      const lower = min(1, max(0, -section[k][1]))
      const delta = bite(t, lower, z * 1.75)
      delta[1] *= smooth(k, 2, 7)
      // Pull back the commissure while the masseter rounds out behind it.
      const pull =
        age *
        Math.exp(-(((t - 0.332) / 0.166) ** 2)) *
        (1 - smooth(t, 0.47, 0.61)) *
        (raptor ? 0.36 : 1)
      const cheek = smooth(k, 2, 6) * (1 - smooth(k, 13, 17))
      delta[0] += 0.054 * pull * cheek
      delta[1] += 0.026 * pull * cheek
      delta[2] += s * 0.031 * pull * (k === 4 || k === 14 ? 1 : 0.31 * cheek)
      return delta
    })
    if (!raptor) {
      const count = preview ? 11 : broad ? 18 : 20
      for (let j = 0; j < count; j++) {
        const t = 0.31 + 0.687 * (1 - (1 - (j + 0.31) / count) ** 1.36)
        const { x, lip, w, gap } = profile(t)
        const fang = (j === Math.round(count * 0.21) || j === Math.round(count * 0.49)) && !sea
        const r = min(0.023, 0.009 + span * 0.013 * sqrt(1 - t * t)) * (fang ? 1.37 : 1)
        const len = gap * (fang ? 1.091 : 0.332 + 0.298 * sin(j * 7.61) ** 2) + 0.01
        const at: V = [x, lip, w * (fang ? 0.959 : 0.935) * s]
        p.tube(
          [
            plus(at, [0, 0.059, -s * 0.048]),
            at,
            plus(at, [0.012, -len * 0.59, -s * 0.009]),
            plus(at, [0.036, -len, -s * 0.023]),
          ],
          [r, r * 0.96, r * 0.62, 0.0001],
          [dark, fire ? hot : lower, c.belly],
          1,
          [0, 0, 1],
          'satin',
          preview ? 5 : 8,
          6,
        )
        const delta = bite(t, 0, s * w * 1.75)
        flex(p.batches.get('satin')!.at(-1)!, () => delta)
      }
      if (fire) {
        // Emission stays behind the teeth. Vary the incandescent edge along
        // the bite so it breaks into embers instead of tracing the whole lip.
        const xyz: number[] = [],
          uv: number[] = [],
          tri: number[] = []
        for (let j = 0; j <= 56; j++) {
          const t = 0.24 + (0.76 * j) / 56
          const { x, w, lip, gap } = profile(t)
          for (let k = 0; k < 5; k++) {
            const r = k / 4
            const idx = xyz.length / 3
            xyz.push(
              x + 0.033 * r + 0.007,
              lip - gap * (0.144 + r * 0.795),
              s * w * (0.871 + 0.028 * sin(j * 0.71)),
            )
            uv.push(t, r)
            if (j * k) tri.push(idx - 6, idx - 5, idx, idx - 6, idx, idx - 1)
          }
        }
        p.surface(
          xyz,
          uv,
          tri,
          (t, r) => {
            const heat =
              (0.603 +
                0.235 * cos(73 * t + r * 4) +
                0.146 * sin(131 * t) -
                0.356 * smooth(t, 0.958, 1)) *
              sin(PI * r) *
              smooth(t, 0.26, 0.64)
            return grad([ink, skin, coal, c.gold, c.white], Math.max(0, heat))
          },
          'light',
        )
        flex(p.batches.get('light')!.at(-1)!, (i, x, y, z) =>
          bite(0.24 + (0.76 * Math.floor(i / 5)) / 56, 0.16 + (i % 5) * 0.195, z * 1.75),
        )
      }
    }
  }
  const shell = p.batches.get(finish)!.slice(-2)
  // Share the tangent at both centerlines, where the mirrored skins meet.
  for (const g of shell) {
    const normal = g.attributes.normal
    for (let i = 0; i < normal.count; i += section.length) {
      normal.setZ(i, 0)
      normal.setZ(i + section.length - 1, 0)
    }
  }
  if (!raptor && !preview) {
    for (const half of shell) nasalShields(rigid, half, section.length, steps, age, d.seed)
  }
  // Follow the rise of the nose bridge with broader shield scales.
  // A beak has an uninterrupted ridge all the way to the forehead.
  if (!raptor)
    for (let i = 0; i < 8; i++) {
      const t = 0.758 - 0.074 * i
      const { w } = profile(t)
      // Fit each overlapping plate along the local slope of the skull.
      const at = (u: number, offset: number): V => {
        const q = profile(u)
        return [q.x, q.lip + q.h * depth * 1.021 + offset, 0]
      }
      const width = w * (0.252 + (0.128 * i) / 7) * age
      const rise = (0.012 + 0.003 * i) * age
      rigid.tube(
        [at(t + 0.054, -0.042), at(t, -0.009), at(t - 0.042, rise * 0.38), at(t - 0.095, rise)],
        [0.004, width * 0.75, width * 0.52, 0.001],
        [shade, skin, skin, skin.clone().lerp(light, 0.291)],
        0.25,
        [0, 1, 0],
        'armor',
        10,
        9,
      )
    }
  const { x, w, lip, h } = profile(raptor ? 0.77 : broad ? 0.833 : 0.846)
  const pore: V = [x, lip + 0.563 * h * depth, 0.804 * w]
  return { shell, pore, stride: section.length }
}

// Drape paired rows of shields down the slope of the bridge. Sample the
// upper face of the jaw mesh so an inherited long nose and a broad muzzle
// use the same pattern without detached scales. Stay above the moving lip.
function nasalShields(
  part: Part,
  half: BufferGeometry,
  stride: number,
  steps: number,
  age: number,
  seed: number,
) {
  const { position, normal, color } = half.attributes
  const rng = random(seed + 8017)
  const xyz: number[] = [],
    uv: number[] = [],
    tri: number[] = []
  const tint: Color[] = []
  const p = new Vector3(),
    n = new Vector3(),
    temp = new Vector3()
  const side = Math.sign(position.getZ(1))
  for (let row = 0; row < 3; row++) {
    for (let j = 0; j < 8; j++) {
      const start = 0.735 - 0.058 * j - 0.018 * row + 0.013 * (rng() - 0.5)
      const breadth = (0.449 + 0.127 * rng()) * (row === 2 ? 0.72 : 1)
      const lift = age * (0.007 + (0.011 * j) / 7) * (0.8 + 0.37 * rng())
      const tone = 0.89 + 0.22 * rng()
      for (let i = 0; i <= 6; i++) {
        const u = i / 6
        const shape = sin(PI * u) ** 0.59
        for (let k = 0; k <= 4; k++) {
          const v = k / 2 - 1
          const t = start - (0.093 + (0.025 * j) / 7) * (u - 0.19 * v * v * shape)
          const a = steps * (1 - (1 - t) ** (1 / 1.45))
          const b = 0.72 + 0.79 * row + 0.39 * u + v * breadth * (0.09 + 0.91 * shape)
          const cell = Math.floor(a) * stride + Math.floor(b)
          const x = a % 1,
            y = b % 1
          const sample = (attr: typeof position, out: Vector3) => {
            out.set(0, 0, 0)
            // Match the diagonal of each triangle in the skin surface.
            out.addScaledVector(temp.fromBufferAttribute(attr, cell), 1 - max(x, y))
            out.addScaledVector(temp.fromBufferAttribute(attr, cell + stride + 1), min(x, y))
            return out.addScaledVector(
              temp.fromBufferAttribute(attr, cell + (x > y ? stride : 1)),
              Math.abs(x - y),
            )
          }
          sample(position, p)
          sample(normal, n).normalize()
          p.addScaledVector(n, lift * ((1 - v * v) * shape + 0.47 * u - 0.405))
          const at = xyz.length / 3
          xyz.push(p.x, p.y, p.z)
          uv.push(at, 0)
          sample(color, p)
          tint.push(
            new Color(p.x, p.y, p.z).multiplyScalar(
              tone * (0.77 + 0.39 * u + 0.09 * shape - 0.28 * v * v),
            ),
          )
          if (i * k) tri.push(at - 6, at - 5, at, at - 6, at, at - 1)
        }
      }
    }
  }
  if (side < 0) tri.reverse()
  part.surface(xyz, uv, tri, (i) => tint[i], 'armor')
}

// A row of keeled scales bridges each orbital arch into the horn base.
// The short plates at the inner canthus grow into swept temple spurs.
export function facePlates(p: Part, brows: Part[], d: DNA, c: Style, preview: boolean) {
  const a = jawGrowth(d),
    { skin, ink, dark, light, gold } = c
  const bird = d.face === 1,
    sea = d.body === 11
  const edge = skin.clone().lerp(light, 0.22)
  const plate = (from: V, to: V, w: number, normal: V, bend: V, target = p) => {
    const mid = plus(lerp(from, to, 0.38), bend)
    target.tube(
      [from, mid, plus(lerp(from, to, 0.74), bend), to],
      [0.39 * w, w, 0.618 * w, 0.001],
      (u, t) => grad([ink, skin, edge, skin], t).multiplyScalar(0.76 + 0.242 * cos(4 * PI * u)),
      0.46,
      normal,
      'armor',
      preview ? 6 : 10,
      preview ? 5 : 10,
    )
  }
  for (const s of [-1, 1]) {
    const Q = (x: number, y: number, z: number): V => [x, y, s * z]
    const arch = brows[s === 1 ? 1 : 0]
    // Continuous ledge from the bridge above the eye into the temple.
    // Its darker underside belongs to the same expressive brow as the plates.
    const poseBrow = () => {
      flex(arch.batches.get('armor')!.at(-1)!, (_, x) => {
        const lift = 1 - smooth(x, -0.86, 0.1)
        return [0.026 * lift, 0.042 * lift, 0.021 * s * lift]
      })
    }
    if (d.body !== 5) {
      const archRise = bird ? 0.074 : sea ? 0.026 : 0.056
      arch.tube(
        [
          Q(-0.921, 0.164, 0.289),
          Q(-0.803, 0.195, 0.486),
          Q(-0.667, 0.27, 0.668),
          Q(-0.458, 0.325 + archRise, 0.791),
          Q(-0.243, 0.397 + archRise, 0.838),
          Q(0.097, 0.486 + archRise, 0.749),
        ],
        [0.001, 0.053, 0.089, 0.126, 0.078, 0.001].map((w) => w * a),
        (u, t) =>
          grad([dark, skin, skin, edge, skin], t).multiplyScalar(
            0.76 + 0.29 * cos(2 * PI * u) + 0.08 * cos(6 * PI * u),
          ),
        0.52,
        Q(-0.48, 0.68, 0.67),
        'armor',
        preview ? 8 : 16,
        preview ? 12 : 28,
      )
      poseBrow()
    }
    const N = Q(-0.36, 0.8, 0.63)
    for (let j = 0; j < 8; j++) {
      const t = j / 7
      const at = Q(-0.886 + 0.994 * t, 0.207 + 0.306 * t, 0.374 + 0.358 * sin(t * PI * 0.61))
      const len = (0.278 + 0.391 * t) * a
      plate(
        at,
        plus(
          at,
          Q(len, len * ((bird ? 0.726 : sea ? 0.575 : 0.681) - 0.14 * t), (sea ? 0.19 : 0.241) * a),
        ),
        (0.064 + 0.051 * t + 0.017 * sin(j * 1.43)) * a,
        N,
        Q(-0.045, (sea ? 0.043 : 0.062) * a, 0.096 * a),
        arch,
      )
      poseBrow()
    }
    // Zygomatic ridge following the lower corner of the eye.
    p.tube(
      [
        Q(-0.83, -0.197, 0.527),
        Q(-0.591, -0.151, 0.752),
        Q(-0.245, -0.076, 0.885),
        Q(0.189, 0.024, 0.945),
        Q(0.414, 0.144, 1.004),
      ],
      [0.009, 0.048, 0.071, 0.054, 0.001].map((w) => w * a),
      [dark, skin, skin, edge],
      0.81,
      Q(0, 0, 1),
      'armor',
      10,
      18,
    )
    for (let j = 0; j < 5; j++) {
      const t = j / 4
      const at = Q(-0.718 + 0.148 * j, -0.173 - 0.172 * t, 0.636 + 0.209 * sin(t * PI * 0.69))
      plate(
        at,
        plus(at, Q((0.438 + 0.153 * t) * a, (0.126 - 0.195 * t) * a, (0.343 - 0.119 * t) * a)),
        (0.051 + 0.041 * t) * a,
        Q(-0.23, 0.07, 1),
        Q(0, 0.012, 0.076),
      )
    }
    // A feathered crest, a wide swim fin, or shorter defensive cheek fins.
    if (bird) {
      // The short cheek coverts overlap the mandibular hinge. Keep their
      // roots behind the bill and beneath the movable lower lid.
      for (let j = 0; j < 14; j++) {
        const u = j / 13
        const from = Q(-0.764 + 0.364 * u, -0.146 - 0.242 * u, 0.554 + 0.244 * sin(PI * u * 0.619))
        const end = plus(
          from,
          Q(
            (0.398 + 0.207 * u) * a,
            -(0.037 + 0.18 * u + 0.043 * sin(j * 2.2)) * a,
            (0.407 - 0.234 * u) * a,
          ),
        )
        p.blade(
          from,
          end,
          (0.041 + 0.023 * u) * a,
          [dark, skin, edge, skin],
          Q(-0.234, 0.063, 1),
          Q(0.027, -0.012, 0.138),
          0.32,
          'plume',
        )
      }
      for (let layer = 0; layer < 3; layer++) {
        for (let i = 0; i < 8; i++) {
          const t = i / 7
          const start = Q(-0.251 - 0.088 * layer, 0.591 - 1.038 * t, 0.61 + 0.154 * sin(PI * t))
          const len = (1.305 - 0.316 * layer + 0.114 * sin(i * 3.81)) * a
          const end = plus(start, Q(len, len * (0.693 - 1.019 * t), (0.43 + 0.091 * layer) * a))
          p.blade(
            start,
            end,
            (0.117 - 0.014 * layer) * a,
            [ink, dark, skin, layer === 1 ? light : edge, skin],
            Q(-0.413, 0, 1),
            Q(0.047, -0.085, 0.151),
            0.292,
            'plume',
          )
        }
      }
    } else if (d.body === 10 || sea) {
      const roots: V[] = [],
        tips: V[] = []
      for (let j = 0; j < 6; j++) {
        const t = j / 5
        const from = Q(
          -0.314 + 0.263 * t,
          0.31 - 0.812 * t,
          0.706 + 0.088 * sin(PI * t) - 0.214 * t ** 4,
        )
        const reach = (sea ? 1.765 : 1.193) * (1 - 0.696 * t + 0.055 * cos(j * 3.2)) * a
        roots.push(from)
        tips.push(
          plus(
            from,
            Q(reach, (0.505 - 1.032 * t) * a, ((sea ? 0.74 : 0.886) - 0.427 * t + 0.214 * t ** 4) * a),
          ),
        )
      }
      // Scalloped membrane, with a cupped leading edge between each rib.
      for (let j = 0; j < 5; j++) {
        const pos: number[] = [],
          uv: number[] = [],
          tri: number[] = []
        for (let v = 0; v <= 8; v++)
          for (let u = 0; u <= 10; u++) {
            const t = u / 10,
              r = v / 8,
              arc = sin(PI * t)
            const start = lerp(roots[j], roots[j + 1], t)
            const end = lerp(tips[j], tips[j + 1], t)
            const q = lerp(start, end, r * (1 - 0.219 * arc * r ** 3))
            const k = pos.length / 3
            pos.push(...plus(q, Q(0, -0.034 * r * arc, 0.076 * sin(r * PI) - 0.031 * r * arc)))
            uv.push(t, r)
            if (u * v) tri.push(k - 12, k - 11, k, k - 12, k, k - 1)
          }
        p.surface(
          pos,
          uv,
          tri,
          (u, v) =>
            grad([ink, skin, sea ? light : edge, dark], v).multiplyScalar(
              0.48 + 0.411 * sin(PI * u) + 0.102 * sin(51 * u),
            ),
          'satin',
        )
      }
      for (let j = 0; j < 6; j++) {
        const start = roots[j],
          end = tips[j]
        p.tube(
          [start, plus(lerp(start, end, 0.431), Q(0.015, 0, 0.088)), end],
          [0.084, 0.042, 0.001].map((w) => w * a),
          [dark, skin, edge, sea ? light : skin],
          0.87,
          Q(0, 0, 1),
          'armor',
          10,
          14,
        )
      }
    }
    if (bird && d.body === 12) {
      // An openwork diadem replaces the circular hatchling crown.
      for (let i = 0; i < 3; i++) {
        const start = Q(-0.595 + i * 0.114, 0.515 + i * 0.032, 0.045 + i * 0.144)
        p.tube(
          [
            start,
            plus(start, Q(0.041, 0.198, 0.071)),
            plus(start, Q(0.193, 0.301, 0.163)),
            plus(start, Q(0.191, 0.769 - 0.11 * i, 0.126)),
          ],
          [0.018, 0.032, 0.024, 0.001],
          [dark, gold, gold, light],
          1,
          [1, 0, 0],
          'gold',
          8,
          14,
        )
      }
    }
  }
  // The central line of the forehead continues up into a serrated crest.
  if (d.body >= 10) {
    for (let j = 0; j < 7; j++) {
      const t = j / 6,
        x = -1.037 + t * 1.312
      const y = 0.087 + 0.486 * sin(t * PI * 0.619)
      const start: V = [x, y, 0]
      const length = a * (0.286 + (bird ? 0.84 : sea ? 0.574 : 0.501) * t)
      const end = plus(start, [
        length * (bird ? 0.882 : sea ? 0.969 : 0.802),
        length * (bird ? 1.562 * t : 0.819 + 0.124 * sin(j * 2.3)),
        0,
      ])
      if (bird && j < 3) continue
      if (bird)
        p.blade(
          start,
          end,
          0.147 * a,
          [ink, skin, light, skin],
          [0, 0, 1],
          [-0.053, 0.011, 0],
          0.34,
          'plume',
        )
      else
        p.tube(
          [start, lerp(start, end, 0.402), end],
          [0.115 * a, (0.082 + 0.051 * t) * a, 0.001],
          [dark, skin, edge],
          0.77,
          [0, 0, 1],
          'armor',
          9,
          12,
        )
    }
  }
}
