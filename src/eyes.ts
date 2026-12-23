import * as T from 'three'
import { knob, maturity, random, type DNA } from './dna.ts'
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
      // Below zero it is not an age but how much white shows around a smaller iris.
      float age=max(aim.z,0.),white=max(-aim.z,0.);
      p*=1.+.2*white;
      p.y*=1.-.29*age;
      float r=length(p), phi=atan(p.y,p.x+.00001);
      float pupil=length(p/vec2(.439-.234*age+.03*white,.516+.042*age-.03*white));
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
      // The very young have deep, saturated color above and a wide soft window in it.
      float baby=clamp(1.-age*3.1,0.,1.);
      vec3 rich=diffuseColor.rgb/max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
      pigment*=mix(vec3(1.),mix(vec3(1.12),.2+.8*rich*rich,smoothstep(-.5,.42,lens.y)),.85*baby);
      vec3 dark=vec3(.003,.002,.004);
      // Warm, shaded inner canthus, seen only in the corner of the eye.
      dark+=vec3(.096,.043,.021)*smoothstep(.16,.42,age)*smoothstep(.712,.994,-lens.x);
      pigment+=diffuseColor.rgb*.086*exp(-abs(r-.623)*8.);

      pigment*=1.-.56*smoothstep(.69,1.,length(lens*vec2(1.,1.09)));
      vec3 eye=mix(dark,pigment,smoothstep(.96,1.036,pupil)*(1.-smoothstep(.78,.99,r)));
      eye=mix(eye,mix(vec3(.36,.42,.41),diffuseColor.rgb,.16)*(1.-.7*smoothstep(-.35,.5,lens.y))*(1.-.45*smoothstep(.8,1.,length(lens))),white*smoothstep(.95,1.03,r));
      // Fixed studio windows move across the curved cornea as the view turns.
      // Keep the glints separate from the iris so a glance doesn't move them.
      vec2 q=lens-parallax*vec2(.28,.28);
      q.y+=.32*q.x*q.x+.196*age;
      vec2 pane=(q-vec2(-.14,.451))*vec2(2.21,6.5);
      float sky=exp(-dot(pane,pane)*1.25)*(1.-smoothstep(.8,1.17,length(pane)));
      float frame=(1.-.78*(1.-baby)*exp(-abs(pane.x+.29)*35.))*(1.-.52*(1.-baby)*exp(-abs(pane.y-.13)*29.));
      float bounce=exp(-abs(q.y+.57-.25*q.x*q.x)*20.)*(1.-smoothstep(.12,.63,abs(q.x)));
      float glint=length((q-vec2(-.284,.348))*vec2(.84,1.16));
      float reflection=(1.-smoothstep(.038+.03*baby,.098+.032*age+.05*baby,glint))+.104*exp(-glint*9.);
      reflection+=.68*(1.-smoothstep(.017,.045,length(q-vec2(-.171,.394))));
      float edge=length(lens*vec2(1.,1.055));
      float fresnel=smoothstep(.62,.98,edge);
      float meniscus=exp(-abs(edge-.854)*42.)*max(0.,-lens.y);
      eye*=1.-.33*(1.-age)*smoothstep(.36,.82,lens.y+.23*lens.x*lens.x);
      eye+=(1.-smoothstep(.77,1.,edge))*(vec3(.107,.132,.174)*sky*frame*(1.+1.4*baby)+vec3(.066,.042,.023)*bounce+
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
  const ageFactor = T.MathUtils.smoothstep(maturity(d), 0.2, 1),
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
      wink: 0,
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

// Larger eyes run out of room under the brow sooner than small ones look lost.
export const eyeWidth = (d: DNA) => {
  const n = knob(d, 'eyes') / 100 - 1
  return 1 + (n > 0 ? 0.5 : 0.8) * n
}

export type GazeInput = {
  camera: T.OrthographicCamera
  pointer: T.Vector2 | null // normalized device coordinates on the canvas
  dt: number
}

// Use one target for the pair. Bias its origin toward the nearer eye in
// profile, then resolve the screen offset along the tilted head's axes.
export function cursorGaze(head: T.Group, d: DNA) {
  // Curious, proud, fierce and wise. A dragon keeps its own timing as it grows.
  const rng = random(d.seed + 7193)
  const tempo = [14, 9, 12, 8][d.face] * (0.92 + rng() * 0.16)
  const range = [0.51, 0.38, 0.48, 0.43][d.face] * (0.94 + rng() * 0.12)
  const tilt = [0.106, 0.032, 0.165, 0.069][d.face]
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
      origin.set(-0.68, 0.07, 0.65)
      origin.z *= Math.tanh(2 * side)
      origin.applyMatrix4(view).applyMatrix4(camera.projectionMatrix)
      const aspect = (camera.right - camera.left) / (camera.top - camera.bottom)
      const dx = (pointer.x - origin.x) * aspect,
        dy = pointer.y - origin.y
      up.set(e[4], e[5]).normalize()
      // A soft elliptical limit keeps the iris under the lids.
      const horizontal = dx * up.y - dy * up.x,
        vertical = dx * up.x + dy * up.y
      const distance = Math.hypot(horizontal, vertical)
      const reach = Math.hypot(0.49, distance)
      const x = (horizontal * 0.353) / reach
      const y = (vertical * 0.286) / reach
      // Sample the resting pose each frame, so the turn never feeds back
      // into its own target. Leave small movements entirely to the eyes.
      const effort = (attention * smooth(distance, 0.19, 1.12)) / Math.max(distance, 0.01)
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
