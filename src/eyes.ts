import { jawGrowth } from './mature.ts'
import * as T from 'three'
import { maturity, random, type DNA } from './dna.ts'
import type { Style } from './dragon.ts'
import { type Materials } from './mesh.ts'

const { sin, cos, PI, abs } = Math
const smooth = T.MathUtils.smoothstep

// All eyes share a material. The local coordinates of the cornea stay fixed
// under the highlights, while the pigment and pupil follow the gaze.
export function cornea() {
  const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    const varying = 'varying vec2 lens; varying vec3 aim;\n'
    shader.vertexShader =
      varying +
      'attribute vec3 look;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n lens=uv;aim=look;',
      )
    shader.fragmentShader =
      varying +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 p=lens-aim.xy;
      float age=aim.z;
      p.y*=1.-.29*age;
      float r=length(p), phi=atan(p.y,p.x+.00001);
      float pupil=length(p/vec2(.473-.317*age,.535+.059*age));
      float ray=phi*41.+2.6*sin(phi*12.+r*4.);
      float lines=.13*sin(ray)+.09*sin(ray*2.7+r*6.)+.076*cos(phi*113.-3.*r);
      float light=clamp(.45-.78*lens.y,.062,1.15)+age*.108;
      vec3 pigment=diffuseColor.rgb*(.85+lines+.19*sin(r*16.)+.084*sin(phi*27.+r*21.))*light;
      pigment+=vec3(.29,.135,.039)*exp(-abs(pupil-1.)*6.)*light;
      vec3 dark=vec3(.004,.003,.006);
      pigment*=1.-.73*smoothstep(.57,1.,length(lens*vec2(1.,1.09)));
      vec3 eye=mix(dark,pigment,smoothstep(.96,1.036,pupil)*(1.-smoothstep(.78,.99,r)));
      // Skylight, softbox, and two pin reflections on the wet surface.
      vec2 box=(lens-vec2(-.1,.46)+vec2(.0,lens.x*lens.x*.31))/vec2(.56,.19);
      eye+=vec3(.42,.58,.83)*((.33-.223*age)*exp(-dot(box,box))+.04*smoothstep(.02,.76,lens.y));
      eye+=vec3(1.,.95,.86)*(1.-smoothstep(.088,.117,length(lens-vec2(-.312,.32))));
      eye+=vec3(.88,.91,1.)*(1.-smoothstep(.029,.05,length(lens-vec2(-.09,.423))));
      eye+=vec3(.81,.69,.57)*.46*(1.-smoothstep(.016,.04,length(lens-vec2(.35,-.46))));
      diffuseColor.rgb=eye;
    `,
      )
  }
  return mat
}

export function expression(d: DNA) {
  const rng = random(d.seed + 3761),
    age = maturity(d)
  const curious = d.face === 0,
    proud = d.face === 1
  const period = (curious ? 3.35 : proud ? 5.13 : 4.22) + rng() * 0.54 + age * 0.78
  const speed = 0.93 + 0.26 * rng() + age * 0.16
  const tilt = (proud ? 0.032 : curious ? -0.052 : 0.074) * (1 - 0.69 * age)
  const glance = (0.119 + rng() * 0.074) * (1 - 0.42 * age)
  return (time: number) => {
    const phase = time % period
    const blink = (t: number) =>
      smooth(t, -0.088 * speed, 0) * (1 - smooth(t, 0.023 * speed, 0.171 * speed))
    const closed = Math.max(blink(phase - 2.2), curious ? blink(phase - 2.52) * 0.8 : 0)
    const look = smooth(phase, 0.68, 0.81) - smooth(phase, 1.79, 2.02)
    const back = smooth(phase, 2.62, 2.8) - smooth(phase, period - 0.54, period - 0.11)
    return {
      closed,
      roll: tilt * look,
      x: glance * (look - 0.6 * back),
      y: (curious ? 0.114 : 0.064) * look - 0.047 * back,
    }
  }
}

// Use the very same slanted frame for the bony socket and the cornea.
function eyeFrame(d: DNA) {
  const age = maturity(d),
    brow = d.face === 1 ? 0.102 : d.face === 2 ? -0.019 : 0.012
  const adult = jawGrowth(d)
  const width = 0.269 - 0.033 * age - 0.063 * adult,
    height = 0.273 - 0.109 * age - 0.029 * adult

  const slope = d.face === 0 || d.face === 3 ? 0.062 : 0
  const matrix = new T.Matrix4().set(
    0.684 * width,
    0,
    -0.729,
    -0.68 + 0.018 * adult,
    0.067 * age + brow * 0.212 * (1 - age),
    height,
    0,
    0.083 + 0.012 * age,
    0.729 * width,
    -slope * 0.45,
    0.684,
    0.644 + slope * 0.58 + 0.017 * adult,
    0,
    0,
    0,
    1,
  )
  return { age, brow, matrix }
}

export function sockets(g: T.BufferGeometry, d: DNA) {
  const { matrix, age } = eyeFrame(d)
  const inverse = matrix.clone().invert(),
    p = new T.Vector3()
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const side = Math.sign(pos.getZ(i))
    p.fromBufferAttribute(pos, i)
    p.z = abs(p.z)
    p.applyMatrix4(inverse)
    if (p.z < -0.36) continue
    const r = Math.hypot(p.x, p.y)
    if (r > 2.25) continue
    const brow = smooth(p.y, 0, 1.17)
    const ridge = (0.029 + 0.081 * age) * brow
    const target = -0.082 + (0.095 + ridge) * smooth(r, 0.75, 1.26) - 0.052 * Math.max(0, r - 1.35)
    const weight = (1 - smooth(r, 1.19, 2.24)) * smooth(p.z, -0.36, -0.13)
    p.z += (target - p.z) * weight
    p.applyMatrix4(matrix)
    pos.setXYZ(i, p.x, p.y, side * p.z)
  }
  g.computeVertexNormals()
}

// Two continuous eyelids sweep over the fixed lens. Each strip starts at
// the wet edge, rounds over the orbital rim and sinks back into the skull.
export function eyes(head: T.Group, d: DNA, c: Style, m: Materials, preview: boolean) {
  const { age, brow, matrix } = eyeFrame(d)
  const point = new T.Vector3()
  const cols = preview ? 16 : 36,
    rows = preview ? 8 : 16
  const pos: number[] = [],
    idx: number[] = [],
    uv: number[] = [],
    rgb: number[] = [],
    aim: number[] = []
  const lidColor: number[] = [],
    lidIdx: number[] = []
  const skin = [c.black, c.ink, c.skin, c.skin, c.skin, c.skin, c.skin, c.skin, c.skin]
  const coords: [number, number, number, number][] = []
  const pigment = c.iris.clone()
  if (d.echo === undefined && (d.element === 3 || d.element === 1))
    pigment.lerp(d.element === 3 ? new T.Color(0xcb48ff) : new T.Color(0xff5309), jawGrowth(d))
  const lens = (s: number, u: number, v: number, distance: number) => {
    point.set(u, v, distance).applyMatrix4(matrix)
    point.z *= s
    return point.toArray()
  }
  const depth = (x: number, y: number) => (0.096 - 0.073 * (x * x + y * y)) * (1 - 0.39 * age)
  const index = (a: number, n: number, list: number[]) =>
    list.push(a - n - 1, a - n, a, a - n - 1, a, a - 1)
  for (const s of [-1, 1]) {
    for (let i = 0; i <= cols; i++) {
      const u = -cos((PI * i) / cols),
        arc = sin((PI * i) / cols)
      const h = arc * (1 - 0.31 * age * abs(u))
      for (let j = 0; j <= rows; j++) {
        const v = h * ((2 * j) / rows - 1)
        if (i * j) index(pos.length / 3, rows + 1, idx)
        pos.push(...lens(s, u, v, depth(u, v)))
        uv.push(u, v)
        aim.push(0, 0, age)
        rgb.push(pigment.r, pigment.g, pigment.b)
      }
      for (const sign of [1, -1]) {
        const palette =
          sign > 0 ? skin : [c.ink, c.ink, c.skin, c.skin, c.skin, c.skin, c.skin, c.skin, c.skin]
        for (let j = 0; j < skin.length; j++) {
          if (i * j) index(coords.length, 2 * skin.length, lidIdx)
          coords.push([s, u, sign * h, j])
          const col = palette[j]
            .clone()
            .multiplyScalar([0.37, 0.45, 0.62, 0.73, 0.825, 1, 0.96, 0.91, 0.86][j])
          lidColor.push(col.r, col.g, col.b)
        }
      }
    }
  }
  const lensGeo = new T.BufferGeometry()
  const look = new T.Float32BufferAttribute(aim, 3)
  lensGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  lensGeo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  lensGeo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  lensGeo.setAttribute('look', look)
  lensGeo.setIndex(idx)
  const lidGeo = new T.BufferGeometry()
  const lids = new T.Float32BufferAttribute(new Float32Array(coords.length * 3), 3)
  lidGeo.setAttribute('position', lids)
  lidGeo.setAttribute('color', new T.Float32BufferAttribute(lidColor, 3))
  lidGeo.setIndex(lidIdx)
  const rim = new T.Mesh(
    lidGeo,
    jawGrowth(d) ? m.armor : d.body === 10 || d.body === 12 ? m.nap : m.satin,
  )
  rim.receiveShadow = true
  rim.name = 'Eyelids'
  head.add(new T.Mesh(lensGeo, m.cornea), rim)
  let prev = -1,
    lastX = Infinity,
    lastY = Infinity
  const radial = [0, 0.04, 0.077, 0.137, 0.21, 0.31, 0.44, 0.62, 0.82]
  const relief = [0.011, 0.019, 0.022, 0.023, 0.022, 0.019, 0.011, -0.018, -0.115]
  return ({ closed, x, y }: ReturnType<ReturnType<typeof expression>>) => {
    if (x !== lastX || y !== lastY) {
      lastX = x
      lastY = y
      for (let i = 0; i < look.count; i++)
        look.setXY(i, -0.115 + (i < look.count / 2 ? -x : x), y + 0.026)
      look.needsUpdate = true
    }
    if (prev === closed) return
    prev = closed
    for (let i = 0; i < coords.length; i++) {
      const [s, u, v, j] = coords[i]
      const upper = i % (skin.length * 2) < skin.length
      const rest = upper
        ? 0.927 - brow - 0.106 * age + (0.041 * u - 0.142 * u * u) * (1 - age)
        : 0.906 - 0.102 * age - (0.118 * u * u + 0.037 * u) * (1 - age)
      const fold = closed * (1 - (j / 8) ** 1.85)
      const r = radial[j]
      const px = u * (1 + r)
      const py = v * ((rest + r) * (1 - fold) + (upper ? -0.23 : 0.205) * fold)
      const ridge = 0.91 + abs(v) * (upper ? 0.23 + 1.62 * age : -0.19)
      const z =
        depth(px, py) + relief[j] * ridge + 0.02 * r * (1 - fold) + closed * 0.044 * smooth(j, 4, 7)
      lids.setXYZ(i, ...lens(s, px, py, z))
    }
    lids.needsUpdate = true
    lidGeo.computeVertexNormals()
  }
}
