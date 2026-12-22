// Touching, saving and the views that must stay still, in the real page.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const url = process.env.LAB_URL || 'http://127.0.0.1:5188/'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
async function open(hash, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1270, height: 833 }, ...options })
  page.errors = []
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()))
  page.on('pageerror', (e) => page.errors.push(e.message))
  await page.goto(url + hash)
  await page.waitForSelector('#stage[data-gesture]')
  return page
}
const doing = (page) => page.locator('#stage').getAttribute('data-gesture')
const performs = (page, kind) =>
  page.waitForFunction(
    (kind) => (kind ? document.querySelector('#stage').dataset.gesture === kind : document.querySelector('#stage').dataset.gesture),
    kind,
    { timeout: 10000 },
  )
const settles = (page) => page.waitForFunction(() => !document.querySelector('#stage').dataset.gesture)
const image = (page) => page.locator('#stage canvas').evaluate((c) => c.toDataURL())
const glowing = (page) => page.locator('#stage canvas').evaluate((c) => c.getAnimations().length > 0)
const body = async (page) => {
  const box = await page.locator('#stage canvas').boundingBox()
  return [box.x + box.width * 0.48, box.y + box.height * 0.6]
}

async function live() {
  const page = await open('')
  const [x, y] = await body(page)
  await settles(page)
  // Orbiting is not a touch, even when the drag ends where it began.
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 60, y, { steps: 4 })
  await page.mouse.move(x, y, { steps: 4 })
  await page.mouse.up()
  await page.waitForTimeout(150)
  assert.equal(await doing(page), '')
  // Neither is a click beside the dragon.
  await page.mouse.click(30, y)
  await page.waitForTimeout(150)
  assert.equal(await doing(page), '')
  await page.mouse.click(x, y)
  await performs(page)
  assert.ok(['flutter', 'shake', 'wiggle'].includes(await doing(page)))

  // Saving celebrates at any level. Removing does not.
  await page.click('#save')
  await performs(page, 'celebrate')
  // The same dragon keeps celebrating while it grows.
  await page.fill('#age', '8')
  await page.waitForTimeout(200)
  assert.equal(await doing(page), 'celebrate')
  await page.click('#save')
  await performs(page, 'celebrate')
  // Another dragon takes over at rest.
  await page.locator('#lineup button').nth(2).click()
  await settles(page)
  await page.click('#save')
  await performs(page, 'celebrate')
  await page.locator('#lineup button').nth(1).click()
  await settles(page)
  await page.locator('#lineup button').nth(2).click()
  await page.locator('#save.active').waitFor()
  await page.click('#save')
  await page.waitForTimeout(150)
  assert.notEqual(await doing(page), 'celebrate')

  // Offspring are saved from the same button.
  await page.click('#combine')
  await page.waitForFunction(() => document.querySelectorAll('#siblings img[src]').length === 6)
  await page.click('#save')
  await performs(page, 'celebrate')
  // Silhouette drops the gesture and glows instead.
  await page.click('#silhouette')
  await settles(page)
  await page.click('#save')
  await page.click('#save')
  assert.ok(await glowing(page))
  assert.equal(await doing(page), '')
  assert.deepEqual(page.errors, [])
}

// The bounds of everything drawn, as fractions of the canvas.
const extent = (page, src) =>
  page.evaluate(async (src) => {
    const img = new Image()
    img.src = src
    await img.decode()
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height })
    const ctx = c.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const { data } = ctx.getImageData(0, 0, c.width, c.height)
    let top = c.height,
      left = c.width
    for (let i = 3; i < data.length; i += 4)
      if (data[i] > 90) {
        const p = (i - 3) / 4
        top = Math.min(top, Math.floor(p / c.width))
        left = Math.min(left, p % c.width)
      }
    return [top / c.height, left / c.width]
  }, src)

async function exporting() {
  const page = await open('#hatchlings')
  const save = async () => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#download')])
    return 'data:image/png;base64,' + (await readFile(await download.path())).toString('base64')
  }
  await settles(page)
  const still = await extent(page, await save())
  await page.click('#save')
  await performs(page, 'celebrate')
  await page.waitForTimeout(700)
  const midway = await extent(page, await image(page))
  assert.equal(await doing(page), 'celebrate')
  const exported = await extent(page, await save())
  // An export keeps the idle breathing, which moves the edges by up to 0.03. The
  // leap and its sparks would push them outward, as they do in the live view.
  const reach = (from) => Math.max(still[0] - from[0], still[1] - from[1])
  assert.ok(reach(midway) > 0.04, `the burst reaches past the dragon: ${midway} against ${still}`)
  assert.ok(reach(exported) < 0.03, `the export holds still: ${exported} against ${still}`)
  assert.equal(await doing(page), 'celebrate')
  assert.deepEqual(page.errors, [])
}

async function fidelity() {
  const page = await open('#fidelity')
  await page.locator('#fidelity[aria-pressed=true][aria-busy=false]').waitFor({ timeout: 60000 })
  const still = await image(page)
  await page.click('#save')
  assert.ok(await glowing(page))
  assert.equal(await page.locator('#fidelity').getAttribute('aria-busy'), 'false')
  assert.ok(await page.locator('#download').isEnabled())
  await page.mouse.click(...(await body(page)))
  await page.waitForTimeout(500)
  assert.equal(await doing(page), '')
  assert.equal(await image(page), still)
  assert.deepEqual(page.errors, [])
}

async function reduced() {
  const page = await open('#adult', { reducedMotion: 'reduce' })
  await page.waitForTimeout(600)
  const still = await image(page)
  await page.click('#save')
  assert.ok(await glowing(page))
  await page.waitForTimeout(500)
  assert.equal(await image(page), still)
  await page.waitForFunction(() => !document.querySelector('#stage canvas').getAnimations().length)
  await page.mouse.click(...(await body(page)))
  assert.ok(await glowing(page))
  await page.waitForTimeout(400)
  assert.equal(await doing(page), '')
  assert.equal(await image(page), still)
  // Turning motion back on wakes the dragon.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.waitForTimeout(200)
  await page.mouse.click(...(await body(page)))
  await performs(page)
  assert.deepEqual(page.errors, [])
}

async function phone() {
  const page = await open('', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await settles(page)
  await page.touchscreen.tap(...(await body(page)))
  await performs(page)
  await page.click('#save')
  await performs(page, 'celebrate')
  assert.deepEqual(page.errors, [])
}

try {
  await Promise.all([live(), exporting(), fidelity(), reduced(), phone()])
  console.log('Touch, save, export, high fidelity, reduced motion and phone passed')
} finally {
  await browser.close()
}
