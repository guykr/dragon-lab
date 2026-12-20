import assert from 'node:assert/strict'
import { test } from 'node:test'
import { level, growth, mutations, specimens, starters, generate, valid } from '../src/dna.ts'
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

test('all seven atlas bodies breed and grow on equal and unequal crosses', () => {
  for (const a of specimens) {
    assert.ok(valid(a))
    const b = starters[0]
    const first = combine(a, b, 0, 0).child
    assert.equal(first.body, a.body)
    assert.equal(level(first), 2)
    assert.ok(growth(first) > growth(a))
    assert.equal(level(combine(first, first, 1, 0).child), 3)
    assert.equal(level(combine(b, first, 1, 0).child), 3)
  }
})
test('mutations unlock on the third merge and can be inherited or lost', () => {
  let [a, b] = starters
  for (let n = 1; n < 3; n++) {
    for (let i = 0; i < 256; i++) assert.equal(combine(a, b, 2, i).child.mutation, undefined)
    a = combine(a, b, 2, 0).child
  }
  assert.ok(!valid({ ...a, mutation: mutations[0] }))
  const rolls = Array.from({ length: 2000 }, (_, i) => combine(a, b, 2, i))
  const rare = rolls.filter((x) => x.mutationFrom === 'new')
  assert.ok(rare.length > 100 && rare.length < 220)
  assert.deepEqual(new Set(rare.map((x) => x.child.mutation)), new Set(mutations))
  for (const { child } of rare) assert.ok(valid(child))
  const m = rare[0].child
  for (const side of ['A', 'B']) {
    const line = Array.from({ length: 120 }, (_, i) =>
      side === 'A' ? combine(m, b, 0, i) : combine(b, m, 0, i),
    )
    assert.ok(line.some((x) => x.mutationFrom === side && x.child.mutation === m.mutation))
    assert.ok(line.some((x) => !x.child.mutation))
  }
})
