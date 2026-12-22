import * as T from 'three'
import { drape } from './legs.ts'
import type { Motion } from './gestures.ts'
import type { V } from './mesh.ts'

// One tail: three joints, each hanging from the one before, and where it ends.
export type Chain = { bones: T.Object3D[]; joints: V[]; end: V }

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const smooth = T.MathUtils.smoothstep

// Sway, swing and curl every tail of a dragon, young or grown. At rest nothing turns.
export function wagger(chains: Chain[]) {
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
        b.rotation.y += [motion.tail0, motion.tail1, motion.tail2][i] * (q ? 0.85 : 1)
        const lift = motion.curl * (0.5 + 0.5 * i)
        b.rotation.x = -rises[i][1] * lift
        b.rotation.z = rises[i][0] * lift
      }),
    )
    if (!body || !motion || !(motion.crouch || motion.rear || motion.lift)) return
    body.updateMatrix()
    for (const { bones, lengths, heights } of tails) drape(bones, lengths, heights.map((y) => y * size), body.matrix)
  }
}

