// Walking in the real page: it moves, freezes for a still, and stops again.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const url = process.env.LAB_URL || 'http://127.0.0.1:5188/'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const errors = []
await mkdir('previews', { recursive: true })
async function open(options = {}) {
  const page = await browser.newPage({ viewport: { width: 1270, height: 833 }, ...options })
  page.setDefaultTimeout(60000)
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url)
  await page.waitForFunction(() => document.querySelectorAll('#lineup img[src]').length === 6)
  await page.waitForFunction(() => document.querySelector('#stage').getAttribute('aria-busy') === 'false')
  return page
}
const image = (page) => page.locator('#stage canvas').evaluate((c) => c.toDataURL())
const pressed = (page) => page.locator('#walk').getAttribute('aria-pressed')

async function live() {
  const page = await open()
  await page.click('#walk')
  assert.equal(await pressed(page), 'true')
  await page.waitForTimeout(1500)
  await page.screenshot({ path: 'previews/walk.png' })
  // The walk goes on with another dragon and another level.
  await page.click('#lineup button:nth-child(2)')
  await page.fill('#age', '8')
  await page.waitForFunction(() => document.querySelector('#stage').getAttribute('aria-busy') === 'false')
  await page.waitForTimeout(900)
  await page.screenshot({ path: 'previews/walk-grown.png' })
  assert.equal(await pressed(page), 'true')
  // High fidelity refines one moment of the stride.
  await page.click('#fidelity')
  await page.waitForTimeout(500)
  await page.waitForFunction(() => document.querySelector('#fidelity').getAttribute('aria-busy') !== 'true')
  const still = await image(page)
  await page.waitForTimeout(400)
  assert.equal(await image(page), still)
  await page.click('#fidelity')
  // Photo mode poses the dragon instead, and leaves it standing.
  await page.click('#photo')
  assert.equal(await pressed(page), 'false')
  await page.click('#photo-done')
  console.log('PASS live')
}
async function reduced() {
  const page = await open({ reducedMotion: 'reduce' })
  const before = await image(page)
  await page.click('#walk')
  await page.waitForTimeout(500)
  const stride = await image(page)
  assert.notEqual(stride, before)
  await page.waitForTimeout(400)
  assert.equal(await image(page), stride, 'reduced motion holds one moment')
  await page.click('#walk')
  await page.waitForTimeout(500)
  assert.equal(await image(page), before, 'the pedestal and the pose return')
  console.log('PASS reduced motion')
}
async function phone(width, height) {
  const page = await open({ viewport: { width, height }, isMobile: true, hasTouch: true })
  const box = await page.locator('#walk').boundingBox()
  assert.ok(box.width >= 34 && box.height >= 34, 'a target for small fingers')
  const others = await page.evaluate(() =>
    ['#photo', '#fidelity', '.tools', '.age-tools', '.identity'].map((s) => document.querySelector(s).getBoundingClientRect().toJSON()),
  )
  for (const o of others)
    assert.ok(o.right <= box.x || o.left >= box.x + box.width || o.bottom <= box.y || o.top >= box.y + box.height, 'it covers nothing')
  await page.tap('#walk')
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `previews/walk-${width}.png` })
  console.log('PASS phone', width)
}
await Promise.all([live(), reduced(), phone(322, 586), phone(390, 780)])
assert.deepEqual(errors, [])
await browser.close()
console.log('PASS walk')
