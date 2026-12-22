import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cranium } from '../src/cranium.ts'
import { portraitStudies } from '../src/dna.ts'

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
