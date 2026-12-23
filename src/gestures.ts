import * as T from 'three'
import { maturity, random, weaned, type DNA } from './dna.ts'
import type { expression } from './eyes.ts'
import type { Stand } from './legs.ts'
import { solid } from './mesh.ts'

const { sin, PI, abs } = Math
const ease = T.MathUtils.smootherstep

// Offsets a gesture adds to the resting pose. Angles are in radians and
// lengths in the model's own units, so zero everywhere is the resting pose.
const channels = [
  'lift', // the whole body off the ground
  'squash', // crouched when positive, stretched when negative
  'lean', // chest up when negative
  'sway', // side to side around the length of the body
  'turn', // around the vertical axis
  'nod', // muzzle down when positive
  'look', // head to one side
  'tilt', // ear toward the shoulder
  'reach', // head forward
  'hoist', // head up
  'gape', // 0 leaves the jaw to the expression, 1 opens it all the way
  'wing', // wings up
  'late', // the second pair of a seraph, which trails the first
  'spread', // wing tips forward
  'unfurl', // fraction added to the size of the wings
  'tail0', // sideways bend of each tail joint, from root to tip
  'tail1',
  'tail2',
  'curl', // tail up
  'closed', // eyelids
  'squint',
  'raise', // brows
  'wink', // the eyelid nearest the camera
  'crouch', // hips toward the ground, as a fraction of their height
  'rear', // chest up around the hips
  'carry', // forelegs leave the ground with the chest
] as const
// Every limb has a foot to place, in fractions of the height of the hips, and a
// heel and toes to lift or curl. Without arms the forelegs do what arms would.
const limbs = ['fore', 'hind', 'arm'] as const
const joints = ['Fwd', 'Up', 'Out', 'Heel', 'Toe'] as const
export type Channel =
  | (typeof channels)[number]
  | `${(typeof limbs)[number]}${'L' | 'R'}${(typeof joints)[number]}`
const every = [
  ...channels,
  ...limbs.flatMap((a) => (['L', 'R'] as const).flatMap((s) => joints.map((j) => `${a}${s}${j}` as const))),
] as Channel[]
export type Motion = Record<Channel, number>
export const stillness = () => Object.fromEntries(every.map((k) => [k, 0])) as Motion
// Motions add up, so a gesture can play while the dragon walks.
export function blend(a: Motion | undefined, b: Motion | undefined) {
  if (!a || !b) return a ?? b
  const sum = { ...a }
  for (const k of every) sum[k] += b[k]
  return sum
}

// Rise from a to b, rest, then settle from c to d.
const hold = (u: number, a: number, b: number, c: number, d: number) => ease(u, a, b) - ease(u, c, d)
const beat = (u: number, a: number, b: number, c: number) => hold(u, a, b, b, c)

type Move = {
  seconds: number
  // Adds the pose at u, which runs from 0 to 1. Every channel must start and
  // end at rest, because blending relies on it. Heavy dragons have less spring.
  pose: (u: number, m: Motion, side: number, spring: number) => void
}
const wag = (m: Motion, f: (lag: number) => number) => {
  m.tail0 += f(0)
  m.tail1 += f(1)
  m.tail2 += f(2)
}

const moves = {
  // Wings go up and out, chin lifts and the eyes close at the top.
  stretch: {
    seconds: 2.7,
    pose(u, m, side) {
      const dip = beat(u, 0, 0.12, 0.27)
      const open = (u: number) =>
        hold(u, 0.12, 0.42, 0.66, 0.93) * (1 + 0.035 * sin(u * 88) * hold(u, 0.36, 0.46, 0.6, 0.7))
      const o = open(u)
      m.wing += 0.46 * o - 0.09 * dip
      m.late += 0.46 * open(u - 0.05) - 0.09 * dip
      m.spread += 0.13 * o
      m.unfurl += 0.13 * o
      m.nod += 0.07 * dip - 0.21 * o
      m.tilt += side * 0.07 * o
      m.gape += 0.3 * hold(u, 0.32, 0.5, 0.56, 0.74)
      m.closed += 0.94 * hold(u, 0.3, 0.42, 0.62, 0.72)
      m.squash += 0.022 * dip - 0.018 * o
      m.curl += 0.09 * o
      wag(m, (i) => side * (0.03 + 0.03 * i) * hold(u, 0.16 + 0.05 * i, 0.46, 0.64, 0.9))
    },
  },
  // Starts at the head and runs down to the tail, like a wet dog.
  shake: {
    seconds: 1.5,
    pose(u, m, side) {
      const roll = (lag: number) =>
        side * hold(u - lag, 0.06, 0.2, 0.42, 0.86) * sin(2 * PI * 3.6 * (u - lag - 0.06))
      m.look += 0.32 * roll(0)
      m.tilt += 0.29 * roll(0.03)
      m.sway += 0.022 * roll(0.07)
      m.nod += 0.12 * hold(u, 0, 0.16, 0.66, 0.94)
      m.closed += hold(u, 0.05, 0.14, 0.64, 0.8)
      m.wing += 0.05 * hold(u, 0.1, 0.3, 0.6, 1) + 0.045 * abs(roll(0.09)) * hold(u, 0.1, 0.3, 0.6, 1)
      m.late += 0.05 * hold(u, 0.14, 0.34, 0.64, 1)
      wag(m, (i) => (0.035 + 0.03 * i) * roll(0.08 + 0.02 * i))
    },
  },
  // Gathers low, then throws the head up with the jaw open.
  roar: {
    seconds: 2.5,
    pose(u, m, side) {
      const gather = beat(u, 0, 0.17, 0.32)
      const voice = hold(u, 0.18, 0.33, 0.58, 0.82)
      const rumble = voice * sin(u * 132)
      m.nod += 0.17 * gather - 0.27 * voice + 0.008 * rumble + 0.05 * beat(u, 0.7, 0.84, 1)
      m.look += side * (0.13 * voice + 0.035 * voice * sin(u * 21))
      m.reach += 0.1 * voice - 0.06 * gather
      m.gape += hold(u, 0.2, 0.35, 0.56, 0.77) * (0.96 + 0.04 * sin(u * 132))
      m.squint += 0.2 * voice + 0.12 * gather
      m.raise -= 0.08 * voice
      m.lean -= 0.024 * voice
      m.squash += 0.022 * gather - 0.012 * voice
      m.wing += 0.3 * voice - 0.07 * gather
      m.late += 0.3 * hold(u, 0.23, 0.38, 0.62, 0.87) - 0.07 * gather
      m.spread += 0.09 * voice
      m.unfurl += 0.05 * voice
      m.curl += 0.1 * voice
      wag(m, (i) => side * 0.03 * i * voice)
    },
  },
  // A whip that travels from the root of the tail to its tip.
  flick: {
    seconds: 1.7,
    pose(u, m, side) {
      const crack = (v: number) => beat(v, 0, 0.15, 0.32) - 1.35 * beat(v, 0.17, 0.34, 0.52) + 0.5 * beat(v, 0.38, 0.54, 0.75)
      wag(m, (i) => side * (0.13 + 0.11 * i) * crack(u - 0.07 * i))
      m.curl += 0.1 * hold(u, 0.05, 0.26, 0.5, 0.9)
      m.look -= side * 0.09 * hold(u, 0.02, 0.2, 0.55, 0.9)
      m.sway += side * 0.008 * crack(u)
      m.raise += 0.1 * hold(u, 0.05, 0.2, 0.5, 0.8)
    },
  },
  // Caught by surprise, then pleased about it.
  perk: {
    seconds: 1.15,
    pose(u, m, side) {
      const start = hold(u, 0, 0.16, 0.34, 0.66)
      m.nod += 0.11 * beat(u, 0.42, 0.66, 1) - 0.17 * start
      m.tilt += side * 0.15 * hold(u, 0.14, 0.4, 0.62, 1)
      m.lift += 0.05 * beat(u, 0.02, 0.17, 0.36)
      m.squash += 0.03 * beat(u, 0.28, 0.4, 0.62) - 0.03 * beat(u, 0, 0.14, 0.32)
      m.wing += 0.33 * start - 0.05 * beat(u, 0.6, 0.78, 1)
      m.late += 0.33 * hold(u, 0.05, 0.22, 0.4, 0.74)
      m.unfurl += 0.05 * start
      m.gape += 0.36 * hold(u, 0.08, 0.2, 0.4, 0.7)
      m.raise += 0.3 * start
      m.closed += 0.9 * beat(u, 0.44, 0.58, 0.78)
      m.curl += 0.09 * start
      wag(m, (i) => side * (0.05 + 0.03 * i) * hold(u, 0.1, 0.3, 0.5, 1) * sin(u * 19 - i * 0.6))
    },
  },
  // Hatchlings beat their wings as if they might take off.
  flutter: {
    seconds: 1.35,
    pose(u, m, side) {
      const go = hold(u, 0.06, 0.2, 0.62, 0.9)
      m.wing += go * (0.2 + 0.3 * sin(u * 50))
      m.lift += 0.09 * beat(u, 0.26, 0.45, 0.62)
      m.squash += 0.05 * beat(u, 0, 0.14, 0.28) + 0.045 * beat(u, 0.55, 0.68, 0.86)
      m.nod -= 0.1 * go
      m.tilt += side * 0.09 * go
      m.raise += 0.12 * go
    },
  },
  // A bouncy tilt from one side to the other.
  wiggle: {
    seconds: 1.3,
    pose(u, m, side) {
      const go = hold(u, 0, 0.18, 0.62, 1)
      m.sway += side * 0.055 * go * sin(u * 21)
      m.turn += side * 0.09 * go * sin(u * 21 - 0.7)
      m.tilt += side * 0.13 * go * sin(u * 21 - 1.4)
      m.lift += 0.035 * go * sin(u * 21) ** 2
      m.wing += 0.1 * go * (1 + sin(u * 42))
      m.closed += hold(u, 0.2, 0.3, 0.6, 0.7)
    },
  },
  // Crouch, leap, land, bounce once more and beam.
  celebrate: {
    seconds: 1.95,
    pose(u, m, side, spring) {
      const arc = (a: number, b: number) => {
        const v = T.MathUtils.clamp((u - a) / (b - a), 0, 1)
        return 4 * v * (1 - v)
      }
      const cheer = hold(u, 0.12, 0.26, 0.7, 0.98)
      const flaps = (lag: number) => hold(u - lag, 0.1, 0.2, 0.68, 0.92) * sin(2 * PI * 5.2 * (u - lag) + 1.2)
      m.lift += spring * (0.3 * arc(0.17, 0.43) + 0.15 * arc(0.5, 0.69))
      m.squash +=
        0.075 * hold(u, 0, 0.11, 0.13, 0.21) -
        0.05 * hold(u, 0.15, 0.23, 0.32, 0.42) +
        0.07 * beat(u, 0.4, 0.465, 0.54) -
        0.025 * beat(u, 0.5, 0.58, 0.68) +
        0.045 * beat(u, 0.66, 0.73, 0.88)
      m.lean -= 0.05 * spring * hold(u, 0.12, 0.25, 0.34, 0.46)
      m.turn += side * 0.07 * cheer * sin(u * 15)
      m.sway += side * 0.02 * cheer * sin(u * 15 + 1)
      m.nod += 0.13 * beat(u, 0, 0.12, 0.22) - 0.22 * cheer
      m.look += side * 0.15 * cheer * sin(u * 15 - 0.8)
      m.tilt += side * 0.12 * cheer * sin(u * 15 - 1.5)
      m.gape += 0.72 * hold(u, 0.14, 0.27, 0.66, 0.86)
      m.wing += 0.24 * cheer + 0.3 * flaps(0) - 0.09 * beat(u, 0, 0.11, 0.2)
      m.late += 0.24 * cheer + 0.3 * flaps(0.03)
      m.spread += 0.06 * cheer
      m.unfurl += 0.09 * cheer
      m.curl += 0.13 * cheer
      wag(m, (i) => side * (0.1 + 0.055 * i) * cheer * sin(u * 26 - i * 0.7))
      m.closed += hold(u, 0.45, 0.52, 0.73, 0.8)
      m.raise += 0.2 * hold(u, 0.1, 0.22, 0.44, 0.6)
    },
  },
} satisfies Record<string, Move>
export type Gesture = keyof typeof moves
export const gestures = Object.keys(moves) as Gesture[]

type Odds = Partial<Record<Gesture, number>>
// Classic is curious, Griffin proud, Lynx fierce and Eastern wise.
const habits: { gap: number; pace: number; idle: Odds; touched: Odds }[] = [
  { gap: 8, pace: 1.06, idle: { stretch: 1, shake: 1.5, roar: 0.6, flick: 1.5 }, touched: { perk: 2, shake: 1, flick: 0.7 } },
  { gap: 11, pace: 0.95, idle: { stretch: 1.9, shake: 0.8, roar: 0.9, flick: 0.8 }, touched: { perk: 1, stretch: 1, roar: 0.8 } },
  { gap: 9, pace: 1.03, idle: { stretch: 0.9, shake: 0.7, roar: 1.8, flick: 1.3 }, touched: { roar: 2, perk: 0.8, flick: 0.8 } },
  { gap: 13, pace: 0.86, idle: { stretch: 1.2, shake: 0.7, roar: 0.6, flick: 1.2 }, touched: { perk: 1, flick: 1, shake: 0.6 } },
]
const infancy: Odds = { flutter: 1.2, shake: 1, wiggle: 1 }

// Everything a dragon's temperament settles about its gestures. None of it
// draws from the rolls that breeding or the sculpt use.
function actor(d: DNA) {
  const key = Math.imul(d.seed + 6007, 2654435761)
  const rng = random((key ^ (key >>> 15)) >>> 0)
  const age = maturity(d),
    young = !age
  const habit = habits[d.face]
  const odds = (list: Odds): Odds => {
    const o = { ...(weaned(d) ? list : infancy) }
    if (d.wings === 5) {
      if (o.stretch) o.stretch *= 0.5
      if (o.flutter) o.flutter *= 0.3
    }
    // Whelps have more shake than roar in them.
    if (o.roar) o.roar *= 0.35 + 0.65 * age
    return o
  }
  return {
    rng,
    young,
    // Old dragons take their time and move their weight with more care.
    pace: habit.pace * (0.93 + 0.14 * rng()) * (1 - 0.17 * age),
    gap: habit.gap * (0.85 + 0.3 * rng()) * (1 + 0.22 * age) * (young ? 0.85 : 1),
    power: (0.88 + 0.2 * rng()) * (young ? 0.95 : 0.78 + 0.22 * age),
    spring: young ? 0.8 : 1.1 - 0.42 * age,
    idle: odds(habit.idle),
    touched: odds(habit.touched),
  }
}

type Actor = ReturnType<typeof actor>

const fade = 0.3
type Playing = { kind: Gesture; start: number; pace: number; side: number; power: number; released?: number }

// Decides what a dragon does and when. The clock only moves with advance(), so
// the same steps always give the same performance, at any frame rate.
export function performer() {
  let who: Actor | undefined,
    seed = -1
  let clock = 0,
    next = 0,
    held = false,
    last: Gesture | undefined
  let playing: Playing[] = []
  const pause = (who: Actor) => who.gap * (0.55 + 1.1 * who.rng())
  function choose(who: Actor, odds: Odds, attentive = false) {
    const list = (Object.entries(odds) as [Gesture, number][])
      .filter(([k]) => k !== last)
      // A dragon that is watching the cursor would rather not look away.
      .map(([k, n]) => [k, attentive && (k === 'shake' || k === 'roar') ? n * 0.4 : n] as const)
    let x = who.rng() * list.reduce((sum, [, n]) => sum + n, 0)
    return (list.find(([, n]) => (x -= n) < 0) ?? list[0])[0]
  }
  function begin(who: Actor, kind: Gesture, start: number) {
    for (const p of playing) p.released ??= start
    playing.push({ kind, start, pace: who.pace, side: who.rng() < 0.5 ? -1 : 1, power: who.power })
    last = kind
    next = start + moves[kind].seconds / who.pace + pause(who)
    return kind
  }
  const over = (p: Playing) =>
    clock >= p.start + moves[p.kind].seconds / p.pace || (p.released !== undefined && clock >= p.released + fade)
  const busy = () => playing.find((p) => p.released === undefined)
  return {
    // Editing or aging a dragon keeps its gesture going. Another dragon starts
    // from rest. Returns whether this is a different one.
    meet(d: DNA) {
      const changed = d.seed !== seed
      const rng = !changed && who ? who.rng : undefined
      who = actor(d)
      if (rng) who.rng = rng
      else {
        seed = d.seed
        playing = []
        clock = 0
        last = undefined
        next = 3 + 0.5 * pause(who)
      }
      return changed
    },
    // Stills, silhouettes and reduced motion hold the resting pose.
    hold(on: boolean) {
      if (on) playing = []
      else if (held) next = Math.max(next, clock + 2.5)
      held = on
    },
    // Returns a gesture that began by itself during this step.
    advance(dt: number, attentive = false): Gesture | undefined {
      if (held || !who) return
      clock += dt
      playing = playing.filter((p) => !over(p))
      if (clock >= next) return begin(who, choose(who, who.idle, attentive), next)
    },
    // Answer a touch, or play a given gesture. Returns what the dragon does.
    play(kind?: Gesture): Gesture | undefined {
      if (held || !who) return
      const now = busy()
      if (now) {
        const passed = clock - now.start
        // Quick taps don't restart a reaction, and nothing cuts a cheer short.
        if (passed < (now.kind === 'celebrate' ? (kind ? 1 : 1.7) : kind ? 0 : 0.5)) return now.kind
      }
      return begin(who, kind ?? choose(who, who.touched), clock)
    },
    motion(): Motion | undefined {
      if (!who || !playing.length) return
      const sum = stillness()
      for (const p of playing) {
        const u = ((clock - p.start) * p.pace) / moves[p.kind].seconds
        if (u <= 0 || u >= 1) continue
        const m = stillness()
        ;(moves[p.kind] as Move).pose(u, m, p.side, who.spring)
        const weight = p.released === undefined ? 1 : 1 - ease(clock, p.released, p.released + fade)
        // Eyes close all the way, however gently a dragon moves.
        for (const k of every) sum[k] += weight * m[k] * (k === 'closed' ? 1 : p.power)
      }
      return sum
    },
    get current() {
      return busy()?.kind
    },
  }
}

// Layers for the two models. Each expects a fresh resting pose underneath.
export function moveBody(body: T.Object3D, m?: Motion, size = 1, stand?: Stand) {
  if (!m) {
    body.position.set(0, 0, 0)
    body.rotation.set(0, 0, 0)
    body.scale.setScalar(size)
    return
  }
  body.position.set(0, Math.max(0, m.lift) * size, 0)
  body.rotation.set(m.sway, m.turn, m.lean - m.rear)
  if (stand) {
    // The legs fold until the belly lies on the ground.
    let down = Math.min(m.crouch * stand.height, stand.belly),
      rear = m.rear
    const [x, y] = stand.pivot
    // The body goes only as far as the root of the tail stays above ground.
    if (stand.behind && (down > 0 || rear > 0)) {
      const clear = (k: number) =>
        stand.behind!.every(([a, b, , r]) => {
          const low = y + (b - y) * Math.cos(k * rear) - (a - x) * Math.sin(k * rear) - k * down + Math.max(0, m.lift) - r
          return low > Math.min(0, b - r) - 0.1 * stand.height
        })
      let k = clear(1) ? 1 : 0
      if (!k) for (let i = 1; i < 8; i++) if (clear(k + 0.5 ** i)) k += 0.5 ** i
      down *= k
      rear *= k
      body.rotation.z = m.lean - rear
    }
    // Rear around the hips, which then sink as the legs fold.
    const sin = Math.sin(rear),
      cos = Math.cos(rear)
    body.position.x += (x - x * cos - y * sin) * size
    body.position.y += (y + x * sin - y * cos - down) * size
  }
  // Keep the volume while it squashes.
  body.scale.set(1 + 0.5 * m.squash, 1 - m.squash, 1 + 0.5 * m.squash).multiplyScalar(size)
}
const pivot = new T.Vector3()
export function moveHead(head: T.Object3D, mood: ReturnType<ReturnType<typeof expression>>, m?: Motion) {
  if (!m) return
  // Turn at the nape, further back than a glance.
  const back = head.scale.x * 0.42
  head.position.add(pivot.set(back, 0, 0).applyQuaternion(head.quaternion))
  head.rotateY(m.look).rotateZ(m.nod).rotateX(m.tilt)
  head.position.sub(pivot.set(back, 0, 0).applyQuaternion(head.quaternion))
  head.position.x -= m.reach
  head.position.y += m.hoist
  // The eyes stay on their target while the head moves around them.
  mood.x -= 0.21 * T.MathUtils.clamp(m.look, -0.5, 0.5)
  mood.y += 0.19 * T.MathUtils.clamp(m.nod, -0.5, 0.5)
  mood.closed = Math.max(mood.closed, Math.min(1, m.closed))
  mood.wink = Math.max(0, m.wink)
  mood.squint += m.squint
  mood.raise += m.raise
}

// Report clicks and taps, but never the end of an orbit, a pinch or a long press.
export function taps(element: HTMLElement, tapped: (x: number, y: number, touch: boolean) => void) {
  let down: { id: number; x: number; y: number; at: number; slack: number } | undefined
  element.addEventListener('pointerdown', (e) => {
    const touch = e.pointerType === 'touch'
    down =
      e.isPrimary && !e.button
        ? { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, slack: touch ? 10 : 5 }
        : undefined
  })
  const stray = (e: PointerEvent) => !!down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > down.slack
  element.addEventListener('pointermove', (e) => {
    if (stray(e)) down = undefined
  })
  element.addEventListener('pointerup', (e) => {
    const start = down
    if (!start || e.pointerId !== start.id) return
    if (!stray(e) && e.timeStamp - start.at < 450) tapped(start.x, start.y, e.pointerType === 'touch')
    down = undefined
  })
  element.addEventListener('pointercancel', () => (down = undefined))
}

// The nearest point of the posed skin under a spot on screen, if there is one.
// The coat is dense enough to test a sample of its vertices, which is far
// cheaper than intersecting every skinned triangle.
export function touched(root: T.Object3D, camera: T.Camera, spot: T.Vector2, reach: number, aspect: number) {
  root.updateWorldMatrix(true, true)
  camera.updateMatrixWorld()
  const view = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  const p = new T.Vector3(),
    best = new T.Vector3()
  let depth = Infinity
  root.traverseVisible((o) => {
    if (!solid(o)) return
    const { count } = o.geometry.attributes.position
    const stride = Math.max(1, Math.floor(count / 9000))
    for (let i = 0; i < count; i += stride) {
      o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld)
      const { x, y, z } = p
      p.applyMatrix4(view)
      if (p.z >= depth || Math.hypot((p.x - spot.x) * aspect, p.y - spot.y) > reach) continue
      depth = p.z
      best.set(x, y, z)
    }
  })
  return depth < Infinity ? best : undefined
}
