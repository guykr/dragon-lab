import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
// Studio's picture controls: tabs, previews of every option, and going without a part.
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const url = process.env.LAB_URL || 'http://127.0.0.1:5188/'
const errors = []
const parts = ['color', 'body', 'build', 'pattern', 'face', 'crown', 'wings', 'tail']
async function open(options) {
  const page = await browser.newPage({ reducedMotion: 'reduce', ...options })
  page.setDefaultTimeout(45000)
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url)
  await page.waitForFunction(() => document.querySelectorAll('#lineup img[src]').length === 6)
  return page
}
// Color has buttons and Body has sliders only.
const pictured = (part) => part !== 'color' && part !== 'build'
const drawn = (page, part) =>
  page.waitForFunction((id) => [...document.querySelectorAll(`#${id} img`)].every((i) => i.src), part)
const height = (page) => page.evaluate(() => document.querySelector('#stage canvas').clientHeight)
async function desktop() {
  const page = await open({ viewport: { width: 1320, height: 852 } })
  // No plain drop-down is left anywhere.
  assert.equal(await page.locator('select').count(), 0)
  const tall = await height(page)
  for (const part of parts) {
    await page.click('#part-' + part)
    assert.equal(await page.locator('.panel:visible').count(), 1)
    if (pictured(part)) {
      await drawn(page, part)
      // Every option looks different.
      const urls = await page.locator(`#${part} img`).evaluateAll((all) => all.map((i) => i.src))
      assert.equal(new Set(urls).size, urls.length, part)
    }
    // Head parts bring the camera to the face.
    const near = part === 'face' || part === 'crown'
    assert.equal(await page.locator('#portrait').getAttribute('aria-pressed'), String(near), part)
    assert.equal(await height(page), tall, 'the viewer keeps its height on ' + part)
  }
  // Every slider shows what it changes, each with a picture of its own.
  const dials = await page
    .locator('.panel input[type=range]')
    .evaluateAll((all) => all.map((e) => e.closest('label').querySelector('svg.dial')?.innerHTML))
  assert.ok(dials.length >= 17 && dials.every(Boolean))
  assert.equal(new Set(dials).size, dials.length)
  // Body mass is set where it sits.
  await page.click('#part-build')
  for (const k of ['size', 'chest', 'belly', 'hips', 'limbs', 'trunk', 'neck', 'arms', 'legs'])
    assert.ok(await page.locator('#' + k).isVisible(), k)
  await page.screenshot({ path: 'previews/controls.png' })
  // A dragon can go without a crown, wings and a tail tip, and stays so when saved.
  for (const part of ['crown', 'wings', 'tail']) {
    await page.click('#part-' + part)
    const none = page.locator(`#${part} button`).first()
    assert.equal(await none.innerText(), 'None')
    await none.focus()
    await page.keyboard.press('Enter')
    assert.equal(await none.getAttribute('aria-pressed'), 'true')
  }
  assert.ok(await page.locator('#horns').isDisabled())
  await page.click('#save')
  await page.screenshot({ path: 'previews/controls-bare.png' })
  await page.reload()
  await page.click('#saved')
  await page.locator('#collection button').first().click()
  for (const [part, value] of [['crown', '6'], ['wings', '5'], ['tail', '7']])
    assert.equal(await page.locator('#' + part).getAttribute('data-value'), value)
  // Another dragon brings pictures of its own.
  await page.click('#part-crown')
  await drawn(page, 'crown')
  const before = await page.locator('#crown img').first().getAttribute('src')
  await page.locator('#lineup button').nth(4).click()
  await page.waitForFunction((old) => document.querySelector('#crown img').src !== old, before)
  console.log('PASS desktop')
}
// Changing the dragon leaves the camera to the person looking.
async function steady() {
  const page = await open({ viewport: { width: 1320, height: 852 } })
  const settled = async () => {
    // Slider changes wait for a pause before they build.
    await page.waitForTimeout(250)
    await page.waitForFunction(() => document.querySelector('[data-eye]')?.getAttribute('aria-busy') === 'false')
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  }
  const eye = async () => {
    await settled()
    const [turn, tilt, half, x, y, z] = (await page.locator('[data-eye]').getAttribute('data-eye')).split(',').map(Number)
    return { angle: [turn, tilt], half, at: [x, y, z] }
  }
  const drag = async () => {
    await settled()
    await page.mouse.move(450, 420)
    await page.mouse.down()
    await page.mouse.move(610, 390, { steps: 6 })
    await page.mouse.up()
    await page.waitForTimeout(1200)
  }
  const first = await eye()
  await drag()
  const mine = await eye()
  assert.notDeepEqual(mine.angle, first.angle)
  for (const [part, value] of [['tail', 2], ['pattern', 1], ['body', 1]]) {
    await page.click('#part-' + part)
    await page.click(`#${part} [data-value="${value}"]`)
    assert.deepEqual(await eye(), mine, part)
  }
  await page.click('#reset')
  assert.deepEqual(await eye(), mine, 'reset traits')
  // A grown dragon gets the room it needs, and the view stays there afterwards.
  await page.locator('#age').fill('8')
  const grown = await eye()
  assert.deepEqual(grown.angle, mine.angle)
  assert.ok(grown.half > mine.half)
  await page.locator('#age').fill('1')
  assert.deepEqual(await eye(), grown, 'level')
  await page.click('#light')
  assert.deepEqual(await eye(), grown, 'light')
  // A close-up stays with the face, from the same side.
  await page.click('#part-face')
  await drag()
  const near = await eye()
  await page.locator('#age').fill('8')
  const face = await eye()
  assert.deepEqual(face.angle, near.angle)
  assert.notDeepEqual(face.at, near.at)
  assert.equal(await page.locator('#portrait').getAttribute('aria-pressed'), 'true')
  // Another dragon and Reset view start over.
  await page.click('#fit')
  assert.deepEqual((await eye()).angle, first.angle)
  await drag()
  await page.locator('#lineup button').nth(1).click()
  assert.deepEqual((await eye()).angle, first.angle)
  console.log('PASS steady')
}
async function phone(width, height) {
  const page = await open({ viewport: { width, height }, isMobile: true, hasTouch: true })
  for (const part of parts) {
    await page.tap('#part-' + part)
    if (pictured(part)) await drawn(page, part)
    const small = await page
      .locator('#parts button, .panel:not([hidden]) button, .panel:not([hidden]) input')
      .evaluateAll((all) =>
        all
          .filter((e) => e.offsetParent)
          .map((e) => [e.id || e.textContent, e.offsetWidth, e.offsetHeight])
          .filter(([, w, h]) => w < 44 || h < 36),
      )
    assert.deepEqual(small, [], 'easy to tap')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
  }
  await page.locator('#studio-controls').screenshot({ path: `previews/controls-${width}.png` })
  console.log('PASS phone', width)
}
await Promise.all([desktop(), steady(), phone(390, 844), phone(322, 586)])
assert.deepEqual(errors, [])
await browser.close()
console.log('PASS controls')
