import * as T from 'three'
import { Part, type V, lerp, times, plus, type Materials } from './mesh.ts'
import { maturity, random, type DNA } from './dna.ts'
import type { Style } from './dragon.ts'

const { sin, cos, PI, abs } = Math
const color = (s: number) => new T.Color(s)
const mix = (a: T.Color, b: T.Color, t: number) => a.clone().lerp(b, t)
const hot = color(0xff5216),
  sun = color(0xffd457),
  aqua = color(0x72faff),
  pink = color(0xff6c9e)
const glow = [pink, hot, aqua, color(0x9e81ff), color(0x39fafa)]

// A single point batch shades all the soft light pools and sparks. Point sizes
// are measured in model units, so the aura follows camera zoom and PNG scale.
function lights(centres: V[], radii: number[], colors: number[]) {
  const geo = new T.BufferGeometry()
  const a = new T.Float32BufferAttribute(centres.flat(), 3)
  geo.setAttribute('position', a)
  geo.setAttribute('size', new T.Float32BufferAttribute(radii, 1))
  geo.setAttribute('tint', new T.Float32BufferAttribute(colors, 3))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { pixels: { value: 1 } },
    vertexShader: `attribute float size;attribute vec3 tint;uniform float pixels;varying vec3 v;
 void main(){v=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 gl_PointSize=size*pixels*projectionMatrix[1][1]*.5;}`,
    fragmentShader: `varying vec3 v;
 void main(){float d=length(gl_PointCoord-vec2(.5))*2.;
 float halo=pow(max(0.,1.-d),2.9);gl_FragColor=vec4(v,halo);
 #include <colorspace_fragment>
 }`,
  })
  const points = new T.Points(geo, mat)
  const dims = new T.Vector2()
  points.onBeforeRender = (renderer) => {
    mat.uniforms.pixels.value = renderer.getDrawingBufferSize(dims).y
  }
  points.frustumCulled = false
  return { points, a }
}
function blossom(p: Part, o: V, r: number, s: number, c: Style) {
  const rose = mix(pink, c.accent, 0.25)
  for (let i = 0; i < 8; i++) {
    const angle = (PI * i) / 4
    const petal: V = [cos(angle) * r, sin(angle) * r, r * (i % 2 ? 0.24 : 0.55) * s]
    p.blade(
      o,
      plus(o, petal),
      0.317 * r,
      [c.accent, rose, c.white],
      [0, 0, s],
      [0, 0, -0.1 * r * s],
      0.5,
    )
  }
  p.oval(
    plus(o, [0, 0, r * 0.216 * s]),
    [r * 0.325, r * 0.325, r * 0.298],
    c.gold,
    [0, 0, 0],
    'gold',
    10,
  )
}

// Elemental growths in skull space turn with the dragon's head.
export function mantle(p: Part, d: DNA, c: Style) {
  const { dark, light, belly, ink, skin, gold, white } = c
  for (const s of [-1, 1]) {
    const P = (x: number, y: number, z: number): V => [x, y, z * s]
    const N = P(-0.33, 0, 0.93)
    if (d.element === 0) {
      for (let i = 0; i < 8; i++) {
        const a = P(0.22, 0.53 - i * 0.135, 0.538),
          b = P(1.26 - 0.067 * i, 0.94 - 0.317 * i, 0.858 + 0.255 * sin(i * 0.45))
        p.blade(a, b, 0.22, [dark, skin, color(0x93cf5d), belly], N, P(0, 0.115, 0.135), 0.5)
        p.tube(
          [a, plus(lerp(a, b, 0.49), P(-0.047, 0.117, 0.238)), b],
          [0.031, 0.016, 0],
          gold,
          1,
          N,
          'satin',
          6,
          8,
        )
      }
      blossom(p, P(0.55, 0.117, 1.087), 0.35, s, c)
      blossom(p, P(0.655, -0.327, 1.157), 0.209, s, c)
      // Tendrils droop from the lower petals.
      p.tube(
        [
          P(0.484, 0.002, 1.02),
          P(0.502, -0.582, 1.102),
          P(0.231, -0.955, 1.147),
          P(0.097, -0.882, 1.157),
        ],
        [0.034, 0.034, 0.027, 0],
        dark,
      )
      p.blade(P(0.41, -0.726, 1.118), P(0.17, -1.178, 1.19), 0.113, [dark, light, belly])
    } else if (d.element === 1) {
      for (let i = 0; i < 6; i++) {
        const o = P(0.08, 0.525 - i * 0.171, 0.606)
        const e = P(1.37 - 0.058 * i, 1.32 - 0.359 * i, 0.892)
        p.tube(
          [o, plus(lerp(o, e, 0.31), P(0, 0, 0.14)), lerp(o, e, 0.72), e],
          [0.17, 0.205, 0.104, 0],
          [dark, ink, ink, hot],
          0.64,
          N,
          'facet',
          7,
          8,
        )
        p.blade(
          plus(o, P(0, 0, 0.056)),
          plus(e, P(0.119, 0.164, 0.009)),
          0.074,
          [hot, sun, hot],
          N,
          P(0, 0.11, 0.224),
          0.55,
          'light',
        )
      }
      p.tube(
        [
          P(-0.774, 0.287, 0.459),
          P(-0.506, 0.419, 0.655),
          P(-0.02, 0.555, 0.862),
          P(0.224, 0.723, 0.855),
        ],
        [0.021, 0.033, 0.022, 0],
        [sun, hot, sun],
        1,
        N,
        'light',
        7,
      )
    } else if (d.element === 2) {
      for (let j = 0; j < 9; j++) {
        const o = P(0.15, 0.527 - 0.114 * j, 0.57)
        const end = P(1.38 - 0.059 * j, 1.223 - 0.334 * j, 0.91 + 0.183 * sin(0.531 * j))
        p.tube(
          [o, lerp(o, end, 0.434), lerp(o, end, 0.687), end],
          [0.102, 0.178, 0.129, 0],
          [dark, skin, aqua, white],
          0.76,
          N,
          'facet',
          5,
          4,
        )
      }
      for (let j = 0; j < 4; j++) {
        const a = P(-0.535 + j * 0.135, -0.364, 0.809)
        p.tube(
          [a, plus(a, P(0.05, -0.193, 0.066)), plus(a, P(0.177, -0.311 - j * 0.09, 0.123))],
          [0.106, 0.111, 0],
          [skin, light, white],
          0.68,
          N,
          'facet',
          5,
          4,
        )
      }
    } else if (d.element === 3) {
      for (let i = 0; i < 5; i++) {
        const a = P(0.119, 0.41 - i * 0.152, 0.628),
          b = P(1.531 - 0.13 * i, 1.29 - 0.452 * i, 1.049)
        const k = plus(lerp(a, b, 0.57), P(0, -0.075, 0.038))
        p.tube(
          [a, k, plus(k, P(-0.205, 0.183, 0)), b],
          [0.128, 0.167, 0.112, 0],
          [ink, skin, light, white],
          0.56,
          N,
          'facet',
          5,
          7,
        )
        p.tube(
          [a, plus(k, P(-0.085, 0, 0.115)), plus(k, P(-0.163, 0.163, 0.102)), b],
          [0.02, 0.029, 0.021, 0],
          [c.iris, white, c.iris],
          1,
          N,
          'light',
          6,
          5,
        )
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const a = P(0.218, 0.52 - i * 0.185, 0.664)
        const b = P(1.562 + 0.328 * sin(i * 0.76), 0.963 - 0.562 * i, 1.12 + i * 0.07)
        p.tube(
          [a, plus(a, P(0.505, 0.087, 0.315)), plus(b, P(-0.538, -0.18, 0.132)), b],
          [0.061, 0.176, 0.145, 0],
          [ink, skin, light, c.accent],
          0.31,
          N,
          'satin',
          10,
          18,
        )
        p.tube(
          [a, plus(a, P(0.505, 0.23, 0.362)), plus(b, P(-0.538, -0.061, 0.18)), b],
          [0.037, 0.026, 0.019, 0],
          [gold, aqua, white],
          1,
          N,
          'light',
          6,
          16,
        )
      }
    }
  }
}

export function elemental(
  d: DNA,
  c: Style,
  materials: Materials,
  spine: V[],
  radii: number[],
  hy: number,
  hx: number,
  scale: number,
) {
  const p = new Part(),
    energy = new Part(),
    rand = random(d.seed + 223)
  const centres: V[] = [],
    radiiFX: number[] = [],
    tints: number[] = []
  const point = (o: V, r: number, shade: T.Color, k = 1) => {
    centres.push(o)
    radiiFX.push(r)
    tints.push(...shade.clone().multiplyScalar(k).toArray())
  }
  const element = d.element,
    tailElement = d.echo ?? element
  const tail = spine.at(-1)!
  const flame = (o: V, height: number, spread: number) => {
    for (let j = -2; j <= 2; j++) {
      const k = height * (1 - 0.193 * abs(j)) * (0.864 + rand() * 0.356)
      const x = j * spread
      const Q = (a: number, b: number, z = 0): V => plus(o, [x * a + k * b, k * a, z * spread])
      const path = [
        Q(0, 0),
        Q(0.31, 0.072, j * 0.31),
        Q(0.551, -0.055, j * 0.41),
        Q(0.783, 0.082),
        Q(1, 0.19),
      ]
      const w = height * 0.143
      energy.tube(
        path,
        [w * 0.59, w, w * 0.728, w * 0.297, 0],
        [sun, color(0xff9726), hot, color(0xd12319)],
        0.883,
        [0, 0, 1],
        'light',
        8,
        16,
      )
      energy.tube(
        [Q(0.02, 0, 0.77), Q(0.211, 0.031, 0.86), Q(0.403, -0.013, 0.78), Q(0.641, 0.022, 0.64)],
        [w * 0.58, w * 0.73, w * 0.416, 0],
        [c.white, sun, hot],
        0.6,
        [0, 0, 1],
        'light',
        7,
        9,
      )
    }
    point(plus(o, [0, height * 0.373, 0.227]), height * 1.86, hot, 0.72)
  }
  const bolt = (a: V, b: V, n: number) => {
    const path: V[] = [],
      r = []
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        u = sin(t * PI)
      path.push(
        plus(lerp(a, b, t), [
          (rand() - 0.5) * u * 0.48,
          (rand() - 0.5) * u * 0.53,
          (rand() - 0.5) * u * 0.351,
        ]),
      )
      r.push(0.017 + 0.016 * rand())
    }
    energy.tube(path, r, [c.iris, c.white, aqua], 1, [0, 0, 1], 'light', 5, n)
    for (let i = 1; i < n; i += 2) point(path[i], 0.46, c.iris, 0.425)
  }
  // Clear the tall adult horns and move the charge toward the nape.
  const nape = d.body >= 10 ? maturity(d) * scale : 0
  const crown: V = [hx + 0.21 + 0.997 * nape, hy + 0.736 * scale, 0]
  if (d.body >= 10) {
    if (element === 1) point([hx - 0.96 * scale, hy - 0.46 * scale, 0.28 * scale], 0.37, hot, 0.49)
  } else if (element === 1) {
    flame(crown, 1.061 * scale, 0.184)
  } else if (element === 3) {
    const top: V = plus(crown, [0.215, 1.362, 0])
    for (const s of [-1, 1]) {
      const node = plus(crown, [0.163, 0.672, s * 1.055])
      bolt(node, top, 8)
      bolt(node, plus(crown, [0.001, -0.37, s * 0.782]), 7)
      p.oval(node, [0.113, 0.185, 0.113], c.iris, [0, 0, 0.33], 'facet', 6)
      point(node, 0.962, c.iris, 0.986)
    }
    p.oval(top, [0.117, 0.264, 0.122], c.white, [0, 0, 0], 'facet', 6)
    point(top, 1.31, c.iris)
  }
  if (d.tail === 6) point(plus(tail, [0.24, 0.63, 0]), 1.19, c.light, 0.59)
  else if (d.body >= 10 && tailElement === 3) point(tail, 0.48, c.iris, 0.57)
  else if (
    maturity(d) > 0.6 &&
    ((d.body === 10 && tailElement === 1) || (d.body === 11 && tailElement === 4))
  ) {
    // Follow the rising tip, then peel away from it in a curl. Split the
    // sheet into ribbons of spray or tapering tongues of flame.
    const water = tailElement === 4
    const spray = random(d.seed + 133)
    const paint = water ? [c.skin, aqua, c.white, aqua] : [hot, color(0xff8d17), sun, hot]
    const lead = spine.at(-2)!
    for (let i = -2; i <= 2; i++) {
      const curl = 0.61 + spray() * 0.52
      const w = (water ? 0.065 : 0.05) * (1 - abs(i) * 0.196)
      const path: V[] = [
        lerp(lead, tail, 0.28),
        plus(lerp(lead, tail, 0.67), [0.14, 0.06, 0.12 + i * 0.062]),
        plus(tail, [0.146, 0.076, 0.18 + i * 0.114]),
        plus(tail, [0.14 + 0.094 * i, 0.43 * curl, 0.238 + 0.144 * i]),
        plus(tail, [-0.083 + 0.129 * i, 0.703 * curl, 0.34 + 0.131 * i]),
        plus(tail, [-0.316 + 0.176 * i, 0.951 * curl, 0.223 + 0.18 * i]),
      ]
      const widths = [0.007, w, w * 1.2, w * 0.89, w * 0.42, 0.001]
      p.tube(path, widths, paint, 0.56, [0, 0, 1], 'glass', 7, 27)
      energy.tube(
        path,
        widths.map((k) => k * (water ? 0.148 : 0.4)),
        paint,
        0.9,
        [0, 0, 1],
        'light',
        6,
        29,
      )
      for (let j = 0; j < 8; j++) {
        const o = plus(path[2 + (j % 4)], [
          (spray() - 0.5) * 0.58,
          spray() * 0.48,
          (spray() - 0.5) * 0.72,
        ])
        const radius = 0.011 + 0.047 * spray() ** 3
        if (water)
          p.oval(
            o,
            [radius, radius * 1.31, radius],
            [c.dark, aqua, c.white],
            [0, 0, spray()],
            'glass',
            8,
          )
        point(o, radius * (water ? 2.6 : 5), water ? aqua : hot, 1.9)
      }
    }
    point(plus(tail, [0.04, 0.31, 0.279]), 0.962, water ? aqua : hot, 0.69)
  } else if (tailElement === 1) flame(tail, d.body === 10 ? 0.56 : 1.343, 0.22)
  else if (tailElement === 0) {
    for (const sign of [-1, 1]) {
      const end = plus(tail, [sign * 0.482, 0.516, 0.153])
      const path = [tail, plus(tail, [sign * 0.321, 0.192, 0.231]), end]
      p.tube(path, [0.046, 0.034, 0.012], color(0x219668))
      p.blade(path[1], plus(path[1], [sign * 0.311, 0.122, 0.096]), 0.115, [
        color(0x227544),
        color(0xbaf065),
      ])
      blossom(p, end, 0.228, 1, c)
    }
  } else if (tailElement === 2) {
    for (let i = -2; i <= 2; i++) {
      const o = plus(tail, [0, -0.07, 0.087])
      const tip = plus(o, [i * 0.32, 1.22 - abs(i) * 0.394, 0.104])
      p.tube(
        [o, lerp(o, tip, 0.36), lerp(o, tip, 0.714), tip],
        [0.064, 0.121, 0.088, 0],
        [color(0x1683c4), aqua, c.white],
        0.72,
        [0, 0, 1],
        'facet',
        5,
        4,
      )
      point(tip, 0.43, aqua, 0.474)
    }
  } else if (tailElement === 3) {
    bolt(plus(tail, [-0.623, 0.443, 0]), plus(tail, [0.018, 1.39, 0]), 8)
    bolt(plus(tail, [0.018, 1.39, 0]), plus(tail, [0.586, 0.44, 0]), 7)
  } else if (tailElement === 4 && d.body !== 11) {
    // Twin floating streamers roll away from the tail in opposite directions.
    for (const s of [-1, 1]) {
      const b = plus(tail, [0.22 * s, 0.24, 0])
      p.tube(
        [
          tail,
          b,
          plus(b, [0.612 * s, 0.491, 0.13]),
          plus(b, [0.819 * s, 0.861, 0.253]),
          plus(b, [0.636 * s, 1.246, 0.311]),
        ],
        [0.116, 0.16, 0.12, 0.066, 0],
        [c.dark, c.skin, aqua, c.white],
        0.35,
        [0, 0, 1],
      )
    }
  }
  for (let i = 2; i < spine.length - 1; i++) {
    if (d.body === 4 || (d.body >= 3 && d.body <= 9 && i < 6)) continue
    if (d.body === 2 && i >= 8 && i < 11) continue
    const a = spine[i],
      r = radii[i],
      k = Math.min(1, r * 2.61) * (d.body >= 10 ? 0.6 : 1)
    const o = plus(a, [0, 0.742 * r, 0])
    const b = plus(o, [0.38 * k, (0.682 + rand() * 0.41) * k, 0])
    if (element === 0) {
      for (const s of [-1, 1]) {
        const end = plus(b, [-0.069, -0.176, s * 0.371 * k])
        p.blade(
          o,
          end,
          k * 0.183,
          [c.dark, c.skin, color(0xb9eb62)],
          [s * 0.29, 0, 1],
          [0, 0.037, s * 0.096 * k],
          0.39,
        )
      }
      if (i % 2 || i === 6) {
        const f = lerp(o, b, 0.637)
        p.tube([o, f], [0.066, 0.038], c.dark)
        blossom(p, f, 0.231 * k, 1, c)
      }
    } else if (element === 1) {
      if (i % 2 === 0 && d.body !== 10) flame(o, 0.875 * k, 0.107 * k)
      p.tube(
        [o, lerp(o, b, 0.479), b],
        [0.151 * k, 0.163 * k, 0],
        [c.ink, c.dark, hot],
        0.838,
        [0, 0, 1],
        'facet',
        6,
        5,
      )
    } else if (element === 2) {
      for (let j = -1; j <= 1; j++) {
        const tip = plus(b, [0.149 * j, -abs(j) * 0.233 * k, j * 0.444 * k])
        p.tube(
          [o, lerp(o, tip, 0.331), lerp(o, tip, 0.708), tip],
          [0.066, 0.189 * k, 0.116 * k, 0],
          [c.dark, c.skin, aqua, c.white],
          0.829,
          [0, 0, 1],
          'facet',
          6,
          5,
        )
        if (j === 1) point(tip, 0.655 * k, aqua, 0.59)
      }
    } else if (element === 3) {
      p.blade(o, b, k * 0.148, [c.ink, c.skin, c.iris], [0, 0, 1], [0, 0.095, 0], 0.72, 'facet')
      if (i > 6 && i % 2 === 1 && d.body !== 12)
        bolt(b, plus(spine[i - 1], [0.243, radii[i - 1] + 0.22, 0]), 6)
    } else {
      p.blade(o, b, 0.256 * k, [c.dark, c.skin, aqua, c.accent], [0, 0, 1], [0.127, 0.036, 0], 0.22)
      if (i > 4) {
        const start = plus(a, [0, 0.042, r * 0.68])
        p.blade(
          start,
          plus(start, [0.616 * k, 0.192 * k, 0.284 * k]),
          k * 0.167,
          [c.dark, c.light, aqua],
          [0, 0, 1],
          [0, 0.072, 0.084],
          0.45,
        )
      }
    }
  }
  const count = centres.length
  for (let j = 0; j < 45; j++) {
    const o = j % 2 ? tail : crown
    const origin = plus(o, [(rand() - 0.5) * 1.842, rand() * 1.91 - 0.134, (rand() - 0.5) * 1.872])
    point(origin, 0.049 + rand() * 0.173, glow[j % 2 ? tailElement : element], 1.75)
  }
  const group = p.finish(materials),
    active = energy.finish(materials)
  const { points, a } = lights(centres, radiiFX, tints)
  const strip = active.children[0] as T.Mesh | undefined
  const pos = strip?.geometry.getAttribute('position'),
    rest = pos?.array.slice()
  group.add(points, active)
  function tick(t: number) {
    if (pos && rest) {
      for (let i = 0; i < pos.count; i++) {
        const x = rest[i * 3],
          y = rest[i * 3 + 1],
          z = rest[i * 3 + 2]
        const noise = sin(3 * x + 5 * y + z * 4.2 + t * (element === 1 ? 4.6 : 9.1))
        pos.setXYZ(i, x + 0.048 * noise, y + 0.053 * sin(6.3 * y + t * 5.92), z + 0.034 * noise)
      }
      pos.needsUpdate = true
    }
    for (let i = count; i < centres.length; i++) {
      const [x, y, z] = centres[i],
        v = (t * 0.285 + i * 0.618) % 1
      a.setXYZ(i, x + 0.15 * sin(t * 1.5 + i), y + v * (element === 2 ? -0.914 : 0.614), z)
      radiiFX[i] = 0.159 * sin(PI * v) ** 2
    }
    points.geometry.getAttribute('size').array.set(radiiFX)
    points.geometry.getAttribute('size').needsUpdate = true
    a.needsUpdate = true
  }
  return { group, tick, points }
}
// Attach details in wing space so the entire fan follows each beat.
// The main element drives the skeleton of the trim. An inherited element
// supplies the pigment of the quills, membranes and jewels.
export function infuseWing(p: Part, d: DNA, c: Style, s: number, wrist: V, edge: V[]) {
  if (!edge.length) return
  const W = (x: number, y: number, z: number): V => [x, y, s * z]
  const N = W(-0.48, 0, 1)
  const { dark, light, skin, gold, white, ink, accent } = c
  const tip = edge[0]
  const vein = (path: V[], col: T.Color, w: number) =>
    p.tube(
      path,
      path.map((_, i) => w * (1 - (0.932 * i) / (path.length - 1))),
      col,
      1,
      N,
      'light',
      6,
      path.length * 2,
    )
  const elbow = plus(wrist, W(-0.056, 0.029, 0.106))
  const root = W(0, 0, 0)
  const arm = W(0.245, 0.782, 0.58)
  switch (d.element) {
    case 0: {
      const vine: V[] = []
      for (let i = 0; i <= 22; i++) {
        const t = i / 22
        const a = t < 0.54 ? lerp(root, wrist, t / 0.54) : lerp(wrist, tip, (t - 0.54) / 0.46)
        vine.push(plus(a, W(0.125 * cos(15 * t), 0.15 * sin(15 * t), 0.13)))
      }
      p.tube(
        vine,
        vine.map((_, i) => 0.055 - i * 0.0016),
        [dark, skin, gold],
        1,
        N,
        'satin',
        7,
        33,
      )
      for (const j of [5, 9, 12, 15, 18]) {
        const a = vine[j]
        p.blade(
          a,
          plus(a, W(j % 2 ? -0.181 : 0.338, 0.449, 0.124)),
          0.128,
          [dark, color(0x97de48), gold],
          N,
          W(0.071, 0.028, 0.057),
          0.49,
        )
      }
      blossom(p, plus(elbow, W(0, 0, 0.107)), 0.391, s, c)
      blossom(p, plus(vine[8], W(-0.074, 0, 0.075)), 0.209, s, c)
      break
    }
    case 1:
      for (let i = 0; i < 7; i++) {
        const a = lerp(root, wrist, i / 7),
          b = plus(a, W(0.233, 0.48, 0.198))
        p.tube(
          [a, plus(lerp(a, b, 0.37), W(-0.03, 0, 0.088)), b],
          [0.143, 0.194, 0],
          [ink, dark, ink],
          0.773,
          N,
          'facet',
          6,
          6,
        )
        vein([plus(a, W(-0.049, 0, 0.16)), plus(a, W(0.06, 0.146, 0.319)), b], i % 2 ? hot : sun, 0.034)
      }
      for (const [j, e] of edge.entries()) {
        if (j % 2 && edge.length > 6) continue
        const b = lerp(wrist, e, 0.648)
        const o = plus(e, W(0.245, 0.271, 0.065))
        p.tube(
          [b, e, plus(e, W(0.18, 0.068, 0.044)), o],
          [0.041, 0.076, 0.039, 0],
          [ink, hot, sun, hot],
          0.44,
          N,
          'light',
          7,
          11,
        )
      }
      break
    case 2:
      for (let i = 0; i <= 8; i++) {
        const a = i < 5 ? lerp(root, wrist, i / 5) : lerp(wrist, tip, (i - 5) / 4)
        const b = plus(a, W(0.305 - 0.129 * cos(i), 0.563 + 0.335 * sin(i * 0.556), 0.192))
        p.tube(
          [a, plus(lerp(a, b, 0.339), W(-0.08, 0, 0.114)), lerp(a, b, 0.748), b],
          [0.107, 0.177, 0.091, 0],
          [dark, light, aqua, white],
          0.702,
          N,
          'facet',
          5,
          4,
        )
      }
      for (const e of edge) {
        const drop = plus(e, W(-0.05, -0.172 - 0.218 * abs(sin(6 * e[1])), 0.03))
        p.tube(
          [lerp(wrist, e, 0.851), e, drop],
          [0.053, 0.062, 0],
          [light, aqua, white],
          0.758,
          N,
          'facet',
          5,
          4,
        )
      }
      break
    case 3: {
      const first = plus(elbow, W(-0.017, 0.46, 0.154))
      for (let j = 0; j < 3; j++) {
        const a = lerp(arm, elbow, j / 2),
          b = plus(first, W(0.168 * j, 0.159 * j, 0.076 * j))
        p.blade(a, b, 0.115, [ink, skin, aqua], N, W(-0.23, 0.11, 0.12), 0.84, 'facet')
      }
      const line = [first]
      for (let i = 1; i <= 10; i++) {
        const t = i / 10
        line.push(
          plus(
            lerp(first, tip, t),
            W(0, sin(t * PI) * (0.341 + 0.134 * cos(i * PI)), 0.167 * sin(t * PI)),
          ),
        )
      }
      p.tube(
        line,
        line.map(() => 0.021),
        [aqua, white, c.iris],
        1,
        N,
        'light',
        5,
        10,
      )
      for (const [j, e] of edge.entries()) {
        if (j % 2) continue
        const a = lerp(elbow, e, 0.435)
        vein([elbow, plus(a, W(0.02, 0.061, 0.087)), plus(a, W(0.14, -0.055, 0.075)), e], aqua, 0.029)
      }
      break
    }
    case 4:
      for (let j = 0; j < 4; j++) {
        const a = lerp(elbow, tip, j * 0.26)
        const b = plus(tip, W(0.652 - j * 0.082, -0.174 - j * 0.349, 0.437 + j * 0.08))
        p.tube(
          [a, plus(a, W(0.573, 0.36, 0.228)), plus(b, W(-0.365, -0.239, 0.104)), b],
          [0.048, 0.162, 0.111, 0],
          [skin, light, accent, white],
          0.242,
          N,
          'satin',
          10,
          22,
        )
      }
      for (let i = 0; i < 9; i++) {
        const a = plus(lerp(root, elbow, i / 9), W(-0.091, 0, 0.121)),
          w = 0.043 + 0.055 * sin(i * 0.39)
        p.oval(a, [w, w, w], [aqua, white], [0, 0, 0], 'gloss', 10)
      }
  }
}
