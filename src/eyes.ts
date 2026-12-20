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
    const varying = 'varying vec2 lens; varying vec3 aim; varying vec2 parallax;\n'
    shader.vertexShader =
      varying +
      'attribute vec3 look;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        lens=uv;
        aim=look;
        // Project the viewing direction onto each eye's local axes.
        vec3 horizontal=normalize(mat3(modelViewMatrix)*vec3(.684,0.,.729*sign(position.z)));
        parallax=vec2(horizontal.z,normalize(modelViewMatrix[1].xyz).z);
        `,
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
      float pupil=length(p/vec2(.439-.234*age,.516+.042*age));
      float ray=phi*41.+2.6*sin(phi*12.+r*4.);
      float lines=.11*sin(ray)+.095*sin(ray*2.7+r*6.)+.076*cos(phi*113.-3.*r)+.076*sin(135.*r+3.*sin(phi*31.)+sin(67.*phi));
      // Short, irregular spokes catch light at the inner edge of the iris.
      float flare=sin(phi*97.+3.*sin(phi*17.)+r*12.);
      lines+=.157*flare*sin(56.*phi+4.*r)+.069*sin(141.*phi+flare*4.-r*18.);
      float light=clamp(.364-1.02*lens.y,.063,1.298)+age*.222;
      light*=1.-.38*(1.-age)*smoothstep(.0,.43,lens.y);
      vec3 pigment=diffuseColor.rgb*(.86+lines+.13*sin(r*16.)+.084*sin(phi*27.+r*21.))*light;
      pigment+=mix(diffuseColor.rgb,vec3(.72,.42,.19),.16)*exp(-abs(pupil-1.12)*7.)*.42*light;
      pigment+=sqrt(diffuseColor.rgb)*vec3(.23,.2,.095)*exp(-abs(r-.684)*10.)*light;
      pigment*=1.-.52*smoothstep(.47,.868,r)*smoothstep(-.46,.3,lens.y);
      // Cast the brow across the upper iris, leaving a bright crescent below.
      pigment*=1.-age*.68*smoothstep(-.28,.59,lens.y+.26*lens.x*lens.x-.18*lens.x);
      vec3 dark=vec3(.003,.002,.004);
      // Warm, shaded inner canthus, seen only in the corner of the eye.
      dark+=vec3(.096,.043,.021)*smoothstep(.712,.994,-lens.x);
      pigment+=diffuseColor.rgb*.086*exp(-abs(r-.623)*8.);

      pigment*=1.-.56*smoothstep(.69,1.,length(lens*vec2(1.,1.09)));
      vec3 eye=mix(dark,pigment,smoothstep(.96,1.036,pupil)*(1.-smoothstep(.78,.99,r)));
      // Fixed studio windows move across the curved cornea as the view turns.
      // Keep the glints separate from the iris so a glance doesn't move them.
      vec2 q=lens-parallax*vec2(.28,.28);
      q.y+=.32*q.x*q.x+.196*age;
      vec2 pane=(q-vec2(-.14,.451))*vec2(2.21,6.5);
      float sky=exp(-dot(pane,pane)*1.25)*(1.-smoothstep(.8,1.17,length(pane)));
      float frame=(1.-.78*exp(-abs(pane.x+.29)*35.))*(1.-.52*exp(-abs(pane.y-.13)*29.));
      float bounce=exp(-abs(q.y+.57-.25*q.x*q.x)*20.)*(1.-smoothstep(.12,.63,abs(q.x)));
      float glint=length((q-vec2(-.284,.348))*vec2(.84,1.16));
      float reflection=(1.-smoothstep(.038,.098+.032*age,glint))+.104*exp(-glint*9.);
      reflection+=.68*(1.-smoothstep(.017,.045,length(q-vec2(-.171,.394))));
      float edge=length(lens*vec2(1.,1.055));
      float fresnel=smoothstep(.62,.98,edge);
      float meniscus=exp(-abs(edge-.854)*42.)*max(0.,-lens.y);
      eye*=1.-.33*(1.-age)*smoothstep(.36,.82,lens.y+.23*lens.x*lens.x);
      eye+=(1.-smoothstep(.77,1.,edge))*(vec3(.107,.132,.174)*sky*frame+vec3(.066,.042,.023)*bounce+
        vec3(1.,.95,.86)*reflection*(1.+.76*age)+vec3(.036,.047,.062)*smoothstep(.13,.78,q.y)*fresnel);
      eye+=age*diffuseColor.rgb*(.066+.184*exp(-abs(r-.496)*9.))*(1.-smoothstep(.38,.94,r))*smoothstep(.91,1.32,pupil);
      eye+=vec3(.27,.22,.16)*(meniscus+.44*exp(-45.*length(q-vec2(.414,-.5))));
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
  const ageFactor = jawGrowth(d),
    fierce = d.face === 2,
    wise = d.face === 3
  // Variations in tempo, strength and favored side are stable across reloads.
  const temperament = random(d.seed + 9281)
  const strength = 0.79 + 0.19 * temperament() + (d.element === 1 ? 0.07 : 0)
  const side = temperament() < 0.5 ? -1 : 1
  const tempo = 1 + ageFactor * ((temperament() - 0.5) * 0.23 + (curious ? 0.063 : proud ? -0.047 : 0))
  const attentive = temperament()
  const period = (curious ? 3.35 : proud ? 5.13 : 4.22) + rng() * 0.54 + age * 0.78
  const speed = 0.93 + 0.26 * rng() + age * 0.16
  const tilt = (proud ? 0.032 : curious ? -0.052 : 0.074) * (1 - 0.69 * age)
  const glance = (0.119 + rng() * 0.074) * (1 - 0.42 * age)
  return (time: number) => {
    const phase = (time * tempo) % period
    const blink = (t: number) =>
      smooth(t, -0.088 * speed, 0) * (1 - smooth(t, 0.023 * speed, 0.171 * speed))
    const closed = Math.max(blink(phase - 2.2), curious ? blink(phase - 2.52) * 0.8 : 0)
    const look = smooth(phase, 0.68, 0.81) - smooth(phase, 1.79, 2.02)
    const back = smooth(phase, 2.62, 2.8) - smooth(phase, period - 0.54, period - 0.11)
    // Gaze leads the gesture. A lifted muzzle anticipates a snarl, the
    // nostrils lead the bite and the lower lid tightens on the release.
    const beat = (a: number, b: number, c: number, d: number) =>
      smooth(phase, a, b) - smooth(phase, c, d)
    const focus = beat(0.73, 1.11, 1.55, 2.13) * ageFactor * strength
    const after = beat(2.63, 3.05, period - 0.75, period - 0.19) * ageFactor
    const breath = ageFactor * (0.5 - 0.5 * cos(time * 1.83))
    const snap = beat(0.93, 1.32, 1.51, 2.08) * ageFactor
    const squint = fierce ? 0.193 * focus : proud ? 0.21 * after : wise ? 0.22 * focus : 0.095 * after
    return {
      closed,
      squint,
      raise: (curious ? 0.18 : proud ? 0.159 : wise ? 0.083 : -0.022) * focus,
      asym:
        side * (focus * (proud ? 0.27 : curious ? 0.12 : 0.066) - after * (0.078 + 0.119 * attentive)),
      pitch:
        ageFactor * (fierce ? 0.028 : proud ? -0.079 : curious ? -0.038 : 0) +
        focus * (fierce ? -0.113 : proud ? 0.083 : curious ? -0.095 : 0.092) +
        after * (wise ? -0.126 : 0.046),
      yaw:
        side * (focus * (proud ? 0.202 : fierce ? 0.083 : 0.151) - after * (0.048 + 0.11 * attentive)),
      bite:
        breath * (fierce ? 0.22 : 0.106) +
        snap * strength * (fierce ? 0.79 : curious ? 0.58 : proud ? 0.24 : 0.37) +
        after * (wise ? 0.52 : 0.04),
      flare: breath * 0.32 + beat(0.57, 0.97, 1.38, 1.96) * ageFactor * 0.68,
      roll:
        tilt * look +
        side * (focus * (curious ? 0.19 : proud ? -0.094 : fierce ? 0.046 : 0.062) - after * 0.055),
      x: glance * (look - 0.6 * back) + side * (focus * 0.146 - after * 0.104),
      y:
        (curious ? 0.114 : 0.064) * look -
        0.047 * back +
        (proud ? -0.147 : curious ? 0.086 : 0) * focus,
    }
  }
}

// Use the very same slanted frame for the bony socket and the cornea.
function eyeFrame(d: DNA) {
  const age = maturity(d),
    brow = d.face === 1 ? 0.102 : d.face === 2 ? -0.019 : 0.012
  const adult = jawGrowth(d)
  const young = (d.body >= 10 ? 1 : 0.71) * (1 - age) ** 2
  const width =
      0.269 +
      young * (d.face === 1 ? 0.014 : 0.009) -
      0.033 * age -
      [0.092, 0.093, 0.094, 0.082][d.face] * adult,
    height =
      0.273 -
      young * (d.face === 0 ? 0.009 : 0.003) -
      0.119 * age -
      [0.041, 0.059, 0.042, 0.045][d.face] * adult

  const slope = d.face === 0 || d.face === 3 ? 0.062 : 0
  const matrix = new T.Matrix4().set(
    0.684 * width,
    0,
    -0.729,
    -0.68 + 0.049 * adult - (d.body >= 10 ? 0.026 * (1 - age) ** 3 : 0),
    young * [0.018, 0.032, 0.006, 0.024][d.face] +
      0.067 * age +
      adult * [-0.031, -0.014, -0.014, -0.019][d.face] +
      brow * 0.212 * (1 - age),
    height,
    0,
    0.083 + 0.012 * age + adult * 0.012 - (d.body >= 10 ? 0.039 * (1 - age) ** 3 : 0),
    0.729 * width,
    -slope * 0.45,
    0.684,
    0.644 + slope * 0.58 + 0.024 * adult - (d.body >= 10 ? 0.043 * (1 - age) ** 3 : 0),
    0,
    0,
    0,
    1,
  )
  // A taper at the corners is shared by the bony rim, lids and the lens.
  // The arch is high on the cub, swept on the gryphon and round on the swimmer.
  const taper = (u: number) =>
    1 - 0.31 * age * abs(u) - young * (0.127 - 0.068 * u) * Math.min(1, u * u)
  // The inner corner drains toward the nose. Ease this displacement
  // across the bridge, continuing the same line into the surrounding skin.
  const cornerDrop = (u: number) =>
    adult * 0.12 * smooth(-u, 0.41, 1) + young * (d.face === 1 ? 0.122 : 0.182) * smooth(-u, 0.51, 1.09)
  return { age, brow, matrix, young, taper, cornerDrop }
}

export function sockets(g: T.BufferGeometry, d: DNA) {
  const { matrix, age, young, taper, cornerDrop } = eyeFrame(d)
  const adult = jawGrowth(d)
  const inverse = matrix.clone().invert(),
    p = new T.Vector3()
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const side = Math.sign(pos.getZ(i))
    p.fromBufferAttribute(pos, i)
    p.z = abs(p.z)
    p.applyMatrix4(inverse)
    if (p.z < -0.36) continue
    const drop = cornerDrop(p.x)
    p.y += drop
    const corner = T.MathUtils.clamp(p.x, -1, 1)
    const r = Math.hypot(p.x, p.y / (1 - young * (1 - taper(corner)) * 0.69))
    if (r > 2.25 + 0.56 * adult) continue
    const brow = smooth(p.y, 0, 1.17)
    const ridge = (0.024 + 0.054 * age) * brow
    const base = -0.082 + (0.095 + ridge) * smooth(r, 0.75, 1.26) - 0.052 * Math.max(0, r - 1.35)
    // Roll the lower lid onto the cheek and continue the upper arch
    // toward the temple, leaving a fine recess for the wet margin.
    const sweep = smooth(p.x, -0.66, 1.12)
    const pad = smooth(-p.y, 0.16, 1.16) * (0.03 + 0.023 * sweep)
    const arch = brow * (0.031 + 0.039 * sweep + (d.face === 0 ? 0.018 : 0))
    const crease = 0.009 * brow * Math.exp(-(((r - 1.17) / 0.122) ** 2))
    const lower = smooth(-p.y, 0.05, 0.73)
    // Extend the brow through the external corner instead of rounding
    // it off like an eye ring. A trough separates the lid and bony arch.
    const shelf = smooth(p.y, 0.72, 1.42) * (1 - smooth(p.y, 1.67, 2.62))
    const canal = Math.exp(-(((r - 1.04) / 0.21) ** 2))
    const bone =
      shelf * (0.017 + arch * (d.face === 2 ? 0.83 : 0.66)) * smooth(p.x, -1.96, 0.05) +
      pad * smooth(r, 0.92, 1.7) -
      canal * (0.017 + 0.013 * brow)
    const target =
      base +
      adult * bone +
      young *
        ((pad + 0.67 * arch) * smooth(r, 0.91, 1.43) -
          crease +
          0.052 * lower * Math.exp(-(((r - 1.038) / 0.32) ** 2)))
    const weight = (1 - smooth(r, 1.19, 2.24 + 0.56 * adult * sweep)) * smooth(p.z, -0.36, -0.13)
    p.z += (target - p.z) * weight
    p.y -= drop
    p.applyMatrix4(matrix)
    pos.setXYZ(i, p.x, p.y, side * p.z)
  }
  g.computeVertexNormals()
}

export type GazeInput = {
  camera: T.OrthographicCamera
  pointer: T.Vector2 | null // normalized device coordinates on the canvas
  dt: number
}

// Use one target for the pair. Bias its origin toward the nearer eye in
// profile, then resolve the screen offset along the tilted head's axes.
export function cursorGaze(head: T.Group, d: DNA) {
  const { matrix: frame, age } = eyeFrame(d)
  // Curious, proud, fierce and wise. A dragon keeps its own timing as it grows.
  const rng = random(d.seed + 7193)
  const tempo = [14, 9, 12, 8][d.face] * (0.92 + rng() * 0.16) * (1 - age * 0.22)
  const range = [0.51, 0.38, 0.48, 0.43][d.face] * (0.94 + rng() * 0.12) * (1 - age * 0.18)
  const tilt = [0.106, 0.032, 0.165, 0.069][d.face] * (1 - age * 0.6)
  const target = new T.Vector3(),
    lead = new T.Vector3(),
    turn = new T.Vector3()
  const pivot = new T.Vector3()
  const view = new T.Matrix4()
  const origin = new T.Vector3(),
    up = new T.Vector2(),
    aim = new T.Vector2()
  let weight = 0
  return (mood: ReturnType<ReturnType<typeof expression>>, input?: GazeInput) => {
    target.set(0, 0, 0)
    if (!input) {
      weight = 0
      lead.copy(target)
      turn.copy(target)
      return
    }
    const { pointer, camera, dt } = input
    let attention = 0
    if (pointer) {
      head.updateWorldMatrix(true, false)
      camera.updateMatrixWorld()
      view.multiplyMatrices(camera.matrixWorldInverse, head.matrixWorld)
      const e = view.elements
      // Local -X points out of the snout. Fade out beyond profile.
      const facing = -e[2] / Math.hypot(e[0], e[1], e[2])
      attention = smooth(facing, -0.31, 0.12)
      const side = e[10] / Math.hypot(e[8], e[9], e[10])
      origin.setFromMatrixPosition(frame)
      origin.z *= Math.tanh(2 * side)
      origin.applyMatrix4(view).applyMatrix4(camera.projectionMatrix)
      const aspect = (camera.right - camera.left) / (camera.top - camera.bottom)
      const dx = (pointer.x - origin.x) * aspect,
        dy = pointer.y - origin.y
      up.set(e[4], e[5]).normalize()
      // A soft elliptical limit keeps the iris under the lids. Adult
      // eyes have less vertical clearance, especially during a squint.
      const horizontal = dx * up.y - dy * up.x,
        vertical = dx * up.x + dy * up.y
      const distance = Math.hypot(horizontal, vertical)
      const reach = Math.hypot(0.49, distance)
      const x = (horizontal * 0.353) / reach
      const y = (vertical * (0.286 - 0.109 * age)) / reach
      // Sample the resting pose each frame, so the turn never feeds back
      // into its own target. Leave small movements entirely to the eyes.
      const effort = (attention * smooth(distance, 0.19 + age * 0.08, 1.12)) / Math.max(distance, 0.01)
      target
        .set(horizontal * range, -vertical * range * 0.68, -horizontal * tilt)
        .multiplyScalar(effort)
      if (!weight) aim.set(x, y)
      else {
        aim.x = T.MathUtils.damp(aim.x, x, 17, dt)
        aim.y = T.MathUtils.damp(aim.y, y, 17, dt)
      }
    }
    weight = T.MathUtils.damp(weight, attention, attention > weight ? 15 : 8, dt)
    if (weight < 0.001) weight = 0
    // Two stages give the neck a soft start and stop, trailing the faster eyes.
    const blend = 1 - Math.exp(-dt * (attention ? tempo : 8))
    lead.lerp(target, blend)
    turn.lerp(lead, blend)
    if (turn.lengthSq() > 1e-8) {
      // Keep the joint behind the eyes anchored to the neck.
      const back = head.scale.x * 0.17
      head.position.add(pivot.set(back, 0, 0).applyQuaternion(head.quaternion))
      head.rotateY(turn.x).rotateZ(turn.y).rotateX(turn.z)
      head.position.sub(pivot.set(back, 0, 0).applyQuaternion(head.quaternion))
    }
    // Let the irises ease inward again as the muzzle catches up.
    mood.x = T.MathUtils.lerp(mood.x, aim.x - turn.x * 0.21, weight)
    mood.y = T.MathUtils.lerp(mood.y, aim.y + turn.y * 0.19, weight)
  }
}

// Two continuous eyelids sweep over the fixed lens. Each strip starts at
// the wet edge, rounds over the orbital rim and sinks back into the skull.
export function eyes(head: T.Group, d: DNA, c: Style, m: Materials, preview: boolean) {
  const { age, brow, matrix, young, taper, cornerDrop } = eyeFrame(d)
  const point = new T.Vector3()
  const adult = jawGrowth(d)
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
  const pigment = c.iris.clone().multiplyScalar(1 - (d.element === 4 ? 0.64 : 0.23) * jawGrowth(d))
  if (d.echo === undefined && (d.element === 3 || d.element === 1))
    pigment.lerp(d.element === 3 ? new T.Color(0xcb48ff) : new T.Color(0xff5309), jawGrowth(d))
  const lens = (s: number, u: number, v: number, distance: number) => {
    point.set(u, v - cornerDrop(u), distance).applyMatrix4(matrix)
    point.z *= s
    return point.toArray()
  }
  const depth = (x: number, y: number) =>
    (0.096 - young * 0.013 - (0.073 + young * 0.008) * (x * x + y * y)) *
    (1 - 0.39 * age - 0.119 * adult)
  const index = (a: number, n: number, list: number[]) =>
    list.push(a - n - 1, a - n, a, a - n - 1, a, a - 1)
  for (const s of [-1, 1]) {
    for (let i = 0; i <= cols; i++) {
      const u = -cos((PI * i) / cols),
        arc = sin((PI * i) / cols)
      const h = arc * taper(u)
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
          if (i * j) {
            // Mirroring the face and reversing the lower strip each
            // invert winding. Point all four strips away from the skull.
            const at = lidIdx.length
            index(coords.length, 2 * skin.length, lidIdx)
            if (s === sign)
              for (let k = at; k < at + 6; k += 3) {
                const b = lidIdx[k + 1]
                lidIdx[k + 1] = lidIdx[k + 2]
                lidIdx[k + 2] = b
              }
          }
          coords.push([s, u, sign * h, j])
          const col = palette[j]
            .clone()
            .multiplyScalar([0.37, 0.45, 0.62, 0.73, 0.825, 1, 0.96, 0.91, 0.86][j])
          if (adult) {
            if (sign < 0) col.lerp(c.skin, 0.32 * adult * smooth(j, 1, 6))
            // A soft occlusion band wraps under the projecting orbital shelf.
            col.multiplyScalar(
              1 - adult * arc * (sign > 0 ? 0.72 : 0.16) * smooth(j, 0, 3) * (1 - smooth(j, 4, 7)),
            )
          }
          if (young) {
            const lower = sign < 0
            // Light from the muzzle is reflected in the lower fold.
            const fold = c.skin.clone()
            if (lower)
              fold.lerp(d.body === 11 ? c.belly : c.light, (d.body === 11 ? 0.31 : 0.229) * arc)
            const weight = lower
              ? [0.048, 0.41, 0.65, 0.815, 0.93, 1, 1, 1, 1]
              : [0.005, 0.016, 0.064, 0.182, 0.37, 0.62, 0.86, 1, 1]
            const lid = c.ink
              .clone()
              .multiplyScalar(0.29)
              .lerp(fold, weight[j] * (lower ? 0.16 + 0.84 * arc : 1))
            if (lower && j === 1) lid.lerp(c.belly, 0.126 * arc)
            col.lerp(lid, young)
          }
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
    jawGrowth(d)
      ? m.armor
      : d.body === 10 || d.body === 12
        ? m.nap
        : d.body === 11 && !age
          ? m.pearl
          : m.satin,
  )
  rim.receiveShadow = true
  rim.name = 'Eyelids'
  head.add(new T.Mesh(lensGeo, m.cornea), rim)
  let prev = -1,
    lastSquint = 0,
    lastRaise = 0,
    lastAsym = 0,
    lastX = Infinity,
    lastY = Infinity
  const radial = [0, 0.04, 0.077, 0.137, 0.21, 0.31, 0.44, 0.62, 0.82]
  // Leave the wet margin at index zero fixed. Widen the outer bands
  // to nest the upper fold in the arch and feather the lower one into the cheek.
  const foldWidth = [0, 0, 0.013, 0.034, 0.081, 0.158, 0.26, 0.391, 0.554]
  const padding = [0, 0, -0.003, -0.008, -0.012, -0.002, 0.032, 0.073, 0.089]
  const relief = [0.011, 0.019, 0.022, 0.023, 0.022, 0.019, 0.011, -0.018, -0.115]
  return ({ closed, x, y, squint, raise, asym }: ReturnType<ReturnType<typeof expression>>) => {
    if (x !== lastX || y !== lastY) {
      lastX = x
      lastY = y
      for (let i = 0; i < look.count; i++)
        look.setXY(
          i,
          -0.115 - (d.body >= 10 ? 0.033 * (1 - age) ** 3 : 0) + (i < look.count / 2 ? -x : x),
          y + 0.026 + 0.02 * young,
        )
      look.needsUpdate = true
    }
    if (prev === closed && squint === lastSquint && raise === lastRaise && asym === lastAsym) return
    lastSquint = squint
    lastRaise = raise
    lastAsym = asym
    prev = closed
    for (let i = 0; i < coords.length; i++) {
      const [s, u, v, j] = coords[i]
      const upper = i % (skin.length * 2) < skin.length
      const rest = upper
        ? 0.927 -
          brow -
          0.106 * age -
          adult * (0.263 - 0.081 * u - 0.108 * u * u) +
          (0.041 * u - 0.142 * u * u) * (1 - age)
        : 0.906 - 0.102 * age - adult * (0.036 - 0.047 * u) - (0.118 * u * u + 0.037 * u) * (1 - age)
      // Vary the upper arc independently of the smile in the lower lid.
      const juvenile = upper
        ? [0.933, 0.878, 0.944, 0.89][d.face] + 0.116 * u - 0.077 * u * u
        : [0.776, 0.852, 0.84, 0.817][d.face] - 0.077 * u + 0.106 * u * u
      const gesture = upper ? raise + asym * s * (1 - 0.45 * u) - squint : -0.56 * squint + 0.33 * raise
      const aperture = Math.min(0.977, rest + (juvenile - rest) * young + gesture * (1 - j / 8))
      const fold = closed * (1 - (j / 8) ** 1.85)
      const r =
        (radial[j] + adult * foldWidth[j] * (upper ? 1 : 0.75)) *
        (1 - young * (0.15 + abs(v) * (upper ? -0.1 : 0.11)))
      const px = u * (1 + r)
      const py = v * ((aperture + r) * (1 - fold) + (upper ? -0.23 : 0.205) * fold)
      const ridge =
        0.91 +
        abs(v) * (upper ? 0.23 + 1.19 * age - 0.655 * adult + 2 * squint + 0.58 * asym * s : -0.19)
      const z =
        depth(px, py) +
        adult * padding[j] * abs(v) * (upper ? 1 : 0.44) * (1 - fold) +
        (1 - young * (0.34 + abs(v) * (upper ? -0.18 : 0.15))) * relief[j] * ridge +
        young * (1 - fold) * abs(v) * (upper ? 0.011 : 0.004) * Math.exp(-(((j - 4.5) / 1.8) ** 2)) +
        0.02 * r * (1 - fold) -
        young * (upper ? 0 : 0.019 * abs(v)) * smooth(j, 2, 5) * (1 - closed) +
        closed * 0.044 * smooth(j, 4, 7)
      lids.setXYZ(i, ...lens(s, px, py, z))
    }
    lids.needsUpdate = true
    lidGeo.computeVertexNormals()
  }
}
