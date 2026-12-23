import { test } from 'node:test'
import assert from 'node:assert/strict'
import { heads, plans } from '../src/adult/index.ts'
import { hatchlings, traits, valid } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { finishes, dispose } from '../src/mesh.ts'
import { bodies, grown, sound } from './adults.js'

test('every body and face has its sculpted plan', () => {
  assert.deepEqual(
    bodies.map((d) => d.body),
    traits.body.map((_, i) => i),
  )
  assert.equal(plans.length, traits.body.length)
  assert.equal(heads.length, traits.face.length)
  for (const d of [...bodies, ...hatchlings]) {
    assert.ok(valid(d))
  }
})

test('native dragons stay finite and on budget from hatchling to elder', () => {
  const materials = finishes()
  for (const [i, d] of bodies.entries())
    for (const [generation, preview] of [
      [7, false],
      [0, false],
      [0, true],
      [1, true],
      [11, true],
      // The third level of a wolf wears the most fur.
      ...(d.body === 10 ? [[2, false]] : []),
    ]) {
      const element = generation === 7 ? d.element : (d.element + generation + i) % 5
      const { root } = dragon({ ...grown(d, generation), element }, materials, preview)
      sound(root, preview ? 140000 : 340000)
      dispose(root)
    }
})
