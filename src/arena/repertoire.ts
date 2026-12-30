import { level, weaned, type DNA } from '../dna.ts'
import { gaitOf } from '../gait.ts'
import { moves, statsOf, type Move, type Part, type Stat } from '../stats.ts'

// Everything a dragon can do in the arena. The two moves on its card come first. For all the
// others it needs the body for it and a gift for it: only what has wings and is good in the
// air can fly, only the quick turn somersaults, only the magical call up storms. And its element gives every
// dragon an attack and a wall of its own, and a say in what it had better use against whom.

// The way an attack is carried out.
export type Style = 'leap' | 'charge' | 'spin' | 'dive' | 'gale' | 'cast' | 'fall' | 'breath' | 'flop' | 'vanish' | 'swipe' | 'flip' | 'stomp' | 'roar' | 'orbs' | 'storm' | 'surge'
// These are sent across the ring. For the others the attacker goes there itself.
const sent: Style[] = ['gale', 'cast', 'fall', 'breath', 'stomp', 'roar', 'orbs', 'storm', 'surge']
export const faraway = (style: Style) => sent.includes(style)

export type Attack = {
  title: string
  // The two moves of the card, or one that needs no card.
  kind: 'strike' | 'breath' | 'trick'
  power: number
  from: Stat
  part?: Part
  rare?: boolean
  // Only for what is not on the card.
  style?: Style
  // Made of its element, so it counts what the other one is made of.
  elemental?: boolean
  // The one attack that only its element has.
  signature?: boolean
}
// Every element beats two others and loses to two. Bloom drinks water and leads lightning into
// the ground. Fire burns plants and melts ice. Frost freezes plants and stills storms.
// Lightning runs through water and outruns fire. Water puts out fire and washes ice away.
const beats = [[3, 4], [0, 2], [0, 3], [1, 4], [1, 2]]
// 1 if the first element beats the second, -1 the other way round.
export const matchup = (a: number, b: number) => (beats[a].includes(b) ? 1 : beats[b].includes(a) ? -1 : 0)
const wingStyles: Style[] = ['gale', 'dive', 'gale', 'cast', 'gale', 'leap', 'dive', 'charge', 'dive', 'cast', 'dive', 'fall']
const tailStyles: Style[] = ['spin', 'spin', 'spin', 'spin', 'spin', 'spin', 'spin', 'leap', 'spin', 'spin', 'fall', 'cast', 'cast']
const crownStyles: Style[] = ['charge', 'charge', 'cast', 'cast', 'charge', 'leap', 'leap', 'cast', 'charge', 'cast', 'charge', 'cast', 'cast']
const coatStyles: Record<string, Style> = {
  'Twin tails': 'spin',
  'Solar halo': 'cast',
  'Seraph wings': 'dive',
  Albino: 'cast',
  Midnight: 'vanish',
  Gilded: 'charge',
}
// What a dragon is good at by nature: its stats when it is grown, whatever its age. So a
// hatchling has the gifts of its breed, and growing up does not change them.
type Nature = Record<Stat, number>
export const natureOf = (d: DNA): Nature => statsOf({ ...d, generation: 7 })
// Wings alone do not carry everyone. Heavy bodies stay on the ground, and so do hatchlings
// and whoever moves on flippers.
export const flies = (d: DNA, by = natureOf(d)) => d.wings !== 5 && weaned(d) && gaitOf(d) !== 'crawl' && by.sky >= 36
// Quick enough, and with legs to land on.
export const nimble = (d: DNA, by = natureOf(d)) => by.speed >= 55 && !['glide', 'crawl'].includes(gaitOf(d))

export function styleOf(d: DNA, { kind, part, style }: Attack): Style {
  if (style) return style
  if (kind === 'breath') return 'breath'
  const way = d.mutation ? coatStyles[d.mutation] : part === 'tail' ? tailStyles[d.tail] : part === 'crown' ? crownStyles[d.crown] : part === 'wings' ? wingStyles[d.wings] : 'flop'
  // Whoever cannot fly jumps.
  return way === 'dive' && !flies(d) ? 'leap' : way
}

// How strong a dragon has become, from 0 for a hatchling over a half at level 8 toward 1. It sets the size of
// everything it throws. At certain levels its attacks also gain something new to look at:
// a real stream, a trail across the sand, a glow while it gathers and eruptions, and at
// last a column of light.
export const vigor = (d: DNA) => {
  const grown = (level(d) - 1) ** 2
  return grown / (grown + 40)
}
export const stage = (d: DNA) => [3, 5, 8, 12].filter((n) => level(d) >= n).length

const five = (n: number) => Math.min(100, 5 * Math.max(1, Math.round(n / 5)))
// By element, for the first two levels and for later.
const shots = [
  ['Seed Shots', 'Blossom Bombs'],
  ['Ember Hops', 'Fireballs'],
  ['Snowballs', 'Ice Comets'],
  ['Zap Dots', 'Thunder Orbs'],
  ['Bubble Shots', 'Water Cannon'],
]
const storms = ['Petal Storm', 'Fire Tornado', 'Blizzard', 'Thunderstorm', 'Waterspout']
const signatures: [Style, Stat, Stat, string, string][] = [
  ['stomp', 'guard', 'magic', 'Little Roots', 'Root Rush'],
  ['fall', 'might', 'magic', 'Spark Rain', 'Meteor Shower'],
  ['cast', 'magic', 'guard', 'Frosty Stare', 'Freeze Ray'],
  ['vanish', 'speed', 'magic', 'Zip Zap', 'Lightning Dash'],
  ['surge', 'magic', 'might', 'Splash Wave', 'Tidal Wave'],
]
// Fewer than this would look the same after a while.
const least = 6
export function attacksOf(d: DNA): Attack[] {
  const s = statsOf(d),
    by = natureOf(d),
    [breath, trick] = moves(d, s),
    old = +weaned(d),
    kind = gaitOf(d),
    legs = kind === 'four' || kind === 'two'
  const plain = ({ title, power, from, part, rare }: Move) => ({ title, power, from, part, ...(rare && { rare }) })
  const list: Attack[] = [
    { ...plain(breath), kind: 'breath', elemental: true },
    { ...plain(trick), kind: 'trick' },
  ]
  // Whatever its stats, this one it has from its element.
  const [way, first, second, ...called] = signatures[d.element]
  const own = styleOf(d, list[1])
  // `body` says whether it is built for it. `gift` is how far its nature is above what it takes.
  const all: { body: boolean; gift: number; attack: Attack }[] = []
  const learn = (body: boolean, gift: number, style: Style, title: string, a: Stat, b: Stat, more = 0) =>
    all.push({ body: body && style !== own, gift, attack: { title, kind: 'strike', style, from: a, power: five(0.55 * s[a] + 0.45 * s[b] + more), ...((style === 'orbs' || style === 'storm') && { elemental: true }) } })
  // Everyone can throw itself at a foe.
  learn(true, 99, 'leap', ['Tumble', 'Pounce'][old], 'might', 'speed')
  // The strong. A serpent has nothing to stamp with, and with Bloom roots come up instead.
  learn(kind !== 'glide' && way !== 'stomp', by.might - 62, 'stomp', ['Little Stomp', legs ? 'Quake Stomp' : 'Ground Slam'][old], 'might', 'guard')
  // Without legs to run on, the whole body is the weapon.
  learn(!legs, 99, 'flop', ['Belly Flop', 'Body Slam'][old], 'guard', 'might')
  // The mouth stays shut until level 3.
  learn(!!old, Math.max(by.might - 60, by.charm - 56), 'roar', 'Mighty Roar', 'might', 'charm')
  // The sturdy, who run through whatever is in their way.
  learn(legs, by.guard - 58, 'charge', ['Head Bump', 'Bull Rush'][old], 'guard', 'might')
  // The quick.
  learn(legs, by.speed - 55, 'flip', ['Roly-Poly', 'Somersault Slam'][old], 'speed', 'might')
  learn(true, Math.max(by.speed - 54, by.guard - 58), 'spin', ['Tail Swish', 'Tail Whip'][old], 'speed', 'guard')
  // Claws. A wyvern has wings for arms, and a chick bare skin under its feathers.
  learn(legs && d.body !== 1 && (!!old || d.body !== 12), Math.max(by.might - 50, by.speed - 60), 'swipe', d.body === 11 ? 'Flipper Flurry' : ['Paw Pats', 'Claw Combo'][old], 'might', 'speed')
  // The magical. A storm takes a few levels more.
  learn(true, by.magic - 55, 'orbs', shots[d.element][old], 'magic', 'speed')
  learn(stage(d) > 1, by.magic - 62, 'storm', storms[d.element], 'magic', 'guard', 10)
  // And those at home in the air.
  learn(flies(d, by), 99, 'dive', 'Sky Dive', 'sky', 'might')
  learn(flies(d, by), by.sky - 48, 'gale', 'Wing Gust', 'sky', 'magic')
  // What it has a gift for, and if that is little, what comes closest.
  const known = all.filter((x) => x.body).sort((a, b) => b.gift - a.gift)
  list.push({ title: called[old], kind: 'strike', style: way, from: first, power: five(0.55 * s[first] + 0.45 * s[second] + 5), elemental: true, signature: true })
  return list.concat(known.filter((x, i) => x.gift >= 0 || i < least - 2).map((x) => x.attack))
}

// How a dragon gets out of the way, or takes a blow.
export type Defense = { kind: 'hop' | 'flip' | 'duck' | 'fly' | 'blink' | 'brace' | 'shield' | 'wings' | 'curl' | 'wall' | 'clash' | 'parry'; title: string }
const walls = ['Bramble wall!', 'Fire wall!', 'Ice wall!', 'Thunder fence!', 'Water wall!']
const puffs = ['Petal swirl!', 'Smoke screen!', 'Snow cloud!', 'Quick as lightning!', 'Big splash!']
// `against` is the style of the attack. `holds` says how its own element does against one made
// of an element: 1 if it beats that, -1 if it is beaten.
export function defensesOf(d: DNA, against: Style, how: 'dodged' | 'blocked', holds = 0, by = natureOf(d)): Defense[] {
  const old = weaned(d),
    list: Defense[] = [],
    learn = (can: boolean, kind: Defense['kind'], title: string) => can && list.push({ kind, title })
  if (how === 'dodged') {
    learn(true, 'hop', 'Dodged!')
    learn(nimble(d, by), 'flip', 'Backflip!')
    // Only what comes through the air passes over someone who lies flat.
    learn(by.speed >= 40 && ['breath', 'cast', 'orbs', 'gale'].includes(against), 'duck', 'Ducked!')
    learn(flies(d, by) && !['leap', 'dive', 'flop', 'flip', 'fall', 'storm', 'surge'].includes(against), 'fly', 'Up and away!')
    // The magical hide in their element. Lightning is always quick enough.
    learn(d.mutation === 'Midnight' || by.magic >= 74 || d.element === 3, 'blink', d.mutation === 'Midnight' ? 'Vanished!' : puffs[d.element])
    return list
  }
  const sent = ['breath', 'cast', 'orbs'].includes(against)
  learn(true, 'brace', by.guard >= 58 ? 'Stood firm!' : 'Blocked!')
  // Too small for much else, but hard to get hold of.
  learn(!old, 'curl', 'Curled up!')
  learn(by.magic >= 55, 'shield', 'Magic shield!')
  // Everyone can raise its element, but not against one that goes right through it.
  learn(old && holds >= 0, 'wall', walls[d.element])
  // Wings can cover a body that they cannot carry.
  learn(old && d.wings !== 5, 'wings', 'Wing shield!')
  learn(old && sent && holds >= 0 && (by.might >= 50 || holds > 0), 'clash', 'Power clash!')
  learn((by.speed >= 50 || by.guard >= 70) && !['breath', 'cast', 'gale', 'roar', 'storm', 'stomp', 'fall', 'surge'].includes(against), 'parry', 'Tail parry!')
  return list
}
