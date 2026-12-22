import * as T from 'three'

// Each loose guide in the coat batch has two roots, a tip, and (for
// fur) a pair of control vertices. Feather down uses a straight guide.
// The guide colors already include local occlusion and coat markings.
export function strandGeometry(source: T.BufferGeometry, down = false) {
  const tip = down ? 2 : 4
  const { uv, position, normal, color, skinIndex, skinWeight } = source.attributes
  const bones: number[] | undefined = skinIndex && [],
    weights: number[] | undefined = skinIndex && []
  const starts: number[] = [],
    bends: number[] = [],
    tips: number[] = [],
    normals: number[] = [],
    pigment: number[] = []
  const v = new T.Vector3(),
    a = new T.Vector3()
  const midpoint = (i: number) =>
    v.fromBufferAttribute(position, i).lerp(a.fromBufferAttribute(position, i + 1), 0.5)
  for (let i = 0; i + tip < uv.count; i++) {
    if (uv.getX(i) !== 2) continue
    const start = midpoint(i)
    starts.push(...start.toArray())
    const end = a.fromBufferAttribute(position, i + tip)
    tips.push(...end.toArray())
    const middle = down ? start.lerp(end, 0.5) : midpoint(i + 2)
    bends.push(...middle.toArray())
    normals.push(...v.fromBufferAttribute(normal, i + 2).toArray())
    pigment.push(...v.fromBufferAttribute(color, i + 2).toArray())
    for (let k = 0; k < 4; k++) {
      bones?.push(skinIndex.getComponent(i, k))
      weights?.push(skinWeight.getComponent(i, k))
    }
    i += tip
  }
  return instances({ starts, bends, tips, normals, pigment, bones, weights })
}

type Guides = Record<'starts' | 'bends' | 'tips' | 'normals' | 'pigment', number[]> & {
  bones?: number[]
  weights?: number[]
}
function instances({ starts, bends, tips, normals, pigment, bones, weights }: Guides) {
  if (!starts.length) return
  const geo = new T.InstancedBufferGeometry()
  geo.instanceCount = starts.length / 3
  for (const [name, data] of Object.entries({
    rootPoint: starts,
    midPoint: bends,
    endPoint: tips,
    normal: normals,
    color: pigment,
  }))
    geo.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(data), 3))

  if (bones && weights) {
    geo.setAttribute('skinIndex', new T.InstancedBufferAttribute(new Uint16Array(bones), 4))
    geo.setAttribute('skinWeight', new T.InstancedBufferAttribute(new Float32Array(weights), 4))
  }

  // A single draw expands each guide into three tapered, curved silhouettes.
  const vertices: number[] = [],
    indices: number[] = []
  for (let hair = 0; hair < 3; hair++) {
    for (let j = 0; j <= 4; j++) {
      const k = vertices.length / 3
      vertices.push(-1, j / 4, hair, 1, j / 4, hair)
      if (j) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  return geo
}

// Sculpted adults draw each feather and lock of fur as one strip, three
// vertices to a row. Fray feathers into barbs along both edges and comb locks
// into hairs. Leaves stay whole. The colors already include occlusion.
export function vaneStrands(source: T.BufferGeometry) {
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
  return instances(out)
}

export function strandMaterial() {
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.81,
    side: T.DoubleSide,
  })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      `
      attribute vec3 rootPoint, midPoint, endPoint;
      varying vec3 fiberTangent;
      vec3 seedHair(float n){
        vec3 p=fract(n*vec3(.1031,.11369,.13787));
        p+=dot(p,p.yzx+19.19);
        return fract((p.xxy+p.yxx)*p.zyx)-.5;
      }
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      float t=position.y;
      vec3 seed=seedHair(float(gl_InstanceID)*3.+position.z+1.);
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
      float radius=clamp(.0063*len,.00056,.00151)*(.86+.54*seed.z)*(1.-.98*t*t);
      vec3 transformed=mix(mix(root,bend,t),mix(bend,end,t),t)+position.x*width*radius;
      vColor.rgb*=(.53+.69*t)*(.89+.79*seed.y);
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
      vec3 axis=normalize(fiberTangent);
      float sheen=pow(max(0.,1.-abs(axis.z-.09)),5.);
      // The highlight runs along each strand, and shifts with the key.
      vec3 scatter=vec3(0.);
      #if NUM_DIR_LIGHTS > 0
      for(int i=0;i<NUM_DIR_LIGHTS;i++){
        vec3 light=directionalLights[i].direction;
        vec3 halfDir=normalize(light+vec3(0.,0.,1.0001));
        float longitudinal=dot(halfDir,axis)-.087;
        float glint=exp(-29.*longitudinal*longitudinal)*max(0.,dot(normal,light));
        float rim=max(0.,-light.z)*pow(max(0.,1.-abs(normal.z)),2.);
        scatter+=directionalLights[i].color*(glint*.062+rim*.114*sheen);
      }
      #endif
      totalEmissiveRadiance+=sqrt(diffuseColor.rgb)*scatter+diffuseColor.rgb*(.039+.118*sheen);
    `,
      )
  }
  return material
}
