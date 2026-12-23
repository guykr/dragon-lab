import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bases, offered, traits } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { finishes, dispose } from '../src/mesh.ts'
import { bold, FADE, GIRAFFE, LEOPARD, marks, PANDA, PATCHES, ZIGZAG } from '../src/markings.ts'
import { Field } from '../src/field.ts'
import { brief, mine, once } from './parts.js'

const ids = [PATCHES, LEOPARD, GIRAFFE, ZIGZAG, FADE, PANDA]
const place = { limb: 0, band: 0, legs: true }

once('bold patterns keep their saved ids', () => {
  assert.deepEqual(
    ids.map((i) => traits.pattern[i]),
    ['Patches', 'Leopard', 'Giraffe', 'Zigzag', 'Fade', 'Panda'],
  )
  assert.deepEqual(traits.pattern.slice(0, 4), ['Spots', 'Stripes', 'Stars', 'Plain'])
  assert.ok(ids.every(bold) && ![0, 1, 2, 3].some(bold))
  assert.ok(ids.every((i) => offered('pattern').includes(i)))
})
once('marks are repeatable, stay in range and leave some of the coat', () => {
  for (const id of ids) {
    let bare = 0,
      marked = 0
    for (let i = 0; i < 4000; i++) {
      const p = [((i * 0.137) % 5) - 2, (i * 0.071) % 2, ((i * 0.053) % 1.6) - 0.8]
      const m = marks(id, ...p, place)
      assert.deepEqual(m, marks(id, ...p, place))
      for (const v of Object.values(m)) assert.ok(v >= 0 && v <= 1, `${traits.pattern[id]} ${v}`)
      if (m.pale + m.ink + m.tint + m.heart > 0.5) marked++
      else bare++
    }
    assert.ok(marked > 400, traits.pattern[id])
    if (id !== PANDA && id !== GIRAFFE) assert.ok(bare > 400, traits.pattern[id])
  }
})
// A pattern only paints, so the skin under it is meshed once for all of them. That
// is nearly half of the work.
function sharing(build) {
  const { mesh } = Field.prototype,
    kept = []
  let at = 0
  const copy = ({ pos, idx }) => ({ pos: pos.slice(), idx: idx.slice() })
  Field.prototype.mesh = function (cell, inside, box) {
    const shape = [cell, box, this.rows]
    const n = at++
    if (kept[n]) {
      assert.deepEqual(shape, kept[n].shape, 'a pattern moves the skin')
      this.prepare(cell, box)
    } else kept[n] = { shape: structuredClone(shape), skin: copy(mesh.call(this, cell, inside, box)) }
    return copy(kept[n].skin)
  }
  try {
    return build(() => (at = 0))
  } finally {
    Field.prototype.mesh = mesh
  }
}
for (const [generation, few] of [[0, [0, 10]], [7, [3, 12]]])
  test(`every pattern looks different on every body at level ${generation + 1}`, () => {
    const materials = finishes()
    for (const body of mine(brief ? few : bases.keys())) {
      const base = bases[body]
      const looks = sharing((again) => offered('pattern').map((pattern) => {
        again()
        const { root } = dragon({ ...base, generation, pattern }, materials, true)
        const sums = [0, 0, 0]
        root.traverse((o) => {
          const c = o.geometry?.attributes.color
          if (c) for (let i = 0; i < c.count; i++) sums[i % 3] += c.getX(i) + 2 * c.getY(i) + 5 * c.getZ(i)
        })
        dispose(root)
        assert.ok(sums.every(Number.isFinite))
        return sums.map((s) => s.toFixed(3)).join()
      }))
      assert.equal(new Set(looks).size, looks.length, traits.body[body])
    }
  })
