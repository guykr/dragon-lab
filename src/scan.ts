import { bites, eye, eyes, jaw, slots } from './teeth.ts'

// Find a dragon card in a picture and read its teeth: from a downloaded card, a
// small recompressed copy, or a photo taken at an angle in uneven light.
export type Gray = { data: Uint8Array | Uint8ClampedArray; width: number; height: number }
export type Point = { x: number; y: number }
type Eye = Point & { unit: number; hits: number }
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

// A line through the middle of an eye crosses dark, light, dark, light and
// dark in the proportions 1 1 3 1 1.
function eyeLike(runs: number[], slack = 0.62) {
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
  const unit = eyeLike(runs)
  return unit ? { unit, shift: runs[2] / 2 - before + 0.5 } : undefined
}
function eyesIn(bits: Bits): Eye[] {
  const { dark, width, height } = bits,
    found: Eye[] = []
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
      if (now && eyeLike(runs)) {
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
  return found.sort((a, b) => b.hits / b.unit - a.hits / a.unit).slice(0, 16)
}

// Four eyes on the corners of a card, seen from any side, likeliest first. They
// come in order around the card. The first two are the ends of a short edge.
const [wide, tall] = [eyes[1].x - eyes[0].x, eyes[2].y - eyes[1].y]
function corners(list: Eye[]) {
  const sets: { at: Point[]; doubt: number }[] = []
  const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
  const consider = (four: Point[], unit: number, doubt: number) => {
    const mid = { x: four.reduce((n, p) => n + p.x, 0) / 4, y: four.reduce((n, p) => n + p.y, 0) / 4 }
    const ring = [...four].sort((p, q) => Math.atan2(p.y - mid.y, p.x - mid.x) - Math.atan2(q.y - mid.y, q.x - mid.x))
    const sides = ring.map((p, i) => far(p, ring[(i + 1) % 4]))
    for (let i = 0; i < 4; i++) {
      const [p, q, r] = [ring[i], ring[(i + 1) % 4], ring[(i + 2) % 4]]
      const bend = (q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x)
      // Corners turn one way, and none is close to flat.
      if (bend < 0.45 * sides[i] * sides[(i + 1) % 4]) return
    }
    const uneven = (a: number, b: number) => Math.max(a, b) / Math.min(a, b)
    const skew = Math.max(uneven(sides[0], sides[2]), uneven(sides[1], sides[3]))
    if (skew > 1.7) return
    for (const turn of [0, 1]) {
      const short = (sides[turn] + sides[turn + 2]) / 2,
        long = (sides[turn + 1] + sides[(turn + 3) % 4]) / 2
      const shape = uneven(short / long, wide / tall),
        size = uneven(short / unit, wide / eye.unit)
      if (shape > 1.6 || size > 1.7) continue
      const at = [...ring.slice(turn), ...ring.slice(0, turn)]
      sets.push({ at, doubt: doubt + (skew - 1) + 2 * (shape - 1) + (size - 1) })
    }
  }
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++)
      for (let k = j + 1; k < list.length; k++) {
        const three = [list[i], list[j], list[k]],
          units = three.map((f) => f.unit),
          spread = Math.max(...units) / Math.min(...units)
        if (spread > 2) continue
        const unit = (units[0] + units[1] + units[2]) / 3
        for (let l = k + 1; l < list.length; l++) {
          const other = list[l].unit / unit
          if (other < 2 && other > 0.5) consider([...three, list[l]], unit, spread - 1)
        }
        // A thumb may cover one eye. The other three still show where it is.
        for (let c = 0; c < 3; c++) {
          const [a, o, b] = [three[c], three[(c + 1) % 3], three[(c + 2) % 3]]
          consider([a, o, b, { x: a.x + b.x - o.x, y: a.y + b.y - o.y }], unit, spread + 1)
        }
      }
  return sets.sort((a, b) => a.doubt - b.doubt).slice(0, 10)
}

// The plane through four points: solves for the map from card to picture.
type Map = (x: number, y: number) => Point
function plane(card: readonly Point[], pixels: Point[]): Map | undefined {
  const rows = card.flatMap(({ x, y }, i) => {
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

// Compare what lies along the middle of every pair of teeth with each pair that
// could be there. Card and picture never line up quite: paper bends and lenses
// curve. So on the second try each stretch of the frame finds its own place.
const { cell, cells } = jaw
const shapes = bites.map(([outer, inner]) => Array.from({ length: cells }, (_, c) => +(c < outer || c >= cells - inner)))
function read({ data, width, height }: Gray, map: Map, adapt: boolean) {
  const shifts = adapt ? [-0.5, -0.375, -0.25, -0.125, 0, 0.125, 0.25, 0.375, 0.5].flatMap((a) => [-1.5, -1, -0.5, 0, 0.5, 1, 1.5].map((o) => [a, o])) : [[0, 0]]
  const look = (i: number, [a, o]: number[]) => {
    const s = slots[i]
    return Array.from({ length: cells }, (_, c) => {
      let sum = 0
      for (const [da, dc] of [[-0.1, 0], [0.1, 0], [0, -0.22], [0, 0.22]]) {
        const deep = (c + 0.5 + o + dc) * cell,
          side = (a + da) * s.pitch
        const p = map(s.x + s.out[0] * deep + s.along[0] * side, s.y + s.out[1] * deep + s.along[1] * side)
        const x = Math.min(width - 1, Math.max(0, Math.floor(p.x))),
          y = Math.min(height - 1, Math.max(0, Math.floor(p.y)))
        sum += data[y * width + x]
      }
      return sum / 4
    })
  }
  const plain = slots.map((_, i) => look(i, [0, 0]))
  // Neighbors along one edge share their light.
  const edge = (i: number) => (i < jaw.across ? 0 : i < jaw.across + jaw.down ? 1 : i < 2 * jaw.across + jaw.down ? 2 : 3)
  const near = (i: number, reach: number) => slots.map((_, j) => j).filter((j) => Math.abs(j - i) <= reach && edge(j) === edge(i))
  const tones = slots.map((_, i) => {
    const all = near(i, 6).flatMap((j) => plain[j]).sort((p, q) => p - q)
    return [all[Math.floor(all.length * 0.12)], all[Math.floor(all.length * 0.86)]]
  })
  const judge = (i: number, values: number[]) => {
    const [dark, light] = tones[i],
      span = Math.max(8, light - dark)
    let best = 0,
      least = Infinity
    for (const [k, shape] of shapes.entries()) {
      let off = 0
      for (let c = 0; c < cells; c++) off += Math.abs(Math.min(1.2, Math.max(-0.2, (values[c] - dark) / span)) - shape[c])
      if (off < least) {
        least = off
        best = k
      }
    }
    return { best, least }
  }
  if (!adapt) {
    const all = plain.map((values, i) => judge(i, values))
    return { teeth: all.map((t) => t.best), doubt: all.reduce((n, t) => n + t.least, 0) / all.length }
  }
  const all = slots.map((_, i) => shifts.map((shift) => judge(i, look(i, shift))))
  const places = slots.map((_, i) => {
    const group = near(i, 5)
    let best = 0,
      least = Infinity
    shifts.forEach(([a, o], k) => {
      const off = group.reduce((n, j) => n + all[j][k].least, 0) / group.length + 0.12 * Math.hypot(2 * a, o)
      if (off < least) {
        least = off
        best = k
      }
    })
    return best
  })
  return { teeth: places.map((k, i) => all[i][k].best), doubt: places.reduce((n, k, i) => n + all[i][k].least, 0) / places.length }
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
// `seen` tells a card that would not read from a picture without one, and `ring`
// is where its corners lie. `marks` are the corner eyes in view, also when there
// are too few of them for a card. `check` judges a row of teeth and answers with
// what they mean.
export type Mark = { x: number; y: number; unit: number }
export type Scan<Result> = { result?: Result; seen: boolean; ring?: Point[]; marks: Mark[] }
// A real eye is met by nearly every line through its middle, three units tall.
// Grain makes small ones, on a scale where no card could be read.
const sure = 1.8,
  grain = 2.2
export function scan<Result>(image: Gray, check: (teeth: number[]) => Result | undefined, thorough = true): Scan<Result> {
  const small = halve(image)
  let ring: Point[] | undefined,
    marks: Mark[] = []
  const passes: [Gray, number, number][] = [
    [small, 0.05, 0.96],
    [image, 0.05, 0.96],
    [image, 0.02, 0.97],
    [image, 0.14, 0.88],
    [small, 0.12, 0.9],
  ]
  for (const [view, reach, bias] of passes.slice(0, thorough ? 5 : 2)) {
    const bits = ink(view, Math.max(7, Math.round(reach * Math.max(view.width, view.height))), bias)
    const found = eyesIn(bits),
      zoom = image.width / view.width,
      clear = found.filter((f) => f.hits > sure * f.unit && f.unit * zoom > grain)
    if (clear.length > marks.length) marks = clear.map(({ x, y, unit }) => ({ x: x * zoom, y: y * zoom, unit: unit * zoom }))
    for (const { at } of corners(found)) {
      for (const [turn, flip] of [[0, false], [2, false], [0, true], [2, true]] as const) {
        const four = [0, 1, 2, 3].map((i) => at[(turn + (flip ? 5 - i : i)) % 4])
        const map = plane(eyes, four)
        if (!map) continue
        for (const adapt of [false, true]) {
          const { teeth, doubt } = read(view, map, adapt)
          // A real frame scores well under one at once. Anything else that
          // happens to have four round marks scores above two.
          if (doubt > 1.6) break
          ring ??= four.map((p) => ({ x: p.x * zoom, y: p.y * zoom }))
          const result = check(teeth)
          if (result !== undefined) return { result, seen: true, ring, marks }
        }
      }
    }
  }
  return { seen: !!ring, ring, marks }
}
