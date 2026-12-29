import * as T from 'three'
import type { dragon } from './dragon.ts'
import type { DNA } from './dna.ts'
import { dispose, solid } from './mesh.ts'
import { closeOf, hold, type PoseName } from './poses.ts'

// The light a dragon stands in and where the camera looks from, for the page and for the
// worker that draws the small pictures.
export function lighting(scene: T.Scene) {
  scene.add(new T.HemisphereLight(0xfff8ee, 0xe6c5a3, 0.674))
  function lamp(color: number, power: number, x: number, y: number, z: number) {
    const l = new T.DirectionalLight(color, power)
    l.position.set(x, y, z)
    scene.add(l)
    return l
  }
  const key = lamp(0xfff0dd, 3.47, -4.2, 7, 4.6)
  key.castShadow = true
  key.shadow.mapSize.setScalar(2048)
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.1, far: 20 })
  key.shadow.bias = -0.00032
  key.shadow.normalBias = 0.018
  key.shadow.radius = 4.5
  lamp(0xc3d9ff, 2.14, 3, 4, -5)
  lamp(0xffd3a1, 3.46, -1.5, 2.7, -5.5)
  lamp(0xc6dcff, 0.34, 3, 1, 4)
  return key
}
export const direction = new T.Vector3(-0.533, 0.184, 0.846).normalize()
// A held pose bends the skin, so `posed` measures it as drawn, from any side.
// Its picture may include the pedestal.
type Posed = { from?: T.Vector3; base?: T.Group }
// Widen `bounds` by every vertex as a camera sees it. A dragon has a hundred thousand of
// them or more, and this runs while a person waits for it, so it works on plain numbers.
function span({ array, count }: T.BufferAttribute, { elements: e }: T.Matrix4, { min, max }: T.Box3) {
  for (let i = 0; i < count * 3; i += 3) {
    const x = array[i],
      y = array[i + 1],
      z = array[i + 2],
      w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]),
      a = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w,
      b = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w,
      c = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w
    if (a < min.x) min.x = a
    if (a > max.x) max.x = a
    if (b < min.y) min.y = b
    if (b > max.y) max.y = b
    if (c < min.z) min.z = c
    if (c > max.z) max.z = c
  }
}
export function frame(camera: T.OrthographicCamera, root: T.Group, aspect: number, stage: boolean, posed?: Posed) {
  camera.position.copy(posed?.from ?? direction).multiplyScalar(18)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  root.updateMatrixWorld()
  const v = new T.Vector3(),
    bounds = new T.Box3()
  const modelView = new T.Matrix4()
  const measure = (o: T.Object3D) => {
    if (!solid(o)) return
    modelView.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld)
    const pos = o.geometry.attributes.position
    if (!posed) return span(pos as T.BufferAttribute, modelView, bounds)
    for (let i = 0; i < pos.count; i += 5) bounds.expandByPoint(o.getVertexPosition(i, v).applyMatrix4(modelView))
  }
  root.traverseVisible(measure)
  posed?.base?.updateMatrixWorld()
  posed?.base?.traverse(measure)
  const mid = bounds.getCenter(v)
  const y = stage ? Math.max(1.55, mid.y - 0.36) : mid.y
  const x = stage ? mid.x * 0.61 : mid.x
  const target = new T.Vector3(x, y, 0).applyQuaternion(camera.quaternion)
  camera.position.add(target)
  const w = 2 * Math.max(bounds.max.x - x, x - bounds.min.x, stage ? 3.49 + Math.abs(x - 0.13) : 0)
  const h = 2 * Math.max(bounds.max.y - y, stage ? y + 1.217 : y - bounds.min.y)
  const size = Math.max(w / aspect, h, stage ? 5.97 : 0) * (stage ? 1.065 : posed?.base ? 1.1 : 1.218)
  Object.assign(camera, {
    left: (-size * aspect) / 2,
    right: (size * aspect) / 2,
    top: size / 2,
    bottom: -size / 2,
    zoom: 1,
  })
  camera.updateProjectionMatrix()
  return target
}
// Half the height that shows all of a dragon to a camera looking at `at`.
export function reach(camera: T.Camera, at: T.Vector3, root: T.Group, aspect: number) {
  camera.updateMatrixWorld()
  root.updateMatrixWorld()
  const mid = at.clone().applyMatrix4(camera.matrixWorldInverse),
    modelView = new T.Matrix4(),
    v = new T.Vector3()
  let half = 0
  root.traverseVisible((o) => {
    if (!solid(o)) return
    modelView.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld)
    const pos = o.geometry.attributes.position
    for (let i = 0; i < pos.count; i += 5) {
      v.fromBufferAttribute(pos, i).applyMatrix4(modelView).sub(mid)
      half = Math.max(half, Math.abs(v.y), Math.abs(v.x) / aspect)
    }
  })
  return half
}
// Point `at` the face, and return half the height that frames it.
export function spot({ head, portrait, age }: ReturnType<typeof dragon>, aspect: number, at: T.Vector3) {
  head.updateWorldMatrix(true, false)
  at
    .set(...(portrait?.at ?? ([-0.28, 0.012 + 0.507 * age, 0] as const)))
    .applyMatrix4(head.matrixWorld)
  const scale = head.getWorldScale(new T.Vector3())
  // Account for a high vault and horns even when the cheeks are narrow.
  const extent = Math.max(scale.z, scale.y * (1 + 0.12 * age))
  return portrait
    ? portrait.half * scale.y * Math.max(1, 1.02 / aspect)
    : Math.max((1.35 + 0.65 * age) * extent, ((1.55 + 0.43 * age) * scale.x) / aspect)
}
// Aim a camera at the head, `close` times as wide as the face, with room for horns.
export function closeup(camera: T.OrthographicCamera, model: ReturnType<typeof dragon>, aspect: number, close: number, from = direction) {
  const at = new T.Vector3(),
    half = close * spot(model, aspect, at)
  at.y += 0.1 * half
  camera.position.copy(from).multiplyScalar(18).add(at)
  camera.lookAt(at)
  Object.assign(camera, { top: half, bottom: -half, left: -half * aspect, right: half * aspect, zoom: 1 })
  camera.updateProjectionMatrix()
  return at
}

type Model = ReturnType<typeof dragon>
// The part of a dragon that a preview shows.
export type Detail = 'whole' | 'head' | 'tail'
// What a small picture is of: the dragon as it is, one part of it, or a pose.
export type Look = { detail?: Detail; pose?: PoseName }
// Asking whether a shader compiled waits until it has, so only development does.
export const trusting = (renderer: T.WebGLRenderer) => {
  renderer.debug.checkShaderErrors = import.meta.env.DEV
  return renderer
}
export const thumbSize = [320, 232] as const
// The dragon a picture is taken of. A set of poses shares one, or two where some of them
// need the body that stands. Anything else finds a dragon that has not moved yet.
export function sitters(make: (d: DNA, up: boolean) => Model | Promise<Model>) {
  let id = '',
    here: (Model | undefined)[] = []
  return async (d: DNA, up: boolean, { pose }: Look) => {
    const next = JSON.stringify([d, !!pose])
    if (next !== id) {
      for (const model of here) if (model) dispose(model.root)
      here = []
      id = next
    }
    return (here[+up] ??= await make(d, up))
  }
}
// A finished picture as an address that can be kept.
export const address = (blob: Blob) =>
  new Promise<string>((done, fail) => {
    const reader = new FileReader()
    reader.onload = () => done(reader.result as string)
    reader.onerror = () => fail(reader.error)
    reader.readAsDataURL(blob)
  })
// Aim at a finished dragon for a small picture of it.
export function compose(lens: T.OrthographicCamera, model: Model, d: DNA, { detail, pose }: Look) {
  const aspect = thumbSize[0] / thumbSize[1]
  if (pose) {
    model.pose(0, undefined, hold(pose, d))
    const close = closeOf(pose)
    if (close) return void closeup(lens, model, aspect, close)
    frame(lens, model.root, aspect, false, {})
  } else frame(lens, model.root, aspect, false)
  if (!pose && !detail) return
  lens.zoom = 1.12
  if (detail && detail !== 'whole') {
    const at = new T.Vector3(),
      whole = lens.top
    let half = 0.5 * whole
    if (detail === 'head') half = Math.min(whole, 1.3 * spot(model, aspect, at))
    else model.torso.localToWorld(at.set(...model.tip))
    // Leave room above for horns, and for plumes that rise from the tip.
    if (detail === 'head') at.y += 0.16 * half
    else at.y += 0.12 * half
    lens.position.copy(direction).multiplyScalar(18).add(at)
    lens.zoom = whole / half
  }
  lens.updateProjectionMatrix()
}
