import * as T from 'three'
import { drape } from './legs.ts'
import type { Motion } from './gestures.ts'
import type { V } from './mesh.ts'

// One tail: three joints, each hanging from the one before, and where it ends.
export type Chain = { bones: T.Object3D[]; joints: V[]; end: V }

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const smooth = T.MathUtils.smoothstep

// Sway, swing and curl every tail of a dragon, young or grown. At rest nothing turns.
// No joint bends further than `limber`, which short tails need: a curl that rolls up
// a long one would fold them over the back.
export function wagger(chains: Chain[], limber?: number) {
  const bend = (x: number) => (limber ? limber * Math.tanh(x / limber) : x)
  const tails = chains.map(({ bones, joints, end }) => {
    const stops = [...joints.slice(1), end]
    return {
      bones,
      // Tails lie in any direction, so find the one that lifts each joint's tip.
      rises: joints.map(([x, , z]) => {
        const dx = end[0] - x,
          dz = end[2] - z,
          reach = Math.hypot(dx, dz) || 1
        return [dx / reach, dz / reach]
      }),
      // Where each joint ends, and how high that lies at rest.
      lengths: stops.map((p, i) => sub(p, joints[i])),
      heights: stops.map((p) => p[1]),
    }
  })
  return (t: number, motion?: Motion, body?: T.Object3D, size = 1) => {
    tails.forEach(({ bones, rises }, q) =>
      bones.forEach((b, i) => {
        const lag = i * 0.8 + q * 1.1
        const wave = Math.sin(t * 0.9 - lag) - Math.sin(-lag)
        b.rotation.y = wave * (0.035 + 0.03 * i)
        b.rotation.x = b.rotation.z = 0
        if (!motion) return
        // Twins swing the same way, so they never cross.
        b.rotation.y += bend([motion.tail0, motion.tail1, motion.tail2][i] * (q ? 0.85 : 1))
        const lift = bend(motion.curl * (0.5 + 0.5 * i))
        b.rotation.x = -rises[i][1] * lift
        b.rotation.z = rises[i][0] * lift
      }),
    )
    if (!body || !motion || !(motion.crouch || motion.rear || motion.lift)) return
    body.updateMatrix()
    for (const { bones, lengths, heights } of tails) drape(bones, lengths, heights.map((y) => y * size), body.matrix)
  }
}

// Hatchlings are sculpted in one piece, tail and all. These bones run along the
// line it was sculpted on, from `root`, a fraction of the way down that line.
export type Line = { points: V[]; root: number }
const steps = 96
export function tailbones(lines: Line[], parent: T.Object3D, height: number) {
  const tails = lines.map(({ points, root }) => {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)), false, 'catmullrom', 0.46)
    const line = curve.getSpacedPoints(steps).map((p) => p.toArray() as V)
    const marks = [0, 0.36, 0.67].map((k) => root + (1 - root) * k)
    const joints = marks.map((u) => curve.getPointAt(u).toArray() as V)
    const bones: T.Bone[] = []
    joints.forEach((p, i) => {
      const b = new T.Bone()
      b.position.set(...(i ? sub(p, joints[i - 1]) : p))
      ;(bones[i - 1] ?? parent).add(b)
      bones.push(b)
    })
    const out = new T.Vector3(...line[steps]).sub(new T.Vector3(...joints[0])).normalize().toArray() as V
    return { line, marks, joints, bones, out, end: line[steps], length: curve.getLength() * (1 - root) }
  })
  const bones = tails.flatMap((t) => t.bones)
  // How much of a point follows each bone. It belongs to the nearest stretch of
  // the nearest tail. What grows on the tip of tail number `tip` stays in one
  // piece, and `only` one tail may be asked.
  function weigh(p: V, tip?: number, only = tip): number[] | undefined {
    let best = Infinity,
      which = 0,
      at = 0
    tails.forEach(({ line }, q) => {
      if (only !== undefined && q !== only) return
      for (let i = 0; i < steps; i++) {
        const a = line[i],
          b = line[i + 1]
        const x = b[0] - a[0],
          y = b[1] - a[1],
          z = b[2] - a[2]
        const u = T.MathUtils.clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y + (p[2] - a[2]) * z) / (x * x + y * y + z * z || 1), 0, 1)
        const far = (a[0] + u * x - p[0]) ** 2 + (a[1] + u * y - p[1]) ** 2 + (a[2] + u * z - p[2]) ** 2
        if (far < best) {
          best = far
          which = q
          at = (i + u) / steps
        }
      }
    })
    const { marks, joints, length, out: ahead } = tails[which],
      out = bones.map(() => 0)
    if (tip !== undefined) at = 1
    let left = 1
    if (at < marks[1]) {
      // A round belly or a heel may lie closest to the tail, but in front of where
      // it begins. It stays with the body, or it would tip down as the tail lifts.
      const [x, y, z] = sub(p, joints[0])
      left = smooth(x * ahead[0] + y * ahead[1] + z * ahead[2], -0.17 * length, 0)
    }
    marks.forEach((m, i) => {
      // Bend over most of the way to the next joint, so the skin curves evenly.
      const wide = 0.45 * ((marks[i + 1] ?? 1) - m)
      const past = left * smooth(at, m - wide, m + wide)
      if (i) out[3 * which + i - 1] = left - past
      left = past
    })
    out[3 * which + 2] = left
    return out.some((w) => w > 0.002) ? out : undefined
  }
  const rest = tails.flatMap((t) => t.joints.map(([x, y, z]) => new T.Matrix4().makeTranslation(-x, -y, -z)))
  const moved = bones.map(() => new T.Matrix4())
  const swing = wagger(tails, T.MathUtils.clamp((0.13 * tails[0].length) / height, 0.08, 0.3))
  // Lights are points, which no skeleton moves. Take them along by hand. `live`
  // ones are set to where they belong at rest before every call.
  const riders: (() => void)[] = []
  function carry(points: T.Points, live = false) {
    const a = points.geometry.getAttribute('position') as T.BufferAttribute,
      home = a.array.slice()
    const pulls = Array.from({ length: a.count }, (_, i) => weigh([home[3 * i], home[3 * i + 1], home[3 * i + 2]]))
    if (!pulls.some(Boolean)) return
    const from = new T.Vector3(),
      to = new T.Vector3(),
      q = new T.Vector3()
    riders.push(() => {
      pulls.forEach((w, i) => {
        if (!w) return
        if (live) from.fromBufferAttribute(a, i)
        else from.fromArray(home, 3 * i)
        to.copy(from)
        w.forEach((k, j) => k && to.addScaledVector(q.copy(from).applyMatrix4(moved[j]).sub(from), k))
        a.setXYZ(i, to.x, to.y, to.z)
      })
      a.needsUpdate = true
    })
  }
  function pose(t: number, motion?: Motion, body?: T.Object3D, size = 1) {
    swing(t, motion, body, size)
    if (!riders.length) return
    bones.forEach((b, i) => {
      b.updateMatrix()
      if (i % 3) moved[i].multiplyMatrices(moved[i - 1], b.matrix)
      else moved[i].copy(b.matrix)
    })
    moved.forEach((m, i) => m.copy(m).multiply(rest[i]))
    for (const ride of riders) ride()
  }
  return { bones, roots: tails.map((t) => t.joints[0]), bends: tails.map((t) => t.joints[1]), last: tails[0], weigh, carry, pose }
}
// Four bones and their weights, for a vertex that a leg and a tail may both pull on.
// A leg goes first, and the still ground bone keeps what is left. Legs start at
// bone 1, tails after them.
export function shared(limb: { limb: number; w: number[] } | undefined, tail: number[] | undefined, legs: number) {
  if (!limb && !tail) return
  const leg = limb ? limb.w.reduce((a, b) => a + b, 0) : 0
  const pull = [
    ...(limb?.w ?? []).map((w, k) => [1 + 4 * limb!.limb + k, w]),
    ...(tail ?? []).map((w, k) => [1 + legs + k, w * (1 - leg)]),
  ].filter(([, w]) => w > 0)
  pull.push([0, Math.max(0, 1 - pull.reduce((s, [, w]) => s + w, 0))])
  const four = pull.sort((a, b) => b[1] - a[1]).slice(0, 4)
  const sum = four.reduce((s, [, w]) => s + w, 0)
  while (four.length < 4) four.push([0, 0])
  return [...four.map(([b]) => b), ...four.map(([, w]) => w / sum)]
}
