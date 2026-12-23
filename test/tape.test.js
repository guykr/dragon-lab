import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { bases, generate, mutations } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { Field } from '../src/field.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { record, replay } from '../src/tape.ts'
import { brief, mine } from './parts.js'

// Everything drawn, in order, after a little motion.
function snapshot({ root, pose }) {
  pose(1.3)
  root.updateMatrixWorld(true)
  const out = []
  root.traverse((o) => {
    out.push([o.type, o.name, o.visible, o.castShadow, o.receiveShadow, ...o.matrixWorld.elements])
    if (!o.geometry) return
    out.push([o.geometry.index?.count, ...Object.keys(o.geometry.attributes).sort()])
    // Digests compare millions of numbers far faster than deepEqual.
    const arrays = [o.geometry.index, ...Object.keys(o.geometry.attributes).sort().map((k) => o.geometry.attributes[k])]
    for (const a of arrays) if (a) out.push(createHash('sha1').update(new Uint8Array(a.array.buffer, a.array.byteOffset, a.array.byteLength)).digest('hex'))
  })
  return out
}
test('a dragon played back from a tape matches one built directly', () => {
  const m = finishes()
  // Plain, coiled, furred, swimming and feathered bodies on an ordinary day.
  for (const body of mine(brief ? [0, 9, 10, 11, 12] : Array(13).keys()))
    for (const generation of body % 4 && body !== 10 ? [7] : brief ? [2] : [0, 2, 7]) {
      const d = { ...generate(500 + body), body, face: body % 4, generation }
      if (generation === 7 && body % 3 === 0) d.mutation = mutations[(body / 3) % 3]
      const preview = body % 2 === 1
      // The grown gryphon has a second body for walking.
      const up = body === 12 && generation === 2
      const make = () => dragon(d, m, preview, up)
      // Recording builds the dragon directly and only takes notes.
      let direct
      const played = replay(structuredClone(record(() => (direct = make()))), make)
      assert.deepEqual(snapshot(played), snapshot(direct), `body ${body} level ${generation + 1}`)
      dispose(direct.root)
      dispose(played.root)
    }
})

test('playing back a furry or feathered hatchling leaves its coat to the tape', () => {
  const m = finishes(),
    { cast } = Field.prototype
  let casts = 0
  Field.prototype.cast = function (...args) {
    casts++
    return cast.apply(this, args)
  }
  try {
    // Ashling and Aurelia in their own faces, whose coats have thousands of roots to find.
    for (const [body, generation] of mine([[10, 0], [10, 1], [12, 0], [12, 1]])) {
      const d = { ...bases.find((b) => b.body === body), generation }
      const make = () => dragon(d, m, true)
      let direct
      const tape = structuredClone(record(() => (direct = make())))
      casts = 0
      const played = replay(tape, make)
      // The plates on a belly take some 550. A coat takes thousands.
      assert.ok(casts < 1000, `body ${body} level ${generation + 1} looked for the skin ${casts} times`)
      assert.deepEqual(snapshot(played), snapshot(direct), `body ${body} level ${generation + 1}`)
      dispose(direct.root)
      dispose(played.root)
    }
  } finally {
    Field.prototype.cast = cast
  }
})
