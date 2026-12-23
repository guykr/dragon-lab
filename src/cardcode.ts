import { knobs, mutations, name as born, traits, type DNA, type Knob } from './dna.ts'
import { tidy } from './ledger.ts'
import { alphabet } from './qr.ts'
import { read } from './share.ts'

// The text inside the code on a dragon card. It packs the full DNA into about
// twenty bytes. A name someone gave the dragon travels beside the DNA, never in
// it. Changing the order or a width here would orphan every printed card, so a
// new layout needs a new `edition` that leaves this one readable.
const edition = 1
const prefix = 'DRAGONLAB:'
// Room for more options than exist today.
const widths = { build: 3, body: 6, element: 4, face: 4, crown: 5, wings: 5, tail: 5, pattern: 6 } as const
const scales = ['span', 'horns', 'size'] as const
const kinds = Object.keys(widths) as (keyof typeof traits)[]
const reach: Record<Knob, number> = { muzzle: 7, eyes: 7, iris: 9, skull: 7, arms: 7, legs: 7, sweep: 7 }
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

export function inscribe({ dragon, name }: Card): string {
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
  for (const k of dials) maybe(d[k], (n) => put(n - knobs[k].min, reach[k]))
  const letters = new TextEncoder().encode(given(d, name))
  put(letters.length, 7)
  for (const c of letters) put(c, 8)
  while (bits.length % 8) bits.push(0)
  const bytes = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(8 * i, 8 * i + 8).reduce((n, b) => 2 * n + b, 0))
  const seal = checksum(bytes)
  bytes.push((seal >>> 16) & 255, (seal >>> 8) & 255, seal & 255)
  let text = prefix
  for (let i = 0; i < bytes.length; i += 2) {
    let n = i + 1 < bytes.length ? bytes[i] * 256 + bytes[i + 1] : bytes[i]
    for (let j = i + 1 < bytes.length ? 3 : 2; j--; n = Math.floor(n / 45)) text += alphabet[n % 45]
  }
  return text
}

export type Trouble = 'stranger' | 'newer' | 'damaged'
// A card comes from anywhere, so nothing in it is trusted: it needs a matching
// seal, DNA that passes the same check as a share link, and exactly the text
// this lab would have written for that dragon.
export function decipher(text: string): Card | Trouble {
  if (!text.startsWith(prefix)) return 'stranger'
  const digits = [...text.slice(prefix.length)].map((c) => alphabet.indexOf(c))
  if (digits.includes(-1) || digits.length % 3 === 1 || digits.length > 200) return 'damaged'
  const bytes: number[] = []
  for (let i = 0; i < digits.length; i += 3) {
    const [a, b, c] = digits.slice(i, i + 3)
    const n = a + 45 * b + 2025 * (c ?? 0)
    if (n > (c === undefined ? 255 : 65535)) return 'damaged'
    if (c !== undefined) bytes.push(n >> 8)
    bytes.push(n & 255)
  }
  const seal = bytes.splice(-3).reduce((n, b) => 256 * n + b, 0)
  if (!bytes.length || seal !== (checksum(bytes) & 0xffffff)) return 'damaged'
  if (bytes[0] >> 4 !== edition) return 'newer'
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
  for (const k of dials) if (take(1)) raw[k] = take(reach[k]) + knobs[k].min
  const dragon = read(raw)
  if (!dragon) return 'damaged'
  const letters = Uint8Array.from({ length: take(7) }, () => take(8))
  const card: Card = { dragon }
  if (letters.length) card.name = new TextDecoder().decode(letters)
  return inscribe(card) === text ? card : 'damaged'
}
