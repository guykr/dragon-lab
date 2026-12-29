import * as T from 'three'
import { allHairs, isHair, thicken, unsorted } from './groom.ts'
import type { Materials } from './mesh.ts'
import { replaying, worked } from './tape.ts'
import type { Tier } from './tiers.ts'

// Fewer triangles over the same vertices. Seen on a phone, a dragon does not need every
// bevel of every plate, and one list of corners can take the place of another between two
// frames, with nothing to build or compile. The shape itself never changes.

type List = ArrayLike<number>

// Feathers, locks and down are strips of three vertices a row, see `vane`. Leave out
// every other row where the strip hardly bends. The middle column has to stay, since a
// feather is highest along its shaft and its edges dip into the skin.
export function leanStrips(pos: List, uv: List, idx: List, sag = 0.002) {
  const out: number[] = [],
    // Mirrored wings wind the other way.
    flipped = idx[0] > idx[1],
    total = uv.length / 6
  const add = (a: number, b: number, c: number) => (flipped ? out.push(b, a, c) : out.push(a, b, c))
  const at = (row: number) => uv[row * 6 + 1],
    kind = (row: number) => Math.floor(at(row) / 2 + 0.0001)
  // A lock that follows a haunch would sink into it without the rows that bend it.
  const straight = (a: number, b: number) => {
    const spine = (row: number, k: number) => pos[(row * 3 + 1) * 3 + k],
      along = [0, 1, 2].map((k) => spine(b, k) - spine(a, k)),
      length = along.reduce((n, v) => n + v * v, 0) || 1
    for (let row = a + 1; row < b; row++) {
      const off = [0, 1, 2].map((k) => spine(row, k) - spine(a, k)),
        t = off.reduce((n, v, k) => n + v * along[k], 0) / length
      if (Math.hypot(...off.map((v, k) => v - t * along[k])) > sag) return false
    }
    return true
  }
  for (let first = 0, last = 0; first < total; first = ++last) {
    while (last + 1 < total && kind(last + 1) === kind(first) && at(last + 1) > at(last)) last++
    const down = kind(first) === 3
    // The narrow root hides under the row before it. Only down is as wide there.
    for (let a = last - first > 3 && !down ? first + 1 : first; a < last; ) {
      const far = last - a === 3 ? last : Math.min(last, a + 2),
        b = [far, a + 2].find((row) => row <= last && straight(a, row)) ?? a + 1,
        [p, q] = [a * 3, b * 3]
      // Every other strip ends in a point.
      if (b === last && !down) {
        add(p, p + 1, q + 1)
        add(p + 1, p + 2, q + 1)
      } else
        for (const k of [0, 1]) {
          add(p + k, p + k + 1, q + k)
          add(p + k + 1, q + k + 1, q + k)
        }
      a = b
    }
  }
  return out
}

// Collapse edges shorter than `reach`, the shortest first: the sides of the plates go and
// their tops stay. No vertex takes part twice in a round, so none strays far. Of two
// vertices the later one stays, since a plate lists its buried rim before its top. Lids, lips
// and nostrils cannot spare a vertex, so whatever is `fixed` keeps all of them.
export function leanSurface(pos: List, nor: List, idx: List, reach: number, fixed: (vertex: number) => boolean = () => false, rounds = 5) {
  let tris = Uint32Array.from(idx)
  const n = pos.length / 3,
    to = new Uint32Array(n),
    held = Uint8Array.from({ length: n }, (_, i) => Number(fixed(i))),
    busy = new Uint8Array(n)
  for (let round = 1; round <= rounds; round++) {
    const limit = ((reach * round) / rounds) ** 2
    for (let i = 0; i < n; i++) to[i] = i
    busy.set(held)
    for (let t = 0; t < tris.length; t += 3)
      for (let e = 0; e < 3; e++) {
        const a = tris[t + e],
          b = tris[t + ((e + 1) % 3)]
        if (busy[a] || busy[b]) continue
        const x = pos[a * 3] - pos[b * 3],
          y = pos[a * 3 + 1] - pos[b * 3 + 1],
          z = pos[a * 3 + 2] - pos[b * 3 + 2]
        if (x * x + y * y + z * z > limit) continue
        // The two sides of a thin edge have to stay apart.
        if (nor[a * 3] * nor[b * 3] + nor[a * 3 + 1] * nor[b * 3 + 1] + nor[a * 3 + 2] * nor[b * 3 + 2] < 0.2) continue
        busy[a] = busy[b] = 1
        to[Math.min(a, b)] = Math.max(a, b)
      }
    let k = 0
    for (let t = 0; t < tris.length; t += 3) {
      const a = to[tris[t]],
        b = to[tris[t + 1]],
        c = to[tris[t + 2]]
      if (a === b || b === c || a === c) continue
      tris[k++] = a
      tris[k++] = b
      tris[k++] = c
    }
    tris = tris.slice(0, k)
  }
  // A triangle that turned over would be lit from behind.
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t] * 3,
      b = tris[t + 1] * 3,
      c = tris[t + 2] * 3
    const ux = pos[b] - pos[a],
      uy = pos[b + 1] - pos[a + 1],
      uz = pos[b + 2] - pos[a + 2],
      vx = pos[c] - pos[a],
      vy = pos[c + 1] - pos[a + 1],
      vz = pos[c + 2] - pos[a + 2]
    const facing = (k: number) => nor[a + k] + nor[b + k] + nor[c + k]
    if ((uy * vz - uz * vy) * facing(0) + (uz * vx - ux * vz) * facing(1) + (ux * vy - uy * vx) * facing(2) < 0) {
      const swap = tris[t + 1]
      tris[t + 1] = tris[t + 2]
      tris[t + 2] = swap
    }
  }
  return tris
}

// With all of a dragon in view a phone has far fewer pixels than the dragon has triangles.
// So there is a third list that may stray from the shape by a fraction of a pixel, and a
// fourth for the shadow, whose edges are softer than that. Whoever builds hands in the tool
// that finds them, since only the worker carries it.
export type Simplify = (idx: Uint32Array, pos: Float32Array, looks: Float32Array, weights: number[], stray: number, rim: boolean) => Uint32Array
const stray = { far: 0.003, face: 0.0014, cast: 0.01 }
// What a vertex looks like, beside where it is, and how far a difference in it counts as a distance.
const weights = [0.012, 0.012, 0.012, 0.02, 0.02, 0.02, 0.008, 0.008, 0.02, 0.02, 0.02],
  // A face is read by its paint: the marks on its brow, the rims of its eyes.
  painted = weights.map((w, i) => (i > 2 && i < 6 ? 0.04 : w))
function looks({ normal, color, uv, skinIndex, skinWeight }: T.BufferGeometry['attributes']) {
  const size = weights.length,
    out = new Float32Array(normal.count * size)
  for (let i = 0; i < normal.count; i++) {
    const o = i * size
    for (let k = 0; k < 3; k++) {
      out[o + k] = normal.array[i * 3 + k]
      out[o + 3 + k] = color ? Math.sqrt(Math.max(0, color.array[i * 3 + k])) : 0
    }
    for (let k = 0; k < 2; k++) out[o + 6 + k] = uv ? uv.array[i * 2 + k] : 0
    // Vertices that follow the same bones have the same three numbers.
    if (skinIndex)
      for (let j = 0; j < 4; j++) {
        const w = skinWeight.array[i * 4 + j],
          bone = skinIndex.array[i * 4 + j]
        for (let k = 0; k < 3; k++) out[o + 8 + k] += w * ((bone * [0.618, 0.755, 0.57][k]) % 1)
      }
  }
  return out
}

// Every list of a geometry. The mesh draws with one of them, and may cast its shadow with another.
type Lists = { full: T.BufferAttribute; lean: T.BufferAttribute; far?: T.BufferAttribute; cast?: T.BufferAttribute; strips: boolean; solid: boolean }
const listsOf = (o: T.Object3D): Lists | undefined => (o instanceof T.Mesh ? o.geometry.userData.lists : undefined)

const shorter = (list: ArrayLike<number>, vertices: number) => (vertices < 65536 ? Uint16Array.from(list) : Uint32Array.from(list))
// The third and fourth bones are the head and the jaw.
const face =
  ({ skinIndex, skinWeight }: T.BufferGeometry['attributes']) =>
  (i: number) =>
    !!skinIndex && [2, 3].includes(skinIndex.getX(i)) && skinWeight.getX(i) > 0.9

// Work out shorter lists for everything a dragon has much of. The worker does it, and the
// page reads them from the tape.
export function thinned<M extends { root: T.Object3D; head: T.Object3D }>(model: M, materials: Materials): M {
  // Up close, horns, claws and crowns are few and live by their ridges.
  const solids: T.Material[] = [materials.crust, materials.slick],
    others: T.Material[] = [materials.claw, materials.sail]
  // Lids are cut to fit the eye.
  const lids = new Set<T.Object3D>()
  model.head.traverse((o) => lids.add(o))
  model.root.traverse((o) => {
    if (!(o instanceof T.Mesh) || isHair(o) || lids.has(o)) return
    const strips = o.material === materials.vane,
      solid = solids.includes(o.material),
      full = o.geometry.index
    if ((!strips && !solid && !others.includes(o.material)) || !full || full.count < 6000) return
    const { attributes } = o.geometry,
      { position, normal, uv } = attributes
    const list = worked(() => {
      if (replaying()) return
      const made = strips ? leanStrips(position.array, uv.array, full.array) : solid && leanSurface(position.array, normal.array, full.array, 0.03, face(attributes))
      return shorter(made || full.array, position.count)
    })
    if (list) o.geometry.userData.lists = { full, lean: new T.BufferAttribute(list, 1), strips, solid } satisfies Lists
  })
  return model
}
// The lists for a dragon seen from afar take a while to find, so they are worked out one mesh
// at a time once it can be shown. They need shapes of their own, since those go to the page.
export type Finer = Record<'far' | 'cast', Uint16Array | Uint32Array>
const thick = (root: T.Object3D) => {
  const found: [T.Mesh, Lists][] = []
  root.traverse((o) => {
    const lists = listsOf(o)
    if (lists) found.push([o as T.Mesh, lists])
  })
  return found
}
export function finer(root: T.Object3D, simplify: Simplify): Iterable<Finer> {
  root.updateMatrixWorld()
  const jobs = thick(root).map(([o, { full, lean, strips, solid }]) => ({
    ...{ strips, solid },
    shape: Object.fromEntries(Object.entries(o.geometry.attributes).map(([k, a]) => [k, (a as T.BufferAttribute).clone()])),
    index: Uint32Array.from((strips ? lean : full).array),
    // Distances are measured as the dragon stands there.
    scale: o.matrixWorld.getMaxScaleOnAxis(),
  }))
  return (function* () {
    for (const { shape, index, scale, strips, solid } of jobs) {
      const { count, array } = shape.position,
        look = looks(shape),
        head = solid && [0, 0.5, 1].every((at) => face(shape)(Math.floor((count - 1) * at)))
      const far = simplify(index, array as Float32Array, look, head ? painted : weights, (head ? stray.face : stray.far) / scale, !strips),
        cast = simplify(far, array as Float32Array, look, weights, stray.cast / scale, false)
      yield { far: shorter(far, count), cast: shorter(cast, count) }
    }
  })()
}
// Give a dragon what `finer` found. The meshes come in the same order.
export function refine(root: T.Object3D, found: Finer[]) {
  thick(root).forEach(([, lists], i) => {
    lists.far = new T.BufferAttribute(found[i].far, 1)
    lists.cast = new T.BufferAttribute(found[i].cast, 1)
  })
}
// The renderer only frees the list a geometry holds in the end. Hand it the other one too.
export function unthin(geometry: T.BufferGeometry) {
  const { lists } = geometry.userData as { lists?: Lists }
  if (!lists) return
  geometry.index = lists.full
  Object.assign(geometry.attributes, { spare: lists.lean, spareFar: lists.far ?? lists.lean, spareCast: lists.cast ?? lists.lean })
}

// Draw a dragon with the detail of a tier, `close` to its face or with all of its body.
export function wear(root: T.Object3D, tier: Tier, close = false) {
  root.traverse((o) => {
    if (isHair(o)) {
      o.userData.bare = !tier.hairs
      if (tier.hairs) thicken(o, tier.hairs, tier.leanHairs)
    }
    const lists = listsOf(o)
    if (!lists || !(o instanceof T.Mesh)) return
    const { geometry } = o,
      // Close to a face the skin would show between shorter strips, like flecks of dirt.
      near = tier.leanBody && !(close && lists.strips) ? lists.lean : lists.full,
      drawn = (!close && tier.far && lists.far) || near
    geometry.index = drawn
    // A shadow never shows a bevel, so it can do with less first.
    const cast = tier.leanShadow ? (lists.cast ?? lists.lean) : lists.full
    o.userData.cast = cast
    o.onBeforeShadow = () => (geometry.index = o.userData.cast)
    o.onAfterShadow = () => (geometry.index = drawn)
  })
}
// Give a dragon everything back for a still, and return what puts the live detail on again.
export function complete(root: T.Object3D) {
  const undo: (() => void)[] = []
  root.traverse((o) => {
    if (isHair(o)) {
      const { visible, geometry } = o,
        { start, count } = geometry.drawRange
      thicken(o, allHairs)
      const sort = unsorted(o)
      if (o.userData.bare) o.visible = true
      undo.push(() => {
        geometry.setDrawRange(start, count)
        o.visible = visible
        sort()
      })
    }
    const lists = listsOf(o)
    if (!lists || !(o instanceof T.Mesh)) return
    const { geometry } = o,
      { index } = geometry,
      { onBeforeShadow, onAfterShadow } = o
    geometry.index = lists.full
    o.onBeforeShadow = o.onAfterShadow = () => {}
    undo.push(() => {
      geometry.index = index
      Object.assign(o, { onBeforeShadow, onAfterShadow })
    })
  })
  return () => undo.forEach((step) => step())
}
