import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { heads } from '../src/adult/index.ts'
import { gazeAxis } from '../src/adult/gaze.ts'
import { dragon } from '../src/dragon.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { bodies, grown, meshes } from './adults.js'
import { mine } from './parts.js'

test('young eyes rest in the face instead of standing out as balls', () => {
  const materials = finishes()
  for (const body of mine(bodies))
    for (const face of heads.keys()) {
        // Every pairing once, with the levels spread over both.
        const generation = [0, 1, 3, 5][(body.body + face) % 4]
        const { root, head } = dragon({ ...grown(body, generation), face }, materials, true)
        const lens = meshes(head).find((m) => m.material === materials.cornea).geometry.attributes.position
        const axis = new T.Vector3(...gazeAxis),
          p = new T.Vector3(),
          box = new T.Box3()
        let near = Infinity,
          far = -Infinity
        // The second half of the lens belongs to the near eye.
        for (let i = lens.count / 2; i < lens.count; i++) {
          p.fromBufferAttribute(lens, i)
          box.expandByPoint(p)
          const depth = p.dot(axis)
          near = Math.min(near, depth)
          far = Math.max(far, depth)
        }
        const radius = (box.max.y - box.min.y) / 2
        assert.ok((far - near) / radius < 0.75, body.body + '/' + face + ' at ' + (generation + 1))
        dispose(root)
      }
})
