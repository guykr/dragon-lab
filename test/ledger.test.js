import { test } from 'node:test'
import assert from 'node:assert/strict'
import { combine } from '../src/breeding.ts'
import { mutations, starters, traits } from '../src/dna.ts'
import { clean, dragonOf, finds, key, known, lineage, nameLength, pages } from '../src/ledger.ts'
import { pack, unpack } from '../src/share.ts'

const [a, b, c] = starters
const child = combine(a, b, 2, 0).child
const grandchild = combine(child, c, 1, 0).child
const notes = {
  [key(child)]: { name: 'Smoke', parents: [key(a), key(b)] },
  [key(grandchild)]: { parents: [key(child), key(c)] },
  [key(c)]: { name: 'Stranger' },
}
test('names and parents survive a backup', () => {
  const file = unpack(pack([grandchild], { notes, found: ['3-1', 'Albino'] }))
  assert.deepEqual(file.dragons, [grandchild])
  assert.deepEqual(clean(file.notes), notes)
  assert.deepEqual([...known(file.found)], ['3-1', 'Albino'])
  assert.deepEqual(dragonOf(key(child)), child)
})
test('damaged notes are dropped, and nobody can be their own ancestor', () => {
  assert.deepEqual(clean(null), {})
  assert.deepEqual(clean({ cat: { name: 'x' }, [key(a)]: 'y', [key(b)]: { name: ' ', parents: [1, 2] } }), {})
  assert.deepEqual(clean({ [key(a)]: { parents: [key(grandchild), key(b)] } }), {})
  assert.equal(clean({ [key(a)]: { name: '  Big \n  ' + 'o'.repeat(60) } })[key(a)].name.length, nameLength)
  assert.deepEqual([...known(['99-1', 'cat', 4])], [])
})
test('only the family of saved dragons is kept', () => {
  assert.deepEqual(lineage(notes, [key(grandchild)]), notes)
  assert.deepEqual(Object.keys(lineage(notes, [key(child)])), [key(child)])
  assert.deepEqual(lineage(notes, [key(a)]), {})
})
test('the book has a page for everything a dragon can be', () => {
  assert.equal(pages.length, traits.body.length * traits.element.length + mutations.length)
  for (const p of finds({ ...grandchild, mutation: 'Gilded' })) assert.ok(pages.includes(p))
})
