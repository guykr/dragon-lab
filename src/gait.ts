import { maturity, weaned, type DNA } from './dna.ts'
import { stillness, type Channel, type Motion } from './gestures.ts'

const { sin, cos, PI } = Math
const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// How a body gets around. A serpent has no legs to walk on, so it glides.
export type Gait = 'four' | 'two' | 'crawl' | 'glide'
export const gaitOf = (d: DNA): Gait =>
  d.body === 1 || d.body === 11 ? 'two' : d.body === 7 ? 'crawl' : d.body === 2 ? 'glide' : 'four'

// The grown gryphon is sculpted sitting. To walk it needs its other body, on its feet.
export const rises = (d: DNA) => d.body === 12 && weaned(d)

const heavy = [3, 8, 9]
// Lengths are fractions of the height of the hips, times are in cycles.
function manner(d: DNA) {
  const age = maturity(d),
    kind = gaitOf(d)
  const slow = heavy.includes(d.body) ? 1.18 : d.body === 5 ? 0.86 : 1
  const stride = { four: 0.58, two: 0.74, crawl: 0.21, glide: 0.9 }[kind] * (0.8 + 0.2 * age) * (d.body === 5 ? 0.7 : 1)
  return {
    age,
    kind,
    stride,
    duty: { four: 0.62, two: 0.58, crawl: 0.6, glide: 1 }[kind],
    lift: { four: 0.2, two: 0.22, crawl: 0.1, glide: 0 }[kind],
    period: (0.66 + 0.68 * age) * slow * (kind === 'glide' ? 2.1 : kind === 'crawl' ? 1.25 : 1),
  }
}
// Seconds in a cycle, and hip heights covered per second, so the ground can pass
// exactly as fast as the feet that stand on it.
export function pace(d: DNA, run = 0) {
  const { stride, duty, period } = manner(d)
  return { period, speed: (stride * (1 + 0.7 * run)) / ((duty - 0.16 * run) * period) }
}

type Foot = { fwd: number; up: number; heel: number; toe: number }
// One foot through its cycle: planted and carried back, then lifted and swung.
function step(u: number, stride: number, duty: number, lift: number): Foot {
  u -= Math.floor(u)
  if (u < duty) {
    const s = u / duty
    return { fwd: stride * (0.5 - s), up: 0, heel: 0.42 * smooth(s, 0.62, 1), toe: 0 }
  }
  const q = (u - duty) / (1 - duty)
  // Leave and meet the ground at its own speed, so nothing jerks.
  const slope = (-stride * (1 - duty)) / duty
  const h = q * q * (3 - 2 * q)
  return {
    fwd: stride * (h - 0.5) + slope * (q * (1 - q) ** 2 - q * q * (1 - q)),
    up: lift * sin(PI * q ** 0.85) ** 1.8,
    heel: 0.42 * (1 - smooth(q, 0, 0.55)) - 0.16 * smooth(q, 0.5, 0.8) * (1 - smooth(q, 0.86, 1)),
    toe: 0.42 * smooth(q, 0, 0.25) * (1 - smooth(q, 0.3, 0.75)) - 0.2 * smooth(q, 0.6, 0.85) * (1 - smooth(q, 0.88, 1)),
  }
}

// The whole dragon at one moment of its walk, in the channels of a gesture.
// `amount` eases it in from standing. Faster gaits take longer, higher steps.
export function walk(d: DNA, phase: number, amount = 1, run = 0): Motion {
  const m = stillness()
  if (!amount) return m
  const { age, kind, stride, duty, lift } = manner(d)
  const c = 2 * PI * phase,
    bounce = 1 - 0.45 * age,
    mass = heavy.includes(d.body) ? 1.3 : 1
  const set = (limb: 'fore' | 'hind', side: 'L' | 'R', at: number) => {
    const f = step(phase + at, stride * (1 + 0.7 * run), duty - 0.16 * run, lift * (1 + 0.9 * run))
    m[`${limb}${side}Fwd`] = f.fwd + (kind === 'crawl' ? 0.07 : 0)
    m[`${limb}${side}Up`] = f.up
    // Flippers row flat along the ground. They lie almost straight, so they reach
    // forward rather than back, and the short ones of a pup are drawn in.
    m[`${limb}${side}Heel`] = f.heel * (kind === 'crawl' ? 0.15 : 1)
    m[`${limb}${side}Toe`] = kind === 'crawl' ? 0 : f.toe
    if (kind === 'crawl') m[`${limb}${side}Out`] = 0.35 * f.up + 0.3 * Math.max(0, f.fwd) - 0.15 * (1 - age) ** 2
  }
  const tail = (wide: number, lag: number, at = 0) => {
    for (const i of [0, 1, 2] as const) m[`tail${i}`] = wide * (1 + 0.5 * i) * sin(c - lag * i + at)
  }
  if (kind === 'glide') {
    m.lift = 0.16 + 0.05 * sin(c)
    m.sway = 0.05 * sin(c - 0.6)
    m.turn = 0.07 * sin(c)
    m.lean = -0.03 + 0.03 * cos(c)
    m.look = -0.08 * sin(c - 0.4)
    m.nod = 0.05 * sin(c + 0.8)
    m.wing = 0.12 + 0.2 * sin(2 * c)
    m.late = 0.12 + 0.2 * sin(2 * c - 0.5)
    m.curl = 0.08 * sin(c - 1)
    tail(0.17, 0.9)
    for (const s of ['L', 'R'] as const) {
      m[`arm${s}Fwd`] = 0.24 * sin(c + (s === 'L' ? 0 : PI))
      m[`arm${s}Up`] = 0.1 * cos(c + (s === 'L' ? 0 : PI))
    }
  } else if (kind === 'two') {
    set('hind', 'L', 0)
    set('hind', 'R', 0.5)
    // The trunk is lowest with both feet down and tips over the one that stands.
    m.crouch = 0.07 + 0.028 * bounce * cos(2 * c - 0.5)
    m.sway = 0.045 * bounce * sin(c + 0.35)
    m.turn = -0.075 * cos(c)
    m.look = 0.07 * cos(c - 0.3)
    m.lean = 0.03 + 0.015 * sin(2 * c) + 0.08 * run
    m.nod = -0.02 + 0.045 * sin(2 * c + 0.9)
    m.tilt = -0.03 * bounce * sin(c)
    for (const [s, at] of [['L', 0], ['R', PI]] as const) {
      m[`arm${s}Fwd`] = 0.08 - 0.26 * cos(c + at)
      m[`arm${s}Up`] = 0.08 + 0.05 * cos(c + at)
    }
    tail(0.1, 0.7, 0.6)
  } else {
    // Hind, fore, hind, fore: each front foot leaves as the hind one arrives.
    // The young trot, with opposite corners nearly together.
    const early = kind === 'crawl' ? 0.44 : 0.25 + 0.15 * (1 - age) + 0.22 * run
    set('hind', 'L', 0)
    set('fore', 'L', 1 - early)
    set('hind', 'R', 0.5)
    set('fore', 'R', 0.5 - early)
    m.crouch = (kind === 'crawl' ? 0.17 : 0.085) + 0.016 * bounce * mass * cos(2 * c - 0.4)
    m.sway = (kind === 'crawl' ? 0.05 : 0.026) * bounce * mass * sin(c + 0.5)
    m.turn = -0.034 * cos(c)
    m.look = 0.034 * cos(c - 0.3)
    m.lean = 0.012 * sin(2 * c + 0.6)
    m.nod = 0.01 + 0.036 * mass * sin(2 * c + 1.5)
    m.tilt = -0.05 * (1 - age) * sin(c)
    // The young wag as they go.
    tail(age ? 0.085 : 0.15, 0.75, 0.4)
  }
  if (kind !== 'glide') {
    m.wing = 0.03 * sin(2 * c - 0.6) * bounce - 0.02
    m.late = 0.03 * sin(2 * c - 1.1) * bounce - 0.02
    m.curl = 0.05 + 0.025 * sin(2 * c - 0.8)
  }
  if (amount < 1) for (const k of Object.keys(m) as Channel[]) m[k] *= amount
  return m
}
