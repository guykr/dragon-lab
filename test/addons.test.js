import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { bases, offered, traits } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { record, replay } from '../src/tape.ts'
import { meshes, sound } from './adults.js'
import { mine } from './parts.js'

const mat = finishes()
const none = { crown: traits.crown.indexOf('None'), wings: traits.wings.indexOf('None'), tail: traits.tail.indexOf('None') }
const turning = (root) => {
  const all = []
  root.traverse((o) => o.name === 'Turning' && all.push(o))
  return all
}
// Every option of the three parts once, each on another body, hatched and grown.
const looks = Array.from({ length: 13 }, (_, i) => ({
  ...bases[(i * 5) % 13],
  crown: i % traits.crown.length,
  wings: i % traits.wings.length,
  tail: i % traits.tail.length,
  face: i % 4,
}))

test('every add-on is sound at both ends of growth and stays off the floor while it turns', () => {
  for (const [i, look] of mine([...looks, ...looks].entries())) {
    const d = { ...look, generation: i < 13 ? 0 : 7 }
    const { root, pose } = dragon(d, mat, true)
    sound(root, 170000)
    const name = `body ${d.body} level ${d.generation + 1} crown ${d.crown} wings ${d.wings} tail ${d.tail}`
    const v = new Vector3()
    let still
    for (const t of [0, 0.7, 2.9]) {
      pose(t)
      root.updateMatrixWorld(true)
      for (const part of turning(root))
        for (const { geometry: g, matrixWorld } of meshes(part))
          for (let k = 0; k < g.attributes.position.count; k += 3)
            assert.ok(v.fromBufferAttribute(g.attributes.position, k).applyMatrix4(matrixWorld).y > -0.06, `${name} dips to ${v.y}`)
      const now = turning(root).map((g) => g.quaternion.toArray())
      if (t) now.forEach((q, k) => assert.notDeepEqual(q, still[k], name + ' stands still'))
      else {
        still = now
        for (const q of now) assert.ok(q[3] === 1, name + ' is turned at rest')
      }
    }
    dispose(root)
  }
})

test('cut stones show their outside from every side', () => {
  // The faces of a closed shape cancel out only when all of them look outward.
  for (const wings of [traits.wings.indexOf('Prism')]) {
    const { root } = dragon({ ...bases[0], crown: none.crown, tail: none.tail, wings, generation: 7 }, mat, true)
    let seen = 0
    for (const mesh of meshes(root).filter((m) => m.material === mat.gem && !m.isSkinnedMesh)) {
      const { position } = mesh.geometry.attributes,
        index = mesh.geometry.index.array
      const [a, b, c, sum] = Array.from({ length: 4 }, () => new Vector3())
      let area = 0
      for (let i = 0; i < index.length; i += 3) {
        a.fromBufferAttribute(position, index[i])
        b.fromBufferAttribute(position, index[i + 1]).sub(a)
        c.fromBufferAttribute(position, index[i + 2]).sub(a)
        b.cross(c)
        area += b.length()
        sum.add(b)
      }
      assert.ok(sum.length() < 0.02 * area, `${sum.length() / area} of the faces look inward`)
      seen++
    }
    assert.ok(seen > 1)
  }
})

test('painted sheets and turning parts come back from a tape', () => {
  for (const pick of mine([
    { wings: 2, tail: 12, crown: 8 },
    { wings: 7, tail: 8, crown: 11 },
    { wings: 8, tail: 9, crown: 7 },
    { wings: 3, tail: 10, crown: 12 },
    { wings: 11, tail: 11, crown: 9 },
  ])) {
    const make = () => dragon({ ...bases[0], ...pick, generation: 7 }, mat, true)
    let direct
    const played = replay(structuredClone(record(() => (direct = make()))), make)
    const [one, two] = [direct, played].map(({ root }) => meshes(root))
    assert.equal(one.length, two.length)
    one.forEach((m, i) => {
      const [p, q] = [m, two[i]].map((o) => o.geometry.attributes)
      assert.deepEqual(Object.keys(p).sort(), Object.keys(q).sort())
      for (const k of Object.keys(p)) assert.ok(Buffer.from(p[k].array.buffer, p[k].array.byteOffset, p[k].array.byteLength).equals(Buffer.from(q[k].array.buffer, q[k].array.byteOffset, q[k].array.byteLength)), k)
    })
    for (const { root } of [direct, played]) dispose(root)
  }
})

test('there is a choice of machines and magic, and the menus offer all of it', () => {
  for (const [k, list] of Object.entries({
    wings: ['Clockwork', 'Rocket', 'Prism', 'Phoenix', 'Starry'],
    crown: ['Unicorn', 'Goggles', 'Shards', 'Blaze', 'Moon', 'Antenna'],
    tail: ['Wind-up', 'Propeller', 'Star', 'Lantern', 'Peacock'],
  }))
    for (const name of list) assert.ok(offered(k).includes(traits[k].indexOf(name)), name)
})
