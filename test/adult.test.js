import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { Vector3 } from 'three'
import { sculpted } from '../src/adult.ts'
import { hatchlings, portraitStudies, valid } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { finishes, dispose } from '../src/mesh.ts'

const [ember, tide, storm] = portraitStudies
const grown = (d, generation = 7) => ({ ...d, generation })
const meshes = (root) => {
  const all = []
  root.traverse((o) => o.isMesh && all.push(o))
  return all
}
const triangles = (root) => meshes(root).reduce((n, m) => n + m.geometry.index.count / 3, 0)

test('only the native Wolfkin and Skipper lineages use the sculpted adults', () => {
  for (const d of [ember, tide, hatchlings[0], hatchlings[1]]) {
    assert.ok(valid(d))
    assert.ok(!sculpted(d), 'hatchlings keep their own model')
    for (let generation = 1; generation < 12; generation++) assert.ok(sculpted(grown(d, generation)))
    for (const cross of [{ tail: 1 }, { wings: 0 }, { crown: 2 }, { face: 1 }, { mutation: 1 }])
      assert.ok(!sculpted({ ...grown(d), ...cross }), JSON.stringify(cross))
  }
  assert.ok(!sculpted(grown(storm)))
})

test('sculpted adults stay finite and on budget from cub to elder in every element', () => {
  const materials = finishes()
  for (const [study, generation, element, preview] of [
    [ember, 7, 1, false],
    [tide, 7, 4, false],
    [ember, 1, 1, true],
    [tide, 1, 4, true],
    [ember, 3, 2, true],
    [tide, 11, 3, true],
    [ember, 11, 0, true],
  ]) {
    const { root } = dragon({ ...grown(study, generation), element }, materials, preview)
    const parts = meshes(root)
    assert.ok(parts.length < 28)
    const count = triangles(root)
    assert.ok(count > 20000 && count < (preview ? 130000 : 330000), count + ' triangles')
    for (const { geometry } of parts) {
      const n = geometry.attributes.position.count
      for (const attribute of Object.values(geometry.attributes)) {
        assert.equal(attribute.count, n)
        assert.ok(attribute.array.every(Number.isFinite))
      }
      assert.ok(geometry.index.array.every((i) => i < n))
      const weight = geometry.attributes.skinWeight
      if (weight)
        for (let i = 0; i < n; i += 97) {
          const sum = weight.getX(i) + weight.getY(i) + weight.getZ(i) + weight.getW(i)
          assert.ok(Math.abs(sum - 1) < 1e-4)
        }
    }
    dispose(root)
  }
})

test('sculpted adults build the same creature twice and rest at the same pose', () => {
  const materials = finishes()
  for (const study of [ember, tide]) {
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
  for (const study of [ember, tide]) {
    const { root, head, pose } = dragon(grown(study), materials, true)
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
    const skin = meshes(root).find((o) => o.isSkinnedMesh)
    const { position } = skin.geometry.attributes
    const p = new Vector3()
    let planted = 0
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) > 0.12 || position.getX(i) > 0.5) continue
      p.fromBufferAttribute(position, i)
      skin.applyBoneTransform(i, p)
      assert.ok(Math.abs(p.y - position.getY(i)) < 1e-5)
      planted++
    }
    assert.ok(planted > 100)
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
  for (const study of [ember, tide]) {
    const edits = [{ hue: 40 }, { size: 130 }, { horns: 70 }, { span: 130 }, { build: 1 }, { echo: 3 }]
    for (const pattern of [0, 1, 2]) edits.push({ pattern })
    const looks = [{}, ...edits].map((edit) => look({ ...grown(study), ...edit }))
    assert.equal(new Set(looks).size, looks.length)
  }
})
