import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
// The breeding loop: shelves of mates, goals, lucky clutches and a line that lasts.
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const url = process.env.LAB_URL || 'http://127.0.0.1:5188/'
const errors = []
async function open(options) {
  const page = await browser.newPage({ reducedMotion: 'reduce', ...options })
  page.setDefaultTimeout(25000)
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url)
  await page.waitForFunction(() => document.querySelectorAll('#lineup img[src]').length === 6)
  return page
}
const text = (page, s) => page.locator(s).innerText()
const store = (page, name) => page.evaluate((k) => JSON.parse(localStorage.getItem('dragon-lab:1' + k)), name)
const settled = (page) => page.waitForFunction(() => document.querySelectorAll('#siblings img[src]').length === 6)
async function shelves() {
  const page = await open({ viewport: { width: 1320, height: 852 } })
  const cards = page.locator('#collection button')
  await page.click('#save')
  // Backing out of the choice leaves Studio as it was.
  await page.click('#breed')
  await page.click('#close')
  assert.ok(await page.locator('#studio-controls').isVisible())
  await page.click('#breed')
  assert.equal(await cards.count(), 13)
  assert.ok(await cards.nth(10).isDisabled())
  // Any base breed comes in any element.
  await page.locator('#mate-element button').nth(4).click()
  assert.equal(await cards.count(), 13)
  assert.match(await cards.nth(6).innerText(), /Sunmane\s+Storm/)
  await page.click('[data-shelf=saved]')
  assert.equal(await cards.count(), 1)
  await page.locator('#mate-element button').nth(1).click()
  assert.match(await text(page, '#collection'), /No dragon matches/)
  await page.click('[data-shelf=line]')
  assert.match(await text(page, '#collection'), /gather here/)
  await page.click('[data-shelf=wild]')
  assert.equal(await cards.count(), 6)
  await page.click('[data-shelf=base]')
  await page.locator('#mate-element button').nth(4).click()
  await cards.nth(6).click()
  await settled(page)
  assert.match(await text(page, '#parentB'), /Storm · Sunmane/)
  // Closing the next choice keeps this pair.
  const pair = await store(page, ':line')
  await page.click('#next-gen')
  assert.match(await text(page, '.again'), /Same mate/)
  await page.screenshot({ path: 'previews/mates.png' })
  await page.click('#close')
  assert.deepEqual(await store(page, ':line'), pair)
  const heir = await text(page, 'h1')
  await page.click('#next-gen')
  await page.click('#surprise')
  await settled(page)
  assert.match(await text(page, '#parentA'), new RegExp(heir + ' · Lv 2'))
  assert.equal(await page.locator('#line button').count(), 3)
  assert.equal(await text(page, '#line-level'), 'Lv 2')
  await page.click('#next-gen')
  await page.click('[data-shelf=line]')
  // Two ancestors and the six siblings.
  assert.equal(await cards.count(), 8)
  await page.click('#close')
  // The line outlives the page, and Studio picks do not replace it.
  await page.reload()
  await page.waitForFunction(() => document.querySelectorAll('#siblings img[src], #lineup img[src]').length >= 6)
  if (!(await page.locator('#breeding').isVisible())) await page.click('#combine')
  await settled(page)
  assert.match(await text(page, '#parentA'), new RegExp(heir))
  await page.click('#tab')
  await page.locator('#lineup button').nth(1).click()
  await page.click('#combine')
  assert.match(await text(page, '#parentA'), new RegExp(heir))
  // Starting over saves the line first.
  await page.click('#tab')
  await page.click('#breed')
  await cards.nth(1).click()
  await settled(page)
  assert.match(await text(page, '#parentA'), /Skipper/)
  assert.equal((await store(page, '')).length, 2)
  // An ancestor can lead again from the family tree.
  await page.click('#saved')
  await page.locator('#collection button', { hasText: heir }).click()
  await page.click('#kin')
  await page.locator('.pair button').first().click()
  await page.click('#family-breed')
  assert.match(await text(page, '#dialog-title'), /mate for Ashling/)
}
async function goals() {
  const page = await open({ viewport: { width: 390, height: 844 } })
  // Ask for a dragon the first mix can give, and for a rare one.
  await page.evaluate(() =>
    localStorage.setItem(
      'dragon-lab:1:goals',
      JSON.stringify({
        goals: [
          { kind: 'page', body: 6, element: 3 },
          { kind: 'level', level: 3 },
          { kind: 'rare', mutation: 'Gilded' },
        ],
        done: 0,
        blends: 2,
        luck: 0,
      }),
    ),
  )
  await page.reload()
  await page.click('#combine')
  await settled(page)
  assert.ok(!(await page.locator('#lucky').isVisible()))
  const goal = page.locator('#goals button')
  assert.match(await goal.first().innerText(), /Hatch a Storm Sunmane/)
  await goal.first().click()
  // The mate that helps comes right after the last one, marked.
  assert.match(await page.locator('#collection button').nth(1).innerText(), /Sunmane[\s\S]*Goal: Sunmane/)
  await page.locator('#collection button').nth(1).click()
  await settled(page)
  // Both the page and the level are met by this clutch.
  assert.match(await text(page, '#status'), /2 goals met/)
  assert.ok(await page.locator('#siblings em', { hasText: 'Goal' }).count())
  assert.match(await text(page, '#lucky'), /2/)
  assert.doesNotMatch(await goal.first().innerText(), /Storm Sunmane/)
  await page.click('#lucky')
  await settled(page)
  assert.match(await text(page, '#rare'), /Gilded/)
  assert.doesNotMatch(await goal.nth(2).innerText(), /Gilded/)
  // One spent, one earned.
  assert.equal((await store(page, ':goals')).luck, 2)
  assert.equal((await store(page, ':goals')).done, 3)
  await page.screenshot({ path: 'previews/bloodline-phone.png' })
  await page.click('#next-gen')
  assert.ok(await page.locator('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth))
  await page.click('#close')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
}
try {
  await Promise.all([shelves(), goals()])
  assert.deepEqual(errors, [])
  console.log('Shelves of mates, goals, lucky clutches and a lasting line passed')
} finally {
  await browser.close()
}
