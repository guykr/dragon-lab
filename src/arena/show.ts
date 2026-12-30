import * as T from 'three'
import { random } from '../dna.ts'
import { walk } from '../gait.ts'
import { domed, add, beaten, ease, guard, hold, plan, type Plan } from './blows.ts'
import { pace, type Blasts } from './blasts.ts'
import { director, type Post, type View } from './camera.ts'
import { other, type Corner, type Fight } from './duel.ts'
import { standing, type Fighter, type Stance } from './fighter.ts'
import { breadth, type Held } from './keepsake.ts'
import { floorRadius } from './place.ts'
import { faraway, styleOf } from './repertoire.ts'

// The film of a fight. It is a function of time: whatever moment is asked for, both dragons,
// the camera and the words on screen follow from it. So a fight can be skipped, played again
// or stopped at a single picture.

export type Noise = 'step' | 'roar' | 'whoosh' | 'thud' | 'boom' | 'block' | 'breath' | 'charge' | 'heart' | 'fall' | 'win' | 'firework' | 'gong' | 'card' | 'shot' | 'storm' | 'clash'
// Something that happens once as time passes it. Its effects start from where the dragons
// are at that moment.
type Cue = { at: number; run?: (fx: Blasts) => void; noise?: Noise; loud?: number; element?: number }
type Shot = { from: number; view: (u: number, t: number) => View }
export type Words = { from: number; to: number; kind: 'name' | 'move' | 'word' | 'start' | 'win'; corner: Corner; text: string; rare?: boolean; tone?: string; guard?: boolean }
type Clip = { from: number; to: number; stances: (t: number) => [Stance, Stance] }
const { min, max, abs, sin } = Math
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const words = { hit: 'Hit!', great: 'Super hit!', blocked: 'Blocked!', dodged: 'Dodged!', charmed: 'Charmed!' }

export function show(pair: [Fighter, Fighter], fight: Fight, names: [string, string], aspect: () => number) {
  const roll = random(Math.imul(fight.seed + 9, 0x9e3779b1) >>> 0)
  for (let i = 0; i < 4; i++) roll()
  const some = () => roll() - 0.5,
    look = director(aspect)
  const [a, b] = pair,
    small = min(a.tall, b.tall),
    big = max(a.tall, b.tall)
  // Room to run up in, more of it for large ones.
  const gap = 2.7 + 0.32 * (a.tall + b.tall),
    lean = (b.front - a.front) / 2
  a.home = -(gap / 2 + a.front + lean)
  b.home = gap / 2 + b.front - lean

  for (const f of pair) {
    const s = standing()
    guard(f, 0, s.motion)
    f.measure(s)
  }

  const clips: Clip[] = [],
    shots: Shot[] = [],
    cues: Cue[] = [],
    captions: Words[] = [],
    health: { at: number; left: [number, number] }[] = [{ at: 0, left: [...fight.health] }],
    // Shaking, fires that flare up and slow motion, each with its moment and strength.
    jolts: [number, number][] = [],
    thrills: [number, number][] = [],
    slow: { from: number; to: number; rate: number }[] = [],
    // The camera jerks closer for a moment.
    punches: [number, number][] = [],
    // How dark it gets while someone strong attacks.
    dims: [from: number, to: number, much: number][] = [],
    // What to show where nothing may move.
    stills: number[] = [],
    // When each blow arrives, for tests and contact sheets.
    hits: number[] = []
  let now = 0
  const v = () => new T.Vector3()
  const ready = (f: Fighter, t: number): Stance => {
    const s = standing()
    guard(f, t, s.motion)
    s.motion.look += f.way * 0.16
    return s
  }
  const element = (f: Fighter) => f.d.element
  const mouth = (f: Fighter) => f.snout(v()).lerp(f.head(v()), 0.18)
  // How large effects are around one of them.
  const size = (f: Fighter) => 0.42 + 0.3 * f.tall
  // And what it throws: the older, the larger, on top of its own size.
  const might = (f: Fighter) => size(f) * (0.5 + 1.5 * f.vigor)
  const every = (from: number, to: number, step: number, run: (fx: Blasts, t: number) => void) => {
    for (let t = from; t < to; t += step) cues.push({ at: t, run: (fx) => run(fx, t) })
  }

  // Both come in, one after the other.
  for (const f of pair) {
    const from = now,
      i = f.corner,
      { flies } = f,
      stride = 1 / f.cycle(1),
      reach = floorRadius + 1.2 - abs(f.home)
    // A cycle at a run brings it `stride` further. Small ones start inside the gate.
    const legs = f.kind === 'glide' ? 1.1 : 1.75,
      far = flies ? 5.6 : min(reach, stride * legs * 2.1),
      walked = flies ? 1.75 : 2.1,
      length = walked + 1.75
    const high = 2.4 + 0.5 * f.tall
    const enter = (t: number): Stance => {
      const s = ready(f, from + t),
        m = s.motion,
        u = min(1, t / walked)
      if (flies) {
        const down = ease(u, 0, 1)
        s.ahead = -far * (1 - down) ** 1.25
        m.lift += (high * (1 - ease(u, 0.06, 1))) / f.scale
        const flap = hold(t, -0.1, 0, walked - 0.15, walked + 0.12)
        add(m, { wing: 0.34 + 0.42 * sin(t * 13), late: 0.3 + 0.42 * sin(t * 13 - 0.5), lean: -0.16, nod: 0.1, foreLFwd: 0.2, foreRFwd: 0.12, hindLFwd: -0.26, hindRFwd: -0.16, hindLHeel: 0.3, hindRHeel: 0.3, unfurl: 0.08 }, flap)
        add(m, { crouch: 0.34, squash: 0.05, nod: 0.1 }, hold(t, walked - 0.08, walked + 0.05, walked + 0.08, walked + 0.4))
      } else {
        // Slows down only for the last few steps.
        const way = u < 0.72 ? u : u - (u - 0.72) ** 2 * 1.45,
          all = 1 - 0.28 ** 2 * 1.45
        s.ahead = -far * (1 - way / all)
        add(m, walk(f.d, (far + s.ahead) * f.cycle(1), hold(t, -0.2, -0.1, walked - 0.3, walked + 0.05), 1))
      }
      // Tells everyone that it is here.
      const roar = hold(t, walked + 0.12, walked + 0.42, walked + 1.2, walked + 1.65)
      add(m, { nod: -0.3, hoist: 0.12, reach: 0.12, lean: -0.1, gape: f.weaned ? 1 : 0.25, wing: 0.42, late: 0.36, unfurl: 0.12, spread: 0.06, squint: 0.14, curl: 0.2, crouch: -0.02, look: f.way * (0.2 + 0.03 * sin(t * 46)) }, roar)
      return s
    }
    const absent = standing()
    absent.hidden = true
    clips.push({ from, to: from + length, stances: (t) => (i ? [ready(a, from + t), enter(t)] : [enter(t), absent]) })
    // First low in front of it, then close to its face.
    shots.push(
      {
        from,
        view(u) {
          // The camera waits where it will arrive, and sees it come.
          const near = look.hero(f, 32 + 10 * u, mix(1.12, 1.26, u))
          near.eye.y += 0.12 * f.tall
          return near
        },
      },
      { from: from + walked + 0.02, view: (u) => look.face(f, 40 - 14 * u, 3, 34, 1.42 - 0.2 * u) },
    )
    if (!flies) every(from + 0.15, from + walked, 0.3 + 0.1 * f.tall, (fx) => fx.dust(f.place.position, 0.24 * size(f), 2))
    cues.push(
      { at: from + (flies ? walked - 0.02 : 0.05), noise: flies ? 'thud' : 'step', loud: min(1, 0.3 * f.tall), run: flies ? (fx) => (fx.dust(f.place.position, size(f), 12), fx.ring(f.place.position, 2.4 * size(f), new T.Color(0xffe2b8), 0.5)) : undefined },
      { at: from + walked + 0.3, noise: 'roar', element: element(f), loud: f.tall, run: (fx) => fx.rally(element(f), f.place.position, 0.8 * size(f) + 0.3) },
    )
    if (f.weaned) every(from + walked + 0.4, from + walked + 1.1, 0.05, (fx) => {
      const jaws = mouth(f)
      fx.gather(element(f), jaws, 0.42 * size(f))
    })
    if (flies) jolts.push([from + walked, 0.12 * f.tall])
    thrills.push([from + 0.3, 0.35], [from + walked + 0.35, 0.6])
    captions.push({ from: from + (flies ? 0.7 : 0.9), to: from + length - 0.1, kind: 'name', corner: i, text: names[i] })
    stills.push(from + walked + 0.75)
    now += length
  }

  // They size each other up. A rematch starts here.
  const begins = now
  {
    const from = now,
      length = 2
    clips.push({
      from,
      to: from + length,
      stances: (t) =>
        pair.map((f) => {
          const s = ready(f, from + t)
          const glare = hold(t, 0.1, 0.5, 1.45, 1.95)
          add(s.motion, { nod: 0.26, hoist: -0.1, reach: 0.12, crouch: 0.12, squint: 0.34, raise: -0.12, wing: 0.2, late: 0.16, gape: 0.18 }, glare)
          return s
        }) as [Stance, Stance],
    })
    shots.push({ from, view: (u) => look.pair(pair, 14 - 26 * u, 3 + 3 * u, 32, 1.14 - 0.12 * ease(u)) })
    captions.push({ from: from + 0.75, to: from + length + 0.15, kind: 'start', corner: 0, text: 'Fight!' })
    cues.push({ at: from + 0.75, noise: 'gong' })
    thrills.push([from + 0.7, 0.7])
    now += length
  }

  // Blow by blow.
  const plans: Plan[] = []
  fight.blows.forEach((blow, n) => {
    const me = pair[blow.by],
      foe = pair[other(blow.by)],
      from = now,
      last = n === fight.blows.length - 1,
      { attack, outcome, rally, defense } = blow,
      style = styleOf(me.d, attack),
      p = plan(me, foe, style, outcome, last, rally, fight.seed * 31 + n * 7 + 1, from, defense),
      far = faraway(style),
      { go, hit, end, pour } = p,
      tone = element(me),
      mine = might(me),
      { stage } = me,
      theirs = size(foe),
      at = (t: number) => from + t,
      hurts = outcome === 'hit' || outcome === 'great',
      charmed = outcome === 'charmed',
      force = { hit: 0.5, great: 1, blocked: 0.3, dodged: 0, charmed: 0 }[outcome] + (last ? 0.25 : 0)
    plans.push(p)
    clips.push({ from, to: from + end, stances: (t) => (blow.by ? [p.target(t), p.attacker(t)] : [p.attacker(t), p.target(t)]) })
    captions.push({ from: at(rally ? 1.15 : 0.08), to: at(hit + (charmed ? 0.1 : 0.35)), kind: 'move', corner: blow.by, text: attack.title, rare: attack.rare })
    if (rally) captions.push({ from: at(0.1), to: at(1.1), kind: 'word', corner: blow.by, text: 'Not giving up!', tone: 'rally' })
    captions.push({ from: at(hit + 0.04), to: at(hit + (last ? 1.1 : charmed ? 1.25 : 0.95)), kind: 'word', corner: other(blow.by), text: defense?.title ?? (outcome === 'hit' && blow.match ? (blow.match > 0 ? 'Extra strong!' : 'Weak hit!') : words[outcome]), tone: outcome === 'hit' && blow.match > 0 ? 'strong' : outcome, guard: !!defense })
    if (rally) health.push({ at: at(0.5), left: blow.by ? [blow.health[0] + blow.damage, blow.health[1]] : [blow.health[0], blow.health[1] + blow.damage] })
    health.push({ at: at(hit), left: blow.health })

    // Where two streams meet, nearer to the one that only answers.
    const clashes = defense?.kind === 'clash',
      meet = () => mouth(me).lerp(mouth(foe), 0.58)
    // Where it is aimed. Someone who slips away leaves an empty spot behind.
    const spot = v()
    const goal = () => {
      if (outcome === 'dodged') {
        // Over someone who ducks, and through where everyone else was.
        const over = defense?.kind === 'duck'
        return spot.set(foe.home - foe.way * (over ? 1.4 + 0.4 * foe.back : -0.2 * foe.front), (over ? 1.12 : 0.42) * foe.tall, 0).clone()
      }
      if (clashes) return meet()
      return breast()
    }
    // On the skin of the chest, where the foe can be seen to take it.
    const walled = outcome === 'blocked' && defense?.kind === 'wall',
      wall = () => new T.Vector3(foe.home + foe.way * (0.92 * foe.front + 0.3), 0, 0)
    const behind = outcome === 'blocked' && !clashes && defense?.kind !== 'wall' && defense?.kind !== 'parry'
    const breast = () => {
      const g = foe.skin(0.62 * foe.stands, v())
      // Nothing gets through a wall.
      if (walled) return g.setX(wall().x + foe.way * 0.15).setY(min(g.y, 0.34 * foe.tall + 0.2))
      if (behind) g.x = foe.way * max(foe.way * g.x + domed(foe), foe.way * foe.snout(v()).x + 0.1)
      return g
    }
    const front = () => {
      const g = outcome === 'dodged' ? goal() : breast()
      g.x += foe.way * 0.06 * foe.tall
      g.z += 0.14 * foe.tall
      return g
    }
    // The point where a jump lands on the foe.
    const contact = () => {
      const tip = style === 'spin' ? me.tip(v()) : style === 'flop' ? me.chest(v()) : me.snout(v()),
        chest = 0.62 * foe.stands,
        g = foe.skin(T.MathUtils.clamp(mix(chest, tip.y, style === 'swipe' ? 0.3 : 0.7), 0.2 * foe.tall, 0.92 * foe.stands), v())
      g.x = mix(g.x, tip.x, 0.2)
      g.z += 0.14 * foe.tall
      return g
    }
    if (rally) {
      cues.push({ at: at(0.3), noise: 'roar', element: tone, loud: me.tall, run: (fx) => fx.rally(tone, me.place.position, mine + 0.3) })
      thrills.push([at(0.3), 0.8])
    }
    // Light gathers where the attack will come from.
    const source = () =>
      style === 'breath' || style === 'orbs' || style === 'roar' ? mouth(me) : style === 'stomp' ? me.place.position.clone().add(new T.Vector3(me.way * 0.7 * me.front, 0.15, 0.1)) : attack.part === 'tail' ? me.tip(v()) : attack.part === 'crown' ? me.crest(v()) : me.chest(v()).add(new T.Vector3(me.way * 0.4 * me.front, 0.25 * me.tall, 0))
    if (far) {
      every(at(go - 0.7), at(go), 0.04, (fx) => fx.gather(tone, source(), 0.6 * mine))
      if (stage > 2) every(at(go - 0.8), at(go), 0.05, (fx) => fx.aura(tone, me.place.position, 0.55 * me.tall + 0.4, 0.6 * me.tall + 0.5))
      if (stage > 2) dims.push([at(go - 0.6), at(charmed ? hit + 0.1 : hit + 0.5 * pour), stage > 3 ? 0.62 : 0.4])
      cues.push({ at: at(go - 0.7), noise: 'charge', element: tone })
    }
    if (charmed) {
      // The attack really sets off. A look from the other side meets it, and what was meant to
      // hurt comes apart into hearts: half way across, or around whoever came running.
      const half = () => (far ? source().lerp(foe.chest(v()), 0.5) : me.chest(v()).add(new T.Vector3(me.way * 0.6 * me.front, 0.05 * me.tall, 0.2)))
      if (far) {
        const strong = me.weaned,
          sweep = (now: number) => ease((now - at(go)) / (hit - go)),
          ground = (k: number) => new T.Vector3(mix(me.place.position.x + me.way * me.front, 0.5 * (me.home + foe.home), k), 0, 0)
        if (style === 'orbs') cues.push({ at: at(go), noise: 'shot', element: tone, loud: 0.7, run: (fx) => fx.orb(tone, mouth(me), half(), 0.7 * mine + 0.1, hit - go) })
        else if (style === 'fall') for (const k of [0, 0.12, 0.24]) cues.push({ at: at(go + 0.1 + k), run: (fx) => fx.fall(tone, half(), 0.6 * mine + 0.25, 0.3) })
        else if (style === 'stomp') for (const k of [0.15, 0.4, 0.65, 0.9]) cues.push({ at: at(mix(go, hit, k)), noise: k < 0.2 ? 'boom' : undefined, loud: 0.5, run: (fx) => fx.sprout(tone, ground(k), (0.4 + 0.4 * k) * mine + 0.1) })
        else {
          every(at(go), at(hit - 0.04), 1 / (style === 'storm' || style === 'surge' ? 60 : 40), (fx, now) => {
            const k = sweep(now)
            if (style === 'storm') fx.twister(tone, ground(k), (0.4 + 0.6 * k) * (0.5 * foe.tall + 0.8 * mine), 0.7 * mine + 0.15)
            else if (style === 'surge') fx.surge(tone, ground(k), me.way, (0.35 + 0.5 * k) * min(0.9 * mine + 0.2, foe.tall))
            else if (style === 'cast') fx.beam(tone, source(), source().lerp(half(), k), 0.7 * mine + 0.1)
            else if (style === 'breath') fx.stream(tone, mouth(me), half(), 0.7 * mine + 0.12, strong)
          })
          if (style === 'gale') every(at(go), at(hit), 0.08, (fx) => fx.gust(tone, source(), half(), 0.7 * mine + 0.2, me.d.wings === 0 || me.d.wings === 2))
          if (style === 'roar') every(at(go), at(hit), 0.12, (fx) => fx.wave(tone, mouth(me), half(), 0.8 * mine + 0.2))
          cues.push({ at: at(go), noise: style === 'storm' || style === 'surge' ? 'storm' : style === 'roar' ? 'roar' : 'breath', element: tone, loud: 0.8 })
        }
      } else {
        cues.push({ at: at(go), noise: 'whoosh', loud: 0.8, run: (fx) => fx.dust(me.place.position, 0.7 * mine, 7, new T.Vector3(-me.way, 0, 0)) })
        every(at(go + 0.05), at(hit - 0.1), 0.035, (fx) => (stage > 1 ? fx.comet(tone, me.chest(v()), 0.55 * mine) : fx.gather(tone, me.chest(v()), 0.35 * mine)))
        if (style === 'vanish') for (const k of [go + 0.06, hit - 0.14]) cues.push({ at: at(k), run: (fx) => fx.vanish(me.place.position.clone().setY(0.5 * me.tall), 0.6 * me.tall, attack.signature ? tone : undefined) })
        // Slides to a stop.
        for (const k of [-0.12, 0, 0.1]) cues.push({ at: at(hit + k), noise: k ? undefined : 'step', run: (fx) => fx.dust(me.place.position.clone().add(new T.Vector3(me.way * 0.6 * me.front, 0, 0.2)), 0.8 * mine, 6, new T.Vector3(me.way, 0, 0)) })
      }
      // One heart after the other, out of those eyes and across.
      every(at(hit - 0.5), at(hit + 0.6), 0.11, (fx) => fx.charm(foe.head(v()).add(new T.Vector3(foe.way * 0.4 * foe.skull, 0.1 * foe.skull, 0.2)), me.head(v()), 0.3 * theirs + 0.3, 0.55))
      cues.push(
        { at: at(hit), noise: 'heart', run: (fx) => fx.fizzle(tone, half(), 0.45 * mine + 0.35) },
        { at: at(hit + 0.25), run: (fx) => fx.hearts(me.crest(v()), 0.5 * size(me) + 0.35, 8) },
        { at: at(hit + 0.7), run: (fx) => fx.hearts(me.crest(v()), 0.5 * size(me) + 0.35, 6) },
      )
      thrills.push([at(hit + 0.05), 0.5])
    } else if (style === 'breath') {
      const strong = me.weaned
      const lead = pace(strong) + 0.02
      every(at(hit - lead), at(hit + pour - 0.2), 1 / 45, (fx) => fx.stream(tone, mouth(me), goal(), 0.85 * mine + 0.12, strong))
      cues.push({ at: at(hit - lead), noise: 'breath', element: tone, loud: me.tall })
    } else if (style === 'gale') {
      const feathers = me.d.wings === 0 || me.d.wings === 2
      every(at(go), at(hit + 0.7), 0.09 - 0.045 * me.vigor, (fx) => fx.gust(tone, source(), goal(), 0.8 * mine + 0.2, feathers))
      for (const k of [0, 0.35, 0.7]) cues.push({ at: at(go + k), noise: 'whoosh', loud: 1 })
    } else if (style === 'cast') {
      every(at(hit - 0.05), at(hit + 0.1 + pour), 1 / 40, (fx) => fx.beam(tone, source(), goal(), 0.8 * mine + 0.1))
      cues.push({ at: at(hit - 0.1), noise: 'breath', element: attack.signature ? tone : 3, loud: 1 })
      // Ice grows around whoever it touches.
      if (attack.signature && outcome !== 'dodged') for (let i = 0; i < 6; i++) cues.push({ at: at(hit + 0.05 + 0.05 * i), run: (fx) => fx.sprout(tone, foe.place.position.clone().add(new T.Vector3(Math.cos(i * 2.4) * 0.8 * foe.front, 0, 0.35 + 0.5 * sin(i * 2.4))), 0.75 * mine + 0.1) })
    } else if (style === 'fall') {
      const many = 3 + 2 * stage
      for (let i = 0; i < many; i++) cues.push({ at: at(hit - 0.5 + (0.7 * i) / many), run: (fx) => fx.fall(tone, goal(), 0.7 * mine + 0.25, 0.5) })
      for (const k of [0, 0.24, 0.48]) cues.push({ at: at(hit + k), noise: 'boom', loud: 0.6 })
      // Hot stones set the sand on fire where they come down.
      if (attack.signature) for (let i = 0; i < many; i++) cues.push({ at: at(hit + (0.7 * i) / many), run: (fx) => fx.sprout(tone, goal().setY(0).add(new T.Vector3(1.6 * some(), 0, 1.2 * some())), 0.8 * mine + 0.1) })
    } else if (style === 'surge') {
      // A wave as high as its power rolls through the ring. Whoever it hits still looks out.
      const high = 0.15 + min(0.95 * mine + 0.1 * foe.tall, 0.85 * foe.tall),
        until = hit + pour
      every(at(go), at(until), 1 / 60, (fx, now) => {
        const u = (now - at(go)) / (hit - go),
          stops = outcome === 'blocked' ? foe.home + foe.way * (foe.front + 0.3) : foe.home - foe.way * 2.2,
          from = me.home + me.way * (me.front + 0.2),
          to = foe.home + foe.way * 0.3 * foe.front,
          x = u < 1 ? mix(from, to, u) : mix(to, stops, min(1, (now - at(hit)) / pour))
        fx.surge(tone, new T.Vector3(outcome === 'blocked' ? (foe.way > 0 ? max(x, stops) : min(x, stops)) : x, 0, 0), me.way, high * (0.35 + 0.65 * ease(u, 0, 0.6)) * (1 - 0.55 * ease(now, at(hit - 0.15), at(hit + 0.2))))
      })
      cues.push({ at: at(go), noise: 'storm', element: tone, loud: 0.8 })
      jolts.push([at(hit), 0.12 + 0.12 * me.vigor])
    } else if (style === 'orbs') {
      const flight = hit - go
      for (const k of [0, 0.3, 0.6]) {
        cues.push({ at: at(go + k), noise: 'shot', element: tone, loud: 0.4 + 0.6 * me.vigor, run: (fx) => fx.orb(tone, mouth(me), goal(), (0.6 + 0.2 * +(k > 0.5)) * mine + 0.1, flight) })
        if (k) {
          cues.push({ at: at(hit + k), noise: hurts ? 'thud' : undefined, loud: 0.5, run: hurts && stage > 1 ? (fx) => fx.sprout(tone, foe.place.position.clone().setZ(foe.place.position.z + 0.5 * (k - 0.45)), mine) : undefined })
          if (hurts) jolts.push([at(hit + k), 0.1 * (0.5 + me.vigor)])
        }
      }
    } else if (style === 'roar') {
      every(at(go), at(hit + 0.4), 0.13 - 0.05 * me.vigor, (fx) => fx.wave(tone, mouth(me), goal(), 0.9 * mine + 0.2))
      cues.push({ at: at(go - 0.04), noise: 'roar', element: tone, loud: 1.2 * me.tall })
      jolts.push([at(go + 0.1), 0.24 * me.vigor], [at(go + 0.3), 0.2 * me.vigor])
    } else if (style === 'stomp') {
      // The ground breaks open, from under its feet to the foe.
      cues.push({ at: at(go), noise: 'boom', element: tone, loud: 0.4 + 0.6 * me.vigor, run: (fx) => (fx.dust(me.place.position, 1.2 * mine, 14), fx.ring(me.place.position, 3 * mine, new T.Color(0xffe2b8), 0.6)) })
      jolts.push([at(go), (0.12 + 0.2 * me.vigor) * (0.5 + 0.2 * me.tall)])
      const steps = 5 + 2 * stage
      for (let i = 0; i < steps; i++) {
        const k = (i + 0.6) / steps
        cues.push({
          at: at(mix(go, hit, k)),
          run(fx) {
            const from = me.place.position,
              to = foe.place.position,
              a = from.x + me.way * 0.7 * me.front,
              b = outcome === 'dodged' ? foe.home - foe.way * 0.6 : to.x + foe.way * 0.5 * foe.front
            const spot = new T.Vector3(mix(a, b, k), 0, 0.5 * sin(i * 2.4) * mine)
            fx.sprout(tone, spot, attack.signature ? min((0.4 + 0.3 * k) * mine + 0.1, 0.4 * foe.tall) : (0.55 + 0.6 * k) * mine + 0.1)
            if (attack.signature) fx.root(spot, me.way, min((0.6 + 0.6 * k) * mine + 0.15, 0.5 * foe.tall))
          },
        })
      }
    } else if (style === 'storm') {
      const high = 0.5 + 0.85 * foe.tall + 0.9 * mine
      every(at(go - 0.05), at(hit + pour - 0.05), 1 / 60, (fx, now) => {
        const u = min(1, max(0, (now - at(go)) / (hit - go))),
          from = me.place.position.x + me.way * (0.8 * me.front + 0.6),
          missed = outcome === 'dodged' ? foe.home - foe.way * 2 * max(0, now - at(hit)) : outcome === 'blocked' ? foe.place.position.x + foe.way * (0.6 * foe.front + 0.7) : foe.place.position.x
        fx.twister(tone, new T.Vector3(mix(from, missed, ease(u)), 0, 0.7 * sin(u * 5) * (1 - u)), high * (0.4 + 0.6 * ease(u, 0, 0.5)), (0.75 + 0.35 * ease(u)) * mine + 0.2)
      })
      cues.push({ at: at(go - 0.1), noise: 'storm', element: tone, loud: 1 })
      jolts.push([at(hit + 0.3), 0.14], [at(hit + 0.6), 0.14])
      if (hurts) cues.push({ at: at(hit + pour + 0.24), noise: 'thud', loud: 0.6, run: (fx) => fx.dust(foe.place.position, 1.2 * theirs, 12) })
    } else {
      cues.push({ at: at(go), noise: 'whoosh', loud: 0.8, run: (fx) => fx.dust(me.place.position, 0.7 * mine, 7, new T.Vector3(-me.way, 0, 0)) })
      if (style === 'charge' || style === 'spin') every(at(go), at(hit), 0.07, (fx) => fx.dust(me.place.position, 0.5 * mine, 2, new T.Vector3(-me.way, 0, 0)))
      if (style === 'vanish') for (const k of [go + 0.06, hit - 0.14]) cues.push({ at: at(k), run: (fx) => fx.vanish(me.place.position.clone().setY(0.5 * me.tall), 0.6 * me.tall, attack.signature ? tone : undefined) })
      // It is the lightning itself, from one place to the other.
      if (style === 'vanish' && attack.signature) {
        every(at(go + 0.06), at(hit), 0.05, (fx) => fx.zap(tone, new T.Vector3(me.home + me.way * me.front, 0.5 * me.tall, 0), foe.chest(v()), 0.6 * mine + 0.12))
        cues.push({ at: at(go + 0.06), noise: 'shot', element: tone, loud: 0.8 })
      }
      // The end of the tail draws an arc through the air, all the way into the foe.
      if (style === 'spin') {
        every(at(go + 0.3 * (hit - go)), at(hit + 0.2), 1 / 60, (fx) => fx.streak(tone, me.tip(v()), 0.6 * mine + 0.12))
      }
      // A trick glows as it flies.
      if (attack.kind === 'trick') every(at(go), at(hit), 0.03, (fx) => fx.gather(tone, style === 'spin' ? me.tip(v()) : style === 'charge' ? me.crest(v()) : me.chest(v()), 0.45 * mine))
      cues.push({ at: at(hit + 0.96), run: (fx) => fx.dust(me.place.position, 0.55 * mine, 6) })
      // Later on every strike burns as it comes, and leaves its mark in the sand.
      if (stage > 1) every(at(go + 0.05), at(hit), 0.03 - 0.004 * stage, (fx) => fx.comet(tone, me.chest(v()), 0.62 * mine))
      if (stage > 1 && (style === 'charge' || style === 'spin' || style === 'swipe')) every(at(go + 0.1), at(hit - 0.05), 0.1, (fx) => fx.sprout(tone, me.place.position.clone().add(new T.Vector3(-me.way * 0.6 * me.back, 0, 0.3 * some())), 0.45 * mine))
      if (style === 'swipe') {
        const second = at(hit + 0.28)
        cues.push({ at: second - 0.2, noise: 'whoosh', loud: 0.6 })
        if (hurts) {
          cues.push({ at: second, noise: 'thud', loud: 0.6, run: (fx) => fx.impact(tone, front(), 0.6 * (0.35 * size(me) + 0.65 * theirs) * (0.6 + 0.8 * me.vigor), 0.35, new T.Vector3(me.way, 0.2, 0), 'claw') })
          jolts.push([second, 0.14])
        }
      }
    }
    // A strong stream tears the ground open below it.
    if ((style === 'breath' || style === 'cast' || style === 'gale') && stage > 1 && !charmed) {
      const steps = 3 + 2 * stage
      for (let i = 0; i < steps; i++) {
        const k = (i + 1) / (steps + 1)
        cues.push({ at: at(hit - 0.1 + 0.34 * k), run: (fx) => fx.sprout(tone, new T.Vector3(mix(me.place.position.x + me.way * me.front, clashes ? meet().x : foe.home + foe.way * foe.front, k), 0, 0.5 * sin(i * 2.4)), (0.4 + 0.3 * k) * mine) })
      }
    }
    if (outcome === 'blocked' && defense?.kind === 'wall') {
      // In front of the foe, where the attacker runs into it.
      const high = 0.62 * foe.tall + 0.35,
        lasts = (far ? pour : 0.4) + 0.4
      cues.push({ at: at(hit - 0.36), noise: 'whoosh', loud: 0.6, run: (fx) => fx.wall(element(foe), wall(), high, lasts, true) })
      every(at(hit - 0.33), at(hit - 0.36 + lasts), 0.045, (fx) => fx.wall(element(foe), wall(), high, lasts, false))
      cues.push({ at: at(hit), noise: 'block', run: (fx) => fx.impact(element(foe), wall().setY(0.5 * foe.tall), 0.5 * theirs, 0.2, new T.Vector3(foe.way, 0.3, 0)) })
      jolts.push([at(hit), 0.16])
      thrills.push([at(hit), 0.5])
    } else if (clashes) {
      // It ends with a bang between them.
      const wide = 0.5 * (mine + might(foe)),
        until = hit + pour - 0.1
      every(at(hit - pace(true)), at(until - 0.05), 1 / 45, (fx) => fx.stream(element(foe), mouth(foe), meet(), 0.85 * might(foe) + 0.12, true))
      every(at(hit), at(until), 1 / 40, (fx, now) => fx.clash(tone, element(foe), meet(), wide * (0.6 + 0.5 * ease(now, at(hit), at(until)))))
      cues.push({ at: at(hit - 0.2), noise: 'breath', element: element(foe), loud: foe.tall }, { at: at(hit), noise: 'clash' })
      cues.push({ at: at(until), noise: 'boom', element: tone, run: (fx) => (fx.impact(tone, meet(), wide, 0.6, new T.Vector3(0, 0.4, 0)), fx.impact(element(foe), meet(), 0.8 * wide, 0.4, new T.Vector3(0, 0.4, 0))) })
      dims.push([at(hit - 0.3), at(until), 0.5])
      jolts.push([at(hit), 0.1], [at(hit + 0.25), 0.12], [at(until), 0.34])
      thrills.push([at(hit), 0.6], [at(until), 0.7])
    } else if (outcome === 'blocked' && defense?.kind === 'parry') {
      const knock = (fx: Blasts) => {
        const tip = foe.tip(v())
        fx.impact(element(foe), tip, 0.45 * theirs, 0.25, new T.Vector3(foe.way, 0.5, 0))
        // Back up into the sky with it.
        if (style === 'orbs') fx.orb(tone, tip, tip.clone().add(new T.Vector3(foe.way * 3, 6, -2)), 0.6 * mine, 0.5)
      }
      cues.push({ at: at(hit - 0.2), noise: 'whoosh', loud: 0.8 }, { at: at(hit), noise: 'block', run: knock })
      jolts.push([at(hit), 0.16])
      thrills.push([at(hit), 0.55])
    } else if (defense?.kind === 'brace' || defense?.kind === 'curl') {
      // It bounces off, with a few sparks and some sand.
      const off = (fx: Blasts) => (fx.impact(element(foe), far ? front() : contact(), 0.42 * theirs, 0.1, new T.Vector3(foe.way, 0.4, 0)), fx.dust(foe.place.position, 0.7 * theirs, 7))
      cues.push({ at: at(hit), noise: 'block', run: off })
      if (far) for (const k of [0.3, 0.6]) if (k < pour) cues.push({ at: at(hit + k), run: off })
      jolts.push([at(hit), 0.14])
      thrills.push([at(hit), 0.45])
    } else if (outcome === 'blocked') {
      const shield = (fx: Blasts) => fx.shield(breast(), 0.6 * foe.tall + 0.2, element(foe), foe.way)
      cues.push({ at: at(hit), noise: 'block', run: shield })
      if (far) for (const k of [0.3, 0.6]) cues.push({ at: at(hit + k), run: shield })
      jolts.push([at(hit), 0.12])
      thrills.push([at(hit), 0.45])
    } else if (hurts) {
      const way = new T.Vector3(me.way, 0.2, 0),
        wide = (0.35 * size(me) + 0.65 * theirs) * (0.45 + 1.15 * me.vigor)
      cues.push({ at: at(hit), noise: outcome === 'great' || last || stage > 2 ? 'boom' : 'thud', element: tone, loud: 0.3 + 0.4 * force + 0.4 * me.vigor, run: (fx) => fx.impact(tone, far ? front() : contact(), wide, min(1, force), way, style === 'swipe' ? 'claw' : 'blunt') })
      // What only the strong can do. A plain hit shows a little less of it than a great one.
      const shown = stage - +(outcome === 'hit' && !last && stage > 2)
      if (shown > 1) cues.push({ at: at(hit + 0.02), run: (fx) => fx.quake(tone, foe.place.position.clone(), 0.5 * wide + 0.35, shown) })
      jolts.push([at(hit), (0.1 + 0.26 * force) * (0.5 + 0.2 * big) * (0.6 + 0.9 * me.vigor)])
      if (stage > 3) jolts.push([at(hit + 0.2), 0.16])
      if (!far && stage > 2) dims.push([at(hit - 0.2), at(hit + 0.4), 0.3])
      thrills.push([at(hit), 0.35 + 0.6 * force])
      // It slides through the sand.
      if (style !== 'storm') every(at(hit + 0.03), at(hit + 0.4), 0.05, (fx) => foe.air < 0.15 * foe.tall && fx.dust(foe.place.position.clone().add(new T.Vector3(foe.way * 0.3 * foe.front, 0, 0.1)), 0.6 * theirs, 2, new T.Vector3(foe.way, 0, 0)))
      if (outcome === 'great') {
        cues.push({ at: at(hit + 0.49), noise: 'thud', loud: 0.4, run: (fx) => fx.dust(foe.place.position, theirs, 9) })
        jolts.push([at(hit + 0.49), 0.05 * foe.tall])
      }
      // Time stands still for a blink, and slows down for the big ones.
      if (!far) slow.push({ from: at(hit + 0.03), to: at(hit + 0.042 + 0.012 * force), rate: 0.12 })
      punches.push([at(hit), 0.05 + 0.07 * min(1, force)])
      if (last) slow.push({ from: at(hit - 0.16), to: at(hit + 0.3), rate: 0.26 })
      else if (outcome === 'great') slow.push({ from: at(hit - 0.08), to: at(hit + 0.14), rate: 0.3 })
      if (last) {
        const lies = far ? hit + 1.35 + 0.8 * pour : hit + 1.35
        cues.push({ at: at(min(end - 0.05, lies - 0.12)), noise: 'fall', loud: foe.tall, run: (fx) => fx.dust(foe.place.position, 1.1 * theirs, 14) })
        jolts.push([at(min(end - 0.05, lies - 0.12)), 0.07 * foe.tall])
        thrills.push([at(hit + 0.5), 1])
      }
    } else if (outcome === 'dodged') {
      cues.push({ at: at(hit - 0.2), noise: 'whoosh', loud: 0.5, run: (fx) => fx.dust(foe.place.position, 0.7 * theirs, 8) })
      if (defense?.kind === 'blink') for (const k of [hit - 0.12, hit + 0.28 + (far ? min(0.4, pour) : 0.1)]) cues.push({ at: at(k), run: (fx) => fx.vanish(foe.place.position.clone().setY(0.5 * foe.tall), 0.6 * foe.tall, foe.d.mutation === 'Midnight' ? undefined : element(foe)) })
      // What misses still leaves a mark.
      if (far && defense?.kind !== 'duck') cues.push({ at: at(hit + 0.1), run: (fx) => (fx.dust(goal().setY(0), 0.8 * mine, 10), stage > 0 && fx.sprout(tone, goal(), mine)) })
      thrills.push([at(hit + 0.1), 0.5])
      slow.push({ from: at(hit - 0.16), to: at(hit + 0.06), rate: 0.42 })
    }

    // The camera. It never cuts while someone is in the air.
    const flip = roll() < 0.5 ? 1 : -1,
      opening = Math.floor(3 * roll()),
      swing = flip * (16 + 14 * roll()),
      tilt = 0.05 * some()
    const cut = far ? go - 0.12 : go - 0.14
    const early = rally || cut > 0.36
    // Where both are when it lands, and where the foe is thrown.
    const posts = (): [Post[], Post[]] => {
      const post = (f: Fighter, s: Stance): Post => ({ x: f.home + f.way * s.ahead, z: s.aside, air: s.motion.lift * f.scale }),
        mine = [post(me, p.attacker(hit))],
        yours = [hit, hit + 0.25, hit + 0.5].map((t) => post(foe, p.target(t)))
      return blow.by ? [yours, mine] : [mine, yours]
    }
    if (early)
      shots.push({
        from,
        view: (u) =>
          rally || opening === 0 || style === 'breath'
            ? look.face(me, 46 - 12 * u, 5, 34, (style === 'breath' ? 1.35 : 1.55) - 0.2 * u)
            : opening === 1
              ? look.over(me, foe, 1, 1.05 - 0.12 * u)
              : look.hero(me, 34 + 8 * u, 1.2 - 0.12 * u),
      })
    const stay = clashes ? hit + pour + 0.2 : hit + (outcome === 'great' ? 0.78 : far ? 0.55 : 0.6)
    shots.push({
      from: early ? at(cut) : from,
      view(u, t) {
        // Whoever is charmed and who did it are both needed to understand it.
        const from = charmed ? 0.6 * swing + 6 * flip * u : swing + 9 * flip * u,
          high = style === 'dive' ? 2 : 5 + 3 * u,
          fov = style === 'dive' ? 40 : 34,
          wide = look.pair(pair, from, high, fov, 1.06 - 0.1 * u, 0.7),
          now = t + (early ? cut : 0),
          still = hurts || outcome === 'blocked' ? ease(now, hit - (far ? 0.5 : 0.3), hit) : 0
        if (still) {
          // It stops following them just before it lands. Only then can one see the foe fly.
          const calm = look.pair(pair, from, high, fov, 1.02 - 0.05 * u, 0.7, posts())
          wide.eye.lerp(calm.eye, still)
          wide.at.lerp(calm.at, still)
        }
        wide.roll = tilt
        return wide
      },
    })
    // On a tall phone both only fit from far away, and the fall is what counts.
    // For a charmed one it stays with both, on a tall phone past the shoulder of the
    // one with the eyes, or close to a small one that looks up at them.
    if (charmed) shots.push({ from: at(hit + 0.3), view: (u) => (look.upright() > 0.5 ? (foe.tall > 1.2 * me.tall || foe.long > 1.3 * me.long ? look.hero(me, 52 + 8 * u, 1.7 - 0.12 * u, 36) : look.over(foe, me, 1, 1 - 0.1 * u)) : look.pair(pair, 0.6 * swing + 6 * flip * (1 + 0.4 * u), 8, 34, 0.96 - 0.05 * u, 0.7)) })
    else if (last) shots.push({ from: at(stay), view: (u) => look.upright() > 0.5 ? look.hero(foe, 58 + 8 * u, 1.35 + 0.1 * u, 36) : look.pair(pair, -swing * 0.7 - 8 * flip * u, 3, 34, 1.02 + 0.06 * u, 0.5) })
    else if (outcome !== 'dodged' && roll() < 0.75) shots.push({ from: at(stay), view: (u) => look.hero(foe, 62 + 8 * u, 1.45 - 0.1 * u, 36) })
    else shots.push({ from: at(stay), view: (u) => look.pair(pair, -10 * flip - 8 * flip * u, 8, 32, 1.08) })
    hits.push(at(hit))
    stills.push(at(charmed ? hit + 0.42 : far ? hit + 0.3 : hit + 0.03))
    now += end
  })

  // The beaten dragon turns into its card, and then the winner enjoys itself for as long as
  // anyone watches.
  const turns = now,
    flash = turns + 1.95,
    leaves = turns + 4.9,
    over = leaves + 0.5,
    winner = pair[fight.winner],
    loser = pair[other(fight.winner)],
    final = plans[plans.length - 1],
    out = fight.finish === 'out',
    fell = final.target(final.end)
  const joy = (t: number): Stance => {
    const s = ready(winner, over + t),
      m = s.motion,
      f = winner,
      roar = hold(t, 0.35, 0.75, 1.7, 2.2)
    // Turns a little toward the viewer.
    s.turn = (f.corner ? 1 : -1) * 0.42 * ease(t, 0.2, 1.1)
    add(m, { nod: -0.36, hoist: 0.16, reach: 0.12, lean: -0.12, gape: f.weaned ? 1 : 0.3, wing: 0.5, late: 0.44, unfurl: 0.14, curl: 0.24, squint: 0.1, look: 0.03 * sin(t * 44), rear: f.kind === 'four' ? 0.14 : 0 }, roar)
    // Then hops and flaps every now and then, and looks around in between.
    const beat = ((t - 2.6) % 2.6) / 0.62,
      hop = t > 2.6 && beat < 1 ? 4 * beat * (1 - beat) : 0
    m.lift += ((0.16 + 0.12 * f.tall) * hop) / f.scale
    add(m, { wing: 0.4 * hop + 0.1, late: 0.36 * hop + 0.08, nod: -0.14 * hop - 0.05, raise: 0.25, curl: 0.12, squint: -0.1, gape: 0.24 + 0.2 * hop, tail0: 0.1 * sin(t * 7), tail1: 0.14 * sin(t * 7 - 0.6), tail2: 0.18 * sin(t * 7 - 1.2), look: -f.way * 0.12 * sin(t * 0.8) }, ease(t, 2.2, 2.7))
    if (f.kind === 'two') add(m, { armLUp: 0.4 * hop + 0.2, armRUp: 0.4 * hop + 0.2 }, ease(t, 2.2, 2.7))
    return s
  }
  // The card floats where the dragon lay, long enough to be read. Then it whirls away into the
  // sky, so that the last scene belongs to the winner alone.
  const tall = min(1.6, max(0.85, 0.35 + 0.5 * loser.tall)),
    // From where it stands to the middle of its body.
    middle = (loser.front - loser.back) / 2,
    spot = new T.Vector3(loser.home + loser.way * (fell.ahead + middle), 0.3 + 0.55 * tall, fell.aside)
  const card = (t: number): Held | undefined => {
    if (t < flash - 0.05 || t >= over) return
    const r = t - flash + 0.05,
      pop = min(1, r / 0.5),
      spin = (1 - min(1, r / 1.5)) ** 2.4,
      away = max(0, (t - leaves) / (over - leaves)),
      dip = 0.16 * sin(Math.PI * min(1, away / 0.4)),
      up = max(0, (away - 0.3) / 0.7) ** 2
    return {
      at: spot.clone().setY(spot.y + tall * (0.16 * sin(Math.PI * min(1, r / 1.1)) * (1 - 0.4 * min(1, r)) - dip + 6 * up) + 0.03 * sin(r * 2.1)),
      size: tall * (1 + 2.2 * (pop - 1) ** 3 + 1.2 * (pop - 1) ** 2) * (1 - 0.5 * up),
      turn: loser.way * 0.2 - 6 * Math.PI * spin + 0.2 * sin(r * 1.3) * ease(r, 0.6, 1.6) + 4 * Math.PI * away * away,
      tilt: -0.05,
      glow: max((1 - min(1, r / 0.55)) ** 2, 0.7 * up),
      sheen: -0.4 + 1.1 * (max(0, r - 1.5) % 3.4),
    }
  }
  // The corners of the card at its place, for the cameras.
  const corners = (at: T.Vector3, size: number) => [-1, 1].flatMap((x) => [-0.5, 0.5].map((y) => new T.Vector3(at.x + 0.5 * x * breadth * size, at.y + y * size, at.z)))
  // Lies there, is lifted by the light, and whirls away to nothing.
  const fade = (t: number): Stance => {
    const k = ease(t, 0.95, flash - turns),
      share = 1 - 0.96 * k,
      whirl = loser.way * 11 * k * k
    // Around the middle of its body, which stays where it is.
    return { ...fell, ...beaten(loser, turns + t, out ? -1 : t), turn: fell.turn + whirl, ahead: fell.ahead + middle * (1 - share * Math.cos(whirl)), aside: fell.aside + loser.way * middle * share * sin(whirl), share, up: k * max(0, spot.y - 0.5 * share * loser.tall), hidden: turns + t >= flash }
  }
  const waits = (t: number) => ready(winner, turns + t)
  clips.push(
    { from: turns, to: over, stances: (t) => (fight.winner ? [fade(t), waits(t)] : [waits(t), fade(t)]) },
    { from: over, to: Infinity, stances: (t) => (fight.winner ? [fade(9), joy(t)] : [joy(t), fade(9)]) },
  )
  shots.push({
    from: turns,
    view: (_, t) => {
      const a = look.hero(loser, 58 + 3 * t, 1.12, 34),
        b = look.fit(corners(spot, tall), loser.way * (12 - 1.5 * t), 3, 34, 1.42 - 0.04 * t),
        k = ease(t, 1.1, 2.5)
      return { eye: a.eye.lerp(b.eye, k), at: a.at.lerp(b.at, k), fov: 34 }
    },
  })
  cues.push(
    { at: turns + 0.35, run: (fx) => fx.rally(element(loser), new T.Vector3(spot.x, 0, spot.z), size(loser) + 0.2) },
    { at: turns + 0.85, noise: 'charge', element: element(loser) },
    { at: flash - 0.05, noise: 'card', run: (fx) => fx.flash(element(loser), spot, 0.45 + 0.4 * tall) },
    { at: leaves + 0.2, noise: 'whoosh', loud: 0.5 },
  )
  every(turns + 0.6, flash - 0.1, 1 / 40, (fx, t) => fx.gather(element(loser), spot.clone().setY(mix(0.3 * loser.tall, spot.y, ease(t, turns + 0.95, flash))), 0.4 + 0.3 * loser.tall))
  for (const [i, t] of [0.95, 1.25, 1.5, 1.7].entries()) cues.push({ at: turns + t, run: (fx) => fx.ring(spot, (2.2 - 0.3 * i) * size(loser), new T.Color(0xffffff), 0.4) })
  every(leaves + 0.2, over, 1 / 50, (fx, t) => fx.gather(element(loser), card(t)!.at, 0.3 * tall))
  thrills.push([flash, 0.8])
  stills.push(turns + 4.1)
  shots.push(
    { from: over, view: (_, t) => look.face(winner, 52 - 6 * t, 3, 34, 1.75 - 0.12 * t) },
    { from: over + 2.2, view: (_, t) => look.hero(winner, 48 + 6 * sin(t * 0.35), 1.12 + 0.05 * sin(t * 0.27), 36) },
  )
  captions.push({ from: over + 0.5, to: Infinity, kind: 'win', corner: fight.winner, text: names[fight.winner] })
  cues.push(
    { at: over + 0.55, noise: 'roar', element: element(winner), loud: winner.tall, run: (fx) => fx.rally(element(winner), winner.place.position, size(winner) + 0.4) },
    { at: over + 0.7, noise: 'win' },
  )
  thrills.push([over + 0.5, 1.2])
  // Fireworks and paper for a while, and now and then afterwards.
  for (let i = 0; i < 90; i++) {
    const t = over + 0.8 + (i < 12 ? 0.42 * i : 5 + 2.4 * (i - 12)),
      x = 9 * some(),
      y = 4.6 + 2.6 * roll(),
      z = -4.5 - 3 * roll()
    cues.push({ at: t, noise: i < 8 ? 'firework' : undefined, run: (fx) => fx.firework(element(winner), new T.Vector3(winner.home * 0.7 + x, y, z), 0.75) })
  }
  for (let i = 0; i < 70; i++) cues.push({ at: over + 0.6 + 0.12 * i, run: (fx) => fx.confetti(new T.Vector3(winner.home, winner.tall + 2.4, 0.4), 4.6) })
  stills.push(over + 3.8)
  cues.sort((x, y) => x.at - y.at)

  const clipAt = (t: number) => clips.find((c) => t < c.to)!
  const shotAt = (t: number) => {
    let k = 0
    while (k + 1 < shots.length && shots[k + 1].from <= t) k++
    return k
  }
  const sum = (list: [number, number][], t: number, fade: number) => list.reduce((s, [at, much]) => (t >= at ? s + much * Math.exp((at - t) / fade) : s), 0)
  return {
    pair,
    fight,
    winner,
    loser,
    out,
    // When the winner stands alone and when the entrances are over.
    over,
    // When the loser begins to turn into its card, and where that is.
    turns,
    card,
    begins,
    cues,
    captions,
    stills,
    hits,
    pose(t: number) {
      const c = clipAt(t)
      c.stances(t - c.from).forEach((s, i) => pair[i].put(s, t))
    },
    // Both have to stand where `pose` put them.
    view(t: number, shake: boolean): View & { shot: number } {
      const k = shotAt(t),
        { from, view } = shots[k],
        to = shots[k + 1]?.from ?? from + 6,
        v = view((t - from) / (to - from), t - from)
      if (shake) {
        const much = min(0.5, sum(jolts, t, 0.13)),
          far = v.eye.distanceTo(v.at) * 0.035
        v.eye.x += much * far * sin(t * 83)
        v.eye.y += much * far * sin(t * 97 + 1)
        v.at.y += much * far * sin(t * 71 + 2)
        v.fov *= 1 - min(0.12, sum(punches, t, 0.12))
        v.roll = (v.roll ?? 0) + 0.02 * much * sin(t * 61)
      }
      return { ...v, shot: k }
    },
    // Seconds of the film for every second that passes.
    rate: (t: number) => slow.reduce((r, s) => (t >= s.from && t < s.to ? min(r, s.rate) : r), 1),
    thrill: (t: number) => min(1, 0.16 + sum(thrills, t, 1.1) + (t > over ? 0.55 : 0)),
    dark: (t: number) => {
      const end = turns - final.end + final.hit
      return max(hold(t, end - 0.5, end - 0.1, end + 0.5, end + 1.2), 0.8 * hold(t, turns + 0.6, turns + 1.3, flash + 0.2, flash + 1.4), ...dims.map(([from, to, much]) => much * hold(t, from, from + 0.4, to, to + 0.5)))
    },
    // Who comes in lights up the gate.
    gates: (t: number): [number, number] => [0.35 + (t < clips[0].to ? 0.8 : 0), 0.35 + (t >= clips[0].to && t < clips[1].to ? 0.8 : 0)],
    health: (t: number) => health.reduce((left, h) => (h.at <= t ? h.left : left), health[0].left),
    // Stars around the head of a dragon that was knocked out.
    dizzy: (t: number) => (out ? hold(t, turns - 0.3, turns + 0.2, turns + 0.8, turns + 1.05) : 0),
    small,
  }
}
export type Show = ReturnType<typeof show>
