import * as T from 'three'
import type { Motion } from './gestures.ts'
import type { V } from './mesh.ts'
import { worked } from './tape.ts'

// Jointed arms and legs for every body, young and grown. The sculpted skin is
// bound to the bones where it stands, so at rest it is exactly what was sculpted.

// Forelegs and hind legs carry weight. Arms hang free of the ground.
export type Slot = 'fore' | 'hind' | 'arm'
// Five landmarks at rest: hip, knee, hock, ball of the foot and tip of the toes.
export type Limb = { slot: Slot; side: number; joints: V[] }
// A tapered capsule of flesh. Those without a limb belong to the trunk.
export type Mass = { a: V; b: V; ra: number; rb: number; limb?: number }
// What moving the trunk has to know: the height of the hips, where it rears and
// how far the belly is from the ground. A tail without joints is `stiff`: points
// along it with their radius.
export type Stand = { height: number; pivot: V; belly: number; stiff?: number[][] }

const add = (a: V, b: V, s = 1): V => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]
const sub = (a: V, b: V) => add(a, b, -1)
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: V): V => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
const smooth = (x: number, a: number, b: number) => T.MathUtils.smoothstep(x, a, b)

function far(p: V, { a, b, ra, rb }: Mass) {
  const ab = sub(b, a),
    ap = sub(p, a),
    len = dot(ab, ab)
  const t = len > 1e-9 ? Math.min(1, Math.max(0, dot(ap, ab) / len)) : 0
  return Math.hypot(ap[0] - t * ab[0], ap[1] - t * ab[1], ap[2] - t * ab[2]) - ra - t * (rb - ra)
}
const nearest = (p: V, list: Mass[]) => list.reduce((d, m) => Math.min(d, far(p, m)), 1e3)

// Give each mass of a leg to the limb it grows on.
export const owner = (limbs: Limb[], a: V, b: V) => {
  const p = add(a, sub(b, a), 0.5)
  let best = 1e9,
    at = 0
  limbs.forEach(({ joints }, i) => {
    for (let k = 1; k < joints.length; k++) {
      const d = far(p, { a: joints[k - 1], b: joints[k], ra: 0, rb: 0 })
      if (d < best) {
        best = d
        at = i
      }
    }
  })
  return at
}

// How much of a point follows each of the four bones of the limb it is on. The
// trunk keeps the rest. Every weight changes gradually, so no fold tears.
export function weigher(limbs: Limb[], masses: Mass[]) {
  const trunk = masses.filter((m) => m.limb === undefined)
  const all = limbs.map(({ joints }, i) => {
    const own = masses.filter((m) => m.limb === i)
    const reach = Math.max(...own.flatMap((m) => [m.ra, m.rb]))
    const folds = [1, 2, 3].map((k) => {
      const n = unit(add(unit(sub(joints[k], joints[k - 1])), unit(sub(joints[k + 1], joints[k]))))
      // The deeper the joint lies in the flesh, the wider it bends.
      return { at: joints[k], n, wide: Math.max(0.03, 0.85 * -nearest(joints[k], own)) }
    })
    const lo = [0, 1, 2].map((k) => Math.min(...own.flatMap((m) => [m.a[k], m.b[k]])) - 5 * reach)
    const hi = [0, 1, 2].map((k) => Math.max(...own.flatMap((m) => [m.a[k], m.b[k]])) + 5 * reach)
    return { own, folds, lo, hi, soft: 0.42 * reach }
  })
  return (p: V): { limb: number; w: number[] } | undefined => {
    let best = 1e3,
      limb = -1
    all.forEach(({ own, lo, hi }, i) => {
      if (p.some((x, k) => x < lo[k] || x > hi[k])) return
      const d = nearest(p, own)
      if (d < best) {
        best = d
        limb = i
      }
    })
    if (limb < 0) return
    const { folds, soft } = all[limb]
    const share = smooth(nearest(p, trunk) - best, -soft, soft)
    if (share < 0.004) return
    const w: number[] = []
    let left = share
    for (const { at, n, wide } of folds) {
      const past = smooth(dot(sub(p, at), n), -wide, wide)
      w.push(left * (1 - past))
      left *= past
    }
    return { limb, w: [...w, left] }
  }
}
// Four bones and their weights, out of what the trunk and a limb ask for. A limb
// only takes from the first two bones, hips and chest, which stand still at rest.
// The neck and tail are bent even then, so taking from them would move the skin.
export function mingle(trunk: number[], limb: ReturnType<ReturnType<typeof weigher>>, first: number) {
  if (!limb) return trunk
  const still = [0, 1, 2, 3].reduce((s, k) => s + (trunk[k] < 2 ? trunk[k + 4] : 0), 0)
  const keep = 1 - limb.w.reduce((a, b) => a + b, 0)
  const all = [0, 1, 2, 3].flatMap((k) => [
    [trunk[k], trunk[k + 4] * (trunk[k] < 2 ? keep : 1)],
    [first + 4 * limb.limb + k, limb.w[k] * still],
  ])
  const calm = ([b]: number[]) => b < 2 || b >= first
  // Drop the least of the calm ones, and leave their share with the others.
  const four = all.filter((x) => x[1] > 0).sort((a, b) => +calm(a) - +calm(b) || b[1] - a[1])
  const lost = four.splice(4).reduce((s, [, w]) => s + w, 0)
  const last = four.filter(calm)
  const sum = last.reduce((s, [, w]) => s + w, 0)
  for (const x of last) x[1] *= 1 + lost / sum
  while (four.length < 4) four.push([0, 0])
  return [...four.map(([b]) => b), ...four.map(([, w]) => w)]
}

// Bind finished meshes to the legs. `last` ties a mesh to the bones that hold the
// toes. Whatever no leg moves stays an ordinary mesh.
export function fasten(group: T.Object3D, limbs: Limb[], masses: Mass[], skeleton: T.Skeleton, last = false) {
  const follow = weigher(limbs, masses)
  for (const mesh of [...group.children]) {
    if (!(mesh instanceof T.Mesh)) continue
    const { position } = mesh.geometry.attributes,
      n = position.count
    const skin = worked(() => {
      // Four bones and four weights to a vertex.
      const out = new Float32Array(8 * n)
      let moved = false
      for (let i = 0; i < n; i++) {
        const p: V = [position.getX(i), position.getY(i), position.getZ(i)]
        const pull = last ? { limb: owner(limbs, p, p), w: [0, 0, 0, 1] } : follow(p)
        moved ||= !!pull
        out.set(mingle([0, 0, 0, 0, 1, 0, 0, 0], pull, 1), 8 * i)
      }
      return moved ? out : undefined
    })
    if (!skin) continue
    const index = new Uint16Array(4 * n),
      weight = new Float32Array(4 * n)
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 4; k++) {
        index[4 * i + k] = skin[8 * i + k]
        weight[4 * i + k] = skin[8 * i + 4 + k]
      }
    mesh.geometry.setAttribute('skinIndex', new T.BufferAttribute(index, 4))
    mesh.geometry.setAttribute('skinWeight', new T.BufferAttribute(weight, 4))
    const skinned = new T.SkinnedMesh(mesh.geometry, mesh.material)
    skinned.castShadow = mesh.castShadow
    skinned.receiveShadow = mesh.receiveShadow
    skinned.frustumCulled = false
    skinned.bind(skeleton, new T.Matrix4())
    // Keep the order, which decides what sparks settle on.
    group.children[group.children.indexOf(mesh)] = skinned
    mesh.parent = null
    skinned.parent = group
  }
}

export const sides = { 1: 'L', [-1]: 'R' } as Record<number, 'L' | 'R'>

// Room below the trunk, between the hips.
function belly(limbs: Limb[], masses: Mass[]) {
  const xs = limbs.map((l) => l.joints[0][0])
  const [lo, hi] = [Math.min(...xs) - 0.2, Math.max(...xs) + 0.2]
  const ends = masses.flatMap(({ a, b, ra, rb, limb }) => (limb === undefined ? [[...a, ra], [...b, rb]] : []))
  const under = ends.filter(([x]) => x > lo && x < hi).map(([, y, , r]) => y - r)
  return under.length ? Math.max(0, Math.min(...under)) : 0
}
// Lift each joint of a tail just enough to keep the next one off the ground. What
// follows keeps its own slope, so the tail lies along the floor.
export function drape(chain: T.Object3D[], ends: V[], heights: number[], from: T.Matrix4) {
  const above = from.clone(),
    here = new T.Matrix4(),
    held = new T.Quaternion(),
    turn = new T.Quaternion(),
    back = new T.Quaternion(),
    at = new T.Vector3(),
    dir = new T.Vector3()
  const lean = (b: T.Object3D, by: T.Quaternion) => {
    // Turn in the space of the ground, then express it in the joint's own.
    b.quaternion.premultiply(held).premultiply(by).premultiply(back.copy(held).invert())
    b.updateMatrix()
  }
  chain.forEach((b, i) => {
    above.decompose(at, held, dir)
    lean(b, turn.invert())
    turn.identity()
    here.multiplyMatrices(above, b.matrix)
    at.setFromMatrixPosition(here)
    dir.set(...ends[i]).applyMatrix4(here).sub(at)
    const length = dir.length(),
      now = dir.y / length,
      want = Math.min(0.94, (heights[i] - at.y) / length)
    if (want > now) {
      turn.setFromAxisAngle(dir.set(-dir.z, 0, dir.x).normalize(), Math.asin(want) - Math.asin(now))
      lean(b, turn)
      here.multiplyMatrices(above, b.matrix)
    }
    above.copy(here)
  })
}
// The bones, and a solver that sets each foot where the motion wants it. Feet
// stay on the ground while the trunk sinks, leans and turns above them.
export function legwork(limbs: Limb[], masses: Mass[], parent: T.Object3D, stiff = false) {
  const bones = limbs.flatMap(({ joints }) => {
    let above = parent
    return [0, 1, 2, 3].map((k) => {
      const b = new T.Bone()
      b.position.set(...(k ? sub(joints[k], joints[k - 1]) : joints[0]))
      above.add(b)
      above = b
      return b
    })
  })
  const vec = (p: V) => new T.Vector3(...p)
  const walking = limbs.filter((l) => l.slot !== 'arm')
  const hips = walking.filter((l) => l.slot === 'hind')
  const mean = (list: Limb[], k: number) => list.reduce((s, l) => s + l.joints[0][k], 0) / (list.length || 1)
  const stand: Stand = {
    height: walking.length ? mean(walking, 1) : 1,
    belly: 0.94 * belly(walking, masses),
    pivot: hips.length ? [mean(hips, 0), mean(hips, 1), 0] : [0.5, 0.5, 0],
  }
  if (stiff && walking.length)
    stand.stiff = masses
      .filter((m) => m.limb === undefined && m.b[0] > stand.pivot[0] + 0.3)
      .map(({ b, rb }) => [...b, rb])
  const armed = limbs.some((l) => l.slot === 'arm')
  const rigs = limbs.map(({ slot, side, joints }, i) => {
    const [H, K, A, B, tip] = joints.map(vec)
    const span = A.clone().sub(H),
      thigh = K.clone().sub(H),
      shin = A.clone().sub(K)
    const normal = thigh.clone().cross(span)
    if (normal.lengthSq() < 1e-8) normal.set(0, 0, 1)
    normal.normalize()
    return {
      slot,
      side: sides[side],
      s: side,
      H,
      A,
      B,
      foot: A.clone().sub(B),
      toes: tip.clone().sub(B),
      // A flipper lies flat, and stays so wherever it goes.
      flipper: Math.abs(A.y - B.y) < 0.35 * A.distanceTo(B),
      u: span.clone().normalize(),
      a: thigh.length(),
      b: shin.length(),
      c: span.length(),
      rest: B.clone().sub(H),
      normal,
      // Feet that stand on the same ground take the same steps.
      length: slot === 'arm' ? 0.8 * (thigh.length() + shin.length()) : stand.height,
      bones: bones.slice(4 * i, 4 * i + 4),
    }
  })
  const Z = new T.Vector3(0, 0, 1)
  const place = new T.Matrix4(),
    level = new T.Quaternion(),
    flat = new T.Quaternion(),
    still = new T.Quaternion(),
    ball = new T.Vector3(),
    hock = new T.Vector3(),
    aloft = new T.Vector3(),
    rise = new T.Vector3(),
    dir = new T.Vector3(),
    axis = new T.Vector3()
  const swing = new T.Quaternion(),
    bend = new T.Quaternion(),
    Q = [0, 1, 2, 3].map(() => new T.Quaternion())
  const angle = (x: number, y: number, far: number) =>
    Math.acos(T.MathUtils.clamp((x * x + y * y - far * far) / (2 * x * y), -1, 1))
  const spin = (q: T.Quaternion, turn: number) => q.setFromAxisAngle(Z, turn)

  // `body` carries the trunk. `rest` is its matrix before any motion.
  function solve(body: T.Object3D, rest: T.Matrix4, m?: Motion) {
    if (!m) {
      for (const b of bones) b.quaternion.identity()
      return
    }
    body.updateMatrix()
    place.copy(body.matrix).invert().multiply(rest)
    level.copy(body.quaternion).invert()
    for (const { slot, side, s, H, B, foot, toes, flipper, u, a, b, c, rest: line, normal, length, bones } of rigs) {
      const ask = (k: 'Fwd' | 'Up' | 'Out' | 'Heel' | 'Toe') =>
        m[`${slot}${side}${k}`] + (slot === 'fore' && !armed ? m[`arm${side}${k}`] : 0)
      const free = slot === 'arm'
      const toe = ask('Toe')
      ball.copy(B)
      ball.x -= ask('Fwd') * length
      ball.y += ask('Up') * length
      ball.z += s * ask('Out') * length
      if (!free) {
        ball.y += Math.max(0, m.lift)
        // Curled toes lift the foot instead of digging in.
        const low = toes.y * Math.cos(toe) + toes.x * Math.sin(toe)
        ball.y = Math.max(ball.y, B.y + toes.y - low, B.y)
        aloft.copy(ball)
        ball.applyMatrix4(place)
        flat.copy(level)
        if (slot === 'fore' && m.carry) {
          ball.lerp(aloft, m.carry)
          flat.slerp(still, m.carry)
        }
      }
      // The foot follows the swing of the leg, and lies back as the leg folds.
      dir.copy(ball).sub(H)
      const sweep = Math.atan2(dir.x, -dir.y) - Math.atan2(line.x, -line.y)
      const fold = 1 - dir.length() / line.length()
      const pitch = flipper ? 0 : ask('Heel') + (free ? 0.9 : 0.5) * Math.atan2(Math.sin(sweep), Math.cos(sweep)) - (slot === 'hind' ? 0.95 : 0.2) * Math.max(0, fold)
      // A leg may stand straighter than it could be stretched.
      const limit = Math.max(0.997 * (a + b), c)
      const aim = (extra: number) => {
        spin(Q[2], pitch + extra)
        if (!free) Q[2].premultiply(flat)
        hock.copy(foot).applyQuaternion(Q[2]).add(ball)
        return dir.copy(hock).sub(H).length()
      }
      let d = aim(0)
      // Ease into the full length, since a knee snaps when it straightens at speed.
      // Legs that are straight at rest bend with a crouch, also when the belly is
      // down already.
      const easy = (flipper ? 0.98 : 0.95) * (a + b)
      const soft = Math.min(limit, c > easy ? T.MathUtils.lerp(c, easy, T.MathUtils.clamp(m.crouch / 0.06, 0, 1)) : easy),
        slack = limit - soft
      const target = d <= soft ? d : slack > 1e-6 ? limit - slack * Math.exp((soft - d) / slack) : limit
      if (d > target && !flipper && !free) {
        // Out of reach: rise onto the toes, at most until the foot points at the hip.
        // Every step here has to be continuous, or the leg jumps in the middle of a walk.
        rise.copy(hock).sub(ball)
        dir.copy(H).sub(ball)
        const most = T.MathUtils.clamp(Math.atan2(rise.x * dir.y - rise.y * dir.x, rise.x * dir.x + rise.y * dir.y), 0, 0.9)
        let low = 0,
          high = most
        if (aim(high) < target)
          for (let i = 0; i < 14; i++) {
            const mid = (low + high) / 2
            if (aim(mid) < target) high = mid
            else low = mid
          }
        aim(high)
      }
      d = Math.min(d, target)
      dir.copy(hock).sub(H)
      d = T.MathUtils.clamp(d, 1.04 * Math.abs(a - b) + 0.02 * a, limit)
      // Turn the whole leg toward the hock, then close or open the knee in the
      // plane it bends in at rest.
      swing.setFromUnitVectors(u, dir.normalize())
      axis.copy(normal)
      Q[0].copy(swing).multiply(bend.setFromAxisAngle(axis, angle(a, c, b) - angle(a, d, b)))
      Q[1].copy(swing).multiply(bend.setFromAxisAngle(axis, angle(b, d, a) - angle(b, c, a)))
      spin(Q[3], toe)
      if (free) Q[3].premultiply(Q[2])
      else Q[3].premultiply(flat)
      bones[0].quaternion.copy(Q[0])
      for (let k = 1; k < 4; k++) bones[k].quaternion.copy(Q[k - 1]).invert().multiply(Q[k])
    }
  }
  return { bones, solve, stand, limbs }
}
