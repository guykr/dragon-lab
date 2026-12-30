import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { random } from '../dna.ts'
import { tones } from './blasts.ts'

// A round stone arena at sunset. The viewer always looks from the open side, so only what
// can be seen from there is built. The two halves wear the colors of the two dragons.
export const floorRadius = 13
// How far the walls reach around toward the viewer, past the two gates.
export const openness = 0.72
const TAU = Math.PI * 2

const grain = `
  float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){return .5*soft(p)+.27*soft(p*2.1+3.)+.15*soft(p*4.3+9.)+.08*soft(p*9.1);}`

function sky() {
  const mesh = new T.Mesh(
    new T.SphereGeometry(70, 40, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { mood: { value: 0 } },
      vertexShader: 'varying vec3 way;void main(){way=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
        varying vec3 way;uniform float mood;
        ${grain}
        void main(){
          vec3 d=normalize(way);
          float h=d.y;
          vec3 c=mix(vec3(.98,.60,.34),vec3(.78,.33,.42),smoothstep(0.,.2,h));
          c=mix(c,vec3(.32,.19,.46),smoothstep(.14,.42,h));
          c=mix(c,vec3(.085,.075,.24),smoothstep(.36,.85,h));
          // The sun is about to set behind the wall.
          float sun=max(0.,dot(d,normalize(vec3(-.34,.2,-1.))));
          c+=vec3(1.,.62,.3)*(.42*pow(sun,7.)+.5*pow(sun,60.))+vec3(1.,.86,.62)*smoothstep(.9965,.998,sun);
          // Long clouds, lit from below.
          vec2 p=vec2(atan(d.x,-d.z)*2.6,h*9.);
          float n=fbm(p+vec2(0.,3.))*.7+.3*fbm(p*2.3);
          float cloud=smoothstep(.5,.74,n)*smoothstep(.06,.2,h)*(1.-smoothstep(.5,.8,h));
          c=mix(c,mix(vec3(.42,.2,.42),vec3(1.,.62,.45),smoothstep(.75,.5,n)*.8+.4*pow(sun,3.)),.72*cloud);
          vec2 q=vec2(atan(d.x,-d.z)*60.,h*60.);
          float star=step(.985,hash(floor(q)))*smoothstep(.34,.1,length(fract(q)-.5))*smoothstep(.35,.7,h);
          c+=star*.8;
          // Mountains far away.
          float ridge=.075+.075*fbm(vec2(atan(d.x,-d.z)*3.2+5.,1.))+.03*soft(vec2(atan(d.x,-d.z)*13.,4.));
          c=mix(c,mix(vec3(.5,.25,.4),vec3(.34,.17,.36),smoothstep(0.,ridge,h)),smoothstep(ridge+.004,ridge-.004,h));
          c*=1.-.5*mood;
          gl_FragColor=vec4(c*c,1.);
          #include <colorspace_fragment>
        }`,
    }),
  )
  mesh.renderOrder = -10
  return mesh
}

// Stone and sand with a grain of their own, so nothing needs a texture.
function mineral(kind: 'sand' | 'stone', uniforms: Record<string, T.IUniform> = {}) {
  const mat = new T.MeshStandardMaterial({ vertexColors: kind === 'stone', roughness: 1, side: T.DoubleSide })
  mat.customProgramCacheKey = () => kind
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 spot;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nspot=position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 spot;${kind === 'sand' ? 'uniform vec3 left,right;uniform float lit;' : ''}${grain}`)
      .replace(
        '#include <color_fragment>',
        kind === 'stone'
          ? `#include <color_fragment>
            float n=fbm(spot.xz*1.7+spot.y*vec2(2.3,1.1));
            diffuseColor.rgb*=.66+.66*n;`
          : `#include <color_fragment>
            float r=length(spot.xz),a=atan(spot.z,spot.x);
            float n=fbm(spot.xz*1.3),fine=soft(spot.xz*26.);
            // Raked in circles, and scuffed.
            float rake=.5+.5*sin(r*21.+3.*n);
            vec3 c=mix(vec3(.30,.165,.095),vec3(.50,.30,.17),n)*(.86+.2*fine)*(.93+.1*rake);
            c*=1.-.45*smoothstep(9.6,13.,r)-.3*smoothstep(12.,20.,r);
            // A ring of inlaid stone with marks that glow in the colors of the fighters.
            float band=smoothstep(.03,.0,abs(r-8.4)-.34);
            vec3 slab=vec3(.17,.12,.15)*(.7+.6*soft(spot.xz*6.))*(1.-.5*smoothstep(.46,.5,abs(fract(a*7.64)-.5)));
            c=mix(c,slab,band);
            vec3 side=mix(left,right,smoothstep(-.8,.8,spot.x));
            float k=fract(a*7.64)-.5,q=(r-8.4)/.3;
            float id=floor(a*7.64);
            float rune=min(min(abs(length(vec2(k*2.6,q))-.52),abs(k*2.6+(hash(vec2(id,1.))-.5))+max(0.,abs(q)-.6)*3.),abs(q-(hash(vec2(id,2.))-.5))+max(0.,abs(k*2.6)-.5)*3.);
            float line=min(abs(r-8.03),abs(r-8.77));
            float glow=band*smoothstep(.13,.03,rune)+smoothstep(.035,.008,line);
            diffuseColor.rgb=c;`,
      )
    if (kind === 'sand')
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance+=side*glow*(.8+1.1*lit)+side*.10*lit*exp(-abs(r-8.4)*1.6);`,
      )
  }
  return mat
}

export type Place = ReturnType<typeof arena>
export function arena(scene: T.Scene, elements: [number, number]) {
  const rand = random(4411)
  for (let i = 0; i < 5; i++) rand()
  const root = new T.Group(),
    time = { value: 0 },
    thrill = { value: 0.25 },
    lit = { value: 0 },
    [left, right] = elements.map((e) => tones[e][1].clone())
  const dome = sky()
  root.add(dome)

  const floor = new T.Mesh(new T.CircleGeometry(26, 72).rotateX(-Math.PI / 2), mineral('sand', { left: { value: left }, right: { value: right }, lit }))
  floor.receiveShadow = true
  root.add(floor)

  // Everything of stone is one mesh.
  const stones: T.BufferGeometry[] = []
  const paint = (g: T.BufferGeometry, tone: number, vary = 0.12) => {
    const flat = g.index ? g.toNonIndexed() : g
    flat.deleteAttribute('uv')
    const c = new T.Color(tone).multiplyScalar(1 - vary / 2 + vary * rand()),
      n = flat.attributes.position.count,
      list = new Float32Array(3 * n)
    for (let i = 0; i < n; i++) c.toArray(list, 3 * i)
    flat.setAttribute('color', new T.BufferAttribute(list, 3))
    stones.push(flat)
  }
  const box = (w: number, h: number, d: number, a: number, r: number, y: number, tone: number, tilt = 0) =>
    paint(new T.BoxGeometry(w, h, d).rotateX(tilt).translate(0, y + h / 2, 0).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * r, 0, Math.sin(a) * r), tone)
  // Angles run from the right gate at 0 over the far side at -π/2 to the left gate at π.
  // The walls reach a little further around than the gates, since cameras look past them.
  const from = -Math.PI - openness,
    to = openness,
    seen = (a: number) => a > from && a < to
  const isGate = (a: number, wide: number) => Math.min(Math.abs(a), Math.abs(a + Math.PI)) < wide
  const blocks = 64
  for (let i = 0; i < blocks; i++) {
    const a = -Math.PI * 1.5 + ((i + 0.5) * TAU) / blocks
    if (!seen(a)) continue
    const wide = (TAU * floorRadius) / blocks + 0.02
    if (isGate(a, 0.16)) continue
    // Two courses and a rim.
    box(wide, 0.72, 0.6, a, floorRadius + 0.3, 0, 0x7a6272)
    box(wide * 0.98, 0.66, 0.5, a, floorRadius + 0.32, 0.74, 0x8a6f7c)
    box(wide * 1.02, 0.16, 0.78, a, floorRadius + 0.32, 1.42, 0xa5858a)
  }
  // Rows of seats, each a step higher.
  const rows = 6,
    first = floorRadius + 1.1,
    deep = 1.25,
    step = 0.74
  for (let row = 0; row < rows; row++) {
    const r = first + row * deep
    // Cylinders count their angles from the front, rings the other way around.
    const g = new T.CylinderGeometry(r, r, 1.55 + row * step, 90, 1, true, Math.PI / 2 - openness, Math.PI + 2 * openness)
    paint(g.translate(0, (1.55 + row * step) / 2 - 0.02, 0), [0x5e4a60, 0x665066][row % 2], 0.02)
    paint(new T.RingGeometry(r, r + deep + 0.02, 90, 1, -openness, Math.PI + 2 * openness).rotateX(-Math.PI / 2).translate(0, 1.53 + row * step, 0), 0x7b6272, 0.02)
  }
  // An arcade closes the top.
  const crown = first + rows * deep,
    top = 1.5 + rows * step
  for (let i = 0; i < 44; i++) {
    const a = -Math.PI * 1.5 + ((i + 0.5) * TAU) / 44
    if (!seen(a)) continue
    box(0.62, 2.7, 0.7, a, crown + 0.4, top - 0.7, 0x6d5468)
    box(2.65, 0.55, 0.85, a + TAU / 88, crown + 0.4, top + 1.95, 0x80647a)
    if (i % 2) box(0.8, 0.6, 0.9, a, crown + 0.4, top + 2.5, 0x80647a)
    // The arch between two pillars.
    const arch = new T.RingGeometry(0.72, 1.35, 10, 1, 0, Math.PI)
    paint(arch.translate(0, top + 0.75, 0).rotateY(-(a + TAU / 88) - Math.PI / 2).translate(Math.cos(a + TAU / 88) * (crown + 0.2), 0, Math.sin(a + TAU / 88) * (crown + 0.2)), 0x75596e)
  }
  // The gates, dark inside, with a lintel and two towers each.
  for (const a of [0, -Math.PI]) {
    for (const s of [-1, 1]) {
      box(1.5, 5.4, 1.7, a + s * 0.25, floorRadius + 0.65, 0, 0x826779)
      box(1.75, 0.35, 1.95, a + s * 0.25, floorRadius + 0.65, 5.4, 0xa58a92)
      for (const k of [-1, 1]) box(0.45, 0.55, 1.95, a + s * 0.25 + k * 0.045, floorRadius + 0.65, 5.75, 0x8f727f)
    }
    box(4.6, 1.15, 1.35, a, floorRadius + 0.75, 4.1, 0x76596d)
  }
  const stone = new T.Mesh(mergeGeometries(stones), mineral('stone'))
  stones.forEach((g) => g.dispose())
  stone.receiveShadow = true
  root.add(stone)
  // Each gate lets its dragon out of a glow of its own color.
  const glows = [left, right].map((tone, i) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(4.6, 4.3).rotateY(i ? -Math.PI / 2 : Math.PI / 2).translate((i ? 1 : -1) * (floorRadius + 1.15), 2.15, 0),
      new T.ShaderMaterial({
        uniforms: { tone: { value: tone }, time, much: { value: 0.35 } },
        vertexShader: 'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 at;uniform vec3 tone;uniform float time,much;${grain}
          void main(){
            float n=fbm(at*vec2(3.,2.)+vec2(0.,-time*.35));
            float low=smoothstep(1.05,0.,at.y+.5*n)*smoothstep(.62,.1,abs(at.x-.5));
            gl_FragColor=vec4(mix(vec3(.012,.008,.02),tone*1.1,low*much)+vec3(1.)*pow(low,3.)*much*.5,1.);
            #include <colorspace_fragment>
          }`,
      }),
    )
    root.add(m)
    return m
  })

  // Banners in the colors of the two sides.
  const cloth = new T.PlaneGeometry(1.25, 2.5, 6, 12).translate(0, -1.25, 0)
  const flags: { a: number; y: number; r: number; tone: T.Color; size: number }[] = []
  for (let i = 0; i < 44; i += 4) {
    const a = -Math.PI * 1.5 + ((i + 1.5) * TAU) / 44
    if (seen(a) && !isGate(a, 0.2)) flags.push({ a, y: top + 1.9, r: crown - 0.12, tone: Math.cos(a) < 0 ? left : right, size: 0.9 })
  }
  for (const a of [0, -Math.PI]) for (const s of [-1, 1]) flags.push({ a: a + s * 0.25, y: 5, r: floorRadius - 0.24, tone: a ? left : right, size: 1.15 })
  const banners = new T.InstancedMesh(
    cloth,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { time },
      vertexShader: `varying vec2 at;varying vec3 tone;uniform float time;
        void main(){at=uv;tone=instanceColor;vec3 p=position;float low=1.-uv.y;
          // The wind lifts it off the wall and never pushes it into the stone.
          p.z+=low*(.17+.15*sin(time*2.3+p.y*2.4+instanceMatrix[3].x));p.x+=.05*low*sin(time*1.7+instanceMatrix[3].z);
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec2 at;varying vec3 tone;
        void main(){
          float point=.13*abs(at.x-.5)*2.;
          if(at.y<.13-point)discard;
          vec2 p=(at-vec2(.5,.56))*vec2(1.,2.);
          // A claw mark of three strokes.
          float claw=0.;
          for(int i=-1;i<2;i++){float x=p.x-.17*float(i)-.12*p.y;claw=max(claw,smoothstep(.05,.02,abs(x)+.09*abs(p.y)*abs(p.y)*4.)*step(abs(p.y),.42));}
          float hem=smoothstep(.07,.05,min(at.x,1.-at.x));
          vec3 c=mix(tone*tone*.62,tone*.2,.55*at.y);
          c=mix(c,vec3(1.,.82,.45)*.8,max(.9*claw,hem));
          gl_FragColor=vec4(c*(.75+.35*at.x),1.);
          #include <colorspace_fragment>
        }`,
    }),
    flags.length,
  )
  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    p = new T.Vector3(),
    s = new T.Vector3()
  flags.forEach(({ a, y, r, tone, size }, i) => {
    q.setFromAxisAngle(up, -a - Math.PI / 2)
    banners.setMatrixAt(i, m.compose(p.set(Math.cos(a) * r, y, Math.sin(a) * r), q, s.setScalar(size)))
    banners.setColorAt(i, tone)
  })
  root.add(banners)

  // Fires on the wall.
  const fires: [number, number, T.Color][] = []
  for (const a of [-0.42, -0.95, -Math.PI + 0.42, -Math.PI + 0.95, 0.42, -Math.PI - 0.42]) fires.push([a, floorRadius + 0.32, Math.cos(a) < 0 ? left : right])
  const bowls: T.BufferGeometry[] = []
  for (const [a, r] of fires) bowls.push(new T.CylinderGeometry(0.36, 0.17, 0.42, 10).translate(Math.cos(a) * r, 1.78, Math.sin(a) * r))
  const bowl = new T.Mesh(mergeGeometries(bowls), new T.MeshStandardMaterial({ color: 0x3a2c34, roughness: 0.5, metalness: 0.5 }))
  bowls.forEach((g) => g.dispose())
  root.add(bowl)
  const tongues = 9,
    flame = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { time, thrill },
        vertexShader: `varying vec2 at;varying vec3 tone;varying float u;uniform float time,thrill;
          void main(){at=uv*2.-1.;tone=instanceColor;
            float k=instanceMatrix[0][0];u=fract(time*(.8+.5*fract(k*7.1))+k*3.7);
            vec4 v=modelViewMatrix*vec4(instanceMatrix[3].xyz+vec3(.16*sin(k*40.)*(1.-u)+.1*u*sin(time*3.+k*9.),u*(1.1+.7*thrill),.16*cos(k*40.)*(1.-u)),1.);
            v.xy+=position.xy*(.92*(1.-.72*u)*(.8+.3*thrill));
            gl_Position=projectionMatrix*v;}`,
        fragmentShader: `varying vec2 at;varying vec3 tone;varying float u;
          void main(){float r=length(at);if(r>1.)discard;float a=pow(1.-r,1.6)*(1.-u)*smoothstep(0.,.12,u);
            gl_FragColor=vec4(mix(tone,vec3(1.,.95,.8),.6*pow(1.-r,3.)*(1.-u)),a*.8);
            #include <colorspace_fragment>}`,
      }),
      fires.length * tongues,
    )
  fires.forEach(([a, r, tone], i) => {
    for (let k = 0; k < tongues; k++) {
      // The scale only carries a number of its own for every tongue.
      m.makeScale((i * tongues + k + 1) / (fires.length * tongues + 1), 1, 1).setPosition(Math.cos(a) * r, 2, Math.sin(a) * r)
      flame.setMatrixAt(i * tongues + k, m)
      flame.setColorAt(i * tongues + k, tone)
    }
  })
  flame.frustumCulled = false
  root.add(flame)

  scene.add(root)

  return {
    root,
    left,
    right,
    fires,
    // `heat` lets the fires and the ring in the sand flare up, `mood` darkens the sky for the last blow.
    update(t: number, heat: number, mood: number, gates: [number, number]) {
      time.value = t
      thrill.value = heat
      lit.value = Math.min(1, 0.25 + heat)
      ;(dome.material as T.ShaderMaterial).uniforms.mood.value = mood
      glows.forEach((g, i) => ((g.material as T.ShaderMaterial).uniforms.much.value = gates[i]))
    },
    dispose() {
      root.traverse((o) => {
        if (!(o instanceof T.Mesh)) return
        o.geometry.dispose()
        ;(o.material as T.Material).dispose()
        if (o instanceof T.InstancedMesh) o.dispose()
      })
      root.removeFromParent()
    },
  }
}
