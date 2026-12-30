import * as T from 'three'
import { cardSize } from '../teeth.ts'

// The card a beaten dragon turns into: the same picture the studio paints, on a card with
// two sides that floats in the ring.

export type Faces = { face?: HTMLCanvasElement; back: HTMLCanvasElement }
// Where it is, how tall, which way it faces, and how much it still glows from the change.
export type Held = { at: T.Vector3; size: number; turn: number; tilt: number; glow: number; sheen: number }
// Width of a card that is 1 tall.
export const breadth = cardSize[0] / cardSize[1]

export function keepsake() {
  const w = breadth / 2,
    h = 0.5,
    r = 0.05 * breadth,
    outline = new T.Shape()
  outline.moveTo(-w + r, -h)
  outline.lineTo(w - r, -h).absarc(w - r, -h + r, r, -Math.PI / 2, 0, false)
  outline.lineTo(w, h - r).absarc(w - r, h - r, r, 0, Math.PI / 2, false)
  outline.lineTo(-w + r, h).absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false)
  outline.lineTo(-w, -h + r).absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false)
  const thick = 0.016,
    flat = new T.ShapeGeometry(outline, 8),
    { position, uv } = flat.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / breadth + 0.5, position.getY(i) + 0.5)
  const rim = new T.ExtrudeGeometry(outline, { depth: thick, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -thick / 2)
  // Printed colors stay what they are, whatever the light of the arena does. Only a band
  // of light passes over them now and then.
  const paper = () =>
    new T.ShaderMaterial({
      uniforms: { map: { value: null as T.Texture | null }, glow: { value: 0 }, sheen: { value: -1 } },
      vertexShader: 'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
        uniform sampler2D map;uniform float glow,sheen;varying vec2 st;
        void main(){
          vec3 c=texture2D(map,st).rgb;
          float band=exp(-pow((st.x+.45*st.y-sheen)*7.,2.));
          c+=band*(.1+.35*c);
          gl_FragColor=vec4(mix(c,vec3(1.),glow),1.);
          #include <colorspace_fragment>
        }`,
    })
  const group = new T.Group(),
    front = new T.Mesh(flat, paper()),
    back = new T.Mesh(flat, paper()),
    edge = new T.Mesh(rim, new T.MeshBasicMaterial({ color: 0xd9b45e }))
  front.position.z = thick / 2 + 0.001
  back.position.z = -front.position.z
  back.rotation.y = Math.PI
  edge.castShadow = true
  group.add(front, back, edge)
  group.visible = false
  group.rotation.order = 'YXZ'
  let prints: T.Texture[] = []
  const forget = () => {
    for (const p of prints) p.dispose()
    prints = []
  }
  return {
    group,
    // Send both sides to the graphics card before anyone looks.
    print({ face, back: rear }: Faces, renderer: T.WebGLRenderer) {
      forget()
      prints = [face ?? rear, rear].map((canvas) => {
        const map = new T.CanvasTexture(canvas)
        map.colorSpace = T.SRGBColorSpace
        map.anisotropy = 8
        renderer.initTexture(map)
        return map
      })
      front.material.uniforms.map.value = prints[0]
      back.material.uniforms.map.value = prints[1]
    },
    put(held: Held | undefined) {
      group.visible = !!held && !!prints.length
      if (!held) return
      group.position.copy(held.at)
      group.rotation.set(held.tilt, held.turn, 0)
      group.scale.setScalar(Math.max(0.001, held.size))
      for (const m of [front.material, back.material]) {
        m.uniforms.glow.value = held.glow
        m.uniforms.sheen.value = held.sheen
      }
    },
    dispose() {
      forget()
      flat.dispose()
      rim.dispose()
      for (const m of [front, back, edge]) m.material.dispose()
    },
  }
}
