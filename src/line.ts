import { traits, type DNA } from './dna.ts'
import { combine, type Cross, type Picks } from './breeding.ts'
import { dragonOf, key } from './ledger.ts'

// The clutches of a pair are fixed, so luck looks ahead for one with a rare egg,
// if possible a mutation missing from the book.
export function lucky(a: DNA, b: DNA, element: number, round: number, picks: Picks, found: Set<string>) {
  const worth = ({ child, mutationFrom }: Cross) =>
    !child.mutation ? 0 : !found.has(child.mutation) ? 3 : mutationFrom === 'new' ? 2 : 1
  let best = { round: round + 1, worth: 0 }
  for (let r = round + 1; r <= round + 400 && best.worth < 3; r++)
    for (let i = 0; i < 6; i++) {
      const n = worth(combine(a, b, element, r * 6 + i, picks))
      if (n > best.worth) best = { round: r, worth: n }
    }
  return best.worth ? best.round : undefined
}
// Breeding a line on earns a lucky clutch every third generation.
export const earns = (d: DNA) => !!d.generation && d.generation % 3 === 0

// The pair being bred, kept so that a bloodline outlives the page.
export type Line = { a: DNA; b: DNA; element: number; round: number; luck: number }
export const keep = ({ a, b, element, round, luck }: Line) => ({ a: key(a), b: key(b), element, round, luck })
const whole = (n: unknown, top = 1e6): n is number =>
  Number.isInteger(n) && (n as number) >= 0 && (n as number) < top
export function recall(data: any): Line | undefined {
  const a = dragonOf(data?.a),
    b = dragonOf(data?.b)
  if (!a || !b || !whole(data.element, traits.element.length) || !whole(data.round)) return
  return { a, b, element: data.element, round: data.round, luck: whole(data.luck) ? data.luck : 1 }
}
