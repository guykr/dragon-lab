import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3 } from 'three'
import { dragon } from '../src/dragon.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { bodies, grown, meshes } from './adults.js'

test('every hatchling shows the face it inherited, with lidded eyes and no jutting jaw', () => {
  const materials = finishes()
  // How far the head reaches ahead of the eyes, in eye widths, on a plain face.
  const overhang = (body) => {
    const { root, head } = dragon({ ...bodies[body], face: 0, crown: 0, generation: 0 }, materials, true)
    root.updateMatrixWorld(true)
    assert.ok(head.getObjectByName('Eyelids'), 'body ' + body + ' has no eyelids')
    const lens = meshes(head).find((m) => m.material === materials.cornea)
    assert.ok(lens, 'body ' + body + ' has no cornea')
    const eye = new Box3().setFromObject(lens, true)
    const front = new Box3().setFromObject(head, true).min.x
    dispose(root)
    return (eye.min.x - front) / (eye.max.y - eye.min.y)
  }
  const drake = overhang(0)
  for (const body of [5, 7]) assert.ok(overhang(body) < drake + 0.5, 'body ' + body + ' juts out')
})

test('living lights pulse, return to the same still and stay apart from the element', () => {
  const materials = finishes()
  for (const generation of [0, 1, 7]) {
    const { root, pose, accents, glows } = dragon(grown(bodies[7], generation), materials, true)
    assert.ok(glows.length)
    assert.ok(accents.every((a) => !glows.includes(a)))
    const sizes = () => glows.flatMap((g) => [...g.geometry.attributes.size.array])
    pose(0)
    const still = sizes()
    pose(1.3)
    assert.ok(sizes().every(Number.isFinite))
    assert.notDeepEqual(sizes(), still)
    pose(0)
    assert.deepEqual(sizes(), still)
    dispose(root)
  }
})
