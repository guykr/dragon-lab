import { knob, level, maturity, random, traits, weaned, type DNA } from './dna.ts'
import { adjusts } from './shape.ts'

// What a dragon card says about its dragon. Everything follows from the DNA, so
// the same dragon always has the same card. Colors alone (shade and eye color)
// change nothing here.
export const stats = {
  might: 'Might',
  speed: 'Speed',
  sky: 'Sky',
  guard: 'Guard',
  magic: 'Magic',
  charm: 'Charm',
} as const
export type Stat = keyof typeof stats
export const statNames = Object.keys(stats) as Stat[]
type Gift = Partial<Record<Stat, number>>

// Where each body starts. None is better than another overall.
const bodies: [might: number, speed: number, sky: number, guard: number, magic: number, charm: number][] = [
  [47, 43, 45, 43, 45, 41], // Drake
  [44, 54, 56, 32, 34, 38], // Wyvern
  [42, 42, 34, 40, 60, 40], // Wyrm
  [56, 26, 24, 66, 38, 48], // Ironback
  [30, 50, 58, 28, 60, 46], // Starcoil
  [50, 58, 38, 42, 46, 36], // Prismantis
  [56, 48, 36, 40, 42, 50], // Sunmane
  [58, 40, 22, 50, 52, 38], // Leviathan
  [62, 28, 24, 58, 52, 36], // Caldera
  [46, 22, 26, 58, 60, 48], // Elderwood
  [52, 58, 36, 36, 36, 54], // Wolfkin
  [36, 56, 34, 34, 46, 58], // Skipper
  [46, 45, 56, 37, 40, 44], // Gryphon
]
// What every option of a part adds, in the order of `traits`.
const gifts: Partial<Record<keyof typeof traits, Gift[]>> = {
  build: [{ might: 8, guard: 6, speed: -8 }, { speed: 9, guard: -4 }, { magic: 4, charm: 4, sky: 2 }],
  element: [{ guard: 4, charm: 3 }, { might: 7 }, { guard: 7 }, { speed: 7 }, { magic: 5, speed: 2 }],
  face: [{ charm: 4, speed: 1 }, { sky: 3, might: 2 }, { might: 3, speed: 2 }, { magic: 5 }],
  wings: [
    { sky: 9 },
    { sky: 8, speed: 2 },
    { sky: 4, charm: 5 },
    { sky: 3, magic: 6 },
    { sky: 4, guard: 4 },
    { sky: -14, guard: 5, might: 3 },
    { sky: 7, speed: 3 },
    { sky: 5, guard: 5 },
    { sky: 5, speed: 5 },
    { sky: 3, magic: 6 },
    { sky: 5, might: 4 },
    { sky: 4, magic: 6 },
  ],
  tail: [{ charm: 5 }, { magic: 6 }, { speed: 6 }, { magic: 4, guard: 2 }, { guard: 6 }, { charm: 5 }, { might: 7 }, { speed: 2 }, { guard: 6 }, { speed: 4, sky: 3 }, { magic: 6 }, { charm: 3, magic: 3 }, { charm: 6 }],
  pattern: [
    { charm: 3 },
    { speed: 3 },
    { magic: 4 },
    { guard: 3 },
    { charm: 3 },
    { speed: 3 },
    { sky: 3 },
    { might: 3 },
    { magic: 3 },
    { charm: 5 },
  ],
}
const crowns: Gift[] = [{ magic: 4, charm: 2 }, { might: 7 }, { magic: 7 }, { charm: 7 }, { might: 4, guard: 3 }, { charm: 6, speed: 2 }, { speed: 3 }, { magic: 5, charm: 3 }, { guard: 4, speed: 4 }, { guard: 4, magic: 4 }, { might: 7 }, { magic: 7 }, { charm: 4, speed: 3 }]
const rare: Record<string, Gift> = {
  'Twin tails': { might: 9, speed: 5 },
  'Solar halo': { magic: 14 },
  'Seraph wings': { sky: 14, magic: 4 },
  Albino: { charm: 9, magic: 5 },
  Midnight: { speed: 8, guard: 5 },
  Gilded: { guard: 8, charm: 6 },
}

export function statsOf(d: DNA): Record<Stat, number> {
  const all = Object.fromEntries(statNames.map((k, i) => [k, bodies[d.body][i]])) as Record<Stat, number>
  const add = (gift: Gift | undefined, share = 1) => {
    for (const [k, n] of Object.entries(gift ?? {}) as [Stat, number][]) all[k] += n * share
  }
  for (const k of Object.keys(gifts) as (keyof typeof gifts)[]) add(gifts[k]![d[k]])
  // Ornaments count by their size. A bare head has nothing to measure.
  add(crowns[d.crown], adjusts(d, 'horns') ? d.horns / 100 : 1)
  if (d.echo !== undefined && d.echo !== d.element) {
    add({ magic: 5 })
    add(gifts.element![d.echo], 0.5)
  }
  add(rare[d.mutation ?? ''])
  // A heavy dragon hits harder and runs slower. Each proportion helps one stat.
  const over = (n: number) => (n - 100) / 10
  add({ might: 1.8, guard: 1.2, speed: -1.6 }, over(d.size))
  if (adjusts(d, 'span')) add({ sky: 2.2 }, over(d.span))
  if (adjusts(d, 'sweep')) add({ speed: 0.6 }, knob(d, 'sweep') / 10)
  if (adjusts(d, 'legs')) add({ speed: 1.5 }, over(knob(d, 'legs')))
  if (adjusts(d, 'arms')) add({ might: 1 }, over(knob(d, 'arms')))
  if (adjusts(d, 'limbs')) add({ might: 1 }, over(knob(d, 'limbs')))
  add({ might: 1, speed: -0.4 }, over(knob(d, 'chest')))
  add({ guard: 1.2, speed: -0.6 }, over(knob(d, 'belly')))
  add({ guard: 0.8 }, over(knob(d, 'hips')))
  add({ speed: 0.7 }, over(knob(d, 'trunk')))
  add({ magic: 0.7 }, over(knob(d, 'neck')))
  add({ guard: 0.7 }, over(knob(d, 'heft')))
  add({ charm: 1.5 }, over(knob(d, 'eyes')))
  add({ magic: 1 }, over(knob(d, 'skull')))
  add({ might: 0.7 }, over(knob(d, 'muzzle')))
  // No two dragons of a kind are quite alike.
  const luck = random(d.seed ^ 0x5ca1e)
  for (let i = 0; i < 3; i++) luck()
  for (const k of statNames) all[k] += 6 * luck() - 3
  // Dragons grow into everything but charm, which is highest at hatching.
  const age = maturity(d),
    elder = Math.max(0, 1 - 8 / level(d))
  const grown = 0.46 + 0.62 * age + 0.3 * elder,
    sweet = 1.3 - 0.35 * age
  for (const k of statNames)
    all[k] = Math.min(99, Math.max(1, Math.round(all[k] * (k === 'charm' ? sweet : grown))))
  return all
}
export const power = (s: Record<Stat, number>) => statNames.reduce((sum, k) => sum + s[k], 0)

// The studio calls every mutation rare. A grown dragon that carries one is a
// legend, and a second element or full maturity lifts a card above common.
export const rarities = ['Common', 'Uncommon', 'Rare', 'Legendary'] as const
export function rarity(d: DNA) {
  if (d.mutation) return level(d) >= 8 ? 3 : 2
  return (d.echo !== undefined && d.echo !== d.element) || level(d) >= 8 ? 1 : 0
}

// Two moves per card: one breathed, one from a part the dragon really has.
export type Part = 'mouth' | 'tail' | 'crown' | 'wings' | 'coat' | 'belly'
export type Move = { title: string; about: string; power: number; from: Stat; part: Part; rare?: boolean }
const breaths = [
  ['Pollen Sneeze', 'Flowers pop up wherever it lands.', 'Bramble Breath', 'Vines burst out and hold on tight.'],
  ['Spark Hiccup', 'Warm, wobbly and a little bit smoky.', 'Cinder Breath', 'A roaring stream of living fire.'],
  ['Snow Puff', 'One small cloud, one big shiver.', 'Glacier Breath', 'Freezes a waterfall in mid-air.'],
  ['Static Fuzz', 'Makes every hair stand up.', 'Thunder Breath', 'You see it first and hear it after.'],
  ['Bubble Trick', 'Dozens of bubbles, all of them ticklish.', 'Riptide Breath', 'Pulls the whole sea along with it.'],
]
type Trick = [title: string, about: string, from: Stat]
const tails: (Trick | undefined)[] = [
  ['Plume Flick', 'A soft swish that hides a quick turn.', 'charm'],
  ['Torch Tail', 'Lights the dark and warms cold paws.', 'magic'],
  ['Fluke Slap', 'One splash soaks everyone nearby.', 'speed'],
  ['Shard Sweep', 'Crystal edges ring like bells.', 'guard'],
  ['Thorn Lash', 'Nobody sneaks up from behind.', 'guard'],
  ['Ribbon Snare', 'Pretty to look at, hard to escape.', 'charm'],
  ['Hammer Swing', 'The ground remembers this one.', 'might'],
  undefined,
  ['Wind-up Whack', 'Click, click, click and off it goes.', 'guard'],
  ['Propeller Push', 'Full steam ahead, tail first.', 'speed'],
  ['Falling Star', 'Make a wish, then duck.', 'magic'],
  ['Lantern Glow', 'Nobody gets lost on its watch.', 'charm'],
  ['Hundred Eyes', 'They all look back at you.', 'charm'],
]
const heads: (Trick | undefined)[] = [
  ['Antler Toss', 'Scoops up trouble and throws it far.', 'might'],
  ['Ram Charge', 'Head down, no brakes.', 'might'],
  ['Crown Flash', 'Its jewels catch every bit of light.', 'magic'],
  ['Gill Flutter', 'So sweet that foes forget to fight.', 'charm'],
  ['Scimitar Hook', 'Two swift curves, one clean catch.', 'might'],
  ['Bunny Bounce', 'Up, over and gone before you blink.', 'speed'],
  undefined,
  ['Unicorn Spark', 'One touch and flowers grow.', 'magic'],
  ['Full Steam', 'Goggles down, all valves open.', 'guard'],
  ['Crystal Chime', 'Rings so clear that shields crack.', 'magic'],
  ['Blazing Charge', 'Horns first, fire right behind.', 'might'],
  ['Moonbeam', 'Soft light with a long reach.', 'magic'],
  ['Radio Zap', 'It heard your plan before you did.', 'speed'],
]
const flights: (Trick | undefined)[] = [
  ['Feather Gale', 'A single beat bends the trees.', 'sky'],
  ['Night Dive', 'Drops without a sound.', 'sky'],
  ['Moth Dust', 'Glitter that makes you sleepy.', 'charm'],
  ['Koi Glide', 'Swims through air like water.', 'magic'],
  ['Leaf Whirl', 'Autumn, all at once.', 'sky'],
  undefined,
  ['Needle Dart', 'Stops, hovers and strikes.', 'speed'],
  ['Gear Grinder', 'Every cog turns the same way: yours.', 'guard'],
  ['Rocket Boost', 'Three, two, one and gone.', 'speed'],
  ['Prism Burst', 'Splits one ray into seven.', 'magic'],
  ['Phoenix Dive', 'Burns out and rises again.', 'might'],
  ['Starfall', 'The night sky, folded and thrown.', 'magic'],
]
const wonders: Record<string, Trick> = {
  'Twin tails': ['Double Swing', 'Dodge one tail and meet the other.', 'might'],
  'Solar halo': ['Sunburst', 'Its halo turns night into noon.', 'magic'],
  'Seraph wings': ['Six-Wing Rise', 'Climbs past the clouds in one breath.', 'sky'],
  Albino: ['Moonlit Coat', 'Glows softly when all else is dark.', 'charm'],
  Midnight: ['Vanish', 'Now you see it. Now you don’t.', 'speed'],
  Gilded: ['Golden Hide', 'Arrows bounce off with a chime.', 'guard'],
}
export function moves(d: DNA, s = statsOf(d)): [Move, Move] {
  const five = (n: number) => 5 * Math.max(1, Math.round(n / 5))
  const old = +weaned(d),
    breath = breaths[d.element]
  const known = [tails[d.tail], heads[d.crown], flights[d.wings]].filter((t) => t !== undefined)
  const wonder = wonders[d.mutation ?? '']
  // Of the parts it has, a dragon fights with the one it is best at.
  const trick = wonder ?? known.sort((a, b) => s[b[2]] - s[a[2]])[0] ?? (['Belly Flop', 'No horns, no wings, no problem.', 'might'] as Trick),
    [title, about, from] = trick
  const part = wonder
    ? ({ 'Twin tails': 'tail', 'Solar halo': 'crown', 'Seraph wings': 'wings' } as Record<string, Part>)[d.mutation!] ?? 'coat'
    : trick === tails[d.tail] ? 'tail' : trick === heads[d.crown] ? 'crown' : trick === flights[d.wings] ? 'wings' : 'belly'
  return [
    { title: breath[2 * old], about: breath[2 * old + 1], power: five(0.5 * s.magic + 0.5 * s.might + 10 * old), from: 'magic', part: 'mouth' },
    { title, about, power: five(s[from] + (wonder ? 20 : 0)), from, part, ...(wonder && { rare: true }) },
  ]
}
