import * as T from 'three'
import { maturity, weaned, type DNA } from '../dna.ts'
import { gaitOf, pace } from '../gait.ts'
import type { dragon } from '../dragon.ts'
import { stillness, type Motion } from '../gestures.ts'
import { dispose, solid } from '../mesh.ts'
import type { Corner } from './duel.ts'
import { flies, nimble, stage, vigor } from './repertoire.ts'

// Where a dragon is and what it does at one moment. Distances run from its own corner:
// `ahead` toward the foe, `aside` toward the viewer, `turn` further around to the left and
// `roll` over onto its side, with the belly to the viewer. `pitch` is a somersault around the
// middle of the body, forward when positive. `share` is how much of its size is
// left while it turns into its card, and `up` how far that lifts it.
export type Stance = { ahead: number; aside: number; turn: number; roll?: number; pitch?: number; share?: number; up?: number; motion: Motion; hidden?: boolean }
export const standing = (): Stance => ({ ahead: 0, aside: 0, turn: 0, motion: stillness() })

type Model = ReturnType<typeof dragon>
type Spot = { mesh: T.Mesh; i: number }
// How far a body reaches forward at each height, in slices as tall as `slice`.
type Outline = Float64Array
const slice = 0.16,
  slices = 60

// One dragon in the arena. Nobody knows what it inherited, so whatever a fight needs to
// know about its size is measured on the finished skin.
// `size` shrinks a pair that is too large for the ring, both by the same share.
export function fighter(d: DNA, model: Model, corner: Corner, size = 1) {
  const place = new T.Group(),
    { root } = model
  place.scale.setScalar(size)
  place.add(root)
  // Dragons are sculpted facing left, so the one on the left turns around.
  const way = corner ? -1 : 1,
    facing = corner ? 0 : Math.PI
  let home = 0
  const at = new T.Vector3()
  const skins: T.Mesh[] = []
  root.traverse((o) => {
    if (solid(o) && !(o.parent && o.parent.name === 'Turning')) skins.push(o)
  })
  // Every few vertices, in the space of the arena.
  function sweep(visit: (p: T.Vector3, mesh: T.Mesh, i: number) => void, stride = 23) {
    place.updateMatrixWorld(true)
    for (const mesh of skins) {
      const { count } = mesh.geometry.attributes.position
      for (let i = 0; i < count; i += stride) visit(mesh.getVertexPosition(i, at).applyMatrix4(mesh.matrixWorld), mesh, i)
    }
  }
  const on = ({ mesh, i }: Spot, to: T.Vector3) => mesh.getVertexPosition(i, to).applyMatrix4(mesh.matrixWorld)

  model.pose(0)
  const box = new T.Box3()
  // The body without its wings, which reach high above and far to the side.
  const trunk = new T.Box3(),
    feathered = new Set<T.Object3D>()
  for (const wing of model.wings) wing.traverse((o) => feathered.add(o))
  let snout: Spot | undefined,
    crest: Spot | undefined,
    tip: Spot | undefined,
    chest: Spot | undefined
  {
    let front = Infinity,
      top = -Infinity,
      back = Infinity,
      near = Infinity
    const end = new T.Vector3(...model.tip),
      face = new T.Vector3()
    place.updateMatrixWorld(true)
    model.torso.localToWorld(end)
    face.set(...((model.portrait?.at ?? [-0.3, 0, 0]) as [number, number, number])).applyMatrix4(model.head.matrixWorld)
    const span = model.head.getWorldScale(new T.Vector3()).z
    sweep((p, mesh, i) => {
      box.expandByPoint(p)
      if (!feathered.has(mesh)) trunk.expandByPoint(p)
      if (!(mesh instanceof T.SkinnedMesh)) return
      // The tip of the nose, a little below the eyes.
      if (Math.abs(p.z) < 0.35 * span && p.y < face.y && p.x < front && p.distanceTo(face) < 2.2 * span) {
        front = p.x
        snout = { mesh, i }
      }
      if (p.distanceTo(face) < 1.6 * span && p.y > top) {
        top = p.y
        crest = { mesh, i }
      }
      const far = p.distanceTo(end)
      if (far < back) {
        back = far
        tip = { mesh, i }
      }
      const heart = Math.hypot(p.y - 0.5 * face.y, p.z) + 0.5 * Math.abs(p.x - face.x)
      if (heart < near) {
        near = heart
        chest = { mesh, i }
      }
    }, 5)
  }
  // Someone always has a nose, but a strange face should not stop a fight.
  const some: Spot = { mesh: skins[0], i: 0 }
  const tall = trunk.max.y,
    long = trunk.max.x - trunk.min.x,
    front = -trunk.min.x
  const { height } = model.legs.stand,
    scale = root.scale.x * size
  const kind = gaitOf(d)
  // The size of the face, for a camera that comes close.
  const skull = (() => {
    const a = model.head.getWorldPosition(new T.Vector3())
    return Math.max(on(snout ?? some, new T.Vector3()).distanceTo(a), 0.85 * on(crest ?? some, new T.Vector3()).distanceTo(a))
  })()
  let air = 0

  // How far it has to rise to lie on the ground instead of in it, for a few angles.
  let rises: number[] = []
  const steps = 6
  function rise(roll: number) {
    if (!rises.length) return 0
    const k = Math.min(steps, Math.abs(roll) / 0.25),
      i = Math.min(steps - 1, Math.floor(k))
    return rises[i] + (rises[i + 1] - rises[i]) * (k - i)
  }
  place.rotation.order = 'YXZ'
  const middle = new T.Vector3((long - 2 * front) / 2, 0.5 * tall, 0),
    before = new T.Vector3()
  function put({ ahead, aside, turn, roll = 0, pitch = 0, share = 1, up = 0, motion, hidden }: Stance, t: number) {
    air = motion.lift * scale
    place.scale.setScalar(size * share)
    place.position.set(home + way * ahead, (roll ? rise(roll) : 0) * share + up, aside)
    place.rotation.set(corner ? -roll : roll, facing + turn, 0)
    if (pitch) {
      // The height of a jump turns with the body, so the middle has to be found up there.
      middle.y = air + 0.5 * tall
      before.copy(middle).applyEuler(place.rotation)
      place.rotation.z = pitch
      place.position.add(before).sub(at.copy(middle).applyEuler(place.rotation))
      // High enough for whatever points down in the middle of it, tail and wings included.
      let deep = 0
      for (const x of [-front, long - front])
        for (const y of [air, air + Math.max(tall, 0.7 * box.max.y)]) deep = Math.min(deep, place.position.y + x * Math.sin(pitch) + y * Math.cos(pitch))
      place.position.y -= deep
      air -= deep
    }
    place.visible = !hidden
    model.pose(t, undefined, motion)
  }
  // The outline toward the foe in a stance, measured from the spot it stands on.
  function outline(stance: Stance, middle = 1): Outline {
    const reach = new Float64Array(slices).fill(-Infinity)
    put({ ...stance, ahead: 0 }, 0)
    sweep((p) => {
      if (Math.abs(p.z - stance.aside) > middle) return
      const k = Math.floor(p.y / slice)
      if (k >= 0 && k < slices) reach[k] = Math.max(reach[k], way * (p.x - home))
    })
    return reach
  }
  // Where the skin of its trunk faces the foe, height by height, as it stands on guard. Arms
  // and claws in front of it don't count, or a blow would burst in the air before them.
  let breast: Outline | undefined,
    stands = tall
  function measure(stance: Stance) {
    breast = outline(stance, 0.1 * tall + 0.08)
    stands = model.head.getWorldPosition(at).y - air
  }
  // The spot on that skin at some height, wherever the dragon is right now.
  function skin(y: number, to: T.Vector3) {
    const k = Math.floor(y / slice)
    for (let i = 0; breast && i < slices; i++)
      for (const j of [k - i, k + i])
        if (breast[j] > -Infinity) return to.set(place.position.x + way * breast[j], (j + 0.5) * slice + air, place.position.z)
    return on(chest ?? some, to)
  }
  // Measure how a dragon that ends up like this lies on the ground. Sand is soft: wings, horn
  // tips and claws sink in, or the body would hang above it.
  function settle(motion: Motion) {
    rises = []
    const found: number[] = []
    for (let k = 0; k <= steps; k++) {
      const depths: number[] = []
      put({ ahead: 0, aside: 0, turn: 0, roll: 0.25 * k || 1e-4, motion }, 0)
      sweep((p, mesh) => {
        if (!feathered.has(mesh)) depths.push(p.y)
      })
      depths.sort((a, b) => a - b)
      found.push(Math.max(0, -depths[Math.floor(0.07 * depths.length)]))
    }
    rises = found
  }
  return {
    d,
    model,
    place,
    settle,
    corner,
    way,
    kind,
    size,
    scale,
    box,
    tall,
    long,
    front,
    skull,
    // How high it holds its head on guard, or at least the front of its trunk.
    get stands() {
      return stands
    },
    // How high it is above the ground right now.
    get air() {
      return air
    },
    back: long - front,
    young: 1 - maturity(d),
    // How strong its attacks look.
    vigor: vigor(d),
    stage: stage(d),
    weaned: weaned(d),
    winged: model.wings.length > 0,
    // Whether those wings carry it, and whether it can turn over in the air.
    flies: model.wings.length > 0 && flies(d),
    nimble: nimble(d),
    get home() {
      return home
    },
    set home(x: number) {
      home = x
    },
    put,
    outline,
    measure,
    skin,
    // How much of a step cycle brings it one unit further, so that no foot slides.
    cycle: (run: number) => 1 / (pace(d, run).speed * pace(d, run).period * height * scale),
    snout: (to: T.Vector3) => on(snout ?? some, to),
    crest: (to: T.Vector3) => on(crest ?? some, to),
    tip: (to: T.Vector3) => on(tip ?? some, to),
    chest: (to: T.Vector3) => on(chest ?? some, to),
    head: (to: T.Vector3) => model.head.getWorldPosition(to),
    dispose() {
      dispose(place)
    },
  }
}
export type Fighter = ReturnType<typeof fighter>

// How far one has to come so that it just touches the other, from where both stand. Both
// outlines are looked at height by height, since the first thing a small dragon meets on a
// tall one is its chest and not the head above.
export function touch(apart: number, mine: Outline, theirs: Outline) {
  let least = Infinity
  for (let k = 0; k < slices; k++) {
    // Neighbors count as well, or thin legs would slip between the slices.
    const near = (list: Outline) => Math.max(list[k - 1] ?? -Infinity, list[k], list[k + 1] ?? -Infinity)
    least = Math.min(least, apart - near(mine) - near(theirs))
  }
  return least
}
