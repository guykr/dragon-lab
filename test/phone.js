// What a phone has to do for the finished page: load it, show another dragon, turn it.
//   node test/phone.js dist/index.html [another/index.html ...]     compares builds, taking turns
//   node test/phone.js dist/index.html --rounds=5 --slow=4 --who=ashling-1,drake-8
// Desktop Chrome with a phone's screen and a slowed main thread is not a phone: workers and the
// GPU keep the speed of this machine. Only compare the figures of one run with each other.
import { chromium } from '@playwright/test'
import { createServer } from 'node:http'
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { tsImport } from 'tsx/esm/api'

const option = (name, or) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? or
const builds = process.argv.slice(2).filter((a) => !a.startsWith('--')),
  rounds = Number(option('rounds', 3)),
  slow = Number(option('slow', 4)),
  tier = option('detail', '2')
if (!builds.length) builds.push('dist/index.html')
const pages = builds.map((file) => readFileSync(file))
const server = createServer((q, r) => {
  const page = pages[Number(q.url.split('/')[1])]
  r.writeHead(page ? 200 : 404, { 'content-type': 'text/html' }).end(page)
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const lab = `http://127.0.0.1:${server.address().port}/`

const { link } = await tsImport('../src/share.ts', import.meta.url),
  { bases, hatchlings } = await tsImport('../src/dna.ts', import.meta.url)
const [ashling, , aurelia] = hatchlings
const everyone = Object.entries({
  'ashling-1': ashling,
  'ashling-3': { ...ashling, generation: 2 },
  'white-wolf-8': { ...ashling, generation: 7, mutation: 'Albino' },
  'aurelia-1': aurelia,
  'aurelia-8': { ...aurelia, generation: 7 },
  'drake-8': { ...bases[0], generation: 7 },
}).map(([name, d]) => [name, link(d)])
const cast = everyone.filter(([name]) => option('who', everyone.map(([n]) => n).join()).split(',').includes(name))

// Runs before the page: notes every task that blocks it, every frame and every byte for the GPU.
function spy() {
  const lab = (window.lab = { long: [], frames: [], marks: [], gpu: 0, uploads: 0, calls: 0, triangles: 0 })
  new PerformanceObserver((list) => list.getEntries().forEach((e) => lab.long.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true })
  const raf = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (step) =>
    raf((now) => {
      const from = performance.now()
      step(now)
      lab.frames.push([from, performance.now() - from])
    })
  document.addEventListener('DOMContentLoaded', () => {
    lab.parsed = performance.now()
    const stage = document.querySelector('#stage')
    let busy = stage.getAttribute('aria-busy')
    const note = () => {
      const now = stage.getAttribute('aria-busy')
      if (now !== busy) lab.marks.push([(busy = now), performance.now()])
    }
    note()
    new MutationObserver(note).observe(stage, { attributes: true, attributeFilter: ['aria-busy'] })
  })
  const gl = WebGL2RenderingContext.prototype,
    { bufferData, deleteBuffer, bindBuffer, drawElements, drawElementsInstanced } = gl
  const sizes = new WeakMap(),
    bound = new WeakMap()
  gl.bindBuffer = function (to, b) {
    if (!bound.has(this)) bound.set(this, {})
    bound.get(this)[to] = b
    return bindBuffer.call(this, to, b)
  }
  gl.bufferData = function (to, data, ...rest) {
    const b = bound.get(this)?.[to],
      size = data?.byteLength ?? data ?? 0
    if (b) {
      lab.gpu += size - (sizes.get(b) ?? 0)
      lab.uploads += size
      sizes.set(b, size)
    }
    return bufferData.call(this, to, data, ...rest)
  }
  gl.deleteBuffer = function (b) {
    lab.gpu -= sizes.get(b) ?? 0
    sizes.delete(b)
    return deleteBuffer.call(this, b)
  }
  gl.drawElements = function (mode, n, ...rest) {
    if (this.canvas.isConnected) lab.calls++, (lab.triangles += n / 3)
    return drawElements.call(this, mode, n, ...rest)
  }
  gl.drawElementsInstanced = function (mode, n, type, at, many) {
    if (this.canvas.isConnected) lab.calls++, (lab.triangles += (n / 3) * many)
    return drawElementsInstanced.call(this, mode, n, type, at, many)
  }
}
const browser = await chromium.launch({ channel: 'chrome', args: process.platform === 'darwin' ? ['--use-angle=metal', '--ignore-gpu-blocklist'] : [] })
const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) / 2)]
const top = (list, at) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * at)]

async function visit(at, [, hash], next) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(spy)
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow })
  await cdp.send('Performance.enable')
  const url = `${lab}${at}/?detail=${tier}`
  await page.goto(url + hash)
  const shown = () => page.waitForFunction(() => document.querySelector('#stage[data-gesture][aria-busy=false]'), null, { timeout: 90000 })
  await shown()
  const first = await page.evaluate(() => ({ parsed: lab.parsed, at: lab.marks.findLast((m) => m[0] === 'false')[1] }))
  // Everything around it, until every small picture on the page is there.
  await page.waitForFunction(() => performance.now() > 2000 && [...document.querySelectorAll('#lineup img, #body img')].every((o) => o.src), null, { timeout: 180000 })
  const opened = await page.evaluate(() => {
    const { long } = lab
    return { all: performance.now(), blocked: long.reduce((n, [, ms]) => n + Math.max(0, ms - 50), 0), worst: Math.max(0, ...long.map((l) => l[1])) }
  })
  await page.waitForTimeout(500)
  // Turn it by hand for two seconds.
  const box = await page.locator('#stage canvas').boundingBox()
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.evaluate(() => Object.assign(lab, { frames: [], calls: 0, triangles: 0 }))
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 0; i < 60; i++) {
    await page.mouse.move(x + 90 * Math.sin(i / 8), y)
    await page.waitForTimeout(16)
  }
  await page.mouse.up()
  const orbit = await page.evaluate(() => ({ frames: lab.frames, calls: lab.calls, triangles: lab.triangles }))
  await cdp.send('HeapProfiler.collectGarbage')
  const { metrics } = await cdp.send('Performance.getMetrics'),
    heap = metrics.find((m) => m.name === 'JSHeapUsedSize').value
  const { arrays } = await page.evaluate(async () => ({ arrays: performance.memory?.usedJSHeapSize ?? 0 }))
  const gpu = await page.evaluate(() => lab.gpu)
  // Another dragon, with the previews of the parts on their way as well.
  await page.evaluate(() => Object.assign(lab, { long: [], marks: [], frames: [], uploads: 0 }))
  await page.evaluate((hash) => {
    lab.asked = performance.now()
    location.hash = hash
  }, next[1])
  await page.waitForFunction(() => lab.marks.some((m) => m[0] === 'false'), null, { timeout: 60000 }).catch(() => {})
  await page.waitForTimeout(400)
  const other = await page.evaluate(() => {
    const done = lab.marks.find((m) => m[0] === 'false')?.[1]
    return { ms: done - lab.asked, stall: Math.max(0, ...lab.long.filter(([at]) => at < done + 300).map((l) => l[1])), uploads: lab.uploads }
  })
  await context.close()
  if (errors.length) console.error(at, hash, errors)
  const drawn = orbit.frames.map((f) => f[1]).filter((ms) => ms > 0.8)
  return {
    'page ready': first.parsed,
    'first dragon': first.at,
    'all pictures': opened.all,
    'blocked while opening': opened.blocked,
    'worst stall opening': opened.worst,
    'frame script': middle(drawn),
    'frame script p95': top(drawn, 0.95),
    'draw calls': orbit.calls / drawn.length,
    '1000 triangles': orbit.triangles / drawn.length / 1000,
    'other dragon': other.ms,
    'other stall': other.stall,
    'uploaded MB': other.uploads / 1e6,
    'heap MB': Math.max(heap, arrays) / 1e6,
    'GPU geometry MB': gpu / 1e6,
  }
}
const all = {}
for (const [n, who] of cast.entries()) {
  const next = everyone[(everyone.indexOf(who) + 3) % everyone.length]
  const runs = builds.map(() => [])
  for (let round = 0; round < rounds; round++) for (const at of builds.keys()) runs[at].push(await visit(at, who, next))
  const table = {}
  for (const k of Object.keys(runs[0][0])) table[k] = Object.fromEntries(runs.map((r, i) => [i + ': ' + builds[i].split('/').slice(-2)[0], +middle(r.map((one) => one[k])).toFixed(1)]))
  console.log(`\n${who[0]}, then ${next[0]}`)
  console.table(table)
  all[who[0]] = table
}
console.table(Object.fromEntries(builds.map((b, i) => [b, { KB: Math.round(pages[i].length / 1000), 'gzip KB': Math.round(gzipSync(pages[i]).length / 1000) }])))
if (option('out')) writeFileSync(option('out'), JSON.stringify(all, null, 1))
await browser.close()
server.close()
