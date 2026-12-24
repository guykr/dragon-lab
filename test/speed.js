// What a frame costs at every tier of detail, and what each looks like at phone size.
//   node test/speed.js                          times and pictures of a few telling dragons
//   node test/speed.js --who=0,2 --tiers=0,3    some of them
//   node test/speed.js --view=face --shots      close-ups, pictures only
// It times whole frames of this machine's GPU, so run it alone. The figures compare tiers
// with each other. They say nothing about how fast a phone is.
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { createServer } from 'vite'

const option = (name, or) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? or
const list = (name, or) => option(name, or).split(',').map(Number)
const shots = process.argv.includes('--shots'),
  face = option('view', 'body') === 'face',
  out = option('out', 'previews/speed')
const server = process.env.LAB_URL ? undefined : await createServer({ logLevel: 'error', server: { port: 0, strictPort: false } })
await server?.listen()
const lab = process.env.LAB_URL ?? `http://127.0.0.1:${server.httpServer.address().port}/`
const browser = await chromium.launch({ channel: 'chrome', args: process.platform === 'darwin' ? ['--use-angle=metal', '--ignore-gpu-blocklist'] : [] })
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }
mkdirSync(out, { recursive: true })

const start = await browser.newPage(phone)
await start.goto(lab)
const cast = await start.evaluate(async () => {
  const { link } = await import('/src/share.ts'),
    { bases, hatchlings } = await import('/src/dna.ts')
  const [ashling, skipper, aurelia] = hatchlings
  return Object.entries({
    'ashling-1': ashling,
    'skipper-1': skipper,
    'aurelia-1': aurelia,
    'white-wolf-8': { ...ashling, generation: 7, mutation: 'Albino' },
    'drake-8': { ...bases[0], generation: 7 },
    'aurelia-8': { ...aurelia, generation: 7 },
    'ashling-3': { ...ashling, generation: 2 },
  }).map(([name, d]) => [name, link(d)])
})
await start.close()

async function look([name, hash], tier) {
  const page = await browser.newPage(phone)
  page.on('pageerror', (e) => console.error(name, tier, e.message))
  page.on('console', (m) => m.type() === 'error' && console.error(name, tier, m.text().slice(0, 600)))
  await page.goto(`${lab}?detail=${tier}${hash}`)
  await page.waitForSelector('#stage[data-gesture][aria-busy=false]')
  if (face) await page.click('#portrait')
  // The pictures below would take their share of the GPU.
  await page.waitForFunction(() => [...document.querySelectorAll('#lineup img, .opts img')].filter((o) => o.offsetParent).every((o) => o.src), null, { timeout: 15000 }).catch(() => {})
  const result = await page.evaluate(async ([shots, face]) => {
    const source = await (await fetch('/src/stage.ts')).text()
    const T = await import(source.match(/from "(\/node_modules\/\.vite\/deps\/three\.js[^"]*)"/)[1])
    const [renderer, scene, camera] = await new Promise((done) => {
      T.Scene.prototype.onBeforeRender = (r, s, c) => r.domElement.isConnected && done([r, s, c])
    })
    T.Scene.prototype.onBeforeRender = () => {}
    // The viewer sets this for its own frames only.
    const { afar } = await import('/src/scales.ts'),
      { shade, tiers } = await import('/src/tiers.ts'),
      tier = tiers[document.querySelector('#stage').dataset.tier]
    renderer.setAnimationLoop(null)
    afar.value = shade(tier, face)
    const gl = renderer.getContext(),
      pixel = new Uint8Array(4),
      finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    renderer.info.autoReset = false
    renderer.info.reset()
    renderer.render(scene, camera)
    const { calls, triangles } = renderer.info.render
    if (shots) return { calls }
    const runs = []
    for (let i = 0; i < 9; i++) {
      const from = performance.now()
      for (let k = 0; k < 20; k++) renderer.render(scene, camera)
      finish()
      runs.push((performance.now() - from) / 20)
    }
    return { calls, thousands: Math.round(triangles / 1000), ms: runs.sort((a, b) => a - b)[2] }
  }, [shots, face])
  await page.locator('#stage canvas').screenshot({ path: `${out}/${name}-${face ? 'face-' : ''}${tier}.png` })
  await page.close()
  return result
}
const chosen = list('who', '0,1,2,3,4').map((i) => cast[i]),
  steps = list('tiers', '0,1,2,3,4')
const rows = {}
// Pictures can share the GPU. Times cannot.
const jobs = chosen.flatMap((one) => steps.map((tier) => async () => {
  const { ms, thousands } = await look(one, tier)
  if (ms) Object.assign((rows[one[0]] ??= {}), { [`${tier}: ms`]: +ms.toFixed(2), [`${tier}: 1000 triangles`]: thousands })
}))
await Promise.all(Array.from({ length: shots ? 4 : 1 }, async () => { while (jobs.length) await jobs.shift()() }))
if (!shots) console.table(rows)
await browser.close()
await server?.close()
