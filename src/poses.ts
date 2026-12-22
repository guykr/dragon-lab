import { level, maturity, type DNA } from './dna.ts'
import { stillness, type Motion } from './gestures.ts'

// Poses a dragon holds for a picture, written in the channels of a gesture.
// Legs have no joints, so wings, head, jaw and tail carry the expression.
// Lowering the wings opens them wide, raising them brings the tips together.
type Pose = {
  title: string
  motion: (age: number) => Partial<Motion>
  // Hatchlings have no jaw to open, so one pose is for grown dragons and one for them.
  only?: 'young' | 'grown'
}
export const poses = {
  rest: { title: 'Natural', motion: () => ({}) },
  regal: {
    title: 'Regal',
    motion: () => ({ nod: -0.2, hoist: 0.07, look: 0.22, wing: 0.2, late: 0.16, unfurl: 0.08, spread: 0.05, lean: -0.06, curl: 0.16, squint: 0.08, tail0: 0.05, tail1: 0.08, tail2: 0.1 }),
  },
  roar: {
    title: 'Roar',
    only: 'grown',
    motion: () => ({ nod: -0.3, hoist: 0.05, reach: 0.1, look: 0.3, gape: 1, wing: 0.42, late: 0.36, unfurl: 0.14, spread: 0.12, lean: -0.09, curl: 0.24, squint: 0.26, raise: -0.08, tail1: -0.08, tail2: -0.14 }),
  },
  cheer: {
    title: 'Joy',
    only: 'young',
    motion: () => ({ lift: 0.16, lean: -0.12, nod: -0.2, look: 0.34, tilt: 0.2, closed: 1, raise: 0.2, wing: 0.4, unfurl: 0.14, squash: -0.03 }),
  },
  display: {
    title: 'Full display',
    motion: () => ({ nod: -0.12, hoist: 0.05, look: 0.46, wing: -0.3, late: -0.24, unfurl: 0.24, spread: 0.16, lean: -0.04, curl: 0.28, raise: 0.1, squash: -0.02, tail0: 0.08, tail1: 0.1, tail2: 0.12 }),
  },
  takeoff: {
    title: 'Takeoff',
    motion: (age) => ({ lift: 0.35 + 0.25 * age, lean: -0.3, squash: -0.04, nod: 0.08, reach: 0.05, look: 0.16, gape: 0.35, wing: 0.66, late: 0.42, unfurl: 0.18, spread: 0.14, curl: -0.06, squint: 0.1, tail1: 0.08, tail2: 0.16 }),
  },
  stalk: {
    title: 'Stalking',
    motion: () => ({ squash: 0.08, lean: 0.06, hoist: -0.16, reach: 0.15, nod: 0, look: 0.14, squint: 0.32, raise: -0.12, wing: 0.12, late: 0.1, spread: -0.2, curl: 0.04, tail0: -0.12, tail1: 0.1, tail2: 0.24 }),
  },
  portrait: {
    title: 'Facing you',
    motion: () => ({ look: 1.02, tilt: -0.06, nod: 0.02, hoist: 0.05, wing: -0.08, late: -0.06, unfurl: 0.08, curl: 0.12, raise: 0.06, tail0: 0.14, tail1: 0.18, tail2: 0.22 }),
  },
  curious: {
    title: 'Curious',
    motion: () => ({ tilt: 0.42, look: 0.42, nod: -0.06, raise: 0.34, gape: 0.12, wing: 0.1, curl: 0.18, tail0: 0.06, tail1: 0.12, tail2: 0.16 }),
  },
  doze: {
    title: 'Dreaming',
    motion: () => ({ closed: 1, nod: 0.24, hoist: -0.3, look: 0.34, tilt: 0.1, squash: 0.1, wing: 0.3, late: 0.2, unfurl: -0.22, spread: -0.4, curl: -0.04, tail0: 0.24, tail1: 0.3, tail2: 0.34 }),
  },
} satisfies Record<string, Pose>
export type PoseName = keyof typeof poses
export const poseNames = Object.keys(poses) as PoseName[]
export const posesOf = (d: DNA) =>
  poseNames.filter((name) => {
    const { only } = poses[name] as Pose
    return !only || (only === 'young') === (level(d) === 1)
  })
export const hold = (name: PoseName, d: DNA): Motion => ({
  ...stillness(),
  ...(poses[name] as Pose).motion(maturity(d)),
})
