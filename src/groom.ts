import * as T from 'three'
import type { Materials } from './mesh.ts'
import { afar } from './scales.ts'
import { replaying, worked } from './tape.ts'

// Every guide grows this many hairs. The live view draws fewer of them, and leaves the
// full coat to high fidelity.
const perGuide = 3,
  livePerGuide = 2,
  corners = 24,
  // The template lists every hair a second time in two steps instead of four. Those are the
  // hairs of a phone, see `lean` in the shader.
  leanCorners = 12,
  leanFrom = 8
type Guides = Record<'starts' | 'bends' | 'tips' | 'normals' | 'pigment', number[]> & {
  bones?: number[]
  weights?: number[]
}
type Combed = Partial<Record<keyof Guides | 'ids' | 'reach', Float32Array | Uint16Array>>

// From afar most hairs are finer than a pixel, and the shader lets a share of them vanish
// in favor of the rest. A phone should not even look at those. So the guides are sorted by
// how large a pixel may get before they vanish, and only the first of them are drawn. The
// shader works out the same numbers, which takes a hash that is exact on both sides.
const slim = [0.0063, 0.00056, 0.00151] as const
const mixed = (n: number) => {
  let h = Math.imul(n + 1, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}
const thinnest = (id: number) => (mixed(id) & 1023) / 1023
function sorted(list: Combed): Combed {
  const { starts, tips } = list
  if (!starts || !tips) return list
  const count = starts.length / 3,
    reach = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const k = 3 * i,
      long = Math.hypot(tips[k] - starts[k], tips[k + 1] - starts[k + 1], tips[k + 2] - starts[k + 2])
    // The widest a hair on this guide can be.
    reach[i] = (Math.min(slim[2], Math.max(slim[1], slim[0] * long)) * 1.13) / Math.max(1e-4, 0.94 * thinnest(i))
  }
  const ids = Float32Array.from(reach.keys()).sort((a, b) => reach[b] - reach[a] || a - b)
  const inOrder = <A extends Float32Array | Uint16Array>(from: A, size: number) => {
    const to = from.slice() as A
    for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) to[i * size + k] = from[ids[i] * size + k]
    return to
  }
  const all = Object.entries(list).map(([k, from]) => [k, inOrder(from, k === 'bones' || k === 'weights' ? 4 : 3)])
  return { ...Object.fromEntries(all), ids, reach: inOrder(reach, 1) }
}
// Put sorted hairs back in the order they grew, and return what sorts them again.
export function unsorted(hairs: T.Mesh) {
  const { attributes, userData } = hairs.geometry
  if (!userData.reach) return () => {}
  const ids = Array.from(attributes.strand.array)
  const move = (back: boolean) => {
    for (const a of Object.values(attributes)) {
      if (!(a instanceof T.InstancedBufferAttribute)) continue
      const { array, itemSize: n } = a,
        from = array.slice()
      ids.forEach((id, i) => {
        const [to, at] = back ? [id, i] : [i, id]
        for (let k = 0; k < n; k++) array[to * n + k] = from[at * n + k]
      })
      a.needsUpdate = true
    }
  }
  move(true)
  return () => move(false)
}
// How many of the sorted guides show a hair where nine tenths of a pixel are `least` wide.
function seen(reach: ArrayLike<number>, least: number) {
  let from = 0,
    to = reach.length
  while (from < to) {
    const mid = (from + to) >> 1
    if (reach[mid] > least) from = mid + 1
    else to = mid
  }
  return from
}
function instances({ starts, bends, tips, normals, pigment, bones, weights, ids, reach }: Combed) {
  if (!starts || !bends || !tips || !normals || !pigment || !ids) return
  const geo = new T.InstancedBufferGeometry()
  geo.instanceCount = starts.length / 3
  geo.userData.reach = reach
  geo.setAttribute('strand', new T.InstancedBufferAttribute(ids, 1))
  for (const [name, data] of Object.entries({
    rootPoint: starts,
    midPoint: bends,
    endPoint: tips,
    normal: normals,
    color: pigment,
  }))
    geo.setAttribute(name, new T.InstancedBufferAttribute(data, 3))

  if (bones && weights) {
    geo.setAttribute('skinIndex', new T.InstancedBufferAttribute(bones, 4))
    geo.setAttribute('skinWeight', new T.InstancedBufferAttribute(weights, 4))
  }

  // A single draw expands each guide into three tapered, curved silhouettes.
  const vertices: number[] = [],
    indices: number[] = []
  for (let hair = 0; hair < perGuide; hair++) {
    for (let j = 0; j <= 4; j++) {
      const k = vertices.length / 3
      vertices.push(-1, j / 4, hair, 1, j / 4, hair)
      if (j) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  }
  for (let hair = 0; hair < perGuide; hair++)
    for (let j = 0; j <= 2; j++) {
      const k = vertices.length / 3
      vertices.push(-1, j / 2, hair + leanFrom, 1, j / 2, hair + leanFrom)
      if (j) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  return geo
}

// Dragons draw each feather and lock of fur as one strip, three
// vertices to a row. Fray feathers into barbs along both edges and comb locks
// into hairs. Leaves stay whole. The colors already include occlusion.
export const vaneStrands = (source: T.BufferGeometry) => instances(comb(source))
function comb(source: T.BufferGeometry, afar = false): Combed {
  const { uv, position, normal, color, skinIndex, skinWeight } = source.attributes
  const out = { starts: [], bends: [], tips: [], normals: [], pigment: [] } as Guides
  if (skinIndex) Object.assign(out, { bones: [], weights: [] })
  const point = (row: number, x: number) => {
    // x runs across the strip from -1 to 1.
    const side = x < 0 ? 0 : 1
    return new T.Vector3()
      .fromBufferAttribute(position, row + side)
      .lerp(new T.Vector3().fromBufferAttribute(position, row + side + 1), x < 0 ? x + 1 : x)
  }
  const n = new T.Vector3(),
    tint = new T.Vector3()
  function guide(a: T.Vector3, mid: T.Vector3, b: T.Vector3, i: number, light: number) {
    out.starts.push(...a.toArray())
    out.bends.push(...mid.toArray())
    out.tips.push(...b.toArray())
    out.normals.push(...n.fromBufferAttribute(normal, i).toArray())
    // Living light stays in the strip beneath.
    tint.fromBufferAttribute(color, i).multiplyScalar(light)
    out.pigment.push(...tint.toArray().map((v) => Math.min(1, v)))
    if (!out.bones || !out.weights) return
    for (let k = 0; k < 4; k++) {
      out.bones.push(skinIndex.getComponent(i, k))
      out.weights.push(skinWeight.getComponent(i, k))
    }
  }
  const kindOf = (i: number) => Math.floor(uv.getY(i) / 2 + 0.0001)
  for (let first = 0; first + 5 < uv.count; ) {
    const kind = kindOf(first)
    let last = first
    while (last + 5 < uv.count && kindOf(last + 3) === kind && uv.getY(last + 3) > uv.getY(last)) last += 3
    const rows = (last - first) / 3
    if (kind === 2 && rows > 1) {
      const middle = first + 3 * Math.round(rows / 2)
      for (const x of [-0.8, -0.27, 0.27, 0.8])
        guide(point(first, x), point(middle, x), point(last, x * 0.6), middle + 1, 1.12)
    } else if (kind === 3 && rows > 1) {
      // The strip draws most hairs of a lock of down itself. A few more stand off it.
      const middle = first + 3 * Math.round(rows / 2)
      for (const x of rows > 2 ? [-0.62, 0.08, 0.7] : [0.1]) guide(point(first, x), point(middle, x), point(last, x * 0.8), middle + 1, 1.06)
    } else if (kind === 0)
      for (let row = first + 3; row < last; row += 3)
        for (const x of [-1, 1]) {
          const next = point(row + 3, x),
            root = point(row, x * 0.45)
          const edge = point(row, x)
          // Barbs sweep from the shaft past the edge toward the tip.
          const tip = edge.clone().lerp(next, 0.55).add(edge.clone().sub(root).multiplyScalar(0.3))
          guide(root, edge.lerp(tip, 0.3).lerp(root, 0.35), tip, row + 1 + x, 1.08)
        }
    first = last + 3
  }
  if (!out.starts.length) return {}
  const lists = Object.fromEntries(Object.entries(out).map(([k, list]) => [k, k === 'bones' ? new Uint16Array(list) : new Float32Array(list)]))
  return afar ? sorted(lists) : { ...lists, ids: Float32Array.from({ length: out.starts.length / 3 }, (_, i) => i) }
}

// Lay hairs over every feather and lock of a finished dragon. Combing them takes a while,
// so the worker does it and the page reads the result from the tape.
const parts = ['starts', 'bends', 'tips', 'normals', 'pigment', 'bones', 'weights', 'ids', 'reach'] as const
// `afar` sorts them for a view that leaves out what is too fine to show. Where two hairs meet at
// the same depth the later one is seen, so the full look keeps them in the order they grew.
export function groomed<M extends { root: T.Object3D }>(model: M, materials: Materials, afar = false): M {
  const owners: T.Mesh[] = []
  model.root.traverse((o) => {
    if (o instanceof T.Mesh && o.material === materials.vane) owners.push(o)
  })
  for (const owner of owners) {
    const made = replaying() ? {} : comb(owner.geometry, afar),
      geometry = instances(Object.fromEntries(parts.map((k) => [k, worked(() => made[k])])))
    if (geometry) grow(owner, geometry, materials.hair)
  }
  return model
}
function grow(owner: T.Mesh, geometry: T.InstancedBufferGeometry, material: ReturnType<typeof strandMaterial>) {
  let hairs: T.Mesh
  if (owner instanceof T.SkinnedMesh) {
    const skinned = new T.SkinnedMesh(geometry, material)
    skinned.bind(owner.skeleton, owner.bindMatrix)
    hairs = skinned
  } else hairs = new T.Mesh(geometry, material)
  hairs.frustumCulled = false
  hairs.receiveShadow = true
  const { reach } = geometry.userData as { reach?: Float32Array }
  const all = geometry.instanceCount
  hairs.onBeforeRender = (renderer, _, camera) => {
    const tall = (material.userData.tall.value = renderer.getDrawingBufferSize(film).y)
    if (!reach || geometry.drawRange.start < corners * perGuide) return void (geometry.instanceCount = all)
    const scale = across.setFromMatrixColumn(hairs.matrixWorld, 0).length(),
      { elements } = camera.projectionMatrix,
      // The nearest hairs of the mesh decide, about its own size in front of its middle.
      away = elements[11] ? Math.max(0.5, -middle.setFromMatrixPosition(hairs.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z - 1.5) : 1,
      least = (0.9 * 2 * away) / (elements[5] * tall * scale)
    // A little more than needed, since the shader rounds in its own way.
    geometry.instanceCount = seen(reach, (0.98 * least) / wider(afar.value))
  }
  owner.add(hairs)
  thicken(hairs, livePerGuide)
}
const film = new T.Vector2(),
  middle = new T.Vector3(),
  across = new T.Vector3()
// Where fewer hairs grow, each covers more.
const wider = (afar: number) => Math.min(1.5, 0.5 + 0.5 * afar)
// How many hairs grow on each guide, and whether they bend in only two steps.
export function thicken(hairs: T.Mesh, count: number, lean = false) {
  if (lean) hairs.geometry.setDrawRange(corners * perGuide, leanCorners * count)
  else hairs.geometry.setDrawRange(0, corners * count)
}
export const allHairs = perGuide
export const isHair = (o: T.Object3D): o is T.Mesh => o instanceof T.Mesh && o.geometry instanceof T.InstancedBufferGeometry

// The samples of a `still` resolve hairs far thinner than a pixel. A live frame would let
// them flicker, so it draws fewer and wider ones the farther away the dragon is.
export function strandMaterial(still = false) {
  const tall = { value: 1000 }
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.81,
    side: T.DoubleSide,
  })
  material.userData.tall = tall
  material.customProgramCacheKey = () => (still ? 'strand-still' : 'strand')
  material.onBeforeCompile = (shader) => {
    shader.uniforms.tall = tall
    shader.uniforms.afar = afar
    shader.vertexShader =
      `
      uniform float tall, afar;
      attribute vec3 rootPoint, midPoint, endPoint;
      attribute float strand;
      varying vec3 fiberTangent;
      vec3 seedHair(float n){
        vec3 p=fract(n*vec3(.1031,.11369,.13787));
        p+=dot(p,p.yzx+19.19);
        return fract((p.xxy+p.yxx)*p.zyx)-.5;
      }
      // The same as mixed() in groom.ts, bit by bit.
      uint mixed(uint n){
        uint h=(n+1u)*0x9e3779b1u;
        h=(h^(h>>15))*0x85ebca6bu;
        h=(h^(h>>13))*0xc2b2ae35u;
        return h^(h>>16);
      }
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      float t=position.y;
      bool lean=position.z>${leanFrom - 1}.;
      vec3 seed;
      float rank;
      if(lean){
        uint own=mixed(uint(strand)+uint(position.z)*0x10000u);
        seed=vec3(own&1023u,(own>>10)&1023u,(own>>20)&1023u)/1023.-.5;
        rank=float(mixed(uint(strand))&1023u)/1023.;
      }else{
        seed=seedHair(strand*3.+position.z+1.);
        rank=fract(seed.x*37.7+seed.y*91.3);
      }
      float len=length(endPoint-rootPoint);
      vec3 axis=normalize(endPoint-rootPoint+vec3(1.e-6));
      vec3 across=normalize(cross(normal,axis)+vec3(1.e-6));
      vec3 root=rootPoint+across*(seed.x*.093*len);
      vec3 end=endPoint+len*(seed.z*.126*across+seed.y*.132*normal+axis*(.026+.236*seed.x));
      vec3 bend=2.*midPoint-.5*(rootPoint+endPoint)+across*len*(seed.z*.111+seed.y*.046);
      vec3 tangent=normalize(mix(bend-root,end-bend,t)+vec3(1.e-6));
      fiberTangent=mat3(modelViewMatrix)*tangent;
      // Orient the thin edge to the camera, including non-uniform head scales.
      vec3 cameraAxis=vec3(modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z);
      vec3 width=normalize(cross(tangent,cameraAxis)+vec3(1.e-6));
      float radius=clamp(${slim[0]}*len,${slim[1]},${slim[2]})*(.86+.54*seed.z);
      float point=.98;
      ${
        still
          ? ''
          : `// Where fewer hairs grow, each covers more.
      radius*=min(1.5,.5+.5*afar);
      // Nine tenths of a pixel to each side, in the units of the model.
      // With perspective a pixel covers more the farther away it is.
      float away=projectionMatrix[2][3]*(modelViewMatrix*vec4(rootPoint,1.)).z+projectionMatrix[3][3];
      float least=.9*2.*away/(projectionMatrix[1][1]*tall*length(modelViewMatrix[0].xyz));
      float share=min(1.,radius/least);
      radius=max(radius,least)*smoothstep(0.,.12,share-.94*rank);
      // A tip finer than a pixel would come and go as well.
      point=mix(.6,.98,share);`
      }
      radius*=1.-point*t*t;
      vec3 transformed=mix(mix(root,bend,t),mix(bend,end,t),t)+position.x*width*radius;
      float shade=(.53+.69*t)*(.89+.79*seed.y);
      // A widened hair stands for its neighbors too, and dark roots would read as dirt.
      ${still ? '' : 'shade=mix(.96,shade,.75*share);'}
      vColor.rgb*=shade;
    `,
      )
    shader.fragmentShader =
      'varying vec3 fiberTangent;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      // The strand is double sided. Its underlying scalp normal stays outward.
      normal*=faceDirection;
      // The strip below is lit on the side it shows. Hairs lit from behind would lie on it like pale wire.
      normal*=normal.z<0.?-1.:1.;
      vec3 axis=normalize(fiberTangent);
      float sheen=pow(max(0.,1.-abs(axis.z-.09)),5.);
      // The highlight runs along each strand, and shifts with the key.
      vec3 scatter=vec3(0.),through=vec3(0.);
      #if NUM_DIR_LIGHTS > 0
      for(int i=0;i<NUM_DIR_LIGHTS;i++){
        vec3 light=directionalLights[i].direction;
        vec3 halfDir=normalize(light+vec3(0.,0.,1.0001));
        float longitudinal=dot(halfDir,axis)-.087;
        float glint=exp(-29.*longitudinal*longitudinal)*max(0.,dot(normal,light));
        float rim=max(0.,-light.z)*pow(max(0.,1.-abs(normal.z)),2.);
        scatter+=directionalLights[i].color*(glint*.062+rim*.114*sheen);
        through+=directionalLights[i].color*max(0.,-dot(normal,light));
      }
      #endif
      // As much light comes through as in plume(), or hairs in the shade would be dark flecks on their strip.
      totalEmissiveRadiance+=sqrt(diffuseColor.rgb)*scatter+diffuseColor.rgb*(.039+.118*sheen+.13*through);
    `,
      )
  }
  return material
}
