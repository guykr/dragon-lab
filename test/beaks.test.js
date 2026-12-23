import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { dragon } from '../src/dragon.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { bodies, grown, meshes } from './adults.js'
import { mine } from './parts.js'

// World-space vertices of the horn colored geometry that rides on one bone.
function horn(root, bone) {
  const out = []
  const p = new T.Vector3()
  root.updateMatrixWorld(true)
  for (const m of meshes(root)) {
    if (!m.isSkinnedMesh || m.material !== root.userData.claw) continue
    const { position, skinIndex } = m.geometry.attributes
    for (let i = 0; i < position.count; i++)
      if (skinIndex.getX(i) === bone) out.push(m.localToWorld(p.fromBufferAttribute(position, i)).clone())
  }
  return out
}

test('an inherited beak leads the face at every age, on every body', () => {
  const materials = finishes()
  for (const [i, body] of mine(bodies.entries()))
    // Neighboring bodies share the levels between them.
    for (const generation of i % 2 ? [0, 3, 7] : [1, 5]) {
      const { root, head } = dragon({ ...grown(body, generation), face: 1 }, materials, true)
      root.userData.claw = materials.claw
      const label = 'body ' + body.body + ' level ' + (generation + 1)
      const upper = horn(root, 2),
        lower = horn(root, 3)
      const front = (list) => list.reduce((x, p) => Math.min(x, p.x), Infinity)
      const lens = meshes(head).find((m) => m.material === materials.cornea)
      const eye = new T.Box3().setFromObject(lens)
      const size = (eye.max.z - eye.min.z) / 2
      // Both halves are there, the hooked upper one reaching past the lower.
      assert.ok(front(upper) < front(lower), label)
      // The eyes of a chick are nearly as big as its bill.
      assert.ok(eye.min.x - front(upper) > size * (generation ? 0.3 : 0.1), label + ' lost its beak')
      dispose(root)
    }
})
