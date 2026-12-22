import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { generate, mutations } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { record, replay } from '../src/tape.ts'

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
  for (let body = 0; body < 13; body++)
    for (const generation of body % 4 && body !== 10 ? [7] : [0, 2, 7]) {
      const d = { ...generate(500 + body), body, face: body % 4, generation }
      if (generation === 7 && body % 3 === 0) d.mutation = mutations[(body / 3) % 3]
      const preview = body % 2 === 1
      // The grown gryphon has a second body for walking.
      const up = body === 12 && generation === 2
      const make = () => dragon(d, m, preview, up)
      const direct = make()
      const played = replay(structuredClone(record(make)), make)
      assert.deepEqual(snapshot(played), snapshot(direct), `body ${body} level ${generation + 1}`)
      dispose(direct.root)
      dispose(played.root)
    }
})
