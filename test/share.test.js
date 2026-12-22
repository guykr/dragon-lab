import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generate, hatchlings } from '../src/dna.ts'
import { link, linked, open, pack, unpack } from '../src/share.ts'

test('a link carries every trait of a dragon', () => {
  const bred = { ...generate(4711), generation: 6, echo: 2, mutation: 'Twin tails' }
  for (const d of [bred, hatchlings[0], generate(12)]) {
    const hash = link(d)
    assert.ok(linked(hash))
    assert.match(hash, /^#dragon=[\w-]+$/)
    assert.deepEqual(open(hash), d)
  }
})
test('damaged links and files are refused', () => {
  for (const hash of ['#dragon=', '#dragon=%%%', '#dragon=' + btoa('{"seed":-1}'), '#dragon=' + btoa('null')])
    assert.equal(open(hash), undefined)
  for (const text of ['', '{}', '{"format":"other","dragons":[]}']) assert.equal(unpack(text), undefined)
})
test('a backup restores the collection and skips strangers', () => {
  const saved = [generate(1), generate(2)]
  assert.deepEqual(unpack(pack(saved)), { dragons: saved, skipped: 0 })
  const { build, ...old } = saved[0]
  const result = unpack(JSON.stringify([old, { ...saved[1], extra: '<b>' }, 'cat']))
  assert.deepEqual(result, { dragons: [{ ...old, build: 2 }, saved[1]], skipped: 1 })
})
