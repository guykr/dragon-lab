import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { blendMuzzle } from '../src/junction.ts'
import { portraitStudies } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { finishes, dispose } from '../src/mesh.ts'

test('the muzzle shares skin tone and normals only where outward-facing surfaces meet', () => {
  // Sample the bridge, an eye margin, the opposite-facing interior and a
  // point beyond the contact radius. Keep the original vertex positions.
  const points = [-0.97, 0.23, 0, -0.63, 0.1, 0.68, -0.77, -0.22, 0.33, -0.58, -0.31, -0.38]
  function surface(z, red) {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(points, 3))
    g.setAttribute(
      'normal',
      new Float32BufferAttribute([0, 0.8, z, 0, 0.8, z, 0, red ? 1 : -1, 0, 0, 0.8, z], 3),
    )
    g.setAttribute('color', new Float32BufferAttribute(Array(4).fill([red, 0, 0]).flat(), 3))
    return g
  }
  const skull = surface(0.6, 1),
    jaw = surface(-0.6, 0)
  jaw.attributes.position.setX(3, -1.63)
  // A small tangent difference should resolve to one normal at contact.
  jaw.attributes.normal.setXYZ(0, 0, 1, 0)
  const original = [skull, jaw].map((g) => g.clone())
  blendMuzzle(skull, [jaw], 4, 1)
  assert.equal(skull.attributes.color.getX(0), 0.5)
  assert.equal(jaw.attributes.color.getX(0), 0.5)
  assert.ok(Math.abs(skull.attributes.normal.getZ(0) - jaw.attributes.normal.getZ(0)) < 1e-5)
  for (const [i, g] of [skull, jaw].entries()) {
    assert.deepEqual(g.attributes.position.array, original[i].attributes.position.array)
    for (const name of ['normal', 'color'])
      assert.deepEqual(g.attributes[name].array.slice(3), original[i].attributes[name].array.slice(3))
  }
})

test('seeded markings and the resting brow bias survive pose changes and regeneration', () => {
  const m = finishes()
  function signature(seed, preview) {
    const { root, head, pose } = dragon({ ...portraitStudies[2], generation: 7, seed }, m, preview)
    const values = new Set()
    head.traverse((mesh) => {
      if (mesh.material !== m.faceArmor && mesh.material !== m.bill) return
      const { pigmentPhase, position } = mesh.geometry.attributes
      assert.equal(pigmentPhase.count, position.count)
      assert.ok(pigmentPhase.normalized)
      values.add(pigmentPhase.getX(0))
    })
    assert.equal(values.size, 1)
    const read = () =>
      ['Left brow', 'Right brow'].map(
        (name) => head.getObjectByName(name).children[0].morphTargetInfluences[0],
      )
    const rest = read()
    assert.ok(Math.abs(rest[0]) > 0 && Math.abs(rest[0]) < 0.25)
    assert.equal(rest[0], -rest[1])
    pose(1.38)
    assert.notDeepEqual(read(), rest)
    pose(0)
    assert.deepEqual(read(), rest)
    dispose(root)
    return [rest[0], ...values]
  }
  const first = signature(8021, true)
  assert.deepEqual(first, signature(8021, false))
  const next = signature(8022, true)
  assert.ok(
    Math.abs(next[1] - first[1]) > 0.05,
    'consecutive seeds should not slide the same pattern by a fraction of a scale',
  )
  assert.notEqual(Math.sign(first[0]), Math.sign(signature(8023, true)[0]))
})
