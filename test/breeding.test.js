import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  level,
  growth,
  knobs,
  mutations,
  shapes,
  coats,
  offered,
  retired,
  specimens,
  starters,
  traits,
  generate,
  valid,
} from '../src/dna.ts'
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
test('rare shapes unlock on the third merge and can be inherited or lost', () => {
  let [a, b] = starters
  for (let n = 1; n < 3; n++) {
    for (let i = 0; i < 256; i++) assert.ok(!shapes.includes(combine(a, b, 2, i).child.mutation))
    a = combine(a, b, 2, 0).child
  }
  assert.ok(!valid({ ...a, mutation: mutations[0] }))
  const rolls = Array.from({ length: 2000 }, (_, i) => combine(a, b, 2, i))
  const rare = rolls.filter((x) => x.mutationFrom === 'new' && shapes.includes(x.child.mutation))
  assert.ok(rare.length > 100 && rare.length < 220)
  assert.deepEqual(new Set(rare.map((x) => x.child.mutation)), new Set(shapes))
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

test('rare coats appear in any clutch and pass down without moving a shape', () => {
  const [a, b] = starters
  const rolls = Array.from({ length: 2000 }, (_, i) => combine(a, b, 2, i))
  const rare = rolls.filter((x) => x.child.mutation)
  assert.ok(rare.length > 60 && rare.length < 140, String(rare.length))
  assert.deepEqual(new Set(rare.map((x) => x.child.mutation)), new Set(coats))
  for (const { child, mutationFrom } of rare) {
    assert.equal(mutationFrom, 'new')
    assert.ok(valid(child))
  }
  // A young parent hands its coat down about a third of the time.
  const coated = rare[0].child
  const line = Array.from({ length: 600 }, (_, i) => combine(b, coated, 1, i))
  const kept = line.filter((x) => x.mutationFrom === 'B')
  assert.ok(kept.length > 150 && kept.length < 270, String(kept.length))
  for (const { child } of kept) assert.equal(child.mutation, coated.mutation)
})
test('an assigned trait comes whole from its parent and leaves the other rolls alone', () => {
  const a = { ...starters[0], generation: 5 },
    b = { ...generate(4242), generation: 5 }
  const tied = {
    face: ['muzzle', 'eyes', 'iris', 'skull'],
    body: ['arms', 'legs'],
    wings: ['span', 'sweep'],
    crown: ['horns'],
    build: ['size', 'chest', 'belly', 'hips', 'limbs', 'trunk', 'neck'],
    pattern: ['hue'],
    tail: ['heft'],
  }
  for (let i = 0; i < 24; i++) {
    const free = combine(a, b, 2, i)
    for (const gene of genes)
      for (const [side, donor] of Object.entries({ A: a, B: b })) {
        const { child, from, mutationFrom } = combine(a, b, 2, i, { [gene]: side })
        assert.equal(from[gene], side)
        assert.equal(child[gene], donor[gene])
        for (const k of tied[gene]) assert.equal(child[k] ?? knobs[k].rest, donor[k] ?? knobs[k].rest)
        assert.ok(valid(child))
        assert.equal(child.seed, free.child.seed)
        assert.equal(child.mutation, free.child.mutation)
        assert.equal(mutationFrom, free.mutationFrom)
        for (const other of genes) if (other !== gene) assert.equal(from[other], free.from[other])
      }
    for (const [side, donor] of Object.entries({ A: a, B: b }))
      assert.equal(combine(a, b, 2, i, { echo: side }).child.echo, donor.element)
  }
})
test('proportions pass down, stay optional and keep to their range', () => {
  const [a, b] = starters
  const plain = combine(a, b, 2, 0).child
  for (const k of Object.keys(knobs)) assert.ok(!(k in plain))
  let line = generate(77)
  for (let i = 0; i < 60; i++) {
    line = combine(line, { ...generate(i * 811), muzzle: 140, sweep: -45, iris: 180 }, i % 5, i).child
    assert.ok(valid(line))
  }
  for (const [k, { min, max }] of Object.entries(knobs)) {
    assert.ok(valid({ ...a, [k]: min }) && valid({ ...a, [k]: max }))
    for (const bad of [min - 1, max + 1, 100.5, '100', null, NaN])
      assert.ok(!valid({ ...a, [k]: bad }), k + bad)
  }
})
test('retired shapes stay valid in saves but are never offered or rolled', () => {
  const rows = Array.from({ length: 1500 }, (_, i) => generate(i * 331))
  for (const [k, list] of Object.entries(retired))
    for (const i of list) {
      assert.ok(valid({ ...starters[0], [k]: i }))
      assert.ok(!offered(k).includes(i))
      assert.ok(rows.every((d) => d[k] !== i))
    }
  // A bare tail is only ever chosen.
  for (const k of ['wings', 'tail', 'pattern'])
    assert.deepEqual(
      new Set(rows.map((d) => d[k])),
      new Set(offered(k).filter((i) => k !== 'tail' || traits.tail[i] !== 'None')),
    )
})
