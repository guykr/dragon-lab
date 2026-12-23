import {
  coats,
  coatChance,
  shapes,
  mutationChance,
  mutationLevel,
  inheritanceChance,
  level,
  random,
  knob,
  knobs,
  type Knob,
  type DNA,
} from './dna.ts'
export const genes = ['body', 'build', 'face', 'crown', 'wings', 'tail', 'pattern'] as const
export type Gene = (typeof genes)[number]
export type Source = 'A' | 'B'
// The part each proportion follows.
const owners: Record<Knob, Gene> = {
  muzzle: 'face',
  eyes: 'face',
  iris: 'face',
  skull: 'face',
  arms: 'body',
  legs: 'body',
  sweep: 'wings',
  chest: 'build',
  belly: 'build',
  hips: 'build',
  limbs: 'build',
  trunk: 'build',
  neck: 'build',
  heft: 'tail',
}
// Traits the breeder has assigned to one parent. The rest follow the clutch.
export type Picks = Partial<Record<Gene | 'echo', Source>>
export type Cross = {
  child: DNA
  from: Record<Gene, Source>
  echoFrom: Source
  mutationFrom?: Source | 'new'
}

// Each pass groups a few compatible features while the next sibling reverses
// their parents. Every child gets a silhouette trait from both sides, unless the
// breeder assigns them.
const inheritance = ['AABABBA', 'BBABAAB', 'ABBAABA', 'BAABBAB', 'BAABABA', 'ABBABAB']
export function combine(
  a: DNA,
  b: DNA,
  element: number,
  sibling: number,
  picks: Picks = {},
): Cross {
  const index = sibling % inheritance.length
  const mask = inheritance[index].split('')
  // Keep the initial examples predictable. In later clutches, permute which
  // traits travel together, retaining complementary pairs within each clutch.
  const clutch = Math.floor(sibling / inheritance.length)
  if (clutch > 0) {
    const shuffle = random(a.seed ^ Math.imul(b.seed + 3, 1327) ^ Math.imul(clutch, 67531))
    for (let i = mask.length - 1; i > 0; i--) {
      const j = Math.floor(shuffle() * (i + 1))
      ;[mask[i], mask[j]] = [mask[j], mask[i]]
    }
  }
  const from = Object.fromEntries(genes.map((k, i) => [k, picks[k] ?? mask[i]])) as Record<
    Gene,
    Source
  >
  const parents = { A: a, B: b }
  // Exclude the catalyst to make switching it a controlled comparison.
  const rng = random(
    (Math.imul(a.seed + 11, 73856093) ^
      Math.imul(b.seed + 17, 19349663) ^
      Math.imul(sibling + 1, 83492791)) >>>
      0,
  )
  const seed = Math.floor(rng() * 1e6)
  const echoFrom =
    picks.echo ??
    (parents[from.wings].element === element ? (from.wings === 'A' ? 'B' : 'A') : from.wings)
  const echo = parents[echoFrom].element
  function blend(k: 'size' | 'horns' | 'span' | 'hue', gene: Gene) {
    const weight = (from[gene] === 'A' ? 0.68 : 0.32) + (rng() - 0.5) * 0.22
    const n = a[k] * weight + b[k] * (1 - weight) + (rng() - 0.5) * 16
    // An assigned part keeps its donor's proportions. Draw the rolls regardless,
    // so the other traits of this sibling stay put.
    if (picks[gene]) return parents[from[gene]][k]
    return Math.round(Math.min(k === 'hue' ? 60 : 140, Math.max(k === 'hue' ? -60 : 60, n)))
  }
  const child: DNA = {
    ...a,
    seed,
    element,
    echo,
    generation: Math.max(a.generation ?? 0, b.generation ?? 0) + 1,
    span: blend('span', 'wings'),
    horns: blend('horns', 'crown'),
    size: blend('size', 'build'),
    hue: blend('hue', 'pattern'),
  }
  for (const k of genes) child[k] = parents[from[k]][k]
  // Proportions lean toward the donor of the part they belong to. They draw from
  // a stream of their own and stay absent when neither parent carries one.
  const tilt = random((Math.imul(seed + 5, 48271) ^ 0x2f6b) >>> 0)
  for (const [k, gene] of Object.entries(owners) as [Knob, Gene][]) {
    const weight = 0.76 + 0.2 * tilt(),
      drift = tilt() - 0.5
    delete child[k]
    if (a[k] === undefined && b[k] === undefined) continue
    const donor = parents[from[gene]],
      other = parents[from[gene] === 'A' ? 'B' : 'A']
    const { min, max } = knobs[k]
    const n = picks[gene]
      ? knob(donor, k)
      : knob(donor, k) * weight + knob(other, k) * (1 - weight) + drift * (max - min) * 0.08
    child[k] = Math.round(Math.min(max, Math.max(min, n)))
  }
  // A mutation is a separate rare trait. Do not implicitly pass A's via the spread.
  delete child.mutation
  const result: Cross = { child, from, echoFrom }
  if (level(child) >= mutationLevel) {
    const donors = (['A', 'B'] as const).filter((side) => parents[side].mutation)
    if (donors.length && rng() < inheritanceChance) {
      const donor = donors[Math.floor(rng() * donors.length)]
      child.mutation = parents[donor].mutation
      result.mutationFrom = donor
    } else if (rng() < mutationChance) {
      const novel = shapes.filter((m) => m !== a.mutation && m !== b.mutation)
      child.mutation = novel[Math.floor(rng() * novel.length)]
      result.mutationFrom = 'new'
    }
  }
  // Rare coats draw from a stream of their own, so they never move a shape.
  if (!child.mutation) {
    const dye = random((Math.imul(seed + 17, 40503) ^ 0x51ed) >>> 0)
    dye()
    const donors = (['A', 'B'] as const).filter(
      (side) => level(child) < mutationLevel && parents[side].mutation,
    )
    if (donors.length && dye() < inheritanceChance) {
      const donor = donors[Math.floor(dye() * donors.length)]
      child.mutation = parents[donor].mutation
      result.mutationFrom = donor
    } else if (dye() < coatChance) {
      child.mutation = coats[Math.floor(dye() * coats.length)]
      result.mutationFrom = 'new'
    }
  }
  return result
}
