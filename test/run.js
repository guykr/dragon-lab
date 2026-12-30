// As much testing as the moment needs, from a glance while sculpting to everything before a merge.
//   npm run quick -- cub gestures   types and the named unit tests
//   npm run browsers -- life walk   the named browser suites
//   npm run check                   types, build, the everyday unit tests and three browser suites
//   npm run check:all               every unit test and browser suite, once
// Browser suites get a Vite server of their own, or the one in LAB_URL. Logs go to previews/logs/.
import { spawn } from 'node:child_process'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { pathToFileURL } from 'node:url'
import { createServer } from 'vite'

const [level = 'check', ...names] = process.argv.slice(2)
const began = Date.now()
const seconds = (from) => Math.round((Date.now() - from) / 1000) + ' s'
const logs = 'previews/logs/'
mkdirSync(logs, { recursive: true })
let failed = 0

function run(name, args, env = {}) {
  const from = Date.now()
  return new Promise((done) => {
    let text = ''
    const child = spawn(process.execPath, args, { env: { ...process.env, ...env } })
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => (text += chunk))
    child.on('close', (code) => {
      const log = logs + name.replaceAll(' ', '-') + '.log'
      writeFileSync(log, text)
      console.log(`${code ? 'FAILED' : 'passed'}  ${name}  ${seconds(from)}`)
      if (code) {
        failed++
        const at = text.search(/^not ok|Error/m)
        console.log(text.slice(Math.max(0, at), Math.max(0, at) + 1500) + `\nAll of it: ${log}`)
      }
      done(!code)
    })
  })
}
const types = () => run('types', ['node_modules/typescript/bin/tsc', '--noEmit'])
const build = () => run('build', ['node_modules/vite/bin/vite.js', 'build'])
// Most of the time goes into building dragons, one body after another. The slowest
// files are cut into parts that take turns with the bodies (test/parts.js), slowest first.
const parts = { addons: 4, arena: 4, shape: 6, legs: 5, dragon: 4, markings: 4, adult: 4, tape: 4, 'adult-breeds': 2, bare: 2, tails: 2, eyes: 2, growth: 2, beaks: 2, cub: 2, cardcode: 2 }
const briefly = { arena: 2, markings: 2, adult: 5, tape: 4, cub: 4, cardcode: 2 }
async function unit(files, brief = false) {
  const jobs = files.flatMap((f) => {
    const of = (brief ? briefly : parts)[f] ?? 1
    return Array.from({ length: of }, (_, i) => ({ f, of, part: `${i}/${of}`, name: of > 1 ? `${f} ${i + 1} of ${of}` : f }))
  })
  jobs.sort((a, b) => b.of - a.of)
  const work = async () => {
    for (let job; (job = jobs.shift()); )
      await run(job.name, ['--import', 'tsx', '--test', `test/${job.f}.test.js`], { PART: job.part, ...(brief && { EVERYDAY: '1' }) })
  }
  // Leave a few cores to whoever is waiting.
  await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 4) }, work))
}

// A few at a time: the pages draw in software and some of them watch the clock.
async function browsers(suites, env = {}) {
  const server = process.env.LAB_URL ? undefined : await createServer({ logLevel: 'error', server: { port: 0, strictPort: false } })
  await server?.listen()
  const lab = process.env.LAB_URL ?? `http://127.0.0.1:${server.httpServer.address().port}/`
  const suite = (s) => {
    const [name, flag] = s.split(' ')
    const offline = flag === 'offline'
    return run(s, [`test/${name}.js`, ...(flag && !offline ? [flag] : [])], { ...env, LAB_URL: offline ? pathToFileURL('dist/index.html').href : lab })
  }
  const waiting = suites.filter((s) => s !== 'life')
  await Promise.all([1, 2, 3].map(async () => { while (waiting.length) await suite(waiting.shift()) }))
  // This one looks at a celebration of two seconds while it lasts.
  if (suites.includes('life')) await suite('life')
  await server?.close()
}

// Saved DNA, breeding rolls, printed cards and the tape replay are always among them.
const everyday = ['adult', 'arena', 'breeding', 'breeds', 'cardcode', 'cub', 'detail', 'ledger', 'line', 'markings', 'poses', 'share', 'stats', 'tape']

if (level === 'quick') {
  await types()
  if (names.length) await unit(names)
} else if (level === 'browsers') {
  await browsers(names)
} else if (level === 'check') {
  await Promise.all([types(), build(), unit(everyday, true)])
  if (!failed) await browsers(['card offline', 'browse offline', 'hatchlings', 'arena offline'], { EVERYDAY: '1' })
} else if (level === 'all') {
  await Promise.all([types(), build()])
  if (!failed) await unit(readdirSync('test').filter((f) => f.endsWith('.test.js')).map((f) => f.slice(0, -8)))
  if (!failed)
    await browsers([
      'maturity', 'card', 'card --camera', 'evolution', 'photo', 'deck --read', 'controls', 'walk', 'detail', 'fidelity', 'lineage', 'hatchlings', 'expression',
      'gestures', 'growth-gallery', 'combine', 'collection', 'bloodline', 'hatch', 'browse', 'browse offline', 'card offline', 'arena', 'arena offline', 'life',
    ])
} else throw Error('Use quick, browsers, check or all')
console.log(failed ? `${failed} failed` : 'All passed', 'after', seconds(began))
process.exit(failed ? 1 : 0)
