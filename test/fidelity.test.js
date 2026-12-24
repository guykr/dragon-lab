import { test } from 'node:test'
import assert from 'node:assert/strict'
import { samples, offset, stillFinishes } from '../src/fidelity.ts'
import { groomed, isHair, vaneStrands } from '../src/groom.ts'
import { hatchlings, portraitStudies } from '../src/dna.ts'
import { finishes, dispose, solid } from '../src/mesh.ts'
import { dragon } from '../src/dragon.ts'
import { record, replay } from '../src/tape.ts'

test('refinement samples cover the pixel evenly without shifting the final view', () => {
  const points = Array.from({ length: samples }, (_, i) => offset(i))
  assert.equal(new Set(points.map((p) => p.join())).size, samples)
  for (const axis of [0, 1]) {
    assert.ok(points.every((p) => Math.abs(p[axis]) < 0.5))
    assert.equal(
      points.reduce((s, p) => s + p[axis], 0),
      0,
    )
  }
})
test('high fidelity enriches every solid finish a dragon wears', () => {
  const m = finishes()
  const stills = stillFinishes(m)
  // Eyes, light and clear films already look their best live.
  const exempt = new Set([m.cornea, m.light, m.water, m.flame, m.gauze, m.veil])
  const names = new Map(Object.entries(m).map(([name, material]) => [material, name]))
  for (let body = 0; body < 26; body++) {
    const { root } = dragon({ ...portraitStudies[body % 3], body: body % 13, face: body % 4, generation: body < 13 ? 7 : 0 }, m, true)
    root.traverse((obj) => {
      if (!obj.isMesh || exempt.has(obj.material)) return
      assert.ok(stills.has(obj.material), `body ${body} wears ${names.get(obj.material)} without a still version`)
    })
    dispose(root)
  }
})
test('feathers and fur fray into strands that follow the skeleton', () => {
  const m = finishes()
  for (const dna of [{ ...portraitStudies[2], generation: 7 }, { ...hatchlings[0], generation: 2 }, hatchlings[0], hatchlings[2]]) {
    const { root } = dragon(dna, m)
    let strands = 0
    root.traverse((obj) => {
      if (obj.material !== m.vane) return
      const geo = vaneStrands(obj.geometry)
      if (!geo) return
      for (const attr of Object.values(geo.attributes)) assert.ok(attr.array.every(Number.isFinite))
      assert.equal(!!geo.attributes.skinIndex, !!obj.isSkinnedMesh)
      assert.ok(geo.attributes.color.array.every((v) => v <= 1))
      strands += geo.instanceCount * 3
      geo.dispose()
    })
    assert.ok(strands > 10000 && strands < 400000, `${strands} strands`)
    dispose(root)
  }
})
test('the live view wears the same hairs from a tape, and fewer than a still', () => {
  const m = finishes()
  for (const dna of [hatchlings[0], { ...portraitStudies[0], generation: 7 }]) {
    const make = () => groomed(dragon(dna, m), m)
    const hairs = ({ root }) => {
      const list = []
      root.traverse((o) => isHair(o) && list.push(o))
      return list
    }
    const direct = make(),
      played = replay(structuredClone(record(make)), make),
      [a, b] = [direct, played].map(hairs)
    assert.ok(a.length && a.length === b.length)
    for (const [i, { geometry, parent }] of a.entries()) {
      assert.equal(parent.material, m.vane)
      assert.equal(geometry.instanceCount, b[i].geometry.instanceCount)
      for (const [k, attr] of Object.entries(geometry.attributes)) assert.ok(Buffer.from(attr.array.buffer).equals(Buffer.from(b[i].geometry.attributes[k].array.buffer)), k)
      assert.ok(geometry.drawRange.count < geometry.index.count)
      // Framing, touch and the painted shadow measure vertices, which a hair shares with all others.
      assert.ok(!solid(a[i]) && solid(parent))
    }
    dispose(direct.root)
    dispose(played.root)
  }
})
