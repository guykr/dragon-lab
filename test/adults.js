// Shared by the sculpted adult suites.
import assert from 'node:assert/strict'
import { portraitStudies, specimens, starters } from '../src/dna.ts'

// One native individual per body, in the order of the body gene.
export const bodies = [...starters.slice(0, 3), ...specimens, ...portraitStudies]
export const grown = (d, generation = 7) => ({ ...d, generation })
export const meshes = (root) => {
  const all = []
  root.traverse((o) => o.isMesh && all.push(o))
  return all
}
export const triangles = (root) => meshes(root).reduce((n, m) => n + m.geometry.index.count / 3, 0)

export function sound(root, limit) {
  const parts = meshes(root)
  assert.ok(parts.length < 28)
  const count = triangles(root)
  assert.ok(count > 20000 && count < limit, count + ' triangles')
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
}
