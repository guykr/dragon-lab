import assert from 'node:assert/strict'
import { test } from 'node:test'
import { starters, generate, valid } from '../src/dna.ts'
import { combine, genes } from '../src/breeding.ts'
test('the same cross is repeatable, recombines both lineages and labels all traits correctly', () => {
  const [a, b] = starters
  const seen = new Set()
  for (let i = 0; i < 6; i++) {
    const cross = combine(a, b, 2, i)
    assert.deepEqual(cross, combine(a, b, 2, i))
    assert.equal(cross.child.generation, 1)
    assert.ok(valid(cross.child))
    assert.equal(new Set(Object.values(cross.from)).size, 2)
    assert.equal(cross.child.echo, { A: a, B: b }[cross.echoFrom].element)
    for (const k of genes) assert.equal(cross.child[k], (cross.from[k] === 'A' ? a : b)[k])
    seen.add(JSON.stringify(cross.from))
  }
  assert.equal(seen.size, 6)
})
test('changing elemental keeps anatomy and seed fixed, descendants remain valid', () => {
  let a = starters[0]
  for (let i = 0; i < 100; i++) {
    const b = generate(7663 * i)
    const result = combine(a, b, i % 5, i)
    const alt = combine(a, b, (i + 1) % 5, i)
    for (const k of [...genes, 'size', 'seed', 'span', 'horns', 'hue'])
      assert.equal(result.child[k], alt.child[k])
    assert.equal(result.child.generation, i + 1)
    assert.equal(result.child.element, i % 5)
    assert.ok(valid(result.child))
    a = result.child
  }
})
test('each clutch recombines traits and keeps matching parents from masking a second element', () => {
  const [a, b] = starters
  const first = combine(a, b, 1, 0)
  assert.equal(first.child.echo, 0)
  assert.equal(first.echoFrom, 'A')
  assert.notDeepEqual(first.from, combine(a, b, 1, 6).from)
  assert.equal(combine(a, a, 0, 3).child.echo, 0)
})
