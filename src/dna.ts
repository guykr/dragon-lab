export const traits = {
  build: ['Titan', 'Prowler', 'Regal'],
  body: [
    'Drake',
    'Wyvern',
    'Wyrm',
    'Ironback',
    'Starcoil',
    'Prismantis',
    'Sunmane',
    'Leviathan',
    'Caldera',
    'Elderwood',
    'Wolfkin',
    'Skipper',
    'Gryphon',
  ],
  element: ['Bloom', 'Ember', 'Frost', 'Storm', 'Tide'],
  face: ['Classic', 'Griffin', 'Lynx', 'Eastern'],
  crown: ['Antlers', 'Ram', 'Diadem', 'Axolotl', 'Scimitar', 'Bunny'],
  wings: ['Feather', 'Bat', 'Moth', 'Koi', 'Leaf', 'None', 'Lacewing'],
  tail: ['Plume', 'Flame', 'Fluke', 'Crystal', 'Thorns', 'Ribbon', 'Hammer'],
  pattern: ['Dapple', 'Tiger', 'Constellation', 'Pearl'],
} as const
export const mutations = ['Twin tails', 'Solar halo', 'Seraph wings'] as const
export const mutationLevel = 4
export const mutationChance = 0.08
export const inheritanceChance = 0.35
export const level = (d: DNA) => (d.generation ?? 0) + 1
// Skeletal maturity peaks at level 8. Older dragons still gain scale.
export const maturity = (d: DNA) => Math.min(1, ((level(d) - 1) / 7) ** 0.86)
// Fast juvenile growth tapers so even old bloodlines stay on the plinth.
export const growth = (d: DNA) => 1 + 0.85 * (1 - Math.pow(level(d), -0.46))
export interface DNA {
  mutation?: (typeof mutations)[number]
  build: number
  generation?: number
  echo?: number
  face: number
  seed: number
  body: number
  element: number
  crown: number
  wings: number
  tail: number
  pattern: number
  span: number
  horns: number
  size: number
  hue: number
}
export const random = (seed: number) => () => {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 4294967296
}
export function generate(seed: number): DNA {
  const rand = random(Math.imul(seed, 2654435761)),
    pick = (n: number) => Math.floor(rand() * n)
  const body = pick(traits.body.length)
  return {
    face: pick(4),
    seed,
    body,
    element: pick(5),
    crown: pick(6),
    wings: pick(body === 1 ? 5 : traits.wings.length),
    tail: pick(traits.tail.length),
    pattern: pick(4),
    span: 80 + pick(46),
    horns: 74 + pick(60),
    size: 76 + pick(47),
    hue: pick(53) - 26,
    build: pick(3),
  }
}
export function valid(d: DNA) {
  return (
    !!d &&
    (d.mutation === undefined || (level(d) >= mutationLevel && mutations.includes(d.mutation))) &&
    (d.echo === undefined || (Number.isInteger(d.echo) && !!traits.element[d.echo])) &&
    (d.generation === undefined || (Number.isSafeInteger(d.generation) && d.generation >= 0)) &&
    Number.isInteger(d.seed) &&
    d.seed >= 0 &&
    d.seed < 1e6 &&
    (Object.keys(traits) as (keyof typeof traits)[]).every(
      (k) => Number.isInteger(d[k]) && !!traits[k][d[k]],
    ) &&
    [d.size, d.span, d.horns].every((n) => Number.isInteger(n) && n >= 60 && n <= 140) &&
    Number.isInteger(d.hue) &&
    Math.abs(d.hue) <= 60
  )
}
export const starters: DNA[] = [
  [21348, 0, 0, 0, 0, 0, 0, 105, 102, 99, 0],
  [8312, 1, 1, 4, 1, 1, 1, 112, 105, 112, 0],
  [30172, 2, 2, 2, 3, 3, 3, 86, 112, 92, 0],
  [9646, 0, 3, 5, 2, 5, 2, 122, 114, 79, -9],
  [78885, 2, 4, 3, 5, 2, 0, 100, 116, 118, -26],
  [35621, 1, 0, 1, 4, 4, 3, 108, 115, 97, -36],
].map(([seed, body, element, crown, wings, tail, pattern, span, horns, size, hue], i) => ({
  build: [2, 1, 2, 0, 1, 0][i],
  face: [0, 0, 3, 2, 3, 1][i],
  seed,
  body,
  element,
  crown,
  wings,
  tail,
  pattern,
  span,
  horns,
  size,
  hue,
}))
export const specimens: DNA[] = [
  // build, face, element, crown, wings, tail, pattern, hue, mass, span, horns
  [0, 0, 2, 1, 5, 6, 1, 15, 119, 80, 82],
  [2, 3, 3, 0, 5, 3, 2, -18, 84, 96, 98],
  [1, 1, 4, 5, 6, 5, 3, -27, 88, 118, 65],
  [0, 2, 1, 4, 5, 0, 1, 22, 110, 95, 74],
  [2, 0, 4, 3, 5, 2, 2, 18, 121, 100, 84],
  [0, 0, 1, 4, 5, 1, 1, -8, 108, 92, 85],
  [0, 3, 0, 0, 5, 4, 0, -30, 104, 89, 88],
].map(([build, face, element, crown, wings, tail, pattern, hue, size, span, horns], i) => ({
  seed: 56021 + i * 8021,
  body: i + 3,
  build,
  face,
  element,
  crown,
  wings,
  tail,
  pattern,
  hue,
  size,
  span,
  horns,
}))
export const hatchlings: DNA[] = [
  [91441, 2, 2, 4, 1, 0, 0, 0, 84],
  [19255, 4, 0, 4, 1, 2, 2, 0, 78],
  [36412, 1, 1, 4, 0, 0, 2, 0, 103],
].map(([seed, element, face, crown, wings, tail, build, hue, span], i) => ({
  seed,
  element,
  face,
  crown,
  wings,
  tail,
  build,
  hue,
  span,
  body: i + 10,
  pattern: 3,
  horns: 92,
  size: 100,
}))
// Regular level-one DNA. The portrait links only project these to level eight.
export const portraitStudies: DNA[] = [
  { ...hatchlings[0], seed: 78163, element: 1, hue: 6, horns: 113 },
  { ...hatchlings[1] },
  { ...hatchlings[2], seed: 71483, element: 3, hue: 7, horns: 103 },
]
const prefixes = [
  'Briar Fern Thistle Clover Moss Willow Sage',
  'Cinder Ash Pyre Flint Blaze Flare Soot',
  'Glacier Rime Frost Hail Snow Mist Alpine',
  'Nova Star Dusk Moon Thunder Night Astral',
  'Reef Pearl Ripple Coral River Rain Ocean',
]
const endings = [
  'bloom',
  'crest',
  'wing',
  'song',
  'flare',
  'heart',
  'whisk',
  'fall',
  'thorn',
  'scale',
  'vale',
  'shade',
  'spire',
  'fin',
  'light',
]
export function name(d: DNA) {
  if (hatchlings[d.body - 10]?.seed === d.seed) return ['Ashling', 'Skipper', 'Aurelia'][d.body - 10]
  if (specimens[d.body - 3]?.seed === d.seed) return traits.body[d.body]
  const n = d.seed ^ 21348
  return (
    prefixes[d.element].split(' ')[n % 7] + endings[(Math.floor(n / 7) + 2 + d.tail) % endings.length]
  )
}
// The seven channels drive the same anatomical regions across families.
export const swatches = [
  ['126663', '34b99a', '91ebbc', 'ffedb0', 'ff7290', 'fac251', '185052'],
  ['542336', 'ba3431', 'fa6930', 'ffd394', 'ffdf54', 'ffad30', '2b1d30'],
  ['274a93', '6eb9ef', 'c6f6ff', 'f1eeff', '56efff', 'c98bf9', '223669'],
  ['342063', '8052d7', 'd8a4ff', 'ffe3ee', 'ff81c6', '6afaff', '231441'],
  ['124376', '168bb3', '52e3de', 'fff2ca', 'ff7965', 'ffc572', '142e56'],
]
