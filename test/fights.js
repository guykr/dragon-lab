// Moments of a fight side by side, straight from the arena without its menus.
// Usage: LAB_URL=http://127.0.0.1:5310/ node test/fights.js [--a=0:8] [--b=6:1] [--seed=3]
//   [--at=stills|blow|every|end|card] [--blow=2] [--step=0.5] [--size=640x360] [--columns=4]
//   [--moves=storm,orbs:clash,swipe:great] [--times=1,1.1] [--around=-0.1,0,0.1]
//   [--dna='{"wings":8}'] [--dnb='{}'] [--tier=0] [--out=previews/fight.png]
// A dragon is `body:level`. `blow` shows one exchange in twelve steps, `every` the whole film,
// `moves` puts these attacks of the left one in a row, each with what comes of it: hit, great,
// charmed, or a defense from `repertoire.ts`.
// `around` takes seconds before and after each of them lands.
// `card` the loser turning into its card. Without the studio every card shows its back.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

const lab = new URL('/fights.html', process.env.LAB_URL || 'http://127.0.0.1:5188/')
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [, key, value] = a.match(/^--(\w+)(?:=(.*))?$/s)
    return [key, value ?? true]
  }),
)
const out = args.out ?? 'previews/fight.png'
const [W, H] = (args.size ?? '640x360').split('x').map(Number)
const spec = {
  who: [args.a ?? '0:8', args.b ?? '6:1'].map((s) => s.split(':').map(Number)),
  edits: [args.dna, args.dnb].map((s) => JSON.parse(s ?? '{}')),
  seed: Number(args.seed ?? 3),
  at: args.at ?? 'stills',
  blow: Number(args.blow ?? 0),
  moves: args.moves?.split(',').map((m) => m.split(':')),
  step: Number(args.step ?? 0.5),
  columns: Number(args.columns ?? args.around?.split(',').length ?? (args.moves ? 6 : 4)),
  tier: Number(args.tier ?? 0),
  times: args.times?.split(',').map(Number),
  around: args.around?.split(',').map(Number),
  W,
  H,
}
await mkdir(dirname(out), { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] })
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } })
  const errors = []
  page.on('console', (msg) => ['error', 'warning'].includes(msg.type()) && errors.push(msg.text().slice(0, 1500)))
  page.on('pageerror', (e) => errors.push(e.stack ?? String(e)))
  await page.route('**/fights.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,"><body style="margin:0"><div id="host" style="width:100vw;height:100vh"></div>' }),
  )
  await page.goto(lab.href)
  const { png, info } = await page.evaluate(async (s) => {
    const { stadium } = await import('/src/arena/stadium.ts')
    const { duel } = await import('/src/arena/duel.ts')
    const { bases } = await import('/src/dna.ts')
    const { builder } = await import('/src/builder.ts')
    const crew = [builder(), builder()]
    const dna = s.who.map(([body, level], i) => ({ ...bases[body], ...s.edits[i], generation: level - 1 }))
    let words = []
    const ring = stadium(document.getElementById('host'), { start: s.tier, hold: s.tier, calm: () => false }, { frame: (m) => (words = m.words), noise: () => {} })
    const sculpt = (d, second, lighten) => crew[+second].build(d, false, d.body === 12 && d.generation > 1, lighten)
    const begun = performance.now()
    await ring.enter(dna, sculpt)
    const built = performance.now() - begun
    const fight = duel(dna[0], dna[1], s.seed)
    const own = fight.attacks[0].find((x) => x.signature)
    if (s.moves)
      fight.blows = [
        // `own` is what only its element has.
        ...s.moves.map(([style, how = 'hit']) => {
          const kind = { breath: 'breath' }[style] ?? 'strike',
            outcome = ['hit', 'great', 'charmed'].includes(how) ? how : ['brace', 'shield', 'wings', 'wall', 'clash', 'parry', 'curl'].includes(how) ? 'blocked' : 'dodged'
          return { by: 0, match: 0, attack: style === 'own' ? own : { title: style, kind, style, power: 50, from: 'might' }, outcome, ...(!['hit', 'great', 'charmed'].includes(how) && { defense: { kind: how, title: how } }), damage: 0, health: [...fight.health], rally: false }
        }),
        fight.blows.at(-1),
      ]
    const { paintBack } = await import('/src/card.ts')
    const back = document.createElement('canvas')
    await paintBack(back)
    await ring.play(fight, ['Left', 'Right'], false, { back })
    ring.pause(true)
    const { film } = ring
    const starts = film.captions.filter((c) => c.kind === 'move').map((c) => c.from)
    let times = s.times?.map((t) => (s.moves ? starts[0] + t : t)) ?? film.stills
    if (s.at === 'blow') times = Array.from({ length: 12 }, (_, i) => starts[s.blow] + 0.1 + i * 0.27)
    if (s.moves && !s.times) times = s.moves.flatMap((_, i) => [0.27, 0.36, 0.44, 0.53, 0.65, 0.8].map((k) => starts[i] + k * (starts[i + 1] - starts[i])))
    // Around the moment each of them lands.
    if (s.moves && s.around) times = s.moves.flatMap((_, i) => s.around.map((k) => film.hits[i] + k))
    if (s.at === 'every') times = Array.from({ length: Math.floor((film.over + 7) / s.step) }, (_, i) => i * s.step)
    // The loser goes down, turns into its card, and the winner has it.
    if (s.at === 'end') times = [film.turns - 0.7, film.turns - 0.1, film.turns + 4, film.over + 4]
    if (s.at === 'card') times = [0.1, 0.9, 1.6, 2, 2.6, 4.1, 5, 5.2, 5.35, 5.45].map((t) => film.turns + t).concat(film.over + 1, film.over + 4)
    const canvas = document.createElement('canvas'),
      columns = Math.min(s.columns, times.length)
    canvas.width = s.W * columns
    canvas.height = s.H * Math.ceil(times.length / columns)
    const ctx = canvas.getContext('2d'),
      view = document.querySelector('#host canvas')
    ctx.font = '700 16px sans-serif'
    for (const [i, t] of times.entries()) {
      ring.seek(t)
      const x = s.W * (i % columns),
        y = s.H * Math.floor(i / columns)
      ctx.drawImage(view, x, y, s.W, s.H)
      ctx.fillStyle = '#fff'
      ctx.fillText(t.toFixed(2) + '  ' + words.map((w) => w.text).join(' · '), x + 10, y + 22)
    }
    const { calls, triangles } = ring.info.render
    const { geometries, textures } = ring.info.memory
    return {
      png: canvas.toDataURL('image/jpeg', 0.9).split(',')[1],
      info: { built: Math.round(built), over: film.over, blows: fight.blows.map((b) => `${b.by}:${b.attack.title}:${b.defense?.title ?? b.outcome}`), tall: film.pair.map((f) => f.tall.toFixed(2)), long: film.pair.map((f) => f.long.toFixed(2)), homes: film.pair.map((f) => f.home.toFixed(2)), calls, triangles, geometries, textures },
    }
  }, spec)
  await writeFile(out, Buffer.from(png, 'base64'))
  console.log(JSON.stringify(info, null, 1))
  if (errors.length) console.log(errors.slice(0, 6).join('\n'))
  console.log(out)
} finally {
  await browser.close()
}
