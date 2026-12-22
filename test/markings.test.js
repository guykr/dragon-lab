import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bases, offered, traits } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { finishes, dispose } from '../src/mesh.ts'
import { bold, FADE, GIRAFFE, LEOPARD, marks, PANDA, PATCHES, ZIGZAG } from '../src/markings.ts'

const ids = [PATCHES, LEOPARD, GIRAFFE, ZIGZAG, FADE, PANDA]
const place = { limb: 0, band: 0, legs: true }

test('bold patterns keep their saved ids', () => {
  assert.deepEqual(
    ids.map((i) => traits.pattern[i]),
    ['Patches', 'Leopard', 'Giraffe', 'Zigzag', 'Fade', 'Panda'],
  )
  assert.deepEqual(traits.pattern.slice(0, 4), ['Spots', 'Stripes', 'Stars', 'Plain'])
  assert.ok(ids.every(bold) && ![0, 1, 2, 3].some(bold))
  assert.ok(ids.every((i) => offered('pattern').includes(i)))
})
test('marks are repeatable, stay in range and leave some of the coat', () => {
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
for (const generation of [0, 7])
  test(`every pattern looks different on every body at level ${generation + 1}`, () => {
    const materials = finishes()
    for (const [body, base] of bases.entries()) {
      const looks = offered('pattern').map((pattern) => {
        const { root } = dragon({ ...base, generation, pattern }, materials, true)
        const sums = [0, 0, 0]
        root.traverse((o) => {
          const c = o.geometry?.attributes.color
          if (c) for (let i = 0; i < c.count; i++) sums[i % 3] += c.getX(i) + 2 * c.getY(i) + 5 * c.getZ(i)
        })
        dispose(root)
        assert.ok(sums.every(Number.isFinite))
        return sums.map((s) => s.toFixed(3)).join()
      })
      assert.equal(new Set(looks).size, looks.length, traits.body[body])
    }
  })
