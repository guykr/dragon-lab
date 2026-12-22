import { test } from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera, Vector2, Vector3 } from 'three'
import { hatchlings, portraitStudies, specimens, starters } from '../src/dna.ts'
import { combine } from '../src/breeding.ts'
import { dragon } from '../src/dragon.ts'
import { gestures, performer, stillness, touched } from '../src/gestures.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { bursts } from '../src/sparks.ts'
import { bodies, grown } from './adults.js'

const [ember, tide, storm] = portraitStudies
const rest = stillness()
const channels = Object.keys(rest)
const meet = (d) => {
  const p = performer()
  p.meet(d)
  return p
}
// Run to a given time in steps of any size.
const run = (p, seconds, step) => {
  for (let t = 0; t < seconds - 1e-9; t += step) p.advance(step)
}
const idles = (d, seconds, step = 1 / 32) => {
  const p = meet(d),
    log = []
  for (let i = 0; i < seconds / step; i++) {
    const kind = p.advance(step)
    if (kind) log.push([kind, i * step])
  }
  return log
}
const state = (root) => {
  root.updateMatrixWorld(true)
  const all = []
  root.traverse((o) => all.push(...o.matrixWorld.elements))
  all.push(...root.getObjectByName('Eyelids').geometry.attributes.position.array)
  return all
}

test('the same dragon performs the same gestures at any frame rate', () => {
  for (const d of [grown(ember), hatchlings[1]]) {
    const log = idles(d, 90)
    assert.deepEqual(idles(d, 90), log)
    const coarse = idles(d, 90, 1 / 16)
    assert.deepEqual(coarse.map(([k]) => k), log.map(([k]) => k))
    // Sampled at the same moment, the pose does not depend on the steps either.
    const [a, b] = [meet(d), meet(d)]
    for (const p of [a, b]) p.play('celebrate')
    run(a, 0.75, 1 / 64)
    run(b, 0.75, 1 / 16)
    assert.deepEqual(a.motion(), b.motion())
  }
})

test('idle gestures are irregular and follow temperament and age', () => {
  const mood = (face, generation = 7) => {
    const count = {}
    let total = 0
    for (let seed = 100; seed < 130; seed++)
      for (const [kind] of idles({ ...ember, face, seed, generation }, 240, 1 / 8)) {
        count[kind] = (count[kind] ?? 0) + 1
        total++
      }
    return { count, total }
  }
  const [curious, proud, fierce, wise] = [0, 1, 2, 3].map((f) => mood(f))
  assert.ok(fierce.count.roar > 1.4 * wise.count.roar)
  assert.ok(proud.count.stretch > 1.2 * fierce.count.stretch)
  assert.ok(curious.total > 1.2 * wise.total)
  // Growing up brings out the roar and slows the pace. The jaw opens at level three.
  const whelp = mood(2, 2)
  assert.ok(whelp.count.roar / whelp.total < 0.9 * (fierce.count.roar / fierce.total))
  assert.ok(whelp.total > fierce.total)
  // The first two levels have no jaw to roar with.
  for (const generation of [0, 1])
    assert.deepEqual(Object.keys(mood(0, generation).count).sort(), ['flutter', 'shake', 'wiggle'])
  const log = idles(grown(ember), 400)
  const gaps = log.slice(1).map(([, t], i) => t - log[i][1])
  assert.ok(Math.min(...gaps) > 4)
  assert.ok(Math.max(...gaps) > 1.4 * Math.min(...gaps))
  log.slice(1).forEach(([kind], i) => assert.notEqual(kind, log[i][0]))
})

test('every gesture leaves and returns to rest without a jump', () => {
  const step = 1 / 120
  // The most a channel may move in one frame at 120 frames per second.
  const limit = (k) => (['closed', 'gape'].includes(k) ? 0.16 : ['wing', 'late'].includes(k) ? 0.12 : 0.06)
  const watch = (p, seconds, act = () => {}) => {
    let last = p.motion() ?? rest
    for (let i = 0; i < seconds / step; i++) {
      act(i * step)
      p.advance(step)
      const now = p.motion() ?? rest
      for (const k of channels) {
        assert.ok(Number.isFinite(now[k]))
        assert.ok(Math.abs(now[k] - last[k]) < limit(k), k + ' jumped by ' + (now[k] - last[k]))
      }
      last = now
    }
    return last
  }
  for (const d of [grown(ember), hatchlings[0]])
    for (const kind of gestures) {
      const p = meet(d)
      p.play(kind)
      p.advance(1e-4)
      for (const k of channels) assert.ok(Math.abs(p.motion()[k]) < 1e-3)
      let moved = 0
      for (let i = 0; i < 2 / step && p.motion(); i++) {
        moved = Math.max(moved, ...channels.map((k) => Math.abs(p.motion()[k])))
        p.advance(step)
      }
      assert.ok(moved > 0.05, kind)
    }
  // Cut each gesture short with another one, at an awkward moment.
  for (const kind of gestures) {
    const p = meet(grown(storm))
    p.play(kind)
    let cut = false
    const end = watch(p, 2.95, (t) => {
      if (t > 0.7 && !cut) {
        cut = true
        assert.equal(p.play(kind === 'celebrate' ? 'roar' : 'celebrate') !== undefined, true)
      }
    })
    assert.ok(channels.every((k) => Number.isFinite(end[k])))
  }
})

test('stills, silhouettes and reduced motion refuse gestures', () => {
  const p = meet(grown(tide))
  p.play('celebrate')
  p.advance(0.5)
  assert.ok(p.motion())
  p.hold(true)
  assert.equal(p.motion(), undefined)
  assert.equal(p.play('celebrate'), undefined)
  for (let i = 0; i < 2000; i++) assert.equal(p.advance(0.05), undefined)
  p.hold(false)
  // Waking up is not a cue to perform at once.
  for (let i = 0; i < 40; i++) assert.equal(p.advance(0.05), undefined)
  assert.equal(p.play('perk'), 'perk')
})

test('edits keep a gesture going and another dragon starts from rest', () => {
  const p = meet(tide)
  p.play('celebrate')
  p.advance(0.6)
  assert.equal(p.meet({ ...tide, generation: 4, hue: 20 }), false)
  assert.equal(p.current, 'celebrate')
  assert.ok(p.motion())
  assert.equal(p.meet(ember), true)
  assert.equal(p.motion(), undefined)
})

test('gestures layer over every kind of body and leave no trace', () => {
  const materials = finishes()
  const cast = [
    ...bodies.map((d) => grown(d)),
    { ...grown(tide), mutation: 'Twin tails' },
    { ...grown(ember), mutation: 'Seraph wings' },
    { ...grown(storm), wings: 5 },
    { ...grown(starters[2]), mutation: 'Twin tails' },
    grown(specimens[1], 1),
    ...hatchlings,
    starters[1],
    { ...hatchlings[0], wings: 5 },
  ]
  for (const d of cast) {
    const { root, head, pose } = dragon(d, materials, true)
    pose(0)
    const still = state(root)
    for (const kind of ['roar', 'celebrate']) {
      const p = meet(d)
      p.play(kind)
      // Elders take longer to open up.
      p.advance(kind === 'roar' ? 1.1 : 0.55)
      pose(0, undefined, p.motion())
      const moved = state(root)
      assert.ok(moved.every(Number.isFinite))
      assert.notDeepEqual(moved, still)
      if (d.generation && kind === 'roar') assert.ok(head.getObjectByName('Jaw').rotation.z > 0.2)
      if (kind === 'celebrate') assert.ok(root.position.y + root.children[0].position.y > 0)
      // Layering twice gives the same frame, so nothing accumulates.
      pose(0, undefined, p.motion())
      assert.deepEqual(state(root), moved)
    }
    pose(0)
    assert.deepEqual(state(root), still)
    dispose(root)
  }
})

test('cursor gaze aims from the resting pose, not from the gesture', () => {
  const materials = finishes()
  const camera = new OrthographicCamera(-3, 3, 3, -3, 0.1, 50)
  camera.position.set(-9.6, 3.3, 15.2)
  camera.lookAt(0, 0, 0)
  const pointer = new Vector2(0.3, 0.5)
  const look = (gesturing) => {
    const { root, head, pose } = dragon(grown(ember), materials, true)
    const p = meet(grown(ember))
    if (gesturing) p.play('shake')
    for (let i = 0; i < 150; i++) {
      p.advance(1 / 60)
      pose(0, { camera, pointer, dt: 1 / 60 }, gesturing ? p.motion() : undefined)
    }
    const q = head.quaternion.clone()
    dispose(root)
    return q
  }
  // Once the shake is over the head is exactly where the gaze alone puts it.
  assert.ok(look(true).angleTo(look(false)) < 1e-6)
})

test('a touch lands on the posed skin and misses the space around it', () => {
  const materials = finishes()
  const camera = new OrthographicCamera(-4, 4, 4, -4, 0.1, 50)
  camera.position.set(-9.6, 3.3 + 1.5, 15.2)
  camera.lookAt(0, 1.5, 0)
  for (const d of [grown(ember), hatchlings[2]]) {
    const { root, head } = dragon(d, materials, true)
    root.updateMatrixWorld(true)
    camera.updateMatrixWorld()
    const face = head.getWorldPosition(new Vector3()).project(camera)
    const hit = touched(root, camera, new Vector2(face.x, face.y), 0.04, 1)
    assert.ok(hit)
    const p = hit.clone().project(camera)
    assert.ok(Math.hypot(p.x - face.x, p.y - face.y) <= 0.041)
    assert.ok(p.z <= face.z)
    assert.equal(touched(root, camera, new Vector2(-0.95, 0.95), 0.04, 1), undefined)
    dispose(root)
  }
})

test('bursts are repeatable, end by themselves and leave breeding alone', () => {
  const before = combine(ember, storm, 2, 3)
  const spot = new Vector3(0, 1, 0),
    toward = new Vector3(0, 0, 1)
  for (let element = 0; element < 5; element++) {
    const [a, b] = [bursts(), bursts()]
    for (const x of [a, b]) {
      assert.equal(x.active, false)
      x.celebrate(element, 91441, new Vector3(0, 2, 0), 1)
      x.touch(element, 91441, spot, toward, 1)
      assert.ok(x.active)
    }
    for (const [name, { array }] of Object.entries(a.points.geometry.attributes)) {
      assert.deepEqual(array, b.points.geometry.attributes[name].array)
      assert.ok(array.every(Number.isFinite))
    }
    // The show is over about two seconds after a save, plus a last few motes.
    a.advance(2.6)
    assert.equal(a.active, false)
    b.clear()
    assert.equal(b.active, false)
    // Endless tapping stays within the one batch.
    for (let i = 0; i < 40; i++) b.touch(element, i, spot, toward, 1)
    assert.equal(b.points.geometry.attributes.position.count, 380)
    for (const x of [a, b]) dispose(x.points)
  }
  assert.deepEqual(combine(ember, storm, 2, 3), before)
})
