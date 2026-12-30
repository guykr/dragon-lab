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
    const of = (...list: T.Material[]) => parent.children.find((m): m is T.Mesh => m instanceof T.Mesh && list.includes(m.material as T.Material))
    const surface = jaw
      ? of(mat.light)
      : wing
        ? (of(mat.sail, mat.satin, mat.vane, mat.gauze, mat.dust, mat.veil) ?? of(mat.gem, mat.claw))
        : of(mat.crust, mat.slick)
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
        gl_PointSize=max(1.,pixels*spark.y*length(modelViewMatrix[0].xyz)*projectionMatrix[1][1]*.5/gl_Position.w);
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

type Mote = {
  at: T.Vector3
  velocity: T.Vector3
  size: number
  life: number // seconds
  delay?: number
}
// How each element moves through the air: drag, then lift or weight. The
// second kind of particle is a leaf, streak, glint, bolt or droplet.
const air = [
  [2.1, -0.42, 2.6, -0.55],
  [1.9, 0.62, 2.6, 0.3],
  [2.3, -0.3, 3, -0.2],
  [3.1, 0, 3.8, 0],
  [2.4, 0.42, 0.8, -3.1],
]
const hues = [
  [0xff7fa8, 0xffc4d4, 0xffe7a3, 0x8edb6a],
  [0xff5a12, 0xff8a1f, 0xffc13a, 0xff3a14],
  [0x8fdcff, 0xd4f3ff, 0x5fbdf5, 0xb7c9ff],
  [0x8f4dff, 0xbb86ff, 0x36b4ff, 0xa45cff],
  [0x3fd3ff, 0x8ff0f2, 0x2aa3e0, 0x63e6d8],
].map((row) => row.map((h) => new T.Color(h)))

// The color of a soft glow around the canvas, strong enough for a light page.
export const auras = ['#ff6f9f', '#ff7a1f', '#45bdff', '#9a55ff', '#22c4e6']

// Short bursts in the element of a dragon. One batch holds every particle and
// the shader moves them, so a burst costs a single draw call and one upload.
// The oldest particles make room when touches come quickly.
export function bursts(capacity = 380) {
  const geometry = new T.BufferGeometry()
  const buffer = (name: string, n: number) => {
    const a = new T.Float32BufferAttribute(new Float32Array(capacity * n), n)
    geometry.setAttribute(name, a)
    return a
  }
  const position = buffer('position', 3),
    velocity = buffer('velocity', 3),
    tint = buffer('tint', 3),
    span = buffer('span', 4), // birth, life, size, random
    kind = buffer('kind', 4) // element, second kind, drag, lift
  const uniforms = { clock: { value: 0 }, pixels: { value: 1 } }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      uniform float clock,pixels;
      attribute vec3 velocity,tint;
      attribute vec4 span,kind;
      varying vec3 color;
      varying vec4 spark; // age, random, element, second kind
      varying vec2 heading;
      void main(){
        float age=clock-span.x, u=age/max(span.y,.001);
        color=tint;
        spark=vec4(u,span.w,kind.xy);
        if(span.y<=0.||u<0.||u>=1.){
          gl_Position=vec4(2.,2.,2.,1.);
          gl_PointSize=0.;
          return;
        }
        float slow=exp(-kind.z*age);
        vec3 p=position+velocity*(1.-slow)/kind.z;
        p.y+=.5*kind.w*age*age;
        // Petals, embers and flakes wander as they lose speed.
        float phase=span.w*41.;
        float drift=(1.-slow)*(1.-kind.y)*(kind.x==3.?0.:kind.x==1.?.11:.085);
        p+=drift*vec3(sin(age*4.3+phase),.35*sin(age*5.9+phase*2.),cos(age*3.7+phase));
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        vec3 v=velocity*slow+vec3(0.,kind.w*age,0.);
        vec2 flow=(modelViewMatrix*vec4(v,0.)).xy;
        heading=length(flow)>.001?normalize(flow):vec2(1.,0.);
        float grow=smoothstep(0.,.13,u)*(kind.x==1.||kind.x==3.?1.-.7*u:1.-.4*smoothstep(.7,1.,u));
        gl_PointSize=span.z*grow*pixels*projectionMatrix[1][1]*.5/gl_Position.w;
      }`,
    fragmentShader: `
      varying vec3 color;
      varying vec4 spark;
      varying vec2 heading;
      float seg(vec2 p,float half_,float w){
        p.x=max(0.,abs(p.x)-half_);
        return 1.-smoothstep(w*.45,w,length(p));
      }
      void main(){
        float u=spark.x, r0=spark.y;
        bool second=spark.w>.5;
        vec2 q=gl_PointCoord*2.-1.;
        q.y=-q.y;
        float r=length(q);
        if(r>=1.)discard;
        float fade=1.-smoothstep(.62,1.,u);
        float turn=r0*6.283+u*(r0>.5?4.:-4.);
        vec2 p=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*q;
        vec2 h=vec2(dot(q,heading),dot(q,vec2(-heading.y,heading.x)));
        vec3 rgb=color;
        float alpha=0.;
        if(spark.z<.5){
          // A cupped petal or a slim leaf, flipping over as it falls.
          float flip=.3+.7*abs(cos(u*7.+r0*30.));
          float w=(second?.27:.52)*flip*sqrt(max(0.,1.-pow(p.x/.86,2.)))*(1.-.32*p.x);
          alpha=1.-smoothstep(w-.09,w+.02,abs(p.y));
          rgb=mix(color*.8,min(vec3(1.),color*1.12+.1),smoothstep(-.8,.7,p.x));
          rgb*=1.-.2*exp(-abs(p.y)*26.);
          rgb*=.84+.22*flip;
        }else if(spark.z<1.5){
          float core=second?exp(-pow(h.x*1.6,2.)-pow(h.y*9.,2.)*1.4):exp(-r*r*15.);
          float halo=pow(1.-r,2.6);
          float pulse=.8+.2*sin(u*50.+r0*60.);
          rgb=mix(color,vec3(.8,.1,.02),smoothstep(.35,1.,u));
          rgb=mix(rgb,vec3(1.,.86,.42),clamp(core*1.3-.35,0.,1.)*(1.-u));
          alpha=(1.25*core+.6*halo)*pulse;
        }else if(spark.z<2.5){
          if(second){
            float glint=exp(-abs(p.x*p.y)*70.)*pow(1.-r,1.8);
            alpha=glint*(.55+.45*sin(u*34.+r0*50.))+exp(-r*r*60.);
            rgb=mix(color,vec3(1.),.45);
          }else{
            // Fold the plane six times to draw one arm of a snowflake.
            float a=mod(atan(p.y,p.x),1.0472)-.5236;
            vec2 k=r*vec2(cos(a),abs(sin(a)));
            float arm=seg(k-vec2(.4,0.),.4,.075);
            vec2 b=k-vec2(.46,0.);
            b=mat2(.5,-.866,.866,.5)*b;
            arm=max(arm,seg(b-vec2(.13,0.),.13,.065));
            alpha=max(arm,.2*(1.-smoothstep(.1,.9,r)));
            rgb=mix(color*.92,vec3(1.),.35*arm);
          }
        }else if(spark.z<3.5){
          float blink=step(.28,fract(sin(floor(u*17.)+r0*91.)*437.5));
          if(second){
            // A jagged filament along the direction of travel.
            float x=h.x*1.45+r0*9.;
            float zig=(abs(fract(x)-.5)*2.-.5)*.62+.1*sin(x*9.+r0*40.);
            float d=abs(h.y-zig*(1.-r));
            float ends=1.-smoothstep(.5,.95,abs(h.x));
            alpha=(1.3*exp(-d*21.)+.5*exp(-d*6.))*ends*blink;
            rgb=mix(color,vec3(1.),exp(-d*34.)*.85);
          }else{
            float rays=exp(-abs(p.x*p.y)*90.)*pow(1.-r,1.7);
            float core=exp(-r*r*46.);
            alpha=1.4*rays+core+.6*pow(1.-r,2.4);
            rgb=mix(color,vec3(1.),core);
          }
        }else if(second){
          // Droplets trail a tail and shine on one side.
          float body=.3*sqrt(max(0.,1.-pow((h.x-.2)/.5,2.)))*(h.x>.2?1.:.65+.35*(h.x+.3)/.5);
          alpha=1.-smoothstep(body-.09,body+.02,abs(h.y));
          rgb=mix(color*.75,vec3(1.),.5*exp(-length(h-vec2(.3,.1))*9.)+.22*smoothstep(-.2,.3,h.y));
          alpha*=.9;
        }else{
          float rim=exp(-abs(r-.72)*17.);
          float glint=exp(-length(q-vec2(-.3,.34))*11.)+.4*exp(-length(q-vec2(.3,-.38))*13.);
          alpha=.17*(1.-smoothstep(.6,.76,r))+.85*rim+glint;
          rgb=mix(color*.85,vec3(1.),clamp(glint+.25*rim*(.5+.5*q.y),0.,1.));
          // The film snaps instead of fading.
          fade=1.-smoothstep(.9,1.,u);
        }
        gl_FragColor=vec4(rgb,clamp(alpha*fade,0.,1.));
        #include <colorspace_fragment>
      }`,
  })
  const points = new T.Points(geometry, material)
  points.name = 'Burst'
  points.frustumCulled = false
  const dims = new T.Vector2()
  points.onBeforeRender = (renderer) => {
    uniforms.pixels.value = renderer.getDrawingBufferSize(dims).y
  }
  let at = 0,
    count = 0,
    ends = 0
  function emit(element: number, seed: number, n: number, mote: (rng: () => number, i: number) => Mote) {
    // Independent of the rolls for breeding and the sculpt.
    const rng = random(Math.imul(seed + 15731 + 977 * count++, 2654435761) >>> 0)
    rng()
    const now = uniforms.clock.value
    for (let i = 0; i < n; i++) {
      const m = mote(rng, i)
      const second = rng() < [0.2, 0.35, 0.45, 0.4, 0.5][element] ? 1 : 0
      const [drag, lift] = air[element].slice(second * 2)
      const shades = hues[element]
      const tone = element ? shades[Math.floor(rng() * 4)] : shades[second ? 3 : Math.floor(rng() * 3)]
      // Bolts and flakes need room for their detail. Glints and drops do not.
      const size = m.size * [[1, 0.9], [0.8, 0.95], [1.05, 0.7], [0.9, 1.7], [0.85, 0.8]][element][second]
      const birth = now + (m.delay ?? 0)
      position.setXYZ(at, ...m.at.toArray())
      velocity.setXYZ(at, ...m.velocity.toArray())
      tint.setXYZ(at, tone.r, tone.g, tone.b)
      span.setXYZW(at, birth, m.life, size, rng())
      kind.setXYZW(at, element, second, drag, lift)
      ends = Math.max(ends, birth + m.life)
      at = (at + 1) % capacity
    }
    for (const a of [position, velocity, tint, span, kind]) a.needsUpdate = true
  }
  const ball = (rng: () => number) => {
    const y = 2 * rng() - 1,
      a = 2 * Math.PI * rng(),
      r = Math.sqrt(1 - y * y)
    return new T.Vector3(r * Math.cos(a), y, r * Math.sin(a))
  }
  return {
    points,
    emit,
    get active() {
      return uniforms.clock.value < ends
    },
    advance(dt: number) {
      uniforms.clock.value += dt
    },
    clear() {
      for (let i = 0; i < capacity; i++) span.setY(i, 0)
      span.needsUpdate = true
      ends = 0
    },
    // A handful from the spot that was touched, mostly toward the viewer.
    touch(element: number, seed: number, spot: T.Vector3, toward: T.Vector3, size: number) {
      emit(element, seed, 42, (rng) => {
        const way = ball(rng).addScaledVector(toward, 0.75)
        way.y += 0.35
        return {
          at: spot.clone().addScaledVector(toward, 0.12 * size),
          velocity: way.multiplyScalar(size * (1.6 + 3.6 * rng())),
          size: size * (0.15 + 0.2 * rng()),
          life: 0.6 + 0.6 * rng(),
          delay: 0.05 * rng(),
        }
      })
    },
    // A puff out of open jaws.
    breath(element: number, seed: number, mouth: T.Vector3, ahead: T.Vector3, size: number, delay: number) {
      emit(element, seed, 30, (rng, i) => ({
        at: mouth.clone().addScaledVector(ball(rng), 0.05 * size),
        velocity: ball(rng)
          .multiplyScalar(0.3)
          .add(ahead)
          .multiplyScalar(size * (2.6 + 3.4 * rng())),
        size: size * (0.13 + 0.2 * rng()),
        life: 0.5 + 0.5 * rng(),
        delay: delay + (0.55 * i) / 30,
      }))
    },
    // Rings off the ground at takeoff, a fountain at the top of the leap and
    // a slow fall around the dragon while it beams.
    celebrate(element: number, seed: number, crown: T.Vector3, size: number) {
      const reach = Math.max(0.9, 0.62 * crown.y)
      emit(element, seed, 90, (rng, i) => {
        const a = (2 * Math.PI * (i + rng())) / 90
        const out = new T.Vector3(Math.cos(a), 0, Math.sin(a))
        return {
          at: out.clone().multiplyScalar(reach * (0.75 + 0.2 * rng())).setY(0.06),
          velocity: out.multiplyScalar(1.8 + 2.6 * rng()).setY(1.4 + 5.4 * rng() ** 1.6),
          size: Math.max(1, size) * (0.2 + 0.24 * rng()),
          life: 0.75 + 0.55 * rng(),
          delay: 0.27 + 0.05 * rng(),
        }
      })
      emit(element, seed, 150, (rng) => {
        const way = ball(rng)
        way.y = Math.abs(way.y) * 1.25 + 0.25
        return {
          at: crown.clone().addScaledVector(ball(rng), 0.45 * size),
          velocity: way.multiplyScalar(size * (3 + 6 * rng())),
          size: size * (0.2 + 0.28 * rng()),
          life: 0.85 + 0.6 * rng(),
          delay: 0.46 + 0.12 * rng(),
        }
      })
      emit(element, seed, 80, (rng) => {
        const a = 2 * Math.PI * rng(),
          r = reach * (0.7 + 0.8 * rng())
        return {
          at: new T.Vector3(Math.cos(a) * r, crown.y * (0.35 + 0.95 * rng()), Math.sin(a) * r),
          velocity: ball(rng).multiplyScalar(0.5),
          size: Math.max(1, size) * (0.17 + 0.2 * rng()),
          life: 0.7 + 0.5 * rng(),
          delay: 0.55 + 0.6 * rng(),
        }
      })
    },
  }
}
