import { test } from 'node:test'
import assert from 'node:assert/strict'
import { portraitStudies } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { stillness } from '../src/gestures.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { hold, poseNames, posesOf } from '../src/poses.ts'
import { bodies, grown } from './adults.js'

const channels = Object.keys(stillness())
const state = (root) => {
  root.updateMatrixWorld(true)
  const all = []
  root.traverse((o) => all.push(...o.matrixWorld.elements))
  all.push(...root.getObjectByName('Eyelids').geometry.attributes.position.array)
  return all
}

test('poses use gesture channels only, and each age has its own set', () => {
  for (const name of poseNames)
    for (const d of [portraitStudies[0], grown(bodies[0])]) {
      const m = hold(name, d)
      assert.deepEqual(Object.keys(m), channels, name)
      assert.ok(Object.values(m).every(Number.isFinite), name)
    }
  assert.deepEqual(hold('rest', grown(bodies[0])), stillness())
  const young = posesOf(portraitStudies[0]),
    old = posesOf(grown(bodies[0]))
  assert.equal(young.length, old.length)
  assert.ok(young.includes('cheer') && !young.includes('roar'))
  assert.ok(old.includes('roar') && !old.includes('cheer'))
})

test('a held pose repeats exactly, differs from the others and leaves no trace', () => {
  const mat = finishes()
  for (const d of [portraitStudies[0], grown(bodies[0]), grown(bodies[4])]) {
    const model = dragon(d, mat, true)
    model.pose(0)
    const rest = state(model.root),
      seen = new Set()
    for (const name of posesOf(d)) {
      model.pose(0, undefined, hold(name, d))
      const once = state(model.root)
      model.pose(0, undefined, hold(name, d))
      assert.deepEqual(state(model.root), once, name)
      assert.ok(once.every(Number.isFinite), name)
      seen.add(once.join())
    }
    assert.equal(seen.size, posesOf(d).length)
    model.pose(0)
    assert.deepEqual(state(model.root), rest)
    dispose(model.root)
  }
})
