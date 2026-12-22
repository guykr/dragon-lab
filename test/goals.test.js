import { test } from 'node:test'
import assert from 'node:assert/strict'
import { combine } from '../src/breeding.ts'
import { bases, level, mutations, traits } from '../src/dna.ts'
import { advance, begin, brings, describe, keep, lucky, met, recall, resume, wanted } from '../src/goals.ts'
import { finds, key, pages } from '../src/ledger.ts'

test('every body has one base breed', () => {
  assert.deepEqual(bases.map((d) => d.body), traits.body.map((_, i) => i))
  assert.ok(bases.every((d) => level(d) === 1))
})
test('a goal that is met makes way for one still ahead, for as long as anyone plays', () => {
  const found = new Set()
  let quest = begin(found, 7)
  for (let n = 0; n < 300; n++) {
    const [page, older, design] = quest.goals
    assert.ok(quest.goals.every((goal) => describe(goal)))
    // A design takes parts from several breeds, never one off the shelf.
    if (design.kind === 'blend') assert.ok(!bases.some((d) => met(design, d)))
    const winner = {
      ...bases[page.body],
      element: page.element,
      generation: older.level - 1,
      ...(n % 2 ? {} : design.kind === 'blend' ? design.parts : { mutation: design.mutation }),
    }
    for (const p of finds(winner)) found.add(p)
    const step = advance(quest, winner, found, n)
    assert.ok(step.reached.includes(older))
    assert.equal(step.quest.luck, quest.luck + step.reached.length)
    assert.ok(!step.quest.goals.some((goal) => met(goal, winner)))
    quest = step.quest
  }
  assert.equal(found.size, pages.length)
})
test('a dragon that meets nothing leaves the goals alone', () => {
  const quest = begin(new Set(), 3)
  quest.goals[0] = { kind: 'page', body: 5, element: 1 }
  assert.equal(advance(quest, bases[0], new Set(), 1).quest, quest)
})
test('a mate is worth the parts its partner lacks', () => {
  const goal = { kind: 'blend', parts: { body: 10, wings: bases[12].wings } }
  assert.deepEqual(brings(goal, bases[12], bases[10]), [traits.wings[bases[12].wings] + ' wings'])
  assert.deepEqual(brings(goal, bases[12], bases[12]), [])
  assert.equal(wanted(goal).length, 2)
})
test('a lucky clutch holds a rare egg, preferring what is missing', () => {
  for (const generation of [0, 5])
    for (let i = 1; i < bases.length; i++) {
      const a = { ...bases[0], generation },
        b = bases[i]
      const clutch = (round) => Array.from({ length: 6 }, (_, n) => combine(a, b, 2, round * 6 + n).child.mutation)
      const quest = begin(new Set(), 1)
      const open = generation ? 'Solar halo' : 'Gilded'
      const found = new Set(mutations.filter((m) => m !== open))
      const round = lucky(a, b, 2, 0, {}, quest, found)
      assert.ok(round > 0 && clutch(round).includes(open))
      quest.goals[2] = { kind: 'rare', mutation: 'Albino' }
      assert.ok(clutch(lucky(a, b, 2, 0, {}, quest, found)).includes('Albino'))
    }
})
test('progress and the current pair survive storage, and damage does not', () => {
  const found = new Set()
  const quest = advance(begin(found, 5), { ...bases[3], generation: 9 }, found, 2).quest
  assert.deepEqual(resume(JSON.parse(JSON.stringify(quest)), found, 1), quest)
  for (const bad of [null, 'x', [], { goals: [{ kind: 'page', body: 99 }, 4, { kind: 'blend', parts: { body: 1, cat: 2 } }], luck: -4 }])
    assert.equal(resume(bad, found, 1).goals.length, 3)
  assert.equal(resume({ goals: [], luck: -4 }, found, 1).luck, 0)
  const line = { a: bases[2], b: bases[4], element: 3, round: 8 }
  assert.deepEqual(recall(JSON.parse(JSON.stringify(keep(line)))), line)
  for (const bad of [null, {}, { ...keep(line), a: 'cat' }, { ...keep(line), element: 9 }])
    assert.equal(recall(bad), undefined)
  assert.equal(key(recall(keep(line)).a), key(bases[2]))
})
