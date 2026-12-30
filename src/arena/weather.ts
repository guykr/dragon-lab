import * as T from 'three'

// What is too large for a cloud of puffs: a whirlwind, a rolling wave and the arc a tail draws
// through the air, each a surface of its own. A blow tells them again and again where they are, and they fade as soon as it
// stops. There is never more than one of each.

const noise = `
  float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float cloud(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  float puffy(vec2 p){return .55*cloud(p)+.3*cloud(p*2.1+7.)+.15*cloud(p*4.3+3.);}`
const blending = { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor } as const

export function weather(clock: { value: number }) {
  const shared = () => ({
    clock,
    spot: { value: new T.Vector3() },
    size: { value: new T.Vector2(1, 1) },
    deep: { value: new T.Color() },
    middle: { value: new T.Color() },
    light: { value: new T.Color() },
    much: { value: 0 },
    way: { value: 1 },
  })

  // A funnel of air in two layers that turn at different speeds.
  const tube = new T.CylinderGeometry(1, 1, 1, 48, 30, true).translate(0, 0.5, 0)
  const layers = [1, 0.62].map((inner, i) => {
    const uniforms = { ...shared(), inner: { value: inner } }
    const mesh = new T.Mesh(
      tube,
      new T.ShaderMaterial({
        ...blending,
        uniforms,
        vertexShader: `
          uniform float clock,inner;uniform vec3 spot;uniform vec2 size;
          varying vec2 dir;varying float h,facing;
          void main(){
            h=position.y;dir=position.xz;
            float a=atan(dir.y,dir.x);
            float r=size.x*inner*(.13+.87*pow(h,1.45))*(1.+.07*sin(3.*a-clock*13.+h*9.));
            vec2 lean=size.x*vec2(.3*sin(7.*clock+4.*h),.16*cos(6.*clock+4.*h))*h;
            vec3 p=spot+vec3(dir.x*r+lean.x,h*size.y,dir.y*r+lean.y);
            vec4 view=modelViewMatrix*vec4(p,1.);
            vec3 n=normalize(normalMatrix*vec3(dir.x,-.45,dir.y));
            facing=abs(dot(n,normalize(-view.xyz)));
            gl_Position=projectionMatrix*view;
          }`,
        fragmentShader: `
          uniform float clock,inner,much;uniform vec3 deep,middle,light;
          varying vec2 dir;varying float h,facing;
          ${noise}
          void main(){
            // Streaks wind upward around the funnel.
            float turn=clock*(inner>.9?7.5:-10.5)+h*7.,c=cos(turn),s=sin(turn);
            vec2 d=mat2(c,s,-s,c)*normalize(dir);
            float n=puffy(d*1.5+vec2(h*7.-clock*2.,h*3.));
            float a=atan(d.y,d.x);
            float band=.5+.5*sin(2.*a+h*15.-clock*5.+5.*n);
            float wisp=smoothstep(.36,.78,n+.24*band);
            float edge=smoothstep(.02,.4,facing);
            float ends=smoothstep(0.,.05,h)*(1.-smoothstep(.7,1.,h+.22*(n-.5)));
            float alpha=(.16+.7*wisp)*edge*(1.+.35*(1.-facing))*ends*much*(inner>.9?1.:.8);
            vec3 rgb=mix(deep,middle,smoothstep(.25,.6,n));
            rgb=mix(rgb,light,smoothstep(.62,.95,wisp*(.6+.5*band)));
            rgb+=light*.35*pow(1.-facing,3.);
            alpha=clamp(alpha,0.,.92);
            gl_FragColor=vec4(rgb,1.);
            #include <colorspace_fragment>
            gl_FragColor=vec4(gl_FragColor.rgb*alpha,alpha*.86);
          }`,
      }),
    )
    mesh.renderOrder = 4 - i
    return { mesh, uniforms }
  })

  // A wave seen from the side: a long back, a crest that curls over, a hollow face and a foot
  // of foam. Swept across, lower and further behind toward both ends.
  const outline = new T.CatmullRomCurve3(
    [[-1.7, 0], [-1.05, 0.12], [-0.56, 0.42], [-0.22, 0.8], [0.08, 0.99], [0.36, 0.97], [0.55, 0.8], [0.58, 0.64], [0.44, 0.7], [0.28, 0.66], [0.16, 0.45], [0.2, 0.2], [0.42, 0.05], [0.66, 0]].map(([x, y]) => new T.Vector3(x, y, 0)),
  )
  const around = 56,
    across = 30,
    sheet = new T.PlaneGeometry(1, 1, around, across)
  {
    const { position, uv } = sheet.attributes,
      p = new T.Vector3()
    for (let i = 0; i < position.count; i++) {
      const s = uv.getX(i)
      outline.getPoint(s, p)
      position.setXYZ(i, p.x, p.y, 2 * uv.getY(i) - 1)
    }
  }
  const wave = (() => {
    const uniforms = shared()
    const mesh = new T.Mesh(
      sheet,
      new T.ShaderMaterial({
        ...blending,
        depthWrite: true,
        uniforms,
        vertexShader: `
          uniform float clock,way;uniform vec3 spot;uniform vec2 size;
          varying vec2 at;varying vec3 view;varying float high;
          void main(){
            at=uv;
            float z=position.z,k=sqrt(max(0.,1.-pow(abs(z),2.6)));
            // The crest runs along in little hills.
            float hill=1.+.09*sin(z*7.+clock*5.)*position.y+.05*sin(z*15.-clock*8.)*position.y;
            vec3 p=vec3(position.x*size.y*(.45+.55*k)-.5*size.y*z*z,position.y*size.y*k*hill,z*size.x);
            p.x*=way;high=position.y;
            vec4 v=modelViewMatrix*vec4(spot+p,1.);view=v.xyz;
            gl_Position=projectionMatrix*v;
          }`,
        fragmentShader: `
          uniform float clock,much;uniform vec3 deep,middle,light;
          varying vec2 at;varying vec3 view;varying float high;
          ${noise}
          void main(){
            vec3 n=normalize(cross(dFdx(view),dFdy(view)));
            if(n.z<0.)n=-n;
            float z=at.y*2.-1.;
            // Water is drawn up the back and over the crest.
            float n1=puffy(vec2(z*5.,at.x*9.-clock*3.4)),n2=puffy(vec2(z*13.+3.,at.x*20.-clock*6.));
            float crest=smoothstep(.2,.34,at.x)*(1.-smoothstep(.5,.66,at.x));
            float foot=smoothstep(.86,.97,at.x)+1.-smoothstep(.0,.07,at.x);
            float foam=smoothstep(.5,.72,.62*n1+.38*n2+.3*crest+.4*foot-.04);
            vec3 rgb=mix(deep*.75,middle,smoothstep(.0,.75,high+.4*(n1-.5)));
            rgb=mix(rgb,light,.55*smoothstep(.55,1.,high)*n1);
            rgb*=.72+.42*max(0.,dot(n,normalize(vec3(-.35,.75,.5))));
            rgb+=light*(.45*pow(1.-n.z,3.)+.5*pow(max(0.,dot(n,normalize(vec3(-.3,.62,.72)))),22.));
            // Thin veins of light in the hollow.
            rgb+=light*.22*smoothstep(.06,.0,abs(n2-.5))*smoothstep(.6,.75,at.x);
            rgb=mix(rgb,vec3(.93,.99,1.)*(.8+.3*n2),foam);
            float alpha=mix(.86,.97,foam)*much*smoothstep(1.,.9,abs(z)+.16*(n2-.5));
            if(alpha<.03)discard;
            gl_FragColor=vec4(rgb,1.);
            #include <colorspace_fragment>
            gl_FragColor=vec4(gl_FragColor.rgb*alpha,alpha);
          }`,
      }),
    )
    mesh.renderOrder = 3
    return { mesh, uniforms }
  })()

  // A ribbon through the last places a tail tip was at, wide at the tip and thinning out.
  const spots = 36,
    ribbon = new T.BufferGeometry(),
    places = new T.BufferAttribute(new Float32Array(spots * 6), 3),
    births = new T.BufferAttribute(new Float32Array(spots * 2).fill(-9), 1)
  ribbon.setAttribute('position', places)
  ribbon.setAttribute('birth', births)
  ribbon.setAttribute('side', new T.BufferAttribute(Float32Array.from({ length: spots * 2 }, (_, i) => (i % 2 ? 1 : -1)), 1))
  ribbon.setIndex(Array.from({ length: spots - 1 }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]).flat())
  const arc = (() => {
    const uniforms = shared()
    const mesh = new T.Mesh(
      ribbon,
      new T.ShaderMaterial({
        ...blending,
        uniforms,
        vertexShader: `
          uniform float clock;uniform vec2 size;
          attribute float birth,side;
          varying float age,across;varying vec3 where;
          void main(){
            age=(clock-birth)/.26;across=side;where=position;
            vec3 p=position+vec3(0.,side*size.x*(1.-.75*clamp(age,0.,1.)),0.);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          }`,
        fragmentShader: `
          uniform float much;uniform vec3 middle,light;
          varying float age,across;varying vec3 where;
          ${noise}
          void main(){
            if(age<0.||age>1.)discard;
            float y=abs(across),n=puffy(vec2(where.x*1.4+where.z,where.y*9.+across*2.));
            float core=exp(-y*y*26.),veil=pow(1.-y,1.4)*(.35+.9*n);
            float alpha=(.8*core+.6*veil)*pow(1.-age,1.3)*much;
            gl_FragColor=vec4(mix(middle,light,.75*core),1.);
            #include <colorspace_fragment>
            gl_FragColor=vec4(gl_FragColor.rgb*alpha,.25*alpha);
          }`,
      }),
    )
    mesh.renderOrder = 4
    return { mesh, uniforms }
  })()

  const all = [...layers, wave, arc]
  for (const { mesh } of all) {
    mesh.frustumCulled = false
    mesh.visible = false
  }
  // When each was last told to be there.
  let blown = -9,
    rolled = -9,
    swept = -9
  const paint = (u: ReturnType<typeof shared>, tones: T.Color[]) => {
    u.deep.value.copy(tones[0])
    u.middle.value.copy(tones[1])
    u.light.value.copy(tones[2])
  }
  return {
    meshes: all.map((x) => x.mesh),
    whirl(tones: T.Color[], at: T.Vector3, high: number, wide: number) {
      blown = clock.value
      for (const { uniforms: u } of layers) {
        paint(u, tones)
        u.spot.value.set(at.x, 0, at.z)
        u.size.value.set(wide, high)
      }
    },
    roll(tones: T.Color[], at: T.Vector3, way: number, high: number, wide: number) {
      rolled = clock.value
      const u = wave.uniforms
      paint(u, tones)
      u.spot.value.set(at.x, 0, at.z)
      u.size.value.set(wide, high)
      u.way.value = way
    },
    swish(tones: T.Color[], at: T.Vector3, wide: number) {
      const p = places.array as Float32Array,
        b = births.array as Float32Array,
        fresh = clock.value - swept > 0.06 || clock.value < swept
      swept = clock.value
      paint(arc.uniforms, tones)
      arc.uniforms.size.value.set(wide, 1)
      // A new arc starts with all of the ribbon in one place.
      for (let i = 0; i < (fresh ? spots : 1); i++) {
        p.copyWithin(6, 0)
        b.copyWithin(2, 0)
        p.set([at.x, at.y, at.z, at.x, at.y, at.z])
        b.fill(clock.value, 0, 2)
      }
      places.needsUpdate = births.needsUpdate = true
    },
    // They come quickly and take a moment to go.
    advance(dt: number) {
      for (const [list, last, fade] of [[layers, blown, 0.16], [[wave], rolled, 0.07], [[arc], swept, 0.12]] as const)
        for (const { mesh, uniforms: u } of list) {
          const there = clock.value - last < 0.05
          u.much.value += (+there - u.much.value) * (1 - Math.exp(-dt / (there ? 0.08 : fade)))
          mesh.visible = u.much.value > 0.02
        }
    },
    clear() {
      blown = rolled = swept = -9
      for (const { mesh, uniforms: u } of all) {
        u.much.value = 0
        mesh.visible = false
      }
    },
  }
}
