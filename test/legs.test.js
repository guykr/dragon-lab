import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { bases } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { gaitOf, pace, rises, walk } from '../src/gait.ts'
import { stillness } from '../src/gestures.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { closeOf, hold, posesOf, standsFor } from '../src/poses.ts'
import { mine, once } from './parts.js'

const mat = finishes()
// Every body, as a hatchling, a cub and an adult. A walk is done on its feet.
const each = (generations, check, afoot = false) => {
  for (const base of mine(bases))
    for (const generation of generations) {
      const d = { ...base, generation },
        model = dragon(d, mat, true, afoot && rises(d))
      check(d, model, `body ${d.body} level ${generation + 1}`)
      dispose(model.root)
    }
}
const skins = (root) => {
  const all = []
  root.traverse((o) => o.isSkinnedMesh && all.push(o))
  return all
}
const settle = (model, motion) => {
  model.pose(0, undefined, motion)
  model.root.updateMatrixWorld(true)
}

test('at rest no leg bone moves the skin, and all weights add up', () => {
  each([0, 2, 7], (d, model, name) => {
    settle(model)
    const { legs, root } = model
    for (const b of legs.bones) assert.deepEqual(b.quaternion.toArray(), [0, 0, 0, 1], name)
    if (d.body !== 2) assert.ok(legs.limbs.length >= 2, name)
    const v = new Vector3(),
      raw = new Vector3()
    let led = 0
    for (const mesh of skins(root)) {
      const { position, skinWeight, skinIndex } = mesh.geometry.attributes
      const first = mesh.skeleton.bones.findIndex((b) => legs.bones.includes(b))
      for (let i = 0; i < position.count; i += 11) {
        let sum = 0,
          onLegs = 0
        for (let k = 0; k < 4; k++) {
          const w = skinWeight.getComponent(i, k)
          sum += w
          if (first >= 0 && skinIndex.getComponent(i, k) >= first) onLegs += w
        }
        assert.ok(Math.abs(sum - 1) < 1e-4, name)
        if (onLegs < 0.999) continue
        led++
        mesh.getVertexPosition(i, v)
        assert.ok(v.distanceTo(raw.fromBufferAttribute(position, i)) < 1e-4, name)
      }
    }
    if (legs.limbs.length) assert.ok(led > 20, name + ' has skin on its legs')
  })
})

test('standing feet stay on the ground and move exactly as fast as it does', () => {
  each([0, 7], (d, { legs, root, pose }, name) => {
    const steps = 40,
      height = legs.stand.height * root.scale.x
    const feet = legs.limbs.flatMap((l, i) => (l.slot === 'arm' ? [] : legs.bones[4 * i + 3]))
    const at = (motion) => {
      settle({ pose, root }, motion)
      return feet.map((b) => b.getWorldPosition(new Vector3()))
    }
    if (gaitOf(d) === 'glide') {
      assert.ok(walk(d, 0.3).lift > 0, name)
      return
    }
    const rest = at(),
      { period, speed } = pace(d),
      stride = (speed * period * height) / steps
    let planted = 0
    for (let i = 0; i < steps; i++) {
      const a = at(walk(d, i / steps)),
        b = at(walk(d, (i + 1) / steps))
      let down = 0
      feet.forEach((_, k) => {
        assert.ok(a[k].y > rest[k].y - 0.005 * height, `${name} foot below ground`)
        // A foot that has begun to lift no longer stands.
        const flat = (p) => p[k].y - rest[k].y < 0.001 * height
        if (flat(a)) down++
        // A step that lands or lifts in between is neither.
        const swing = b[k].x - a[k].x
        if (flat(a) && flat(b) && swing > 0) {
          planted++
          assert.ok(Math.abs(swing - stride) < 0.12 * stride, `${name} slides ${swing / stride}`)
        }
      })
      // A crawling body also rests on its belly.
      assert.ok(down >= (gaitOf(d) === 'crawl' ? 1 : feet.length / 2), `${name} is held up`)
    }
    assert.ok(planted > steps, name)
  }, true)
})

test('no joint jumps in the middle of a stride', () => {
  // Every level that walks differently, including the young adults in between.
  each([0, 1, 2, 4, 7], (d, { legs, pose }, name) => {
    const steps = 160
    const at = (phase) => {
      pose(0, undefined, walk(d, phase))
      return legs.bones.map((b) => b.quaternion.clone())
    }
    let last = at(-1 / steps),
      speeds
    for (let i = 0; i <= steps; i++) {
      const now = at(i / steps),
        next = now.map((q, k) => last[k].angleTo(q) * steps)
      // In radians per cycle. A leg that snapped into place once reached 270.
      next.forEach((v, k) => {
        const joint = `${name} ${legs.limbs[k >> 2].slot} joint ${k % 4} at ${i / steps}`
        assert.ok(v < 20, `${joint} turns at ${v}`)
        if (speeds) assert.ok(Math.abs(v - speeds[k]) < 5, `${joint} jerks by ${v - speeds[k]}`)
      })
      last = now
      speeds = next
    }
  }, true)
})

test('walking never tears the skin', () => {
  // Share of the surface pulled to more than twice its size. The seated gryphon,
  // made to walk without a body of its own, reached 30%.
  const at = [0, 1, 2].map(() => new Vector3())
  const sides = () => at.map((p, k) => p.distanceTo(at[(k + 1) % 3]))
  each([0, 1, 7], (d, model, name) => {
    for (const phase of [0, 0.25, 0.5, 0.75]) {
      model.pose(0, undefined, walk(d, phase))
      model.root.updateMatrixWorld(true)
      let torn = 0,
        all = 0
      for (const mesh of skins(model.root)) {
        const { index, attributes } = mesh.geometry
        if (!index) continue
        for (let i = 0; i < index.count; i += 9) {
          at.forEach((p, k) => p.fromBufferAttribute(attributes.position, index.getX(i + k)))
          const rest = sides()
          at.forEach((p, k) => mesh.getVertexPosition(index.getX(i + k), p))
          const now = sides(),
            size = Math.max(...now) ** 2
          all += size
          if (now.some((x, k) => x > 2.2 * rest[k] + 0.02)) torn += size
        }
      }
      // A legless hatchling is one stiff piece.
      if (!all) continue
      assert.ok(torn / all < 0.08, `${name} tears by ${torn / all} at ${phase}`)
    }
  }, true)
})

once('a walk starts from rest, repeats and never breaks', () => {
  for (const base of bases) {
    const d = { ...base, generation: 7 }
    assert.deepEqual(walk(d, 0.4, 0), stillness())
    const a = walk(d, 0),
      b = walk(d, 1)
    for (const k of Object.keys(a)) {
      assert.ok(Number.isFinite(a[k]) && Math.abs(a[k] - b[k]) < 1e-6, k)
      let last = a[k]
      for (let i = 1; i <= 200; i++) {
        const next = walk(d, i / 200)[k]
        assert.ok(Math.abs(next - last) < 0.12, `${k} jumps on body ${d.body}`)
        last = next
      }
    }
  }
})

test('no pose sinks a tail or a paw through the pedestal', () => {
  const v = new Vector3()
  each([0, 7], (d, sitting, name) => {
    const upright = rises(d) ? dragon(d, mat, true, true) : sitting
    const { legs } = sitting
    if (!legs.stand.height || gaitOf(d) === 'crawl' || gaitOf(d) === 'glide') return
    for (const pose of posesOf(d).filter((n) => !closeOf(n))) {
      const model = standsFor(pose, d) ? upright : sitting,
        { root } = model
      settle(model, hold(pose, d))
      let low = 0,
        all = 0
      for (const mesh of skins(root)) {
        const n = mesh.geometry.attributes.position.count
        for (let i = 0; i < n; i += 9) {
          mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld)
          all++
          if (v.y < -0.16 * legs.stand.height * root.scale.x) low++
        }
      }
      // Tips of long fur may touch it.
      assert.ok(low / all < 0.025, `${name} ${pose} ${low / all}`)
    }
  })
})
