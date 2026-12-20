import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({
    viewport: { width: 1270, height: 833 },
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text().slice(0, 900))
    }
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  await page.goto((process.env.LAB_URL || 'http://127.0.0.1:5188/') + '#fidelity')
  const quality = page.locator('#fidelity')
  const done = async () => {
    await page.locator('#fidelity[aria-pressed=true][aria-busy=false]').waitFor({ timeout: 60000 })
    assert.ok(await page.locator('#download').isEnabled())
    assert.deepEqual(errors, [])
  }
  const capture = async (name) => page.screenshot({ path: 'previews/' + name + '.png' })
  await done()
  await capture('hd-studio')
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#download')])
  // Export must retain the refined frame and alpha.
  const png = await readFile(await download.path())
  assert.equal(
    await page.locator('#stage canvas').evaluate((c) => c.toDataURL().split(',')[1]),
    png.toString('base64'),
  )
  const pixels = () =>
    page.locator('#stage canvas').evaluate((c) => {
      const tmp = document.createElement('canvas')
      tmp.width = 72
      tmp.height = 60
      const ctx = tmp.getContext('2d')
      ctx.drawImage(c, 0, 0, tmp.width, tmp.height)
      const bytes = ctx.getImageData(0, 0, tmp.width, tmp.height).data
      return [bytes[3], bytes.filter((n, i) => i % 4 === 3 && n > 128).length]
    })
  const [alpha, area] = await pixels()
  assert.equal(alpha, 0)
  assert.ok(area > 300)
  await page.click('#portrait')
  await page.waitForSelector('#fidelity[aria-busy=true]')
  assert.ok(await page.locator('#download').isDisabled())
  await page.locator('#lineup button').nth(2).click()
  await done()
  await capture('hd-feathers')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.selectOption('#age', '8')
  await done()
  await capture('hd-adult')
  await page.selectOption('#age', '0')
  await done()
  await page.mouse.move(410, 322)
  await page.mouse.wheel(0, -140)
  await page.waitForSelector('#fidelity[aria-busy=true]')
  await page.mouse.down()
  await page.mouse.move(526, 322, { steps: 5 })
  await page.mouse.up()
  await done()
  await page.click('#rotate')
  assert.equal(await quality.getAttribute('aria-pressed'), 'false')
  await quality.click()
  assert.equal(await page.locator('#rotate').getAttribute('aria-pressed'), 'false')
  await page.click('#silhouette')
  assert.equal(await quality.getAttribute('aria-pressed'), 'false')
  await page.click('#fit')
  await quality.click()
  assert.equal(await page.locator('#silhouette').getAttribute('aria-pressed'), 'false')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('#lineup button').nth(1).click()
  await done()
  await capture('hd-phone')
  await page.click('#combine')
  await done()
  assert.ok((await pixels())[1] > 150)
  await page.waitForFunction(() => document.querySelectorAll('#siblings img[src]').length === 6)
  await capture('hd-hybrid')
  await quality.click()
  assert.equal(await quality.getAttribute('aria-pressed'), 'false')
  assert.deepEqual(errors, [])
  console.log('Fidelity, PNG, camera controls, interruption, phone and Combine passed')
} finally {
  await browser.close()
}
