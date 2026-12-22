import * as T from 'three'
import { random, swatches, type DNA } from './dna.ts'

// An unhatched sibling. The shell is cut into shards that part along glowing
// cracks and fly off when it opens. Its pattern tells the element and a golden
// shimmer tells that something rare is inside, but nothing gives away the body.
const shards = 17
// Seconds at which the dragon knocks from inside.
const knocks = [0.12, 0.5, 0.86, 1.15, 1.42, 1.69]
const vertex = `
  uniform float gap,fly;
  attribute vec3 heart;
  attribute float fate;
  varying vec3 where;
  mat3 spin(vec3 n,float a){
    float s=sin(a),c=cos(a),k=1.-c;
    return mat3(k*n.x*n.x+c,k*n.x*n.y+s*n.z,k*n.x*n.z-s*n.y,
      k*n.x*n.y-s*n.z,k*n.y*n.y+c,k*n.y*n.z+s*n.x,
      k*n.x*n.z+s*n.y,k*n.y*n.z-s*n.x,k*n.z*n.z+c);
  }
`
const move = `
  vec3 transformed=position;
  where=normalize(vec3(position.x,(position.y-1.32)/1.32,position.z));
  // Cracks run from shard to shard before anything moves.
  float split=smoothstep(fate*.72,fate*.72+.28,gap);
  transformed=heart+(transformed-heart)*(1.-.055*split);
  vec3 away=normalize(heart-vec3(0.,1.1,0.));
  transformed+=away*.03*split;
  if(fly>0.){
    float slow=1.-exp(-2.6*fly);
    vec3 turn=normalize(vec3(fate-.4,.5-fate,.3+fate));
    transformed=heart+spin(turn,(3.+7.*fate)*slow)*(transformed-heart)*(1.-smoothstep(.45,.95,fly));
    transformed+=away*(1.5+1.7*fate)*slow+vec3(0.,1.1*slow-3.4*fly*fly,0.);
  }
`
const pattern = `
  uniform vec3 dark,skin,light,belly,accent;
  uniform float element,rare,clock,salt;
  varying vec3 where;
  vec3 scatter(vec3 p){
    p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));
    return fract(sin(p+salt)*43758.5453);
  }
  // Distance to the nearest cell, how close its border is, and its number.
  vec3 cells(vec3 q){
    vec3 at=floor(q),f=fract(q);
    float a=9.,b=9.,id=0.;
    for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){
      vec3 g=vec3(x,y,z),h=scatter(at+g);
      float e=length(g+h-f);
      if(e<a){b=a;a=e;id=h.x;}else if(e<b)b=e;
    }
    return vec3(a,b-a,id);
  }
`
const paint = `
  float high=smoothstep(-1.,.95,where.y);
  vec3 cell=cells(where*(element==2.?2.6:element==4.?4.3:3.1)+(element==3.?.35*sin(where.yzx*7.):vec3(0.)));
  vec3 tone=mix(dark,skin,high),shine=vec3(0.);
  float rim=1.-smoothstep(.015,.1,cell.y);
  if(element==0.){
    tone=mix(tone,mix(light,belly,.45),1.-smoothstep(.26,.34,cell.x));
    vec3 fleck=cells(where*8.5);
    tone=mix(tone,accent,(1.-smoothstep(.1,.17,fleck.x))*step(.72,fleck.z));
  }else if(element==1.){
    tone=mix(vec3(.022,.014,.017),dark*.42,cell.z);
    float heat=rim*(.65+.35*sin(clock*2.1+cell.z*9.));
    shine=mix(skin,accent,.35)*heat*1.5;
  }else if(element==2.){
    tone=mix(skin,light,.3+.6*cell.z);
    tone=mix(tone,vec3(.95,.99,1.),rim);
  }else if(element==3.){
    tone=mix(dark,skin,.2+.55*high);
    shine=vec3(.25,.85,1.)*(1.-smoothstep(.008,.05,cell.y))*(.35+.85*step(.3,fract(clock*.7+cell.z)));
  }else{
    tone=mix(mix(dark,skin,.35+.5*cell.z),light,.75*smoothstep(.34,.62,cell.x));
    tone=mix(tone,belly,.5*smoothstep(.55,.9,where.y));
  }
  if(rare>0.){
    vec3 dust=cells(where*5.2+3.);
    float leaf=1.-smoothstep(.27,.33,dust.x+.12*sin(where.x*31.)*sin(where.y*27.));
    tone=mix(tone,vec3(.95,.62,.17),leaf*.95);
    shine=mix(shine,vec3(1.,.68,.2)*(.12+.8*pow(.5+.5*sin(clock*3.2+dust.z*31.),4.)),leaf);
  }
  diffuseColor.rgb=tone;
`

function shell(seed: number) {
  const rng = random(Math.imul(seed + 977, 48271) >>> 0)
  const g = new T.IcosahedronGeometry(1, 15)
  const p = g.getAttribute('position'),
    count = p.count
  const centers = Array.from({ length: shards }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / shards,
      a = i * 2.39996 + 0.7 * rng(),
      r = Math.sqrt(1 - y * y)
    return { at: new T.Vector3(r * Math.cos(a), y, r * Math.sin(a)), fate: rng() }
  })
  const heart = new Float32Array(count * 3),
    fate = new Float32Array(count),
    normal = new Float32Array(count * 3)
  const v = new T.Vector3(),
    mid = new T.Vector3()
  const curve = (q: T.Vector3) => {
    const wide = 0.98 * (1 - 0.17 * q.y)
    return q.set(q.x * wide, 1.32 + 1.32 * q.y, q.z * wide)
  }
  for (let i = 0; i < count; i += 3) {
    mid.set(0, 0, 0)
    for (let j = 0; j < 3; j++) mid.add(v.fromBufferAttribute(p, i + j))
    mid.normalize()
    const own = centers.reduce((a, b) => (b.at.distanceTo(mid) < a.at.distanceTo(mid) ? b : a))
    const at = curve(own.at.clone())
    for (let j = i; j < i + 3; j++) {
      v.fromBufferAttribute(p, j).normalize()
      new T.Vector3(v.x, v.y * 0.72 + 0.12, v.z).normalize().toArray(normal, j * 3)
      curve(v)
      p.setXYZ(j, v.x, v.y, v.z)
      at.toArray(heart, j * 3)
      fate[j] = own.fate
    }
  }
  g.deleteAttribute('uv')
  g.setAttribute('normal', new T.BufferAttribute(normal, 3))
  g.setAttribute('heart', new T.BufferAttribute(heart, 3))
  g.setAttribute('fate', new T.BufferAttribute(fate, 1))
  return g
}

export function egg(d: DNA) {
  const [dark, skin, light, belly, accent] = swatches[d.element].map((s) => new T.Color('#' + s))
  const uniforms = {
    gap: { value: 0 },
    fly: { value: 0 },
    clock: { value: 0 },
    element: { value: d.element },
    rare: { value: d.mutation ? 1 : 0 },
    salt: { value: (d.seed % 97) / 10 },
    ...{ dark: { value: dark }, skin: { value: skin }, light: { value: light } },
    ...{ belly: { value: belly }, accent: { value: accent } },
  }
  const material = new T.MeshPhysicalMaterial({
    roughness: [0.55, 0.72, 0.24, 0.38, 0.22][d.element],
    clearcoat: [0.15, 0, 0.7, 0.45, 0.8][d.element],
    clearcoatRoughness: 0.25,
    side: T.DoubleSide,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>' + vertex)
      .replace('#include <begin_vertex>', move)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>' + pattern)
      .replace('#include <color_fragment>', paint)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=shine;')
  }
  const group = new T.Group(),
    geometry = shell(d.seed)
  const mesh = new T.Mesh(geometry, material)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  // The light that shows through the cracks.
  const glow = new T.MeshBasicMaterial({
    color: d.mutation ? new T.Color('#ffd98a') : light.clone().lerp(new T.Color('white'), 0.45),
    transparent: true,
  })
  const yolk = new T.Mesh(new T.SphereGeometry(1, 32, 24), glow)
  yolk.position.y = 1.27
  yolk.visible = false
  group.add(mesh, yolk)
  return {
    group,
    // `open` counts the seconds since the shell gave way.
    update(age: number, open?: number) {
      uniforms.clock.value = age
      if (open === undefined) {
        // Three knocks from inside, each stronger, then a steady rattle.
        const knock = knocks.filter((k) => age >= k).length - 1
        const since = age - (knocks[knock] ?? age)
        const power = 0.045 + 0.03 * Math.min(3, Math.max(0, knock))
        group.rotation.z = (knock % 2 ? -1 : 1) * power * Math.sin(since * 21) * Math.exp(-5.5 * since)
        group.rotation.x = 0.5 * power * Math.sin(since * 17 + 1) * Math.exp(-6 * since) * Math.min(1, since * 9)
        uniforms.gap.value = T.MathUtils.clamp((age - 0.45) / 0.8, 0, 1)
        yolk.visible = age > 0.45
        yolk.scale.set(0.87, 1.2, 0.87)
      } else {
        uniforms.gap.value = 1
        uniforms.fly.value = Math.max(0.001, open)
        mesh.castShadow = false
        yolk.visible = open < 0.2
        yolk.scale.set(0.9, 1.22, 0.9).multiplyScalar(1 + 3 * open)
        glow.opacity = Math.max(0, 1 - open / 0.2) ** 2
      }
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      yolk.geometry.dispose()
      glow.dispose()
    },
  }
}
