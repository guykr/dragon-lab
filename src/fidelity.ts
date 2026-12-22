import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Materials } from './mesh.ts'
import { strandGeometry, strandMaterial, vaneStrands } from './groom.ts'
import { fibers } from './hide.ts'
import { gem, plated, plume, sail } from './scales.ts'

export const samples = 16

// Stratify a pixel in a 4x4 grid. Visit each quadrant before the second pass.
export function offset(index: number) {
  const x = 2 * (index % 2) + ((index >> 2) & 1)
  const y = 2 * ((index >> 1) & 1) + ((index >> 3) & 1)
  return [(x + 0.5) / 4 - 0.5, (y + 0.5) / 4 - 0.5]
}

// Finishes with a richer version for stills. A finish missing here only gains
// smoother edges and light, so extend this whenever adults get a new one.
export function stillFinishes(materials: Materials) {
  return new Map<T.Material, T.Material>([
    [materials.plume, fibers(true, true)],
    [materials.crust, plated('crust', true)],
    [materials.slick, plated('slick', true)],
    [materials.claw, plated('claw', true)],
    [materials.sail, sail(true)],
    [materials.vane, plume(true)],
    [materials.gem, gem(true)],
  ])
}

export function createRefiner(renderer: T.WebGLRenderer, materials: Materials) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType
  const shot = new T.WebGLRenderTarget(1, 1, { type })
  const average = new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false })
  const hair = strandMaterial()
  const stills = stillFinishes(materials)
  let room: T.WebGLRenderTarget | undefined
  if (hdr) {
    const generator = new T.PMREMGenerator(renderer)
    const environment = new RoomEnvironment()
    room = generator.fromScene(environment, 0.025)
    environment.dispose()
    generator.dispose()
  }
  // Keep the live scene unchanged outside a sample. Children are disposed
  // with their parent dragon, including when changing parents in Combine.
  const prepared = new WeakMap<T.Group, { detail: (on: boolean) => void; sculpted: boolean }>()
  function prepare(root: T.Group) {
    const swaps: [T.Mesh, T.Material, T.Material][] = [],
      strands: T.Mesh[] = [],
      owners: T.Mesh[] = []
    root.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return
      const still = stills.get(obj.material)
      if (still) swaps.push([obj, obj.material, still])
      const down = obj.material === materials.plume
      const geometry =
        obj.material === materials.vane
          ? vaneStrands(obj.geometry)
          : down || obj.material === materials.pelt
            ? strandGeometry(obj.geometry, down)
            : undefined
      if (!geometry) return
      let hairs: T.Mesh
      if (obj instanceof T.SkinnedMesh) {
        const skinned = new T.SkinnedMesh(geometry, hair)
        skinned.bind(obj.skeleton, obj.bindMatrix)
        hairs = skinned
      } else hairs = new T.Mesh(geometry, hair)
      hairs.frustumCulled = false
      hairs.receiveShadow = true
      hairs.visible = false
      strands.push(hairs)
      owners.push(obj)
    })
    // Attach afterwards, so the walk above never visits its own additions.
    for (const [i, hairs] of strands.entries()) owners[i].add(hairs)
    const detail = (on: boolean) => {
      for (const [mesh, live, still] of swaps) mesh.material = on ? still : live
      for (const mesh of strands) mesh.visible = on
    }
    const entry = { detail, sculpted: swaps.some(([, live]) => live === materials.crust || live === materials.slick) }
    prepared.set(root, entry)
    return entry
  }
  // Average linear, premultiplied RGBA with constant blend weights. This
  // avoids a third full-size texture and preserves transparent PNG edges.
  const vertexShader = 'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const blend = new T.ShaderMaterial({
    vertexShader,
    uniforms: { image: { value: shot.texture } },
    fragmentShader:
      'varying vec2 st; uniform sampler2D image;void main(){gl_FragColor=texture2D(image,st);}',
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: T.CustomBlending,
    blendSrc: T.ConstantAlphaFactor,
    blendDst: T.OneMinusConstantAlphaFactor,
  })
  const output = new T.ShaderMaterial({
    vertexShader,
    uniforms: { image: { value: average.texture } },
    fragmentShader: `
    varying vec2 st;
    uniform sampler2D image;
    void main(){
      vec4 pixel=texture2D(image,st);
      // Compress only the bright end of the linear exposure so catchlights
      // and gold retain detail. Convert to sRGB before premultiplying again.
      vec3 rgb=max(vec3(0.),pixel.rgb)*.89/max(pixel.a,.00001);
      // Increase midtone contrast before the highlight rolloff.
      rgb*=.84+.19*smoothstep(.025,.48,dot(rgb,vec3(.213,.715,.072)));
      vec3 bright=max(rgb-.62,vec3(0.));
      rgb=min(rgb,vec3(.62))+.38*(1.-exp(-bright/.38));
      gl_FragColor=vec4(rgb,pixel.a);
      #include <colorspace_fragment>
      gl_FragColor.rgb*=pixel.a;
    }`,
    depthTest: false,
    depthWrite: false,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), blend)
  quad.frustumCulled = false
  const lens = new T.OrthographicCamera()
  const size = new T.Vector2()
  function sample(
    scene: T.Scene,
    camera: T.OrthographicCamera,
    root: T.Group,
    key: T.DirectionalLight,
    i: number,
  ) {
    const { detail, sculpted } = prepared.get(root) ?? prepare(root)
    renderer.getDrawingBufferSize(size)
    const scale = Math.min(1, Math.sqrt(4400000 / (size.x * size.y)))
    const width = Math.max(1, Math.round(size.x * scale)),
      height = Math.max(1, Math.round(size.y * scale))
    shot.setSize(width, height)
    average.setSize(width, height)
    const oldEnvironment = scene.environment,
      oldIntensity = scene.environmentIntensity
    const clear = renderer.autoClear,
      keyPosition = key.position.clone(),
      { normalBias } = key.shadow
    const [x, y] = offset(i)
    const view = lens.copy(camera)
    view.projectionMatrix.elements[12] += (2 * x) / width
    view.projectionMatrix.elements[13] += (2 * y) / height
    view.projectionMatrixInverse.copy(view.projectionMatrix).invert()
    const angle = i * 2.399963
    const radius = 1.78 * Math.sqrt((((i * 7) % samples) + 0.5) / samples)
    try {
      detail(true)
      scene.environment = room?.texture ?? null
      scene.environmentIntensity = 0.127
      key.position.x += Math.cos(angle) * radius
      key.position.z += Math.sin(angle) * radius
      // Plates are thinner than the live offset, which hides the shadows they
      // cast on each other. Moving the key averages out the noise it prevents.
      if (sculpted) key.shadow.normalBias = 0.004
      renderer.setRenderTarget(shot)
      renderer.render(scene, view)
      renderer.setRenderTarget(average)
      renderer.autoClear = false
      if (!i) renderer.clear()
      blend.blendAlpha = 1 / (i + 1)
      quad.material = blend
      renderer.render(quad, lens)
      renderer.setRenderTarget(null)
      quad.material = output
      renderer.render(quad, lens)
    } finally {
      renderer.setRenderTarget(null)
      renderer.autoClear = clear
      scene.environment = oldEnvironment
      scene.environmentIntensity = oldIntensity
      key.position.copy(keyPosition)
      key.shadow.normalBias = normalBias
      detail(false)
    }
  }
  function release() {
    shot.dispose()
    average.dispose()
  }
  return { sample, release }
}
