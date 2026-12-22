import { bases, coats, level, mutations, random, traits, type DNA, type Mutation } from './dna.ts'
import { combine, type Cross, type Picks } from './breeding.ts'
import { dragonOf, key } from './ledger.ts'

// Something to breed toward. Three goals are open at a time, one of each sort:
// a page of the book, an older bloodline, and a design or a rare mutation.
export const parts = ['body', 'face', 'crown', 'wings', 'tail'] as const
export type Part = (typeof parts)[number]
export type Goal =
  | { kind: 'page'; body: number; element: number }
  | { kind: 'level'; level: number }
  | { kind: 'blend'; parts: Partial<Record<Part, number>> }
  | { kind: 'rare'; mutation: Mutation }
// Every goal met earns a lucky clutch, which is certain to hold something rare.
export type Quest = { goals: Goal[]; done: number; blends: number; luck: number }

const milestones = [3, 4, 6, 8, 10, 13, 16, 20]
const none = traits.wings.indexOf('None')
export const wanted = (goal: Goal) =>
  goal.kind === 'blend' ? (Object.entries(goal.parts) as [Part, number][]) : []
export const has = (d: DNA, part: Part, value: number) => d[part] === value
export function met(goal: Goal, d: DNA) {
  if (goal.kind === 'page') return d.body === goal.body && d.element === goal.element
  if (goal.kind === 'level') return level(d) >= goal.level
  if (goal.kind === 'rare') return d.mutation === goal.mutation
  return wanted(goal).every(([part, value]) => has(d, part, value))
}

type Roll = () => number
const pick = <T>(list: readonly T[], roll: Roll) => list[Math.floor(roll() * list.length)]

function page(found: Set<string>, roll: Roll, last?: DNA): Goal {
  const open = traits.body.map((_, body) => traits.element.map((_, i) => i).filter((i) => !found.has(body + '-' + i)))
  // Bodies nobody has bred yet come first.
  const most = Math.max(...open.map((list) => list.length))
  const bodies = open
    .map((_, body) => body)
    .filter((body) => (most ? open[body].length === most : body !== last?.body))
  const body = pick(bodies, roll)
  return { kind: 'page', body, element: pick(most ? open[body] : traits.element.map((_, i) => i), roll) }
}
function older(reached: number): Goal {
  return {
    kind: 'level',
    level: milestones.find((n) => n > reached) ?? (Math.floor(reached / 5) + 1) * 5,
  }
}
// Each part comes from a different base breed, so a design can always be bred
// but never picked off the shelf.
function blend(blends: number, roll: Roll): Goal {
  const size = Math.min(parts.length, 2 + Math.ceil(blends / 2))
  const others = parts.slice(1)
  while (others.length > size - 1) others.splice(Math.floor(roll() * others.length), 1)
  for (;;) {
    const donors = [...bases]
    const design: Partial<Record<Part, number>> = {}
    for (const part of ['body', ...others] as Part[]) {
      const [donor] = donors.splice(Math.floor(roll() * donors.length), 1)
      design[part] = donor[part]
    }
    const goal: Goal = { kind: 'blend', parts: design }
    if (design.wings !== none && !bases.some((d) => met(goal, d))) return goal
  }
}
function design(blends: number, found: Set<string>, roll: Roll): Goal {
  const missing = mutations.filter((m) => !found.has(m))
  return blends % 3 === 2 && missing.length
    ? { kind: 'rare', mutation: pick(missing, roll) }
    : blend(blends, roll)
}

export const begin = (found: Set<string>, seed: number): Quest => {
  const roll = random(seed)
  return { goals: [page(found, roll), older(1), blend(0, roll)], done: 0, blends: 0, luck: 1 }
}
// Give a hatched dragon to the goals. Each one it meets makes room for the next.
export function advance(quest: Quest, d: DNA, found: Set<string>, seed: number) {
  const roll = random(seed)
  const reached = quest.goals.filter((goal) => met(goal, d))
  if (!reached.length) return { quest, reached }
  const blends = quest.blends + (met(quest.goals[2], d) ? 1 : 0)
  const goals = quest.goals.map((goal, i) => {
    if (!met(goal, d)) return goal
    if (i === 0) return page(found, roll, d)
    if (i === 1) return older(level(d))
    // A new design must still be ahead of the dragon that finished the last one.
    let next = design(blends, found, roll)
    for (let n = 0; n < 20 && met(next, d); n++) next = design(blends, found, roll)
    return next
  })
  return {
    quest: { goals, blends, done: quest.done + reached.length, luck: quest.luck + reached.length },
    reached,
  }
}

const article = (word: string) => (/^[AEIOU]/.test(word) ? 'an ' : 'a ') + word
export const trait = (part: Part, value: number) => traits[part][value] + ' ' + part
export function describe(goal: Goal) {
  if (goal.kind === 'page')
    return 'Hatch ' + article(traits.element[goal.element]) + ' ' + traits.body[goal.body]
  if (goal.kind === 'level') return 'Reach level ' + goal.level
  if (goal.kind === 'rare')
    return (coats as readonly string[]).includes(goal.mutation)
      ? 'Hatch ' + article(goal.mutation) + ' dragon'
      : 'Hatch one with ' + goal.mutation
  return 'Breed ' + article(traits.body[goal.parts.body!]) + ' blend'
}
// What a mate would add toward a goal that the dragon beside it still lacks.
export function brings(goal: Goal, mate: DNA, d: DNA): string[] {
  if (goal.kind === 'page')
    return mate.body === goal.body && d.body !== goal.body ? [traits.body[goal.body]] : []
  if (goal.kind === 'rare')
    return mate.mutation === goal.mutation && d.mutation !== goal.mutation ? [goal.mutation] : []
  return wanted(goal)
    .filter(([part, value]) => has(mate, part, value) && !has(d, part, value))
    .map(([part, value]) => trait(part, value))
}

// The clutches of a pair are fixed, so luck looks ahead for one with a rare egg:
// the mutation a goal asks for, else one missing from the book, else any.
export function lucky(a: DNA, b: DNA, element: number, round: number, picks: Picks, quest: Quest, found: Set<string>) {
  const aims = quest.goals.map((goal) => goal.kind === 'rare' && goal.mutation)
  const worth = ({ child, mutationFrom }: Cross) =>
    !child.mutation
      ? 0
      : aims.includes(child.mutation)
        ? 4
        : !found.has(child.mutation)
          ? 3
          : mutationFrom === 'new'
            ? 2
            : 1
  let best = { round: round + 1, worth: 0 }
  for (let r = round + 1; r <= round + 400 && best.worth < 4; r++)
    for (let i = 0; i < 6; i++) {
      const n = worth(combine(a, b, element, r * 6 + i, picks))
      if (n > best.worth) best = { round: r, worth: n }
    }
  return best.worth ? best.round : undefined
}

// Progress comes back from storage, so keep only what checks out.
const whole = (n: unknown, top = 1e6): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < top
function sound(goal: any, i: number): goal is Goal {
  if (!goal || typeof goal !== 'object') return false
  if (i === 0) return goal.kind === 'page' && whole(goal.body, traits.body.length) && whole(goal.element, traits.element.length)
  if (i === 1) return goal.kind === 'level' && whole(goal.level) && goal.level > 1
  if (goal.kind === 'rare') return mutations.includes(goal.mutation)
  if (goal.kind !== 'blend' || !goal.parts || typeof goal.parts !== 'object') return false
  const list = Object.entries(goal.parts)
  return (
    'body' in goal.parts &&
    list.length > 1 &&
    list.every(([part, value]) => parts.includes(part as Part) && whole(value, traits[part as Part].length))
  )
}
export function resume(data: any, found: Set<string>, seed: number): Quest {
  const fresh = begin(found, seed)
  if (!data || typeof data !== 'object' || !Array.isArray(data.goals)) return fresh
  return {
    goals: fresh.goals.map((goal, i) => (sound(data.goals[i], i) ? data.goals[i] : goal)),
    done: whole(data.done) ? data.done : 0,
    blends: whole(data.blends) ? data.blends : 0,
    luck: whole(data.luck) ? data.luck : 0,
  }
}

// The pair being bred, kept so that a bloodline outlives the page.
export type Line = { a: DNA; b: DNA; element: number; round: number }
export const keep = ({ a, b, element, round }: Line) => ({ a: key(a), b: key(b), element, round })
export function recall(data: any): Line | undefined {
  const a = dragonOf(data?.a),
    b = dragonOf(data?.b)
  if (!a || !b || !whole(data.element, traits.element.length) || !whole(data.round)) return
  return { a, b, element: data.element, round: data.round }
}
