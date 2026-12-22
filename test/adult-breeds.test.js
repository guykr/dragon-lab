import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generate, mutations, traits, valid } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { finishes, dispose } from '../src/mesh.ts'
import { bodies, grown, meshes, sound } from './adults.js'

test('every body carries every face, crown, wing, tail and mutation', () => {
  const materials = finishes()
  for (let body = 0; body < traits.body.length; body++)
    for (let face = 0; face < traits.face.length; face++) {
      const i = body * 4 + face
      const d = {
        ...generate(9120 + i),
        body,
        face,
        crown: i % traits.crown.length,
        wings: i % traits.wings.length,
        tail: (i + body) % traits.tail.length,
        element: i % 5,
        echo: (i + 2) % 5,
        build: i % 3,
        size: i % 2 ? 60 : 140,
        mutation: mutations[i % 3],
        generation: 7,
      }
      assert.ok(valid(d))
      const { root, head, pose, accents } = dragon(d, materials, true)
      assert.ok(head.getObjectByName('Jaw') && head.getObjectByName('Eyelids'))
      assert.ok(accents.some((a) => a.name === 'Element body'))
      if (d.wings !== traits.wings.indexOf('None')) assert.ok(accents.some((a) => a.name === 'Element wing'))
      for (const { geometry } of accents) {
        const { position, spark, opening } = geometry.attributes
        for (const attribute of [position, spark, opening]) {
          assert.equal(attribute.count, position.count)
          assert.ok(attribute.array.every(Number.isFinite))
        }
      }
      pose(1.24)
      sound(root, 160000)
      dispose(root)
    }
})

test('the twin of a coiled tail moves with its own bones', () => {
  const materials = finishes()
  for (const body of [2, 4, 9]) {
    const { root } = dragon({ ...grown(bodies[body], 9), mutation: 'Twin tails' }, materials, true)
    const used = new Set()
    for (const mesh of meshes(root)) {
      const index = mesh.geometry.attributes.skinIndex,
        weight = mesh.geometry.attributes.skinWeight
      if (!index) continue
      for (let i = 0; i < index.array.length; i++) if (weight.array[i] > 0.5) used.add(index.array[i])
    }
    for (const bone of [6, 9]) assert.ok(used.has(bone), 'body ' + body + ' bone ' + bone)
    dispose(root)
  }
})
