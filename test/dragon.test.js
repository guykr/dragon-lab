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
  traits,
} from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { finishes, dispose } from '../src/mesh.ts'
import { anatomy } from '../src/anatomy.ts'
import { Part } from '../src/mesh.ts'
import { Box3 } from 'three'

test('seeded generation is stable and covers every trait family', () => {
  const rows = Array.from({ length: 700 }, (_, i) => generate(i * 1291))
  assert.ok(rows.every(valid))
  assert.ok(starters.every(valid))
  assert.deepEqual(generate(0), generate(0))
  assert.deepEqual(generate(162666), rows[126])
  for (const [k, opts] of Object.entries(traits))
    assert.equal(new Set(rows.map((d) => d[k])).size, opts.length)
  assert.ok(!valid({ ...rows[0], face: 4 }))
})
test('starter and extreme forms stay finite and within the stage budget', () => {
  const materials = finishes()
  const variants = []
  for (let i = 0; i < 36; i++) {
    const k = i % 2 ? 140 : 60
    variants.push({
      ...generate(i * 25189),
      body: Math.floor(i / 6) % 3,
      crown: i % 6,
      wings: (i + 1) % 6,
      face: i % 4,
      tail: (i + 3) % 6,
      span: k,
      size: k,
      horns: 200 - k,
    })
  }
  for (const dna of [...starters, ...hatchlings, ...specimens, ...variants]) {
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
    assert.ok(calls < 28 && faces < 200000)
    dispose(root)
  }
})

test('rare meshes stay finite on every atlas body, with growth on the actual model', () => {
  const materials = finishes()
  for (const [i, d] of [...hatchlings, ...specimens].entries()) {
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

test('all body plans extend their spines and change skull proportions before world scaling', () => {
  const materials = finishes()
  for (const d of [...hatchlings, ...specimens, ...starters.slice(0, 3)]) {
    const { root, c } = dragon(d, materials, true)
    dispose(root)
    const sample = (generation) => {
      const body = new Part()
      const plan = anatomy({ ...d, generation }, body, c, true)
      const length = plan.spine.reduce(
        (sum, joint, i) =>
          i === 0 ? 0 : sum + Math.hypot(...joint.map((x, k) => x - plan.spine[i - 1][k])),
        0,
      )
      dispose(body.finish(materials))
      dispose(plan.claws.finish(materials))
      return { length, x: plan.hx, ratio: plan.headSize / length }
    }
    const baby = sample(0),
      juvenile = sample(3),
      adult = sample(7)
    assert.ok(adult.x < juvenile.x && juvenile.x < baby.x, traits.body[d.body])
    assert.ok(adult.length > baby.length, traits.body[d.body])
    assert.ok(adult.ratio < baby.ratio, traits.body[d.body])
  }
})

test('eyelids sweep across stationary corneas and reset after a glance', () => {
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
    assert.notDeepEqual(original, lid.array)
    assert.ok(lid.array.every(Number.isFinite))
    assert.deepEqual(lens, eye.position.array)
    pose(0)
    assert.deepEqual(original, lid.array)
    assert.deepEqual(look, eye.look.array)
    dispose(root)
  }
})

test('adult studies keep level one DNA and support every inherited face at both render resolutions', () => {
  const materials = finishes()
  for (const study of portraitStudies) {
    assert.ok(valid(study))
    assert.equal(study.generation, undefined)
    const young = dragon(study, materials, true)
    assert.ok(!young.head.children.some((child) => child.material === materials.armor))
    dispose(young.root)
    for (let face = 0; face < 4; face++)
      for (const preview of [false, true]) {
        const { root, head, pose } = dragon({ ...study, face, generation: 7 }, materials, preview)
        const shell = head.children.find((child) => child.material === materials.armor)
        assert.ok(shell)
        const lens = head.children.find((child) => child.material === materials.cornea)
        const original = lens.geometry.attributes.position.array.slice()
        pose(2.21)
        assert.deepEqual(lens.geometry.attributes.position.array, original)
        head.traverse((part) => {
          if (!part.isMesh) return
          for (const attr of Object.values(part.geometry.attributes))
            assert.ok(attr.array.every(Number.isFinite))
        })
        dispose(root)
      }
  }
})
