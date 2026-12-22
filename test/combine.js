import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({
    viewport: { width: 1320, height: 852 },
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(process.env.LAB_URL || 'http://127.0.0.1:5188/')
  const click = async (sel) => page.locator(sel).click()
  const wait = async () =>
    page.waitForFunction(() => document.querySelectorAll('#siblings img[src]').length === 6)
  const capture = async (name) => {
    await wait()
    await page.screenshot({ path: 'previews/' + name + '.png', fullPage: true })
  }
  await page.waitForFunction(() => document.querySelectorAll('#lineup img[src]').length === 6)
  await click('#combine')
  await capture('combine')
  const genes = () => page.locator('#source div:not(:last-child)').allTextContents()
  const initial = await genes()
  for (let i = 0; i < 5; i++) {
    await page.locator('#catalysts button').nth(i).click()
    await wait()
    assert.deepEqual(await genes(), initial)
    await page.locator('#viewer').screenshot({ path: 'previews/element-' + i + '.png' })
  }
  await click('#siblings button:nth-child(2)')
  assert.notDeepEqual(await genes(), initial)
  // Assign a parent per trait, let one go again, then take everything from B.
  const donors = () =>
    page.locator('#source .source').evaluateAll((list) => list.map((b) => b.dataset.side).join(''))
  const mixed = await donors()
  for (const side of ['A', 'B']) {
    await click(`[data-gene=wings][data-side=${side}]`)
    await wait()
    assert.equal((await donors())[4], side)
    for (let i = 1; i <= 6; i++) {
      await click(`#siblings button:nth-child(${i})`)
      assert.equal((await donors())[4], side)
    }
    await click('#siblings button:nth-child(2)')
  }
  await click('[data-gene=wings][data-side=B]')
  assert.equal(await donors(), mixed)
  await click('#pick-B')
  assert.equal(await donors(), 'BBBBBBBB')
  await capture('assigned')
  await click('#pick-mix')
  assert.equal(await donors(), mixed)
  await click('#parentB')
  await click('#collection button:nth-child(2)')
  await wait()
  const parent = await page.locator('h1').innerText()
  await click('#next-gen')
  await click('#collection .again')
  await wait()
  assert.ok((await page.locator('#parentA strong').innerText()).includes(parent))
  assert.equal(await page.locator('#gen').innerText(), 'Generation 2')
  await page.setViewportSize({ width: 390, height: 844 })
  await capture('combine-phone')
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
  await click('#reroll')
  await wait()
  const current = await page.locator('h1').innerText()
  await click('#save')
  await click('#edit')
  assert.equal(await page.locator('h1').innerText(), current)
  await page.reload()
  await click('#saved')
  await click('#collection button')
  assert.equal(await page.locator('h1').innerText(), current)
  assert.match(await page.locator('#code').innerText(), /GEN 2/)
  await click('#breed')
  await click('#collection .again')
  await wait()
  assert.equal(await page.locator('#gen').innerText(), 'Generation 3')
  await click('#tab')
  await page.setViewportSize({ width: 1320, height: 852 })
  await page.goto((process.env.LAB_URL || 'http://127.0.0.1:5188/') + '#combine')
  await page.reload()
  await wait()
  // The line resumes, and an empty browser starts from Ashling.
  assert.equal(await page.locator('#gen').innerText(), 'Generation 3')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await wait()
  assert.equal(await page.locator('#gen').innerText(), 'Generation 1')
  assert.match(await page.locator('#subtitle').innerText(), /Ember tail/)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('#catalysts button').nth(3).click()
  await wait()
  await page.locator('#rotate').click()
  await page.locator('#viewer').screenshot({ path: 'previews/live.png' })
  assert.deepEqual(errors, [])
  console.log(
    'Parent choice, element comparisons, siblings, multi-generation save and mobile layout passed.',
  )
} finally {
  await browser.close()
}
