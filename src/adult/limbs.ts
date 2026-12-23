import type { Field, Style3 } from '../field.ts'
import type { V } from '../mesh.ts'
import { add, mixC, mixV, step, thorn, unit, type Hide } from '../plating.ts'
import { hex } from './tones.ts'
import { PART, type Kit } from './types.ts'

// Shared leg anatomy. Landmarks are body pixels on the near side and `s`
// mirrors them. Radii are drawn for a Wolfkin and scale with `bulk`.
export interface Paw {
  size: number
  toes?: number
  reach?: number // toe length
  splay?: number
}
export interface Foreleg {
  blade: V
  shoulder: V
  elbow: V
  wrist: V
  ball: V
  bulk: number
  plates?: number // scale size on the shoulder
  guard?: number // and on the forearm
  paw: Paw
}
export interface Hindleg {
  hip: V
  thigh: V
  knee: V
  hock: V
  ankle: V
  ball: V
  bulk: number
  plates?: number
  paw: Paw
}
// The same leg part of the way between the two.
export function growing<L extends Foreleg | Hindleg>(own: L, young: L, cub: number): L {
  if (!cub) return own
  const mix = (a: unknown, b: unknown): unknown =>
    Array.isArray(a) ? mixV(a as V, b as V, cub)
    : typeof a === 'object' ? Object.fromEntries(Object.entries({ size: 1, reach: 1, splay: 1, ...a }).map(([k, v]) => [k, mix(v, { ...(b as object) }[k as never] ?? v)]))
    : (a as number) + ((b as number) - (a as number)) * cub
  return Object.fromEntries(Object.entries(own).map(([k, v]) => [k, mix(v, young[k as keyof L] ?? v)])) as unknown as L
}

type Px = [number, number, number]
const lerp = (a: V, b: V, t: number) => mixV(a, b, t) as Px

export function foreleg(f: Field, kit: Kit, s: number, l: Foreleg) {
  const b = l.bulk
  const J = ([x, y, z]: V, dx: number, dy: number, dz: number, r: number) =>
    kit.j(x + dx * b, y + dy * b, (z + dz * b) * s, r * b)
  const limb: Style3 = { part: PART.limb, scale: 0.05 }
  const { blade, shoulder, elbow, wrist } = l
  f.cone(J(blade, 0, 0, 0, 26), J(shoulder, 0, 0, 0, 37), {
    ...limb,
    blend: 0.1,
    scale: l.plates ?? 0.165,
    flow: [0.25, -1, 0],
  })
  // Biceps, triceps and the front of the arm.
  f.cone(J(shoulder, -4, 6, 6, 31), J(elbow, -14, -18, 1, 19), { ...limb, blend: 0.05 })
  f.cone(J(shoulder, 28, 14, 2, 23), J(elbow, 6, -2, -1, 18), { ...limb, blend: 0.05 })
  f.cone(J(shoulder, -12, 36, 12, 19), J(elbow, -16, 4, 3, 15), { ...limb, blend: 0.04 })
  // Forearm: bulky below the elbow, narrow at the wrist.
  const low = lerp(elbow, wrist, 0.74)
  f.cone(J(elbow, -4, 0, 0, 25), J(wrist, 0, 0, 0, 15), { ...limb, blend: 0.06 })
  f.cone(J(elbow, -14, 8, 13, 21), J(low, -2, 0, 7, 13), { ...limb, blend: 0.035, scale: l.guard ?? 0.085 })
  f.cone(J(elbow, -20, 14, -7, 19), J(low, -8, 0, -5, 13), { ...limb, blend: 0.035 })
  paw(f, kit, s, wrist, l.ball, l.paw)
}
export function hindleg(f: Field, kit: Kit, s: number, l: Hindleg) {
  const b = l.bulk
  const J = ([x, y, z]: V, dx: number, dy: number, dz: number, r: number) =>
    kit.j(x + dx * b, y + dy * b, (z + dz * b) * s, r * b)
  const limb: Style3 = { part: PART.limb, scale: 0.05 }
  const { hip, thigh, knee, hock, ankle } = l
  f.cone(J(hip, 0, 0, 0, 42), J(thigh, 0, 0, 0, 34), {
    ...limb,
    blend: 0.13,
    scale: l.plates ?? 0.1,
    flow: [-0.2, -1, 0],
  })
  f.cone(J(hip, 18, 22, 18, 33), J(knee, 10, 0, 2, 20), { ...limb, blend: 0.05 })
  // Knee, calf and a raised hock.
  f.cone(J(knee, 0, 0, 0, 21), J(hock, 0, 0, 0, 12), { ...limb, blend: 0.05 })
  f.cone(J(knee, 24, 2, 10, 18), J(hock, -4, -4, 1, 11), { ...limb, blend: 0.035 })
  f.cone(J(hock, 2, 0, 0, 13), J(ankle, 0, 0, 0, 14), { ...limb, blend: 0.05 })
  paw(f, kit, s, ankle, l.ball, l.paw)
}

export function toe([x, y, z]: V, i: number, s: number, { size, toes = 4, reach = 1, splay = 1 }: Paw): V[] {
  const spread = (i - (toes - 1) / 2) * (4 / Math.max(3, toes))
  const lead = -3.2 * spread * spread + 4
  const wide = spread * size * splay
  return [
    [x + 2 * size, y - 3 * size, (z + wide * 11) * s],
    [x - (20 + lead) * size * reach, y - 5 * size, (z + wide * 19) * s],
    [x - (43 + lead) * size * reach, y + 6 * size, (z + wide * 25) * s],
  ]
}
// Where the shared legs bend.
const tiptoe = (ball: V, shape: Paw) => toe(ball, ((shape.toes ?? 4) - 1) / 2, 1, shape)[2]
export const forejoints = ({ shoulder, elbow, wrist, ball, paw }: Foreleg): V[] => [shoulder, elbow, wrist, ball, tiptoe(ball, paw)]
export const hindjoints = ({ hip, knee, hock, ball, paw }: Hindleg): V[] => [hip, knee, hock, ball, tiptoe(ball, paw)]
export function paw(f: Field, kit: Kit, s: number, wrist: V, ball: V, shape: Paw) {
  const palm = { part: PART.paw, scale: 0.05 }
  const { size, toes = 4 } = shape
  const { j } = kit
  const [x, y, z] = ball
  f.cone(j(wrist[0], wrist[1], wrist[2] * s, 17 * size), j(x, y, z * s, 16 * size), { ...palm, blend: 0.07 })
  f.cone(j(x + 4, y + 1, (z - 17 * size) * s, 11 * size), j(x + 4, y + 1, (z + 17 * size) * s, 11 * size), {
    ...palm,
    blend: 0.06,
    flow: [-1, -0.3, 0],
  })
  for (let i = 0; i < toes; i++) {
    const [a, b, c] = toe(ball, i, s, shape)
    f.cone(j(a[0], a[1], a[2], 11 * size), j(b[0], b[1], b[2], 9.6 * size), { ...palm, blend: 0.035 })
    f.cone(j(b[0], b[1], b[2], 9.6 * size), j(c[0], c[1], c[2], 7 * size), { ...palm, blend: 0.03 })
  }
}
export function claws(out: Hide, kit: Kit, s: number, ball: V, shape: Paw, long = 1) {
  const { size, toes = 4 } = shape
  const u = kit.k * 100
  for (let i = 0; i < toes; i++) {
    const [, b, c] = toe(ball, i, s, shape)
    const o = kit.at(...lerp(b, c, kit.plan.pelt && kit.cub ? 0.8 + 0.16 * Math.min(1, 1.9 * kit.cub) : 0.8))
    const dir = unit([-1, 0, (i - (toes - 1) / 2) * 0.16 * s])
    const L = 0.29 * size * long * u * (0.8 + 0.2 * kit.age) * (1 - (kit.plan.pelt ? 0.42 : kit.plan.cub?.plumes ? 0.25 : 0.5) * kit.cub)
    const tip = add(add(o, dir, L), [0, 1, 0], -0.055 * size * u)
    tip[1] = Math.max(0.012, tip[1])
    thorn(
      out,
      [add(o, dir, -0.03), add(add(o, dir, L * 0.5), [0, 1, 0], 0.045 * size * u), tip],
      [0.078 * size * u * (1 - 0.25 * kit.cub), 0.062 * size * u * (1 - 0.25 * kit.cub), 0],
      (t) => mixC(mixC(kit.palette.claw, hex('8d7a62'), t ** 2 * 0.7), mixC(hex('4d382a'), hex('2c201a'), t), kit.plan.pelt ? kit.cub : 0),
      { steps: 7, sides: 8, keel: 0.1 },
    )
  }
}
// Chain of tapering masses along the tail.
export function tailMass(f: Field, kit: Kit, joints: [number, number, number, number][], scales: number[], blend = 0.1) {
  joints.slice(1).forEach((p, i) =>
    f.cone(kit.j(...joints[i]), kit.j(...p), {
      part: PART.tail,
      blend,
      scale: scales[Math.min(i, scales.length - 1)],
    }),
  )
}
// Muscle tones shared by scaled hides: dark in the creases and along the
// back, warm where the light catches a full muscle.
export function muscle(kit: Kit, drift = 1) {
  const P = kit.palette
  return (p: V, n: V, open: number, back: number) => {
    const v = 0.5 + 0.5 * Math.sin(p[0] * 4.1 + Math.sin(p[1] * 3.3) * 1.7 + p[2] * 3.7)
    const lit = step(open, 0.42, 0.97)
    let top = mixC(P.deep, P.skin, 0.12 + 0.88 * lit)
    top = mixC(top, P.warm, lit * (0.15 + 0.6 * v) * (1 - back) * drift)
    top = mixC(top, P.deep, 0.62 * back + 0.4 * (1 - back) * step(-v, -0.4, 0))
    return { top, lit, v }
  }
}
