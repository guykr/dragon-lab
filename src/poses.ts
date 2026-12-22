import { gaitOf, rises, walk } from './gait.ts'
import { level, maturity, type DNA } from './dna.ts'
import { stillness, type Channel, type Motion } from './gestures.ts'

// Poses a dragon holds for a picture, written in the channels of a gesture.
// Feet are placed in fractions of the height of the hips, so a pose fits every
// body. L is the side nearest the camera.
// Lowering the wings opens them wide, raising them brings the tips together.
type Pose = {
  title: string
  motion: (age: number, d: DNA) => Partial<Motion>
  // Hatchlings have no jaw to open, so some poses are for grown dragons and some for them.
  only?: 'young' | 'grown'
  fits?: (d: DNA) => boolean
  // Held on its feet, even by a dragon that rests sitting.
  up?: boolean
  // Frame the head, this many times as large as the face.
  close?: number
}
const upright = (d: DNA) => gaitOf(d) === 'two'
// The grown gryphon is sculpted sitting, and long bellies or stilts get in the way.
const seated = rises
const low = (d: DNA) => gaitOf(d) !== 'four' || d.body === 5
export const poses = {
  rest: { title: 'Natural', motion: () => ({}) },
  regal: {
    title: 'Regal',
    motion: (_, d) => ({
      nod: -0.2, hoist: 0.07, look: 0.22, wing: 0.2, late: 0.16, unfurl: 0.08, spread: 0.05, lean: -0.05, curl: 0.16, squint: 0.08, tail0: 0.05, tail1: 0.08, tail2: 0.1,
      ...(upright(d)
        ? { hindLFwd: 0.2, hindRFwd: -0.16, armLFwd: 0.2, armLUp: 0.3, armRFwd: -0.05 }
        : { foreLFwd: 0.22, foreLUp: 0.36, foreLToe: 0.7, hindLFwd: -0.16, hindRFwd: 0.1, armLUp: 0.12, armRUp: 0.12 }),
    }),
  },
  stride: {
    title: 'Walking',
    up: true,
    motion: (_, d) => {
      const m = walk(d, 0.79)
      return { ...m, look: m.look + 0.3, nod: m.nod - 0.08, wing: m.wing + 0.12, late: m.late + 0.1, curl: m.curl + 0.08 }
    },
  },
  roar: {
    title: 'Roar',
    only: 'grown',
    motion: (_, d) => ({
      nod: -0.3, hoist: 0.05, reach: 0.1, look: 0.3, gape: 1, wing: 0.42, late: 0.36, unfurl: 0.14, spread: 0.12, lean: -0.07, curl: 0.24, squint: 0.26, raise: -0.08, tail1: -0.08, tail2: -0.14,
      crouch: 0.1, foreLFwd: 0.3, foreRFwd: 0.12, foreLOut: 0.14, foreROut: 0.14, hindLOut: 0.08, hindROut: 0.08, hindRFwd: 0.08,
      hindLFwd: upright(d) ? 0.22 : -0.24,
      armLUp: 0.4, armRUp: 0.4, armLOut: 0.32, armROut: 0.32, armLFwd: 0.12, armRFwd: 0.12, armLHeel: -0.4, armRHeel: -0.4,
    }),
  },
  cheer: {
    title: 'Joy',
    only: 'young',
    motion: () => ({
      lift: 0.3, lean: -0.16, nod: -0.16, look: 0.34, tilt: 0.2, closed: 1, raise: 0.2, wing: 0.4, unfurl: 0.14, squash: -0.03,
      foreLFwd: 0.14, foreRFwd: 0.24, foreLUp: 0.08, foreRUp: 0.14, foreLToe: 0.5, foreRToe: 0.3, hindLFwd: -0.34, hindRFwd: -0.22, hindLToe: 0.7, hindRToe: 0.7, hindLHeel: 0.4, hindRHeel: 0.4,
      armLUp: 0.75, armRUp: 0.75, armLOut: 0.4, armROut: 0.4,
    }),
  },
  rear: {
    title: 'Rearing',
    fits: (d) => gaitOf(d) !== 'glide',
    motion: (age, d) =>
      upright(d)
        ? { rear: 0.2, crouch: 0.06, nod: 0.05, look: 0.3, gape: 0.5, squint: 0.12, wing: 0.44, late: 0.34, unfurl: 0.14, spread: 0.1, curl: 0.2, hindLFwd: 0.4, hindLUp: 0.4, hindLToe: 0.4, hindRFwd: -0.06, armLUp: 0.5, armRUp: 0.35, armLFwd: 0.4, armRFwd: 0.3 }
        : { rear: seated(d) ? 0.2 : low(d) ? 0.3 : 0.36 + 0.16 * age, carry: 1, crouch: -0.05, nod: low(d) || seated(d) ? 0.1 : 0.3, look: 0.3, gape: 0.5, squint: 0.12, wing: 0.36, late: 0.28, unfurl: 0.12, spread: 0.1, curl: seated(d) ? 0.1 : 0.34 + 0.1 * age, tail0: 0.1, tail1: 0.12, tail2: 0.16, foreLFwd: 0.55, foreLUp: 0.46, foreLToe: 0.9, foreRFwd: 0.34, foreRUp: 0.34, foreRToe: 0.9, hindLFwd: 0.14, hindRFwd: -0.08, armLUp: 0.3, armRUp: 0.3 },
  },
  display: {
    title: 'Display',
    motion: () => ({ nod: -0.12, hoist: 0.05, look: 0.46, wing: -0.3, late: -0.24, unfurl: 0.24, spread: 0.16, lean: -0.04, curl: 0.28, raise: 0.1, squash: -0.02, tail0: 0.08, tail1: 0.1, tail2: 0.12, foreLFwd: 0.12, foreRFwd: -0.08, hindLFwd: -0.2, hindRFwd: 0.12, armLOut: 0.34, armROut: 0.34, armLUp: 0.24, armRUp: 0.24 }),
  },
  takeoff: {
    title: 'Takeoff',
    up: true,
    motion: (age) => ({
      lift: 0.5 + 0.35 * age, lean: -0.3, nod: 0.08, reach: 0.05, look: 0.16, gape: 0.35, wing: 0.66, late: 0.42, unfurl: 0.18, spread: 0.14, curl: -0.06, squint: 0.1, tail1: 0.08, tail2: 0.16,
      carry: 0.7, foreLFwd: 0.12, foreLUp: 0.42, foreLToe: 1, foreRFwd: -0.06, foreRUp: 0.32, foreRToe: 1,
      hindLFwd: -0.5, hindRFwd: -0.34, hindLHeel: 0.5, hindRHeel: 0.5, hindLToe: 0.6, hindRToe: 0.6,
      armLUp: 0.12, armRUp: 0.12, armLFwd: -0.2, armRFwd: -0.2,
    }),
  },
  stalk: {
    title: 'Stalking',
    up: true,
    motion: (_, d) => ({
      crouch: 0.32, lean: 0.05, hoist: -0.1, reach: 0.15, look: 0.14, squint: 0.32, raise: -0.12, wing: 0.12, late: 0.1, spread: -0.2, curl: 0.04, tail0: -0.12, tail1: 0.1, tail2: 0.24,
      foreLFwd: 0.42, foreLUp: 0.12, foreLToe: 0.35, foreRFwd: -0.16, hindLFwd: upright(d) ? -0.28 : 0.12, hindRFwd: upright(d) ? 0.24 : -0.26, armLFwd: 0.25, armRFwd: 0.1, armLUp: 0.1, armRUp: 0.14,
    }),
  },
  sit: {
    title: 'Sitting',
    // The stiff tail of most hatchlings leaves them no room to sit.
    fits: (d) => !low(d) && !seated(d) && (level(d) > 1 || [6, 10, 12].includes(d.body)),
    motion: (age) => ({ crouch: 0.6, rear: 0.24 + 0.24 * age, nod: 0.2 + 0.2 * age, look: 0.42, tilt: 0.1, curl: 0.5, raise: 0.1, foreLFwd: -0.22, foreRFwd: -0.16, hindLFwd: 0.34, hindRFwd: 0.3, hindLOut: 0.1, hindROut: 0.1, tail0: 0.14, tail1: 0.2, tail2: 0.26 }),
  },
  portrait: {
    title: 'Facing you',
    motion: () => ({ look: 1.02, tilt: -0.06, nod: 0.02, hoist: 0.05, wing: -0.08, late: -0.06, unfurl: 0.08, curl: 0.12, raise: 0.06, tail0: 0.14, tail1: 0.18, tail2: 0.22, foreLFwd: 0.14, foreRFwd: -0.06, hindLFwd: -0.12, hindRFwd: 0.1, armLUp: 0.1 }),
  },
  curious: {
    title: 'Curious',
    motion: (_, d) => ({
      tilt: 0.42, look: 0.42, nod: -0.06, raise: 0.34, gape: 0.12, wing: 0.1, curl: 0.18, tail0: 0.06, tail1: 0.12, tail2: 0.16, crouch: 0.06, sway: -0.03,
      ...(upright(d) ? { armLUp: 0.5, armLFwd: 0.3, hindRFwd: 0.12 } : { foreLUp: 0.24, foreLFwd: 0.06, foreLToe: 0.95, foreRFwd: 0.08, hindLFwd: -0.1, armLUp: 0.2 }),
    }),
  },
  doze: {
    title: 'Dreaming',
    motion: (_, d) => ({
      closed: 1, nod: 0.24, hoist: -0.32, look: 0.34, tilt: 0.1, wing: 0.3, late: 0.2, unfurl: -0.22, spread: -0.4, curl: -0.04, tail0: 0.24, tail1: 0.3, tail2: 0.34,
      crouch: 1, armLUp: -0.1, armRUp: -0.1,
      ...(upright(d) ? { hindLFwd: 0.3, hindRFwd: 0.3 } : { foreLFwd: 0.5, foreRFwd: 0.42, hindLFwd: 0.36, hindRFwd: 0.3, hindLOut: 0.16, hindROut: 0.16 }),
      // A tail already wrapped around the feet stays there.
      ...(seated(d) && { tail0: 0, tail1: 0, tail2: 0 }),
    }),
  },
  gaze: {
    title: 'Soft gaze',
    close: 1.3,
    motion: () => ({ look: 0.78, tilt: 0.14, nod: 0.04, raise: 0.16, curl: 0.12 }),
  },
  profile: {
    title: 'Profile',
    close: 1.4,
    motion: () => ({ look: -0.5, nod: -0.16, hoist: 0.06, raise: 0.04, squint: 0.06, wing: 0.1 }),
  },
  snarl: {
    title: 'Snarl',
    only: 'grown',
    close: 1.2,
    motion: () => ({ look: 0.6, nod: 0.1, tilt: -0.1, gape: 0.5, squint: 0.34, raise: -0.2, wing: 0.2 }),
  },
  giggle: {
    title: 'Giggle',
    only: 'young',
    close: 1.25,
    motion: () => ({ look: 0.66, nod: -0.12, tilt: 0.28, closed: 1, raise: 0.24, wing: 0.24 }),
  },
  wink: {
    title: 'Wink',
    close: 1.2,
    motion: () => ({ look: 0.94, tilt: 0.24, nod: 0.02, wink: 1, raise: 0.18 }),
  },
  peer: {
    title: 'Up close',
    close: 0.86,
    motion: () => ({ look: 1.02, nod: 0.12, reach: 0.12, raise: 0.26, tilt: -0.05 }),
  },
} satisfies Record<string, Pose>
export type PoseName = keyof typeof poses
export const poseNames = Object.keys(poses) as PoseName[]
export const closeOf = (name: PoseName) => (poses[name] as Pose).close
export const standsFor = (name: PoseName, d: DNA) => rises(d) && !!(poses[name] as Pose).up
export const posesOf = (d: DNA) =>
  poseNames.filter((name) => {
    const { only, fits } = poses[name] as Pose
    return (!only || (only === 'young') === (level(d) === 1)) && (fits?.(d) ?? true)
  })
export function hold(name: PoseName, d: DNA): Motion {
  const m = { ...stillness(), ...(poses[name] as Pose).motion(maturity(d), d) }
  // Flippers have no toes to curl, and would dig into the ground.
  if (gaitOf(d) === 'crawl')
    for (const k of Object.keys(m) as Channel[]) if (/^(fore|hind).(Toe|Heel)$/.test(k)) m[k] = 0
  return m
}
