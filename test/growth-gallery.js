import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({
    viewport: { width: 1320, height: 960 },
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e)
    console.error(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text())
    }
  })
  const url = process.env.LAB_URL || 'http://127.0.0.1:5188/'
  await page.goto(url + '#growth-gallery')
  const rows = page.locator('.study-scroll section')
  const jump = page.locator('.study-tools select')
  await page.waitForSelector('#comparison:visible')
  assert.equal(await rows.count(), 13)
  assert.equal(await rows.locator('button').count(), 39)
  const ready = async (i) =>
    page.waitForFunction(
      (index) =>
        Array.from(
          document.querySelectorAll('.study-scroll section')[index].querySelectorAll('img'),
        ).every((img) => img.naturalWidth === 800),
      i,
      { timeout: 60000 },
    )
  await ready(0)
  await ready(1)
  await page.screenshot({ path: 'previews/growth-gallery.png' })
  for (let i = 0; i < 13; i++) {
    await jump.selectOption(String(i))
    await ready(i)
    console.log(await rows.nth(i).locator('h3').innerText())
  }
  await page.evaluate(async () => {
    const a = document.querySelectorAll('.study-scroll section')
    const canvas = document.createElement('canvas')
    canvas.width = 1620
    const ctx = canvas.getContext('2d')
    await document.fonts.ready
    window.sheets = []
    for (const [start, end] of [
      [0, 3],
      [3, 8],
      [8, 13],
    ]) {
      canvas.height = 106 + 460 * (end - start)
      ctx.fillStyle = '#fffcf8'
      ctx.fillRect(0, 0, 1620, canvas.height)
      ctx.fillStyle = '#231f31'
      ctx.fillRect(0, 0, 1620, 106)
      ctx.fillStyle = '#f6f2ff'
      ctx.textAlign = 'center'
      ctx.font = '700 26px "Manrope Variable"'
      ;['Level 1   /   Hatchling', 'Level 4   /   Adolescent', 'Level 8   /   Adult'].forEach(
        (name, i) => ctx.fillText(name, i * 540 + 270, 65),
      )
      ctx.textAlign = 'left'
      for (let i = start; i < end; i++) {
        const row = a[i],
          y = 106 + (i - start) * 460
        ctx.fillStyle = '#e7dfdd'
        ctx.fillRect(0, y, 1620, 2)
        ctx.fillStyle = '#382f42'
        ctx.font = '800 24px "Manrope Variable"'
        ctx.fillText(
          row.querySelector('h3').firstChild.textContent +
            '   ·   ' +
            row.querySelector('h3 span').textContent,
          32,
          y + 41,
        )
        row.querySelectorAll('img').forEach((img, j) => ctx.drawImage(img, 540 * j, y + 43, 540, 416))
      }
      window.sheets.push(canvas.toDataURL().split(',')[1])
    }
  })
  const { writeFile } = await import('node:fs/promises')
  for (const [i, png] of (await page.evaluate(() => window.sheets)).entries())
    await writeFile('previews/growth-' + (i + 1) + '.png', Buffer.from(png, 'base64'))
  await jump.selectOption('0')
  await page.getByText('Shared scale', { exact: true }).click()
  const fits = await rows
    .first()
    .locator('img')
    .evaluateAll((imgs) => imgs.map((img) => Number(img.style.getPropertyValue('--fit'))))
  assert.ok(fits[0] > 0 && fits[0] < fits[1] && fits[1] < fits[2])
  await page.screenshot({ path: 'previews/growth-scale.png' })
  await page.getByText('Silhouettes', { exact: true }).click()
  assert.equal(await page.locator('.shadow-only').count(), 1)
  await page.getByText('Faces', { exact: true }).click()
  await ready(0)
  await ready(1)
  await page.screenshot({ path: 'previews/growth-faces.png' })
  await rows.first().locator('button').last().click()
  assert.equal(await page.locator('#age').inputValue(), '8')
  assert.equal(await page.locator('#level').innerText(), 'Preview')
  assert.equal(await page.locator('#portrait').getAttribute('aria-pressed'), 'true')
  await page.locator('#growth-gallery').click()
  await page.getByText('Full body', { exact: true }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await ready(0)
  await page.screenshot({ path: 'previews/growth-mobile.png' })
  assert.ok(await page.locator('.study-scroll').evaluate((el) => el.scrollWidth <= el.clientWidth))
  await page.keyboard.press('Escape')
  await page.locator('#atlas').click()
  await page.waitForSelector('#collection:visible')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
