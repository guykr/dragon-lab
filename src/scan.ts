import { decode, sizes, type Matrix } from './qr.ts'

// Find the code of a dragon card in a picture: a downloaded card, a small
// recompressed copy, or a photo taken at an angle in uneven light.
export type Gray = { data: Uint8Array | Uint8ClampedArray; width: number; height: number }
type Point = { x: number; y: number }
type Finder = Point & { unit: number; hits: number }
type Bits = { dark: Uint8Array; width: number; height: number }

// Dark means darker than its surroundings, so shade across a photo cancels out.
function ink({ data, width, height }: Gray, reach: number, bias: number): Bits {
  const sums = new Uint32Array((width + 1) * (height + 1)),
    row = width + 1
  for (let y = 0; y < height; y++)
    for (let x = 0, line = 0; x < width; x++) {
      line += data[y * width + x]
      sums[(y + 1) * row + x + 1] = sums[y * row + x + 1] + line
    }
  const dark = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - reach),
      low = Math.min(height, y + reach + 1)
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - reach),
        right = Math.min(width, x + reach + 1)
      const total = sums[low * row + right] - sums[top * row + right] - sums[low * row + left] + sums[top * row + left]
      dark[y * width + x] = +(data[y * width + x] * (low - top) * (right - left) < bias * total)
    }
  }
  return { dark, width, height }
}

// A line through the middle of a finder crosses dark, light, dark, light and
// dark in the proportions 1 1 3 1 1.
function finderLike(runs: number[], slack = 0.62) {
  const unit = (runs[0] + runs[1] + runs[2] + runs[3] + runs[4]) / 7
  if (unit < 0.9 || runs.some((n) => !n)) return 0
  const off = slack * unit + 0.4
  return Math.abs(runs[2] - 3 * unit) < 2.2 * off && [0, 1, 3, 4].every((i) => Math.abs(runs[i] - unit) < off) ? unit : 0
}
// Measure those runs from a point outward and return the middle of the center.
function cross({ dark, width, height }: Bits, x: number, y: number, dx: number, dy: number) {
  const runs = [0, 0, 0, 0, 0]
  const walk = (sign: number) => {
    let px = x + (sign > 0 ? dx : 0),
      py = y + (sign > 0 ? dy : 0)
    for (const [i, want] of [1, 0, 1].entries())
      for (; px >= 0 && py >= 0 && px < width && py < height && dark[py * width + px] === want; px += sign * dx, py += sign * dy)
        runs[2 + sign * i]++
    return sign
  }
  walk(-1)
  const before = runs[2]
  walk(1)
  const unit = finderLike(runs)
  return unit ? { unit, shift: runs[2] / 2 - before + 0.5 } : undefined
}
function finders(bits: Bits): Finder[] {
  const { dark, width, height } = bits,
    found: Finder[] = []
  for (let y = 0; y < height; y++) {
    const runs = [0, 0, 0, 0, 0]
    let now = 0
    for (let x = 0; x <= width; x++) {
      const c = x < width ? dark[y * width + x] : 0
      if (c === now && x < width) {
        runs[4]++
        continue
      }
      // A dark run just ended.
      if (now && finderLike(runs)) {
        const cx = Math.round(x - runs[4] - runs[3] - runs[2] / 2 - 0.5)
        const down = cross(bits, cx, y, 0, 1)
        if (down) {
          const cy = Math.round(y + down.shift),
            over = cross(bits, cx, Math.min(height - 1, Math.max(0, cy)), 1, 0)
          if (over && Math.max(over.unit, down.unit) < 2 * Math.min(over.unit, down.unit)) {
            const at = { x: cx + over.shift + 0.5, y: y + down.shift + 0.5, unit: (over.unit + down.unit) / 2 }
            const twin = found.find((f) => Math.hypot(f.x - at.x, f.y - at.y) < 2 * f.unit)
            if (twin) {
              const n = twin.hits++
              for (const k of ['x', 'y', 'unit'] as const) twin[k] = (twin[k] * n + at[k]) / (n + 1)
            } else found.push({ ...at, hits: 1 })
          }
        }
      }
      runs.shift()
      runs.push(1)
      now = c
    }
  }
  return found.sort((a, b) => b.hits / b.unit - a.hits / a.unit).slice(0, 14)
}

// Three finders on the corners of a square, seen from any side. The first is
// the corner, and the other two follow clockwise.
function corners(list: Finder[]) {
  const sets: { at: [Finder, Finder, Finder]; doubt: number }[] = []
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++)
      for (let k = j + 1; k < list.length; k++) {
        const three = [list[i], list[j], list[k]],
          units = three.map((f) => f.unit)
        const spread = Math.max(...units) / Math.min(...units)
        if (spread > 1.9) continue
        for (let c = 0; c < 3; c++) {
          const [a, b, o] = [three[(c + 1) % 3], three[(c + 2) % 3], three[c]]
          const ax = a.x - o.x,
            ay = a.y - o.y,
            bx = b.x - o.x,
            by = b.y - o.y
          const la = Math.hypot(ax, ay),
            lb = Math.hypot(bx, by),
            skew = Math.abs(ax * bx + ay * by) / (la * lb),
            legs = Math.max(la, lb) / Math.min(la, lb),
            span = (la + lb) / 2 / ((units[0] + units[1] + units[2]) / 3)
          if (skew > 0.5 || legs > 1.8 || span < 18 || span > 52) continue
          sets.push({
            at: ax * by - ay * bx > 0 ? [o, a, b] : [o, b, a],
            doubt: skew + (legs - 1) + (spread - 1) + Math.abs(span - 32) / 40,
          })
        }
      }
  return sets.sort((a, b) => a.doubt - b.doubt).slice(0, 12)
}

// The plane through four points: solves for the map from cells to pixels.
function plane(cells: Point[], pixels: Point[]) {
  const rows = cells.flatMap(({ x, y }, i) => {
    const p = pixels[i]
    return [
      [x, y, 1, 0, 0, 0, -x * p.x, -y * p.x, p.x],
      [0, 0, 0, x, y, 1, -x * p.y, -y * p.y, p.y],
    ]
  })
  for (let i = 0; i < 8; i++) {
    let best = i
    for (let r = i; r < 8; r++) if (Math.abs(rows[r][i]) > Math.abs(rows[best][i])) best = r
    ;[rows[i], rows[best]] = [rows[best], rows[i]]
    if (Math.abs(rows[i][i]) < 1e-9) return
    for (let r = 0; r < 8; r++) {
      if (r === i) continue
      const f = rows[r][i] / rows[i][i]
      for (let c = i; c < 9; c++) rows[r][c] -= f * rows[i][c]
    }
  }
  const [a, b, c, d, e, f, g, h] = rows.map((r, i) => r[8] / r[i])
  return (x: number, y: number): Point => {
    const w = g * x + h * y + 1
    return { x: (a * x + b * y + c) / w, y: (d * x + e * y + f) / w }
  }
}

// The alignment mark near the fourth corner shows how the card tilts.
function anchors(bits: Bits, [o, a, b]: Point[], size: number): Point[] {
  const { dark, width, height } = bits,
    n = size - 7
  const ux = (a.x - o.x) / n,
    uy = (a.y - o.y) / n,
    vx = (b.x - o.x) / n,
    vy = (b.y - o.y) / n
  const place = (u: number, v: number) => ({ x: o.x + u * ux + v * vx, y: o.y + u * uy + v * vy })
  const list: (Point & { score: number })[] = []
  const home = n - 3
  for (let du = -7; du <= 7; du += 0.25)
    for (let dv = -7; dv <= 7; dv += 0.25) {
      let score = 0
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++) {
          const p = place(home + du + i, home + dv + j),
            x = Math.floor(p.x),
            y = Math.floor(p.y)
          if (x < 0 || y < 0 || x >= width || y >= height) continue
          score += +(dark[y * width + x] === +(Math.max(Math.abs(i), Math.abs(j)) !== 1))
        }
      if (score > 19) list.push({ ...place(home + du, home + dv), score: score - 0.12 * Math.hypot(du, dv) })
    }
  list.sort((p, q) => q.score - p.score)
  // Neighboring hits belong to one mark, so take the middle of each group.
  const unit = Math.hypot(ux, uy),
    groups: Point[] = []
  for (const p of list) {
    if (groups.length === 4) break
    if (groups.some((g) => Math.hypot(g.x - p.x, g.y - p.y) < 1.5 * unit)) continue
    const near = list.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < unit && q.score > p.score - 1.2)
    groups.push({ x: near.reduce((s, q) => s + q.x, 0) / near.length, y: near.reduce((s, q) => s + q.y, 0) / near.length })
  }
  // Without a mark, assume the card lies flat.
  return [...groups, place(home, home)]
}
function sample({ dark, width, height }: Bits, at: (x: number, y: number) => Point, size: number): Matrix | undefined {
  const cells = new Uint8Array(size * size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let votes = 0
      for (const [i, j] of [[0, 0], [-0.2, 0], [0.2, 0], [0, -0.2], [0, 0.2]]) {
        const p = at(x + 0.5 + i, y + 0.5 + j),
          px = Math.floor(p.x),
          py = Math.floor(p.y)
        if (!(px >= 0 && py >= 0 && px < width && py < height)) return
        votes += dark[py * width + px]
      }
      cells[y * size + x] = +(votes > 2)
    }
  return { size, dark: cells }
}
// Averaging neighbors settles the grain of a photo taken in dim light.
function halve({ data, width, height }: Gray): Gray {
  const w = width >> 1,
    h = height >> 1,
    small = new Uint8Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const at = 2 * (y * width + x)
      small[y * w + x] = (data[at] + data[at + 1] + data[at + width] + data[at + width + 1]) >> 2
    }
  return { data: small, width: w, height: h }
}
// `seen` tells a code that would not read from a picture without one.
export type Scan = { text?: string; seen: boolean }
export function scan(image: Gray, thorough = true): Scan {
  const small = halve(image)
  let seen = false
  const passes: [Gray, number, number][] = [
    [image, 0.06, 0.92],
    [small, 0.06, 0.95],
    [image, 0.025, 0.95],
    [image, 0.14, 0.85],
    [small, 0.14, 0.9],
  ]
  for (const [view, reach, bias] of passes.slice(0, thorough ? 5 : 2)) {
    const bits = ink(view, Math.max(7, Math.round(reach * Math.max(view.width, view.height))), bias)
    for (const { at: [o, a, b] } of corners(finders(bits))) {
      seen = true
      // A selfie camera may have mirrored the card.
      for (const three of [[o, a, b], [o, b, a]])
        for (const size of sizes)
          for (const mark of anchors(bits, three, size)) {
            const map = plane(
              [{ x: 3.5, y: 3.5 }, { x: size - 3.5, y: 3.5 }, { x: 3.5, y: size - 3.5 }, { x: size - 6.5, y: size - 6.5 }],
              [...three, mark],
            )
            const matrix = map && sample(bits, map, size)
            const text = matrix && decode(matrix)
            if (text !== undefined) return { text, seen }
          }
    }
  }
  return { seen }
}
