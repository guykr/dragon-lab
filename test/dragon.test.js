import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  portraitStudies,
  hatchlings,
  specimens,
  mutations,
  starters,
  generate,
  valid,
  offered,
  traits,
} from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { finishes, dispose } from '../src/mesh.ts'
import {
  Box3,
  OrthographicCamera,
  Vector2,
  Vector3,
} from 'three'
import { mine, once } from './parts.js'

once('seeded generation is stable and covers every trait family', () => {
  const rows = Array.from({ length: 700 }, (_, i) => generate(i * 1291))
  assert.ok(rows.every(valid))
  assert.ok(starters.every(valid))
  assert.deepEqual(generate(0), generate(0))
  assert.deepEqual(generate(162666), rows[126])
  for (const k of Object.keys(traits))
    // A bare crown or tail is only ever chosen.
    assert.equal(
      new Set(rows.map((d) => d[k])).size,
      offered(k).length - Number(k === 'crown' || k === 'tail'),
    )
  assert.ok(!valid({ ...rows[0], face: 4 }))
})
test('starter and extreme forms stay finite and within the stage budget', () => {
  const materials = finishes()
  const variants = []
  for (let i = 0; i < 18; i++) {
    const k = i % 2 ? 140 : 60
    variants.push({
      ...generate(i * 25189),
      body: Math.floor(i / 6) % 3,
      crown: i % traits.crown.length,
      wings: (i + 1) % traits.wings.length,
      face: i % 4,
      tail: (i + 3) % traits.tail.length,
      span: k,
      size: k,
      horns: 200 - k,
    })
  }
  for (const dna of mine([...starters, ...hatchlings, ...specimens, ...variants])) {
    const { root, pose } = dragon(dna, materials)
    pose(2.2)
    let calls = 0,
      faces = 0
    root.traverse((mesh) => {
      if (!mesh.isMesh) return
      const g = mesh.geometry
      for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite))
      assert.equal(g.attributes.position.count, g.attributes.color.count)
      assert.ok(g.index.array.every((i) => i < g.attributes.position.count))
      calls++
      faces += g.index.count / 3
    })
    const box = new Box3().setFromObject(root, true)
    assert.ok(box.min.y > -0.6 && box.max.y < 8)
    const triangleBudget = 340000
    assert.ok(
      calls < 28 && faces < triangleBudget,
      `${traits.body[dna.body]} uses ${calls} calls and ${faces} triangles`,
    )
    dispose(root)
  }
})

once('each hatchling uses a lighter mesh in the gallery', () => {
  const materials = finishes()
  for (const dna of hatchlings) {
    const count = (preview) => {
      const { root } = dragon(dna, materials, preview)
      let tris = 0
      root.traverse((mesh) => {
        if (mesh.isMesh) tris += mesh.geometry.index.count / 3
      })
      dispose(root)
      return tris
    }
    assert.ok(count(true) < count(false), traits.body[dna.body])
  }
})

test('rare meshes stay finite on every atlas body, with growth on the actual model', () => {
  const materials = finishes()
  for (const [i, d] of mine([...hatchlings, ...specimens].entries())) {
    let prior = 0
    for (const generation of [0, 1, 2, 3, 9]) {
      const dna = {
        ...d,
        generation,
        mutation: generation >= 3 ? mutations[(i + generation) % 3] : undefined,
      }
      const { root, pose } = dragon(dna, materials, true)
      assert.ok(root.scale.x > prior)
      prior = root.scale.x
      pose(1.4)
      const box = new Box3().setFromObject(root, true)
      assert.ok([...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite))
      dispose(root)
    }
  }
})

once('eyelids sweep across the corneas and reset after a glance', () => {
  const materials = finishes()
  for (const d of hatchlings) {
    const { root, head, pose } = dragon(d, materials, true)
    const lid = head.getObjectByName('Eyelids').geometry.attributes.position
    const eye = head.children.find((o) => o.material === materials.cornea).geometry.attributes
    const original = lid.array.slice(),
      lens = eye.position.array.slice(),
      look = eye.look.array.slice()
    pose(1.38)
    assert.notDeepEqual(look, eye.look.array)
    pose(2.21)
    // Upper and lower strips of the far eye, then of the near one. Check the
    // rim at the center of the closed lids, including single-sided materials.
    const normals = head.getObjectByName('Eyelids').geometry.attributes.normal
    const strip = 10,
      cols = lid.count / (4 * strip)
    for (let q = 0; q < 4; q++) {
      const index = (q * cols + Math.floor(cols / 2)) * strip + 3
      assert.ok((q < 2 ? -1 : 1) * normals.getZ(index) - normals.getX(index) > 0.5, 'lid should face out')
    }
    assert.notDeepEqual(original, lid.array)
    assert.ok(lid.array.every(Number.isFinite))
    // A shut eye sinks a little into the cheek, and comes back out.
    pose(0)
    assert.deepEqual(lens, eye.position.array)
    assert.deepEqual(original, lid.array)
    assert.deepEqual(look, eye.look.array)
    dispose(root)
  }
})

once('studies keep level one DNA and hatch as plain cubs', () => {
  const materials = finishes()
  for (const study of portraitStudies) {
    assert.ok(valid(study))
    assert.equal(study.generation, undefined)
    const young = dragon(study, materials, true)
    assert.equal(young.accents.length, 0)
    dispose(young.root)
  }
})

once('cursor gaze follows the camera, respects eye limits and yields to idle and still poses', () => {
  const materials = finishes()
  const camera = new OrthographicCamera(-3, 3, 2, -2, 0.1, 60)
  for (const dna of [
    hatchlings[0],
    { ...portraitStudies[0], generation: 7 },
    { ...portraitStudies[1], generation: 7 },
  ]) {
    const { root, head, pose } = dragon(dna, materials, true)
    const eye = head.children.find((m) => m.material === materials.cornea).geometry.attributes.look
    const gaze = () => [eye.getX(0), eye.getX(eye.count / 2), eye.getY(0)]
    const rest = gaze()
    const center = head.getWorldPosition(new Vector3())
    const aim = (pointer, frames = 45) => {
      for (let i = 0; i < frames; i++) pose(0, { camera, pointer, dt: 1 / 60 })
      return gaze()
    }
    for (const side of [-1, 1]) {
      camera.position.copy(head.localToWorld(new Vector3(-7, 0, 5 * side)))
      camera.lookAt(center)
      const left = aim(new Vector2(-1, 0.9)),
        right = aim(new Vector2(1, -0.9))
      assert.ok(left[0] > right[0] + 0.35 && left[1] < right[1] - 0.35)
      assert.ok(left[2] > right[2] + 0.1)
      assert.equal(eye.getY(0), eye.getY(eye.count / 2))
      for (const [x1, x2, y] of [left, right]) {
        assert.ok(Math.abs(x1) < 0.52 && Math.abs(x2) < 0.52 && Math.abs(y) < 0.34)
      }
      assert.notDeepEqual(aim(null, 1), rest)
      assert.deepEqual(aim(null, 60), rest)
    }
    camera.position.copy(head.localToWorld(new Vector3(10, 0, 0)))
    camera.lookAt(center)
    assert.deepEqual(aim(new Vector2(0.9, 0.2)), rest)
    camera.position.copy(head.localToWorld(new Vector3(-10, 0, 0)))
    camera.lookAt(center)
    assert.notDeepEqual(aim(new Vector2(0.9, 0.2)), rest)
    pose(0)
    assert.deepEqual(gaze(), rest)
    dispose(root)
  }
})

once('head turns trail glances, respect reach and settle back to the same resting joint', () => {
  const materials = finishes()
  const camera = new OrthographicCamera(-3, 3, 2, -2, 0.1, 60)
  const tilts = []
  for (const dna of hatchlings) {
    const { root, head, pose } = dragon(dna, materials, true)
    const rest = head.quaternion.clone(),
      position = head.position.clone()
    const center = head.getWorldPosition(new Vector3())
    camera.position.copy(head.localToWorld(new Vector3(-10, 0, 0)))
    camera.lookAt(center)
    const track = (pointer, frames) => {
      for (let i = 0; i < frames; i++) pose(0, { camera, pointer, dt: 1 / 60 })
      return rest.clone().invert().multiply(head.quaternion)
    }
    const right = new Vector2(1, 0)
    assert.ok(Math.abs(track(new Vector2(0.05, 0), 40).y) < 0.001)
    const first = track(right, 1)
    const held = track(right, 44)
    assert.ok(held.y > 0.14 && held.y < 0.3 && Math.abs(first.y) < 0.02)
    tilts.push(Math.abs(held.x))
    assert.ok(track(new Vector2(-1, 0), 45).y < -0.14)
    assert.ok(track(new Vector2(0, 1), 45).z < -0.07)
    assert.ok(track(null, 1).z < -0.06)
    track(null, 100)
    assert.ok(head.quaternion.equals(rest) && head.position.equals(position))
    track(right, 45)
    pose(0)
    assert.ok(head.quaternion.equals(rest) && head.position.equals(position))
    camera.position.copy(head.localToWorld(new Vector3(10, 0, 0)))
    camera.lookAt(center)
    track(right, 45)
    assert.ok(head.quaternion.equals(rest))
    dispose(root)
  }
  assert.ok(Math.max(...tilts) - Math.min(...tilts) > 0.04)
})
