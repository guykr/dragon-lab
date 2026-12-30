import * as T from 'three'
import type { V } from './mesh.ts'

// A single point batch shades all the soft light pools and sparks. Point sizes
// are measured in model units, so the aura follows camera zoom and PNG scale. The studio
// looks without perspective, where w is 1. The arena divides by the distance.
export function lights(centres: V[], radii: number[], colors: number[]) {
  const geo = new T.BufferGeometry()
  const a = new T.Float32BufferAttribute(centres.flat(), 3)
  geo.setAttribute('position', a)
  geo.setAttribute('size', new T.Float32BufferAttribute(radii, 1))
  geo.setAttribute('tint', new T.Float32BufferAttribute(colors, 3))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { pixels: { value: 1 } },
    vertexShader: `attribute float size;attribute vec3 tint;uniform float pixels;varying vec3 v;
 void main(){v=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 gl_PointSize=size*pixels*projectionMatrix[1][1]*.5/gl_Position.w;}`,
    fragmentShader: `varying vec3 v;
 void main(){float d=length(gl_PointCoord-vec2(.5))*2.;
 float halo=pow(max(0.,1.-d),2.9);gl_FragColor=vec4(v,halo);
 #include <colorspace_fragment>
 }`,
  })
  const points = new T.Points(geo, mat)
  const dims = new T.Vector2()
  points.onBeforeRender = (renderer) => {
    mat.uniforms.pixels.value = renderer.getDrawingBufferSize(dims).y
  }
  points.frustumCulled = false
  return { points, a }
}
