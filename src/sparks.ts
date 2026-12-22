import * as T from 'three'
import { maturity, random, type DNA } from './dna.ts'
import type { Materials } from './mesh.ts'

// Local-space particles pick their anchors on the actual appendage. A
// silhouette or a missing wing can never leave a floating emitter behind.
export function accents(
  d: DNA,
  mat: Materials,
  torso: T.Group,
  head: T.Group,
  wings: T.Group[],
  density = 1,
) {
  const strength = T.MathUtils.smoothstep(maturity(d), 0.29, 1)
  const clock = { value: 0 },
    pixels = { value: 1 },
    all: T.Points[] = []
  const rng = random(d.seed + 8823)
  function attach(parent: T.Object3D, element: number, region: 'jaw' | 'wing' | 'body') {
    const jaw = region === 'jaw',
      wing = region === 'wing'
    const surface = parent.children.find(
      (m): m is T.Mesh =>
        m instanceof T.Mesh &&
        (jaw
          ? m.material === mat.light
          : wing
            ? m.material === mat.web || m.material === mat.sail || m.material === mat.plume || m.material === mat.satin
            : m.material === mat.armor || m.material === mat.crust || m.material === mat.slick),
    )
    if (!surface) return
    const { position, normal } = surface.geometry.attributes
    const morph = surface.geometry.morphAttributes.position?.[0]
    const start: number[] = [],
      shift: number[] = [],
      settings: number[] = []
    const total = Math.round((jaw ? 44 : wing ? 84 : 195) * density)
    const a = new T.Vector3(),
      n = new T.Vector3(),
      delta = new T.Vector3()
    for (let j = 0; j < total; j++) {
      const i = Math.floor(rng() * position.count)
      a.fromBufferAttribute(position, i)
      if (a.y < 0.08 && !jaw) continue
      if (jaw) {
        if (a.x > -0.62) continue
        a.z += Math.sign(a.z) * 0.064
      } else {
        n.fromBufferAttribute(normal, i)
        a.addScaledVector(n, 0.025 + 0.092 * rng())
      }
      if (morph) delta.fromBufferAttribute(morph, i)
      const air = !jaw && rng() < 0.25
      if (air) a.addScaledVector(n, 0.13 + 0.24 * rng())
      const size = (jaw ? 0.176 : wing ? 0.23 : 0.246) * (0.38 + 1.4 * rng() ** 3)
      start.push(...a.toArray())
      shift.push(...delta.toArray())
      settings.push(rng(), size, air ? 1 : 0)
    }
    if (!start.length) return
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(start, 3))
    geometry.setAttribute('spark', new T.Float32BufferAttribute(settings, 3))
    geometry.setAttribute('opening', new T.Float32BufferAttribute(shift, 3))
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        clock,
        pixels,
        fade: { value: strength },
        hue: { value: new T.Color([0xff9cbd, 0xff5a0d, 0x8adbff, 0xa94bff, 0x40ddff][element]) },
        bite: { value: 0 },
      },
      defines: { TIDE: element === 4 ? 1 : 0, STORM: element === 3 ? 1 : 0, JAW: jaw ? 1 : 0 },
      vertexShader: `
       uniform float pixels,clock,bite;
       attribute vec3 spark,opening;
       varying float flicker,air;
       void main(){
        float phase=spark.x*53.3;
        float wave=.5+.5*sin(phase+clock*(1.85+spark.x*2.3));
        float life=fract(spark.x+clock*.24);
        air=spark.z;
        flicker=mix(.23+.77*wave*wave,sin(life*3.14159),air);
        vec3 drift=vec3(.089*sin(clock+phase),life*.48,.057*cos(clock+phase));
        vec4 view=modelViewMatrix*vec4(position+bite*opening+air*drift,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=max(1.,pixels*spark.y*length(modelViewMatrix[0].xyz)*projectionMatrix[1][1]*.5);
       }`,
      fragmentShader: `
       uniform vec3 hue;
       uniform float fade;
       varying float flicker,air;
       void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=length(p);
        if(r>=1.)discard;
        float hot=exp(-r*r*147.);
        float halo=pow(1.-r,3.);
        float alpha=hot+.58*halo;
        vec3 rgb=hue*(1.24+halo)+vec3(1.,.89,.57)*hot*2.;
        #if JAW
          alpha=.75*halo+.97*hot;
          rgb+=vec3(.71,.168,0.)*halo;
        #endif
        #if STORM
          float rays=exp(-abs(p.x*p.y)*113.)*pow(1.-r,2.);
          alpha+=.411*rays;
          rgb+=.841*rays;
        #endif
        #if TIDE
          if(air>.5){
            float rim=exp(-abs(r-.39)*40.);
            float glint=exp(-length(p-vec2(-.155,-.227))*15.);
            alpha=.16*(1.-smoothstep(.16,.42,r))+.73*rim+glint;
            rgb=mix(vec3(.032,.267,.52),hue,.58+.4*p.y)+glint*4.;
          }
        #endif
        gl_FragColor=vec4(rgb,clamp(alpha*fade*flicker,0.,1.));
        #include <colorspace_fragment>
       }`,
    })
    const points = new T.Points(geometry, material)
    points.name = 'Element ' + region
    points.frustumCulled = false
    const dims = new T.Vector2()
    points.onBeforeRender = (renderer) => {
      pixels.value = renderer.getDrawingBufferSize(dims).y
      material.uniforms.bite.value = surface.morphTargetInfluences?.[0] ?? 0
    }
    if (jaw) head.add(points)
    else parent.add(points)
    all.push(points)
  }
  if (strength) {
    attach(torso, d.element, 'body')
    const jaw = head.getObjectByName('Bite')
    if (jaw && d.element === 1 && d.face !== 1) attach(jaw, 1, 'jaw')
    for (const w of wings) attach(w, d.echo ?? d.element, 'wing')
  }
  return {
    all,
    update: (t: number) => {
      clock.value = t
    },
  }
}
