import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bases, generate, offered, traits, valid } from '../src/dna.ts'
import { combine } from '../src/breeding.ts'
import { dragon } from '../src/dragon.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { link, open } from '../src/share.ts'
import { adjusts } from '../src/shape.ts'
import { grown, triangles } from './adults.js'
import { mine, once } from './parts.js'

const bare = { crown: traits.crown.indexOf('None'), tail: traits.tail.indexOf('None') }

test('a dragon can go without a crown or a tail tip, on every body and at every age', () => {
  const mat = finishes()
  for (const base of mine(bases))
    for (const generation of [0, 7]) {
      const full = { ...grown(base, generation), crown: 1, tail: 4 }
      const count = (d) => {
        const { root } = dragon(d, mat, true)
        root.traverse((o) => {
          const pos = o.geometry?.attributes.position
          if (pos) assert.ok(pos.array.every(Number.isFinite))
        })
        const n = triangles(root)
        dispose(root)
        return n
      }
      const n = count(full)
      for (const k of ['crown', 'tail']) {
        const d = { ...full, [k]: bare[k] }
        assert.ok(valid(d))
        assert.ok(count(d) < n, traits.body[base.body] + ' without ' + k)
      }
    }
})

once('going without is chosen, passed down and shared, but never rolled', () => {
  for (const k of ['crown', 'tail']) assert.ok(offered(k).includes(bare[k]))
  for (let seed = 0; seed < 3000; seed++) {
    const d = generate(seed)
    assert.ok(d.crown !== bare.crown && d.tail !== bare.tail)
  }
  const a = { ...bases[0], ...bare }
  assert.deepEqual(open(link(a)), open(link({ ...a })))
  assert.equal(open(link(a)).tail, bare.tail)
  const clutch = Array.from({ length: 6 }, (_, i) => combine(a, bases[1], 0, i).child)
  assert.ok(clutch.some((d) => d.tail === bare.tail) && clutch.some((d) => d.tail !== bare.tail))
  assert.equal(adjusts(a, 'horns'), false)
  assert.equal(adjusts(bases[0], 'horns'), true)
})
