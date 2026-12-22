import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  portraitStudies,
  hatchlings,
  specimens,
  mutations,
  starters,
  generate,
  valid,
  traits,
} from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { finishes, dispose } from '../src/mesh.ts'
import { anatomy } from '../src/anatomy.ts'
import { adultJaw } from '../src/mature.ts'
import { Part } from '../src/mesh.ts'
import {
  Box3,
  Group,
  Mesh,
  PlaneGeometry,
  Float32BufferAttribute,
  OrthographicCamera,
  Vector2,
  Vector3,
} from 'three'
import { shadeCreases } from '../src/occlusion.ts'

test('seeded generation is stable and covers every trait family', () => {
  const rows = Array.from({ length: 700 }, (_, i) => generate(i * 1291))
  assert.ok(rows.every(valid))
  assert.ok(starters.every(valid))
  assert.deepEqual(generate(0), generate(0))
  assert.deepEqual(generate(162666), rows[126])
  for (const [k, opts] of Object.entries(traits))
    assert.equal(new Set(rows.map((d) => d[k])).size, opts.length)
  assert.ok(!valid({ ...rows[0], face: 4 }))
})
test('starter and extreme forms stay finite and within the stage budget', () => {
  const materials = finishes()
  const variants = []
  for (let i = 0; i < 36; i++) {
    const k = i % 2 ? 140 : 60
    variants.push({
      ...generate(i * 25189),
      body: Math.floor(i / 6) % 3,
      crown: i % 6,
      wings: (i + 1) % 6,
      face: i % 4,
      tail: (i + 3) % 6,
      span: k,
      size: k,
      horns: 200 - k,
    })
  }
  for (const dna of [...starters, ...hatchlings, ...specimens, ...variants]) {
    const { root, pose } = dragon(dna, materials)
    pose(2.2)
    let calls = 0,
      faces = 0
    root.traverse((mesh) => {
      if (!mesh.isMesh) return
      const g = mesh.geometry
      for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite))
      assert.equal(g.attributes.position.count, g.attributes.color.count)
      assert.ok(g.index.array.every((i) => i < g.attributes.position.count))
      calls++
      faces += g.index.count / 3
    })
    const box = new Box3().setFromObject(root, true)
    assert.ok(box.min.y > -0.6 && box.max.y < 8)
    const triangleBudget = dna.body >= 10 ? 400000 : 200000
    assert.ok(
      calls < 28 && faces < triangleBudget,
      `${traits.body[dna.body]} uses ${calls} calls and ${faces} triangles`,
    )
    dispose(root)
  }
})

test('each hatchling uses a lighter mesh in the gallery', () => {
  const materials = finishes()
  for (const dna of hatchlings) {
    const count = (preview) => {
      const { root } = dragon(dna, materials, preview)
      let tris = 0
      root.traverse((mesh) => {
        if (mesh.isMesh) tris += mesh.geometry.index.count / 3
      })
      dispose(root)
      return tris
    }
    assert.ok(count(true) < count(false), traits.body[dna.body])
  }
})

test('rare meshes stay finite on every atlas body, with growth on the actual model', () => {
  const materials = finishes()
  for (const [i, d] of [...hatchlings, ...specimens].entries()) {
    let prior = 0
    for (const generation of [0, 1, 2, 3, 9]) {
      const dna = {
        ...d,
        generation,
        mutation: generation >= 3 ? mutations[(i + generation) % 3] : undefined,
      }
      const { root, pose } = dragon(dna, materials, true)
      assert.ok(root.scale.x > prior)
      prior = root.scale.x
      pose(1.4)
      const box = new Box3().setFromObject(root, true)
      assert.ok([...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite))
      dispose(root)
    }
  }
})

test('all body plans extend their spines and change skull proportions before world scaling', () => {
  const materials = finishes()
  for (const d of [...hatchlings, ...specimens, ...starters.slice(0, 3)]) {
    const { root, c } = dragon(d, materials, true)
    dispose(root)
    const sample = (generation) => {
      const body = new Part()
      const plan = anatomy({ ...d, generation }, body, c, true)
      const length = plan.spine.reduce(
        (sum, joint, i) =>
          i === 0 ? 0 : sum + Math.hypot(...joint.map((x, k) => x - plan.spine[i - 1][k])),
        0,
      )
      dispose(body.finish(materials))
      dispose(plan.claws.finish(materials))
      return { length, x: plan.hx, ratio: plan.headSize / length }
    }
    const baby = sample(0),
      juvenile = sample(3),
      adult = sample(7)
    assert.ok(adult.x < juvenile.x && juvenile.x < baby.x, traits.body[d.body])
    assert.ok(adult.length > baby.length, traits.body[d.body])
    assert.ok(adult.ratio < baby.ratio, traits.body[d.body])
  }
})

test('eyelids sweep across stationary corneas and reset after a glance', () => {
  const materials = finishes()
  for (const d of hatchlings) {
    const { root, head, pose } = dragon(d, materials, true)
    const lid = head.getObjectByName('Eyelids').geometry.attributes.position
    const eye = head.children.find((o) => o.material === materials.cornea).geometry.attributes
    const original = lid.array.slice(),
      lens = eye.position.array.slice(),
      look = eye.look.array.slice()
    pose(1.38)
    assert.notDeepEqual(look, eye.look.array)
    pose(2.21)
    // Each eye uses interleaved upper and lower strips. Check both sides
    // at the center of the closed lid, including single-sided materials.
    const normals = head.getObjectByName('Eyelids').geometry.attributes.normal
    const strip = 9
    const cols = lid.count / (4 * strip)
    for (const side of [-1, 1]) {
      const middle = ((side === 1 ? cols : 0) + Math.floor(cols / 2)) * 2 * strip
      for (const index of [middle + 3, middle + strip + 3]) {
        assert.ok(side * normals.getZ(index) - normals.getX(index) > 0.5, 'lid should face out')
      }
    }
    assert.notDeepEqual(original, lid.array)
    assert.ok(lid.array.every(Number.isFinite))
    assert.deepEqual(lens, eye.position.array)
    pose(0)
    assert.deepEqual(original, lid.array)
    assert.deepEqual(look, eye.look.array)
    dispose(root)
  }
})

test('adult studies keep level one DNA and support every inherited face at both render resolutions', () => {
  const materials = finishes()
  for (const study of portraitStudies) {
    assert.ok(valid(study))
    assert.equal(study.generation, undefined)
    const young = dragon(study, materials, true)
    assert.ok(
      !young.head.children.some(
        (child) => child.material === materials.armor || child.material === materials.faceArmor,
      ),
    )
    assert.equal(young.accents.length, 0)
    dispose(young.root)
    for (let face = 0; face < 4; face++)
      for (const preview of [false, true]) {
        const { root, head, pose, accents } = dragon(
          // A crossed tail keeps every study on the modular model.
          { ...study, tail: 1, face, generation: 7 },
          materials,
          preview,
        )
        const shell = head.children.find((child) => child.material === materials.faceArmor)
        assert.ok(shell)
        const bite = head.getObjectByName('Bite')
        assert.equal(bite.children[0].material, face === 1 ? materials.bill : materials.faceArmor)
        assert.equal(
          accents.some((a) => a.name === 'Element jaw'),
          study.element === 1 && face !== 1,
        )
        assert.ok(accents.some((a) => a.name === 'Element body'))
        for (const cloud of accents) {
          assert.ok(cloud.parent)
          const { position, spark, opening } = cloud.geometry.attributes
          assert.ok(position.count > 0)
          for (const attribute of [position, spark, opening]) {
            assert.equal(attribute.count, position.count)
            assert.ok(attribute.array.every(Number.isFinite))
          }
        }
        const lens = head.children.find((child) => child.material === materials.cornea)
        const original = lens.geometry.attributes.position.array.slice()
        pose(2.21)
        assert.deepEqual(lens.geometry.attributes.position.array, original)
        head.traverse((part) => {
          if (!part.isMesh) return
          for (const attr of Object.values(part.geometry.attributes))
            assert.ok(attr.array.every(Number.isFinite))
        })
        dispose(root)
      }
  }
})

test('adult jaws, nostrils and brows move independently and return to rest', () => {
  const materials = finishes()
  const proportions = []
  for (const face of [0, 1, 2, 3]) {
    const d = { ...portraitStudies[1], tail: 1, face, generation: 7 }
    const { root, head, pose } = dragon(d, materials)
    const groups = ['Bite', 'Nostrils', 'Left brow', 'Right brow'].map((name) =>
      head.getObjectByName(name),
    )
    const weights = () => groups.map((group) => group.children[0].morphTargetInfluences[0])
    for (const group of groups) {
      assert.ok(group.children.length)
      for (const mesh of group.children) {
        const g = mesh.geometry
        assert.ok(g.morphTargetsRelative)
        const delta = g.morphAttributes.position[0]
        assert.equal(delta.count, g.attributes.position.count)
        assert.ok(delta.array.every(Number.isFinite))
        assert.ok(delta.array.some((v) => v !== 0))
      }
    }
    const { normal, position: jaw } = groups[0].children[0].geometry.attributes
    // The first vertex on each side of the muzzle is on its dorsal ridge.
    assert.ok(normal.getY(0) > 0)
    assert.ok(normal.getY(jaw.count / 2) > 0)
    let length = 0,
      breadth = 0
    for (let i = 0; i < jaw.count; i++) {
      length = Math.max(length, -jaw.getX(i))
      if (jaw.getX(i) < -1.21) breadth = Math.max(breadth, Math.abs(jaw.getZ(i)))
    }
    // All four inherited jaws should taper visibly over the last tenth of
    // their length, even when the animal has a heavy cheek and broad bite.
    let tip = 0
    for (let i = 0; i < jaw.count; i++) {
      if (-jaw.getX(i) > length * 0.9) tip = Math.max(tip, Math.abs(jaw.getZ(i)))
    }
    assert.ok(tip < breadth * 0.68, 'adult muzzle taper for face ' + face)
    const lens = head.children.find((child) => child.material === materials.cornea)
    const bounds = new Box3().setFromBufferAttribute(lens.geometry.attributes.position)
    assert.ok((bounds.max.y - bounds.min.y) / length < 0.15, 'adult eye height for face ' + face)
    proportions.push({ length: length * head.scale.x, breadth: breadth * head.scale.z })
    // Preserve the center gap between the wet edges as the outer eye
    // folds change. Each upper and lower strip has nine vertices.
    const lid = head.getObjectByName('Eyelids').geometry.attributes.position
    const strip = 9
    const center = Math.floor(lid.count / (8 * strip)) * 2 * strip
    const aperture = lid.getY(center) - lid.getY(center + strip)
    const expected = [0.148482, 0.11628, 0.15064, 0.143226][face]
    assert.ok(Math.abs(aperture - expected) < 0.0001, 'adult lid opening for face ' + face)
    // The cheek contracts away from the midline on both sides. The
    // forward tip of the beak or nose has no sideways movement.
    const motion = groups[0].children[0].geometry.morphAttributes.position[0]
    const sides = new Set()
    for (let i = 0; i < jaw.count; i++) {
      if (Math.abs(motion.getZ(i)) > 0.009) sides.add(Math.sign(jaw.getZ(i)))
      if (-jaw.getX(i) > 0.9 * length) assert.equal(Math.abs(motion.getZ(i)), 0)
    }
    assert.equal(sides.size, 2)
    const neutral = weights()
    pose(0.78)
    assert.ok(weights()[1] > weights()[0])
    pose(1.36)
    const active = weights()
    assert.ok(active[0] > neutral[0])
    assert.notEqual(active[2], active[3])
    pose(0)
    assert.deepEqual(weights(), neutral)
    pose(1.36)
    assert.deepEqual(weights(), active)
    dispose(root)
  }
  const [classic, bill, broad, eastern] = proportions
  assert.ok(broad.breadth > classic.breadth * 1.2)
  assert.ok(bill.length < broad.length)
  assert.ok(classic.length > broad.length)
  assert.ok(eastern.length > classic.length)
})

test('nasal plates face out and stay on their own side of the ridge', () => {
  const materials = finishes()
  const study = portraitStudies[0]
  const young = dragon(study, materials, true)
  for (const face of [0, 2, 3]) {
    const jaw = new Part(),
      bridge = new Part()
    adultJaw(jaw, bridge, { ...study, face, generation: 7 }, young.c, 1.35, false)
    const plates = bridge.batches.get('armor').slice(0, 2)
    for (const [i, geometry] of plates.entries()) {
      const { position, normal } = geometry.attributes
      const side = i === 0 ? -1 : 1
      let outward = 0
      for (let j = 0; j < position.count; j++) {
        assert.ok(position.getZ(j) * side > 0)
        outward += normal.getY(j) + side * normal.getZ(j)
      }
      assert.ok(outward > position.count * 0.5)
    }
    dispose(bridge.finish(materials))
    dispose(jaw.finish(materials))
  }
  dispose(young.root)
})

test('growing bills retain a smooth hook and never sprout bridge plates', () => {
  const materials = finishes()
  const study = portraitStudies[2]
  const young = dragon(study, materials, true)
  for (const generation of [2, 4, 7, 12]) {
    const jaw = new Part(),
      bridge = new Part()
    const { shell } = adultJaw(jaw, bridge, { ...study, generation }, young.c, 1, true)
    assert.equal(shell.length, 2)
    assert.deepEqual(jaw.batches.get('bill'), shell)
    assert.equal(jaw.batches.has('armor'), false)
    assert.equal(bridge.batches.size, 0)
    dispose(jaw.finish(materials))
  }
  dispose(young.root)
})

test('nearby layers shade the surface below while hidden and emissive effects stay out of the bake', () => {
  const materials = finishes()
  const root = new Group()
  function sheet(z, material = materials.satin) {
    const geometry = new PlaneGeometry(1, 1, 32, 32)
    geometry.setAttribute('color', new Float32BufferAttribute(new Float32Array(33 * 33 * 3).fill(1), 3))
    const mesh = new Mesh(geometry, material)
    mesh.position.z = z
    root.add(mesh)
    return mesh
  }
  const under = sheet(0),
    over = sheet(0.09),
    glow = sheet(0.18, materials.light)
  sheet(0.19).visible = false
  shadeCreases(root)
  const center = (mesh) => mesh.geometry.attributes.color.getX(544)
  assert.ok(center(under) < center(over) - 0.1)
  assert.equal(center(glow), 1)
  // The top layer receives some self-shading from the volume filter.
  // Compare against the same pair with neither extra layer present.
  const control = new Group()
  const base = sheet(0),
    top = sheet(0.09)
  control.add(base, top)
  shadeCreases(control)
  assert.deepEqual(over.geometry.attributes.color.array, top.geometry.attributes.color.array)
  assert.deepEqual(under.geometry.attributes.color.array, base.geometry.attributes.color.array)
  dispose(control)
  dispose(root)
})
test('bat membranes keep their vein coordinates and fur combines locks with separate strands', () => {
  const materials = finishes()
  const { root } = dragon(hatchlings[0], materials)
  let wings = 0,
    hairs = 0
  root.traverseVisible((m) => {
    if (!m.isMesh) return
    if (m.material === materials.web) {
      assert.equal(m.geometry.attributes.uv.count, m.geometry.attributes.position.count)
      wings++
    }
    if (m.material === materials.pelt) {
      const uv = m.geometry.attributes.uv
      for (let i = 0; i < uv.count; i++) if (uv.getX(i) > 1) hairs++
    }
  })
  assert.equal(wings, 2)
  assert.ok(hairs > 0)
  dispose(root)
})

test('starter bodies plant a separate sole at each foot through growth', () => {
  const materials = finishes()
  for (const d of hatchlings) {
    const { root, c } = dragon(d, materials, true)
    dispose(root)
    for (const generation of [0, 3, 7]) {
      const body = new Part()
      const plan = anatomy({ ...d, generation }, body, c, false)
      const positions = body.batches.get('hide')[0].attributes.position
      const pads = new Map()
      for (let i = 0; i < positions.count; i++) {
        const y = positions.getY(i)
        assert.ok(y >= 0)
        if (y > 0.01) continue
        const x = positions.getX(i),
          z = positions.getZ(i)
        const foot = (d.body === 11 ? 'hind' : x < 0 ? 'front' : 'hind') + Math.sign(z)
        pads.set(foot, (pads.get(foot) ?? 0) + 1)
      }
      const label = traits.body[d.body] + ' level ' + (generation + 1)
      assert.equal(pads.size, d.body === 11 ? 2 : 4, label)
      for (const [foot, count] of pads) assert.ok(count > 10, label + ' ' + foot)
      dispose(body.finish(materials))
      dispose(plan.claws.finish(materials))
    }
  }
})

test('both folded ears survive batching the cub skull with its nap', () => {
  const materials = finishes()
  const { root, head } = dragon(hatchlings[0], materials)
  const skull = head.children.find((m) => m.material === materials.nap && m.name !== 'Eyelids')
  const p = skull.geometry.attributes.position
  const ears = new Set()
  for (let i = 0; i < p.count; i++) {
    if (p.getX(i) > 0.7 && p.getY(i) > 0.37 && Math.abs(p.getZ(i)) > 1.17)
      ears.add(Math.sign(p.getZ(i)))
  }
  assert.deepEqual(ears, new Set([-1, 1]))
  dispose(root)
})

test('the swimmer keeps both pearl crest tips in the combined skull mesh', () => {
  const materials = finishes()
  const { root, head } = dragon(hatchlings[1], materials)
  const skull = head.children.find((m) => m.material === materials.pearl && m.name !== 'Eyelids')
  const p = skull.geometry.attributes.position
  const tips = new Set()
  for (let i = 0; i < p.count; i++) {
    if (p.getX(i) > 0.65 && p.getY(i) > 0.78 && Math.abs(p.getZ(i)) > 0.68)
      tips.add(Math.sign(p.getZ(i)))
  }
  assert.deepEqual(tips, new Set([-1, 1]))
  dispose(root)
})

test('a flight feather curves away from its shaft and tapers to both ends', () => {
  const part = new Part()
  const materials = finishes()
  part.blade([0, 0, 0], [1, 0, 0], 0.17, materials.satin.color, [0, 0, 1], [0, 0, 0], 0.27, 'plume')
  const { position, uv } = part.batches.get('plume')[0].attributes
  const rows = new Map()
  for (let i = 0; i < position.count; i++) {
    const t = uv.getY(i)
    if (!rows.has(t)) rows.set(t, [])
    rows.get(t).push(i)
  }
  const widths = []
  for (const row of rows.values()) {
    const left = row[0],
      right = row.at(-1),
      shaft = row.find((i) => Math.abs(uv.getX(i)) < 1e-5)
    assert.equal(uv.getX(left), -1)
    assert.equal(uv.getX(right), 1)
    assert.ok(position.getZ(shaft) > (position.getZ(left) + position.getZ(right)) * 0.5)
    widths.push(position.getY(right) - position.getY(left))
  }
  assert.ok(Math.max(...widths) > 0.25)
  assert.ok(widths[0] < 0.01 && widths.at(-1) < 0.01)
  dispose(part.finish(materials))
})

test('cursor gaze follows the camera, respects eye limits and yields to idle and still poses', () => {
  const materials = finishes()
  const camera = new OrthographicCamera(-3, 3, 2, -2, 0.1, 60)
  for (const dna of [
    hatchlings[0],
    { ...portraitStudies[0], generation: 7 },
    { ...portraitStudies[1], generation: 7 },
  ]) {
    const { root, head, pose } = dragon(dna, materials, true)
    const eye = head.children.find((m) => m.material === materials.cornea).geometry.attributes.look
    const gaze = () => [eye.getX(0), eye.getX(eye.count / 2), eye.getY(0)]
    const rest = gaze()
    const center = head.getWorldPosition(new Vector3())
    const aim = (pointer, frames = 45) => {
      for (let i = 0; i < frames; i++) pose(0, { camera, pointer, dt: 1 / 60 })
      return gaze()
    }
    for (const side of [-1, 1]) {
      camera.position.copy(head.localToWorld(new Vector3(-7, 0, 5 * side)))
      camera.lookAt(center)
      const left = aim(new Vector2(-1, 0.9)),
        right = aim(new Vector2(1, -0.9))
      assert.ok(left[0] > right[0] + 0.35 && left[1] < right[1] - 0.35)
      assert.ok(left[2] > right[2] + 0.1)
      assert.equal(eye.getY(0), eye.getY(eye.count / 2))
      for (const [x1, x2, y] of [left, right]) {
        assert.ok(Math.abs(x1) < 0.52 && Math.abs(x2) < 0.52 && Math.abs(y) < 0.34)
      }
      assert.notDeepEqual(aim(null, 1), rest)
      assert.deepEqual(aim(null, 60), rest)
    }
    camera.position.copy(head.localToWorld(new Vector3(10, 0, 0)))
    camera.lookAt(center)
    assert.deepEqual(aim(new Vector2(0.9, 0.2)), rest)
    camera.position.copy(head.localToWorld(new Vector3(-10, 0, 0)))
    camera.lookAt(center)
    assert.notDeepEqual(aim(new Vector2(0.9, 0.2)), rest)
    pose(0)
    assert.deepEqual(gaze(), rest)
    dispose(root)
  }
})

test('head turns trail glances, respect reach and settle back to the same resting joint', () => {
  const materials = finishes()
  const camera = new OrthographicCamera(-3, 3, 2, -2, 0.1, 60)
  const tilts = []
  for (const dna of hatchlings) {
    const { root, head, pose } = dragon(dna, materials, true)
    const rest = head.quaternion.clone(),
      position = head.position.clone()
    const center = head.getWorldPosition(new Vector3())
    camera.position.copy(head.localToWorld(new Vector3(-10, 0, 0)))
    camera.lookAt(center)
    const track = (pointer, frames) => {
      for (let i = 0; i < frames; i++) pose(0, { camera, pointer, dt: 1 / 60 })
      return rest.clone().invert().multiply(head.quaternion)
    }
    const right = new Vector2(1, 0)
    assert.ok(Math.abs(track(new Vector2(0.05, 0), 40).y) < 0.001)
    const first = track(right, 1)
    const held = track(right, 44)
    assert.ok(held.y > 0.14 && held.y < 0.3 && Math.abs(first.y) < 0.02)
    tilts.push(Math.abs(held.x))
    assert.ok(track(new Vector2(-1, 0), 45).y < -0.14)
    assert.ok(track(new Vector2(0, 1), 45).z < -0.07)
    assert.ok(track(null, 1).z < -0.06)
    track(null, 100)
    assert.ok(head.quaternion.equals(rest) && head.position.equals(position))
    track(right, 45)
    pose(0)
    assert.ok(head.quaternion.equals(rest) && head.position.equals(position))
    camera.position.copy(head.localToWorld(new Vector3(10, 0, 0)))
    camera.lookAt(center)
    track(right, 45)
    assert.ok(head.quaternion.equals(rest))
    dispose(root)
  }
  assert.ok(Math.max(...tilts) - Math.min(...tilts) > 0.04)
})
