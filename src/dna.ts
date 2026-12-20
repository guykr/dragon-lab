export const traits = {
  build: ['Titan', 'Prowler', 'Regal'],
  body: ['Drake', 'Wyvern', 'Wyrm'],
  element: ['Bloom', 'Ember', 'Frost', 'Storm', 'Tide'],
  face: ['Classic', 'Griffin', 'Lynx', 'Eastern'],
  crown: ['Antlers', 'Ram', 'Diadem', 'Axolotl', 'Scimitar', 'Bunny'],
  wings: ['Feather', 'Bat', 'Moth', 'Koi', 'Leaf', 'None'],
  tail: ['Plume', 'Flame', 'Fluke', 'Crystal', 'Thorns', 'Ribbon'],
  pattern: ['Dapple', 'Tiger', 'Constellation', 'Pearl'],
} as const
export interface DNA {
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
  const rand = random(seed),
    pick = (n: number) => Math.floor(rand() * n)
  const body = pick(3)
  return {
    face: pick(4),
    seed,
    body,
    element: pick(5),
    crown: pick(6),
    wings: pick(body === 1 ? 5 : 6),
    tail: pick(6),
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
