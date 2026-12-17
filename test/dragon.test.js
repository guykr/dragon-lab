import { test } from 'node:test'
import assert from 'node:assert/strict'
import { starters, generate, valid, traits } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { finishes, dispose } from '../src/mesh.ts'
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
  for (const dna of [...starters, ...variants]) {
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
