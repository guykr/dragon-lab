import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cranium } from '../src/cranium.ts'
import { portraitStudies, generate, traits, mutations, valid } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { dispose, finishes } from '../src/mesh.ts'

test('the four shape keys share closed oriented topology and deform deterministically', () => {
  for (const preview of [true, false]) {
    const reference = cranium(portraitStudies[0], 1, preview)
    const edges = new Map()
    const idx = reference.index.array
    const n = reference.attributes.position.count
    for (let k = 0; k < idx.length; k++) {
      const a = idx[k],
        b = idx[k % 3 === 2 ? k - 2 : k + 1]
      assert.ok(a !== b && a < n && b < n)
      const id = a * n + b
      assert.ok(!edges.has(id))
      edges.set(id, true)
    }
    for (const id of edges.keys()) assert.ok(edges.has((id % n) * n + Math.floor(id / n)))
    assert.equal(n - edges.size / 2 + idx.length / 3, 2)
    const shapes = []
    for (let face = 0; face < 4; face++) {
      const d = { ...portraitStudies[0], face }
      const adult = cranium(d, 1, preview)
      const shape = adult.attributes.position.array
      assert.ok(shape.every(Number.isFinite))
      assert.deepEqual(adult.index.array, idx)
      assert.deepEqual(shape, cranium(d, 1, preview).attributes.position.array)
      assert.notDeepEqual(shape, cranium(d, 0.4, preview).attributes.position.array)
      for (const other of shapes) assert.notDeepEqual(shape, other)
      shapes.push(shape)
    }
  }
})

test('each body supports all inherited faces with mixed elements, sizes and mutations', () => {
  const m = finishes()
  for (let body = 0; body < traits.body.length; body++)
    for (let face = 0; face < traits.face.length; face++) {
      const i = body * 4 + face
      const d = {
        ...generate(9120 + i),
        body,
        face,
        element: i % 5,
        echo: (i + 2) % 5,
        wings: i % 7,
        build: i % 3,
        size: i % 2 ? 60 : 140,
        mutation: mutations[i % 3],
        generation: 7,
      }
      assert.ok(valid(d))
      const { root, head, pose } = dragon(d, m, true)
      const jaw = head.getObjectByName('Bite')
      if (body === 7 && face === 0) assert.equal(jaw, undefined)
      else {
        assert.ok(jaw)
        assert.equal(jaw.children[0].material, face === 1 ? m.bill : m.faceArmor)
      }
      pose(1.24)
      root.traverse((o) => {
        if (!o.geometry) return
        for (const attr of Object.values(o.geometry.attributes))
          assert.ok(attr.array.every(Number.isFinite), traits.body[body])
      })
      dispose(root)
    }
})

test('breath moves the thorax and its covering together and leaves paws planted', () => {
  const m = finishes()
  // A crossed tail keeps every study on the modular model.
  for (const study of portraitStudies) {
    const { root, pose, accents } = dragon({ ...study, tail: 1, generation: 7 }, m)
    const anchor = accents.find((o) => o.name === 'Element body')
    const muscles = anchor.parent.children.filter((o) => o.isMesh && o.morphTargetInfluences)
    assert.ok(muscles.some((o) => o.material === m.armor))
    assert.ok(anchor.geometry.attributes.opening.array.some((x) => x !== 0))
    pose(Math.PI / (2 * 1.83))
    for (const mesh of muscles) {
      const g = mesh.geometry,
        delta = g.morphAttributes.position[0]
      assert.equal(mesh.morphTargetInfluences[0], 1)
      assert.ok(delta.array.every(Number.isFinite))
      for (let i = 0; i < delta.count; i++)
        if (g.attributes.position.getY(i) < 0.45) {
          assert.equal(Math.hypot(delta.getX(i), delta.getY(i), delta.getZ(i)), 0)
        }
    }
    pose(0)
    assert.ok(muscles.every((o) => o.morphTargetInfluences[0] === 0))
    dispose(root)
  }
})
