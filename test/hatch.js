import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
// Eggs in Combine with motion on, and the phone layout.
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const url = process.env.LAB_URL || 'http://127.0.0.1:5188/'
const errors = []
async function open(options) {
  const page = await browser.newPage(options)
  page.setDefaultTimeout(25000)
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url + '#combine')
  return page
}
const eggs = (page, n) =>
  page.waitForFunction(
    (n) =>
      document.querySelectorAll('#siblings .egg').length === n && !document.body.classList.contains('hatching'),
    n,
  )
async function clutch() {
  const page = await open({ viewport: { width: 1000, height: 700 } })
  // The first egg opens by itself, the others wait.
  await eggs(page, 5)
  const first = await page.locator('h1').innerText()
  await page.locator('#siblings button').nth(2).click()
  assert.ok(!(await page.locator('h1').isVisible()))
  await eggs(page, 4)
  assert.notEqual(await page.locator('#code').innerText(), '')
  // Another element keeps what has hatched.
  await page.locator('#catalysts button').nth(1).click()
  await eggs(page, 4)
  // Leaving in the middle of a hatching must not leave anything hidden.
  await page.locator('#siblings button').nth(4).click()
  await page.locator('#tab').click()
  assert.ok(await page.locator('h1').isVisible())
  await page.locator('#combine').click()
  await page.locator('#hatch-all').click()
  await eggs(page, 0)
  await page.locator('#reroll').click()
  await eggs(page, 5)
  assert.ok(first)
}
async function phone() {
  const page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  await page.waitForFunction(() => document.querySelectorAll('#siblings img[src]').length === 6)
  // Everything fits one screen, and the open sheet leaves the dragon in view.
  assert.deepEqual(
    await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]),
    [390, 844],
  )
  await page.tap('#sheet')
  const box = async (s) => page.locator(s).boundingBox()
  const sheet = await box('#breeding'),
    viewer = await box('#viewer')
  assert.ok(viewer.height > 250 && viewer.y + viewer.height <= sheet.y + 20)
  await page.tap('[data-gene=wings][data-side=A]')
  assert.equal(await page.locator('[data-gene=wings][data-side=A]').getAttribute('aria-pressed'), 'true')
  await page.setViewportSize({ width: 320, height: 640 })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320)
}
try {
  await Promise.all([clutch(), phone()])
  assert.deepEqual(errors, [])
  console.log('Hatching and the phone sheet passed')
} finally {
  await browser.close()
}
