import * as T from 'three'

// Each loose guide in the coat batch has two roots, a tip, and (for
// fur) a pair of control vertices. Feather down uses a straight guide.
// The guide colors already include local occlusion and coat markings.
export function strandGeometry(source: T.BufferGeometry, down = false) {
  const tip = down ? 2 : 4
  const { uv, position, normal, color } = source.attributes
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
    i += tip
  }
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
