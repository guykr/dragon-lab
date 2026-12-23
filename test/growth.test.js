import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { heads, plans } from '../src/adult/index.ts'
import { proportions } from '../src/adult/youth.ts'
import { dragon } from '../src/dragon.ts'
import { knobs } from '../src/dna.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { bodies, grown, sound } from './adults.js'
import { mine, once } from './parts.js'

const near = (a, b, e) => a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < e, a + ' / ' + b))

once('cub proportions fade out and head landmarks survive the round trip', () => {
  const least = Object.fromEntries(Object.entries(knobs).map(([k, v]) => [k, v.min]))
  const most = Object.fromEntries(Object.entries(knobs).map(([k, v]) => [k, v.max]))
  for (const [body, plan] of plans.entries())
    for (const face of heads) {
      const d = { body, build: 2, size: 100 }
      const adult = proportions(d, plan, face, 0)
      assert.equal(adult.eyes, 1)
      let eyes = 9
      for (const youth of [0.81, 0.66, 0.38, 0.12, 0]) {
        const p = proportions(d, plan, face, youth)
        assert.ok(p.eyes < eyes)
        eyes = p.eyes
        const [left, right, top, bottom] = face.box
        for (let i = 0; i <= 6; i++)
          for (let j = 0; j <= 6; j++) {
            const q = [left + ((right - left) * i) / 6, top + ((bottom - top) * j) / 6, (i * 7 + j * 5) % 40]
            for (const x of [p, ...[least, most].map((e) => proportions({ ...d, ...e }, plan, face, youth))])
              near(x.unhead(x.h(...q)), q, 0.01)
          }
      }
    }
})

test('a level two dragon stays near its hatchling and every level gains size', () => {
  const materials = finishes()
  const size = (d) => {
    const { root, c } = dragon(d, materials, true)
    if (d.generation) sound(root, 160000)
    const box = new T.Box3().setFromObject(root).getSize(new T.Vector3())
    dispose(root)
    return { reach: box.length(), c }
  }
  for (const d of mine(bodies)) {
    const reach = [0, 1, 3, 7].map((g) => size(grown(d, g)).reach)
    assert.ok(reach[1] > reach[0] * 0.95 && reach[1] < reach[0] * 1.75, d.body + ': ' + reach)
    assert.ok(reach[2] > reach[1] && reach[3] > reach[2] * 0.98, d.body + ': ' + reach)
  }
})
