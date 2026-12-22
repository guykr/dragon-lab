import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cubSkull } from '../src/adult/cub.ts'
import { infancy } from '../src/adult/youth.ts'
import { portraitStudies, maturity } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { Field } from '../src/field.ts'
import { dispose, finishes } from '../src/mesh.ts'
import { posesOf } from '../src/poses.ts'
import { bodies, grown, meshes } from './adults.js'

const left = (generation) => infancy(1 - maturity({ generation }))

test('the hatchling fades out over two levels', () => {
  assert.equal(left(0), 1)
  assert.ok(left(1) > 0.3 && left(1) < 0.6)
  for (const generation of [2, 3, 7, 11]) assert.equal(left(generation), 0)
})

test('the nose stays on the tip of the muzzle at any length and age', () => {
  for (const face of [0, 2, 3])
    for (const muzzle of [60, 100, 140])
      for (const t of [1, left(1)]) {
        const skull = cubSkull({ ...portraitStudies[0], face, muzzle }, true, t),
          name = `face ${face} muzzle ${muzzle} at ${t}`
        // Find the point of the snout that reaches furthest ahead.
        let tip = [0, 0, 0]
        for (let y = -0.5; y < 0.2; y += 0.01) {
          let x = -3
          while (x < 0 && skull.at(x, y, 0) > 0) x += 0.005
          if (x < tip[0]) tip = [x, y, 0]
        }
        assert.ok(skull.leather(tip) > 0.5, name + ' has its nose elsewhere')
        // The skull is only read this far ahead.
        assert.ok(-tip[0] < Math.max(skull.reach, skull.front) + 0.2, name + ' is cut off')
      }
})

test('nothing hangs from the jaw of a young dragon until it forms', () => {
  const materials = finishes()
  for (const body of [bodies[0], ...portraitStudies])
    for (const generation of [0, 1, 2]) {
      const d = { ...grown(body, generation), face: 0 }
      const { root } = dragon(d, materials, true)
      const bite = root.getObjectByName('Bite')
      assert.equal(meshes(bite).length > 0, generation > 1)
      assert.equal(posesOf(d).includes('roar'), generation > 1)
      dispose(root)
    }
})

// Watch every skin that is meshed while a dragon is built.
function skins(d, materials) {
  const { mesh, at } = Field.prototype
  const seen = []
  let early = 0
  Field.prototype.mesh = function (cell, ...rest) {
    const out = mesh.call(this, cell, ...rest)
    seen.push({ cell, cut: rest.length > 0, ...out })
    return out
  }
  Field.prototype.at = function (...p) {
    if (!this.blocks.size) early++
    return at.apply(this, p)
  }
  try {
    dispose(dragon(d, materials, true).root)
  } finally {
    Object.assign(Field.prototype, { mesh, at })
  }
  return { seen, early }
}

// Lips that ask for a jaw that is not there yet read it as far away, and the
// closed mouth of a young dragon shows its red lining.
test('no shape is measured before it is built', () => {
  const materials = finishes()
  for (const body of [bodies[0], ...portraitStudies])
    for (const generation of [0, 1, 2]) assert.equal(skins(grown(body, generation), materials).early, 0, `body ${body.body} level ${generation + 1}`)
})

// The head has a finer skin than the trunk. Wherever one of them ends, the other
// has to go on, or the dark inside shows through as specks.
test('head and trunk of a young dragon leave no gaps between them', () => {
  const materials = finishes()
  for (const body of [bodies[0], ...portraitStudies])
    for (const generation of [0, 1]) {
      const [head, trunk] = skins(grown(body, generation), materials).seen.filter((m) => m.cut)
      const open = ({ idx }) => {
        const edges = new Map()
        for (let i = 0; i < idx.length; i += 3)
          for (let k = 0; k < 3; k++) {
            const a = idx[i + k],
              b = idx[i + ((k + 1) % 3)],
              key = a < b ? a + '_' + b : b + '_' + a
            edges.set(key, (edges.get(key) ?? 0) + 1)
          }
        return new Set([...edges].filter(([, n]) => n === 1).flatMap(([key]) => key.split('_').map(Number)))
      }
      for (const [ends, other] of [
        [head, trunk],
        [trunk, head],
      ]) {
        const reach = Math.max(head.cell, trunk.cell) * 1.5,
          rim = open(other),
          near = new Map()
        const cell = (p) => p.map((x) => Math.floor(x / reach))
        for (let i = 0; i < other.pos.length / 3; i++) {
          if (rim.has(i)) continue
          const p = other.pos.slice(3 * i, 3 * i + 3),
            key = cell(p).join()
          if (!near.has(key)) near.set(key, [])
          near.get(key).push(p)
        }
        let loose = 0
        for (const i of open(ends)) {
          const p = ends.pos.slice(3 * i, 3 * i + 3),
            [x, y, z] = cell(p)
          let covered = false
          for (let n = 0; n < 27 && !covered; n++)
            covered = !!near.get([x + (n % 3) - 1, y + (((n / 3) | 0) % 3) - 1, z + ((n / 9) | 0) - 1].join())?.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < reach)
          if (!covered) loose++
        }
        assert.equal(loose, 0, `body ${body.body} level ${generation + 1}: ${ends === head ? 'head' : 'trunk'} ends in the open`)
      }
    }
})
