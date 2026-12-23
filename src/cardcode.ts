import { knobs, mutations, name as born, traits, type DNA, type Knob } from './dna.ts'
import { tidy } from './ledger.ts'
import { read } from './share.ts'
import { longest } from './teeth.ts'

// The message in the teeth of a dragon card. It packs the full DNA into about
// thirty bytes. A name someone gave the dragon travels beside the DNA, never in
// it. Changing the order or a width here would orphan every printed card, so a
// new layout needs a new `edition`. The first one had no room for the way mass is
// spread and can no longer be read.
const edition = 2
// Names in plain letters take six bits each. Any other script takes sixteen.
const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 -'
// Room for more options than exist today.
const widths = { build: 3, body: 6, element: 4, face: 4, crown: 5, wings: 5, tail: 5, pattern: 6 } as const
const scales = ['span', 'horns', 'size'] as const
const kinds = Object.keys(widths) as (keyof typeof traits)[]
// Bits for each proportion. Its highest number stands for one that was never set.
const reach: Record<Knob, number> = { muzzle: 7, eyes: 7, iris: 9, skull: 7, arms: 7, legs: 7, sweep: 7, chest: 7, belly: 7, hips: 7, limbs: 7, trunk: 7, neck: 7, heft: 7 }
const dials = Object.keys(reach) as Knob[]

const table = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n
})
export const checksum = (bytes: ArrayLike<number>) => {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

export type Card = { dragon: DNA; name?: string }
// A name the dragon has by birth can be worked out from its DNA.
const given = (d: DNA, name?: string) => {
  const wish = tidy(name?.replace(/\p{Cc}/gu, ' '))
  return wish && wish !== born(d) ? wish : ''
}

export function inscribe({ dragon, name }: Card): number[] {
  const d = read(dragon)
  if (!d) throw new Error('Not a dragon')
  const bits: number[] = []
  const put = (value: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push(Math.floor(value / 2 ** i) % 2)
  }
  const maybe = (value: number | undefined, write: (value: number) => void) => {
    put(+(value !== undefined), 1)
    if (value !== undefined) write(value)
  }
  put(edition, 4)
  put(d.seed, 20)
  for (const k of kinds) put(d[k], widths[k])
  for (const k of scales) put(d[k] - 60, 7)
  put(d.hue + 60, 7)
  put(d.mutation ? mutations.indexOf(d.mutation) + 1 : 0, 4)
  // Any generation fits, five bits at a time.
  maybe(d.generation, (n) => {
    for (;;) {
      put(+(n > 31), 1)
      put(n % 32, 5)
      if (n < 32) break
      n = Math.floor(n / 32)
    }
  })
  maybe(d.echo, (n) => put(n, 4))
  const shaped = dials.some((k) => d[k] !== undefined)
  put(+shaped, 1)
  if (shaped) for (const k of dials) put(d[k] === undefined ? 2 ** reach[k] - 1 : d[k] - knobs[k].min, reach[k])
  const called = given(d, name),
    plain = [...called].every((c) => letters.includes(c))
  put(called.length, 5)
  if (called) put(+plain, 1)
  for (let i = 0; i < called.length; i++) plain ? put(letters.indexOf(called[i]), 6) : put(called.charCodeAt(i), 16)
  while (bits.length % 8) bits.push(0)
  const bytes = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(8 * i, 8 * i + 8).reduce((n, b) => 2 * n + b, 0))
  // An endless bloodline with a long foreign name is the one thing that may not
  // fit. The dragon matters more than the name.
  if (bytes.length + 3 > longest) return inscribe({ dragon })
  const seal = checksum(bytes)
  return [(seal >>> 16) & 255, (seal >>> 8) & 255, seal & 255, ...bytes]
}

export type Trouble = 'newer' | 'older' | 'damaged'
// A card comes from anywhere, so nothing in it is trusted: it needs a matching
// seal, DNA that passes the same check as a share link, and exactly the bytes
// this lab would have written for that dragon. Zeros may follow. Without the
// seal there is no message at all.
export function decipher(message: number[]): Card | Trouble | undefined {
  const [a, b, c, ...bytes] = message,
    seal = a * 65536 + b * 256 + c
  while (bytes.length && !bytes.at(-1)) bytes.pop()
  // The message itself may end in a zero or two.
  for (let i = 0; ; i++) {
    if (bytes.length && seal === (checksum(bytes) & 0xffffff)) break
    if (i === 3 || bytes.length + 3 >= message.length) return
    bytes.push(0)
  }
  if (bytes[0] >> 4 !== edition) return bytes[0] >> 4 > edition ? 'newer' : 'older'
  let at = 0
  const take = (n: number) => {
    let value = 0
    for (; n--; at++) value = 2 * value + (((bytes[at >> 3] ?? 0) >> (7 - (at & 7))) & 1)
    return value
  }
  take(4)
  const raw: Record<string, unknown> = { seed: take(20) }
  for (const k of kinds) raw[k] = take(widths[k])
  for (const k of scales) raw[k] = take(7) + 60
  raw.hue = take(7) - 60
  const mutant = take(4)
  if (mutant) raw.mutation = mutations[mutant - 1] ?? 'unknown'
  if (take(1)) {
    let n = 0
    for (let unit = 1, more = 1; more && unit < 2 ** 60; unit *= 32) {
      more = take(1)
      n += unit * take(5)
    }
    raw.generation = n
  }
  if (take(1)) raw.echo = take(4)
  if (take(1))
    for (const k of dials) {
      const n = take(reach[k])
      if (n < 2 ** reach[k] - 1) raw[k] = n + knobs[k].min
    }
  const dragon = read(raw)
  if (!dragon) return 'damaged'
  const card: Card = { dragon },
    length = take(5)
  if (length) {
    const plain = take(1)
    card.name = Array.from({ length }, () => (plain ? letters[take(6)] : String.fromCharCode(take(16)))).join('')
  }
  const again = inscribe(card).slice(3)
  return again.length === bytes.length && again.every((v, i) => v === bytes[i]) ? card : 'damaged'
}
