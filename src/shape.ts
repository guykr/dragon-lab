import type { BufferGeometry, Color, Group, Mesh } from 'three'
import { knob, type DNA, type Knob } from './dna.ts'
import type { V } from './mesh.ts'

// The adjustable proportions of a dragon. A grown one bends the landmarks it is
// sculpted from (`src/adult/youth.ts`), a hatchling its finished geometry.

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
  const young = !d.generation
  if (k === 'arms') return d.body !== 1 && d.body !== 2 && !(young && d.body === 4)
  if (k === 'legs') return d.body !== 2 && d.body !== 4 && d.body !== 7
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

// The same for a hatchling, in model space.
export function youngStance(d: DNA, h: number) {
  const insect = d.body === 5
  if (d.body === 2 || d.body === 4 || d.body === 7) return
  // Cubs share one trunk, so their build shows in how they stand.
  const build = d.body >= 10 ? 0.8 * physique(d).legs : 0
  const lift = (k: 'arms' | 'legs') => {
    const n = knob(d, k) / 100 - 1
    return (insect ? 1.1 : n > 0 ? 1.15 : 0.62) * n + build
  }
  const hind = lift('legs'),
    front = d.body === 1 || d.body === 11 ? hind : lift('arms')
  if (!front && !hind) return
  const foot = insect ? 0.1 : 0.19,
    top = insect ? 1.2 : 0.47 * h
  return (x: number, y: number) => {
    const t = step(x, -0.6, 0.6)
    return (front + (hind - front) * t) * clamp((y - foot) / (top - foot))
  }
}
export function raise(root: Group, rise: (x: number, y: number) => number) {
  for (const child of root.children) {
    if (child.position.lengthSq()) child.position.y += rise(child.position.x, child.position.y)
    else
      child.traverse((o) => {
        if ((o as Mesh).isMesh) warp((o as Mesh).geometry, ([x, y, z]) => [x, y + rise(x, y), z])
      })
  }
}
// Fins of the deep-sea hatchling widen away from its flanks.
export function flipper(geometry: BufferGeometry, k: number) {
  warp(geometry, ([x, y, z]) => [x, y, z * (1 + (k - 1) * step(Math.abs(z), 0.5, 1.1))])
}

// Draw the muzzle of a hatchling out or in, sparing the sockets and the brow.
export function muzzle(geometry: BufferGeometry, k: number, wide: number) {
  if (k === 1) return
  const gain = (k - 1) * (k > 1 ? 1.5 : 1.1)
  // The weight never varies along the muzzle, so shortening cannot fold it.
  const inner = 0.63 - 0.19 * wide,
    under = 0.07 - 0.28 * wide
  warp(geometry, ([x, y, z]) => {
    const ahead = -x - 0.7
    if (ahead <= 0) return [x, y, z]
    const eye = step(Math.abs(z), inner - 0.36, inner) * step(y, under - 0.36, under)
    return [x - gain * ahead * (1 - eye) * (1 - step(y, 0.3, 0.7)), y, z]
  })
}

// Move every vertex and tilt its normal with the surface around it.
function warp(geometry: BufferGeometry, move: (p: V) => V) {
  const { position, normal } = geometry.attributes
  const E = 0.004
  for (let i = 0; i < position.count; i++) {
    const p: V = [position.getX(i), position.getY(i), position.getZ(i)]
    const q = move(p)
    if (q[0] === p[0] && q[1] === p[1] && q[2] === p[2]) continue
    position.setXYZ(i, ...q)
    if (!normal) continue
    // Carry two tangents along instead of inverting the Jacobian.
    const n: V = [normal.getX(i), normal.getY(i), normal.getZ(i)]
    const a: V = Math.abs(n[1]) < 0.8 ? [-n[2], 0, n[0]] : [0, n[2], -n[1]]
    const b: V = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]]
    const [u, v] = [a, b].map((t) => {
      const r = move([p[0] + t[0] * E, p[1] + t[1] * E, p[2] + t[2] * E])
      return [r[0] - q[0], r[1] - q[1], r[2] - q[2]]
    })
    const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const size = Math.hypot(...m)
    if (size > 1e-12) normal.setXYZ(i, m[0] / size, m[1] / size, m[2] / size)
  }
  position.needsUpdate = true
}

// Turn a pigment around the color wheel. Grays take on one shared tint as they
// go, so the hue shows on a silver coat without splitting it into two colors.
export function turn(color: Color, hue: number) {
  const { s, l } = color.getHSL({ h: 0, s: 0, l: 0 })
  const far = Math.min(1, Math.abs(hue) / 60)
  const tint = color.clone().setHSL((0.58 + hue / 360) % 1, 0.32 * far, l)
  return color.offsetHSL(hue / 360, 0, 0).lerp(tint, far * Math.max(0, 1 - s / 0.25))
}
