import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generate, hatchlings, mutations, traits, valid } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { finishes, dispose } from '../src/mesh.ts'
import { heads, plans } from '../src/adult/index.ts'
import { lynx } from '../src/adult/heads/lynx.ts'
import { wolf } from '../src/adult/heads/wolf.ts'
import { foxwolf, gryphwolf, guardian } from '../src/adult/heads/wolves.ts'
import { expression } from '../src/eyes.ts'
import { bodies, grown, meshes, sound } from './adults.js'
import { mine, once } from './parts.js'

test('every body carries every face, crown, wing, tail and mutation', () => {
  const materials = finishes()
  for (const body of mine(traits.body.keys()))
    for (let face = 0; face < traits.face.length; face++) {
      const i = body * 4 + face
      const d = {
        ...generate(9120 + i),
        body,
        face,
        crown: i % traits.crown.length,
        wings: i % traits.wings.length,
        tail: (i + body) % traits.tail.length,
        element: i % 5,
        echo: (i + 2) % 5,
        build: i % 3,
        size: i % 2 ? 60 : 140,
        mutation: mutations[i % 3],
        generation: 7,
      }
      assert.ok(valid(d))
      const { root, head, pose, accents } = dragon(d, materials, true)
      assert.ok(head.getObjectByName('Jaw') && head.getObjectByName('Eyelids'))
      assert.ok(accents.some((a) => a.name === 'Element body'))
      if (d.wings !== traits.wings.indexOf('None')) assert.ok(accents.some((a) => a.name === 'Element wing'))
      for (const { geometry } of accents) {
        const { position, spark, opening } = geometry.attributes
        for (const attribute of [position, spark, opening]) {
          assert.equal(attribute.count, position.count)
          assert.ok(attribute.array.every(Number.isFinite))
        }
      }
      pose(1.24)
      sound(root, 160000)
      dispose(root)
    }
})

once('Wolfkin keep a fur ruff and tail on every face, and scales in between', () => {
  const materials = finishes()
  for (let face = 0; face < traits.face.length; face++)
    for (const generation of [2, 7]) {
      const d = { ...hatchlings[0], face, generation, mutation: generation > 2 ? 'Twin tails' : undefined }
      const { root } = dragon(d, materials, true)
      const fur = new Set()
      let ruff = 0,
        hide = 0
      for (const mesh of meshes(root)) {
        const { uv, skinIndex, skinWeight } = mesh.geometry.attributes
        if (mesh.material === materials.crust) hide += uv.count
        if (mesh.material !== materials.vane || !skinIndex) continue
        for (let i = 0; i < uv.count; i++)
          if (uv.getY(i) >= 4)
            for (let k = 0; k < 4; k++) {
              const bone = skinIndex.getComponent(i, k),
                weight = skinWeight.getComponent(i, k)
              if (weight > 0.5) fur.add(bone)
              // Only the neck shares its weight with the head, bone 2.
              if (bone === 2 && weight > 0.1 && weight < 0.95) ruff++
            }
      }
      assert.ok(ruff > 1000, `face ${face} level ${generation + 1} ruff ${ruff}`)
      // Bones 5 and 8 are the middle of each tail.
      for (const bone of generation > 2 ? [5, 8] : [5]) assert.ok(fur.has(bone), `face ${face} level ${generation + 1} bone ${bone}`)
      assert.ok(hide > 10000, `face ${face} level ${generation + 1} hide ${hide}`)
      sound(root, 160000)
      dispose(root)
    }
})

once('the Lynx face is a wolf on Wolfkin and a dragon on every other body', () => {
  assert.equal(traits.face[2], 'Lynx')
  assert.equal(heads[2], lynx)
  const materials = finishes()
  plans.forEach((plan, body) => {
    const own = plan.heads?.[2]
    assert.equal(own ?? heads[2], traits.body[body] === 'Wolfkin' ? wolf : lynx, traits.body[body])
  })
  const wolfkin = { ...hatchlings[0], face: 2, generation: 7 }
  for (const body of [wolfkin.body, 0, 3]) {
    const { root } = dragon({ ...wolfkin, body }, materials, true)
    assert.ok(root.getObjectByName('Jaw') && root.getObjectByName('Bite'))
    sound(root, 160000)
    dispose(root)
  }
})

once('Wolfkin wears every other face as a wolf too, and no other body does', () => {
  const own = { 0: foxwolf, 1: gryphwolf, 3: guardian }
  plans.forEach((plan, body) => {
    for (const face of [0, 1, 3])
      assert.equal(plan.heads?.[face], traits.body[body] === 'Wolfkin' ? own[face] : undefined, traits.body[body])
  })
})

once('young eyelids meet in a blink and part again', () => {
  const materials = finishes()
  for (const [body, face, generation] of [[10, 0, 1], [0, 2, 2], [12, 3, 3], [10, 2, 7]]) {
    const d = { ...grown(bodies[body], generation), face }
    const { root, pose } = dragon(d, materials, true)
    const lids = root.getObjectByName('Eyelids').geometry.attributes.position
    const mood = expression(d)
    let shut = 0
    for (let t = 0; t < 6; t += 0.01) if (mood(t).closed > mood(shut).closed) shut = t
    // The rims of the upper and lower lid, in the middle of the first eye.
    const strip = lids.count / 4
    const columns = generation < 7 ? 45 : 17,
      middle = ((columns - 1) / 2) * (strip / columns)
    const gap = () => lids.getY(middle) - lids.getY(strip + middle)
    pose(0)
    const open = gap()
    pose(shut)
    assert.ok(open > 0.1 && gap() < 0.12 * open, `body ${body} level ${generation + 1} open ${open} shut ${gap()}`)
    pose(0)
    assert.equal(gap(), open)
    dispose(root)
  }
})

once('Ironback keep their golden nose horn on every face', () => {
  const materials = finishes()
  // Horn with much more red than blue, counted against the same head on a Drake.
  const gold = (d) => {
    const { root } = dragon(d, materials, true)
    let n = 0
    for (const { geometry, material } of meshes(root)) {
      const { color } = geometry.attributes
      if (material !== materials.claw || !color) continue
      for (let i = 0; i < color.count; i++) if (color.getX(i) > 4 * color.getZ(i)) n++
    }
    dispose(root)
    return n
  }
  const ironback = { ...grown(hatchlings[0], 9), body: 3, crown: 1, element: 2, echo: 2, mutation: undefined }
  for (let face = 0; face < traits.face.length; face++)
    for (const generation of [1, 7]) {
      const d = { ...ironback, face, generation }
      const extra = gold(d) - gold({ ...d, body: 0 })
      assert.ok(extra > 40, `face ${face} level ${generation + 1} gold ${extra}`)
    }
})

once('the twin of a coiled tail moves with its own bones', () => {
  const materials = finishes()
  for (const body of [2, 4, 9]) {
    const { root } = dragon({ ...grown(bodies[body], 9), mutation: 'Twin tails' }, materials, true)
    const used = new Set()
    for (const mesh of meshes(root)) {
      const index = mesh.geometry.attributes.skinIndex,
        weight = mesh.geometry.attributes.skinWeight
      if (!index) continue
      for (let i = 0; i < index.array.length; i++) if (weight.array[i] > 0.5) used.add(index.array[i])
    }
    for (const bone of [6, 9]) assert.ok(used.has(bone), 'body ' + body + ' bone ' + bone)
    dispose(root)
  }
})
