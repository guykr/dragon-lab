import { bites, cardSize, eye, eyes, girth, jaw, slots } from './teeth.ts'

// Find a dragon card in a picture and read its teeth: from a downloaded card, a
// small recompressed copy, a photo taken at an angle in uneven light, or frame
// by frame from a camera that is never quite sharp.
export type Gray = { data: Uint8Array | Uint8ClampedArray; width: number; height: number }
export type Point = { x: number; y: number }
export type Mark = Point & { unit: number }
type Eye = Mark & { score: number }

// --- The corner eyes: dark, light, dark and light rings around one middle. Out
// of focus they melt into a dark spot with a light halo.
const looks = [1.62, 1.94] // The width of a ring, in pixels, that the search looks for.
const patterns = [
  { middle: 0, rings: [[0.95, 0], [2, 0.92], [3, 0], [4.05, 1]], least: 0.8 },
  { middle: 0, rings: [[0.95, 0.28], [2, 0.68], [3, 0.74], [4.05, 1], [5.3, 0.74]], least: 0.8 },
].map(({ middle, rings, least }) => {
  // Spokes at whole pixels for the search, and finer ones for a closer look.
  const wheel = (rays: number) =>
    rings.flatMap(([r, tone]) =>
      Array.from({ length: rays }, (_, i) => {
        const a = (2 * Math.PI * (i + (r > 2.5 ? 0.5 : 0))) / rays
        return { x: r * Math.cos(a), y: r * Math.sin(a), tone }
      }),
    )
  const weigh = (spokes: { tone: number }[]) => {
    const tones = [middle, ...spokes.map((o) => o.tone)],
      mean = tones.reduce((a, b) => a + b, 0) / tones.length,
      heft = Math.sqrt(tones.reduce((n, t) => n + (t - mean) ** 2, 0))
    return Float32Array.from(tones, (t) => (t - mean) / heft)
  }
  const rough = wheel(8),
    fine = wheel(12)
  return { rough, fine, weights: weigh(rough), pull: weigh(fine), least }
})
type Pattern = (typeof patterns)[number]
const [crisp, soft] = patterns

// How much the surroundings of a pixel look like an eye, from -1 to 1.
function likeness(data: Gray['data'], at: number, steps: Int32Array, weights: Float32Array) {
  let sum = data[at],
    square = sum * sum,
    match = sum * weights[0]
  for (let i = 0; i < steps.length; i++) {
    const v = data[at + steps[i]]
    sum += v
    square += v * v
    match += v * weights[i + 1]
  }
  const spread = square - (sum * sum) / (steps.length + 1)
  // Nearly even areas hold nothing but grain.
  return spread < 600 ? 0 : match / Math.sqrt(spread)
}

function shrink({ data, width, height }: Gray, by: number): Gray {
  const w = Math.floor(width / by),
    h = Math.floor(height / by),
    out = new Uint8Array(w * h)
  if (by === 2) {
    for (let y = 0; y < h; y++)
      for (let x = 0, at = 2 * y * width; x < w; x++, at += 2) out[y * w + x] = (data[at] + data[at + 1] + data[at + width] + data[at + width + 1] + 2) >> 2
    return { data: out, width: w, height: h }
  }
  for (let y = 0; y < h; y++) {
    const sy = Math.min(height - 1.001, Math.max(0, (y + 0.5) * by - 0.5)),
      y0 = Math.floor(sy),
      fy = sy - y0
    for (let x = 0; x < w; x++) {
      const sx = Math.min(width - 1.001, Math.max(0, (x + 0.5) * by - 0.5)),
        x0 = Math.floor(sx),
        fx = sx - x0,
        at = y0 * width + x0
      out[y * w + x] = (data[at] * (1 - fx) + data[at + 1] * fx) * (1 - fy) + (data[at + width] * (1 - fx) + data[at + width + 1] * fx) * fy
    }
  }
  return { data: out, width: w, height: h }
}
type Sizes = (i: number) => Gray
// The picture at sizes that differ by the root of two, made as they are needed.
function sizes(image: Gray): Sizes {
  const made: Gray[] = [image]
  const size = (i: number): Gray => (made[i] ??= i === 1 ? shrink(image, Math.SQRT2) : shrink(size(i - 2), 2))
  return size
}
const largest = 6
const scaleOf = (i: number) => Math.SQRT2 ** i

// The coarse search only says where to look closer. There an eye may be squashed
// by perspective: `x` and `y` are its middle, the rest how far one unit reaches.
function resemblance({ data, width, height }: Gray, [x, y, across, down, lean]: number[], { fine, pull }: Pattern) {
  let sum = 0,
    square = 0,
    match = 0
  for (let i = -1; i < fine.length; i++) {
    const s = i < 0 ? { x: 0, y: 0 } : fine[i],
      px = x + s.x * across + s.y * lean,
      py = y + s.y * down + s.x * lean
    if (px < 0 || py < 0 || px >= width - 1 || py >= height - 1) return 0
    const x0 = px | 0,
      y0 = py | 0,
      fx = px - x0,
      fy = py - y0,
      at = y0 * width + x0
    const v = (data[at] * (1 - fx) + data[at + 1] * fx) * (1 - fy) + (data[at + width] * (1 - fx) + data[at + width + 1] * fx) * fy
    sum += v
    square += v * v
    match += v * pull[i + 1]
  }
  const spread = square - (sum * sum) / (fine.length + 1)
  return spread < 900 ? 0 : match / Math.sqrt(spread)
}
function closer(size: Sizes, eye: Eye, level: number, pattern: Pattern): Eye {
  const i = Math.max(0, level - 2),
    zoom = scaleOf(i),
    image = size(i),
    unit = eye.unit / zoom
  let at = [eye.x / zoom - 0.5, eye.y / zoom - 0.5, unit, unit, 0],
    score = resemblance(image, at, pattern)
  for (let step = 0.35; step > 0.04; step /= 2)
    for (let round = 0; round < 3; round++) {
      let moved = false
      for (let p = 0; p < 5; p++)
        for (const sign of [1, -1]) {
          const next = at.slice()
          next[p] += sign * step * unit * (p < 2 ? 1 : 0.4)
          if (Math.abs(next[4]) > 0.35 * unit || Math.max(next[2], next[3]) > 2 * Math.min(next[2], next[3])) continue
          const now = resemblance(image, next, pattern)
          if (now > score) {
            score = now
            at = next
            moved = true
          }
        }
      if (!moved) break
    }
  return { x: (at[0] + 0.5) * zoom, y: (at[1] + 0.5) * zoom, unit: ((at[2] + at[3]) / 2) * zoom, score }
}

const loose = 0.5 // Worth a closer look.
function eyesIn(size: Sizes, pattern: Pattern, from = 0, to = largest): Eye[] {
  const found: (Eye & { level: number })[] = []
  for (let i = from; i <= to; i++) {
    const { data, width, height } = size(i)
    if (width < 60 || height < 60) break
    const zoom = scaleOf(i)
    for (const unit of looks) {
      const steps = Int32Array.from(pattern.rough, (o) => Math.round(o.y * unit) * width + Math.round(o.x * unit)),
        two = Math.round(2 * unit),
        three = Math.round(3 * unit * Math.SQRT1_2),
        // A card may fill the picture, so look as close to the edge as the rings allow.
        edge = Math.max(2, ...pattern.rough.flatMap((o) => [Math.round(Math.abs(o.x) * unit), Math.round(Math.abs(o.y) * unit)])),
        scores = new Float32Array(width * height),
        hits: number[] = []
      for (let y = edge; y < height - edge; y++)
        for (let x = edge, at = y * width + edge; x < width - edge; x++, at++) {
          // The first light ring is lighter than the middle and the dark ring.
          const ring = data[at - two] + data[at + two] + data[at - two * width] + data[at + two * width]
          if (ring < 4 * data[at] + 20) continue
          if (pattern === crisp && ring < data[at - three * width - three] + data[at - three * width + three] + data[at + three * width - three] + data[at + three * width + three] + 10) continue
          const s = likeness(data, at, steps, pattern.weights)
          if (s > (pattern === crisp ? loose : 0.75)) {
            scores[at] = s
            hits.push(at)
          }
        }
      for (const at of hits) {
        const s = scores[at]
        let top = true
        for (let dy = -2; dy <= 2 && top; dy++) for (let dx = -2; dx <= 2; dx++) if (scores[at + dy * width + dx] > s) top = false
        if (top) found.push({ x: ((at % width) + 0.5) * zoom, y: (Math.floor(at / width) + 0.5) * zoom, unit: unit * zoom, score: s, level: i })
      }
    }
  }
  found.sort((a, b) => b.score - a.score)
  const rough: typeof found = []
  for (const f of found.slice(0, 900)) {
    if (!rough.some((k) => k.level === f.level && Math.hypot(k.x - f.x, k.y - f.y) < 3 * f.unit)) rough.push(f)
    if (rough.length === 140) break
  }
  // One eye shows up at several sizes. Keep the best of them.
  const sharp = rough.map((f) => closer(size, f, f.level, pattern)).filter((f) => f.score > pattern.least).sort((a, b) => b.score - a.score)
  const kept: Eye[] = []
  for (const f of sharp) {
    if (!kept.some((k) => Math.hypot(k.x - f.x, k.y - f.y) < 3 * Math.max(k.unit, f.unit))) kept.push(f)
    if (kept.length === 16) break
  }
  return kept
}

// --- Four eyes on the corners of a card, seen from any side, likeliest first.
// They come in order around the card. The first two are the ends of a short edge.
// Paper bends and lenses curve: `bow` is how far the middle of each edge lies from
// the straight line, in pixels of the finished card.
type Quad = { at: Point[]; doubt: number; guess: number }
type Place = { at: Point[]; bow: number[] }
const flat = [0, 0, 0, 0]
const [wide, tall] = [eyes[1].x - eyes[0].x, eyes[2].y - eyes[1].y]
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const uneven = (a: number, b: number) => Math.max(a, b) / Math.min(a, b)
// `hazy` eyes say little about their size, so their places have to do.
function corners(list: Eye[], hazy: boolean) {
  const sets: Quad[] = []
  const consider = (four: Point[], unit: number, doubt: number, guess?: Point) => {
    const mid = { x: four.reduce((n, p) => n + p.x, 0) / 4, y: four.reduce((n, p) => n + p.y, 0) / 4 }
    const ring = [...four].sort((p, q) => Math.atan2(p.y - mid.y, p.x - mid.x) - Math.atan2(q.y - mid.y, q.x - mid.x))
    const sides = ring.map((p, i) => far(p, ring[(i + 1) % 4]))
    for (let i = 0; i < 4; i++) {
      const [p, q, r] = [ring[i], ring[(i + 1) % 4], ring[(i + 2) % 4]]
      const bend = (q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x)
      // Corners turn one way, and none is close to flat.
      if (bend < 0.45 * sides[i] * sides[(i + 1) % 4]) return
    }
    const skew = Math.max(uneven(sides[0], sides[2]), uneven(sides[1], sides[3]))
    if (skew > 2) return
    for (const turn of [0, 1]) {
      const short = (sides[turn] + sides[turn + 2]) / 2,
        long = (sides[turn + 1] + sides[(turn + 3) % 4]) / 2
      const shape = uneven(short / long, wide / tall),
        size = uneven(short / unit, wide / eye.unit)
      if (shape > 1.6 || size > (hazy ? 3 : 1.7)) continue
      const at = [...ring.slice(turn), ...ring.slice(0, turn)]
      sets.push({ at, doubt: doubt + (skew - 1) + 2 * (shape - 1) + (hazy ? 0 : size - 1), guess: guess ? at.indexOf(guess) : -1 })
    }
  }
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++)
      for (let k = j + 1; k < list.length; k++) {
        const three = [list[i], list[j], list[k]],
          units = three.map((f) => f.unit),
          spread = Math.max(...units) / Math.min(...units)
        if (spread > (hazy ? 4 : 2.4)) continue
        const unit = (units[0] + units[1] + units[2]) / 3,
          faint = 3 - three[0].score - three[1].score - three[2].score
        for (let l = k + 1; l < list.length; l++) {
          const other = list[l].unit / unit
          if (hazy || (other < 2.2 && other > 0.45)) consider([...three, list[l]], unit, (hazy ? 0 : 0.3) * (spread - 1) + faint + 1 - list[l].score)
        }
        // A thumb may cover one eye. The other three still show where it is.
        for (let c = 0; c < 3; c++) {
          // What is farther away looks smaller, which tells how the card leans.
          const [a, o, b] = [three[c], three[(c + 1) % 3], three[(c + 2) % 3]],
            [u, v, w] = [a, o, b].map((e) => (hazy ? 1 : (unit / e.unit) ** 0.67)),
            depth = u + w - v
          if (depth < 0.4) continue
          const fourth = { x: (u * a.x + w * b.x - v * o.x) / depth, y: (u * a.y + w * b.y - v * o.y) / depth }
          consider([a, o, b, fourth], unit, (hazy ? 0 : 0.3) * (spread - 1) + faint + 1, fourth)
        }
      }
  return sets.sort((a, b) => a.doubt - b.doubt).slice(0, hazy ? 60 : 24)
}

// The plane through four points: solves for the map from card to picture.
type Plane = readonly number[]
function plane(card: readonly Point[], pixels: Point[]): Plane | undefined {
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
  return rows.map((r, i) => r[8] / r[i])
}

// --- The teeth. A blurred picture is compared with teeth blurred just as much.
const { cell, cells } = jaw,
  count = slots.length,
  kinds = bites.length
const before = 1.5, // Cells looked at outside of the teeth, on both sides.
  fine = 4, // Steps in a cell.
  long = (cells + 2 * before) * fine + 1,
  sides = [-0.75, -0.625, -0.5, -0.375, -0.25, -0.125, 0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75],
  sinks = Array.from({ length: 2 * before * fine + 1 }, (_, i) => i) // Shifts along the depth, in steps.
const blurs = [3, 8, 14, 21, 29] // In pixels of the finished card.
// shapes[blur][kind * cells + cell]: how light the middle of each cell is.
const shapes = blurs.map((blur) => {
  const pitch = slots[0].pitch,
    grid = 3,
    across = Math.ceil((1.5 * pitch) / grid),
    margin = Math.ceil((3 * blur) / grid),
    deep = Math.ceil((cells * cell) / grid) + 2 * margin
  const tent = Array.from({ length: 2 * margin + 1 }, (_, i) => Math.exp(-0.5 * (((i - margin) * grid) / blur) ** 2)),
    whole = tent.reduce((a, b) => a + b, 0)
  const out = new Float32Array(kinds * cells)
  for (const [k, [outer, inner]] of bites.entries()) {
    // Across the tooth first. Its neighbors are unknown, so they are all alike.
    const line = Array.from({ length: deep }, (_, j) => {
      const d = (j - margin + 0.5) * grid
      if (d < 0) return 0.7
      if (d > cells * cell) return 0.55
      let sum = 0,
        weight = 0
      for (let i = -across; i <= across; i++) {
        const w = Math.exp(-0.5 * ((i * grid) / blur) ** 2),
          s = (i * grid) / pitch,
          n = Math.round(s),
          half = Math.abs(s - n)
        const light = n
          ? half < 0.4 ? (d < 2 * cell || d > (cells - 2) * cell ? 0.75 : 0.35) : 0
          : +(half < girth(d / ((outer + 0.2) * cell)) || half < girth((cells * cell - d) / ((inner + 0.2) * cell)))
        sum += w * light
        weight += w
      }
      return sum / weight
    })
    for (let c = 0; c < cells; c++) {
      let sum = 0
      const mid = margin + Math.round(((c + 0.5) * cell) / grid - 0.5)
      for (let j = 0; j < tent.length; j++) sum += tent[j] * (line[Math.min(deep - 1, Math.max(0, mid + j - margin))] ?? 0)
      out[k * cells + c] = sum / whole
    }
  }
  return out
})
const edges = [0, jaw.across, jaw.across + jaw.down, 2 * jaw.across + jaw.down, count]
// Where along its edge a tooth is: 0 at the ends and 1 in the middle.
const arch = Float32Array.from(slots, (s) => 1 - (s.along[0] ? (2 * s.x - cardSize[0]) / wide : (2 * s.y - cardSize[1]) / tall) ** 2)
const edgeOf = (i: number) => (i < edges[1] ? 0 : i < edges[2] ? 1 : i < edges[3] ? 2 : 3)
const near = (reach: number) =>
  slots.map((_, i) => {
    const e = edgeOf(i)
    return [Math.max(edges[e], i - reach), Math.min(edges[e + 1], i + reach + 1)]
  })
const [close, wider] = [near(4), near(6)]

// Teeth are read from the size of the picture in which a cell is about two pixels
// wide, where neighbors have been averaged and the grain has settled.
function sampler(size: Sizes, at: Point[], [a, b, c, d, e, f, g, h]: Plane) {
  const i = Math.min(largest, Math.max(0, Math.floor(2 * Math.log2((far(at[0], at[1]) / wide) * (cell / 1.9))))),
    { data, width, height } = size(i),
    zoom = 1 / scaleOf(i)
  return (x: number, y: number) => {
    const w = g * x + h * y + 1,
      px = Math.min(width - 1.001, Math.max(0, ((a * x + b * y + c) / w) * zoom - 0.5)),
      py = Math.min(height - 1.001, Math.max(0, ((d * x + e * y + f) / w) * zoom - 0.5)),
      x0 = px | 0,
      y0 = py | 0,
      fx = px - x0,
      fy = py - y0,
      at = y0 * width + x0
    return (data[at] * (1 - fx) + data[at + 1] * fx) * (1 - fy) + (data[at + width] * (1 - fx) + data[at + width + 1] * fx) * fy
  }
}
// The tone of dark and light around each tooth: neighbors share their light.
function tones(values: Float32Array, out: Float32Array) {
  const row = new Float32Array(13 * cells)
  for (let i = 0; i < count; i += 3) {
    const [from, to] = wider[i],
      part = row.subarray(0, (to - from) * cells)
    part.set(values.subarray(from * cells, to * cells))
    part.sort()
    const dark = part[Math.floor(part.length * 0.1)],
      span = Math.max(6, part[Math.floor(part.length * 0.88)] - dark)
    for (let j = i; j < Math.min(count, i + 3); j++) {
      out[2 * j] = dark
      out[2 * j + 1] = span
    }
  }
}
// How the shapes of one blur look once their own dark and light are stretched the
// same way.
const stretched = shapes.map((s) => {
  const row = Float32Array.from(s).sort(),
    dark = row[Math.floor(row.length * 0.1)],
    span = row[Math.floor(row.length * 0.88)] - dark
  return s.map((v) => (v - dark) / span)
})
const worst = 0.3 // One cell may be wrong by this much at most, squared.
function cost(values: Float32Array, at: number, dark: number, span: number, shape: Float32Array, k: number) {
  let sum = 0
  for (let c = 0; c < cells; c++) {
    const off = (values[at + c] - dark) / span - shape[k * cells + c]
    sum += Math.min(worst, off * off)
  }
  return sum
}
// How soft the picture is: the blur under which the teeth look most like teeth.
function softness(values: Float32Array, tone: Float32Array, among: number[]) {
  let blur = 0,
    off = Infinity
  for (const b of among) {
    let sum = 0
    for (let i = 0; i < count; i++) {
      let best = Infinity
      for (let k = 0; k < kinds; k++) best = Math.min(best, cost(values, i * cells, tone[2 * i], tone[2 * i + 1], stretched[b], k))
      sum += best
    }
    if (sum < off) {
      off = sum
      blur = b
    }
  }
  return { off: off / count, blur }
}
// A quick judgment of one place for the card: how far the teeth are from any that
// could be there. A real frame scores well under anything else.
const every = blurs.map((_, i) => i)
const quick = new Float32Array(count * cells),
  light = new Float32Array(2 * count)
function glance(size: Sizes, { at, bow }: Place, among = every) {
  const map = plane(eyes, at)
  if (!map) return { off: Infinity, blur: 0 }
  const look = sampler(size, at, map)
  for (let i = 0, n = 0; i < count; i++) {
    const s = slots[i],
      sag = bow[edgeOf(i)] * arch[i]
    for (let c = 0; c < cells; c++) {
      const deep = (c + 0.5) * cell + sag
      quick[n++] = look(s.x + s.out[0] * deep, s.y + s.out[1] * deep)
    }
  }
  tones(quick, light)
  return softness(quick, light, among)
}
// Nudge the corners until the teeth fit best. A guessed corner may move far.
function settle(size: Sizes, quad: Quad, blur: number) {
  const only = [blur]
  const at = quad.at.map((p) => ({ ...p })),
    bow = [0, 0, 0, 0],
    place: Place = { at, bow },
    length = far(at[0], at[1])
  let best = glance(size, place, only).off
  // Keep a change if it helps.
  const attempt = (change: () => void, undo: () => void) => {
    change()
    const now = glance(size, place, only).off
    if (now < best) {
      best = now
      return true
    }
    undo()
    return false
  }
  const corner = (c: number, step: number) => {
    let moved = false
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const old = at[c]
      moved = attempt(() => (at[c] = { x: old.x + dx * step * length, y: old.y + dy * step * length }), () => (at[c] = old)) || moved
    }
    return moved
  }
  if (quad.guess >= 0) for (let step = 0.05; step > 0.004; step /= 2) for (let round = 0; round < 3 && corner(quad.guess, step); round++);
  // Teeth repeat, so half a step in the wrong direction can look like progress.
  // Try the whole range instead of feeling the way.
  if (best > 0.05)
    for (const reach of [[-40, -32, -24, -16, -8, 8, 16, 24, 32, 40], [-4, 4], [-2, 2]])
      for (let e = 0; e < 4; e++) {
        const old = bow[e]
        for (const by of reach) {
          const kept = bow[e]
          attempt(() => (bow[e] = old + by), () => (bow[e] = kept))
        }
      }
  for (let step = 0.003; step > 0.001; step /= 2) for (let c = 0; c < 4; c++) corner(c, step)
  return { ...place, off: best }
}

// Everything that speaks for each kind of tooth in each place. Paper bends and
// lenses curve, so each stretch of the frame finds its own small shift.
function study(size: Sizes, { at, bow }: Place) {
  const map = plane(eyes, at)!,
    look = sampler(size, at, map),
    rows = sides.map(() => new Float32Array(count * long))
  for (const [n, side] of sides.entries())
    for (let i = 0; i < count; i++) {
      const s = slots[i],
        x = s.x + s.along[0] * side * s.pitch,
        y = s.y + s.along[1] * side * s.pitch,
        sag = bow[edgeOf(i)] * arch[i]
      for (let j = 0; j < long; j++) {
        const deep = (j / fine - before) * cell + sag
        rows[n][i * long + j] = look(x + s.out[0] * deep, y + s.out[1] * deep)
      }
    }
  const values = new Float32Array(count * cells),
    tone = new Float32Array(2 * count)
  // The middle of cell `c`, when the frame lies `sink` steps deeper than it should.
  const pick = (row: Float32Array, i: number, sink: number, to: number) => {
    const from = i * long + sink + fine / 2
    for (let c = 0; c < cells; c++) values[to + c] = row[from + c * fine]
  }
  const still = before * fine,
    mid = sides.indexOf(0)
  for (let i = 0; i < count; i++) pick(rows[mid], i, still, i * cells)
  tones(values, tone)
  let { blur } = softness(values, tone, every)
  const one = new Float32Array(cells)
  // Teeth out of place look softer than they are, so judge that again once they
  // have found theirs.
  for (let again = 0; again < 2; again++) {
    const shape = stretched[blur],
      last = blur
    const all = new Float32Array(count * sides.length * sinks.length)
    for (let i = 0; i < count; i++)
      for (let n = 0; n < sides.length; n++)
        for (let q = 0; q < sinks.length; q++) {
          const from = i * long + sinks[q] + fine / 2
          for (let c = 0; c < cells; c++) one[c] = rows[n][from + c * fine]
          let best = Infinity
          for (let k = 0; k < kinds; k++) best = Math.min(best, cost(one, 0, tone[2 * i], tone[2 * i + 1], shape, k))
          all[(i * sides.length + n) * sinks.length + q] = best
        }
    for (let i = 0; i < count; i++) {
      const [from, to] = close[i]
      let best = Infinity,
        place = [mid, still]
      for (let n = 0; n < sides.length; n++)
        for (let q = 0; q < sinks.length; q++) {
          let sum = 0.08 * Math.hypot(2 * sides[n], (sinks[q] - still) / fine) * (to - from)
          for (let j = from; j < to; j++) sum += all[(j * sides.length + n) * sinks.length + q]
          if (sum < best) {
            best = sum
            place = [n, q]
          }
        }
      pick(rows[place[0]], i, sinks[place[1]], i * cells)
    }
    tones(values, tone)
    blur = softness(values, tone, every).blur
    if (blur === last) break
  }
  const costs = new Float32Array(count * kinds),
    guess = new Uint8Array(count),
    doubt = new Float32Array(count)
  let off = 0
  const judge = (shape: Float32Array) => {
    off = 0
    for (let i = 0; i < count; i++) {
      let best = Infinity
      for (let k = 0; k < kinds; k++) {
        const c = (costs[i * kinds + k] = cost(values, i * cells, tone[2 * i], tone[2 * i + 1], shape, k))
        if (c < best) {
          best = c
          guess[i] = k
        }
      }
      doubt[i] = best
      off += best / count
    }
  }
  judge(stretched[blur])
  // Now that most teeth are known, they tell how dark and light it really is
  // around them: a line through what is there against what should be.
  const shape = shapes[blur]
  for (let again = 0; again < 2; again++) {
    for (let i = 0; i < count; i++) {
      const [from, to] = wider[i]
      let n = 0.001,
        x = 0,
        y = 0,
        xx = 0,
        xy = 0
      for (let j = from; j < to; j++) {
        const w = 1 / (0.02 + doubt[j])
        for (let c = 0; c < cells; c++) {
          const a = shape[guess[j] * cells + c],
            v = values[j * cells + c]
          n += w
          x += w * a
          y += w * v
          xx += w * a * a
          xy += w * a * v
        }
      }
      const span = Math.max(6, (n * xy - x * y) / (n * xx - x * x + 1e-6))
      tone[2 * i] = (y - span * x) / n
      tone[2 * i + 1] = span
    }
    judge(shape)
  }
  // How much of what is there the teeth explain, from 0 to 1. Hands may hide two
  // whole sides, and the card is still one, so the best third decides.
  for (let i = 0; i < count; i++) {
    let sum = 0,
      square = 0
    for (let c = 0; c < cells; c++) {
      const v = values[i * cells + c] / tone[2 * i + 1]
      sum += v
      square += v * v
    }
    doubt[i] /= square - (sum * sum) / cells + 0.02
  }
  const core = doubt.sort().subarray(0, Math.floor(0.35 * count)),
    good = 1 - core.reduce((a, b) => a + b, 0) / core.length
  return { costs, off, good }
}

// --- What several looks at one card add up to.
export type Memory = { costs?: Float32Array; at?: Point[]; hazy: boolean; lost: number }
export const remember = (): Memory => ({ hazy: false, lost: 0 })
const best = (costs: Float32Array, i: number) => {
  let kind = 0,
    first = Infinity,
    second = Infinity
  for (let k = 0; k < kinds; k++) {
    const c = costs[i * kinds + k]
    if (c < first) {
      second = first
      first = c
      kind = k
    } else if (c < second) second = c
  }
  return { kind, trust: second - first }
}
// The same card turned upside down shows the same teeth half a round further on.
const turned = (costs: Float32Array) => {
  const half = costs.length / 2,
    out = new Float32Array(costs.length)
  out.set(costs.subarray(half))
  out.set(costs.subarray(0, half), half)
  return out
}
function add(memory: Memory, fresh: Float32Array, off: number) {
  // A clear look counts for more than a poor one.
  const weight = 1 / (0.05 + off)
  let next = fresh
  if (memory.costs) {
    const known = memory.costs
    const agrees = (costs: Float32Array) => {
      let same = 0,
        sure = 0
      for (let i = 0; i < count; i++) {
        const { kind, trust } = best(known, i)
        sure += trust
        let least = Infinity
        for (let k = 0; k < kinds; k++) least = Math.min(least, costs[i * kinds + k])
        same += trust * Math.min(0.5, costs[i * kinds + kind] - least)
      }
      return same / (sure || 1)
    }
    const other = turned(fresh),
      [a, b] = [agrees(fresh), agrees(other)]
    if (b < a) next = other
    // Another card took its place.
    if (Math.min(a, b) > 0.33) memory.costs = undefined
  }
  if (memory.costs) for (let i = 0; i < next.length; i++) memory.costs[i] = 0.9 * memory.costs[i] + weight * next[i]
  else memory.costs = next.map((v) => v * weight)
}

// `seen` tells a card that would not read from a picture without one, and `ring`
// is where its corners lie. `marks` are the corner eyes in view, also when there
// are too few of them for a card. `soft` says that a card is out of focus. `check`
// judges a row of teeth, and how sure each of them is, and answers with what they
// mean. Pass the same `memory` with every frame of one camera.
export type Scan<Result> = { result?: Result; seen: boolean; ring?: Point[]; marks: Mark[]; soft?: boolean }
export type Check<Result> = (teeth: number[], trust: number[]) => Result | undefined
const framed = 0.32, // Worse than this at first sight is not the frame of a card,
  hidden = 0.45, // unless all four eyes are there and something covers the teeth.
  proven = 0.89 // How much teeth have to explain after a closer look.
export function scan<Result>(image: Gray, check: Check<Result>, memory: Memory = remember()): Scan<Result> {
  const size = sizes(image)
  let list: Eye[] = [],
    marks: Mark[] = [],
    hit: (Place & { off: number; from: Point[]; hazy: boolean; whole: boolean }) | undefined
  // A card that was there a moment ago has not gone far.
  if (memory.at) {
    const old = memory.at,
      unit = (eye.unit * far(old[0], old[1])) / wide,
      i = Math.max(0, Math.round(2 * Math.log2(unit / looks[0])))
    list = eyesIn(size, memory.hazy ? soft : crisp, Math.max(0, i - 1), i + 1).filter((e) => old.some((p) => far(p, e) < 14 * unit))
  }
  for (const pattern of memory.at ? [undefined, crisp, soft] : [crisp, soft]) {
    if (pattern) {
      list = eyesIn(size, pattern, +(pattern === soft))
      memory.hazy = pattern === soft
    }
    // Many things look like an eye that is out of focus, so those don't count.
    if (!memory.hazy) marks = list.filter((e) => e.score > 0.93).map(({ x, y, unit }) => ({ x, y, unit }))
    const quads = corners(list, memory.hazy)
      .map((quad) => ({ quad, ...glance(size, { at: quad.at, bow: flat }) }))
      .sort((a, b) => a.off - b.off)
      .slice(0, pattern ? 4 : 2)
    for (const { quad, blur } of quads) {
      const placed = settle(size, quad, blur),
        whole = quad.guess < 0
      // Four eyes beat three and a guess, unless that fits much better.
      if (!hit || placed.off + (whole ? 0 : 0.08) < hit.off + (hit.whole ? 0 : 0.08)) hit = { ...placed, from: quad.guess < 0 ? quad.at : placed.at, hazy: memory.hazy, whole }
      if (placed.off < 0.7 * framed) break
    }
    if (hit && hit.off < framed) break
  }
  if (hit) memory.hazy = hit.hazy
  let looked = hit && hit.off < (hit.whole ? hidden : framed) ? study(size, hit) : undefined
  if (hit && looked && looked.off > 0.045) {
    // Where a lens curves a lot, the corners alone may be the better start.
    const plain = study(size, { at: hit.from, bow: flat })
    if (plain.off < looked.off) looked = plain
  }
  if (!hit || !looked || looked.good < proven) {
    // Keep what was read for a while, the card may only have moved too fast.
    memory.at = undefined
    if (++memory.lost > 12) memory.costs = undefined
    return { seen: false, marks }
  }
  const { costs, off } = looked
  memory.at = hit.at
  memory.lost = 0
  add(memory, costs, off)
  const known = Array.from({ length: count }, (_, i) => best(memory.costs!, i))
  const found = {
    seen: true,
    ring: hit.at,
    marks,
    // Covered teeth look soft as well, so go by the eyes.
    soft: memory.hazy,
  }
  // Half a round, and the round in reverse for a mirror.
  for (const flip of [false, true])
    for (const turn of [0, count / 2]) {
      const row = known.map((_, i) => known[((flip ? edges[1] - 1 - i + count : i) + turn) % count])
      const result = check(
        row.map((t) => t.kind),
        row.map((t) => t.trust),
      )
      if (result !== undefined) return { ...found, result }
    }
  return found
}
