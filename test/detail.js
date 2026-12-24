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

// Pretend that drawing the dragon takes long, less so with less detail. The time goes where a
// slow device spends it, in the drawing of the visible canvas.
const slowly = () => {
  window.costs = JSON.parse(sessionStorage.getItem('costs'))
  const { clear, bindFramebuffer } = WebGL2RenderingContext.prototype
  WebGL2RenderingContext.prototype.bindFramebuffer = function (at, buffer) {
    this.aside = !!buffer
    return bindFramebuffer.call(this, at, buffer)
  }
  WebGL2RenderingContext.prototype.clear = function (bits) {
    const costs = !this.aside && this.canvas.isConnected && window.costs?.[document.querySelector('#stage').dataset.tier]
    for (const from = performance.now(); costs && performance.now() - from < costs; );
    return clear.call(this, bits)
  }
}
async function following() {
  const page = await open('', {}, slowly)
  assert.equal(await tier(page), 0, 'a mouse starts with everything')
  await page.evaluate(() => (window.costs = [70, 60, 48, 36, 36]))
  await page.waitForFunction(() => Number(document.querySelector('#stage').dataset.tier) >= 2, null, { timeout: 40000 })
  // The button and its panel say what was picked.
  const words = ['Most', 'More', 'Medium', 'Less', 'Least']
  await page.click('#detail')
  await page.waitForFunction(
    (words) => {
      const word = words[document.querySelector('#stage').dataset.tier]
      return (
        document.querySelector('#detail').title === `Detail: ${word}, chosen for you` &&
        document.querySelector('#detail-note b').textContent === word &&
        document.querySelector('#detail-options .picked').textContent === word &&
        document.querySelector('#detail-options [aria-pressed=true]').textContent === 'Auto'
      )
    },
    words,
    { timeout: 5000 },
  )
  // The next visit starts where this one went.
  await page.waitForFunction(() => Number(localStorage.getItem('dragon-lab:1:detail')) >= 2)
  const dna = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k === 'dragon-lab:1' || k.endsWith(':line')).join())
  assert.ok(!dna.includes('detail') && !dna.includes('tier'))
  const again = async (costs) => {
    await page.evaluate((costs) => sessionStorage.setItem('costs', costs), JSON.stringify(costs))
    await page.reload()
    await page.waitForSelector('#stage[aria-busy=false]')
    return tier(page)
  }
  const slow = await again([70, 60, 48, 36, 36])
  assert.ok(slow >= 2, `${slow} where it was slow`)
  // On a device that is fast by now, the first dragon shows that there is room for more.
  const fast = await again(null)
  assert.ok(fast < slow, `${fast} after ${slow}`)
  assert.deepEqual(page.errors, [])
}
async function choosing() {
  const context = await browser.newContext({ viewport: { width: 1000, height: 760 } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(slowly)
  const visit = async (address) => {
    await page.goto(url + address)
    await page.waitForSelector('#stage[aria-busy=false]', { timeout: 60000 })
  }
  await visit('?detail=4')
  assert.equal(await page.locator('#detail').getAttribute('title'), 'Detail: Least')
  const least = await width(page)
  await page.click('#detail')
  await page.click('#detail-options [data-value="1"]')
  assert.equal(await tier(page), 1)
  assert.ok((await width(page)) >= least)
  assert.ok(!page.url().includes('detail='), 'the address no longer holds another one')
  // Turning the dragon leaves the panel open, anything else on the page closes it.
  await page.mouse.click(400, 300)
  assert.ok(await page.locator('#detail-menu').isVisible())
  await page.click('#explore h2')
  assert.ok(await page.locator('#detail-menu').isHidden())
  // A chosen one stays, however slow, and on the next visit too.
  await page.evaluate(() => (window.costs = [70, 60, 48, 36, 36]))
  await page.waitForTimeout(7000)
  assert.equal(await tier(page), 1)
  await visit('')
  assert.equal(await tier(page), 1)
  // High fidelity shows everything, so there is nothing to choose.
  await page.click('#fidelity')
  assert.ok(await page.locator('#detail').isHidden())
  await page.click('#fidelity')
  // Auto takes over again.
  await page.click('#detail')
  await page.click('#detail-options [data-value="auto"]')
  assert.match(await page.locator('#detail-note').textContent(), /^Auto picked /)
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#detail-menu').isHidden())
  await page.evaluate(() => (window.costs = [70, 60, 48, 36, 36]))
  await page.waitForFunction(() => Number(document.querySelector('#stage').dataset.tier) >= 2, null, { timeout: 40000 })
  assert.equal(await page.evaluate(() => localStorage.getItem('dragon-lab:1:detail:held')), null)
  assert.deepEqual(errors, [])
  await context.close()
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
  await Promise.all([stills(), following(), choosing(), calm(), away()])
  console.log('Detail, exports and pauses passed')
} finally {
  await browser.close()
}
