import { test } from 'node:test'
import assert from 'node:assert/strict'
import { combine } from '../src/breeding.ts'
import { bases, level, mutations, traits } from '../src/dna.ts'
import { earns, keep, lucky, recall } from '../src/line.ts'

test('every body has one base breed', () => {
  assert.deepEqual(bases.map((d) => d.body), traits.body.map((_, i) => i))
  assert.ok(bases.every((d) => level(d) === 1))
})
test('a lucky clutch holds a rare egg, preferring what is missing', () => {
  for (const generation of [0, 5])
    for (let i = 1; i < bases.length; i++) {
      const a = { ...bases[0], generation },
        b = bases[i]
      const clutch = (round) => Array.from({ length: 6 }, (_, n) => combine(a, b, 2, round * 6 + n).child.mutation)
      const open = generation ? 'Solar halo' : 'Gilded'
      const round = lucky(a, b, 2, 0, {}, new Set(mutations.filter((m) => m !== open)))
      assert.ok(round > 0 && clutch(round).includes(open))
      assert.ok(clutch(lucky(a, b, 2, 0, {}, new Set(mutations))).some(Boolean))
    }
})
test('every third generation earns luck', () => {
  assert.deepEqual([undefined, 0, 1, 2, 3, 4, 5, 6].map((generation) => earns({ generation })), [false, false, false, false, true, false, false, true])
})
test('the current pair survives storage, and damage does not', () => {
  const line = { a: bases[2], b: bases[4], element: 3, round: 8, luck: 2 }
  assert.deepEqual(recall(JSON.parse(JSON.stringify(keep(line)))), line)
  assert.equal(recall({ ...keep(line), luck: -4 }).luck, 1)
  for (const bad of [null, {}, { ...keep(line), a: 'cat' }, { ...keep(line), element: 9 }])
    assert.equal(recall(bad), undefined)
})
