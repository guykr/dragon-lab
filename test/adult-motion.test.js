import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { Vector3 } from 'three'
import { portraitStudies } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { finishes, dispose } from '../src/mesh.ts'
import { bodies, grown, meshes } from './adults.js'

const [ember, tide, storm] = portraitStudies

test('sculpted adults build the same creature twice and rest at the same pose', () => {
  const materials = finishes()
  for (const study of bodies) {
    const a = dragon(grown(study), materials, true),
      b = dragon(grown(study), materials, true)
    const [left, right] = [meshes(a.root), meshes(b.root)]
    assert.equal(left.length, right.length)
    left.forEach((m, i) =>
      assert.deepEqual(m.geometry.attributes.position.array, right[i].geometry.attributes.position.array),
    )
    const state = () => {
      a.root.updateMatrixWorld(true)
      const all = []
      a.root.traverse((o) => all.push(...o.matrixWorld.elements))
      all.push(...a.head.getObjectByName('Eyelids').geometry.attributes.position.array)
      return all
    }
    a.pose(0)
    const rest = state()
    a.pose(1.36)
    assert.notDeepEqual(state(), rest)
    a.pose(0)
    assert.deepEqual(state(), rest)
    dispose(a.root)
    dispose(b.root)
  }
})

test('sculpted jaws bite, lids close and the feet stay planted', () => {
  const materials = finishes()
  // Each head gets its bite checked, and each standing body its feet.
  for (const study of [...bodies, ...[0, 1, 2, 3].map((face) => ({ ...tide, face }))]) {
    const { root, head, pose } = dragon(grown(study), materials, true)
    assert.ok(root.getObjectByName('Bite'))
    const jaw = head.getObjectByName('Jaw')
    const lids = head.getObjectByName('Eyelids').geometry.attributes.position
    const strip = 7 // vertices from the wet edge to the socket
    const middle = 8 * strip
    const gap = () => lids.getY(middle) - lids.getY(17 * strip + middle)
    pose(0)
    const open = gap(),
      closed = jaw.rotation.z
    assert.ok(open > 0)
    let bite = closed,
      least = open
    for (let t = 0; t < 7; t += 0.02) {
      pose(t)
      bite = Math.max(bite, jaw.rotation.z)
      least = Math.min(least, gap())
    }
    assert.ok(bite > closed + 0.03)
    assert.ok(least < open * 0.2, 'a blink closes the eye')

    // Paws belong to the fixed base bone, so breathing never slides them.
    pose(1.1)
    root.updateMatrixWorld(true)
    const p = new Vector3()
    let planted = 0
    for (const skin of meshes(root).filter((o) => o.isSkinnedMesh)) {
      const { position } = skin.geometry.attributes
      for (let i = 0; i < position.count; i++) {
        if (position.getY(i) > 0.12 || position.getX(i) > 0.5) continue
        p.fromBufferAttribute(position, i)
        skin.applyBoneTransform(i, p)
        assert.ok(Math.abs(p.y - position.getY(i)) < 1e-5)
        planted++
      }
    }
    // Starcoil floats.
    if (study.body !== 4) assert.ok(planted > 60, 'body ' + study.body)
    dispose(root)
  }
})

test('every slider, marking and inherited echo still changes a sculpted adult', () => {
  const materials = finishes()
  const look = (d) => {
    const { root } = dragon(d, materials, true)
    const hash = createHash('md5')
    for (const { geometry } of meshes(root))
      for (const key of ['position', 'color'])
        if (geometry.attributes[key]) hash.update(new Uint8Array(geometry.attributes[key].array.buffer))
    dispose(root)
    return hash.digest('hex')
  }
  for (const study of [ember, tide, storm]) {
    const edits = [
      { hue: 40 },
      { size: 130 },
      { horns: 70 },
      { span: 130 },
      { build: 1 },
      { echo: (study.element + 2) % 5 },
    ]
    for (const pattern of [0, 1, 2, 4, 5, 6, 7, 8, 9]) edits.push({ pattern })
    const looks = [{}, ...edits].map((edit) => look({ ...grown(study), ...edit }))
    assert.equal(new Set(looks).size, looks.length)
  }
})

test('brows keep a seeded bias at rest and the chest breathes', () => {
  const materials = finishes()
  const rest = (seed) => {
    const { root, head, pose } = dragon({ ...grown(storm), seed }, materials, true)
    const lids = head.getObjectByName('Eyelids').geometry.attributes.position
    // The upper lid of each eye, at the middle of its wet edge.
    const strip = 7,
      middle = 8 * strip
    const read = () => [lids.getY(middle), lids.getY(2 * 17 * strip + middle)]
    const still = read()
    pose(1.38)
    assert.notDeepEqual(read(), still)
    const skin = meshes(root).find((o) => o.isSkinnedMesh)
    const chest = skin.skeleton.bones[1]
    pose(Math.PI / (2 * 1.83))
    assert.ok(chest.scale.x > 1.01)
    pose(0)
    assert.equal(chest.scale.x, 1)
    assert.deepEqual(read(), still)
    dispose(root)
    return still[0] - still[1]
  }
  const bias = rest(8021)
  assert.ok(Math.abs(bias) > 1e-5)
  const others = [8022, 8023, 8024, 8025, 8026].map(rest)
  assert.ok(others.some((x) => Math.sign(x) !== Math.sign(bias)))
})
