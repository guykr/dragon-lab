import { test } from 'node:test'
import assert from 'node:assert/strict'
import { samples, offset } from '../src/fidelity.ts'
import { strandGeometry } from '../src/groom.ts'
import { hatchlings } from '../src/dna.ts'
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
