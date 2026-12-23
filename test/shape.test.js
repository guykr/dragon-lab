import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { dragon } from '../src/dragon.ts'
import { bases, knobs } from '../src/dna.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { hold } from '../src/poses.ts'
import { adjusts } from '../src/shape.ts'
import { bodies, grown } from './adults.js'
import { mine, once } from './parts.js'

// Every vertex in world space, with its color.
function trace(d, materials) {
  const { root } = dragon(d, materials, true)
  root.updateMatrixWorld(true)
  const out = []
  root.traverse((o) => {
    if (!o.isMesh) return
    const { position, color } = o.geometry.attributes
    const e = o.matrixWorld.elements
    for (let i = 0; i < position.count; i += 7) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
      for (const r of [0, 1, 2]) out.push(e[r] * x + e[r + 4] * y + e[r + 8] * z + e[r + 12])
      if (color) out.push(color.getX(i), color.getY(i), color.getZ(i))
    }
  })
  dispose(root)
  return out
}
const apart = (a, b) =>
  a.length !== b.length ? Infinity : a.reduce((m, x, i) => Math.max(m, Math.abs(x - b[i])), 0)
// Eye color runs once around the wheel, so its two ends meet.
const sliders = {
  ...knobs,
  iris: { min: 0, max: 180 },
  size: { min: 60, max: 140 },
  horns: { min: 60, max: 140 },
  span: { min: 60, max: 140 },
}

for (const level of [0, 7])
  test('every proportion on offer reshapes every body, half of them at level ' + (level + 1), () => {
    const materials = finishes()
    for (const [row, body] of mine(bodies.entries())) {
      const d = grown({ ...body, wings: body.wings === 5 ? 1 : body.wings }, level)
      const middle = Object.fromEntries(Object.entries(sliders).map(([k, v]) => [k, (v.min + v.max) / 2]))
      const base = trace({ ...d, ...middle }, materials)
      for (const [column, [k, { min, max }]] of Object.entries(sliders).entries()) {
        if (k in knobs && !adjusts(d, k)) continue
        // Each slider is tried on a body at one level, and on others at the other.
        if (((row + (column >> 1)) % 2 ? 7 : 0) !== level) continue
        // Neighboring bodies take opposite ends, so both are covered.
        const end = trace({ ...d, ...middle, [k]: (row + column) % 2 ? min : max }, materials)
        assert.ok(end.every(Number.isFinite), k + ' on body ' + d.body)
        assert.ok(apart(base, end) > 0.04, k + ' barely changes body ' + d.body)
      }
    }
  })

test('a proportion at rest leaves the dragon untouched', () => {
  const materials = finishes()
  const rest = Object.fromEntries(Object.entries(knobs).map(([k, v]) => [k, v.rest]))
  for (const body of mine(bodies))
    for (const level of [0, 7]) {
      const d = grown(body, level)
      assert.ok(apart(trace(d, materials), trace({ ...d, ...rest }, materials)) < 1e-6)
    }
})
once('a heavy dragon can lift its arms without tearing its skin', () => {
  // Skipper's hands hang beside his hips. Grown together, they would pull a thread of skin along.
  const whole = { chest: 140, belly: 140, hips: 140, limbs: 140, trunk: 140, neck: 140, heft: 140 }
  for (const [generation, heavy, names] of [[7, whole, ['roar', 'rear']], [0, { chest: 140, hips: 140, limbs: 140 }, ['cheer', 'rear']]]) {
    const d = { ...bases[11], ...heavy, generation },
      { root, pose } = dragon(d, finishes(), true),
      skins = []
    root.traverse((o) => o.isSkinnedMesh && o.geometry.index && skins.push(o))
    const points = (motion) => {
      pose(0, undefined, motion)
      root.updateMatrixWorld(true)
      return skins.map((o) => Array.from({ length: o.geometry.attributes.position.count }, (_, i) => o.getVertexPosition(i, new Vector3())))
    }
    const still = points()
    for (const name of names) {
      const moved = points(hold(name, d))
      let worst = 0
      skins.forEach(({ geometry }, s) => {
        const { array } = geometry.index
        for (let i = 0; i < array.length; i++) {
          const a = array[i],
            b = array[i % 3 === 2 ? i - 2 : i + 1]
          worst = Math.max(worst, moved[s][a].distanceTo(moved[s][b]) - still[s][a].distanceTo(still[s][b]))
        }
      })
      assert.ok(worst < 0.6, name + ' ' + worst)
    }
  }
})
