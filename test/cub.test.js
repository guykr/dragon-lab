import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cubSkull } from '../src/adult/cub.ts'
import { infancy } from '../src/adult/youth.ts'
import { portraitStudies, maturity } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { posesOf } from '../src/poses.ts'
import { bodies, grown, meshes } from './adults.js'

const left = (generation) => infancy(1 - maturity({ generation }))

test('the hatchling fades out over two levels', () => {
  assert.equal(left(0), 1)
  assert.ok(left(1) > 0.3 && left(1) < 0.6)
  for (const generation of [2, 3, 7, 11]) assert.equal(left(generation), 0)
})

test('the nose stays on the tip of the muzzle at any length and age', () => {
  for (const face of [0, 2, 3])
    for (const muzzle of [60, 100, 140])
      for (const t of [1, left(1)]) {
        const skull = cubSkull({ ...portraitStudies[0], face, muzzle }, true, t),
          name = `face ${face} muzzle ${muzzle} at ${t}`
        // Find the point of the snout that reaches furthest ahead.
        let tip = [0, 0, 0]
        for (let y = -0.5; y < 0.2; y += 0.01) {
          let x = -3
          while (x < 0 && skull.at(x, y, 0) > 0) x += 0.005
          if (x < tip[0]) tip = [x, y, 0]
        }
        assert.ok(skull.leather(tip) > 0.5, name + ' has its nose elsewhere')
        // The skull is only read this far ahead.
        assert.ok(-tip[0] < Math.max(skull.reach, skull.front) + 0.2, name + ' is cut off')
      }
})

test('nothing hangs from the jaw of a young dragon until it forms', () => {
  const materials = finishes()
  for (const body of [bodies[0], ...portraitStudies])
    for (const generation of [0, 1, 2]) {
      const d = { ...grown(body, generation), face: 0 }
      const { root } = dragon(d, materials, true)
      const bite = root.getObjectByName('Bite')
      assert.equal(meshes(bite).length > 0, generation > 1)
      assert.equal(posesOf(d).includes('roar'), generation > 1)
      dispose(root)
    }
})
