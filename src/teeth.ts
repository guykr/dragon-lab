import { random } from './dna.ts'
import { mend, parityOf } from './mend.ts'

// The frame of a dragon card is a jaw, and its teeth spell out the dragon. Two
// rows of teeth face each other all the way around. How far each pair reaches
// into the gap stands for four bits. An eye in every corner shows where the
// card lies. All of this is measured in the pixels of the finished card.
export const cardSize = [1500, 2100] as const
const [W, H] = cardSize
export const jaw = { rim: 14, cell: 12, cells: 8, across: 34, down: 52, start: 142 }
export const eye = { at: 72, unit: 12 }
export const eyes = [
  { x: eye.at, y: eye.at },
  { x: W - eye.at, y: eye.at },
  { x: W - eye.at, y: H - eye.at },
  { x: eye.at, y: H - eye.at },
]
// Both teeth show at least a stump, and the dark between them stays open.
export const bites: [outer: number, inner: number][] = []
for (let both = 2; both <= 7; both++)
  for (let outer = 1; outer < both && bites.length < 16; outer++) if (both < 7 || outer === 3) bites.push([outer, both - outer])

// Half the width of a tooth at `t`, from its root to its tip, as a share of the
// pitch. Blunt enough for the middle of the last cell to be tooth.
export const girth = (t: number) => 0.44 * (1 - Math.min(1, t) ** 2.6) ** 0.62

// Clockwise from the upper left. `out` points from the rim toward the middle.
export type Slot = { x: number; y: number; along: [number, number]; out: [number, number]; pitch: number }
export const slots: Slot[] = []
{
  const wide = (W - 2 * jaw.start) / jaw.across,
    tall = (H - 2 * jaw.start) / jaw.down
  for (let i = 0; i < jaw.across; i++) slots.push({ x: jaw.start + (i + 0.5) * wide, y: jaw.rim, along: [1, 0], out: [0, 1], pitch: wide })
  for (let i = 0; i < jaw.down; i++) slots.push({ x: W - jaw.rim, y: jaw.start + (i + 0.5) * tall, along: [0, 1], out: [-1, 0], pitch: tall })
  for (let i = 0; i < jaw.across; i++) slots.push({ x: W - jaw.start - (i + 0.5) * wide, y: H - jaw.rim, along: [-1, 0], out: [0, -1], pitch: wide })
  for (let i = 0; i < jaw.down; i++) slots.push({ x: jaw.rim, y: H - jaw.start - (i + 0.5) * tall, along: [0, -1], out: [1, 0], pitch: tall })
}

const total = slots.length / 2
// What is not needed for the message protects it. A short one survives a thumb
// over the edge or a missing corner.
const grades = [30, 44, 58, 78]
export const longest = grades.at(-1)!
// Scatter the values, so equal bytes don't make a dull row of equal teeth.
const veil = (() => {
  const roll = random(71)
  return Array.from({ length: total }, () => Math.floor(roll() * 256))
})()

export function carve(message: number[]): number[] {
  const size = grades.find((n) => message.length <= n)
  if (!size) throw new Error('Too long for a card')
  const data = [...message, ...Array<number>(size - message.length).fill(0)]
  return [...data, ...parityOf(data, total - size)].flatMap((b, i) => {
    const v = b ^ veil[i]
    return [v >> 4, v & 15]
  })
}
// Try every grade, and let `check` judge what comes out. `trust` says how sure
// the reader is of each tooth. The least certain are given up a few at a time,
// always keeping two spare bytes to tell a repaired row from a made up one.
const shares = [0, 0.3, 0.6, 1]
export function uncarve<Result>(teeth: number[], check: (message: number[]) => Result | undefined, trust?: ArrayLike<number>): Result | undefined {
  const bytes = Array.from({ length: total }, (_, i) => ((teeth[2 * i] << 4) | teeth[2 * i + 1]) ^ veil[i])
  const order = trust && bytes.map((_, i) => i).sort((a, b) => Math.min(trust[2 * a], trust[2 * a + 1]) - Math.min(trust[2 * b], trust[2 * b + 1]))
  for (const size of grades) {
    const parity = total - size
    for (const share of order ? shares : [0]) {
      const row = bytes.slice()
      if (!mend(row, parity, order?.slice(0, Math.floor(share * (parity - 2))))) continue
      const result = check(row.slice(0, size))
      if (result !== undefined) return result
    }
  }
}
