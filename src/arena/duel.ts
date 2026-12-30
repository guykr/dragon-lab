import { random, type DNA } from '../dna.ts'
import { statsOf } from '../stats.ts'
import { attacksOf, defensesOf, matchup, natureOf, styleOf, type Attack, type Defense } from './repertoire.ts'

// A fight, worked out from start to end before anything is shown. Two dragons and a seed
// always give the same fight. It uses what their cards say and touches neither of them.
export type Corner = 0 | 1
export const other = (c: Corner) => (1 - c) as Corner
// Charmed means that the attacker looked into a pair of large eyes and thought better of it.
export type Outcome = 'hit' | 'great' | 'blocked' | 'dodged' | 'charmed'
export type Blow = {
  by: Corner
  attack: Attack
  outcome: Outcome
  // How the other one got away or took it, for a blow that was dodged or blocked.
  defense?: Defense
  // How the element of the attack does against the other dragon: 1 beats it, -1 is beaten.
  // Always 0 for claws, tails and the like.
  match: number
  damage: number
  // What both have left afterwards.
  health: [number, number]
  // Once in a fight a dragon that is nearly beaten may pull itself together.
  rally: boolean
}
export type Fight = {
  seed: number
  health: [number, number]
  attacks: [Attack[], Attack[]]
  blows: Blow[]
  winner: Corner
  // Whether the loser is knocked out or lies down by itself.
  finish: 'out' | 'yields'
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
// Every stat is good for something: might, magic and the moves for damage, guard for health
// and blocking, speed for more turns, sky for getting out of the way, magic for great hits,
// charm for a foe that hesitates. Ten points of any are worth about as much.
function fighter(d: DNA) {
  const s = statsOf(d)
  return {
    d,
    s,
    nature: natureOf(d),
    attacks: attacksOf(d),
    health: Math.round(120 + 1.15 * s.guard + 0.2 * s.might),
    turn: 1 / (135 + s.speed),
  }
}
export function duel(a: DNA, b: DNA, seed: number): Fight {
  const roll = random(Math.imul(seed ^ 0x2f6e2b1, 2654435761) >>> 0)
  for (let i = 0; i < 4; i++) roll()
  const both = [fighter(a), fighter(b)] as const,
    health: [number, number] = [both[0].health, both[1].health],
    // How each of them feels today.
    form = both.map(() => 0.86 + 0.28 * roll()),
    due = both.map(({ turn }) => turn * (0.4 + 0.9 * roll())),
    rallied = [false, false],
    // What both did most recently, so that nothing is seen again too soon.
    used: [Attack[], Attack[]] = [[], []],
    saved: (string | undefined)[] = [],
    blows: Blow[] = []
  // How much better one is than the other at something, from -1 to 1.
  const edge = (x: number, y: number) => (x - y) / (x + y + 40)
  let streak = 0
  while (health[0] > 0 && health[1] > 0) {
    // Whoever is due first, but never three times in a row.
    let by: Corner = due[0] <= due[1] ? 0 : 1
    const before = blows.at(-1)?.by
    if (by === before && streak >= 2) by = other(by)
    streak = by === before ? streak + 1 : 1
    const foe = other(by),
      me = both[by],
      them = both[foe]
    due[by] = Math.max(due[by], due[foe] - them.turn) + me.turn * (0.75 + 0.5 * roll())
    const rally = !rallied[by] && health[by] < 0.36 * me.health && roll() < 0.6
    if (rally) {
      rallied[by] = true
      health[by] = Math.round(health[by] + 0.1 * me.health)
    }
    // Something new as long as there is any, and the moves on the card more often than the
    // others. A dragon also knows what its element is good for: against one it beats it uses
    // that more, against one that beats it rather claws and tail. One that rallies shows its best.
    const fresh = me.attacks.filter((x) => !used[by].includes(x)),
      against = matchup(me.d.element, them.d.element),
      matches = (x: Attack) => (x.elemental ? against : 0),
      strong = (x: Attack) => x.power * (1 + 0.2 * matches(x)),
      best = [...fresh].sort((x, y) => strong(y) - strong(x))[0],
      weight = (x: Attack) => (x.kind === 'strike' ? 1 : 2) * [0.45, 1, 1.8][matches(x) + 1]
    let pick = roll() * fresh.reduce((sum, x) => sum + weight(x), 0)
    const attack = rally ? best : (fresh.find((x) => (pick -= weight(x)) < 0) ?? best)
    used[by].push(attack)
    if (used[by].length > Math.max(3, me.attacks.length - 3)) used[by].shift()
    const match = matches(attack),
      luck = roll(),
      dodge = clamp(0.15 + 0.36 * edge(them.s.sky, me.s.sky), 0.03, 0.34),
      charm = clamp(0.07 + 0.36 * edge(them.s.charm, me.s.charm), 0.01, 0.22),
      block = clamp(0.17 + 0.22 * edge(them.s.guard, me.s.might) - 0.06 * match, 0.05, 0.36),
      great = clamp(0.14 + 0.32 * edge(me.s.magic, them.s.magic), 0.05, 0.3)
    let outcome: Outcome = rally
      ? 'great'
      : luck < dodge
        ? 'dodged'
        : luck < dodge + charm
          ? 'charmed'
          : luck < dodge + charm + block
            ? 'blocked'
            : luck > 1 - great
              ? 'great'
              : 'hit'
    const force = { hit: 1, great: 1.5, blocked: 0.4, dodged: 0, charmed: 0 }[outcome]
    // Everything gets a little fiercer, so no fight goes on forever.
    const fury = 1 + 0.045 * blows.length,
      damage = Math.min(health[foe], Math.round(force * fury * form[by] * (1 + 0.2 * match) * (0.82 + 0.36 * roll()) * (17 + 0.52 * attack.power)))
    // Nobody goes down behind a shield.
    if (outcome === 'blocked' && damage === health[foe]) outcome = 'hit'
    health[foe] -= damage
    let defense: Defense | undefined
    if (outcome === 'dodged' || outcome === 'blocked') {
      // Another one than last time, unless a body knows only one against this.
      const known = defensesOf(them.d, styleOf(me.d, attack), outcome, -match, them.nature),
        other = known.filter((x) => x.kind !== saved[foe]),
        ways = other.length ? other : known
      // Its element comes first where it holds best, and often against everything else.
      const likely = (x: Defense) => (['wall', 'clash', 'blink'].includes(x.kind) ? [1, 1.6, 3.5][1 - match] : 1)
      let draw = roll() * ways.reduce((sum, x) => sum + likely(x), 0)
      defense = ways.find((x) => (draw -= likely(x)) < 0) ?? ways[0]
      saved[foe] = defense.kind
    }
    blows.push({ by, attack, outcome, ...(defense && { defense }), match, damage, health: [...health], rally })
  }
  const winner: Corner = health[0] > 0 ? 0 : 1
  return {
    seed,
    health: [both[0].health, both[1].health],
    attacks: [both[0].attacks, both[1].attacks],
    blows,
    winner,
    finish: blows.at(-1)!.outcome === 'great' || roll() < 0.5 ? 'out' : 'yields',
  }
}
