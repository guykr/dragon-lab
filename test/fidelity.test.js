import { test } from 'node:test'
import assert from 'node:assert/strict'
import { samples, offset, stillFinishes } from '../src/fidelity.ts'
import { strandGeometry, vaneStrands } from '../src/groom.ts'
import { hatchlings, portraitStudies } from '../src/dna.ts'
import { finishes, dispose } from '../src/mesh.ts'
import { dragon } from '../src/dragon.ts'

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
test('each loose guide feeds one GPU instance and preserves its tip', () => {
  const m = finishes()
  for (const dna of hatchlings) {
    const { root } = dragon(dna, m)
    let strands = 0
    root.traverseVisible((obj) => {
      const down = obj.material === m.plume
      if (!down && obj.material !== m.pelt) return
      const geo = strandGeometry(obj.geometry, down)
      const { position, uv } = obj.geometry.attributes
      const tips = []
      for (let i = 0; i < uv.count; i++) if (uv.getX(i) === 2) tips.push(i)
      if (!tips.length) {
        assert.equal(geo, undefined)
        return
      }
      const width = down ? 3 : 5
      assert.equal(geo.instanceCount, tips.length / width)
      for (const attr of Object.values(geo.attributes)) assert.ok(attr.array.every(Number.isFinite))
      for (let j = 0; j < geo.instanceCount; j += 37) {
        const i = tips[width * (j + 1) - 1]
        assert.equal(geo.attributes.endPoint.getX(j), position.getX(i))
        assert.equal(geo.attributes.endPoint.getY(j), position.getY(i))
        assert.equal(geo.attributes.endPoint.getZ(j), position.getZ(i))
      }
      strands += geo.instanceCount * 3
      geo.dispose()
    })
    if (dna.body === 11) assert.equal(strands, 0)
    else assert.ok(strands > 10000)
    dispose(root)
  }
})
test('high fidelity enriches every solid finish an adult wears', () => {
  const m = finishes()
  const stills = stillFinishes(m)
  // Eyes, light and clear films already look their best live.
  const exempt = new Set([m.cornea, m.light, m.water, m.flame, m.gauze])
  const names = new Map(Object.entries(m).map(([name, material]) => [material, name]))
  for (let body = 0; body < 13; body++) {
    const { root } = dragon({ ...portraitStudies[body % 3], body, face: body % 4, generation: 7 }, m, true)
    root.traverse((obj) => {
      if (!obj.isMesh || exempt.has(obj.material)) return
      assert.ok(stills.has(obj.material), `body ${body} wears ${names.get(obj.material)} without a still version`)
    })
    dispose(root)
  }
})
test('adult feathers and fur fray into strands that follow the skeleton', () => {
  const m = finishes()
  for (const dna of [{ ...portraitStudies[2], generation: 7 }, { ...hatchlings[0], generation: 2 }]) {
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
