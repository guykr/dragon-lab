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
// Work done in the page at one moment of a celebration that begins now. It lasts two
// seconds, which a slow machine can spend on a single step taken from out here.
const midway = (page, ms, act) =>
  page.evaluate(
    ([ms, act]) =>
      new Promise((done) => {
        const stage = document.querySelector('#stage')
        let from
        const look = () => {
          const on = stage.dataset.gesture === 'celebrate'
          if (on) from ??= performance.now()
          if (from !== undefined && (!on || performance.now() - from >= ms)) {
            const canvas = stage.querySelector('canvas')
            const seen = on && act === 'picture' && canvas.toDataURL()
            if (on && act === 'export') document.querySelector('#download').click()
            // Whatever was done, the next frame still belongs to it.
            requestAnimationFrame(() => done({ on, seen, after: stage.dataset.gesture }))
          } else requestAnimationFrame(look)
        }
        document.querySelector('#save').click()
        look()
      }),
    [ms, act],
  )
const settles = (page) => page.waitForFunction(() => !document.querySelector('#stage').dataset.gesture)
const image = (page) => page.locator('#stage canvas').evaluate((c) => c.toDataURL())
// Whether the picture glows after `act`. The page watches from before it, as a glow is brief.
const glows = async (page, act) => {
  const seen = page.evaluate(
    () =>
      new Promise((done) => {
        const until = performance.now() + 10000
        const look = () => {
          if (document.querySelector('#stage canvas').getAnimations().length) done(true)
          else if (performance.now() > until) done(false)
          else requestAnimationFrame(look)
        }
        look()
      }),
  )
  await act()
  return seen
}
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
  // The same dragon keeps celebrating while it grows.
  const lasted = await page.evaluate(
    () =>
      new Promise((done) => {
        const age = document.querySelector('#age')
        let from
        const look = () => {
          const on = document.querySelector('#stage').dataset.gesture === 'celebrate'
          if (on && !from) {
            from = performance.now()
            age.value = '8'
            age.dispatchEvent(new Event('input', { bubbles: true }))
          }
          if (from && !on) done(performance.now() - from)
          else requestAnimationFrame(look)
        }
        document.querySelector('#save').click()
        look()
      }),
  )
  assert.equal(await page.inputValue('#age'), '8')
  assert.ok(lasted > 1500, `growing does not cut the celebration short: ${lasted} ms`)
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
  assert.ok(await glows(page, () => page.click('#save')))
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
  const leap = await midway(page, 700, 'picture')
  assert.ok(leap.on, 'the celebration is still going')
  const bursting = await extent(page, leap.seen)
  // The first save put it on the shelf, the next one takes it off again.
  await settles(page)
  await page.click('#save')
  await page.locator('#save:not(.active)').waitFor()
  const [download, during] = await Promise.all([page.waitForEvent('download'), midway(page, 700, 'export')])
  assert.ok(during.on, 'the export was made during a celebration')
  assert.equal(during.after, 'celebrate')
  const exported = await extent(page, 'data:image/png;base64,' + (await readFile(await download.path())).toString('base64'))
  // An export keeps the idle breathing, which moves the edges by up to 0.03. The
  // leap and its sparks would push them outward, as they do in the live view.
  const reach = (from) => Math.max(still[0] - from[0], still[1] - from[1])
  assert.ok(reach(bursting) > 0.04, `the burst reaches past the dragon: ${bursting} against ${still}`)
  assert.ok(reach(exported) < 0.03, `the export holds still: ${exported} against ${still}`)
  assert.deepEqual(page.errors, [])
}

async function fidelity() {
  const page = await open('#fidelity')
  await page.locator('#fidelity[aria-pressed=true][aria-busy=false]').waitFor({ timeout: 60000 })
  const still = await image(page)
  assert.ok(await glows(page, () => page.click('#save')))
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
  assert.ok(await glows(page, () => page.click('#save')))
  await page.waitForTimeout(500)
  assert.equal(await image(page), still)
  await page.waitForFunction(() => !document.querySelector('#stage canvas').getAnimations().length)
  const spot = await body(page)
  assert.ok(await glows(page, () => page.mouse.click(...spot)))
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
