import type { Color } from 'three'
import { knob, type DNA, type Knob } from './dna.ts'

// The adjustable proportions of a dragon. They bend the landmarks it is sculpted
// from (`src/adult/youth.ts`).

const clamp = (t: number) => Math.min(1, Math.max(0, t))
const step = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a))
  return x * x * (3 - 2 * x)
}

// Build and mass each body was drawn with. Any other changes its proportions.
const drawn = [
  [2, 99],
  [1, 112],
  [2, 92],
  [0, 119],
  [2, 84],
  [1, 88],
  [0, 110],
  [2, 121],
  [0, 108],
  [0, 104],
  [0, 100],
  [2, 100],
  [2, 100],
]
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

// Which knobs a body can show. Serpents have no legs, wyverns no arms, and the
// deep-sea body only flippers. A part that was left off has nothing to adjust.
export function adjusts(d: DNA, k: Knob | 'span' | 'horns') {
  if (k === 'arms') return d.body !== 1 && d.body !== 2
  if (k === 'legs') return d.body !== 2 && d.body !== 7
  if (k === 'horns') return d.crown !== 6
  if (k === 'span' || k === 'sweep') return d.wings !== 5
  return true
}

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
