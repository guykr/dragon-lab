import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BackSide, PerspectiveCamera, Quaternion, Raycaster, Scene, Vector3 } from 'three'
import { duel } from '../src/arena/duel.ts'
import { guard, plan } from '../src/arena/blows.ts'
import { fighter, standing } from '../src/arena/fighter.ts'
import { arena } from '../src/arena/place.ts'
import { attacksOf, defensesOf, faraway, flies, matchup, natureOf, stage, styleOf, vigor } from '../src/arena/repertoire.ts'
import { show } from '../src/arena/show.ts'
import { bases, generate, mutations, traits } from '../src/dna.ts'
import { dragon } from '../src/dragon.ts'
import { rises } from '../src/gait.ts'
import { finishes } from '../src/mesh.ts'
import { moves, power, statsOf } from '../src/stats.ts'
import { mine, once } from './parts.js'

const frozen = (d) => Object.freeze({ ...d })
const wins = (a, b, n) => {
  let won = 0
  for (let i = 0; i < n; i++) won += duel(a, b, i * 7919 + 13).winner === 0
  return won / n
}

once('a fight follows from its two dragons and its seed, and adds up', () => {
  for (let i = 0; i < 600; i++) {
    const a = frozen({ ...generate(i * 31), generation: i % 14 }),
      b = frozen({ ...generate(i * 97 + 5), generation: (i * 5) % 14, ...(i % 3 ? {} : { mutation: mutations[i % 6], generation: 6 }) })
    const f = duel(a, b, i)
    assert.deepEqual(duel({ ...a }, { ...b }, i), f)
    let left = f.health
    const rallied = [0, 0]
    f.blows.forEach((x, k) => {
      const foe = 1 - x.by
      assert.ok(left[0] > 0 && left[1] > 0, 'nobody fights on after the end')
      assert.ok(f.attacks[x.by].some((m) => m.title === x.attack.title))
      assert.equal(x.health[foe], left[foe] - x.damage)
      assert.equal(x.damage === 0, ['dodged', 'charmed'].includes(x.outcome))
      assert.ok(x.rally ? x.health[x.by] >= left[x.by] : x.health[x.by] === left[x.by])
      assert.equal(x.match, x.attack.elemental ? matchup((foe ? a : b).element, (foe ? b : a).element) : 0)
      assert.equal(!!x.defense, ['dodged', 'blocked'].includes(x.outcome))
      if (x.defense) assert.ok(defensesOf(foe ? b : a, styleOf(foe ? a : b, x.attack), x.outcome, -x.match).some((w) => w.kind === x.defense.kind))
      assert.ok(!(x.outcome === 'blocked' && !x.health[foe]), 'nobody goes down behind a shield')
      rallied[x.by] += x.rally
      assert.ok(!(k > 1 && f.blows[k - 1].by === x.by && f.blows[k - 2].by === x.by), 'three in a row')
      left = x.health
    })
    assert.ok(rallied[0] < 2 && rallied[1] < 2)
    assert.equal(left[1 - f.winner], 0)
    assert.ok(left[f.winner] > 0 && left[f.winner] <= f.health[f.winner])
    assert.ok(f.blows.length < 26, `${f.blows.length} blows`)
  }
})
once('a dragon fights with the moves on its card and a few that need none', () => {
  for (const base of bases)
    for (const generation of [0, 7]) {
      const d = { ...base, generation },
        list = attacksOf(d)
      assert.deepEqual(list.slice(0, 2).map((m) => m.title), moves(d).map((m) => m.title))
      assert.ok(list.length >= 6)
      assert.equal(new Set(list.map((m) => m.title)).size, list.length)
      for (const m of list) assert.ok(m.power >= 5 && m.power <= 100)
      for (const how of ['dodged', 'blocked']) for (const m of list) assert.ok(defensesOf(d, styleOf(d, m), how).length, `${m.title} ${how}`)
    }
})
once('what a dragon can do follows from its body and its stats', () => {
  const none = traits.wings.indexOf('None'),
    can = (d) => new Set(attacksOf(d).map((m) => styleOf(d, m))),
    guards = (d) => new Set(['breath', 'leap', 'spin', 'stomp'].flatMap((x) => ['dodged', 'blocked'].flatMap((how) => defensesOf(d, x, how).map((w) => w.kind))))
  const seen = { up: 0, down: 0 }
  for (let i = 0; i < 1500; i++) {
    const d = { ...generate(i * 31), generation: i % 12, ...(i % 4 ? {} : { wings: none }), ...(i % 5 ? {} : { mutation: mutations[i % mutations.length] }) },
      by = natureOf(d),
      attacks = can(d),
      defenses = guards(d),
      titles = attacksOf(d).map((m) => m.title)
    assert.ok(titles.length >= 5)
    // Nobody leaves the ground without wings, as a hatchling, or on flippers.
    const flyer = flies(d)
    seen[flyer ? 'up' : 'down']++
    if (d.wings === none || d.generation < 2 || traits.body[d.body] === 'Leviathan') assert.ok(!flyer)
    assert.equal(attacks.has('dive'), flyer)
    assert.equal(defenses.has('fly'), flyer)
    if (d.wings === none) assert.ok(!defenses.has('wings') && !titles.includes('Wing Gust'))
    if (d.body === 1) assert.ok(!attacks.has('swipe'), 'no claws without arms')
    // A gift shows, and so does the lack of one.
    if (defenses.has('flip')) assert.ok(by.speed >= 55)
    if (defenses.has('shield')) assert.ok(by.magic >= 55)
    assert.equal(defenses.has('wall'), d.generation > 1, 'everyone grown has the wall of its element')
  }
  assert.ok(seen.up > 300 && seen.down > 300)
  const [drake, , , ironback, starcoil] = bases.map((d) => ({ ...d, generation: 7 }))
  assert.ok(flies(drake) && !flies({ ...drake, wings: none }))
  assert.ok(can(ironback).has('charge') && !can(starcoil).has('charge'), 'the sturdy charge')
  assert.ok(can(starcoil).has('storm') && !can(ironback).has('storm'), 'the magical call storms')
  assert.ok(can(starcoil).has('flip') && !can(ironback).has('flip'), 'the quick somersault')
  // Growing up does not change what it is good at.
  for (const d of bases) assert.deepEqual(natureOf({ ...d, generation: 0 }), natureOf({ ...d, generation: 11 }))
})
once('two fights in a row show different things', () => {
  let same = 0,
    all = 0
  for (let i = 0; i < 300; i++) {
    const a = { ...generate(i * 31), generation: i % 9 },
      b = { ...generate(i * 97 + 5), generation: (i * 5) % 9 },
      seen = [0, 1].map((k) => duel(a, b, 2 * i + k).blows.map((x) => x.by + x.attack.title))
    // Nobody repeats itself before most of what it knows was seen.
    for (const by of ['0', '1']) {
      const mine = seen[0].filter((x) => x[0] === by)
      mine.forEach((x, k) => assert.ok(!mine.slice(Math.max(0, k - 3), k).includes(x), x))
    }
    same += seen[0].filter((x) => seen[1].includes(x)).length
    all += seen[0].length
  }
  assert.ok(same / all < 0.55, `${((100 * same) / all).toFixed(0)}% of the attacks come back in a rematch`)
})
once('its element decides what a dragon has, and what it uses', () => {
  const elements = traits.element.map((_, i) => i)
  // Each one beats two and loses to two, so none is the best.
  for (const a of elements) {
    const row = elements.map((b) => matchup(a, b))
    assert.deepEqual([...row].sort(), [-1, -1, 0, 1, 1])
    for (const b of elements) assert.equal(matchup(b, a) + row[b], 0)
  }
  const own = (d) => attacksOf(d).filter((m) => m.signature)
  for (const generation of [0, 7])
    for (const base of bases) {
      const kits = elements.map((element) => own({ ...base, element, generation }))
      assert.ok(kits.every((k) => k.length === 1 && k[0].elemental))
      assert.equal(new Set(kits.map(([m]) => m.title)).size, 5)
    }
  // The same two dragons, only with other elements.
  const share = { 1: [0, 0], 0: [0, 0], '-1': [0, 0] },
    walls = { 1: [0, 0], '-1': [0, 0] }
  for (const a of elements)
    for (const b of elements)
      for (let i = 0; i < 40; i++) {
        const x = { ...bases[(a + i) % 13], generation: 7, element: a },
          y = { ...bases[(b + 3 * i) % 13], generation: 7, element: b }
        for (const blow of duel(x, y, i * 31 + a * 5 + b).blows) {
          const m = matchup(...(blow.by ? [b, a] : [a, b]))
          share[m][0] += +!!blow.attack.elemental
          share[m][1]++
          if (blow.outcome !== 'blocked' || !blow.match) continue
          walls[blow.match][0] += +(blow.defense.kind === 'wall')
          walls[blow.match][1]++
        }
      }
  const of = ([n, all]) => n / all
  assert.ok(of(share[1]) > of(share[0]) + 0.05 && of(share[0]) > of(share[-1]) + 0.05, JSON.stringify(share))
  assert.equal(walls[1][0], 0, 'no wall holds against what goes right through it')
  assert.ok(of(walls[-1]) > 0.3, JSON.stringify(walls))
  // It helps, but does not settle a fight.
  let won = 0
  for (const a of elements) for (const b of elements) if (matchup(a, b) > 0) won += wins({ ...bases[4], generation: 7, element: a }, { ...bases[4], generation: 7, element: b }, 300) / 10
  assert.ok(won > 0.53 && won < 0.75, `${won}`)
})
once('attacks grow with the level', () => {
  const list = [1, 2, 3, 5, 8, 12, 20, 60].map((n) => ({ ...bases[0], generation: n - 1 }))
  list.slice(1).forEach((d, i) => assert.ok(vigor(d) > vigor(list[i]) && stage(d) >= stage(list[i])))
  assert.ok(vigor(list[0]) === 0 && vigor(list.at(-1)) < 1)
  assert.deepEqual(list.map(stage), [0, 0, 1, 2, 3, 4, 4, 4])
  // A magical one calls its first storm at level 5.
  const storms = [2, 4].map((generation) => attacksOf({ ...bases[4], generation }).some((m) => m.style === 'storm'))
  assert.deepEqual(storms, [false, true])
})
once('the stronger one usually wins, but nobody always does', () => {
  const grown = { ...bases[0], generation: 7 }
  const even = wins(grown, grown, 4000)
  assert.ok(Math.abs(even - 0.5) < 0.03, `a mirror match is even: ${even}`)
  const table = { close: [], clear: [], huge: [] }
  for (let i = 0; i < 260; i++) {
    const a = { ...generate(i * 31 + 7), generation: (i * 5) % 9 },
      b = { ...generate(i * 97 + 3), generation: (i * 7 + Math.floor(i / 9)) % 9 }
    const [p, q] = [a, b].map((d) => power(statsOf(d)))
    const [strong, weak] = p >= q ? [a, b] : [b, a],
      ratio = Math.max(p, q) / Math.min(p, q)
    const kind = ratio < 1.05 ? 'close' : ratio < 1.35 ? 'clear' : ratio > 1.6 ? 'huge' : undefined
    if (kind) table[kind].push(wins(strong, weak, 150))
  }
  const mean = (list) => list.reduce((a, b) => a + b) / list.length
  const { close, clear, huge } = Object.fromEntries(Object.entries(table).map(([k, v]) => [k, mean(v)]))
  assert.ok(close > 0.48 && close < 0.62, `close: ${close}`)
  assert.ok(clear > 0.62 && clear < 0.82, `clear: ${clear}`)
  assert.ok(huge > 0.92 && huge < 1, `huge: ${huge}`)
  // Even a hatchling has its day.
  const brave = wins(bases[10], { ...bases[8], generation: 7 }, 4000)
  assert.ok(brave > 0.02 && brave < 0.15, `hatchling: ${brave}`)
})

// Every body as a hatchling and grown up, against a giant and against a hatchling.
const mat = finishes()
const make = (d, corner, size) => fighter(d, dragon(d, mat, true, rises(d)), corner, size)
const styles = ['leap', 'charge', 'spin', 'dive', 'gale', 'cast', 'fall', 'breath', 'flop', 'vanish', 'swipe', 'flip', 'stomp', 'roar', 'orbs', 'storm', 'surge']
const ways = { dodged: ['hop', 'flip', 'duck', 'fly', 'blink'], blocked: ['brace', 'shield', 'wings', 'wall', 'clash', 'parry', 'curl'] }
// A few hundred spots of a skin.
function cloud(f) {
  const list = []
  f.place.updateMatrixWorld(true)
  f.model.root.traverse((o) => {
    if (!o.isSkinnedMesh) return
    const n = o.geometry.attributes.position.count,
      stride = Math.max(1, Math.floor(n / 260))
    for (let i = 0; i < n; i += stride) list.push(o.getVertexPosition(i, new Vector3()).applyMatrix4(o.matrixWorld))
  })
  return list
}
// The distance between two skins, looked at in a few hundred spots of each.
function between(a, b) {
  const [p, q] = [cloud(a), cloud(b)]
  let least = Infinity
  for (const x of p) for (const y of q) least = Math.min(least, x.distanceToSquared(y))
  return Math.sqrt(least)
}
test('a blow bursts on the skin of whoever takes it', () => {
  const spot = new Vector3()
  for (const base of mine(bases))
    for (const generation of [0, 7]) {
      const f = make({ ...base, generation }, 1, 0.8),
        s = standing()
      guard(f, 0, s.motion)
      f.measure(s)
      f.put(s, 0)
      for (const high of [0.3, 0.62, 0.9]) {
        const name = `${traits.body[base.body]} ${generation + 1} at ${high}`
        f.skin(high * f.stands, spot)
        assert.ok(Math.abs(spot.y - high * f.stands) < 0.35 * f.tall, `${name} is struck at another height`)
        assert.ok(cloud(f).some((p) => Math.abs(p.y - spot.y) < 0.4 && Math.abs(p.x - spot.x) < 0.3), `${name} is struck in the air`)
      }
    }
})

test('every attack of every body arrives, and brings nobody apart', () => {
  const foes = [{ ...bases[8], generation: 11 }, { ...bases[4], generation: 0 }].map((d) => make(d, 1, d.generation ? 0.7 : 0.8))
  const turned = new Quaternion(),
    spot = new Vector3()
  for (const base of mine(bases))
    for (const generation of [0, 7]) {
      const me = make({ ...base, generation }, 0, 0.8)
      for (const foe of foes) {
        me.home = -4
        foe.home = 4
        for (const [i, style] of styles.entries())
          for (const outcome of i % 2 ? ['hit', 'dodged'] : ['great', 'blocked', ...(foe === foes[(i / 2) % 2] ? ['charmed'] : [])]) {
            // A chick never learns this one.
            if (style === 'swipe' && base.body === 12 && !generation) continue
            // Every way of getting out of it takes its turn.
            const kind = ways[outcome]?.[(i + base.body + generation) % ways[outcome].length]
            const name = `${traits.body[base.body]} ${generation + 1} ${style} ${kind ?? outcome} against ${traits.body[foe.d.body]}`
            const p = plan(me, foe, style, outcome, false, false, i, 3, kind && { kind, title: kind })
            assert.ok(p.go > 0 && p.hit > p.go && p.end > p.hit && p.end < 8, name)
            // Whoever comes close is close enough at the moment of the blow.
            if (outcome === 'charmed') {
              // It really sets off, and stops before it touches anybody.
              const { ahead } = p.attacker(p.hit)
              assert.ok(ahead > (faraway(style) ? 0.2 : Math.min(0.6, 0.3 * p.distance)), `${name} hardly moves`)
              me.put(p.attacker(p.hit + 0.1), 0)
              foe.put(p.target(p.hit + 0.1), 0)
              assert.ok(between(me, foe) > 0.15, `${name} runs into it`)
            } else if (!faraway(style) && outcome !== 'dodged') {
              let gap = Infinity
              for (const late of [-0.04, 0, 0.06]) {
                me.put(p.attacker(p.hit + late), 0)
                foe.put(p.target(p.hit), 0)
                gap = Math.min(gap, between(me, foe))
              }
              // A shield stands a little off the skin.
              assert.ok(gap < (outcome === 'blocked' ? 1.2 : 0.6), `${name} stops ${gap.toFixed(2)} away`)
            }
            let before = p.attacker(0),
              behind = p.target(0)
            for (let t = 0; t <= p.end; t += 0.05) {
              const a = p.attacker(t),
                b = p.target(t)
              for (const s of [a, b]) for (const v of [s.ahead, s.aside, s.turn, ...Object.values(s.motion)]) assert.ok(Number.isFinite(v), name)
              if (style !== 'vanish') assert.ok(Math.abs(a.ahead - before.ahead) < 1.6, `${name} jumps at ${t}`)
              assert.ok(Math.abs(b.ahead - behind.ahead) < 1.2, `${name} throws its foe at ${t}`)
              before = a
              behind = b
            }
            assert.ok(Math.abs(p.attacker(p.end).ahead) < 0.05, name + ' comes home')
            // Whoever turns over in the air stays above the sand.
            for (const [f, stance] of [[me, p.attacker], [foe, p.target]])
              for (let t = 0; t <= p.end; t += 0.12) {
                const s = stance(t)
                if (!s.pitch || Math.abs(s.pitch) > 6.28) continue
                f.put(s, t)
                f.place.updateMatrixWorld(true)
                assert.ok(f.head(spot).y > 0.05 && f.chest(spot).y > -0.1 && f.tip(spot).y > -0.7, `${name} dips into the sand at ${t.toFixed(2)}`)
              }
            // Skin tears where a leg swings as far as at takeoff.
            for (const t of [p.go, (p.go + p.hit) / 2, p.hit, p.hit + 0.2, ...(style === 'swipe' ? [p.hit - 0.1, p.hit + 0.1, p.hit + 0.35] : [])]) {
              me.put(p.attacker(t), t)
              for (const b of me.model.legs.bones) {
                const angle = (2 * Math.acos(Math.min(1, Math.abs(turned.copy(b.quaternion).w))) * 180) / Math.PI
                assert.ok(angle < 125, `${name} swings a leg by ${angle.toFixed(0)} degrees`)
              }
            }
          }
      }
      me.dispose()
    }
  foes.forEach((f) => f.dispose())
})

once('a film ends with the winner, whoever fights', () => {
  for (const [a, b, seed] of [[2, 11, 1], [12, 7, 4], [5, 3, 9]]) {
    const dna = [{ ...bases[a], generation: 0 }, { ...bases[b], generation: 7 }],
      pair = dna.map((d, i) => make(d, i)),
      fight = duel(...dna, seed),
      film = show(pair, fight, ['One', 'Two'], () => 1.6)
    assert.equal(film.winner, pair[fight.winner])
    assert.deepEqual(film.health(0), fight.health)
    assert.deepEqual(film.health(film.over), fight.blows.at(-1).health)
    assert.ok(film.begins < 12 && film.over < 100)
    assert.equal(film.captions.filter((c) => c.kind === 'move').length, fight.blows.length)
    // Every defense carries a shield, and nothing else does.
    assert.deepEqual(film.captions.filter((c) => c.guard).map((c) => c.text), fight.blows.filter((x) => x.defense).map((x) => x.defense.title))
    for (let i = 1; i < film.cues.length; i++) assert.ok(film.cues[i].at >= film.cues[i - 1].at)
    // Whoever cannot fly walks in.
    pair.forEach((f, i) => {
      const from = film.captions.find((c) => c.kind === 'name' && c.corner === i).from - (f.flies ? 0.7 : 0.9)
      film.pose(from + 0.3)
      assert.equal(f.air > 1, f.flies, `${traits.body[f.d.body]} comes in`)
    })
    for (let t = 0; t < film.over + 12; t += 0.37) {
      film.pose(t)
      const { eye, at, fov } = film.view(t, true)
      assert.ok([...eye, ...at, fov].every(Number.isFinite), `view at ${t}`)
      assert.ok(eye.y > 0.05, `the camera stays above the sand at ${t}`)
    }
    // The loser shrinks to nothing, and then its card is there and stays.
    const whole = film.loser.size
    let before = whole
    for (let t = film.turns; t < film.over + 9; t += 0.05) {
      film.pose(t)
      const { visible, scale } = film.loser.place,
        card = film.card(t)
      assert.ok(scale.x <= before + 1e-9, `it only gets smaller, at ${t}`)
      before = scale.x
      assert.ok(visible || card || t >= film.over, `the dragon or its card is there at ${t}`)
      assert.ok(!card || t < film.over, 'the winner stands alone')
      assert.ok(!card || (card.at.y - card.size / 2 > 0 && card.size >= 0), `the card floats at ${t}`)
      assert.ok(film.winner.place.visible && film.winner.place.scale.x === film.winner.size)
    }
    film.pose(film.turns)
    assert.equal(film.loser.place.scale.x, whole, 'whole when it goes down')
    assert.equal(film.card(film.turns), undefined)
    film.pose(film.over)
    assert.ok(!film.loser.place.visible)
    // It faces the camera when there is time to read it.
    {
      const t = film.turns + 4.1
      film.pose(t)
      const { at, turn } = film.card(t),
        eye = film.view(t, false).eye.sub(at).setY(0).normalize()
      assert.ok(eye.x * Math.sin(turn) + eye.z * Math.cos(turn) > 0.8, `the card shows its face at ${t}`)
    }
    // Whatever the film did before, a moment always looks the same.
    film.pose(film.begins + 2)
    const first = pair.map((f) => [...f.place.position, ...f.place.quaternion])
    film.pose(film.over + 3)
    film.pose(film.begins + 2)
    assert.deepEqual(pair.map((f) => [...f.place.position, ...f.place.quaternion]), first)
    pair.forEach((f) => f.dispose())
  }
})
once('nothing that was built hides the dragons, on a wide screen or a tall phone', () => {
  const scene = new Scene(),
    walls = [],
    ray = new Raycaster(),
    spot = new Vector3()
  arena(scene, [0, 1], 1)
  scene.updateMatrixWorld(true)
  scene.traverse((o) => o.isMesh && !o.isInstancedMesh && !o.material.transparent && o.material.side !== BackSide && walls.push(o))
  assert.ok(walls.length)
  for (const [a, b, seed] of [[10, 6, 1], [8, 7, 1], [2, 11, 2]]) {
    const dna = [{ ...bases[a], generation: 7 }, { ...bases[b], generation: a === 10 ? 2 : 7 }],
      pair = dna.map((d, i) => make(d, i, 0.6))
    for (const aspect of [0.46, 1.7]) {
      const film = show(pair, duel(...dna, seed), ['One', 'Two'], () => aspect)
      for (let t = film.begins; t < film.over + 8; t += 0.4) {
        film.pose(t)
        const { eye, at, fov } = film.view(t, true),
          cam = new PerspectiveCamera(fov, aspect, 0.05, 200)
        cam.position.copy(eye)
        cam.lookAt(at)
        cam.updateMatrixWorld()
        let seen = 0
        const card = film.card(t)
        for (const f of [...pair, card]) {
          if (!f || f.place?.visible === false) continue
          f.place?.updateMatrixWorld(true)
          const far = (f === card ? spot.copy(card.at) : f.head(spot)).distanceTo(eye),
            p = spot.clone().project(cam)
          if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || p.z > 1) continue
          seen++
          ray.set(eye, spot.sub(eye).normalize())
          ray.far = far - 0.5
          assert.equal(ray.intersectObjects(walls, false).length, 0, `${f.d ? traits.body[f.d.body] : 'The card'} is hidden at ${t.toFixed(1)}, aspect ${aspect}`)
        }
        // For a blink there is only the light that the card leaves behind.
        assert.ok(seen || (t > film.over - 0.5 && t < film.over), `nobody in view at ${t.toFixed(1)}, aspect ${aspect}`)
      }
    }
    pair.forEach((f) => f.dispose())
  }
})
once('every move of every card has a way to be shown', () => {
  for (let i = 0; i < 500; i++) {
    const d = { ...generate(i * 53), generation: i % 10, ...(i % 4 ? {} : { mutation: mutations[(i / 4) % 6], generation: 5 }) }
    for (const m of attacksOf(d)) assert.ok(styles.includes(styleOf(d, m)), m.title)
  }
})
