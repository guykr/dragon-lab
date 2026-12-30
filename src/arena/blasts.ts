import * as T from 'three'
import { random } from '../dna.ts'
import { bursts } from '../sparks.ts'
import { weather } from './weather.ts'

// Everything that flies, glows and bursts in a fight. Three draw calls hold all of it: soft
// puffs, beams and small motes, plus one for what grows out of the ground. The shaders move
// each particle by its age alone, so a fight can be entered at any moment.

// How long a breath is on its way.
export const pace = (strong: boolean) => (strong ? 0.26 : 0.36)
export type Look = 'smoke' | 'fire' | 'spark' | 'heart' | 'ring' | 'star' | 'drop' | 'feather' | 'orb' | 'comet' | 'claw' | 'glint' | 'dome' | 'bead'
const looks: Look[] = ['smoke', 'fire', 'spark', 'heart', 'ring', 'star', 'drop', 'feather', 'orb', 'comet', 'claw', 'glint', 'dome', 'bead']
export type Puff = {
  look: Look
  at: T.Vector3
  velocity?: T.Vector3
  life: number
  // How wide it starts and ends.
  from: number
  to: number
  color: T.Color
  drag?: number
  lift?: number
  delay?: number
  // 1 adds light, 0 covers what lies behind.
  glow?: number
  alpha?: number
  // Lies on the ground, or stands across the way of a blow.
  flat?: boolean | 'across'
}
type Beam = { a: T.Vector3; b: T.Vector3; life: number; wide: number; color: T.Color; bolt?: boolean; delay?: number }

const noise = `
  float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float cloud(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  float puffy(vec2 p){return .55*cloud(p)+.3*cloud(p*2.1+7.)+.15*cloud(p*4.3+3.);}`

// Light and cover in one pass: the color is worth its alpha already, and what only adds
// light leaves no alpha behind.
const blending = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor } as const

function store(geometry: T.InstancedBufferGeometry, name: string, n: number, capacity: number) {
  const a = new T.InstancedBufferAttribute(new Float32Array(capacity * n), n)
  a.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute(name, a)
  return a
}
const quad = (capacity: number) => {
  const plane = new T.PlaneGeometry(2, 2),
    g = new T.InstancedBufferGeometry()
  g.setIndex(plane.index)
  g.setAttribute('position', plane.attributes.position)
  g.instanceCount = capacity
  return g
}

function puffs(capacity: number, clock: { value: number }) {
  const geometry = quad(capacity),
    origin = store(geometry, 'origin', 3, capacity),
    velocity = store(geometry, 'velocity', 3, capacity),
    tint = store(geometry, 'tint', 4, capacity), // color, glow
    span = store(geometry, 'span', 4, capacity), // birth, life, from, to
    kind = store(geometry, 'kind', 4, capacity), // look, drag, lift, random
    more = store(geometry, 'more', 2, capacity), // alpha, flat
    all = [origin, velocity, tint, span, kind, more]
  const material = new T.ShaderMaterial({
    ...blending,
    side: T.DoubleSide,
    uniforms: { clock },
    vertexShader: `
      uniform float clock;
      attribute vec3 origin,velocity;
      attribute vec4 tint,span,kind;
      attribute vec2 more;
      varying vec4 color,info;
      varying vec2 at;
      varying float strength,ground,large;
      void main(){
        float age=clock-span.x,u=age/max(span.y,.001);
        if(span.y<=0.||u<0.||u>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
        float slow=exp(-kind.y*age);
        vec3 p=origin+velocity*(kind.y>.01?(1.-slow)/kind.y:age);
        p.y+=.5*kind.z*age*age;
        if(kind.x!=4.)p.y=max(p.y,.04);
        float size=mix(span.z,span.w,1.-pow(1.-u,2.2));
        color=tint;info=vec4(u,kind.x,kind.w,age);strength=more.x;at=position.xy;large=size;ground=1.;
        if(more.y>.5){
          vec3 side=more.y>1.5?position.x*vec3(-.6,0.,.8):vec3(position.x,0.,0.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p+size*(side+(more.y>1.5?vec3(0.,position.y,0.):vec3(0.,0.,-position.y))),1.);
          return;
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        float spin=kind.x==3.?.35*sin(age*5.+kind.w*6.):(kind.w-.5)*(kind.x==7.?9.:2.6)*(age+.6)+(kind.x==5.||kind.x==7.?kind.w*6.28:kind.w*6.28);
        if(kind.x==11.)spin=.5*(kind.w-.5);
        if(kind.x==8.||kind.x==12.)spin=0.;
        if(kind.x==2.||kind.x==6.||kind.x==9.||kind.x==10.||kind.x==13.){
          vec2 flow=(modelViewMatrix*vec4(velocity*slow+vec3(0.,kind.z*age,0.),0.)).xy;
          spin=atan(flow.y,flow.x+.0001);
        }
        float c=cos(spin),s=sin(spin);
        vec2 off=mat2(c,s,-s,c)*((position.xy-(kind.x==9.?vec2(.6,0.):vec2(0.)))*size*(kind.x==2.?vec2(1.,.16):kind.x==6.?vec2(1.,.55):kind.x==9.?vec2(2.6,.9):kind.x==13.?vec2(1.,.62):vec2(1.)));
        view.xy+=off;
        // Clouds thin out toward the sand instead of being cut off by it.
        ground=(p.y+off.x*viewMatrix[1][0]+off.y*viewMatrix[1][1])/max(.12,.45*size);
        // Nothing large may cover the lens.
        strength*=smoothstep(.6,2.2,-view.z);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      varying vec4 color,info;
      varying vec2 at;
      varying float strength,ground,large;
      ${noise}
      void main(){
        float u=info.x,look=info.y,r=length(at),alpha=0.;
        vec3 rgb=color.rgb;
        if(look<.5){
          if(r>1.)discard;
          float n=puffy(at*2.1+info.z*31.+vec2(0.,-u));
          alpha=smoothstep(1.,.12,r+.62*(n-.45))*smoothstep(1.,.7,r)*(1.-smoothstep(.25,1.,u))*smoothstep(0.,.08,u)*smoothstep(-.1,.9,ground);
          rgb*=.74+.5*n+.22*at.y;
        }else if(look<1.5){
          if(r>1.)discard;
          float n=puffy(at*2.4+info.z*47.+vec2(0.,-1.6*u));
          float body=smoothstep(1.,.05,r+.8*(n-.42)+.5*u*u);
          float heat=body*(1.-.8*u)*(.7+.7*n);
          rgb=mix(color.rgb*vec3(.5,.24,.2),color.rgb,smoothstep(.05,.42,heat));
          rgb=mix(rgb,mix(color.rgb,vec3(1.,.96,.78),.82),smoothstep(.42,.95,heat));
          alpha=body*smoothstep(1.,.8,r)*(1.-smoothstep(.5,1.,u))*smoothstep(0.,.06,u)*smoothstep(-.1,.7,ground);
        }else if(look<2.5){
          float core=exp(-at.y*at.y*9.)*smoothstep(1.,.2,abs(at.x));
          alpha=core*(1.-u);
          rgb=mix(rgb,vec3(1.),.45*core);
        }else if(look<3.5){
          vec2 p=at*1.15;p.y=p.y*1.05+.12;
          p.y-=.62*sqrt(abs(p.x)+.02)*.9;
          float d=length(p*vec2(.95,1.12));
          alpha=smoothstep(.74,.66,d)*(1.-smoothstep(.72,1.,u));
          rgb=mix(rgb,vec3(1.),.5*smoothstep(.28,.05,length(at-vec2(-.34,.34))));
        }else if(look<4.5){
          // A front that runs outward, thin and uneven, with a torn veil behind it.
          if(r>1.)discard;
          vec2 dir=at/max(r,.001);
          float n=cloud(dir*3.2+info.z*31.),fine=cloud(dir*13.+info.z*17.);
          float wide=(.014+.03*n)+.022/max(large,.4),edge=(r-.93+.025*n)/wide;
          float line=exp(-edge*edge*(edge>0.?3.:.8));
          float veil=smoothstep(.3,.92,r)*smoothstep(1.,.92,r)*(.2+.8*fine)*(.35+.65*n);
          alpha=(line*(.55+.6*n)+.42*veil*(1.-u))*pow(1.-u,1.35)*smoothstep(0.,.05,u);
          rgb=mix(rgb,vec3(1.),.42*line*(1.-u));
        }else if(look<5.5){
          float a=mod(atan(at.y,at.x)+1.5708,1.25664)-.62832;
          float d=r*cos(a)+1.5*r*abs(sin(a));
          alpha=smoothstep(.86,.74,d)*(1.-smoothstep(.7,1.,u));
          alpha=max(alpha,.45*pow(max(0.,1.-r),2.)*(1.-u));
          rgb=mix(rgb,vec3(1.),smoothstep(.4,.05,r)*.7);
        }else if(look<6.5){
          float n=puffy(at*vec2(2.,3.)+info.z*23.);
          float d=length(at*vec2(1.,1.25))+.4*(n-.5);
          alpha=smoothstep(.95,.7,d)*(1.-smoothstep(.55,1.,u));
          rgb=mix(rgb*.75,vec3(1.),.75*smoothstep(.62,.95,n+.25*at.y)+.35*smoothstep(.6,.9,d));
        }else if(look>12.5){
          // A drop of water in the light, drawn out along its way.
          float w=.92*sqrt(max(0.,1.-at.x*at.x))*smoothstep(-1.1,.5,at.x);
          float d=abs(at.y)/max(w,.01);
          alpha=smoothstep(1.,.7,d)*(1.-smoothstep(.6,1.,u))*(.6+.4*d*d);
          rgb=mix(rgb*(.62+.35*at.y),vec3(1.),.4*smoothstep(.55,1.,d)+.9*smoothstep(.34,.1,length((at-vec2(.35,.34))*vec2(1.,1.3))));
        }else if(look>11.5){
          // A dome of light: clear in the middle, bright at the rim, made of six-sided plates.
          if(r>1.)discard;
          float z=sqrt(1.-r*r),rim=pow(1.-z,1.8);
          vec2 q=at/(1.+.55*z)*7.;
          vec2 g=vec2(1.,1.732),h=.5*g,c1=mod(q,g)-h,c2=mod(q-h,g)-h,c=dot(c1,c1)<dot(c2,c2)?c1:c2;
          c=abs(c);
          float plate=smoothstep(.41,.5,max(c.x,dot(c,vec2(.5,.866))));
          float wave=exp(-pow((r-1.5*u)*4.5,2.));
          alpha=(rim*.85+.05+plate*(.1+.6*wave)+.16*wave)*smoothstep(1.,.965,r)*smoothstep(0.,.08,u)*(1.-smoothstep(.45,1.,u))*smoothstep(-.2,.5,ground);
          rgb=mix(rgb,vec3(1.),.4*rim+.5*plate*wave);
        }else if(look>10.5){
          // Four points of light.
          vec2 q=abs(at);
          float ray=exp(-q.y*(16.+22.*q.x))*pow(max(0.,1.-q.x),1.6)+exp(-q.x*(16.+22.*q.y))*pow(max(0.,1.-q.y),1.6);
          float core=pow(max(0.,1.-r),4.);
          alpha=(ray+core*1.2)*pow(1.-u,1.3);
          rgb=mix(rgb,vec3(1.),clamp(.8*ray+core,0.,1.)*.85);
        }else if(look>9.5){
          // Three claws are drawn through the air, one after the other.
          for(int i=0;i<3;i++){
            float k=float(i)-1.,y=at.y-.4*k-.2*(1.-at.x*at.x)+.08;
            float x=at.x+.12*k*k,done=smoothstep(0.,.4,u-.05*float(i))*2.4-1.2;
            float w=.115*(1.-.25*k*k)*pow(max(0.,1.-x*x),.8);
            float cut=smoothstep(w,w*.25,abs(y))*smoothstep(done+.05,done-.25,x)*smoothstep(.45+.5*(x*.5+.5),.0,u-.42);
            alpha=max(alpha,cut);
            rgb=mix(rgb,vec3(1.),cut*smoothstep(w*.55,0.,abs(y)));
          }
          alpha*=1.-smoothstep(.72,1.,u);
        }else if(look>8.5){
          // A burning head and a tail that frays.
          float x=(at.x+1.)/1.6;
          float n=puffy(vec2(at.x*3.2-info.w*9.,at.y*1.7+info.z*19.));
          float w=.08+.62*smoothstep(0.,1.05,x);
          float tail=smoothstep(1.,.1,abs(at.y)/w+.75*(n-.4))*pow(clamp(x,0.,1.),1.3)*smoothstep(.95,.6,at.x);
          float head=length((at-vec2(.6,0.))*vec2(2.9,1.));
          float ball=smoothstep(.62,.3,head),halo=.6*pow(max(0.,1.-head),2.);
          alpha=max(max(.85*tail,ball),halo)*(1.-smoothstep(.85,1.,u));
          rgb=mix(rgb*(.55+.8*n),vec3(1.),.75*smoothstep(.42,.05,head)+.35*tail*smoothstep(.5,.0,abs(at.y)/w)*x);
        }else if(look>7.5){
          // A ball of an element that turns, with light around it.
          float z=sqrt(max(0.,1.-r*r/.36));
          vec2 q=at/(.55+.45*z);
          float turn=info.w*5.+info.z*6.;
          float n=puffy(q*3.3+vec2(turn*.55,-turn*.3)),n2=puffy(q*4.6-vec2(turn*.4,turn*.6)+9.);
          float body=smoothstep(.6,.57,r);
          vec3 inside=mix(rgb*rgb*.42,rgb,smoothstep(.3,.6,n));
          inside=mix(inside,rgb*.5+.62,smoothstep(.035,.0,abs(n2-.5))*z*.8+.45*pow(1.-z,2.2));
          inside+=.35*smoothstep(.22,.0,length(at-vec2(-.2,.24)));
          float halo=pow(clamp((1.-r)/.42,0.,1.),2.2)*(1.-body);
          rgb=mix(rgb,inside,body);
          alpha=max(body,.62*halo)*(1.-smoothstep(.9,1.,u))*smoothstep(0.,.08,u);
        }else{
          // A feather or a leaf: a slim body with a pale shaft.
          float w=.3*sqrt(max(0.,1.-at.x*at.x))*(1.-.35*at.x);
          alpha=smoothstep(w,w-.08,abs(at.y))*(1.-smoothstep(.7,1.,u));
          rgb=mix(rgb*(.75+.3*at.x),vec3(1.),.5*exp(-abs(at.y)*30.));
        }
        alpha=clamp(alpha*strength,0.,1.);
        if(alpha<.004)discard;
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*alpha*(1.+.25*color.a),alpha*(1.-color.a));
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 6
  let next = 0
  return {
    mesh,
    add(list: Puff[], rng: () => number) {
      const now = clock.value
      for (const { look, at, velocity: v, life, from, to, color, drag = 0, lift = 0, delay = 0, glow = 0, alpha = 1, flat } of list) {
        origin.setXYZ(next, at.x, at.y, at.z)
        velocity.setXYZ(next, v?.x ?? 0, v?.y ?? 0, v?.z ?? 0)
        tint.setXYZW(next, color.r, color.g, color.b, glow)
        span.setXYZW(next, now + delay, life, from, to)
        kind.setXYZW(next, looks.indexOf(look), drag, lift, rng())
        more.setXY(next, alpha, flat === 'across' ? 2 : +!!flat)
        for (const a of all) a.addUpdateRange(next * a.itemSize, a.itemSize)
        next = (next + 1) % capacity
      }
      for (const a of all) a.needsUpdate = true
    },
    clear() {
      span.array.fill(0)
      span.clearUpdateRanges()
      span.needsUpdate = true
    },
  }
}

function beams(capacity: number, clock: { value: number }) {
  const plane = new T.PlaneGeometry(1, 2, 60, 1).translate(0.5, 0, 0),
    geometry = new T.InstancedBufferGeometry()
  geometry.setIndex(plane.index)
  geometry.setAttribute('position', plane.attributes.position)
  geometry.instanceCount = capacity
  const a0 = store(geometry, 'a0', 3, capacity),
    b0 = store(geometry, 'b0', 3, capacity),
    tint = store(geometry, 'tint', 4, capacity), // color, bolt
    span = store(geometry, 'span', 4, capacity), // birth, life, width, random
    all = [a0, b0, tint, span]
  const material = new T.ShaderMaterial({
    ...blending,
    side: T.DoubleSide,
    uniforms: { clock },
    vertexShader: `
      uniform float clock;
      attribute vec3 a0,b0;
      attribute vec4 tint,span;
      varying vec4 color,info;
      varying vec2 at;
      float hash(float n){return fract(sin(n*91.7)*437.5);}
      void main(){
        float age=clock-span.x,u=age/max(span.y,.001);
        if(span.y<=0.||u<0.||u>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
        at=position.xy;color=tint;info=vec4(u,tint.a,span.w,length(b0-a0));
        vec4 a=modelViewMatrix*vec4(a0,1.),b=modelViewMatrix*vec4(b0,1.);
        vec4 p=mix(a,b,position.x);
        vec2 along=normalize((b.xy-a.xy)+vec2(1.e-4));
        vec2 across=vec2(-along.y,along.x);
        if(tint.a>.5){
          // It jumps to a new path a few times while it lasts.
          float frame=floor(age*26.)*17.+span.w*50.,n=0.;
          for(int i=0;i<3;i++){
            float x=position.x*(i==0?6.:i==1?15.:30.),k=floor(x)+frame+31.*float(i);
            n+=(mix(hash(k),hash(k+1.),fract(x))-.5)*(i==0?1.:i==1?.5:.22);
          }
          p.xy+=across*n*.15*length(b0-a0)*smoothstep(0.,.08,position.x)*smoothstep(1.,.92,position.x);
          p.xy+=across*position.y*span.z*(.7+.6*hash(floor(position.x*30.)+frame));
        }else p.xy+=across*position.y*span.z*(1.+.12*sin(age*60.+position.x*9.));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec4 color,info;
      varying vec2 at;
      ${noise}
      void main(){
        float u=info.x,y=abs(at.y),alpha;
        vec3 rgb=color.rgb;
        if(info.y>.5){
          float core=exp(-y*y*170.);
          alpha=core+.55*exp(-y*4.2)*smoothstep(1.,.5,y);
          rgb=mix(rgb,vec3(1.),core);
          alpha*=1.-u*u;
        }else{
          float n=cloud(vec2(at.x*info.w*1.6-u*9.,at.y*2.+info.z*9.));
          float core=exp(-y*y*(44.+30.*n)),n2=cloud(vec2(at.x*info.w*3.-u*22.,at.y*5.+info.z*5.));
          alpha=(core*.9+.62*exp(-y*3.)*(.3+1.1*n*n2+.3*n))*smoothstep(1.,.6,y)*smoothstep(0.,.03,at.x);
          rgb=mix(rgb,vec3(1.),.8*core);
          alpha*=smoothstep(0.,.12,u)*(1.-smoothstep(.65,1.,u));
        }
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*clamp(alpha,0.,1.),0.);
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 7
  let next = 0
  return {
    mesh,
    add({ a, b, life, wide, color, bolt, delay = 0 }: Beam, rng: () => number) {
      a0.setXYZ(next, a.x, a.y, a.z)
      b0.setXYZ(next, b.x, b.y, b.z)
      tint.setXYZW(next, color.r, color.g, color.b, +!!bolt)
      span.setXYZW(next, clock.value + delay, life, wide, rng())
      for (const x of all) x.needsUpdate = true
      next = (next + 1) % capacity
    },
    clear() {
      span.array.fill(0)
      span.needsUpdate = true
    },
  }
}

// Ice, flowers, rock or fire that shoots up out of the sand where a blow lands, and sinks back.
function growths(capacity: number, clock: { value: number }) {
  const crystal = new T.ConeGeometry(0.2, 1.3, 6, 1).translate(0, 0.35, 0).toNonIndexed(),
    flower = new T.BufferGeometry(),
    spots: number[] = [],
    paint: number[] = []
  const petal = (a: number, r: number, y: number, dark: number) => {
    const p = (b: number, q: number, h: number) => spots.push(Math.cos(b) * q, h, Math.sin(b) * q)
    p(a, 0.03, y), p(a + 0.5, 0.7 * r, y + 0.1), p(a, r, y + 0.2)
    p(a, 0.03, y), p(a, r, y + 0.2), p(a - 0.5, 0.7 * r, y + 0.1)
    for (const c of [0.5, 1, 1.2, 0.5, 1.2, 1]) paint.push(c * dark, c * dark, c * dark)
  }
  for (let i = 0; i < 6; i++) petal(i * 1.047, 0.34, 0.6, 1)
  for (let i = 0; i < 6; i++) petal(i * 1.047 + 0.5, 0.2, 0.64, 1.3)
  // The stem is green whatever color the flower has.
  for (let i = 0; i < 4; i++) {
    const [a, b] = [i * 1.571, (i + 1) * 1.571]
    for (const [x, h] of [[a, -0.1], [b, -0.1], [a, 0.62], [b, -0.1], [b, 0.62], [a, 0.62]]) {
      spots.push(0.035 * Math.cos(x), h, 0.035 * Math.sin(x))
      paint.push(-1, -1, -1)
    }
  }
  flower.setAttribute('position', new T.Float32BufferAttribute(spots, 3))
  flower.setAttribute('shade', new T.Float32BufferAttribute(paint, 3))
  const flat = crystal.attributes.position
  crystal.setAttribute('shade', new T.Float32BufferAttribute(Float32Array.from({ length: flat.count * 3 }, (_, i) => 0.55 + 0.6 * Math.max(0, flat.getY(Math.floor(i / 3)))), 3))
  const make = (source: T.BufferGeometry, clear: boolean) => {
    const geometry = new T.InstancedBufferGeometry()
    geometry.setAttribute('position', source.attributes.position)
    geometry.setAttribute('shade', source.attributes.shade)
    geometry.instanceCount = capacity
    const origin = store(geometry, 'origin', 3, capacity),
      tint = store(geometry, 'tint', 3, capacity),
      span = store(geometry, 'span', 4, capacity), // birth, life, size, random
      lean = store(geometry, 'lean', 2, capacity),
      all = [origin, tint, span, lean]
    const material = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { clock },
      vertexShader: `
        uniform float clock;
        attribute vec3 origin,tint,shade;
        attribute vec4 span;
        attribute vec2 lean;
        varying vec3 color,at;
        void main(){
          float age=clock-span.x,u=age/max(span.y,.001);
          if(span.y<=0.||u<0.||u>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
          // Pops out a little too far, settles, and sinks away.
          float t=min(1.,age/.26),pop=1.+2.3*pow(t-1.,3.)+1.3*pow(t-1.,2.);
          pop*=1.-smoothstep(.8,1.,u);
          vec3 p=position*span.z*vec3(min(1.,pop*1.3),pop,min(1.,pop*1.3));
          float c=cos(span.w*6.28),s=sin(span.w*6.28);
          p.xz=mat2(c,s,-s,c)*p.xz;
          p.xz+=lean*p.y;
          color=shade.x<0.?vec3(.075,.2,.05)*(.6+.9*position.y):tint*shade;
          vec4 view=modelViewMatrix*vec4(origin+p,1.);
          at=view.xyz;
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader: `
        varying vec3 color,at;
        void main(){
          vec3 n=normalize(cross(dFdx(at),dFdy(at)));
          float light=.55+.5*max(0.,dot(n,normalize(vec3(-.4,.75,.5))));
          float rim=pow(1.-abs(n.z),2.);
          gl_FragColor=vec4(color*light+rim*color*${clear ? '.8' : '.15'}+${clear ? '.5*pow(max(0.,dot(n,normalize(vec3(-.3,.5,.8)))),14.)' : '0.'},1.);
          #include <colorspace_fragment>
        }`,
    })
    const mesh = new T.Mesh(geometry, material)
    mesh.frustumCulled = false
    let next = 0
    return {
      mesh,
      add(at: T.Vector3, size: number, life: number, color: T.Color, tilt: [number, number], delay: number, rng: () => number) {
        origin.setXYZ(next, at.x, 0, at.z)
        tint.setXYZ(next, color.r, color.g, color.b)
        span.setXYZW(next, clock.value + delay, life, size, rng())
        lean.setXY(next, ...tilt)
        for (const a of all) a.needsUpdate = true
        next = (next + 1) % capacity
      },
      clear() {
        span.array.fill(0)
        span.needsUpdate = true
      },
    }
  }
  // A vine bends over at the top and carries thorns.
  const vine = new T.BufferGeometry(),
    bark: number[] = [],
    tones: number[] = [],
    bend = (y: number) => [0.42 * y * y - 0.1 * Math.sin(y * 7), 1.12 * y - 0.3 * y ** 3]
  const corner = (y: number, a: number, r: number) => {
    const [x, h] = bend(Math.max(0, y))
    bark.push(x + Math.cos(a) * r, h + (y < 0 ? y : 0), Math.sin(a) * r)
    const c = 0.6 + 0.5 * Math.max(0, y)
    tones.push(c, c, c)
  }
  const thick = (k: number) => 0.06 * (1 - k / 8) ** 0.7 + 0.004
  for (let k = 0; k < 8; k++)
    for (let i = 0; i < 5; i++) {
      const [a, b] = [i * 1.2566, (i + 1) * 1.2566],
        [y, z] = [k / 8 - (k ? 0 : 0.1), (k + 1) / 8]
      corner(y, a, thick(k)), corner(y, b, thick(k)), corner(z, a, thick(k + 1))
      corner(y, b, thick(k)), corner(z, b, thick(k + 1)), corner(z, a, thick(k + 1))
    }
  for (let i = 0; i < 6; i++) {
    const y = 0.2 + 0.12 * i,
      a = i * 2.4,
      [x, h] = bend(y)
    corner(y - 0.035, a, 0.05), corner(y + 0.035, a, 0.05)
    bark.push(x + 0.16 * Math.cos(a), h + 0.07, 0.16 * Math.sin(a))
    tones.push(1.5, 1.5, 1.2)
  }
  vine.setAttribute('position', new T.Float32BufferAttribute(bark, 3))
  vine.setAttribute('shade', new T.Float32BufferAttribute(tones, 3))
  return { crystals: make(crystal, true), flowers: make(flower, false), vines: make(vine, false) }
}

const color = (...list: number[]) => list.map((c) => new T.Color(c))
// Deep, main, light and pale tone of every element.
export const tones = [
  color(0xc2427a, 0xff7fae, 0xffc2d8, 0xfff0b8),
  color(0xc42a08, 0xff6a14, 0xffa830, 0xffe9a0),
  color(0x3a86d8, 0x7cc8ff, 0xc9efff, 0xffffff),
  color(0x5a2be0, 0x9a5cff, 0x6fd6ff, 0xf2e8ff),
  color(0x0e6fc0, 0x25b4ee, 0x86ecf6, 0xf2ffff),
]
const sand = new T.Color(0xb58a62),
  pink = new T.Color(0xff5d92),
  gold = new T.Color(0xffd34a),
  leaf = new T.Color(0x6fc24a),
  greens = color(0x4f9a35, 0x2f7434, 0x6e5a2c)

export type Blasts = ReturnType<typeof blasts>
export function blasts(scene: T.Scene) {
  const clock = { value: 0 },
    soft = puffs(1500, clock),
    rays = beams(64, clock),
    air = weather(clock),
    { crystals, flowers, vines } = growths(150, clock),
    motes = bursts(1500)
  let seed = 1,
    beat = false
  let rng = random(seed)
  motes.points.renderOrder = 8
  // One lamp follows whatever is brightest, so fire shines on scales and sand.
  const lamp = new T.PointLight(0xffffff, 0, 14, 1.6)
  scene.add(...air.meshes, soft.mesh, rays.mesh, crystals.mesh, flowers.mesh, vines.mesh, motes.points, lamp)
  const shine = (at: T.Vector3, tone: T.Color, power: number) => {
    if (power < lamp.intensity * 0.8) return
    lamp.position.copy(at)
    lamp.position.z += 0.7
    lamp.position.y += 0.25
    lamp.color.copy(tone)
    lamp.intensity = power
  }
  const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
  const ball = () => {
    const y = 2 * rng() - 1,
      a = 6.2832 * rng(),
      r = Math.sqrt(1 - y * y)
    return v(r * Math.cos(a), y, r * Math.sin(a))
  }
  const around = (at: T.Vector3, r: number) => ball().multiplyScalar(r * rng()).add(at)
  const pick = <X>(list: X[]) => list[Math.floor(rng() * list.length)]
  const puff = (...list: Puff[]) => soft.add(list, rng)
  const many = (n: number, one: (i: number) => Puff) => soft.add(Array.from({ length: n }, (_, i) => one(i)), rng)
  const sparkle = (element: number, n: number, at: T.Vector3, way: T.Vector3 | undefined, speed: number, size: number, life = 0.8) =>
    motes.emit(element, seed, n, (r) => {
      const y = 2 * r() - 1,
        a = 6.2832 * r(),
        q = Math.sqrt(1 - y * y),
        out = v(q * Math.cos(a), y, q * Math.sin(a))
      if (way) out.multiplyScalar(0.45).add(way)
      else out.y += 0.35
      return { at: at.clone(), velocity: out.multiplyScalar(speed * (0.4 + 0.9 * r())), size: size * (0.6 + 0.9 * r()), life: life * (0.7 + 0.7 * r()), delay: 0.06 * r() }
    })

  // One moment of a stream from the jaws to the foe. Called again and again while it lasts.
  // It arrives `pace(strong)` seconds after it left, however far that is.
  function stream(element: number, from: T.Vector3, to: T.Vector3, size: number, strong: boolean) {
    const [deep, main, light, pale] = tones[element],
      way = to.clone().sub(from),
      far = way.length()
    shine(from.clone().lerp(to, 0.6), main, 14 + 9 * rng())
    way.normalize()
    const life = pace(strong) * (0.94 + 0.12 * rng()),
      speed = far / life
    const cast = () => way.clone().addScaledVector(ball(), 0.07).multiplyScalar(speed * (0.92 + 0.16 * rng()))
    if (element === 3) {
      // Lightning needs no time to get there.
      rays.add({ a: from, b: around(to, 0.4 * size), life: 0.13, wide: 0.3 * size, color: rng() < 0.5 ? main : light, bolt: true }, rng)
      puff({ look: 'smoke', at: around(from, 0.1), life: 0.16, from: 0.3 * size, to: 0.6 * size, color: main, glow: 1, alpha: 0.3 })
      sparkle(3, 5, around(to, 0.5 * size), undefined, 3.5, 0.3 * size, 0.45)
      return
    }
    const n = strong ? 5 : 3
    if (element === 1)
      many(n, () => ({ look: 'fire', at: around(from, 0.08 * size), velocity: cast(), life: life * (1.05 + 0.4 * rng()), from: 0.16 * size, to: (0.75 + 0.45 * rng()) * size, color: pick([main, light, deep]), lift: 1.8, glow: 0.72, alpha: 0.95 }))
    else if (element === 2) {
      many(n, () => ({ look: 'smoke', at: around(from, 0.08 * size), velocity: cast(), life: life * (1.1 + 0.5 * rng()), from: 0.14 * size, to: (0.65 + 0.5 * rng()) * size, color: pick([main, light, light]), glow: 0.12, alpha: 0.5 }))
      many(2, () => ({ look: 'spark', at: from.clone(), velocity: cast(), life: life * 1.05, from: 0.3 * size, to: 0.34 * size, color: pale, glow: 1 }))
      sparkle(2, 4, from, way, speed * 0.9, 0.24 * size, life * 1.3)
    } else if (element === 4) {
      many(n + 2, () => ({ look: 'drop', at: around(from, 0.07 * size), velocity: cast().add(v(0, 0.9, 0)), life: life * 1.12, from: 0.17 * size, to: (0.4 + 0.26 * rng()) * size, color: pick([main, light, deep, main]), lift: -3, glow: 0.15, alpha: 0.9 }))
      sparkle(4, 4, from, way, speed * 0.85, 0.22 * size, life * 1.4)
    } else {
      many(n, (i) => ({ look: i % 2 ? 'feather' : 'smoke', at: around(from, 0.1 * size), velocity: cast(), life: life * (1.1 + 0.5 * rng()), from: 0.16 * size, to: (i % 2 ? 0.26 : 0.8) * size, color: i % 2 ? leaf : pick([light, main, pale]), glow: i % 2 ? 0 : 0.35, alpha: i % 2 ? 1 : 0.42 }))
      sparkle(0, 9, from, way, speed * 0.9, 0.34 * size, life * 1.6)
    }
  }
  const ring = (at: T.Vector3, size: number, tone: T.Color, life = 0.6, delay = 0, y = 0.05) =>
    puff({ look: 'ring', at: v(at.x, y, at.z), life, from: 0.2 * size, to: size, color: tone, glow: 1, flat: true, delay })
  // Sand that is kicked up, all around or to one side.
  function dust(at: T.Vector3, size: number, n: number, way?: T.Vector3) {
    many(n, () => {
      const a = 6.2832 * rng(),
        out = way ? way.clone().addScaledVector(ball(), 0.6) : v(Math.cos(a), 0, Math.sin(a))
      out.y = 0.12 + 0.35 * rng()
      return { look: 'smoke', at: v(at.x + 0.3 * out.x * size, 0.1, at.z + 0.3 * out.z * size), velocity: out.multiplyScalar(size * (1.4 + 2 * rng())), life: 0.6 + 0.7 * rng(), from: 0.18 * size, to: (0.55 + 0.5 * rng()) * size, color: sand, drag: 2.6, lift: 0.3, alpha: 0.42 }
    })
  }
  // What an element does where it breaks out of the sand.
  function sprout(element: number, at: T.Vector3, size: number, delay = 0) {
    const [deep, main, light, pale] = tones[element],
      low = v(at.x, 0.1, at.z)
    if (element === 1) {
      many(6, () => ({ look: 'fire', at: around(low, 0.24 * size), velocity: v((rng() - 0.5) * size, size * (1.6 + 2.6 * rng()), (rng() - 0.5) * size), life: 0.4 + 0.3 * rng(), from: 0.3 * size, to: 0.62 * size, color: pick([main, light, deep]), drag: 1.6, glow: 0.7, delay }))
    } else if (element === 2) {
      for (let i = 0; i < 3; i++) crystals.add(v(at.x + (rng() - 0.5) * 0.7 * size, 0, at.z + (rng() - 0.5) * 0.7 * size), size * (0.5 + 0.7 * rng()), 1.2 + 0.5 * rng(), pick([main, light, light]), [(rng() - 0.5) * 0.7, (rng() - 0.5) * 0.7], delay + 0.03 * i, rng)
      many(2, () => ({ look: 'smoke', at: around(low, 0.3 * size), velocity: v(0, 0.8, 0), life: 0.6, from: 0.3 * size, to: 0.9 * size, color: light, glow: 0.1, alpha: 0.4, delay }))
    } else if (element === 3) {
      rays.add({ a: v(at.x + (rng() - 0.5) * size, 1.6 + 2.2 * size, at.z), b: low, life: 0.2, wide: 0.34 * size, color: pick([main, light]), bolt: true, delay }, rng)
      many(5, () => ({ look: 'spark', at: low.clone(), velocity: ball().multiplyScalar(4 * size).setY(size * 4 * rng()), life: 0.3, from: 0.3 * size, to: 0.1 * size, color: pale, drag: 2, glow: 1, delay }))
    } else if (element === 4) {
      many(14, () => ({ look: 'bead', at: around(low, 0.2 * size), velocity: v((rng() - 0.5) * 1.5 * size, size * (2.4 + 3 * rng()), (rng() - 0.5) * 1.5 * size), life: 0.62, from: (0.1 + 0.1 * rng()) * size, to: 0.07 * size, color: pick([main, main, light, pale]), lift: -9, glow: 0.15, delay }))
    } else {
      for (let i = 0; i < 3; i++) flowers.add(v(at.x + (rng() - 0.5) * 0.8 * size, 0, at.z + (rng() - 0.5) * 0.8 * size), size * (0.5 + 0.55 * rng()), 1.4 + 0.5 * rng(), pick([main, light, pale]), [(rng() - 0.5) * 0.5, (rng() - 0.5) * 0.5], delay + 0.03 * i, rng)
      many(3, () => ({ look: 'feather', at: low.clone(), velocity: ball().multiplyScalar(1.6 * size).setY(size * 2.6), life: 0.9, from: 0.14 * size, to: 0.12 * size, color: leaf, drag: 1.6, lift: -1.4, delay }))
    }
    puff({ look: 'smoke', at: low, life: 0.5, from: 0.2 * size, to: 0.8 * size, color: sand, lift: 0.4, alpha: 0.35, delay })
  }
  // A blow of someone strong shakes the whole ring: a wave through the sand from stage 2,
  // eruptions all around from 3, and at 4 a column of light over it.
  function quake(element: number, at: T.Vector3, size: number, stage: number) {
    const [, main, light, pale] = tones[element]
    if (stage < 2) return
    ring(at, 5.4 * size, main, 0.8, 0.05)
    many(16, (i) => {
      const a = (6.2832 * i) / 16
      return { look: 'smoke', at: v(at.x, 0.15, at.z), velocity: v(Math.cos(a) * 6 * size, 0.4, Math.sin(a) * 6 * size), life: 0.7, from: 0.25 * size, to: 0.9 * size, color: sand, drag: 2.4, alpha: 0.32 }
    })
    if (stage < 3) return
    const n = stage > 3 ? 11 : 7
    for (let i = 0; i < n; i++) {
      const a = (6.2832 * (i + 0.5 * rng())) / n,
        far = size * (1.5 + 0.5 * rng())
      sprout(element, v(at.x + Math.cos(a) * far, 0, at.z - 0.3 * size + 0.75 * Math.sin(a) * far), 0.85 * size, 0.08 + 0.03 * i)
    }
    if (stage < 4) return
    ring(at, 8 * size, pale, 1, 0.16)
    rays.add({ a: v(at.x, 0, at.z - 0.2), b: v(at.x, 12, at.z - 0.2), life: 0.55, wide: 1.15 * size, color: main, delay: 0.05 }, rng)
    rays.add({ a: v(at.x, 0, at.z - 0.2), b: v(at.x, 12, at.z - 0.2), life: 0.45, wide: 0.5 * size, color: light, delay: 0.1 }, rng)
    many(18, () => ({ look: 'spark', at: v(at.x + (rng() - 0.5) * size, 0.2, at.z + (rng() - 0.5) * size), velocity: v(0, 6 + 6 * rng(), 0), life: 0.6, from: 0.7 * size, to: 0.2 * size, color: pick([light, pale]), delay: 0.25 * rng(), glow: 1 }))
  }
  // Something arrives with `force` between 0 and 1. All of it bursts away from whoever is hit
  // and back along the way it came, so that the one who takes it stays in the picture.
  function impact(element: number, at: T.Vector3, size: number, force: number, way: T.Vector3, mark: 'blunt' | 'claw' = 'blunt') {
    const [deep, main, light, pale] = tones[element],
      big = size * (0.75 + 0.7 * force),
      out = (much: number, wide = 0.75) => ball().multiplyScalar(wide).addScaledVector(way, -0.55).add(v(0, 0.35, 0)).multiplyScalar(much)
    shine(at, light, 18 + 30 * force)
    puff(
      { look: 'glint', at: at.clone(), life: 0.2, from: 0.9 * big, to: (1.3 + 0.7 * force) * big, color: main, glow: 1 },
      { look: 'smoke', at: at.clone(), life: 0.16, from: 0.3 * big, to: 0.8 * big, color: main, glow: 1, alpha: 0.4 },
      { look: 'ring', at: at.clone(), life: 0.42, from: 0.2 * big, to: (1.35 + 0.5 * force) * big, color: light, glow: 1, flat: 'across' },
      ...(force > 0.7 ? [{ look: 'ring' as const, at: at.clone(), life: 0.55, from: 0.1 * big, to: 2.5 * big, color: main, glow: 1, flat: 'across' as const, delay: 0.07 }] : []),
    )
    if (mark === 'claw') {
      const lean = v(way.x * 0.6, -0.8, 0).multiplyScalar(0.01)
      puff({ look: 'claw', at: at.clone().add(v(0, 0, 0.12)), velocity: lean, life: 0.46, from: 1.15 * big, to: 1.3 * big, color: main, glow: 0.45 })
    }
    many(Math.round(9 + 13 * force), () => ({ look: 'spark', at: at.clone(), velocity: out(big * (4 + 6 * rng())), life: 0.22 + 0.26 * rng(), from: 0.42 * big, to: 0.1 * big, color: pick([light, pale, main]), drag: 3.4, glow: 1 }))
    ring(at, 2.7 * big, light, 0.6, 0.03)
    dust(at, big, Math.round(4 + 6 * force))
    sparkle(element, Math.round(18 + 34 * force), at, v(-0.5 * way.x, 0.5, 0), 4.2 * big, 0.26 * size, 0.9)
    const spread = (n: number, one: (at: T.Vector3, i: number, a: number) => void) => {
      for (let i = 0; i < n; i++) {
        const a = (6.2832 * (i + 0.7 * rng())) / n,
          r = size * (0.45 + 0.9 * rng())
        one(v(at.x + Math.cos(a) * r, 0, at.z + 0.7 * Math.sin(a) * r), i, a)
      }
    }
    if (element === 1) {
      many(Math.round(9 + 11 * force), () => ({ look: 'fire', at: around(at, 0.3 * big), velocity: out(2.7 * big, 1), life: 0.4 + 0.4 * rng(), from: 0.24 * big, to: (0.55 + 0.35 * rng()) * big, color: pick([main, deep, deep, light]), drag: 3, lift: 3.4, glow: 0.45 }))
      many(Math.round(5 + 6 * force), () => ({ look: 'comet', at: at.clone(), velocity: out(4.4 * big, 1), life: 0.5 + 0.3 * rng(), from: 0.13 * big, to: 0.05 * big, color: main, drag: 1.2, lift: -5, glow: 0.7 }))
      many(4, () => ({ look: 'smoke', at: around(at, 0.4 * big), velocity: v(0, 1.4, 0), life: 1.3, from: 0.4 * big, to: 1.3 * big, color: new T.Color(0x6b4a48), drag: 1, delay: 0.4, alpha: 0.22 }))
    } else if (element === 2) {
      spread(Math.round(6 + 9 * force), (p, i, a) => crystals.add(p.setZ(p.z - 0.35 * size), big * (0.45 + 0.6 * rng()), 1.7 + 0.5 * rng(), pick([main, light, light]), [0.4 * Math.cos(a), 0.4 * Math.sin(a)], 0.02 * i, rng))
      many(6, () => ({ look: 'smoke', at: around(at, 0.4 * big), velocity: out(1.5 * big, 1), life: 0.8, from: 0.3 * big, to: 0.9 * big, color: light, drag: 2, glow: 0.1, alpha: 0.32 }))
      many(Math.round(6 + 8 * force), () => ({ look: 'bead', at: at.clone(), velocity: out(4.6 * big, 1), life: 0.5 + 0.3 * rng(), from: 0.12 * big, to: 0.08 * big, color: pick([light, pale]), drag: 1, lift: -7, glow: 0.3 }))
    } else if (element === 3) {
      for (let i = 0; i < 2 + 3 * force; i++) rays.add({ a: v(at.x + (rng() - 0.5) * 3, 9, at.z - 1 + rng()), b: around(at, 0.4 * big), life: 0.24, wide: 0.5 * big, color: pick([main, light]), bolt: true, delay: 0.06 * i }, rng)
    } else if (element === 4) {
      many(Math.round(26 + 26 * force), () => ({ look: 'bead', at: around(at, 0.3 * big), velocity: out(big * (2.4 + 3.4 * rng()), 1).add(v(0, 1.6 * big, 0)), life: 0.7 + 0.35 * rng(), from: (0.07 + 0.09 * rng()) * big, to: 0.05 * big, color: pick([main, main, light, pale]), lift: -10, glow: 0.15 }))
      many(6, () => ({ look: 'smoke', at: around(at, 0.4 * big), velocity: out(1.6 * big, 1), life: 0.55, from: 0.3 * big, to: 0.9 * big, color: pick([light, pale]), drag: 2, glow: 0.2, alpha: 0.34 }))
      ring(at, 2.4 * big, main, 0.9, 0.1)
    } else {
      spread(Math.round(8 + 10 * force), (p, i) => flowers.add(p.setZ(p.z - 0.35 * size), big * (0.4 + 0.42 * rng()), 1.9 + 0.6 * rng(), pick([main, light, pale, main]), [(rng() - 0.5) * 0.4, (rng() - 0.5) * 0.4], 0.02 * i, rng))
      many(9, () => ({ look: 'feather', at: around(at, 0.3 * big), velocity: out(4.4 * big, 1), life: 1 + 0.5 * rng(), from: 0.13 * big, to: 0.11 * big, color: leaf, drag: 2.4, lift: -0.8 }))
    }
  }
  return {
    clock,
    stream,
    impact,
    sprout,
    quake,
    dust,
    ring,
    // A ball of an element that bursts where it arrives, `life` seconds later.
    orb(element: number, from: T.Vector3, to: T.Vector3, size: number, life: number) {
      const [deep, main, light, pale] = tones[element],
        way = to.clone().sub(from),
        velocity = way.clone().divideScalar(life)
      shine(from, main, 26)
      // The light of the ball falls on whatever it passes.
      puff(
        { look: 'comet', at: from.clone(), velocity, life: life * 1.02, from: 0.5 * size, to: 0.62 * size, color: element === 1 ? deep : main, glow: 0.8, alpha: 0.85 },
        { look: 'orb', at: from.clone(), velocity, life: life * 1.02, from: 0.6 * size, to: 0.78 * size, color: main, glow: 0.2 },
      )
      many(10, (i) => ({ look: element === 0 && i % 2 ? 'feather' : element === 4 ? 'bead' : element === 1 ? 'fire' : 'glint', at: around(from.clone().addScaledVector(way, i / 10), 0.25 * size), velocity: ball().multiplyScalar(0.7 * size), life: 0.4, from: 0.2 * size, to: 0.08 * size, color: element === 0 && i % 2 ? leaf : pick([main, light]), glow: 0.6, alpha: 0.8, delay: (life * i) / 10 }))
      puff(
        { look: 'ring', at: to.clone(), life: 0.36, from: 0.2 * size, to: 1.5 * size, color: light, glow: 1, flat: 'across', delay: life },
        { look: 'glint', at: to.clone(), life: 0.22, from: 0.8 * size, to: 1.6 * size, color: light, glow: 1, delay: life },
      )
      many(10, () => ({ look: 'spark', at: to.clone(), velocity: ball().multiplyScalar(6 * size), life: 0.34, from: 0.36 * size, to: 0.1 * size, color: pick([light, pale]), drag: 3, glow: 1, delay: life }))
    },
    // One moment of a whirlwind that stands at a spot, `high` and as wide as `size` on top.
    twister(element: number, at: T.Vector3, high: number, size: number) {
      const [deep, main, light, pale] = tones[element]
      shine(v(at.x, 0.4 * high, at.z), main, 16 + 8 * rng())
      // A funnel in rings that lean and wander, so that it reads as one body of air.
      const wide = (h: number) => size * (0.16 + 0.84 * h ** 1.5),
        lean = (h: number) => 0.3 * size * Math.sin(7 * clock.value + 4 * h),
        swirl = (h: number, r: number, look: Look, from: number, to: number, tone: T.Color, glow: number, alpha: number): Puff => {
          const a = 6.2832 * rng(),
            speed = 8 * r
          return { look, at: v(at.x + lean(h) + Math.cos(a) * r, 0.1 + h * high, at.z + Math.sin(a) * r), velocity: v(-Math.sin(a) * speed, 0.8, Math.cos(a) * speed), life: 0.17 + 0.07 * rng(), from, to, color: tone, glow, alpha }
        }
      air.whirl(tones[element], at, high, 1.05 * size)
      // Called for every picture, but one in two has enough to add to it.
      if ((beat = !beat)) return
      many(4, (i) => {
        const h = rng(),
          flame = element === 1 && i % 2 === 0
        return swirl(h, 0.8 * wide(h), flame ? 'fire' : 'smoke', 0.4 * wide(h) + 0.08 * size, 0.55 * wide(h) + 0.08 * size, pick([main, light, deep]), 0.3, 0.3)
      })
      many(6, () => {
        const h = rng()
        const solid = element === 0 ? 'feather' : element === 4 ? 'bead' : element === 1 ? 'comet' : 'spark'
        return swirl(h, 1.12 * wide(h), solid, (element === 1 ? 0.07 : 0.12) * size, (element === 1 ? 0.07 : 0.13) * size, element === 0 ? pick([leaf, light, main, pale]) : element === 1 ? main : pick([light, pale]), element === 0 || element === 4 ? 0.1 : 1, 0.9)
      })
      if (element === 3 && rng() < 0.3) rays.add({ a: v(at.x + (rng() - 0.5) * size, high + 2, at.z), b: v(at.x + (rng() - 0.5) * size, 0.1, at.z), life: 0.16, wide: 0.34 * size, color: pick([light, pale]), bolt: true }, rng)
      if (rng() < 0.5) dust(at, 0.8 * size, 2)
    },
    // A voice one can see.
    wave(element: number, from: T.Vector3, to: T.Vector3, size: number) {
      const [, main, light, pale] = tones[element],
        life = 0.44,
        velocity = to.clone().sub(from).divideScalar(life)
      puff(
        { look: 'ring', at: from.clone(), velocity, life: life * 1.15, from: 0.25 * size, to: 1.5 * size, color: light, glow: 1, flat: 'across' },
        { look: 'ring', at: from.clone(), velocity: velocity.clone().multiplyScalar(0.94), life, from: 0.15 * size, to: 1.05 * size, color: main, glow: 1, flat: 'across', delay: 0.04 },
      )
      many(3, () => ({ look: 'spark', at: around(from, 0.2 * size), velocity: velocity.clone().addScaledVector(ball(), 1.6 * size), life, from: 0.5 * size, to: 0.7 * size, color: pick([light, pale]), glow: 1, alpha: 0.5 }))
    },
    // The strong glow while they gather: light rises from the sand around them.
    aura(element: number, at: T.Vector3, size: number, high: number) {
      const [, main, light, pale] = tones[element]
      many(4, () => {
        const a = 6.2832 * rng()
        return { look: 'spark', at: v(at.x + Math.cos(a) * size, 0.05, at.z + Math.sin(a) * size), velocity: v(-Math.sin(a) * 1.4, high * (1.4 + rng()), Math.cos(a) * 1.4), life: 0.5, from: 0.4 * size, to: 0.16 * size, color: pick([main, light, pale]), glow: 1 }
      })
      if (rng() < 0.3) ring(at, 1.8 * size, main, 0.45)
    },
    // What trails behind a body that comes flying.
    comet(element: number, at: T.Vector3, size: number) {
      const [deep, main, light] = tones[element]
      shine(at, main, 14)
      many(2, (i) => ({ look: element === 1 ? 'fire' : element === 4 && i ? 'bead' : element === 0 && i ? 'feather' : 'smoke', at: around(at, 0.4 * size), velocity: ball().multiplyScalar(0.5 * size), life: 0.42, from: (element === 0 && i ? 0.2 : element === 4 && i ? 0.18 : 0.55) * size, to: 0.14 * size, color: element === 0 && i ? leaf : pick([main, light, deep]), glow: 0.7, alpha: 0.6 }))
    },
    // A wall that stands between the two. Ice and brambles grow once, the others keep burning.
    wall(element: number, at: T.Vector3, high: number, life: number, first: boolean) {
      const [deep, main, light, pale] = tones[element],
        wide = 0.62 * high
      if (element === 2 || element === 0) {
        if (!first) return
        for (let i = 0; i < 11; i++) {
          const z = ((i - 5) / 5) * wide,
            tall = high * (0.8 - 0.3 * Math.abs(i - 5) / 5 + 0.14 * rng())
          ;(element ? crystals : vines).add(v(at.x + (rng() - 0.5) * 0.2, 0, at.z + z), element ? tall : 1.25 * tall, life + 0.3, element ? pick([main, light, light]) : pick(greens), [(rng() - 0.5) * 0.24, (rng() - 0.5) * 0.24], 0.02 * Math.abs(i - 5), rng)
          if (!element) flowers.add(v(at.x + (rng() - 0.5) * 0.5, 0, at.z + z), 0.6 * high * (0.7 + 0.5 * rng()), life + 0.3, pick([main, light, pale]), [0, 0], 0.08 + 0.02 * i, rng)
        }
        dust(at, 0.7 * high, 10)
        return
      }
      if (first) dust(at, 0.6 * high, 10)
      shine(v(at.x, 0.4 * high, at.z), main, 18)
      if (element === 3) {
        for (const k of [-0.8, 0, 0.8]) rays.add({ a: v(at.x, high * 1.1, at.z + k * wide), b: v(at.x, 0.05, at.z + k * wide), life: 0.1, wide: 0.2 * high, color: pick([main, light]), bolt: true }, rng)
        puff({ look: 'smoke', at: v(at.x, 0.5 * high, at.z), life: 0.12, from: 0.5 * high, to: 0.55 * high, color: main, glow: 1, alpha: 0.24 })
        return
      }
      const fire = element === 1
      // Water shoots up in jets, with spray where they fall apart.
      if (!fire)
        many(4, () => {
          const z = (2 * rng() - 1) * wide
          return { look: 'smoke', at: v(at.x + (rng() - 0.5) * 0.2, 0.1, at.z + z), velocity: v(0, high * (2.1 + 0.5 * rng()), 0), life: 0.48, from: 0.2 * high, to: 0.36 * high, color: pick([main, deep, main, light]), lift: -2.4 * high, glow: 0.15, alpha: 0.75 }
        })
      many(fire ? 7 : 8, () => ({ look: fire ? 'fire' : 'bead', at: v(at.x + (rng() - 0.5) * 0.24, 0.1, at.z + (2 * rng() - 1) * wide), velocity: v(0, high * (fire ? 1.6 + rng() : 2.4 + 1.2 * rng()), 0), life: 0.5, from: (fire ? 0.2 : 0.09) * high, to: (fire ? 0.34 : 0.06) * high, color: pick(fire ? [main, light, deep] : [main, main, light, pale]), lift: fire ? 0 : -3.4 * high, glow: fire ? 0.7 : 0.15 }))
    },
    // One slice of a rolling wave: water that rises, with foam where it breaks.
    surge(element: number, at: T.Vector3, way: number, high: number) {
      const [, main, light, pale] = tones[element],
        wide = 1.15 * high + 0.4
      shine(v(at.x + way * 0.6 * high, 0.7 * high, at.z), main, 14)
      air.roll(tones[element], at, way, high, wide)
      if ((beat = !beat)) return
      // Spray flies off the crest, and foam runs ahead of its foot.
      many(6, () => {
        const z = (2 * rng() - 1) * wide,
          k = Math.sqrt(1 - (z / wide) ** 2)
        return { look: 'bead', at: v(at.x + way * 0.4 * high * k, high * k * (0.85 + 0.15 * rng()), at.z + z), velocity: v(way * (3 + 3 * rng()), (0.6 + 1.6 * rng()) * high, 0), life: 0.5, from: (0.05 + 0.07 * rng()) * high, to: 0.04 * high, color: pick([light, pale, pale]), lift: -5 * high, glow: 0.2 }
      })
      many(3, () => {
        const z = (2 * rng() - 1) * wide,
          k = Math.sqrt(1 - (z / wide) ** 2),
          top = rng() < 0.6
        return { look: 'smoke', at: v(at.x + way * (top ? 0.3 : 0.7) * high * k, top ? 0.95 * high * k : 0.08, at.z + z), velocity: v(way * 3.2, 0.3 * high, 0), life: 0.36, from: 0.1 * high, to: 0.3 * high, color: pale, glow: 0.2, alpha: 0.5 }
      })
    },
    // Thorny roots that break through the sand and lean toward the foe.
    root(at: T.Vector3, way: number, size: number) {
      for (let i = 0; i < 4; i++) vines.add(v(at.x + (rng() - 0.5) * 0.8 * size, 0, at.z + (rng() - 0.5) * size), size * (0.8 + 0.7 * rng()), 1 + 0.5 * rng(), pick(greens), [way * (0.1 + 0.4 * rng()), (rng() - 0.5) * 0.6], 0.03 * i, rng)
    },
    // Lightning from one spot to another.
    zap(element: number, from: T.Vector3, to: T.Vector3, size: number) {
      const [, main, light, pale] = tones[element]
      shine(to, main, 30)
      for (const c of [main, light]) rays.add({ a: around(from, 0.4 * size), b: around(to, 0.4 * size), life: 0.13, wide: 0.6 * size, color: c, bolt: true }, rng)
      many(3, () => ({ look: 'spark', at: from.clone().lerp(to, rng()), velocity: ball().multiplyScalar(3 * size), life: 0.3, from: 0.4 * size, to: 0.1 * size, color: pale, drag: 2, glow: 1 }))
    },
    // Two streams push against each other.
    clash(a: number, b: number, at: T.Vector3, size: number) {
      shine(at, tones[rng() < 0.5 ? a : b][2], 60)
      for (const e of [a, b]) {
        const [, main, light, pale] = tones[e]
        puff({ look: 'smoke', at: around(at, 0.14 * size), life: 0.14, from: 0.7 * size, to: 0.95 * size, color: main, glow: 1, alpha: 0.6 })
        many(3, () => ({ look: 'spark', at: at.clone(), velocity: ball().multiplyScalar(8 * size), life: 0.3, from: 0.4 * size, to: 0.1 * size, color: pick([light, pale]), drag: 2, glow: 1 }))
      }
      if (rng() < 0.2) puff({ look: 'ring', at: at.clone(), life: 0.3, from: 0.4 * size, to: 2 * size, color: tones[a][3], glow: 1 })
    },
    // Light gathers at a spot before it is let go.
    gather(element: number, at: T.Vector3, size: number) {
      const tone = pick(tones[element].slice(1)),
        out = ball()
      shine(at, tones[element][1], 9)
      puff(
        { look: 'orb', at: at.clone(), life: 0.1, from: 0.42 * size, to: 0.46 * size, color: tones[element][1], glow: 0.5, alpha: 0.7 },
        { look: 'spark', at: at.clone().addScaledVector(out, 1.7 * size), velocity: out.clone().multiplyScalar(-3.8 * size), life: 0.42, from: 0.3 * size, to: 0.12 * size, color: tone, glow: 1 },
      )
    },
    // A beam from a spot to the foe.
    beam(element: number, from: T.Vector3, to: T.Vector3, size: number) {
      const [, main, light, pale] = tones[element]
      shine(to, main, 30)
      rays.add({ a: from, b: to, life: 0.1, wide: 0.4 * size, color: main }, rng)
      puff({ look: 'glint', at: from.clone(), life: 0.12, from: 0.6 * size, to: 0.8 * size, color: main, glow: 1, alpha: 0.6 }, { look: 'smoke', at: to.clone(), life: 0.13, from: 0.3 * size, to: 0.6 * size, color: main, glow: 1, alpha: 0.4 })
      // Light winds around it on its way.
      const way = to.clone().sub(from)
      many(2, () => ({ look: 'spark', at: around(from, 0.25 * size), velocity: way.clone().multiplyScalar(4 + 2 * rng()), life: 0.2, from: 0.5 * size, to: 0.3 * size, color: light, glow: 1 }))
      many(2, () => ({ look: 'spark', at: around(to, 0.15 * size), velocity: way.clone().normalize().multiplyScalar(-3 * size).addScaledVector(ball(), 4 * size), life: 0.28, from: 0.36 * size, to: 0.1 * size, color: pick([light, pale]), drag: 2, glow: 1 }))
      sparkle(element, 4, around(to, 0.3 * size), undefined, 4, 0.26 * size, 0.5)
    },
    // Balls of light that come down from the sky.
    fall(element: number, to: T.Vector3, size: number, wait: number) {
      const [deep, main, light, pale] = tones[element],
        from = v(to.x + (rng() - 0.5) * 5 - 1.5, 10, to.z - 2.5 + 2 * rng()),
        end = around(to, 0.6 * size),
        way = end.clone().sub(from),
        life = 0.42,
        velocity = way.clone().divideScalar(life)
      // Glowing stones for fire, falling stars for everyone else.
      puff(
        { look: 'comet', at: from, velocity, life, from: 0.85 * size, to: 0.95 * size, color: element === 1 ? deep : main, glow: 0.6, alpha: element === 1 ? 1 : 0.6, delay: wait - life },
        element === 1
          ? { look: 'orb', at: from.clone(), velocity: velocity.clone(), life, from: 0.62 * size, to: 0.7 * size, color: main, delay: wait - life }
          : { look: 'star', at: from.clone(), velocity: velocity.clone(), life, from: 0.42 * size, to: 0.48 * size, color: light, delay: wait - life },
      )
      many(element === 1 ? 7 : 4, (i) => ({ look: element === 1 ? 'fire' : 'glint', at: around(from.clone().addScaledVector(way, i / 7), 0.2 * size), life: 0.4, from: 0.26 * size, to: 0.1 * size, color: i % 2 ? main : light, glow: 0.8, alpha: 0.7, delay: wait - life + (life * i) / 7 }))
      puff(
        { look: 'ring', at: end.clone(), life: 0.4, from: 0.2 * size, to: 1.4 * size, color: light, glow: 1, delay: wait },
        { look: 'glint', at: end.clone(), life: 0.2, from: 0.6 * size, to: 1.3 * size, color: main, glow: 1, delay: wait },
      )
    },
    // What the tip of a tail draws through the air, told again and again where it is.
    streak(element: number, at: T.Vector3, size: number) {
      air.swish(tones[element], at, 0.42 * size)
    },
    // Air that wings push at the foe, with whatever they shed.
    gust(element: number, from: T.Vector3, to: T.Vector3, size: number, feathers: boolean) {
      const [, main, light, pale] = tones[element],
        way = to.clone().sub(from),
        life = 0.42
      if (rng() < 0.45) puff({ look: 'ring', at: from.clone(), velocity: way.clone().divideScalar(life), life: life * 1.1, from: 0.4 * size, to: 1.3 * size, color: main, glow: 0.7, flat: 'across', alpha: 0.6 })
      const blown = () => way.clone().divideScalar(life).multiplyScalar(0.9 + 0.2 * rng())
      many(5, () => ({ look: 'spark', at: from.clone().add(v(0, (rng() - 0.4) * 1.9 * size, (rng() - 0.5) * 2 * size)), velocity: blown(), life, from: 0.8 * size, to: 1.1 * size, color: pick([light, main, pale]), glow: 0.5, alpha: 0.4 }))
      many(2, () => ({ look: 'smoke', at: around(from, 0.6 * size), velocity: blown(), life, from: 0.35 * size, to: 0.95 * size, color: pick([light, main]), glow: 0.1, alpha: 0.2 }))
      many(feathers ? 4 : 2, () => ({ look: feathers ? 'feather' : 'glint', at: around(from, 0.7 * size), velocity: way.clone().divideScalar(life * 1.2).addScaledVector(ball(), 1.6), life: 0.75, from: 0.2 * size, to: 0.24 * size, color: pick([main, light]), glow: feathers ? 0 : 0.8 }))
    },
    // A dome that a dragon stands in. `at` is where it is struck.
    shield(at: T.Vector3, size: number, element: number, facing: number) {
      const [, main, light, pale] = tones[element],
        middle = v(at.x - facing * 0.84 * size, 0.72 * size, at.z + 0.3 * size),
        spot = v(at.x + facing * 0.12 * size, at.y, middle.z)
      shine(spot, main, 30)
      puff(
        { look: 'dome', at: middle, life: 0.6, from: 1.02 * size, to: 1.05 * size, color: main.clone().lerp(light, 0.35), glow: 0.7, alpha: 0.9 },
        { look: 'glint', at: spot.clone(), life: 0.2, from: 0.4 * size, to: 0.8 * size, color: main, glow: 1 },
        { look: 'ring', at: spot.clone(), life: 0.4, from: 0.12 * size, to: 0.75 * size, color: light, glow: 1, flat: 'across' },
      )
      many(12, () => ({ look: 'spark', at: spot.clone(), velocity: ball().add(v(facing * 0.8, 0.3, 0)).multiplyScalar(5 * size), life: 0.3, from: 0.3 * size, to: 0.1 * size, color: pick([light, pale]), drag: 2.5, glow: 1 }))
    },
    hearts(at: T.Vector3, size: number, n: number) {
      many(n, (i) => ({ look: 'heart', at: around(at, 0.5 * size), velocity: ball().multiplyScalar(0.6 * size).setY(0.9 + 0.7 * rng()), life: 1.1 + 0.6 * rng(), from: 0.1 * size, to: (0.2 + 0.16 * rng()) * size, color: pink, drag: 0.8, delay: 0.07 * i }))
    },
    // A heart on its way from one to the other.
    charm(from: T.Vector3, to: T.Vector3, size: number, life: number) {
      const velocity = to.clone().sub(from).divideScalar(life)
      puff({ look: 'heart', at: around(from, 0.2 * size), velocity: velocity.setY(velocity.y + 0.8 * (rng() - 0.3)), life, from: 0.26 * size, to: 0.42 * size, color: pink })
    },
    // Power that comes to nothing: a puff of its element, and hearts instead.
    fizzle(element: number, at: T.Vector3, size: number) {
      const [, main, light, pale] = tones[element]
      shine(at, pink, 24)
      many(9, () => ({ look: 'smoke', at: around(at, 0.4 * size), velocity: ball().multiplyScalar(1.2 * size), life: 0.5 + 0.3 * rng(), from: 0.3 * size, to: 0.8 * size, color: pick([main, light, pale]), drag: 2.5, alpha: 0.4 }))
      many(12, () => ({ look: 'heart', at: around(at, 0.4 * size), velocity: ball().multiplyScalar(4 * size).setY(0.8 + 2.2 * rng()), life: 0.7 + 0.5 * rng(), from: 0.1 * size, to: (0.16 + 0.16 * rng()) * size, color: pink, drag: 1.6 }))
    },
    // Without an element it is the dark of the night.
    vanish(at: T.Vector3, size: number, element?: number) {
      const [deep, main, light] = element === undefined ? [new T.Color(0x2d2352), new T.Color(0x5b45a0), new T.Color(0x8a74d8)] : tones[element]
      if (element !== undefined) sprout(element, at, 0.9 * size)
      many(element === undefined ? 20 : 8, () => ({ look: 'smoke', at: around(at, 0.7 * size), velocity: ball().multiplyScalar(1.6 * size), life: 0.4 + 0.35 * rng(), from: 0.3 * size, to: (element === undefined ? 0.85 : 0.6) * size, color: element === 1 ? pick([new T.Color(0x3a2a26), new T.Color(0x6b5148), main]) : pick([deep, main, light]), drag: 2.5, alpha: 0.6 }))
      many(element === undefined ? 12 : 6, () => ({ look: 'star', at: around(at, 1.1 * size), velocity: v(0, 0.8 * size, 0), life: 0.6 + 0.4 * rng(), from: 0.03, to: element === undefined ? 0.16 * size : 0.08 * size, color: pick([gold, tones[3][3]]), glow: 0.6 }))
    },
    // A dragon goes, and its card is there.
    flash(element: number, at: T.Vector3, size: number) {
      const [, main, light, pale] = tones[element]
      shine(at, light, 45)
      puff(
        { look: 'smoke', at: at.clone(), life: 0.3, from: 0.6 * size, to: 1.3 * size, color: light, glow: 1, alpha: 0.6 },
        { look: 'star', at: at.clone(), life: 0.36, from: 0.6 * size, to: 1.7 * size, color: main, glow: 1, alpha: 0.7 },
        { look: 'ring', at: at.clone(), life: 0.5, from: 0.3 * size, to: 1.6 * size, color: light, glow: 1 },
        { look: 'ring', at: at.clone(), life: 0.6, from: 0.2 * size, to: 1.2 * size, color: main, glow: 1, delay: 0.1 },
      )
      many(26, () => ({ look: 'spark', at: at.clone(), velocity: ball().multiplyScalar(size * (4 + 4 * rng())), life: 0.5 + 0.4 * rng(), from: 0.34 * size, to: 0.1 * size, color: pick([main, light, gold]), drag: 2.4, glow: 1 }))
      many(12, () => ({ look: 'star', at: around(at, 0.9 * size), velocity: ball().multiplyScalar(0.8 * size), life: 0.9 + 0.7 * rng(), from: 0.02, to: 0.1 * size, color: pick([light, gold]), drag: 1.5, delay: 0.5 * rng(), glow: 0.4, alpha: 0.8 }))
      sparkle(element, 90, at, undefined, 4.4 * size, 0.3 * size, 1.2)
    },
    rally(element: number, at: T.Vector3, size: number) {
      ring(at, 3 * size, tones[element][2], 0.8)
      ring(at, 2 * size, tones[element][3], 0.7, 0.16)
      many(26, () => {
        const a = 6.2832 * rng()
        return { look: 'spark', at: v(at.x + Math.cos(a) * size, 0.1, at.z + Math.sin(a) * size), velocity: v(0, size * (2.5 + 4 * rng()), 0), life: 0.6 + 0.3 * rng(), from: 0.5 * size, to: 0.2 * size, color: pick(tones[element].slice(1)), delay: 0.35 * rng(), glow: 1 }
      })
    },
    // The winner's fireworks, high above the ring.
    firework(element: number, at: T.Vector3, size: number) {
      const [, main, light, pale] = tones[element],
        tone = pick([main, light, gold])
      puff({ look: 'smoke', at: at.clone(), life: 0.3, from: 0.4 * size, to: 1.8 * size, color: pale, glow: 1 })
      many(44, () => ({ look: 'spark', at: at.clone(), velocity: ball().multiplyScalar(size * (5 + 1.6 * rng())), life: 0.9 + 0.5 * rng(), from: 0.34 * size, to: 0.12 * size, color: tone, drag: 2.2, lift: -1.6, glow: 1 }))
      sparkle(element, 40, at, undefined, 4 * size, 0.3 * size, 1.1)
    },
    confetti(at: T.Vector3, wide: number) {
      many(5, () => ({ look: 'feather', at: v(at.x + (rng() - 0.5) * wide, at.y + rng(), at.z + (rng() - 0.5) * wide), velocity: v((rng() - 0.5) * 0.8, -1.1, (rng() - 0.5) * 0.8), life: 3.2, from: 0.09, to: 0.1, color: pick([gold, pink, tones[2][1], tones[0][3], tones[3][1]]), lift: -0.1 }))
    },
    advance(dt: number) {
      clock.value += dt
      lamp.intensity *= Math.exp(-dt / 0.13)
      motes.advance(dt)
      air.advance(dt)
    },
    clear(next = 1) {
      seed = next
      rng = random(Math.imul(next + 77, 2654435761) >>> 0)
      rng()
      beat = false
      lamp.intensity = 0
      for (const x of [soft, rays, crystals, flowers, vines, motes, air]) x.clear()
    },
    dispose() {
      for (const mesh of [...air.meshes, ...[soft, rays, crystals, flowers, vines].map((x) => x.mesh)]) {
        mesh.geometry.dispose()
        ;(mesh.material as T.Material).dispose()
        mesh.removeFromParent()
      }
      motes.points.geometry.dispose()
      ;(motes.points.material as T.Material).dispose()
      motes.points.removeFromParent()
      lamp.removeFromParent()
    },
  }
}
