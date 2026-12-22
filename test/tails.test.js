import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { bases } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { stillness } from '../src/gestures.ts'

const mat = finishes()
const skins = (root) => {
  const all = []
  root.traverse((o) => o.isSkinnedMesh && all.push(o))
  return all
}
const settle = (model, motion) => {
  model.pose(0, undefined, motion && { ...stillness(), ...motion })
  model.root.updateMatrixWorld(true)
}
// Every hatchling, with one tail and with two, and a different tip on each.
const each = (check) => {
  for (const base of bases)
    for (const mutation of [undefined, 'Twin tails']) {
      const d = { ...base, generation: 0, mutation, tail: (base.body + (mutation ? 3 : 0)) % 8 },
        model = dragon(d, mat, true)
      check(model, `body ${d.body} tail ${d.tail} ${mutation ?? ''}`)
      dispose(model.root)
    }
}

test('a hatchling at rest looks exactly as it was sculpted', () => {
  const v = new Vector3(),
    raw = new Vector3()
  each((model, name) => {
    settle(model)
    for (const mesh of skins(model.root)) {
      const { position } = mesh.geometry.attributes
      for (let i = 0; i < position.count; i += 7)
        assert.ok(mesh.getVertexPosition(i, v).distanceTo(raw.fromBufferAttribute(position, i)) < 1e-4, name)
    }
  })
})

test('a hatchling swings its tail, and the body stays where it is', () => {
  const v = new Vector3()
  each((model, name) => {
    const at = (motion) => {
      settle(model, motion)
      return skins(model.root).flatMap((mesh) => {
        const { position } = mesh.geometry.attributes
        const out = []
        for (let i = 0; i < position.count; i += 7) out.push(mesh.getVertexPosition(i, v).clone().applyMatrix4(mesh.matrixWorld))
        return out
      })
    }
    const rest = at({}),
      swung = at({ tail0: 0.3, tail1: 0.3, tail2: 0.3, curl: 0.3 })
    const moved = rest.map((p, i) => p.distanceTo(swung[i]))
    const reach = rest.reduce((a, p) => (p.x > a.x ? p : a))
    assert.ok(moved[rest.indexOf(reach)] > 0.06, `${name} moves ${moved[rest.indexOf(reach)]}`)
    // Nothing in front of the shoulders is tail. Coiled bodies are all tail.
    if (/^body [24] /.test(name)) return
    rest.forEach((p, i) => p.x < -0.8 && assert.ok(moved[i] < 1e-4, `${name} at ${p.x}`))
  })
})
