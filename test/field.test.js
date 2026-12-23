import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Field } from '../src/field.ts'
import { random } from '../src/dna.ts'

// The field leaves out whatever is too far away to matter. Here the same masses are
// blended the plain way, one after the other.
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}
function plain(masses, p) {
  let d = 1e3
  for (const { a, b, blend, axis, factor, cut } of masses) {
    const ab = [0, 1, 2].map((i) => b[i] - a[i]),
      ap = [0, 1, 2].map((i) => p[i] - a[i])
    const len = ab.reduce((s, x) => s + x * x, 0)
    const t = len > 1e-9 ? Math.min(1, Math.max(0, ap.reduce((s, x, i) => s + x * ab[i], 0) / len)) : 0
    const q = ap.map((x, i) => x - t * ab[i])
    const c = factor === 1 ? 0 : q.reduce((s, x, i) => s + x * axis[i], 0) * (1 / factor - 1)
    const v = (Math.hypot(...q.map((x, i) => x + c * axis[i])) - a[3] - t * (b[3] - a[3])) * Math.min(1, factor)
    d = cut ? -smin(-d, v, blend) : smin(d, v, blend)
  }
  return d
}
function body(seed) {
  const rng = random(seed),
    at = (size) => (rng() - 0.5) * size
  const masses = Array.from({ length: 24 }, (_, i) => {
    const a = [at(2), at(1), at(1), 0.1 + 0.3 * rng()]
    const axis = [at(1), at(1), at(1)],
      l = Math.hypot(...axis)
    return { a, b: [a[0] + at(1), a[1] + at(1), a[2] + at(1), 0.05 + 0.3 * rng()], blend: 0.03 + 0.2 * rng(), axis: axis.map((x) => x / l), factor: [1, 0.5, 1.7][i % 3], cut: i % 7 === 6 }
  })
  const field = new Field()
  for (const { a, b, blend, axis, factor, cut } of masses) field.cone(a, b, { blend, squash: [axis, factor], cut })
  return { field, masses, rng, at }
}

test('masses left out as too far away change nothing', () => {
  for (const seed of [1, 2, 3]) {
    const { field, masses, at } = body(seed)
    // A box far off leaves no blocks, so every mass is asked about every point.
    field.mesh(0.05, () => true, [[50, 50, 50], [50.1, 50.1, 50.1]])
    for (let i = 0; i < 4000; i++) {
      const p = [at(4), at(3), at(3)]
      assert.ok(Math.abs(field.at(...p) - plain(masses, p)) < 1e-9, `seed ${seed} at ${p}`)
    }
  }
})
test('long strides find the same skin as short steps', () => {
  const { field, masses, at } = body(4)
  field.mesh(0.05)
  let found = 0
  for (let i = 0; i < 600; i++) {
    const from = masses[i % 24].a.slice(0, 3),
      dir = [at(1), at(1), at(1)],
      l = Math.hypot(...dir)
    const on = (t) => field.at(...from.map((x, k) => x + (dir[k] / l) * t))
    if (on(0) >= 0) continue
    let t = 0
    while (t < 3 && on(t) < 0) t += 0.025
    const hit = field.cast(from, dir.map((x) => x / l)),
      far = Math.hypot(...hit.map((x, k) => x - from[k]))
    assert.ok(far <= t + 1e-9 && far >= t - 0.025 - 1e-9, `${far} is not in the step that ends at ${t}`)
    found++
  }
  assert.ok(found > 300)
})
test('the mesh misses none of the skin', () => {
  const { field } = body(5),
    cell = 0.05
  const { pos, idx } = field.mesh(cell)
  assert.ok(pos.length > 3000)
  // A hole would leave an edge with a triangle on one side only.
  const edges = new Map()
  for (let i = 0; i < idx.length; i += 3)
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      const [u, v] = [idx[i + a], idx[i + b]].sort((x, y) => x - y)
      edges.set(u + ' ' + v, (edges.get(u + ' ' + v) ?? 0) + 1)
    }
  assert.ok([...edges.values()].every((n) => n % 2 === 0))
})
