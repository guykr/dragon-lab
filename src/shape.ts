import type { Color } from 'three'
import { builds as born, knob, type DNA, type Knob } from './dna.ts'
import type { V } from './mesh.ts'

// The adjustable proportions of a dragon. They bend the landmarks it is sculpted
// from (`src/adult/youth.ts`).

const clamp = (t: number) => Math.min(1, Math.max(0, t))
const step = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a))
  return x * x * (3 - 2 * x)
}

// Build and mass each body was drawn with. Any other changes its proportions.
const drawn = [99, 112, 92, 119, 84, 88, 110, 121, 108, 104, 100, 100, 100].map((size, i) => [born[i], size])
// Titans are thick and short in the neck, prowlers lean and low to the ground,
// regals tall with a long neck.
const builds = [
  { girth: 0.14, neck: 0.16, legs: 0 },
  { girth: -0.12, neck: 0.05, legs: -0.24 },
  { girth: 0, neck: -0.1, legs: 0.14 },
]
// Mass relative to the drawn one, which hatchlings keep as they are.
export const mass = (d: DNA) => {
  const [, size] = drawn[d.body]
  return Math.sqrt(size / 100) * (d.size / size) ** 0.9
}
export function physique(d: DNA) {
  const [build, size] = drawn[d.body]
  const a = builds[d.build],
    b = builds[build]
  return {
    stout: 1 + (size - 100) / 420 + [0.045, -0.035, 0][build] + (a.girth - b.girth) + (d.size - size) / 185,
    neck: a.neck - b.neck,
    legs: a.legs - b.legs,
  }
}

// One plain word for the figure those sliders make.
export function look(d: DNA) {
  const over = (k: Knob) => knob(d, k) - 100
  const wide = { Brawny: over('chest'), Round: over('belly'), Sturdy: Math.max(over('hips'), over('limbs')) },
    [most, much] = Object.entries(wide).sort((a, b) => b[1] - a[1])[0],
    long = { Tall: Math.max(over('neck'), adjusts(d, 'legs') ? over('legs') : -99), Long: over('trunk') },
    [way, far] = Object.entries(long).sort((a, b) => b[1] - a[1])[0]
  if (much >= 10 && much >= far) return most
  if (far >= 10) return way
  return Object.values(wide).reduce((a, b) => a + b, 0) <= -24 ? 'Lean' : 'Balanced'
}

// Which knobs a body can show. Serpents have no legs, wyverns no arms, and the
// deep-sea body only flippers. A part that was left off has nothing to adjust.
export function adjusts(d: DNA, k: Knob | 'span' | 'horns') {
  if (k === 'arms') return d.body !== 1 && d.body !== 2
  if (k === 'legs') return d.body !== 2 && d.body !== 7
  if (k === 'limbs') return d.body !== 2
  if (k === 'horns') return d.crown !== 6
  if (k === 'span' || k === 'sweep') return d.wings !== 5
  return true
}

// Where each body carries its chest, belly and hips, in pixels of its own sheet.
// Serpents have more than one place for the belly, along the coil.
type Place = [number, number, number?]
interface Torso {
  chest: Place[]
  belly: Place[]
  hips: Place[]
  // Skipper stands upright, so his trunk grows up instead of back.
  tall?: boolean
  // The stretch of trunk that gives way, where it is not all from chest to hips.
  give?: [number, number]
}
const torsos: Torso[] = [
  { chest: [[700, 590]], belly: [[778, 600]], hips: [[862, 598]] },
  { chest: [[700, 560]], belly: [[772, 584]], hips: [[850, 598]], give: [690, 770] },
  { chest: [[686, 500]], belly: [[664, 650, 12], [770, 748, 100], [900, 754, 126]], hips: [[1012, 755, 0]] },
  { chest: [[705, 640]], belly: [[785, 645]], hips: [[884, 652]] },
  { chest: [[658, 610]], belly: [[770, 688, 10]], hips: [[884, 640], [985, 540]] },
  { chest: [[680, 540]], belly: [[850, 645]], hips: [[985, 666]], give: [760, 985] },
  { chest: [[698, 604]], belly: [[780, 612]], hips: [[866, 606]] },
  { chest: [[694, 628]], belly: [[790, 682]], hips: [[920, 702]] },
  { chest: [[704, 636]], belly: [[794, 630]], hips: [[882, 648]] },
  { chest: [[698, 604]], belly: [[784, 602]], hips: [[872, 616]] },
  { chest: [[690, 626]], belly: [[766, 640]], hips: [[866, 650]] },
  { chest: [[672, 548]], belly: [[694, 636]], hips: [[768, 708]], tall: true },
  { chest: [[640, 630]], belly: [[728, 706]], hips: [[846, 784]] },
]
// Skipper and the gryphon stand differently before they are grown.
const young: Record<number, Torso> = {
  11: { chest: [[686, 600]], belly: [[684, 720]], hips: [[757, 770]], tall: true },
  12: { chest: [[694, 680]], belly: [[760, 764]], hips: [[850, 760]] },
}
// How much of the widening each body holds back as a hatchling. A stout one with its
// head low would grow over its own face. A slight one takes more to show it.
const chubby = [-0.35, 0, 0.35, 0.5, -0.2, 0.15, 0, 0.35, 0.5, 0.2, 0, 0.2, -0.05]
const upright: Torso = { chest: [[660, 660]], belly: [[785, 702]], hips: [[890, 700]] }

// How the mass is spread: what the sliders for chest, belly, hips, limbs, tail and
// length do to a body. Undefined while all of them rest.
const spread = ['chest', 'belly', 'hips', 'limbs', 'trunk', 'neck', 'heft'] as const
export function figure(d: DNA, cub: number, up: boolean, youth = 0) {
  if (spread.every((k) => knob(d, k) === 100)) return
  const grow = (k: Knob, much: number) => {
    const n = (knob(d, k) - 100) / 40
    return Math.exp(much * n * (1 + youth * (n > 0 ? -chubby[d.body] : 0.6)))
  }
  const own = up && d.body === 12 ? upright : torsos[d.body],
    cubs = young[d.body]
  const mix = (a: Place[], b?: Place[]) => a.map(([x, y, z = 0], i): V => (b ? [x + (b[i][0] - x) * cub, y + (b[i][1] - y) * cub, z] : [x, y, z]))
  const places = (['chest', 'belly', 'hips'] as const).map((k) => mix(own[k], cubs?.[k]))
  const girth = [grow('chest', 0.46), grow('belly', 0.6), grow('hips', 0.48)]
  const [[cx, cy]] = places[0],
    [hx, hy] = places[2][0]
  // Share of each region at a point, and how far off the nearest one is. `at` tells
  // where a landmark ended up, `unit` how large a pixel is there.
  const shares = (p: V, at: (p: V) => V = (q) => q, unit = 1) => {
    let near = Infinity
    const w = places.map((list) => {
      const far = Math.min(...list.map((q) => Math.hypot(...at(q).map((v, i) => (i < 2 ? v - p[i] : Math.abs(p[i]) - Math.abs(v)))))) / unit
      near = Math.min(near, far)
      return 1 / (far * far + 300) ** 2
    })
    const sum = w[0] + w[1] + w[2]
    return { near, w: w.map((v) => v / sum) }
  }
  const mean = (w: number[]) => Math.exp(w.reduce((sum, v, i) => sum + v * Math.log(girth[i]), 0))
  // Front and hind legs of the young nearly touch, and Skipper's hands hang right
  // above his hips. The trunk grows a little to make room for thicker ones.
  const room = youth * Math.min(0.3, 0.3 * Math.max(0, girth[2] * grow('limbs', 0.5) - 1))
  const long = 0.85 * (knob(d, 'trunk') / 100 - 1) + room
  const [g0, g1] = own.give ?? (own.tall ? [0, 1] : [cx + 10, hx - 10])
  const run = (hx - cx) ** 2 + (hy - cy) ** 2
  return {
    neck: knob(d, 'neck') / 100 - 1,
    hip: [hx, hy] as [number, number],
    limbs: grow('limbs', 0.5),
    tail: grow('heft', 0.62),
    room: Math.max(1, ...girth, grow('limbs', 0.5)),
    shares,
    mean,
    // Hips and tail move away from the chest, evenly around the middle.
    shift(x: number, y: number): [number, number] {
      const t = own.tall ? clamp(((x - cx) * (hx - cx) + (y - cy) * (hy - cy)) / run) : clamp((x - g0) / (g1 - g0))
      return [long * (hx - cx) * (t - 0.5), own.tall ? long * (hy - cy) * (1 - t) : 0]
    },
    // Legs stand further apart under a wider body. The short arms of the young lie
    // against it and have to move all the way out with it.
    width(p: V) {
      const { near, w } = shares(p)
      return 1 + ((0.55 + 0.6 * youth) * (mean(w) - 1) + 0.22 * (grow('limbs', 0.5) - 1)) * Math.exp(-((Math.max(0, near - 130) / 120) ** 2))
    },
  }
}
export type Figure = NonNullable<ReturnType<typeof figure>>

// Legs of the grown bodies: where the front and hind pairs stand and how high
// above the ground they leave the trunk, in pixels of the body's own sheet.
const stands: Partial<Record<number, [number, number, number, number]>> = {
  0: [720, 850, 135, 150],
  1: [0, 1, 150, 150],
  3: [700, 870, 95, 105],
  4: [668, 874, 140, 138],
  5: [0, 1, 200, 200],
  6: [710, 870, 125, 140],
  8: [700, 885, 98, 110],
  9: [710, 870, 122, 135],
  10: [705, 830, 118, 115],
  11: [0, 1, 170, 170],
  12: [665, 830, 155, 100],
}
const FOOT = 26
const reach = (k: number) => (k > 0 ? 1.4 : 1.1) * k
// How far a body landmark rises when the legs under it grow.
export function stance(d: DNA, ground: number, legs: number) {
  const stand = stands[d.body]
  const front = reach(knob(d, 'arms') / 100 - 1 + legs),
    hind = reach(knob(d, 'legs') / 100 - 1 + legs)
  if (!stand || (!front && !hind)) return () => 0
  const [x0, x1, a, b] = stand
  return (x: number, y: number) => {
    const t = step(x, x0, x1),
      height = a + (b - a) * t
    return (front * a * (1 - t) + hind * b * t) * clamp((ground - y - FOOT) / (height - FOOT))
  }
}

// Turn a pigment around the color wheel. Grays take on one shared tint as they
// go, so the hue shows on a silver coat without splitting it into two colors.
export function turn(color: Color, hue: number) {
  const { s, l } = color.getHSL({ h: 0, s: 0, l: 0 })
  const far = Math.min(1, Math.abs(hue) / 60)
  const tint = color.clone().setHSL((0.58 + hue / 360) % 1, 0.32 * far, l)
  return color.offsetHSL(hue / 360, 0, 0).lerp(tint, far * Math.max(0, 1 - s / 0.25))
}
