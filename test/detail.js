// Detail follows the speed of the device, and never reaches a still, an export or a card.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'

const url = process.env.LAB_URL || 'http://127.0.0.1:5188/'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }
async function open(address, options = {}, before) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 760 }, ...options })
  page.errors = []
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()))
  page.on('pageerror', (e) => page.errors.push(e.message))
  if (before) await page.addInitScript(before)
  await page.goto(url + address)
  await page.waitForSelector('#stage[aria-busy=false]', { timeout: 60000 })
  return page
}
const tier = (page) => page.locator('#stage').getAttribute('data-tier').then(Number)
const width = (page) => page.locator('#stage canvas').evaluate((c) => c.width)
const saved = async (page, button = '#download') => {
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 90000 }), page.click(button)])
  return createHash('sha1').update(await readFile(await download.path())).digest('hex')
}

async function stills() {
  const look = async (detail) => {
    const page = await open(`?detail=${detail}`, { ...phone, reducedMotion: 'reduce' })
    assert.equal(await tier(page), detail)
    const live = await width(page),
      file = await saved(page)
    assert.equal(await width(page), live, 'an export hands the live view back')
    await page.click('#fidelity')
    await page.locator('#fidelity[aria-pressed=true][aria-busy=false]').waitFor({ timeout: 90000 })
    const still = [await width(page), await saved(page)]
    await page.click('#fidelity')
    assert.equal(await width(page), live)
    await page.click('#photo')
    const photo = await saved(page, '#shoot')
    await page.click('#photo-done')
    await page.click('#card')
    await page.waitForFunction(() => document.querySelector('#card-save').textContent === 'Download card' && document.querySelector('#card-leaf.up .front'), null, { timeout: 90000 })
    const card = await saved(page, '#card-save')
    assert.deepEqual(page.errors, [])
    await page.close()
    return { live, file, still, photo, card }
  }
  const [full, least] = await Promise.all([look(0), look(4)])
  assert.ok(least.live < 0.6 * full.live, `${least.live} of ${full.live} pixels`)
  assert.equal(least.file, full.file, 'Export PNG has every detail')
  assert.deepEqual(least.still, full.still, 'high fidelity has every detail')
  assert.equal(least.photo, full.photo, 'a photo has every detail')
  assert.equal(least.card, full.card, 'a card has every detail')
}

// Pretend that frames take long, less so with less detail.
const slowly = () => {
  const ask = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (act) =>
    ask((now) => {
      act(now)
      const costs = window.costs?.[document.querySelector('#stage')?.dataset.tier]
      for (const from = performance.now(); costs && performance.now() - from < costs; );
    })
}
async function following() {
  const page = await open('', {}, slowly)
  assert.equal(await tier(page), 0, 'a mouse starts with everything')
  await page.evaluate(() => (window.costs = [70, 60, 48, 36, 36]))
  await page.waitForFunction(() => Number(document.querySelector('#stage').dataset.tier) >= 2, null, { timeout: 40000 })
  // The next visit starts where this one went.
  await page.waitForFunction(() => Number(localStorage.getItem('dragon-lab:1:detail')) >= 2)
  const dna = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k === 'dragon-lab:1' || k.endsWith(':line')).join())
  assert.ok(!dna.includes('detail') && !dna.includes('tier'))
  await page.evaluate(() => (window.costs = undefined))
  await page.reload()
  await page.waitForSelector('#stage[aria-busy=false]')
  assert.ok((await tier(page)) >= 1)
  assert.deepEqual(page.errors, [])
}
async function calm() {
  const page = await open('?detail=2', phone)
  // Small pictures wait while a finger is on the dragon.
  await page.waitForFunction(() => document.querySelectorAll('#lineup img[src]').length === 6, null, { timeout: 60000 })
  const box = await page.locator('#stage canvas').boundingBox()
  await page.mouse.move(box.x + 150, box.y + 200)
  await page.mouse.down()
  await page.mouse.move(box.x + 190, box.y + 200, { steps: 3 })
  await page.locator('#part-crown').evaluate((b) => b.click())
  const pictures = () => page.locator('#crown img[src]').count()
  await page.waitForTimeout(1500)
  assert.ok((await pictures()) <= 1, 'one may have been under way')
  await page.mouse.up()
  await page.waitForFunction(() => [...document.querySelectorAll('#crown img')].every((o) => o.src), null, { timeout: 60000 })
  assert.deepEqual(page.errors, [])
}
async function away() {
  // An upright phone keeps the viewer in sight. Held sideways it scrolls away, and nothing is drawn.
  const page = await open('?detail=2', { ...phone, viewport: { width: 740, height: 390 } })
  await page.evaluate(() => {
    const { drawElements } = WebGL2RenderingContext.prototype
    window.draws = 0
    WebGL2RenderingContext.prototype.drawElements = function (...a) {
      if (this.canvas.isConnected) window.draws++
      return drawElements.apply(this, a)
    }
  })
  const drawsIn = async (ms) => {
    await page.evaluate(() => (window.draws = 0))
    await page.waitForTimeout(ms)
    return page.evaluate(() => window.draws)
  }
  assert.ok((await drawsIn(700)) > 0)
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
  await page.waitForTimeout(400)
  assert.equal(await drawsIn(500), 0)
  await page.evaluate(() => scrollTo(0, 0))
  await page.waitForTimeout(400)
  assert.ok((await drawsIn(700)) > 0)
  assert.deepEqual(page.errors, [])
}
try {
  await Promise.all([stills(), following(), calm(), away()])
  console.log('Detail, exports and pauses passed')
} finally {
  await browser.close()
}
