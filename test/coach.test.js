import assert from 'node:assert/strict'
import test from 'node:test'
import { coach } from '../src/coach.ts'

const mark = (x, y, unit = 5) => ({ x, y, unit })
const four = [mark(100, 100), mark(600, 100), mark(600, 800), mark(100, 800)]
const sight = (more = {}) => ({ marks: [], light: 120, room: 700, ...more })
// Shows one thing for a while and returns the hints that came up.
function run(advise, from, time, view) {
  const tips = []
  let last
  for (let now = from; now <= from + time; now += 100) {
    last = advise(view, now)
    if (tips.at(-1) !== last.tip) tips.push(last.tip)
  }
  return { tips, last }
}
test('the hints lead from an empty picture to a card', () => {
  const advise = coach(0)
  assert.match(run(advise, 0, 3000, sight()).last.tip, /Hold up your dragon card/)
  const some = run(advise, 3100, 1500, sight({ marks: four.slice(0, 2) })).last
  assert.deepEqual([some.step, some.tip, some.corners.length], [1, 'Show all four corners', 2])
  const whole = advise(sight({ marks: four, ring: four }), 4700)
  assert.deepEqual([whole.step, whole.tip, whole.whole], [2, 'Got it! Hold still…', true])
  // A frame that misses the card does not start over.
  assert.equal(advise(sight(), 4900).step, 2)
  assert.equal(run(advise, 5000, 2000, sight()).last.step, 0)
})
test('a card that comes closer gets time to be read', () => {
  const advise = coach(0)
  run(advise, 0, 6000, sight({ ring: four.map((p) => ({ x: p.x / 4, y: p.y / 4 })) }))
  assert.equal(run(advise, 6100, 1500, sight({ ring: four })).last.tip, 'Got it! Hold still…')
})
test('the hints name what is in the way', () => {
  const tip = (view, time = 1500) => run(coach(0), 0, time, sight(view)).last.tip
  assert.match(tip({ light: 10 }), /too dark/)
  assert.match(tip({ marks: [mark(300, 300, 9)] }), /Move it back/)
  assert.match(tip({ marks: four }), /Hold it still/)
  assert.match(tip({ marks: four.map((m) => ({ ...m, unit: 1.6 })) }), /closer/)
  assert.match(tip({ ring: four.map((p) => ({ x: p.x / 4, y: p.y / 4 })) }), /closer/)
  assert.match(tip({ ring: four, soft: true }), /back until it looks sharp/)
  assert.equal(tip({ ring: four, trouble: 'Too old' }), 'Too old')
  // A pattern full of round marks is no card.
  assert.equal(run(coach(0), 0, 1500, sight({ marks: [...four, ...four] })).last.step, 0)
})
test('hints stay long enough to be read, and change when nothing works', () => {
  const lost = run(coach(0), 0, 20000, sight()).tips
  assert.ok(new Set(lost).size >= 5, lost.join(' / '))
  assert.ok(run(coach(0), 0, 14000, sight({ ring: four })).tips.length >= 4)
  // A view that flips on every frame.
  const advise = coach(0)
  let changes = 0,
    before
  for (let now = 0; now < 6000; now += 100) {
    const { tip } = advise(sight({ light: (now / 100) % 2 ? 10 : 120 }), now)
    changes += +(tip !== before)
    before = tip
  }
  assert.ok(changes <= 6, String(changes))
})
