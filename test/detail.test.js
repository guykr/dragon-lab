import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bases, hatchlings } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { governor } from '../src/governor.ts'
import { groomed, isHair } from '../src/groom.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { record, replay } from '../src/tape.ts'
import { ready, simplify } from '../src/simplify.ts'
import { finer, refine, complete, leanStrips, thinned, wear } from '../src/thin.ts'
import { tiers } from '../src/tiers.ts'

// A device that takes `costs[tier]` ms for a frame, on a screen that shows a new one every
// `beat` ms. The viewer draws no more often than every 16 ms.
function device(costs, { beat = 1000 / 60, start = 0, warm = 40 } = {}) {
  const pilot = governor(costs.length, start),
    seen = [start]
  let now = 0
  for (let i = 0; i < warm; i++) pilot.tick(beat, true), (now += beat)
  return {
    pilot,
    seen,
    costs,
    run(seconds, { busy = false } = {}) {
      for (const until = now + 1000 * seconds; now < until; ) {
        const least = beat * Math.ceil(15.5 / beat),
          gap = Math.max(least, beat * Math.ceil(this.costs[pilot.tier] / beat - 0.01))
        now += gap
        pilot.tick(gap, false)
        if (busy) pilot.ignore(now)
        else if (pilot.drew(gap, now)) seen.push(pilot.tier)
        else if (pilot.curious && pilot.tried(this.costs[pilot.tier - 1], now)) seen.push(pilot.tier)
      }
      return pilot.tier
    },
  }
}
test('a fast device keeps every detail', () => {
  const fast = device([6, 5, 4, 3, 2])
  assert.equal(fast.run(120), 0)
  assert.deepEqual(fast.seen, [0])
})
test('a slow device gives up detail until frames are on time, and stays there', () => {
  const slow = device([38, 30, 22, 14, 11])
  assert.equal(slow.run(6), 3)
  const steps = slow.seen.length
  // The better tier is only ever tried out of sight, so nothing flickers.
  assert.equal(slow.run(900), 3)
  assert.equal(slow.seen.length, steps)
})
test('screens of other rates are not taken for slow devices', () => {
  for (const beat of [1000 / 30, 1000 / 90, 1000 / 120, 1000 / 144]) {
    const one = device([6, 5, 4, 3, 2], { beat })
    one.run(60)
    assert.deepEqual(one.seen, [0], `${Math.round(1000 / beat)} Hz`)
  }
})
test('detail that was given up for nothing comes back, once', () => {
  // Something else holds it at 30 a second, such as a phone that began to save power.
  const held = device([33, 33, 33, 33, 33], { start: 1 })
  assert.equal(held.run(60), 1)
  assert.ok(held.seen.length <= 5, held.seen.join())
  // When it gets slower still, that is worth another look.
  held.costs = [90, 80, 60, 30, 12]
  assert.equal(held.run(20), 4)
})
test('builds and hidden pages are no reason to give up detail', () => {
  const one = device([50, 40, 30, 20, 12])
  one.run(20, { busy: true })
  assert.deepEqual(one.seen, [0])
  for (let i = 0; i < 100; i++) assert.ok(!one.pilot.drew(900, 1e6 + i * 900))
})
test('a page the browser slows keeps its detail when drawing is quick', () => {
  const late = (cost) => {
    const pilot = governor(5, 0)
    let least = 0
    for (let i = 0; i < 400; i++) pilot.drew(100, 100 * i, () => cost), (least = Math.max(least, pilot.tier))
    return least
  }
  assert.equal(late(4), 0)
  assert.equal(late(30), 4)
})
test('detail returns slowly, and ever more slowly when it does not last', () => {
  const cooling = device([12, 10, 8, 6, 4], { start: 0 })
  cooling.costs = [40, 30, 14, 10, 8]
  assert.equal(cooling.run(4), 2)
  cooling.costs = [8, 7, 6, 5, 4]
  assert.equal(cooling.run(5), 2)
  assert.equal(cooling.run(60), 0)
  // A tier that times well out of sight and then runs badly is left alone for longer.
  const fickle = device([8, 8, 8, 8, 8], { start: 1 }),
    { pilot } = fickle
  let ups = 0,
    now = 1000
  for (let i = 0; i < 60 * 600; i++) {
    const gap = pilot.tier ? 1000 / 60 : 40
    now += gap
    pilot.drew(gap, now)
    if (pilot.curious && pilot.tried(5, now)) ups++
  }
  assert.ok(ups >= 1 && ups <= 4, `${ups} tries in ten minutes`)
})
test('the first dragon decides where a phone starts', () => {
  const begin = (costs, start = 2) => governor(costs.length, start).begin((tier) => costs[tier], 0)
  assert.equal(begin([5, 4, 3, 2, 1]), 0)
  assert.equal(begin([14, 9, 7, 5, 4]), 1)
  assert.equal(begin([30, 20, 11, 8, 6]), 2)
  assert.equal(begin([60, 50, 40, 30, 20]), 4)
})

test('shorter lists keep every vertex, face and horn, and match the tape', async () => {
  await ready
  const m = finishes()
  for (const [dna, most] of [[hatchlings[0], 0.7], [hatchlings[2], 0.6], [{ ...bases[0], generation: 7 }, 0.75]]) {
    const make = () => thinned(groomed(dragon(dna, m), m), m)
    let direct
    const tape = structuredClone(record(() => (direct = make()))),
      played = replay(tape, make)
    // The worker sends the lists of the whole dragon on their own.
    const found = [...finer(direct.root, simplify)]
    refine(played.root, structuredClone(found))
    refine(direct.root, found)
    const meshes = ({ root }) => {
      const all = []
      root.traverse((o) => o.isMesh && all.push(o))
      return all
    }
    const [a, b] = [direct, played].map(meshes)
    let full = 0,
      lean = 0,
      far = 0,
      cast = 0
    for (const [i, { geometry, material }] of a.entries()) {
      const { lists } = geometry.userData
      if (!lists) continue
      const { position, normal, skinIndex } = geometry.attributes,
        list = lists.lean.array
      assert.ok(Buffer.from(list.buffer).equals(Buffer.from(b[i].geometry.userData.lists.lean.array.buffer)))
      assert.ok(list.every((v) => v < position.count) && list.length % 3 === 0)
      for (const k of ['far', 'cast']) {
        const one = lists[k].array
        assert.ok(Buffer.from(one.buffer).equals(Buffer.from(b[i].geometry.userData.lists[k].array.buffer)))
        assert.ok(one.length && one.length % 3 === 0 && one.every((v) => v < position.count))
      }
      far += lists.far.count
      cast += lists.cast.count
      // Horns and wings are only simplified from afar.
      if (material === m.claw || material === m.sail) {
        assert.equal(list.length, lists.full.count)
        continue
      }
      full += lists.full.count
      lean += list.length
      if (material === m.vane) continue
      // Every triangle of the face that was there still is.
      if (!skinIndex) continue
      const weight = geometry.attributes.skinWeight
      const face = (v) => [2, 3].includes(skinIndex.getX(v)) && weight.getX(v) > 0.9
      const faces = (l) => {
        let n = 0
        for (let t = 0; t < l.length; t += 3) if (face(l[t]) && face(l[t + 1]) && face(l[t + 2])) n++
        return n
      }
      assert.ok(faces(list) >= faces(lists.full.array))
      // None is lit from behind.
      let turned = 0
      for (let t = 0; t < list.length; t += 3) {
        const [p, q, r] = [0, 1, 2].map((k) => [position.getX(list[t + k]), position.getY(list[t + k]), position.getZ(list[t + k])])
        const u = q.map((x, k) => x - p[k]), v = r.map((x, k) => x - p[k])
        const n = [0, 1, 2].map((k) => [normal.getX(list[t + k]), normal.getY(list[t + k]), normal.getZ(list[t + k])]).reduce((s, w) => s.map((x, k) => x + w[k]))
        if ((u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] < -1e-9) turned++
      }
      assert.equal(turned, 0)
    }
    assert.ok(lean < most * full, `${lean} of ${full} corners`)
    assert.ok(far < 0.5 * full && cast < 0.3 * full, `${far} and ${cast} of ${full} corners from afar`)
    dispose(direct.root)
    dispose(played.root)
  }
})
test('a lock keeps the rows that bend it, and a straight one gives them up', () => {
  const rows = 7
  const strip = (bend) => {
    const pos = [], uv = [], idx = []
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < 3; c++) {
        pos.push(c - 1, r / 10, bend * Math.sin((Math.PI * r) / (rows - 1)))
        uv.push(c / 2, r / rows)
        if (r && c) {
          const k = 3 * r + c
          idx.push(k - 4, k - 3, k - 1, k - 3, k, k - 1)
        }
      }
    return leanStrips(pos, uv, idx).length / 3
  }
  assert.ok(strip(0) < strip(0.2))
  assert.equal(strip(0.2), 4 * (rows - 3) + 2, 'all but the hidden root and the point')
})
test('a still gets everything back, whatever the live view wears', () => {
  const m = finishes(),
    { root } = thinned(groomed(dragon(hatchlings[0], m), m), m)
  const drawn = () => {
    const all = []
    root.traverse((o) => {
      if (!o.isMesh) return
      const { index, drawRange } = o.geometry
      o.onBeforeShadow()
      all.push([index, o.geometry.index, o.visible, drawRange.start, drawRange.count])
      o.onAfterShadow()
    })
    return all
  }
  wear(root, tiers[0])
  const whole = (complete(root), drawn())
  for (const tier of tiers) {
    wear(root, tier)
    // The viewer hides hairs that no tier wears.
    root.traverse((o) => isHair(o) && (o.visible = !o.userData.bare))
    const live = drawn(),
      restore = complete(root)
    assert.deepEqual(drawn(), whole)
    restore()
    assert.deepEqual(drawn(), live)
  }
  dispose(root)
})
test('every tier draws less than the one before', () => {
  for (const [i, tier] of tiers.entries()) {
    if (!i) continue
    const last = tiers[i - 1]
    assert.ok(tier.ratio < last.ratio && tier.afar > last.afar && tier.hairs <= last.hairs)
  }
  // The first one is the full look.
  assert.deepEqual(tiers[0], { ratio: 2, far: false, leanShadow: false, leanBody: false, hairs: 2, leanHairs: false, afar: 1, slowShadow: false })
})
test('hairs too fine to be seen are not drawn, and come back up close', () => {
  const m = finishes(),
    { root } = groomed(dragon(hatchlings[2], m), m, true)
  let hairs
  root.traverse((o) => (!hairs && isHair(o) ? (hairs = o) : 0))
  const all = hairs.geometry.attributes.rootPoint.count,
    renderer = { getDrawingBufferSize: (v) => v.set(585, 498) },
    drawn = (half) => {
      hairs.onBeforeRender(renderer, null, { projectionMatrix: { elements: [0, 0, 0, 0, 0, 1 / half] } })
      return hairs.geometry.instanceCount
    }
  root.updateMatrixWorld(true)
  wear(root, tiers[0])
  assert.equal(drawn(3), all, 'the full look draws them all')
  wear(root, tiers[2])
  const body = drawn(3),
    face = drawn(0.6)
  assert.ok(body > 0 && body < 0.2 * all, `${body} of ${all}`)
  assert.ok(face > 3 * body && face <= all, `${face} of ${all}`)
  // Sorted by how far away each can be seen, and every one once.
  const { reach } = hairs.geometry.userData
  assert.ok(reach.every((r, i) => !i || r <= reach[i - 1]))
  assert.equal(new Set(hairs.geometry.attributes.strand.array).size, all)
  // A still draws them in the order they grew, since the later of two at the same depth is seen.
  const plain = groomed(dragon(hatchlings[2], m), m).root,
    lists = (at) => {
      const found = []
      at.traverse((o) => isHair(o) && found.push(...Object.values(o.geometry.attributes).map((a) => a.array.slice())))
      return found
    }
  const live = lists(root),
    undo = complete(root)
  assert.deepEqual(lists(root), lists(plain))
  undo()
  assert.deepEqual(lists(root), live)
  dispose(plain)
  wear(root, tiers[0])
  assert.equal(drawn(3), all)
  dispose(root)
})
