import { random } from '../dna.ts'
import { walk } from '../gait.ts'
import type { Channel, Motion } from '../gestures.ts'
import type { Outcome } from './duel.ts'
import { standing, touch, type Fighter, type Stance } from './fighter.ts'
import { faraway, type Defense, type Style } from './repertoire.ts'

// How a blow looks: what the attacker and its target do, moment by moment. All of it is
// written in the channels of a gesture and in distances that were measured on the two
// dragons, so every attack works for every body and arrives at the foe's skin.
//
// Forelegs never swing far here. Skin around a shoulder stretches when they do.

const { sin, PI, min, max } = Math
const clamp = (x: number, a = 0, b = 1) => min(b, max(a, x))
export const ease = (x: number, a = 0, b = 1) => {
  const t = clamp((x - a) / (b - a))
  return t * t * t * (t * (6 * t - 15) + 10)
}
// Up from a to b, held, and down again from c to d.
export const hold = (x: number, a: number, b: number, c: number, d: number) => ease(x, a, b) - ease(x, c, d)
const beat = (x: number, a: number, b: number, c: number) => hold(x, a, b, b, c)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
type Pose = Partial<Motion>
export function add(m: Motion, pose: Pose, weight = 1) {
  if (weight) for (const [k, v] of Object.entries(pose) as [Channel, number][]) m[k] += v * weight
  return m
}

// Ready to fight, and never quite still. This goes on under everything else.
export function guard(f: Fighter, t: number, m: Motion, much = 1) {
  const s = t * 2.6 + f.corner * 1.9,
    bob = 0.5 + 0.5 * sin(s)
  add(m, { crouch: 0.07 + 0.05 * bob, nod: -0.05 + 0.03 * sin(s - 0.7), hoist: 0.03, wing: 0.14 + 0.05 * sin(s - 0.4), late: 0.1 + 0.05 * sin(s - 0.9), unfurl: 0.05, curl: 0.1 + 0.04 * sin(s - 1), squint: 0.1, tail0: 0.05 * sin(1.3 * s), tail1: 0.09 * sin(1.3 * s - 0.7), tail2: 0.13 * sin(1.3 * s - 1.4) }, much)
  if (f.kind === 'glide' && f.flies) m.lift += 0.09 * much * (1 + sin(s))
  if (f.kind !== 'two') return m
  return add(m, { armLUp: 0.24, armRUp: 0.24, armLFwd: 0.2, armRFwd: 0.2 }, much)
}
// Heights are in the units of the place, the channel is in those of the sculpt.
const up = (f: Fighter, m: Motion, y: number) => void (m.lift += max(0, y) / f.scale)

const coiled: Pose = { crouch: 0.34, lean: 0.06, nod: 0.12, reach: -0.06, wing: 0.26, late: 0.2, squint: 0.26, raise: -0.1, curl: 0.12, foreLFwd: 0.1, foreRFwd: 0.04 }
const flying: Pose = { lean: -0.16, nod: 0.06, reach: 0.12, gape: 0.6, wing: 0.42, late: 0.34, unfurl: 0.12, spread: 0.1, squint: 0.2, curl: 0.1, foreLFwd: 0.3, foreRFwd: 0.22, foreLUp: 0.16, foreRUp: 0.12, hindLFwd: -0.34, hindRFwd: -0.24, hindLHeel: 0.35, hindRHeel: 0.35, armLFwd: 0.4, armRFwd: 0.4, armLUp: 0.4, armRUp: 0.4 }
const striking: Pose = { lean: 0.1, nod: 0.3, reach: 0.16, gape: 0.3, wing: 0.1, late: 0.1, squint: 0.3, foreLFwd: 0.3, foreRFwd: 0.16, foreLUp: 0.1, armLFwd: 0.5, armRFwd: 0.5, armLUp: 0.1, armRUp: 0.1 }
const lowered: Pose = { nod: 0.5, hoist: -0.16, reach: 0.12, lean: 0.06, squint: 0.34, raise: -0.14, wing: -0.06, spread: -0.24, late: -0.04, curl: 0.12 }
const tossed: Pose = { nod: -0.42, hoist: 0.14, reach: 0.14, lean: -0.12, gape: 0.7, wing: 0.24, late: 0.2 }
const drawn: Pose = { nod: -0.3, reach: -0.12, hoist: 0.08, lean: -0.1, wing: 0.34, late: 0.28, unfurl: 0.1, spread: 0.06, squint: 0.16, crouch: 0.06, armLOut: 0.2, armROut: 0.2 }
const pouring: Pose = { nod: 0.1, reach: 0.2, hoist: -0.02, lean: 0.05, gape: 1, wing: 0.18, late: 0.16, squint: 0.34, raise: -0.1, crouch: 0.12, foreLFwd: 0.14, foreLOut: 0.08, foreROut: 0.08, hindRFwd: -0.12 }
const focused: Pose = { nod: -0.18, hoist: 0.12, lean: -0.05, wing: 0.44, late: 0.38, unfurl: 0.16, spread: 0.1, closed: 1, curl: 0.3, crouch: -0.02 }
const released: Pose = { nod: 0.16, reach: 0.16, lean: 0.05, gape: 0.5, wing: 0.1, late: 0.1, spread: 0.2, unfurl: 0.1, squint: 0.24, curl: 0.24, armLFwd: 0.5, armRFwd: 0.5, armLUp: 0.4, armRUp: 0.4 }
const struck: Pose = { lean: -0.17, nod: -0.34, look: 0.3, reach: -0.12, closed: 1, squash: 0.04, wing: 0.4, late: 0.3, crouch: 0.12, curl: 0.2, foreLFwd: 0.1, foreRFwd: 0.14, hindLFwd: 0.14, hindRFwd: 0.08, armLUp: 0.5, armRUp: 0.4, armLOut: 0.3, armROut: 0.3 }
const braced: Pose = { crouch: 0.36, nod: 0.3, hoist: -0.12, reach: -0.1, lean: 0.03, squint: 0.4, wing: 0.04, spread: 0.34, unfurl: 0.06, late: 0.02, foreLFwd: 0.16, foreRFwd: 0.12, foreLOut: 0.08, foreROut: 0.08, hindLFwd: -0.12, armLFwd: 0.5, armRFwd: 0.5, armLUp: 0.5, armRUp: 0.5 }
const reared: Pose = { rear: 0.4, carry: 1, crouch: -0.05, nod: 0.24, gape: 0.4, squint: 0.2, wing: 0.44, late: 0.34, unfurl: 0.12, curl: 0.3, foreLFwd: 0.5, foreLUp: 0.44, foreLToe: 0.8, foreRFwd: 0.34, foreRUp: 0.34, foreRToe: 0.8 }
const stamped: Pose = { crouch: 0.34, squash: 0.05, nod: 0.24, reach: 0.1, gape: 0.6, squint: 0.3, wing: -0.1, late: -0.06, spread: 0.2, foreLOut: 0.12, foreROut: 0.12, armLUp: -0.1, armRUp: -0.1 }
const flat: Pose = { crouch: 1, nod: 0.12, hoist: -0.36, reach: 0.08, squint: 0.4, raise: 0.2, wing: -0.24, late: -0.2, spread: -0.3, curl: -0.06, foreLFwd: 0.42, foreRFwd: 0.36, foreLOut: 0.1, foreROut: 0.1, hindLFwd: 0.24, hindRFwd: 0.2, hindLOut: 0.12, hindROut: 0.12 }
const wrapped: Pose = { crouch: 0.3, nod: 0.36, hoist: -0.16, reach: -0.14, squint: 0.5, wing: 0.3, late: 0.24, spread: 0.95, unfurl: 0.16, curl: 0.16, foreLFwd: 0.1, foreRFwd: 0.1 }
const sweet: Pose = { tilt: 0.36, nod: -0.06, raise: 0.4, hoist: 0.04, wing: 0.06, curl: 0.3, crouch: 0.1, squint: -0.1 }
const smitten: Pose = { tilt: -0.3, nod: 0.1, raise: 0.4, gape: 0.14, squint: -0.1, wing: -0.1, crouch: 0.06 }
const fallen: Pose = { crouch: 1, nod: 0.3, hoist: -0.34, tilt: 0.24, look: 0.3, closed: 1, wing: -0.24, late: -0.2, spread: -0.2, curl: -0.06, tail0: 0.1, tail1: 0.14, tail2: 0.18, foreLFwd: 0.42, foreRFwd: 0.36, hindLFwd: 0.3, hindRFwd: 0.24, hindLOut: 0.12, hindROut: 0.12, armLOut: 0.3, armROut: 0.3 }
const bowed: Pose = { crouch: 0.9, nod: 0.36, hoist: -0.26, reach: 0.1, raise: 0.3, wing: -0.16, late: -0.12, spread: -0.24, curl: -0.04, foreLFwd: 0.44, foreRFwd: 0.38, hindLFwd: 0.24, hindRFwd: 0.2, armLFwd: 0.2, armRFwd: 0.2 }
// How each body goes down. Two legs topple over sideways, long necks come down with the chest.
function defeat(f: Fighter, out: boolean): { pose: Pose; roll: number } {
  const chest = f.kind === 'glide' ? -0.78 : f.kind === 'crawl' ? -0.52 : f.d.body === 12 ? -0.62 : f.kind === 'two' ? -0.72 : -0.12
  if (out && f.kind === 'two') return { roll: 1.36, pose: { closed: 1, nod: 0.5, hoist: -0.1, tilt: 0.16 * f.way, wing: -0.2, late: -0.2, tail1: 0.1, tail2: 0.2, armLOut: 0.3, armROut: 0.3, armLFwd: 0.2, hindLFwd: 0.2, hindRFwd: 0.06, hindLUp: 0.1 } }
  const pose = out ? { ...fallen, look: 0.24 * f.way, tilt: 0.24 * f.way } : { ...bowed }
  pose.rear = out ? chest : 0.72 * chest
  if (chest < -0.3) pose.nod = out ? -0.16 : 0.12
  return { pose: fit(f, pose), roll: 0 }
}
// Flippers lie flat and have no toes to curl.
const fit = (f: Fighter, pose: Pose): Pose => {
  if (f.kind !== 'crawl') return pose
  const { ...own } = pose
  for (const k of Object.keys(own) as Channel[]) {
    if (/^(fore|hind).(Toe|Heel|Up)$/.test(k)) delete own[k]
  }
  return own
}

// One blow, laid out in seconds from its start.
export type Plan = {
  style: Style
  // How long something that was sent goes on after it arrives.
  pour: number
  outcome: Outcome
  last: boolean
  // When the attack sets off, when it arrives, and when both stand in their corners again.
  go: number
  hit: number
  end: number
  // How high it goes on the way.
  peak: number
  distance: number
  attacker: (t: number) => Stance
  target: (t: number) => Stance
}
// Seconds from setting off to arriving.
const travel = (f: Fighter, style: Style, far: number) => {
  if (style === 'charge' || style === 'swipe') return clamp(far / 8.5, 0.55, 0.95)
  if (style === 'spin') return clamp(far / 8, 0.6, 0.95)
  if (style === 'dive') return 1.5
  if (style === 'flop') return 0.95
  if (style === 'flip') return clamp(far / 6.5, 0.72, 0.95)
  if (style === 'storm') return 1.05
  if (style === 'surge') return 0.8
  return faraway(style) ? 0.42 : clamp(far / 9, 0.42, 0.7)
}

// `rally` takes a moment longer to gather. `seed` picks between ways of doing the same.
// `clock` is when it starts, so that breathing goes on from one blow to the next.
export function plan(me: Fighter, foe: Fighter, style: Style, outcome: Outcome, last: boolean, rally: boolean, seed: number, clock = 0, defense?: Defense): Plan {
  const roll = random(seed)
  for (let i = 0; i < 3; i++) roll()
  const side = roll() < 0.5 ? 1 : -1,
    // The head turns a little toward the viewer, so faces can be read.
    near = me.way,
    apart = Math.abs(me.home - foe.home),
    far = faraway(style),
    charmed = outcome === 'charmed',
    missed = outcome === 'dodged',
    guarded = defense?.kind ?? (missed ? 'hop' : 'brace')
  const pose = (p: Pose) => fit(me, p),
    theirs = (p: Pose) => fit(foe, p)

  // The moment of contact, to find how far to go. The foe still stands on guard then.
  const reached = standing()
  guard(me, 0, reached.motion, 0.4)
  const low = foe.tall < 0.75 * me.tall
  if (style === 'charge') add(reached.motion, pose(lowered))
  else if (style === 'spin') add(reached.motion, { curl: 0.12, tail0: 0.1 })
  else add(reached.motion, pose(striking))
  if (low && style !== 'spin') add(reached.motion, { nod: 0.14, crouch: 0.16 })
  if (style === 'spin') reached.turn = PI
  const ready = standing()
  guard(foe, 0, ready.motion)
  const contact = far ? 0 : touch(apart, me.outline(reached, 0.8), foe.outline(ready, min(0.8, 0.1 * foe.tall + 0.12))),
    // Into the foe rather than up to it, or the last bit of air shows from the side.
    depth = (style === 'spin' ? 0.72 : 0.24) * me.scale + 0.06 * min(me.tall, foe.tall),
    // A dome of light keeps it at a distance. A tail has to reach around to touch it at all.
    distance = far ? 0.5 * me.scale : max(0.4, contact + depth - (outcome === 'blocked' && guarded !== 'parry' ? (style === 'spin' ? 0.4 * domed(foe) : depth + domed(foe)) : 0))
  // The tail held out for a parry.
  const swept = (k: number): Pose => ({ tail0: -side * 0.1 * k, tail1: -side * 0.14 * k, tail2: -side * 0.16 * k, curl: 0.1, crouch: 0.12, squint: 0.3, wing: 0.16, look: side * 0.24 })
  // Whoever parries comes just as close as its tail needs.
  let swing = 0
  if (guarded === 'parry' && outcome === 'blocked' && !far) {
    const turned = standing()
    turned.turn = PI
    guard(foe, 0, turned.motion)
    add(turned.motion, swept(0.9))
    swing = clamp(touch(apart, me.outline(reached, 1.4), foe.outline(turned, 1.4)) - distance + 0.3, -1.6, 1.6)
  }
  // The strong take a moment longer to gather, and go on for longer.
  const gather = (far ? (style === 'breath' ? 0.95 : style === 'orbs' || style === 'roar' ? 0.85 : 1.05) + 0.24 * me.vigor : style === 'charge' ? 0.62 : 0.5) + (rally ? 1.15 : 0),
    // Where a charmed one stops: well on its way, and with room to look into those eyes.
    short = far ? distance : max(0.35 * distance, min(0.7 * distance, distance - 0.3 - 0.2 * me.tall)),
    way = charmed && far ? 0.62 : travel(me, style, distance),
    go = gather,
    hit = go + way,
    pour = style === 'breath' ? 0.7 + 0.75 * me.vigor : style === 'gale' ? 0.9 : style === 'fall' ? 0.7 : style === 'surge' ? 0.5 : style === 'orbs' ? 0.64 : style === 'storm' ? 1.1 : style === 'roar' ? 0.75 : style === 'cast' ? 0.2 + 0.5 * me.vigor : 0.3,
    // A dragon with wings may breathe from the air.
    aloft = style === 'breath' && me.flies && roll() < 0.45 ? 0.5 + 0.4 * foe.tall : 0,
    // The quick may spring home with a backward somersault.
    rolls = !far && !missed && me.nimble && me.long < 4.4 && roll() < 0.3
  const peak = style === 'dive' ? max(2.6, 0.7 * foe.tall + 1.6) : style === 'flop' ? 0.65 * foe.tall + 1 : style === 'flip' ? 0.5 * foe.tall + 0.32 * me.long : style === 'charge' || style === 'spin' || style === 'swipe' || far ? 0 : 0.35 + 0.2 * foe.tall
  // Back in the corner, unless this one ends the fight.
  const stay = charmed ? hit + 1.25 : far ? hit + pour : hit + (style === 'swipe' ? 0.66 : 0.34),
    back = stay + (far ? 0.4 : rolls ? 0.72 : 0.62),
    // Whoever slipped away waits until it is over.
    wait = far ? max(0, pour - 0.75) : style === 'swipe' ? 0.24 : 0,
    end = charmed ? back + 0.3 : max(back + 0.25, hit + wait + (outcome === 'great' ? 1.75 : 1.35)) + (last ? 0.9 : 0)
  const overshoot = missed && !far ? 0.35 + 0.1 * foe.long : 0
  // Faster than this lifts the forelegs so high that skin tears at the shoulder, as at takeoff.
  const run = 0.35,
    // A chick shows bare skin under its feathers when it takes long steps.
    steps = me.d.body === 12 && !me.weaned ? 0.6 : 1

  function attacker(t: number): Stance {
    const s = standing(),
      m = s.motion
    guard(me, clock + t, m)
    if (rally) {
      // Shakes itself awake and roars.
      const wake = hold(t, 0.05, 0.4, 0.95, 1.25)
      add(m, pose(tossed), 0.9 * wake)
      add(m, { gape: 0.4, wing: 0.24, late: 0.24, look: 0.04 * near * sin(t * 40), crouch: 0.05 }, wake)
    }
    const from = go - (far ? 0.95 : 0.5)
    m.look += near * 0.16 * (1 - ease(t, go - 0.2, go) + ease(t, back - 0.3, back))
    const u = clamp((t - go) / way),
      home = ease(t, stay, back)
    if (charmed) {
      // It means it, until it meets those eyes: it stops, stares and is all smiles.
      const shock = beat(t, hit - 0.12, hit + 0.1, hit + 0.4),
        love = hold(t, hit + 0.12, hit + 0.45, stay - 0.1, stay + 0.3)
      add(m, { nod: -0.16, hoist: 0.1, raise: 0.4, squint: -0.2, lean: -0.1 }, shock)
      add(m, pose(smitten), love)
      m.sway += 0.03 * love * sin(5 * t)
      wag(m, 0.12 * love, t)
      if (far) {
        // Gathers and lets go as always, and closes its mouth on the rest.
        const calls = style === 'cast' || style === 'fall' || style === 'storm' || style === 'surge',
          rears = style === 'stomp' && me.kind === 'four'
        add(m, pose(calls ? focused : rears ? reared : style === 'stomp' ? coiled : drawn), hold(t, from, go - 0.24, go - 0.1, go + 0.08))
        add(m, pose(calls ? released : style === 'stomp' ? stamped : pouring), hold(t, go - 0.06, go + 0.1, hit - 0.14, hit + 0.12))
        s.ahead = distance * ease(t, go, go + 0.3) * (1 - home)
        return s
      }
    }
    if (style === 'breath') {
      const puffs = me.weaned ? 1 : 0.55 + 0.45 * sin((t - hit) * 2 * PI * 2.6)
      add(m, pose(drawn), hold(t, from, go - 0.1, go, hit))
      const out = hold(t, go + 0.1, hit, stay, back)
      add(m, pose(pouring), out * puffs)
      if (aloft) {
        const air = hold(t, from, go, stay, back)
        up(me, m, aloft * air + 0.06 * air * sin(t * 13))
        add(m, { nod: 0.16, wing: 0.1 + 0.4 * sin(t * 13), late: 0.1 + 0.4 * sin(t * 13 - 0.5), foreLFwd: 0.1, hindLFwd: -0.24, hindRFwd: -0.16, hindLHeel: 0.3, hindRHeel: 0.3 }, air)
      }
      m.nod += out * 0.012 * sin(t * 90)
      m.squash -= 0.03 * hold(t, from, go, go, hit)
      s.ahead = distance * ease(t, go, hit) * (1 - home)
      return s
    }
    if (style === 'gale') {
      // Wings do the work: three strong beats, from the ground for those they cannot lift.
      const flap = hold(t, from, go, stay, back)
      add(m, pose(drawn), 0.7 * flap)
      const beats = sin((t - from) * 2 * PI * 1.7)
      add(m, { wing: 0.42 * beats, late: 0.42 * sin((t - from - 0.05) * 2 * PI * 1.7), spread: 0.16 * beats, unfurl: 0.14, reach: 0.1 * beats }, flap)
      if (me.flies) up(me, m, (0.35 + 0.12 * sin((t - from) * 2 * PI * 1.7 + 1)) * hold(t, go - 0.4, go, stay, back))
      s.ahead = distance * ease(t, go, hit) * (1 - home)
      return s
    }
    if (style === 'orbs') {
      // Three in a row, each with a kick of its own.
      add(m, pose(drawn), hold(t, from, go - 0.1, go - 0.02, go + 0.08))
      for (let i = 0; i < 3; i++) {
        const at = go + 0.3 * i
        if (i) add(m, pose(drawn), 0.6 * beat(t, at - 0.18, at - 0.05, at + 0.02))
        add(m, pose(pouring), beat(t, at - 0.06, at + 0.03, at + 0.2))
      }
      s.ahead = distance * ease(t, go - 0.1, go + 0.1) * (1 - home)
      return s
    }
    if (style === 'roar') {
      const out = hold(t, go - 0.06, go + 0.1, stay - 0.1, back)
      add(m, pose(drawn), hold(t, from, go - 0.12, go - 0.06, go + 0.08))
      add(m, pose(pouring), out)
      add(m, { wing: 0.36, late: 0.3, unfurl: 0.12, nod: -0.1 + 0.016 * sin(t * 80), look: 0.02 * sin(t * 67), foreLOut: 0.08, foreROut: 0.08 }, out)
      s.ahead = distance * ease(t, go, hit) * (1 - home)
      return s
    }
    if (style === 'stomp') {
      // Up, and down with everything it has. Whoever cannot rear leaps instead.
      const down = hold(t, go - 0.08, go + 0.02, stay, back)
      if (me.kind === 'four') add(m, pose(reared), hold(t, from, go - 0.28, go - 0.14, go))
      else {
        const v = clamp((t - go + 0.5) / 0.5)
        add(m, pose(coiled), hold(t, from, go - 0.52, go - 0.5, go - 0.36))
        add(m, pose(flying), hold(t, go - 0.5, go - 0.3, go - 0.12, go))
        up(me, m, (0.5 + 0.4 * me.tall) * 4 * v * (1 - v))
      }
      add(m, pose(stamped), down)
      m.sway += 0.02 * sin(t * 50) * hold(t, go, go + 0.02, go + 0.1, go + 0.4)
      s.ahead = distance * ease(t, go - 0.2, go) * (1 - home)
      return s
    }
    if (style === 'storm') {
      // Calls it up with closed eyes, then drives it on with its wings.
      add(m, pose(focused), hold(t, from, from + 0.5, go, go + 0.2))
      const drive = hold(t, go, go + 0.25, stay, back)
      add(m, pose(released), drive)
      add(m, { wing: 0.24 * sin(t * 9), late: 0.24 * sin(t * 9 - 0.5), look: 0.1 * sin(t * 6), sway: 0.04 * sin(t * 6 + 1), tail0: 0.1 * sin(t * 6), tail1: 0.16 * sin(t * 6 - 0.7) }, drive)
      if (me.flies) up(me, m, (0.4 + 0.3 * me.tall) * hold(t, from, go - 0.1, stay, back))
      s.ahead = distance * ease(t, go, go + 0.4) * (1 - home)
      return s
    }
    if (style === 'cast' || style === 'fall' || style === 'surge') {
      add(m, pose(focused), hold(t, from, from + 0.5, go, go + 0.16))
      add(m, pose(released), hold(t, go, go + 0.22, stay, back))
      if (me.flies) up(me, m, 0.5 * hold(t, from, go - 0.1, stay, back))
      s.ahead = distance * ease(t, go, hit) * (1 - home)
      return s
    }
    const last = distance + overshoot * ease(t, hit - 0.1, hit + 0.12)
    if (charmed) {
      if (style === 'charge' || style === 'spin' || style === 'swipe') {
        // Runs, digs its feet in and slides the last bit.
        if (style === 'charge') add(m, pose(lowered), hold(t, from, go, hit - 0.3, hit - 0.1))
        else add(m, pose(coiled), hold(t, from, go - 0.12, go - 0.05, go + 0.08))
        s.ahead = short * (1 - (1 - u) ** 1.7)
        add(m, walk(me.d, s.ahead * me.cycle(run), (style === 'charge' ? 0.9 : 0.7) * steps * hold(t, go - 0.02, go + 0.1, hit - 0.34, hit - 0.14), run))
        add(m, { crouch: 0.2, lean: -0.1, wing: 0.24, late: 0.2 }, hold(t, hit - 0.3, hit - 0.12, hit, hit + 0.3))
      } else {
        // Jumps, and comes down in front of it instead of on top.
        add(m, pose(coiled), hold(t, from, go - 0.04, go, go + 0.14))
        add(m, pose(flying), hold(t, go, go + 0.4 * way, hit - 0.2, hit - 0.02))
        if (style === 'flip') s.pitch = 2 * PI * ease(u, 0.1, 0.94)
        up(me, m, (style === 'dive' ? 0.8 : 1) * peak * 4 * u * (1 - u))
        if (style === 'dive') add(m, { wing: 0.36 * sin((t - go) * 2 * PI * 3), late: 0.36 * sin((t - go - 0.04) * 2 * PI * 3) }, 4 * u * (1 - u))
        s.ahead = short * u ** 0.9
        if (style === 'vanish') s.hidden = t > go + 0.08 && t < hit - 0.1
        add(m, { crouch: 0.26, squash: 0.05 }, beat(t, hit - 0.04, hit + 0.06, hit + 0.34))
      }
    } else if (style === 'charge') {
      // Paws the ground, then runs with the head down.
      add(m, pose(lowered), hold(t, from, go, hit, hit + 0.12))
      add(m, { crouch: 0.12, foreLFwd: -0.16 * max(0, sin((t - from) * 15)), foreLUp: 0.05 }, hold(t, from, from + 0.12, go - 0.05, go))
      const dash = u ** 1.6
      s.ahead = last * dash
      add(m, walk(me.d, s.ahead * me.cycle(run), steps * hold(t, go - 0.02, go + 0.08, hit - 0.03, hit + 0.1), run))
      add(m, pose(tossed), hold(t, hit - 0.05, hit + 0.13, hit + 0.3, back))
      if (low) add(m, { nod: 0.14, crouch: 0.16 }, hold(t, go, hit, hit, hit + 0.15))
    } else if (style === 'swipe') {
      // Runs up and strikes with one paw after the other.
      // The last bit is a hop, so that no paw has to run and strike at once.
      add(m, pose(coiled), hold(t, from, go - 0.16, go - 0.08, go + 0.06))
      s.ahead = last * u ** 1.4
      if (me.weaned) up(me, m, (0.1 + 0.1 * me.tall) * beat(t, hit - 0.24, hit - 0.1, hit + 0.02))
      add(m, walk(me.d, s.ahead * me.cycle(run), steps * hold(t, go - 0.02, go + 0.08, hit - 0.3, hit - 0.18), run))
      const blow = (at: number, side: number) => {
        const lift = beat(t, at - 0.2, at - 0.09, at),
          down = hold(t, at - 0.07, at, at + 0.07, at + 0.24),
          // The short legs of a hatchling cannot be lifted as far.
          long = me.weaned ? 1 : 0.4,
          [a, b] = side > 0 ? (['foreR', 'armR'] as const) : (['foreL', 'armL'] as const)
        add(m, { [`${a}Up`]: 0.3 * long, [`${a}Fwd`]: 0.06, [`${a}Toe`]: 0.2 * long, [`${b}Up`]: 0.7, [`${b}Out`]: 0.3, look: -0.2 * side, sway: -0.05 * side, lean: -0.12 * long } as Pose, lift)
        add(m, { [`${a}Up`]: 0.08, [`${a}Fwd`]: 0.24, [`${b}Up`]: 0.2, [`${b}Fwd`]: 0.7, look: 0.22 * side, sway: 0.06 * side, lean: 0.05, nod: 0.12, gape: 0.4, wing: 0.16 } as Pose, down)
      }
      blow(hit, side)
      blow(hit + 0.28, -side)
      add(m, pose(striking), (me.weaned ? 0.35 : 0.2) * hold(t, hit - 0.12, hit, hit + 0.44, back))
      if (low) add(m, { nod: 0.14, crouch: 0.16 }, hold(t, go, hit, hit + 0.3, hit + 0.5))
    } else if (style === 'spin') {
      add(m, pose(coiled), hold(t, from, go - 0.05, go, go + 0.2))
      s.ahead = last * ease(u, 0, 0.8)
      add(m, walk(me.d, s.ahead * me.cycle(run), 0.8 * steps * hold(t, go, go + 0.1, hit - 0.2, hit), run))
      // Half way around at the moment of contact, with the tail whipping after.
      const v = clamp((t - go - 0.3 * way) / (0.7 * way + 0.42)),
        half = (0.7 * way) / (0.7 * way + 0.42)
      const angle = v < half ? 0.5 * (v / half) ** 1.7 : 0.5 + 0.5 * (1 - (1 - (v - half) / (1 - half)) ** 2)
      s.turn = side * 2 * PI * angle
      const whip = hold(t, go + 0.25 * way, hit - 0.1, hit + 0.05, hit + 0.4)
      add(m, { tail0: -side * 0.2, tail1: -side * 0.3, tail2: -side * 0.34, curl: 0.12, sway: side * 0.06, look: side * 0.3, squint: 0.2, wing: 0.2, late: 0.16, crouch: 0.1 }, whip)
      up(me, m, 0.22 * me.scale * hold(t, go + 0.2 * way, hit - 0.12, hit + 0.1, hit + 0.42))
    } else if (style === 'dive') {
      // Up with a few beats, a breath of stillness at the top, and down.
      const rise = ease(t, go, go + 0.85),
        drop = clamp((t - go - 1.02) / (way - 1.02)) ** 1.8
      add(m, pose(coiled), hold(t, from, go - 0.04, go, go + 0.18))
      add(m, pose(flying), hold(t, go, go + 0.3, hit - 0.06, hit + 0.1) * (1 - 0.35 * drop))
      const flap = hold(t, go, go + 0.12, go + 0.85, go + 1.05)
      add(m, { wing: 0.36 * sin((t - go) * 2 * PI * 3), late: 0.36 * sin((t - go - 0.04) * 2 * PI * 3) }, flap)
      add(m, { lean: 0.34, nod: 0.16, wing: 0.24, spread: -0.4, late: 0.2 }, hold(t, go + 0.95, hit - 0.2, hit - 0.06, hit + 0.08))
      up(me, m, peak * rise * (1 - drop) + 0.3 * drop * (1 - ease(t, hit, hit + 0.16)))
      s.ahead = last * (0.18 * rise + 0.82 * drop)
      add(m, pose(striking), hold(t, hit - 0.08, hit, hit + 0.16, back))
    } else {
      add(m, pose(coiled), hold(t, from, go - 0.04, go, go + 0.14))
      const arc = 4 * u * (1 - u)
      add(m, pose(flying), hold(t, go, go + 0.45 * way, hit - 0.12, hit + 0.05))
      add(m, pose(striking), hold(t, hit - 0.14, hit, hit + 0.18, back))
      // Once around, head first, and down with its whole weight.
      if (style === 'flip') {
        s.pitch = 2 * PI * ease(u, 0.1, 0.94)
        add(m, { crouch: 0.2, nod: 0.3, curl: 0.3, wing: -0.2 }, hold(t, go, go + 0.3 * way, go + 0.7 * way, hit - 0.04))
      }
      if (style === 'flop') add(m, { lean: 0.2, wing: 0.3, nod: -0.2 }, hold(t, go + 0.4 * way, hit - 0.1, hit, hit + 0.2))
      up(me, m, peak * arc)
      s.ahead = last * u ** 0.9
      if (low) add(m, { nod: 0.14, crouch: 0.16 }, hold(t, hit - 0.1, hit, hit + 0.1, hit + 0.25))
      if (style === 'vanish') s.hidden = t > go + 0.08 && t < hit - 0.1
    }
    if (home > 0) {
      // Springs back to its corner.
      const v = clamp((t - stay) / (back - stay))
      s.ahead *= 1 - home
      up(me, m, (0.28 + 0.12 * me.tall + (rolls ? 0.3 * me.long : 0)) * 4 * v * (1 - v))
      if (rolls) s.pitch = -2 * PI * ease(v, 0.08, 0.92)
      add(m, { wing: 0.3, late: 0.24, lean: -0.08, hindLFwd: 0.14, hindRFwd: 0.1 }, 4 * v * (1 - v))
      add(m, { crouch: 0.2, squash: 0.04 }, beat(t, back - 0.06, back + 0.06, back + 0.28))
    }
    return s
  }

  const lies = defeat(foe, true)
  if (last && lies.roll) foe.settle(add(standing().motion, lies.pose))
  const heavy = clamp(me.tall / foe.tall, 0.6, 1.5),
    push = { hit: 1, great: 1.9, blocked: 0.32, dodged: 0, charmed: 0 }[outcome] * heavy * (last ? 1.25 : 1) * (0.7 + 0.5 * me.vigor),
    hurt = outcome === 'hit' || outcome === 'great',
    // A great blow by someone strong sends the other one heels over head, a storm lifts it
    // off its feet and a tail whirls it around.
    tumbles = outcome === 'great' && me.vigor > 0.4 && style !== 'storm' && foe.kind !== 'glide',
    lifted = hurt && style === 'storm' ? 0.7 + 0.6 * foe.tall : 0,
    whirled = hurt && style === 'spin' && !tumbles,
    hop = { hit: 0.2, great: 0.62, blocked: 0, dodged: 0, charmed: 0 }[outcome] * heavy + (tumbles ? 0.3 * foe.long : 0)
  function target(t: number): Stance {
    const s = standing(),
      m = s.motion,
      r = t - hit,
      toward = foe.way
    guard(foe, clock + t, m, last ? 1 - ease(r, 0.3, 1) : 1)
    m.look += toward * 0.16 * (1 - ease(r, -0.5, -0.2) + ease(r, 0.9, 1.3))
    if (charmed) {
      const eyes = hold(t, hit - 0.7, hit - 0.4, end - 0.7, end - 0.2)
      add(m, { ...sweet, tilt: 0.36 * toward }, eyes)
      m.sway += 0.025 * eyes * sin(7 * t)
      wag(m, 0.12 * eyes, t)
      return s
    }
    if (missed) {
      const over = 0.75 + wait
      // Pleased with itself.
      add(m, { nod: -0.12, raise: 0.2, tilt: 0.14 * toward }, hold(r, over - 0.3, over - 0.05, over + 0.25, over + 0.55))
      if (guarded === 'duck') {
        // Flat on the sand while it passes overhead.
        const down = hold(r, -0.34, -0.08, far ? pour : 0.3, over + 0.2)
        m.gape *= 1 - down
        add(m, theirs(flat), down)
        if (foe.kind !== 'four') m.rear -= 0.3 * down
        return s
      }
      if (guarded === 'fly') {
        // Straight up, and down again when the way is free.
        const air = hold(r, -0.5, -0.06, over - 0.15, over + 0.35)
        up(foe, m, (0.5 + 0.55 * foe.tall + (far ? 0.4 : 0.75) * me.tall) * air)
        s.ahead = -0.3 * air
        add(m, theirs(coiled), 0.7 * hold(r, -0.7, -0.52, -0.5, -0.34))
        add(m, theirs(flying), 0.55 * air)
        m.gape -= 0.3 * air
        add(m, { wing: 0.1 + 0.42 * sin(r * 14), late: 0.1 + 0.42 * sin(r * 14 - 0.5), nod: 0.14 }, air)
        add(m, { squash: 0.05, crouch: 0.2 }, beat(r, over + 0.28, over + 0.38, over + 0.6))
        return s
      }
      const out = ease(r, -0.32, 0.22) - ease(r, over, over + 0.55)
      if (r > over) add(m, walk(foe.d, r * 1.6, 0.5 * hold(r, over, over + 0.1, over + 0.45, over + 0.55)))
      if (guarded === 'blink') {
        // Gone in a puff, and there again a little further away.
        s.hidden = r > -0.1 && r < 0.3 + (far ? min(0.4, pour) : 0.1)
        const away = r < -0.1 ? 0 : 1 - ease(r, over + 0.1, over + 0.55)
        s.aside = side * (0.9 + 0.45 * me.box.max.z) * away * (far ? 0.75 : 1)
        s.ahead = -0.8 * away
        add(m, theirs(focused), hold(r, -0.5, -0.2, 0.3, 0.8))
        return s
      }
      // Out of the way at the very last moment.
      const flips = guarded === 'flip',
        v = clamp((r + 0.32) / (flips ? 0.7 : 0.62)),
        arc = 4 * v * (1 - v)
      add(m, theirs(coiled), 0.7 * hold(r, -0.6, -0.36, -0.32, -0.16))
      add(m, theirs(flying), 0.8 * arc)
      m.gape -= 0.4 * arc
      if (foe.winged) m.wing += 0.3 * arc * sin(r * 26)
      up(foe, m, (0.5 + 0.3 * foe.tall + (flips ? 0.3 * foe.long : 0)) * arc * (far && foe.flies && !flips ? 1.6 : 1))
      if (flips) s.pitch = -2 * PI * ease(v, 0.05, 0.95)
      s.aside = side * (0.9 + 0.45 * me.box.max.z) * out * (far ? 0.75 : 1) * (flips ? 0.6 : 1)
      s.ahead = -(flips ? 0.9 + 0.25 * foe.long : 0.5) * out
      add(m, { squash: 0.05, crouch: 0.16 }, beat(r, 0.24, 0.34, 0.6))
      return s
    }
    if (outcome === 'blocked') {
      const long = far ? pour : style === 'swipe' ? 0.6 : 0.35
      const shove = ease(r, 0, 0.3) - ease(r, long + 0.45, long + 0.95)
      s.ahead = -push * shove
      m.sway += 0.02 * sin(r * 60) * hold(r, 0, 0.02, 0.1, 0.4)
      if (guarded === 'parry') {
        // Turns once, with the tail out at the moment it counts.
        const spin = ease(r, -0.42, 0.42)
        s.turn = side * 2 * PI * spin
        s.ahead += swing * hold(r, -0.4, -0.04, 0.08, 0.5)
        add(m, swept(1), hold(r, -0.4, -0.12, 0.1, 0.42))
        if (far) for (const k of [0.3, 0.6]) add(m, { nod: -0.24, hoist: 0.08, wing: 0.2 }, beat(r, k - 0.12, k, k + 0.18))
        return s
      }
      if (guarded === 'clash') {
        // Answers with a breath of its own.
        add(m, theirs(drawn), hold(r, -0.95, -0.45, -0.4, -0.22))
        add(m, theirs(pouring), hold(r, -0.4, -0.24, long, long + 0.35))
        m.nod += 0.012 * sin(r * 90) * hold(r, -0.3, -0.2, long, long + 0.2)
        return s
      }
      add(m, theirs(guarded === 'wings' ? wrapped : guarded === 'curl' ? { ...flat, closed: 1, nod: 0.4, curl: 0.3, tail0: 0.24, tail1: 0.32, tail2: 0.36 } : braced), hold(r, -0.46, -0.14, long, long + 0.45))
      return s
    }
    // Hit. A stream keeps pushing for as long as it lasts.
    const long = far ? pour * 0.8 : 0
    // It flies off at once and slides to a stop.
    const slide = 1 - (1 - clamp(r / ((last ? 0.55 : 0.42) + long))) ** (far ? 1.6 : 2.6),
      back = slide - (last ? 0 : ease(r, 0.75 + long, 1.3 + long))
    s.ahead = -push * back
    if (r <= 0) return s
    const pain = hold(r, -0.01, 0.06, 0.3 + long, 0.8 + long)
    add(m, { ...theirs(struck), look: -toward * 0.3 }, pain * (outcome === 'great' ? 1.2 : 1.05))
    m.closed = min(1, m.closed)
    m.look += 0.1 * toward * sin(r * 34) * hold(r, 0.05, 0.12, 0.2 + long, 0.6 + long)
    if (far) m.sway += 0.03 * sin(r * 46) * hold(r, 0, 0.08, long, long + 0.2)
    const v = clamp(r / (tumbles ? 0.62 : 0.5))
    up(foe, m, hop * 4 * v * (1 - v))
    if (tumbles) s.pitch = -2 * PI * ease(v, 0.04, 0.92)
    if (whirled) s.turn = side * 2 * PI * ease(r, 0, 0.75)
    if (lifted) {
      const air = hold(r, 0, 0.4, pour - 0.1, pour + 0.28)
      up(foe, m, lifted * air + 0.08 * air * sin(r * 11))
      s.turn = side * 4 * PI * ease(r, 0, pour + 0.2)
      add(m, { hindLFwd: -0.3, hindRFwd: 0.2, foreLFwd: 0.2, foreRFwd: -0.1, wing: 0.2 * sin(r * 17) }, air)
    }
    add(m, { crouch: 0.22, squash: 0.05 }, hop > 0.3 ? beat(r, 0.44, tumbles ? 0.64 : 0.54, 0.9) : 0)
    if (!last && r > 0.75 + long) add(m, walk(foe.d, (push - s.ahead) * foe.cycle(0), 0.8 * hold(r, 0.75 + long, 0.85 + long, 1.2 + long, 1.3 + long)))
    if (last) {
      // Sways, and goes down.
      const down = ease(r, 0.55 + long, 1.35 + long)
      m.sway += 0.06 * toward * sin(r * 6) * hold(r, 0.3, 0.6, 0.9 + long, 1.3 + long)
      for (const k of Object.keys(m) as Channel[]) if (k !== 'lift') m[k] *= 1 - down
      add(m, lies.pose, down)
      s.roll = lies.roll * ease(r, 0.75 + long, 1.32 + long)
    }
    return s
  }
  return { style, pour, outcome, last, go, hit, end, peak, distance, attacker, target }
}
// How far in front of its skin a dragon holds the light that guards it.
export const domed = (f: Fighter) => 0.08 + 0.13 * f.tall
const wag = (m: Motion, much: number, t: number) => {
  m.tail0 += much * sin(t * 13)
  m.tail1 += 1.3 * much * sin(t * 13 - 0.6)
  m.tail2 += 1.5 * much * sin(t * 13 - 1.2)
}
// What a beaten dragon does afterwards, `since` it began to change from lying to bowing.
export function beaten(f: Fighter, t: number, since: number): Pick<Stance, 'motion' | 'roll'> {
  const motion = standing().motion,
    b = ease(since, 0.2, 1.5),
    down = defeat(f, true)
  add(motion, down.pose, 1 - b)
  add(motion, defeat(f, false).pose, b)
  motion.nod += 0.02 * sin(t * 1.7)
  return { motion, roll: down.roll * (1 - b) }
}
