import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { random } from './dna.ts'

// A small world for a dragon on a card to stand in: a meadow, a field of lava,
// snow, a stormy height or a beach. It is lit and exposed together with the
// dragon, so shadows fall on the ground and grass grows in front of the feet.
//
// Distances fit a picture seven units tall. x runs to the right, z toward the
// viewer, and the dragon stands around the origin. The camera looks down a
// little and has no perspective, so what is far away is simply built smaller.
export type World = {
  root: T.Group
  // Light that the place throws back on the dragon.
  above: string
  under: string
  rim: string
  haze: string
  // The air right behind the dragon: lit up behind a dark one, dusky behind a pale one.
  glow: string
  dusk: string
  // How light a dragon has to be for the dusk.
  pale: number
}
type P = [number, number, number]
type Tone = (x: number, y: number, z: number, up: number) => T.Color
type Kind = 'soft' | 'cut' | 'gem' | 'glow'

// A dragon has the colors of its element, and so has the place it stands in. So
// the air behind it is tinted along its outline, which every surface of the world
// takes up with its distance. What stands in front of the feet stays as it is.
export const veil = {
  outline: { value: null as T.Texture | null },
  veilTone: { value: new T.Color() },
  // The distance where the tint begins, and where it is complete.
  veilFrom: { value: 0 },
  veilTo: { value: 1 },
}
function veiled(shader: T.WebGLProgramParametersWithUniforms) {
  Object.assign(shader.uniforms, veil)
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec2 veilAt;')
    .replace('#include <fog_vertex>', '#include <fog_vertex>\nveilAt=.5+.5*gl_Position.xy/gl_Position.w;')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec2 veilAt;uniform sampler2D outline;uniform vec3 veilTone;uniform float veilFrom,veilTo;')
    .replace(
      '#include <fog_fragment>',
      `#include <fog_fragment>
      #ifdef USE_FOG
        gl_FragColor.rgb=mix(gl_FragColor.rgb,veilTone,texture2D(outline,veilAt).r*smoothstep(veilFrom,veilTo,vFogDepth));
      #endif`,
    )
}
// The sky is painted on the card later, so its share of the tint is a sheet of
// its own behind everything else.
const backing = () =>
  new T.ShaderMaterial({
    uniforms: veil,
    vertexShader: 'varying vec2 veilAt;void main(){veilAt=uv;gl_Position=vec4(2.*uv-1.,.99999,1.);}',
    fragmentShader: 'varying vec2 veilAt;uniform sampler2D outline;uniform vec3 veilTone;void main(){gl_FragColor=vec4(veilTone,texture2D(outline,veilAt).r);}',
    transparent: true,
    depthWrite: false,
  })

// Fine grain on every surface, so ground and rock hold up at the size of the
// print. The grain is worked out per pixel and costs no triangles.
function grained(flatShading: boolean) {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: T.DoubleSide, flatShading })
  mat.onBeforeCompile = (shader) => {
    veiled(shader)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 grainAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ngrainAt=position;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 grainAt;
        float speck(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
        float grit(vec3 x){
          vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
          return mix(mix(mix(speck(i),speck(i+vec3(1,0,0)),f.x),mix(speck(i+vec3(0,1,0)),speck(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(speck(i+vec3(0,0,1)),speck(i+vec3(1,0,1)),f.x),mix(speck(i+vec3(0,1,1)),speck(i+vec3(1,1,1)),f.x),f.y),f.z);
        }
        float grain(vec3 p){return .5*grit(p*7.)+.3*grit(p*17.)+.2*grit(p*41.);}`,
      )
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat rough=grain(grainAt);\ndiffuseColor.rgb*=.72+.56*rough;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 px=dFdx(vViewPosition),py=dFdy(vViewPosition);
          vec3 r1=cross(py,normal),r2=cross(normal,px);
          float det=dot(px,r1);
          vec3 slope=sign(det)*(dFdx(rough)*r1+dFdy(rough)*r2);
          normal=normalize(max(abs(det),1e-9)*normal-.05*slope);
        }`,
      )
  }
  return mat
}
// Ice and crystal are smooth and hold some light of their own.
function lucid() {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.05, side: T.DoubleSide, flatShading: true })
  mat.onBeforeCompile = (shader) => {
    veiled(shader)
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=.42*vColor.rgb*vColor.rgb;')
  }
  return mat
}
function molten() {
  const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.onBeforeCompile = veiled
  return mat
}
let materials: Record<Kind | 'air', T.Material> | undefined
const finish = () => (materials ??= { soft: grained(false), cut: grained(true), gem: lucid(), glow: molten(), air: backing() })

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const cache = new Map<string, T.Color>()
const color = (c: string) => {
  if (!cache.has(c)) cache.set(c, new T.Color(c))
  return cache.get(c)!
}
const mix = (a: string, b: string, t: number) => color(a).clone().lerp(color(b), Math.min(1, Math.max(0, t)))

// Where the ground ends.
const edge = -12.5

export function diorama(element: number, seed: number, young: number): World {
  const roll = random(seed ^ 0x51d3)
  for (let i = 0; i < 5; i++) roll()
  const between = (a: number, b: number) => a + (b - a) * roll()
  const grid = Float32Array.from({ length: 4096 }, () => roll())
  const noise = (x: number, y: number) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      f = smooth(0, 1, x - i),
      g = smooth(0, 1, y - j),
      at = (p: number, q: number) => grid[(p & 63) + 64 * (q & 63)]
    return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g
  }
  const fbm = (x: number, y: number, n = 4) => {
    let sum = 0
    for (let i = 0, a = 0.5; i < n; i++, a /= 2) sum += a * noise(x * 2 ** i + 17 * i, y * 2 ** i + 5 * i)
    return sum / (1 - 0.5 ** n)
  }
  const crest = (x: number, y: number, n = 5) => {
    let sum = 0
    for (let i = 0, a = 0.5; i < n; i++, a /= 2) sum += a * (1 - Math.abs(2 * noise(x * 2 ** i + 9 * i, y * 2 ** i + 31 * i) - 1))
    return sum / (1 - 0.5 ** n)
  }

  const parts: Record<Kind, T.BufferGeometry[]> = { soft: [], cut: [], gem: [], glow: [] }
  const turn = new T.Matrix4(),
    spin = new T.Quaternion(),
    rigid = (at: P, size: P | number, tilt: P = [0, 0, 0]) =>
      turn.compose(new T.Vector3(...at), spin.setFromEuler(new T.Euler(...tilt)), typeof size === 'number' ? new T.Vector3().setScalar(size) : new T.Vector3(...size))
  function add(kind: Kind, g: T.BufferGeometry, tone: Tone) {
    g.deleteAttribute('uv')
    const flat = g.index ? g.toNonIndexed() : g,
      p = flat.attributes.position,
      n = flat.attributes.normal,
      paint = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) tone(p.getX(i), p.getY(i), p.getZ(i), n.getY(i)).toArray(paint, 3 * i)
    flat.setAttribute('color', new T.BufferAttribute(paint, 3))
    if (flat !== g) g.dispose()
    parts[kind].push(flat)
  }
  // A sheet of ground, water or mountains.
  function sheet(kind: Kind, [x0, x1]: number[], [z0, z1]: number[], nx: number, nz: number, height: (x: number, z: number) => number, tone: Tone) {
    const g = new T.PlaneGeometry(1, 1, nx, nz),
      p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = x0 + (p.getX(i) + 0.5) * (x1 - x0),
        z = z1 + (0.5 - p.getY(i)) * (z0 - z1)
      p.setXYZ(i, x, height(x, z), z)
    }
    g.computeVertexNormals()
    add(kind, g, tone)
  }
  // A lump of rock, snow or leaves.
  function lump(kind: Kind, at: P, size: P, bump: number, tone: Tone, detail = 18, often = 1.7) {
    const g = new T.SphereGeometry(1, detail, Math.ceil(detail * 0.7)),
      p = g.attributes.position,
      off = 40 * roll()
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      const s = 1 + bump * (2 * fbm(off + often * (x + 1.3 * z), off + often * (y - 0.7 * z), 3) - 1)
      p.setXYZ(i, x * s, y * s, z * s)
    }
    g.applyMatrix4(rigid(at, size, [0, 6.28 * roll(), 0]))
    g.computeVertexNormals()
    // Close the seam that a sphere has where its two ends meet.
    const n = g.attributes.normal,
      row = detail + 1
    for (let i = 0; i < p.count; i += row) {
      const v = new T.Vector3().fromBufferAttribute(n, i).add(new T.Vector3().fromBufferAttribute(n, i + detail)).normalize()
      n.setXYZ(i, v.x, v.y, v.z)
      n.setXYZ(i + detail, v.x, v.y, v.z)
    }
    add(kind, g, tone)
  }
  // Crystals, columns, trunks and spikes. `tip` is the share of its length that
  // closes to a point.
  function shaft(kind: Kind, at: P, r: number, tall: number, tilt: P, sides: number, tone: (t: number, side: number) => T.Color, tip = 0.3, top = 0.8) {
    const spots: number[] = [],
      paints: number[] = [],
      wonky = Array.from({ length: sides }, () => between(0.82, 1.18))
    const rings: [number, number][] = [[-0.1, 1], [1 - tip, top], [1, tip ? 0 : top * 0.98]]
    for (let k = 0; k < 2; k++)
      for (let s = 0; s < sides; s++) {
        const corner = (ring: number, side: number): [P, number] => {
          const a = (side * 6.2832) / sides,
            [t, wide] = rings[ring]
          return [[Math.cos(a) * r * wide * wonky[side % sides], t * tall, Math.sin(a) * r * wide * wonky[(side + 2) % sides]], t]
        }
        const [a, b, c, e] = [corner(k, s), corner(k, s + 1), corner(k + 1, s + 1), corner(k + 1, s)]
        for (const [p, t] of [a, c, b, a, e, c]) {
          spots.push(...p)
          tone(t, s).toArray(paints, paints.length)
        }
      }
    if (!tip)
      for (let s = 0; s < sides; s++)
        for (const side of [-1, s + 1, s]) {
          const a = (side * 6.2832) / sides,
            wide = side < 0 ? 0 : r * top * 0.98 * wonky[side % sides]
          spots.push(Math.cos(a) * wide, tall, side < 0 ? 0 : Math.sin(a) * r * top * 0.98 * wonky[(side + 2) % sides])
          tone(1.12, s).toArray(paints, paints.length)
        }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(spots, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(paints, 3))
    g.applyMatrix4(rigid(at, 1, tilt))
    g.computeVertexNormals()
    parts[kind].push(g)
  }
  // Loose leaves: triangles with one soft normal, so a meadow is lit as a whole.
  const spots: number[] = [],
    facing: number[] = [],
    paints: number[] = []
  const leaf = (corners: P[], tones: T.Color[], normal: P = [0, 0.86, 0.5]) => {
    for (let i = 1; i < corners.length - 1; i++)
      for (const k of [0, i, i + 1]) {
        spots.push(...corners[k])
        facing.push(...normal)
        paints.push(tones[k].r, tones[k].g, tones[k].b)
      }
  }
  const blade = ([x, y, z]: P, tall: number, wide: number, a: string, b: string) => {
    const lean = between(-0.5, 0.5) * tall,
      deep = between(-0.3, 0.3) * tall,
      [low, high] = [mix(a, b, 0.1 + 0.3 * roll()), mix(a, b, 0.65 + 0.5 * roll())]
    const half = low.clone().lerp(high, 0.5)
    leaf([[x - wide, y - 0.05, z], [x + wide, y - 0.05, z], [x + 0.7 * wide + 0.3 * lean, y + 0.55 * tall, z + 0.3 * deep], [x + lean, y + tall, z + deep], [x - 0.7 * wide + 0.3 * lean, y + 0.55 * tall, z + 0.3 * deep]], [low, low, half, high, half])
  }

  // Things nearby look large beside a hatchling.
  const near = 1 + 0.75 * young
  // How much smaller something looks at a distance.
  const far = (z: number) => 1 / (1 + Math.max(0, -z) * 0.11)
  // Flat where the dragon stands, uneven farther out.
  const clear = (x: number, z: number) => smooth(0.75, 1.6, Math.hypot(x / 3.4, (z + 0.2) / 2.4))
  const wild = [0.42, 0.4, 0.5, 0.36, 0.2][element]
  const crack = (x: number, z: number) => Math.abs(crest(0.42 * x + 3, 0.62 * z, 3) - 0.56)
  const land = (x: number, z: number) => {
    const c = clear(x, z)
    let y = -0.022 + c * wild * (fbm(0.55 * x + 9, 0.75 * z, 4) - 0.42) + 0.02 * smooth(-7, edge, z) * 14 * fbm(0.4 * x, 2, 2) * +(element !== 4)
    if (element === 1) y -= 0.3 * smooth(0.055, 0.012, crack(x, z)) * smooth(0.55, 0.9, Math.hypot(x / 3.4, (z + 0.2) / 2.4))
    if (element === 4) y -= 0.16 * smooth(-2.6, -5, z)
    if (element === 2) y += c * 0.03 * Math.sin(9 * z + 5 * fbm(0.7 * x, 0.7 * z))
    return y
  }
  const [low, high] = [['#2f7a3c', '#93cc5c'], ['#1f1419', '#5a3432'], ['#a9c9ec', '#ffffff'], ['#3d2f68', '#8d7cc0'], ['#cda56c', '#f6dfae']][element]
  sheet('soft', [-7.5, 7.5], [6.8, edge], 170, 150, land, (x, y, z) => {
    const c = mix(low, high, 1.5 * fbm(0.8 * x, 1.1 * z, 5) - 0.25 + 0.5 * (y + 0.02))
    if (element === 1) c.lerp(color('#ff6a1e'), 0.75 * smooth(0.075, 0.03, crack(x, z)) * clear(x, z))
    if (element === 4) c.lerp(color('#8c6f52'), 0.6 * smooth(-1.9, -3.2, z + 0.5 * fbm(x, 1, 2)))
    if (element === 3) c.multiplyScalar(0.72 + 0.5 * smooth(0.01, 0.07, crack(x, z)))
    return c
  })

  // Mountains, one range behind the other.
  const range = (z: number, tall: number, often: number, tone: Tone, base = 0, valley = 0.45) => {
    const from = 30 * roll()
    const shape = (x: number, q: number) => {
      const deep = (z - q) / 3.4,
        open = 1 - valley * Math.exp(-((x / 2.6) ** 2))
      // Its foot hangs down, so no sky shows between it and the ground.
      return base - 4 * smooth(0.04, 0, deep) + tall * open * Math.sin(Math.PI * Math.min(1, 0.08 + deep)) ** 0.8 * (0.25 + 1.05 * crest(from + often * x, 0.5 * often * q, 5) ** 1.6)
    }
    sheet('soft', [-8.5, 8.5], [z, z - 3.4], 210, 44, shape, tone)
  }
  const rock = (a: string, b: string): Tone => (x, y, z, up) => mix(a, b, 0.75 * fbm(2.2 * x + z, 3 * y, 3) + 0.45 * up - 0.12)
  const boulder = (x: number, z: number, r: number, a: string, b: string, cap?: string) =>
    lump('soft', [x, land(x, z) + 0.12 * r, z], [r * between(0.9, 1.35), r * between(0.55, 0.95), r], 0.62, (px, y, pz, up) => {
      const c = rock(a, b)(px, y, pz, up)
      return cap ? c.lerp(color(cap), smooth(0.35, 0.7, up)) : c
    }, 26, 1.5)
  // Large things stand to the sides, so the outline of the dragon stays free.
  const beside = (least: number, most: number) => (roll() < 0.5 ? -1 : 1) * between(least, most)
  const sides = (n: number, least: number, most: number, put: (x: number, i: number) => void) => {
    for (let i = 0; i < n; i++) put((i % 2 ? -1 : 1) * between(least, most), i)
  }
  const anywhere = (n: number, [z0, z1]: number[], put: (x: number, z: number) => void) => {
    for (let i = 0; i < n; i++) {
      const z = between(z0, z1)
      put(between(-5.4, 5.4), z)
    }
  }
  const cluster = (x: number, z: number, size: number, n: number, tone: (t: number, side: number) => T.Color, wide = 0.13) => {
    for (let i = 0; i < n; i++) {
      const a = (i * 6.28) / n + between(-0.5, 0.5),
        out = i ? between(0.35, 0.8) : 0.08
      const [px, pz] = [x + 0.34 * size * out * Math.cos(a), z + 0.34 * size * out * Math.sin(a)]
      shaft('gem', [px, land(px, pz) - 0.05, pz], wide * size * between(0.7, 1.15), size * (i ? between(0.4, 0.8) : 1), [0.55 * out * Math.sin(a), 6.28 * roll(), -0.6 * out * Math.cos(a)], 6, tone, between(0.18, 0.3), 0.92)
    }
  }

  let place: Omit<World, 'root'>
  if (element === 0) {
    place = { above: '#e6f7ff', under: '#9fcf7a', rim: '#ffe9ae', haze: '#cfeccb', glow: '#f6ffd9', dusk: '#2c6a52', pale: 0.6 }
    range(-13, 3.3, 0.36, (x, y, z, up) => mix('#4c9b86', '#a5d9a4', 0.5 * up + 0.5 * fbm(2 * x, 2 * y)), -0.1)
    range(-10.5, 1.7, 0.4, (x, y, z, up) => mix('#2f7d58', '#86c878', 0.55 * up + 0.5 * fbm(4 * x, 3 * z)), 0, 0.2)
    const tree = (x: number, z: number, size: number) => {
      const y = land(x, z),
        tint = roll()
      shaft('soft', [x, y - 0.1, z], 0.1 * size, 1.1 * size, [0, 0, between(-0.08, 0.08)], 8, (t) => mix('#4a3327', '#8a6244', t), 0, 0.6)
      const crown = tint < 0.3 ? ['#c4577f', '#ffc3d6'] : ['#1f6b3d', '#a8dc6a']
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4,
          r = i ? 0.42 * size : 0
        const at: P = [x + r * Math.cos(a), y + size * (1.35 + 0.34 * Math.sin(1.7 * i)), z + 0.7 * r * Math.sin(a)]
        lump('soft', at, [0.38 * size, 0.33 * size, 0.38 * size], 0.4, (px, py, pz, up) => mix(crown[0], crown[1], 0.1 + 0.3 * up), 16, 3)
        for (let k = 0; k < 170; k++) {
          const n = new T.Vector3(between(-1, 1), between(-0.75, 1), between(-0.4, 1)).normalize(),
            out = size * between(0.34, 0.44),
            c: P = [at[0] + n.x * out, at[1] + 0.88 * n.y * out, at[2] + n.z * out],
            long = 0.062 * size * between(0.7, 1.4),
            spun = 6.28 * roll(),
            [ux, uy] = [long * Math.cos(spun), long * Math.sin(spun)],
            shade = 0.45 + 0.4 * n.y + between(-0.2, 0.3)
          leaf([[c[0] - ux, c[1] - uy, c[2]], [c[0] + 0.45 * uy, c[1] - 0.45 * ux, c[2] + 0.02], [c[0] + ux, c[1] + uy, c[2]], [c[0] - 0.45 * uy, c[1] + 0.45 * ux, c[2] - 0.02]], [mix(crown[0], crown[1], shade - 0.15), mix(crown[0], crown[1], shade), mix(crown[0], crown[1], shade + 0.25), mix(crown[0], crown[1], shade)], [n.x, n.y, n.z])
        }
      }
    }
    sides(6, 2.9, 4.8, (x, i) => tree(x, -3.6 - 1.1 * i, (1.65 - 0.14 * i) * between(0.85, 1.15)))
    for (let i = 0; i < 9; i++) tree(beside(0.6, 5), -10.4, between(0.42, 0.6))
    sides(5, 2.3, 4.2, (x) => boulder(x, between(-4, 1.6), 0.36 * between(0.6, 1.2), '#56645c', '#b6c0a6', '#6fae52'))
    anywhere(17000, [6.4, edge + 1], (x, z) => {
      const s = far(z) * near,
        thick = fbm(0.9 * x, 0.9 * z, 3)
      if (thick < 0.36) return
      const open = 0.35 + 0.65 * clear(x, z)
      blade([x, land(x, z), z], (0.1 + 0.34 * thick * roll()) * s * open, 0.017 * s, '#23703a', '#c2ea6c')
    })
    const flower = (x: number, z: number, s: number) => {
      const y = land(x, z),
        tall = between(0.22, 0.42) * s,
        tint = ['#ff8fb4', '#ffffff', '#ffd75e', '#b99bff'][Math.floor(4 * roll())]
      blade([x, y, z], tall, 0.012 * s, '#2d7d3c', '#7fc25a')
      const size = 0.066 * s * between(0.8, 1.3),
        spinning = 6 * roll(),
        c: P = [x, y + tall, z + 0.02]
      for (let i = 0; i < 6; i++) {
        const a = spinning + i * 1.047,
          reach = (b: number, r: number): P => [c[0] + Math.cos(b) * r * size, c[1] + Math.sin(b) * r * size * 0.8, c[2] + 0.02 * s + 0.4 * Math.sin(b) * r * size * -0.4]
        leaf([c, reach(a - 0.42, 0.75), reach(a, 1.1), reach(a + 0.42, 0.75)], [mix(tint, '#7a3a5a', 0.25), color(tint), mix(tint, '#ffffff', 0.4), color(tint)], [-0.1, 0.62, 0.78])
      }
      lump('soft', [c[0], c[1], c[2] + 0.03 * s], [0.34 * size, 0.34 * size, 0.3 * size], 0, () => color('#ffcf4a'), 8)
    }
    anywhere(260, [5.4, -9], (x, z) => {
      if (Math.abs(x) < 2.6 && z > -1.6 && z < 1.2) return
      flower(x, z, 1.15 * far(z) * near)
    })
    sides(4, 2.2, 3.9, (x) => {
      const z = between(0.6, 3),
        s = near * between(0.3, 0.5),
        y = land(x, z)
      shaft('soft', [x, y - 0.03, z], 0.13 * s, 0.6 * s, [0, 0, between(-0.12, 0.12)], 10, (t) => mix('#d9cbb0', '#fff8e8', t), 0, 0.8)
      lump('soft', [x, y + 0.6 * s, z], [0.42 * s, 0.3 * s, 0.42 * s], 0, (px, py, pz) => (noise(22 * px / s, 22 * (py + pz) / s) > 0.72 ? color('#fff4e2') : mix('#a8283c', '#f2604f', (py - y) / s - 0.2)), 20)
    })
  } else if (element === 1) {
    place = { above: '#ffc79a', under: '#ff7a35', rim: '#ff9a4d', haze: '#f0925c', glow: '#ffc983', dusk: '#3a1420', pale: 0.42 }
    // Lava fills whatever sinks below it.
    sheet('glow', [-7.5, 7.5], [6.8, edge], 120, 110, () => -0.17, (x, _, z) => mix('#ff4a10', '#ffe27a', 1.7 * fbm(1.6 * x, 2.4 * z, 4) - 0.45))
    const cone = (cx: number, z: number, tall: number, wide: number) => {
      const from = 50 * roll()
      const shape = (x: number, q: number) => {
        const r = Math.hypot(x - cx, 0.9 * (q - z)) / wide,
          a = Math.atan2(q - z, x - cx)
        return -0.1 + tall * Math.min(0.92 - 0.6 * Math.max(0, 0.13 - r), (1 - Math.min(1, r)) ** 1.35 * 1.16) * (0.9 + 0.3 * crest(from + 2 * a, 1.5 * r, 4))
      }
      sheet('soft', [cx - 1.15 * wide, cx + 1.15 * wide], [z + wide, z - 0.4 * wide], 110, 80, shape, (x, y, q, up) => {
        const r = Math.hypot(x - cx, 0.9 * (q - z)) / wide,
          a = Math.atan2(q - z, x - cx)
        const c = mix('#2b151d', '#8d4a40', 0.6 * fbm(3 * x, 3 * y) + 0.45 * up)
        // Streams run down from the mouth.
        const stream = Math.abs(crest(from + 1.3 * a + 0.12 * Math.sin(9 * r), 0.7 * r, 2) - 0.72)
        return c.lerp(mix('#ff4a12', '#ffdf80', 1 - 1.6 * r), smooth(0.08, 0.03, stream) * smooth(0.95, 0.35, r)).lerp(color('#ffd070'), smooth(0.13, 0.08, r))
      })
    }
    range(-13.2, 2.8, 0.5, rock('#6a2c35', '#c8644a'), -0.1, 0.7)
    cone(-3.1 + between(-0.4, 0.4), -10.5, 3.1, 2.5)
    cone(3.5 + between(-0.4, 0.4), -9.7, 2.3, 2)
    range(-8.6, 1.1, 0.6, rock('#24131b', '#6a3535'), 0, 0.3)
    const basalt = (t: number, side: number) => mix('#1a1116', side % 2 ? '#6d4a49' : '#4d3135', 0.25 + 0.55 * t)
    sides(6, 2.7, 4.6, (x, i) => {
      const z = -1.4 - 1.25 * i + between(-0.3, 0.3),
        s = 1.25 * far(z) * between(0.8, 1.2)
      for (let row = -2; row <= 2; row++)
        for (let k = -2; k <= 2; k++) {
          const off = Math.hypot(row, k)
          if (off > 2.4) continue
          const [px, pz] = [x + 0.29 * s * (k + (row & 1) / 2), z + 0.25 * s * row]
          shaft('cut', [px, land(px, pz) - 0.2, pz], 0.165 * s, s * Math.max(0.25, 1.7 - 0.5 * off + between(-0.3, 0.3)), [0, 0.52, 0], 6, basalt, 0, 1)
        }
    })
    sides(9, 2.2, 4.4, (x) => boulder(x, between(-3, 3.4), 0.3 * near * between(0.5, 1.2), '#1d1218', '#7a4a45'))
    anywhere(170, [5.6, -8], (x, z) => {
      if (Math.abs(x) < 2.4 && Math.abs(z) < 1.3) return
      const s = far(z) * near * between(0.04, 0.13)
      lump('cut', [x, land(x, z) + 0.2 * s, z], [s, 0.7 * s, s], 0.7, rock('#1d1218', '#7d4c47'), 7)
    })
    // A few charred, still glowing shoots.
    anywhere(420, [5, -6], (x, z) => {
      if (crack(x, z) < 0.06 || fbm(x, z, 2) < 0.52) return
      blade([x, land(x, z), z], 0.26 * far(z) * near * between(0.5, 1.2) * (0.3 + 0.7 * clear(x, z)), 0.013 * near, '#3a1a1a', '#ff8a3a')
    })
  } else if (element === 2) {
    place = { above: '#e3f1ff', under: '#b5d3f5', rim: '#c8e6ff', haze: '#d6ebfb', glow: '#bcdcff', dusk: '#254b8a', pale: 0.58 }
    const peak: Tone = (x, y, z, up) => mix('#4d78b8', '#9cc3ea', 0.6 * fbm(3 * x, 3 * y)).lerp(color('#ffffff'), smooth(0.42, 0.62, up + 0.3 * (fbm(5 * x, 5 * z) - 0.5)))
    range(-13, 4.2, 0.46, peak, -0.1)
    range(-9.6, 2.2, 0.55, peak, 0, 0.5)
    const pine = (x: number, z: number, size: number) => {
      const y = land(x, z)
      shaft('soft', [x, y - 0.1, z], 0.07 * size, 0.6 * size, [0, 0, 0], 7, (t) => mix('#6d5a62', '#8d747a', t), 0, 0.8)
      for (let i = 0; i < 6; i++) {
        const t = i / 5,
          r = size * (0.52 - 0.42 * t),
          g = new T.ConeGeometry(r, 0.5 * size, 22, 3),
          p = g.attributes.position,
          off = 30 * roll()
        for (let k = 0; k < p.count; k++) {
          const [px, py, pz] = [p.getX(k), p.getY(k), p.getZ(k)],
            a = Math.atan2(pz, px),
            s = 1 + 0.42 * (noise(off + 3.2 * Math.cos(a) + 4, off + 3.2 * Math.sin(a) + 4) - 0.5) * 2
          p.setXYZ(k, px * s, py - 0.24 * Math.hypot(px, pz) * s, pz * s)
        }
        g.applyMatrix4(rigid([x, y + size * (0.55 + 0.29 * i), z], 1))
        g.computeVertexNormals()
        add('soft', g, (px, py, pz, up) => mix('#1d4a5c', '#3f8390', fbm(9 * px, 9 * py)).lerp(color('#f6fcff'), smooth(0.44, 0.62, up + 0.55 * (fbm(6 * px, 6 * pz + py, 3) - 0.5))))
      }
    }
    sides(9, 2.9, 5, (x, i) => pine(x, -3.2 - 0.75 * i, (1.35 - 0.075 * i) * between(0.8, 1.15)))
    const ice = (t: number, side: number) => mix(side % 3 ? '#2f7fd6' : '#63b4f2', '#dff6ff', 0.05 + 0.8 * t + (side % 2 ? 0.12 : 0))
    sides(6, 2.4, 4, (x, i) => cluster(x, i < 2 ? between(1.6, 3) : between(-3.4, 0.4), (i < 2 ? 0.75 * near : 1.35) * between(0.75, 1.15), 7, ice))
    sides(7, 2.4, 4.4, (x) => boulder(x, between(-4, 3), 0.34 * between(0.7, 1.3), '#51719f', '#a9c6e6', '#ffffff'))
    anywhere(120, [5.6, -8], (x, z) => {
      if (Math.abs(x) < 2.5 && Math.abs(z) < 1.4) return
      const s = far(z) * near * between(0.05, 0.16)
      lump('soft', [x, land(x, z) - 0.1 * s, z], [1.5 * s, 0.7 * s, s], 0.3, (px, y, pz, up) => mix('#a9c9ec', '#ffffff', 0.5 + 0.5 * up), 12)
    })
    anywhere(240, [5, -4], (x, z) => fbm(x, z, 2) > 0.55 && blade([x, land(x, z), z], 0.24 * far(z) * near * between(0.6, 1.2) * (0.25 + 0.75 * clear(x, z)), 0.011 * near, '#7a93b8', '#e8f6ff'))
  } else if (element === 3) {
    place = { above: '#d9ccff', under: '#8a6fd6', rim: '#8feaff', haze: '#8b74cf', glow: '#c9f0ff', dusk: '#241650', pale: 0.6 }
    range(-13, 3, 0.6, rock('#33256b', '#8b78cc'), 0)
    // A sea of cloud lies between the heights.
    for (let i = 0; i < 46; i++) {
      const z = between(-12.4, -8.4),
        s = between(0.5, 1.15)
      lump('soft', [between(-6, 6), 0.35 - 0.02 * z * between(0.4, 1.2), z], [1.25 * s, 0.6 * s, 0.7 * s], 0.5, (x, y, _, up) => mix('#7a66c4', '#f0e6ff', 0.45 + 0.5 * up + 0.4 * (fbm(3 * x, 3 * y) - 0.5)), 22, 2)
    }
    const spire = (x: number, z: number, s: number) => {
      let y = land(x, z) - 0.3
      for (let i = 0; i < 6; i++) {
        const r = s * (0.44 - 0.045 * i) * between(0.8, 1.2)
        lump('soft', [x + between(-0.07, 0.07) * s, y + 0.3 * s, z], [r, 0.42 * s, r], 0.5, rock('#2c2057', '#8f7fc6'), 20, 1.8)
        y += 0.52 * s
      }
    }
    sides(5, 3.1, 4.7, (x, i) => spire(x, -2.8 - 1.2 * i, (1.1 - 0.08 * i) * between(0.75, 1.1)))
    // Rocks hang in the charged air.
    sides(6, 2.4, 4, (x, i) => {
      const s = between(0.16, 0.34),
        y = between(2.6, 4.6)
      lump('soft', [x, y, -3 - i], [s * 1.5, s * 0.6, s * 1.2], 0.6, rock('#33256b', '#9d8bd4'), 18)
      lump('soft', [x, y - 0.4 * s, -3 - i], [s * 0.9, s * 1.05, s * 0.8], 0.7, rock('#241a4c', '#6a58ab'), 18)
    })
    const charged = (t: number, side: number) => mix(side % 3 ? '#5b36c4' : '#8a5cf0', '#a4f6ff', 0.1 + 0.9 * Math.max(0, t) ** 1.4 + (side % 2 ? 0.08 : 0))
    sides(7, 2.3, 4, (x, i) => cluster(x, i < 2 ? between(1.5, 3) : between(-3.6, 0.6), (i < 2 ? 0.7 * near : 1.2) * between(0.7, 1.2), 7, charged, 0.12))
    sides(8, 2.3, 4.4, (x) => boulder(x, between(-4, 3.2), 0.32 * near * between(0.5, 1.2), '#2a1f54', '#8878bd'))
    anywhere(170, [5.6, -8], (x, z) => {
      if (Math.abs(x) < 2.4 && Math.abs(z) < 1.3) return
      const s = far(z) * near * between(0.04, 0.12)
      lump('cut', [x, land(x, z) + 0.2 * s, z], [s, 0.6 * s, s], 0.7, rock('#2c2057', '#9484cb'), 7)
    })
    anywhere(700, [5, -6], (x, z) => fbm(x + 4, z, 2) > 0.52 && blade([x, land(x, z), z], 0.24 * far(z) * near * between(0.5, 1.2) * (0.3 + 0.7 * clear(x, z)), 0.012 * near, '#3c2a78', '#8fe6f0'))
  } else {
    place = { above: '#e4fbff', under: '#e6cf9e', rim: '#ffe2c0', haze: '#bfeee6', glow: '#e6fff4', dusk: '#0f5f80', pale: 0.6 }
    const swell = (x: number, z: number) => {
      const s = far(z + 3)
      return -0.13 + smooth(-3, -5, z) * (0.05 + 0.3 * s * crest(0.32 * x, 1.25 * z / (0.5 + 0.5 * s) + 0.35 * Math.sin(0.8 * x), 3) ** 3)
    }
    sheet('soft', [-7.5, 7.5], [-2.2, edge], 260, 220, swell, (x, y, z) => {
      const deep = smooth(-2.6, -8, z),
        c = mix('#7fe3d2', '#0f7ea6', deep + 0.35 * (fbm(1.2 * x, 3 * z) - 0.5))
      const foam = smooth(0.1, 0.17, y + 0.14 * (fbm(6 * x, 9 * z, 3) - 0.5) + 0.02 * deep) + smooth(0.16, 0.05, Math.abs(z + 3.15 + 0.7 * (fbm(1.1 * x, 3, 3) - 0.5)) - 0.05 * fbm(9 * x, 9 * z))
      return c.lerp(color('#ffffff'), Math.min(1, 0.95 * foam))
    })
    range(-13.2, 2, 0.42, (x, y, z, up) => mix('#3f8f9e', '#9fd6bd', 0.5 * up + 0.5 * fbm(2 * x, 2 * y)), -0.2, 0.75)
    const stack = (x: number, z: number, s: number) => {
      for (let i = 0; i < 5; i++) {
        const r = s * (0.5 - 0.05 * i) * between(0.85, 1.15)
        lump('soft', [x + between(-0.06, 0.06) * s, -0.3 + 0.42 * s * i, z], [r, 0.36 * s, r], 0.45, (px, y, pz, up) => mix('#6d5a58', '#d9b58e', 0.65 * fbm(1.5 * px, 9 * y) + 0.3 * up).lerp(color('#66a758'), i > 3 ? smooth(0.3, 0.7, up) : 0), 22, 2)
      }
    }
    sides(5, 2.7, 4.8, (x, i) => stack(x, -5 - 1.2 * i, (1.35 - 0.13 * i) * between(0.8, 1.15)))
    const coral = (x: number, z: number, s: number, a: string, b: string) => {
      const grow = (at: P, r: number, tall: number, tilt: number, spun: number, left: number) => {
        shaft('soft', at, r, tall, [0, spun, tilt], 8, (t) => mix(a, b, 0.2 + 0.25 * (3 - left) + 0.3 * t), 0.12, 0.8)
        if (!left) return
        const top = new T.Vector3(0, tall * 0.86, 0).applyEuler(new T.Euler(0, spun, tilt))
        for (const way of [-1, 1]) grow([at[0] + top.x, at[1] + top.y, at[2] + top.z], 0.72 * r, 0.78 * tall, tilt * 0.6 + way * between(0.3, 0.65), spun + between(-0.7, 0.7), left - 1)
      }
      for (let i = 0; i < 3; i++) grow([x + between(-0.1, 0.1) * s, land(x, z) - 0.05, z + between(-0.1, 0.1) * s], 0.075 * s, 0.4 * s, between(-0.5, 0.5), between(-0.5, 0.5), 3)
    }
    sides(6, 2.5, 4, (x, i) => coral(x, i < 2 ? between(1.4, 2.8) : between(-2.2, 0.6), (i < 2 ? 0.75 * near : 1.1) * between(0.8, 1.15), ...((i % 3 ? ['#c93f5e', '#ffb39a'] : ['#7a4fc0', '#e8bdff']) as [string, string])))
    sides(8, 2.3, 4.4, (x) => boulder(x, between(-2.6, 3.2), 0.3 * between(0.6, 1.3), '#5f5658', '#cdb096', '#7fb27a'))
    anywhere(200, [5.6, -2.6], (x, z) => {
      if (Math.abs(x) < 2.4 && Math.abs(z) < 1.3) return
      const s = near * between(0.03, 0.085),
        tint = ['#ffffff', '#f7c7b4', '#b98e6e', '#8fa7a6'][Math.floor(4 * roll())]
      lump('soft', [x, land(x, z) + 0.25 * s, z], [1.3 * s, 0.7 * s, s], 0.25, () => color(tint), 9)
    })
    // Starfish and shells.
    sides(6, 1.9, 3.7, (x) => {
      const z = between(1.3, 4),
        s = 0.17 * near * between(0.8, 1.2),
        y = land(x, z) + 0.03,
        spun = 6 * roll(),
        warm = roll() < 0.6
      for (let i = 0; i < 5; i++) {
        const a = spun + i * 1.2566
        lump('soft', [x + 0.55 * s * Math.cos(a), y, z + 0.55 * s * Math.sin(a)], [0.36 * s, 0.24 * s, 0.36 * s], 0.1, () => color(warm ? '#ff8a5c' : '#d86aa0'), 10)
        lump('soft', [x + 0.95 * s * Math.cos(a), y - 0.01, z + 0.95 * s * Math.sin(a)], [0.25 * s, 0.18 * s, 0.25 * s], 0.1, () => color(warm ? '#ffa676' : '#f08ab8'), 10)
      }
      lump('soft', [x, y, z], [0.42 * s, 0.3 * s, 0.42 * s], 0.1, () => color(warm ? '#ff9a68' : '#e47aae'), 10)
    })
    sides(260, 2.5, 4.6, (x) => {
      const z = between(-2.2, 2.6)
      if (fbm(1.6 * x, 1.6 * z, 2) > 0.52) blade([x, land(x, z), z], 0.5 * near * between(0.4, 1), 0.013 * near, '#4f7f4c', '#d3dd86')
    })
  }

  if (spots.length) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(spots, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(facing, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(paints, 3))
    parts.soft.push(g)
  }
  const root = new T.Group()
  for (const kind of Object.keys(parts) as Kind[]) {
    if (!parts[kind].length) continue
    const mesh = new T.Mesh(mergeGeometries(parts[kind]), finish()[kind])
    parts[kind].forEach((g) => g.dispose())
    mesh.castShadow = mesh.receiveShadow = kind !== 'glow'
    root.add(mesh)
  }
  const behind = new T.Mesh(new T.PlaneGeometry(), finish().air)
  behind.frustumCulled = false
  root.add(behind)
  return { root, ...place }
}
