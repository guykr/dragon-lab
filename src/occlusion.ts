import * as T from 'three'
import { keep, next, replaying } from './tape.ts'

// Bake a soft, local approximation of ambient occlusion in the rest pose.
// A capped density volume keeps the result independent of strand count.
// The two filter radii catch both overlapping feathers and larger cavities.
export function shadeCreases(root: T.Group) {
  root.updateMatrixWorld(true)
  const meshes: T.Mesh[] = []
  const box = new T.Box3()
  const p = new T.Vector3(),
    n = new T.Vector3(),
    matrix = new T.Matrix3()
  root.traverseVisible((o) => {
    if (
      !(o instanceof T.Mesh) ||
      !(o.material instanceof T.MeshStandardMaterial) ||
      o.material.transparent ||
      !o.geometry.attributes.color
    )
      return
    meshes.push(o)
    const g = o.geometry
    if (!g.boundingBox) g.computeBoundingBox()
    box.union(g.boundingBox.clone().applyMatrix4(o.matrixWorld))
  })
  if (!meshes.length) return
  if (replaying()) {
    for (const m of meshes) m.geometry.setAttribute('color', new T.BufferAttribute(next<Float32Array>(), 3))
    return
  }
  const extent = box.getSize(new T.Vector3())
  const scale = Math.min(19 / root.scale.x, 102 / Math.max(extent.x, extent.y, extent.z))
  const offset = box.min.clone().multiplyScalar(-scale).addScalar(8)
  const w = Math.ceil(extent.x * scale) + 17,
    h = Math.ceil(extent.y * scale) + 17,
    plane = w * h,
    count = plane * (Math.ceil(extent.z * scale) + 17)
  let field = new Float32Array(count),
    scratch = new Float32Array(count)
  function position(m: T.Mesh, i: number) {
    p.fromBufferAttribute(m.geometry.attributes.position, i)
      .applyMatrix4(m.matrixWorld)
      .multiplyScalar(scale)
      .add(offset)
  }
  for (const m of meshes) {
    const attr = m.geometry.attributes.position
    for (let i = 0; i < attr.count; i++) {
      position(m, i)
      const k = Math.round(p.x) + w * Math.round(p.y) + plane * Math.round(p.z)
      field[k] = Math.min(1, field[k] + 0.65)
    }
  }
  // Padding keeps the samples away from row and slice boundaries.
  function blur(radius: number) {
    for (const stride of [1, w, plane]) {
      const edge = radius * stride
      for (let i = edge; i < count - edge; i++) {
        let sum = field[i]
        for (let j = 1; j <= radius; j++) sum += field[i - j * stride] + field[i + j * stride]
        scratch[i] = sum / (2 * radius + 1)
      }
      const swap = field
      field = scratch
      scratch = swap
    }
  }
  function sample(data: Float32Array, distance: number) {
    const x = p.x + n.x * distance,
      y = p.y + n.y * distance,
      z = p.z + n.z * distance
    const a = Math.floor(x),
      b = Math.floor(y),
      c = Math.floor(z),
      k = a + b * w + c * plane
    const u = x - a,
      v = y - b,
      t = z - c
    const row = (j: number) => data[j] * (1 - u) + data[j + 1] * u
    return (
      ((1 - v) * row(k) + v * row(k + w)) * (1 - t) +
      ((1 - v) * row(k + plane) + v * row(k + w + plane)) * t
    )
  }
  blur(1)
  const near = field.slice()
  blur(2)
  blur(2)
  for (const m of meshes) {
    const { normal, color } = m.geometry.attributes
    matrix.getNormalMatrix(m.matrixWorld)
    for (let i = 0; i < color.count; i++) {
      position(m, i)
      n.fromBufferAttribute(normal, i).applyNormalMatrix(matrix)
      const local = sample(near, 1.68),
        wide = sample(field, 3.15)
      const amount = Math.min(0.62, Math.max(0, 0.57 * local + 1.13 * wide - 0.073))
      color.setXYZ(
        i,
        color.getX(i) * (1 - 0.91 * amount),
        color.getY(i) * (1 - amount),
        color.getZ(i) * (1 - 0.98 * amount),
      )
    }
    keep(color.array)
  }
}
