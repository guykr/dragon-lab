// A QR code small enough to keep here. A dragon card only ever needs sizes five
// and six, which share one layout: three finders, one alignment mark and no
// version field. Text is limited to the 45 characters a QR packs tightly.
export const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:'
export type Matrix = { size: number; dark: Uint8Array }

// Strongest first. `parity` bytes protect every block of data.
type Grade = { size: number; bits: number; parity: number; blocks: number[] }
const grades: Grade[] = [
  { size: 37, bits: 2, parity: 22, blocks: [11, 11, 12, 12] },
  { size: 41, bits: 2, parity: 28, blocks: [15, 15, 15, 15] },
  { size: 41, bits: 3, parity: 24, blocks: [19, 19, 19, 19] },
  { size: 41, bits: 0, parity: 16, blocks: [27, 27, 27, 27] },
  { size: 41, bits: 1, parity: 18, blocks: [68, 68] },
  // Never written, but a reader meets them in other codes.
  { size: 37, bits: 3, parity: 18, blocks: [15, 15, 16, 16] },
  { size: 37, bits: 0, parity: 24, blocks: [43, 43] },
  { size: 37, bits: 1, parity: 26, blocks: [108] },
]
const written = grades.slice(0, 5)
export const sizes = [37, 41]
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
const room = (g: Grade) => Math.floor((8 * sum(g.blocks) - 13) / 5.5)

// Arithmetic in the field of 256 elements that the parity bytes live in.
const exp = new Uint8Array(510),
  log = new Uint8Array(256)
for (let i = 0, x = 1; i < 255; i++) {
  exp[i] = exp[i + 255] = x
  log[x] = i
  x = (x << 1) ^ (x & 128 ? 0x11d : 0)
}
const mul = (a: number, b: number) => (a && b ? exp[log[a] + log[b]] : 0)
const inverse = (a: number) => exp[255 - log[a]]
const evaluate = (poly: number[], x: number) => poly.reduce((sum, c) => mul(sum, x) ^ c, 0)

function parityOf(data: number[], n: number) {
  let divisor = [1]
  for (let i = 0; i < n; i++) divisor = [...divisor, 0].map((c, j) => c ^ mul(divisor[j - 1] ?? 0, exp[i]))
  const rest = [...data, ...Array<number>(n).fill(0)]
  for (let i = 0; i < data.length; i++) {
    const lead = rest[i]
    if (lead) for (let j = 1; j <= n; j++) rest[i + j] ^= mul(divisor[j], lead)
  }
  return rest.slice(data.length)
}
// Repair a block in place. Answers false when too much of it is wrong.
export function mend(block: number[], parity: number) {
  const signs = Array.from({ length: parity }, (_, i) => evaluate(block, exp[i]))
  if (signs.every((s) => !s)) return true
  // Berlekamp and Massey: the shortest recurrence that explains the errors.
  let locator = [1],
    last = [1],
    count = 0,
    gap = 1,
    scale = 1
  for (let n = 0; n < parity; n++) {
    let delta = signs[n]
    for (let i = 1; i <= count; i++) delta ^= mul(locator[i] ?? 0, signs[n - i])
    if (!delta) {
      gap++
      continue
    }
    const factor = mul(delta, inverse(scale)),
      before = locator
    const shifted = [...Array<number>(gap).fill(0), ...last.map((c) => mul(c, factor))]
    locator = Array.from({ length: Math.max(before.length, shifted.length) }, (_, i) => (before[i] ?? 0) ^ (shifted[i] ?? 0))
    if (2 * count <= n) {
      count = n + 1 - count
      last = before
      scale = delta
      gap = 1
    } else gap++
  }
  if (2 * count > parity) return false
  const value = Array.from({ length: parity }, (_, i) => {
    let c = 0
    for (let j = 0; j <= Math.min(i, count); j++) c ^= mul(locator[j] ?? 0, signs[i - j])
    return c
  })
  const at = (poly: number[], x: number) => evaluate([...poly].reverse(), x)
  const slope = locator.slice(0, count + 1).map((_, i) => (i % 2 ? 0 : (locator[i + 1] ?? 0)))
  let mended = 0
  for (let i = 0; i < block.length; i++) {
    const x = exp[block.length - 1 - i],
      back = inverse(x)
    if (at(locator, back)) continue
    const steep = at(slope, back)
    if (!steep) return false
    block[i] ^= mul(x, mul(at(value, back), inverse(steep)))
    mended++
  }
  return mended === count && signs.every((_, i) => !evaluate(block, exp[i]))
}

const masks: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + (y >> 1)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]
// Fifteen bits that name the grade and mask, written twice beside the finders.
const labels = Array.from({ length: 32 }, (_, data) => {
  let rest = data << 10
  for (let i = 14; i >= 10; i--) if (rest & (1 << i)) rest ^= 0x537 << (i - 10)
  return ((data << 10) | rest) ^ 0x5412
})
function labelSpots(size: number) {
  const first: [number, number][] = [],
    second: [number, number][] = []
  for (let i = 0; i < 15; i++) {
    first.push(i < 6 ? [8, i] : i < 8 ? [8, i + 1] : i === 8 ? [7, 8] : [14 - i, 8])
    second.push(i < 8 ? [size - 1 - i, 8] : [8, size - 15 + i])
  }
  return [first, second]
}
// The fixed marks: 1 dark, 0 light, and 2 wherever data goes.
function frame(size: number) {
  const cells = new Uint8Array(size * size).fill(2)
  const set = (x: number, y: number, dark: boolean | number) => (cells[y * size + x] = +dark)
  for (let i = 0; i < size; i++) {
    set(i, 6, i % 2 === 0)
    set(6, i, i % 2 === 0)
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]])
    for (let y = Math.max(0, cy - 4); y <= Math.min(size - 1, cy + 4); y++)
      for (let x = Math.max(0, cx - 4); x <= Math.min(size - 1, cx + 4); x++) {
        const ring = Math.max(Math.abs(x - cx), Math.abs(y - cy))
        set(x, y, ring !== 2 && ring !== 4)
      }
  for (let y = -2; y <= 2; y++)
    for (let x = -2; x <= 2; x++) set(size - 7 + x, size - 7 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1)
  for (const spot of labelSpots(size).flat()) set(...spot, 0)
  set(8, size - 8, 1)
  return cells
}
// Data runs up and down in pairs of columns, starting at the lower right.
function path(size: number) {
  const cells = frame(size),
    order: number[] = []
  let up = true
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right--
    for (let i = 0; i < size; i++)
      for (const x of [right, right - 1]) {
        const at = (up ? size - 1 - i : i) * size + x
        if (cells[at] === 2) order.push(at)
      }
    up = !up
  }
  return order
}
const layouts = new Map(sizes.map((size) => [size, { cells: frame(size), order: path(size) }]))

// Long runs, solid squares and false finders make a code harder to read.
function trouble({ size, dark }: Matrix) {
  let score = 0,
    total = 0
  for (const across of [true, false])
    for (let a = 0; a < size; a++) {
      let run = 0,
        recent = 0
      for (let b = 0; b < size; b++) {
        const now = across ? dark[a * size + b] : dark[b * size + a]
        const was = b ? recent & 1 : -1
        run = now === was ? run + 1 : 1
        if (run === 5) score += 3
        else if (run > 5) score++
        recent = ((recent << 1) | now) & 0x7ff
        if (b >= 10 && (recent === 0x5d0 || recent === 0x05d)) score += 40
      }
    }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const c = dark[y * size + x]
      total += c
      if (x && y && c === dark[y * size + x - 1] && c === dark[(y - 1) * size + x] && c === dark[(y - 1) * size + x - 1])
        score += 3
    }
  return score + 10 * Math.floor(Math.abs((total / (size * size)) * 100 - 50) / 5)
}

// `strong` tells whether the code can spare its middle for an emblem.
export function encode(text: string): (Matrix & { strong: boolean }) | undefined {
  const grade = written.find((g) => text.length <= room(g))
  if (!grade || [...text].some((c) => !alphabet.includes(c))) return
  const bits: number[] = []
  const put = (value: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((value >> i) & 1)
  }
  put(2, 4)
  put(text.length, 9)
  for (let i = 0; i < text.length; i += 2) {
    const a = alphabet.indexOf(text[i])
    if (i + 1 < text.length) put(a * 45 + alphabet.indexOf(text[i + 1]), 11)
    else put(a, 6)
  }
  const full = 8 * sum(grade.blocks)
  put(0, Math.min(4, full - bits.length))
  while (bits.length % 8) bits.push(0)
  for (let pad = 0xec; bits.length < full; pad ^= 0xec ^ 0x11) put(pad, 8)
  const bytes = Array.from({ length: full / 8 }, (_, i) => bits.slice(8 * i, 8 * i + 8).reduce((n, b) => 2 * n + b, 0))
  let from = 0
  const blocks = grade.blocks.map((n) => bytes.slice(from, (from += n))),
    parities = blocks.map((b) => parityOf(b, grade.parity))
  const stream: number[] = []
  for (const part of [blocks, parities])
    for (let i = 0; i < Math.max(...part.map((b) => b.length)); i++)
      for (const b of part) if (i < b.length) stream.push(b[i])
  const { size } = grade,
    { cells, order } = layouts.get(size)!
  let best: Matrix | undefined,
    least = Infinity
  for (const [m, flip] of masks.entries()) {
    const dark = cells.slice()
    order.forEach((at, i) => {
      const bit = i < 8 * stream.length ? (stream[i >> 3] >> (7 - (i & 7))) & 1 : 0
      dark[at] = bit ^ +flip(at % size, Math.floor(at / size))
    })
    const label = labels[(grade.bits << 3) | m]
    for (const spots of labelSpots(size)) spots.forEach(([x, y], i) => (dark[y * size + x] = (label >> i) & 1))
    const score = trouble({ size, dark })
    if (score < least) {
      least = score
      best = { size, dark }
    }
  }
  return { ...best!, strong: written.indexOf(grade) < 3 }
}

// Read a matrix that may have damaged cells. An empty text is a sound code that
// holds something other than plain card text.
export function decode({ size, dark }: Matrix): string | undefined {
  const layout = layouts.get(size)
  if (!layout) return
  let label = 0,
    least = 4
  for (const spots of labelSpots(size)) {
    const seen = spots.reduce((n, [x, y], i) => n | (dark[y * size + x] << i), 0)
    labels.forEach((l, i) => {
      let off = 0
      for (let rest = l ^ seen; rest; rest &= rest - 1) off++
      if (off < least) {
        least = off
        label = i
      }
    })
  }
  if (least > 3) return
  const grade = grades.find((g) => g.size === size && g.bits === label >> 3)!,
    flip = masks[label & 7]
  const read = (i: number) => {
    const at = layout.order[i]
    return dark[at] ^ +flip(at % size, Math.floor(at / size))
  }
  const byte = (n: number) => Array.from({ length: 8 }, (_, i) => read(8 * n + i)).reduce((a, b) => 2 * a + b, 0)
  const blocks = grade.blocks.map((): number[] => [])
  let n = 0
  for (let i = 0; i < Math.max(...grade.blocks); i++)
    grade.blocks.forEach((length, b) => i < length && blocks[b].push(byte(n++)))
  for (let i = 0; i < grade.parity; i++) for (const b of blocks) b.push(byte(n++))
  if (!blocks.every((b) => mend(b, grade.parity))) return
  const data = blocks.flatMap((b, i) => b.slice(0, grade.blocks[i]))
  let at = 0
  const take = (n: number) => {
    let value = 0
    for (; n--; at++) value = 2 * value + (((data[at >> 3] ?? 0) >> (7 - (at & 7))) & 1)
    return value
  }
  if (take(4) !== 2) return ''
  const length = take(9)
  if (length > room(grade)) return ''
  let text = ''
  while (text.length < length) {
    const pair = length - text.length > 1,
      value = take(pair ? 11 : 6)
    if (value >= (pair ? 2025 : 45)) return ''
    text += (pair ? alphabet[Math.floor(value / 45)] : '') + alphabet[value % 45]
  }
  return text
}
