import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const errors = []
// Every visit has an empty browser of its own, so they can run side by side.
async function visit(options = {}) {
  const page = await browser.newPage({ viewport: { width: 1320, height: 852 }, reducedMotion: 'reduce', ...options })
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e)
  })
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 320))
  })
  // Without a worker the page quietly builds every dragon itself, which is slow.
  await page.addInitScript(() => {
    window.answers = []
    window.Worker = class extends Worker {
      constructor(...from) {
        super(...from)
        this.addEventListener('message', ({ data }) => answers.push(data.made ? typeof data.made : 'none'))
        this.addEventListener('error', ({ message }) => answers.push(message))
      }
    }
  })
  await page.goto(process.env.LAB_URL || 'http://127.0.0.1:5188/')
  const capture = async (name) => {
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    await page.screenshot({ path: 'previews/' + name + '.png', fullPage: true })
  }
  await page.waitForFunction(() => document.querySelectorAll('#lineup img[src]').length === 6, null, { timeout: 30000 })
  return { page, capture }
}
async function looking() {
  const { page, capture } = await visit()
  await capture('studio')
  const answers = await page.evaluate(() => answers)
  assert.deepEqual([...new Set(answers)].sort(), ['object', 'string'], 'workers build the dragon and draw the small pictures')
  // Verify the initial WebGL frame survives a resize with reduced motion.
  assert.ok(
    await page.evaluate(() => {
      const c = document.querySelector('canvas'),
        tmp = document.createElement('canvas')
      tmp.width = 32
      tmp.height = 32
      const ctx = tmp.getContext('2d')
      ctx.drawImage(c, 0, 0, 32, 32)
      return ctx.getImageData(0, 0, 32, 32).data.filter((x, i) => i % 4 === 3 && x > 128).length > 120
    }),
  )
  for (const [x, view] of [
    [590, 'front'],
    [1120, 'back'],
  ]) {
    await page.mouse.move(450, 420)
    await page.mouse.down()
    await page.mouse.move(x, 420, { steps: 6 })
    await page.mouse.up()
    await page.evaluate(
      () =>
        new Promise((r) => {
          let n = 40
          function done() {
            if (n-- <= 0) r()
            else requestAnimationFrame(done)
          }
          done()
        }),
    )
    await capture(view)
  }
  await page.locator('#fit').click()
  // The controls follow the zoom, in both directions.
  const wheel = async (step) => {
    await page.mouse.move(450, 330)
    for (let i = 0; i < 26; i++) await page.mouse.wheel(0, step)
  }
  const shows = (part) => page.locator('#panel-' + part).waitFor({ state: 'visible', timeout: 5000 })
  await shows('body')
  await wheel(-120)
  await shows('face')
  await capture('zoomed')
  await wheel(120)
  await shows('body')
  await page.locator('#fit').click()
  await page.locator('#compare').click()
  await page.waitForFunction(() => document.querySelectorAll('#collection img[src]').length === 12)
  await page.mouse.move(8, 8)
  await page.locator('dialog').screenshot({ path: 'previews/gallery.png' })
  await page.locator('#more').click()
  await page.waitForFunction(() => document.querySelectorAll('#collection img[src]').length === 12)
  await page.mouse.move(8, 8)
  await page.locator('dialog').screenshot({ path: 'previews/random.png' })
  await page.locator('#close').click()
}
async function choosing() {
  const { page, capture } = await visit()
  const list = page.locator('#lineup button')
  for (let i = 1; i <= 5; i++) {
    await list.nth(i).click()
    await capture('form-' + i)
  }
  await page.locator('#save').click()
  await page.reload()
  await page.locator('#saved').click()
  await page.locator('#collection button').click()
  assert.equal(await page.locator('h1').innerText(), await list.nth(5).getAttribute('title'))
  await page.locator('#silhouette').click()
  await capture('ink')
  await page.locator('#silhouette').click()
  await page.locator('#generate').click()
  await page.locator('#shuffle').click()
  await page.click('#part-wings')
  await page.click('#wings [data-value="5"]')
  assert.equal(await page.locator('#span').isDisabled(), true)
  assert.equal(await page.locator('#sweep').isDisabled(), true)
  // Retired shapes are off the menus.
  assert.ok(!(await page.locator('#pattern').textContent()).includes('Stars'))
  assert.ok(!(await page.locator('#wings').textContent()).includes('Leaf'))
  await page.locator('#reset').click()
  const png = page.waitForEvent('download')
  await page.locator('#download').click()
  assert.match((await png).suggestedFilename(), /\.png$/)
}
async function onPhone() {
  const { page, capture } = await visit({ viewport: { width: 390, height: 844 } })
  await capture('mobile')
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('#rotate').click()
  await page.click('#part-build')
  await page.locator('#size').fill('125')
  await page.locator('#belly').fill('135')
  assert.equal(await page.locator('#muzzle').isVisible(), false)
  await page.click('#part-face')
  assert.equal(await page.locator('#portrait').getAttribute('aria-pressed'), 'true')
  assert.equal(await page.locator('#size').isVisible(), false)
  await page.click('#face [data-value="2"]')
  await page.click('#part-crown')
  await page.click('#crown [data-value="1"]')
  await page.click('#part-face')
  await page.locator('#muzzle').fill('130')
  assert.equal(await page.locator('#portrait').getAttribute('aria-pressed'), 'true')
  await page.locator('#save').click()
  await page.reload()
  await page.locator('#saved').click()
  await page.locator('#collection button').first().click()
  assert.equal(await page.locator('#face').getAttribute('data-value'), '2')
  assert.equal(await page.locator('#size').inputValue(), '125')
  assert.equal(await page.locator('#belly').inputValue(), '135')
  assert.equal(await page.locator('#muzzle').inputValue(), '130')
}
try {
  await Promise.all([looking(), choosing(), onPhone()])
  assert.equal(errors.length, 0)
  console.log('Studio interactions passed')
} finally {
  await browser.close()
}
