import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bases, generate, hatchlings, mutations, traits } from '../src/dna.ts'
import { moves, power, rarity, statNames, statsOf } from '../src/stats.ts'

const grown = (d, more = {}) => ({ ...d, generation: 7, ...more })
test('the same dragon always has the same card, within its limits', () => {
  for (let i = 0; i < 400; i++) {
    const d = { ...generate(i * 2477), generation: i % 14 }
    if (i % 3 === 0) d.echo = i % 5
    if (i % 4 === 0 && d.generation > 3) d.mutation = mutations[i % 6]
    const s = statsOf(d)
    assert.deepEqual(statsOf({ ...d }), s)
    assert.deepEqual(statsOf(Object.fromEntries(Object.entries(d).reverse())), s)
    for (const k of statNames) assert.ok(Number.isInteger(s[k]) && s[k] >= 1 && s[k] <= 99, k + s[k])
    for (const m of moves(d)) assert.ok(m.power % 5 === 0 && m.power > 0 && m.title && m.about.length < 44, m.title)
  }
  const old = statsOf({ ...bases[0], generation: Number.MAX_SAFE_INTEGER })
  assert.ok(statNames.every((k) => old[k] <= 99))
})
test('traits push the stats they should', () => {
  const d = grown(bases[0]),
    more = (change, k, from = d) => assert.ok(statsOf({ ...from, ...change })[k] > statsOf(from)[k], JSON.stringify(change) + k)
  more({ size: 140 }, 'might')
  more({ size: 60 }, 'speed')
  more({ build: 1 }, 'speed', { ...d, build: 0 })
  more({ legs: 140 }, 'speed')
  more({ chest: 140 }, 'might')
  more({ belly: 140 }, 'guard')
  more({ belly: 60 }, 'speed')
  more({ hips: 140 }, 'guard')
  more({ limbs: 140 }, 'might')
  more({ trunk: 140 }, 'speed')
  more({ neck: 140 }, 'magic')
  more({ heft: 140 }, 'guard')
  more({ arms: 140 }, 'might')
  more({ span: 140 }, 'sky')
  more({ eyes: 140 }, 'charm')
  more({ wings: 0 }, 'sky', { ...d, wings: 5 })
  more({ tail: 6 }, 'might', { ...d, tail: 7 })
  more({ echo: 4 }, 'magic')
  more({ mutation: 'Solar halo' }, 'magic')
  // Growing up trades charm for everything else.
  const cub = statsOf(hatchlings[0]),
    wolf = statsOf(grown(hatchlings[0]))
  for (const k of statNames) assert.ok(k === 'charm' ? cub[k] > wolf[k] : cub[k] < wolf[k], k)
  // Parts a body cannot show, and colors, count for nothing.
  assert.deepEqual(statsOf({ ...grown(bases[2]), legs: 140, arms: 60 }), statsOf(grown(bases[2])))
  assert.deepEqual(statsOf({ ...d, wings: 5, span: 60 }), statsOf({ ...d, wings: 5, span: 140 }))
  assert.deepEqual(statsOf({ ...d, hue: 60, iris: 90 }), statsOf(d))
})
test('no body is simply better than another', () => {
  const same = (body) => power(statsOf({ ...grown(bases[0]), body, seed: 7 }))
  const all = traits.body.map((_, i) => same(i))
  assert.ok(Math.max(...all) / Math.min(...all) < 1.09, all.join())
})
test('rarity and moves follow what the dragon has', () => {
  assert.equal(rarity(bases[0]), 0)
  assert.equal(rarity({ ...bases[0], echo: bases[0].element }), 0)
  assert.equal(rarity({ ...bases[0], generation: 1, echo: 3 }), 1)
  assert.equal(rarity({ ...bases[0], mutation: 'Albino' }), 2)
  assert.equal(rarity(grown(bases[0], { mutation: 'Twin tails' })), 3)
  assert.equal(moves(hatchlings[0])[0].title, 'Snow Puff')
  assert.equal(moves(grown(hatchlings[0]))[0].title, 'Glacier Breath')
  assert.equal(moves(grown(bases[0], { mutation: 'Twin tails' }))[1].title, 'Double Swing')
  assert.equal(moves({ ...bases[0], crown: 6, wings: 5, tail: 7 })[1].title, 'Belly Flop')
})
