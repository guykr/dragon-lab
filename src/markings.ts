// The bold skin patterns, shared by every age so that a dragon keeps its marks as
// it grows. Space is measured in the units of a body, a few of them long.

// How much of each color a point takes, laid down in this order.
export type Marks = { heart: number; tint: number; pale: number; ink: number }
// What a point belongs to: how far it lies on a leg, how far on the band over the
// shoulders, and whether the body has legs at all.
export type Place = { limb: number; band: number; legs: boolean }

export const PATCHES = 4,
  LEOPARD = 5,
  GIRAFFE = 6,
  ZIGZAG = 7,
  FADE = 8,
  PANDA = 9
export const bold = (pattern: number) => pattern >= PATCHES

const { sin, abs, floor, sqrt, atan2, min, max } = Math
const step = (x: number, a: number, b: number) => {
  const t = min(1, max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const hash = (i: number, j: number, k: number) => {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1103515245)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
// The nearest of the seeds scattered through space: how far it is, how much
// further the next one is, which way it lies and a number of its own.
function cell(x: number, y: number, z: number) {
  const X = floor(x),
    Y = floor(y),
    Z = floor(z)
  let near = 9,
    next = 9,
    id = 0,
    turn = 0
  for (let i = X - 1; i < X + 2; i++)
    for (let j = Y - 1; j < Y + 2; j++)
      for (let k = Z - 1; k < Z + 2; k++) {
        const n = hash(i, j, k)
        const dx = i + 0.15 + 0.7 * n - x,
          dy = j + 0.15 + 0.7 * ((n * 97) % 1) - y,
          dz = k + 0.15 + 0.7 * ((n * 1013) % 1) - z
        const d = dx * dx + dy * dy + dz * dz
        if (d < near) {
          next = near
          near = d
          id = (n * 31) % 1
          turn = atan2(dy, dx + dz)
        } else if (d < next) next = d
      }
  return { near: sqrt(near), edge: sqrt(next) - sqrt(near), id, turn }
}

export function marks(pattern: number, x: number, y: number, z: number, place: Place): Marks {
  const out = { heart: 0, tint: 0, pale: 0, ink: 0 }
  if (pattern === PATCHES) {
    // Two layers of large, crisp blotches, as on a calico cat.
    const a = sin(1.9 * x + 1.2 * sin(1.9 * y + 0.5)) + 0.9 * sin(2.4 * y + 1.2 * sin(1.7 * z + 2) + 0.7) + 0.7 * sin(2.1 * z + 1.4 * x + 1)
    const b = sin(2.3 * x + 1.1 * sin(2.2 * z + 1) + 3.4) + 0.9 * sin(2 * y + 1.3 * sin(1.8 * x) + 2.6) + 0.6 * sin(2.6 * z - x)
    out.pale = step(a, 0.3, 0.4)
    out.ink = step(b, 0.85, 0.95)
  } else if (pattern === LEOPARD) {
    // Broken rings around a darker heart.
    const { near, id, turn } = cell(x / 0.5, y / 0.5, z / 0.5)
    const size = 0.36 + 0.1 * id
    const gap = step(sin(2 * turn + 6.3 * id), -0.95, -0.6)
    out.ink = gap * step(near, size - 0.24, size - 0.16) * (1 - step(near, size, size + 0.07))
    out.heart = 0.7 * (1 - step(near, size - 0.22, size - 0.12))
    out.pale = 0.2 * step(near, size - 0.05, size + 0.05)
  } else if (pattern === GIRAFFE) {
    // Dark tiles with pale seams.
    const { edge, id } = cell(x / 0.62, y / 0.62, z / 0.62)
    out.ink = 0.5 + 0.3 * id
    out.pale = 1 - step(edge, 0.1, 0.18)
  } else if (pattern === ZIGZAG) {
    // Pale lightning around the body, edged in shadow.
    const u = 1.45 * (y + 0.5 * abs(z))
    const w = 1.25 * x + 0.62 * abs(2 * (u - floor(u)) - 1)
    const at = abs(w - floor(w) - 0.5)
    out.pale = 1 - step(at, 0.12, 0.155)
    out.ink = 0.85 * step(at, 0.12, 0.155) * (1 - step(at, 0.21, 0.25))
  } else if (pattern === FADE) {
    // One color melts into another from the shoulders to the tail.
    out.tint = step(x, -0.7, 1.7)
  } else if (pattern === PANDA) {
    // Dark legs and shoulders on a pale coat. A body without legs gets broad rings.
    out.ink = place.legs ? max(place.limb, place.band) : step(sin(2.1 * x + 1.3 * y), 0.1, 0.25)
    out.pale = 1
  }
  // Seams and edges lie over what they cross.
  if (pattern === GIRAFFE || pattern === ZIGZAG) out.ink *= 1 - out.pale
  return out
}
