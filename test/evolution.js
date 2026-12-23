import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({
    viewport: { width: 1320, height: 852 },
    reducedMotion: 'reduce',
  })
  // A clutch of high levels takes long to draw when other suites share the machine.
  page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', (e) => {
    console.log(e)
    errors.push(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      console.log(m.text())
      errors.push(m.text())
    }
  })
  const click = (sel) => page.locator(sel).click()
  const wait = async (sel, count) =>
    page.waitForFunction(
      ([sel, count]) => document.querySelectorAll(sel + ' img[src]').length === count,
      [sel, count],
    )
  const capture = async (name, sel) => {
    await page.mouse.move(1, 1)
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    await page.locator(sel).screenshot({ path: 'previews/' + name + '.png' })
  }
  await page.goto((process.env.LAB_URL || 'http://127.0.0.1:5188/') + '#atlas')
  await wait('#collection', 10)
  await capture('atlas', 'dialog')
  for (let i = 0; i < 10; i++) {
    if (i) await click('#atlas')
    await page.locator('#collection button').nth(i).click()
    assert.equal(await page.locator('#body').getAttribute('data-value'), String(i < 3 ? i + 10 : i))
    assert.equal(await page.locator('#level').innerText(), 'Level 1')
    await capture('species-' + i, '#viewer')
    if (i === 0) {
      await click('#growth')
      await wait('#portraits', 4)
      await capture('growth', 'dialog')
      await click('#close')
    }
  }
  await click('#atlas')
  await page.locator('#collection button').first().click()
  await click('#combine')
  for (let i = 2; i <= 6; i++) {
    if (i > 2) {
      await click('#next-gen')
      await click('#collection .again')
    }
    await wait('#siblings', 6)
    assert.equal(await page.locator('#level').innerText(), 'Level ' + i)
    assert.ok(await page.locator('#scale').isVisible())
    if (i < 4) assert.equal(await page.locator('.mutant').count(), 0)
    await capture('level-' + i, '#viewer')
  }
  await click('#siblings .mutant')
  assert.match(await page.locator('#rare').innerText(), /Twin tails/)
  await capture('mutation', 'body')
  await click('#save')
  // The same founders also exercise the other rare meshes in later clutches.
  await page.evaluate(() => localStorage.removeItem('dragon-lab:1:line'))
  await page.reload()
  if (!(await page.locator('#breeding').isVisible())) await click('#combine')
  for (let i = 0; i < 3; i++) {
    await click('#next-gen')
    await click('#collection .again')
  }
  for (let i = 1; i <= 4; i++) {
    await click('#reroll')
    if (i < 3) continue
    await wait('#siblings', 6)
    // Rare coats can turn up in the same clutch.
    const shape = i === 3 ? 'Solar halo' : 'Seraph wings'
    await click(`#siblings .mutant[aria-label*="${shape}"]`)
    assert.equal(await page.locator('#rare').innerText(), '✦ ' + shape)
    await capture(i === 3 ? 'halo' : 'seraph', '#viewer')
  }
  await page.reload()
  await click('#saved')
  await click('#collection button')
  assert.match(await page.locator('#rare').innerText(), /Twin tails/)
  assert.equal(await page.locator('#level').innerText(), 'Level 6')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('#growth')
  await wait('#portraits', 4)
  await capture('growth-phone', 'dialog')
  await click('#close')
  await click('#atlas')
  await wait('#collection', 10)
  assert.ok(await page.locator('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth))
  await capture('atlas-phone', 'dialog')
  await click('#collection button:last-child')
  await click('#combine')
  await wait('#siblings', 6)
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  console.log('Atlas, ten species, growth through level 6, rare mutation, reload and mobile passed')
} finally {
  await browser.close()
}
