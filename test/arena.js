import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
// Two dragons are chosen, fight on their own, and the winner is shown. On a computer, on a
// phone, and as a series of pictures where nothing may move.
const brief = !!process.env.EVERYDAY
const url = process.env.LAB_URL || 'http://127.0.0.1:5188/'
await mkdir('previews', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: process.platform === 'darwin' ? ['--use-angle=metal', '--ignore-gpu-blocklist'] : ['--enable-unsafe-swiftshader'] })
async function visit(options, hash = '') {
  const page = await browser.newPage(options)
  page.setDefaultTimeout(40000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.stack ?? String(e)))
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.text().slice(0, 600)))
  // Count what is held by graphics, to see that a closed arena lets go of it.
  await page.addInitScript(() => {
    window.held = 0
    const { getContext } = HTMLCanvasElement.prototype
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      const known = this.known,
        gl = getContext.call(this, kind, ...rest)
      if (gl && kind.startsWith('webgl') && !known) {
        this.known = true
        window.held++
        this.addEventListener('webglcontextlost', () => window.held--)
      }
      return gl
    }
  })
  await page.goto(url + hash)
  const phase = (name) => page.waitForSelector(`#arena[data-phase=${name}]`)
  return { page, errors, phase, text: (s) => page.locator(s).innerText() }
}
const dragons = (page) => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => !k.startsWith('dragon-lab:1:detail'))))
const time = (page) => page.evaluate(() => Number(document.querySelector('.arena-stage').dataset.time))

async function computer() {
  const { page, errors, phase, text } = await visit({ viewport: { width: 1320, height: 852 } })
  await page.waitForSelector('#stage[data-gesture][aria-busy=false]')
  const before = await dragons(page),
    name = await text('h1'),
    held = await page.evaluate(() => window.held)
  await page.click('#arena-open')
  await phase('choose')
  assert.equal(await text('.corner.left h3'), name, 'the dragon on show comes along')
  assert.equal(await page.locator('#arena select').count(), 0)
  // Another opponent, two levels up.
  await page.locator('.arena-list button').nth(8).click()
  assert.equal(await text('.corner.right h3'), 'Caldera')
  for (let i = 0; i < 2; i++) await page.click('.corner.right [data-by="1"]')
  assert.match(await text('.corner.right output'), /3/)
  // The other corner can change as well.
  await page.click('.corner.left .corner-pick')
  await page.locator('.arena-list button').nth(4).click()
  assert.equal(await text('.corner.left h3'), 'Starcoil')
  assert.equal(await page.locator('.corner-moves li').count(), 4)
  assert.ok((await text('.arena-odds')).length > 5)
  await page.waitForFunction(() => [...document.querySelectorAll('.corner img')].every((i) => i.complete && i.naturalWidth && i.style.visibility !== 'hidden'))
  await page.screenshot({ path: 'previews/arena-choose.png' })
  await page.click('.arena-fight')
  await phase('fight')
  const busy = await page.evaluate(() => window.held)
  await page.waitForSelector('.words .name')
  // Skipping passes the entrances first and then goes to the end.
  await page.click('.arena-skip')
  await page.waitForSelector('.words .move')
  assert.equal(await page.locator('.words .move svg.lucide-swords').count(), 1, 'swords before an attack')
  const early = await time(page)
  await page.waitForFunction((t) => Number(document.querySelector('.arena-stage').dataset.time) > t + 2.4, early)
  await page.screenshot({ path: 'previews/arena-fight.png' })
  const meters = await page.locator('.health').evaluateAll((all) => all.map((m) => Number(m.getAttribute('aria-valuenow'))))
  assert.ok(meters.every((n) => n > 0 && n <= 100), String(meters))
  assert.ok((await page.locator('.life').first().boundingBox()).width > 200, 'health bars are wide enough to read')
  // Then to the loser, who turns into its card, and from there to the winner.
  await page.click('.arena-skip')
  await page.waitForSelector('.arena-stage[data-card=true]')
  assert.equal(await page.getAttribute('#arena', 'data-phase'), 'fight')
  const [turned, shown] = await page.evaluate(() => [document.querySelector('.arena-stage').dataset.face, Number(document.querySelector('.arena-stage').dataset.time)])
  assert.equal(turned, 'true', 'its own card, not only the back of one')
  await page.waitForFunction((t) => Number(document.querySelector('.arena-stage').dataset.time) > t + 1.9, shown)
  await page.screenshot({ path: 'previews/arena-card.png' })
  await page.click('.arena-skip')
  await phase('over')
  const winner = await page.evaluate(() => Number(document.querySelector('#arena').dataset.winner))
  assert.match(await text('.arena-news'), new RegExp(['Starcoil', 'Caldera'][winner] + ' wins! ' + ['Starcoil', 'Caldera'][1 - winner] + ' turned into its card'))
  const left = await page.locator('.health').evaluateAll((all) => all.map((m) => Number(m.getAttribute('aria-valuenow'))))
  assert.equal(left[1 - winner], 0)
  assert.ok(left[winner] > 0)
  assert.equal(await page.getAttribute('.arena-stage', 'data-card'), 'false', 'the last picture belongs to the winner')
  await page.waitForTimeout(700)
  await page.screenshot({ path: 'previews/arena-winner.png' })
  // Again, straight to the fight.
  await page.click('.again')
  await phase('fight')
  await page.waitForSelector('.words .move')
  await page.click('.arena-skip')
  await page.click('.arena-skip')
  await phase('over')
  await page.click('.others')
  await phase('choose')
  assert.equal(await text('.corner.left h3'), 'Starcoil', 'the pair is still there')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('#arena'))
  assert.equal(await text('h1'), name)
  assert.deepEqual(await dragons(page), before, 'a fight changes no dragon')
  await page.waitForFunction((n) => window.held < n, busy)
  // Only the studio's own painter of cards may be new, which it keeps for the next card.
  assert.ok((await page.evaluate(() => window.held)) <= held + 1)
  // The studio goes on where it was.
  await page.waitForSelector('#stage[aria-busy=false] canvas')
  assert.deepEqual(errors, [])
  await page.close()
}
async function phone() {
  const { page, errors, phase, text } = await visit({ viewport: { width: 350, height: 640 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, '#arena')
  await phase('choose')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0)
  // Large enough for a small finger, and not cut off by the edge.
  for (const s of ['.arena-fight', '.arena-close', '.arena-surprise', '.corner.right [data-by="1"]', '.corner.left .corner-pick', '.arena-list button']) {
    const box = await page.locator(s).first().boundingBox()
    assert.ok(box.width >= 40 && box.height >= 40 && box.x >= 0 && box.x + box.width <= 350, `${s} ${JSON.stringify(box)}`)
  }
  await page.tap('.arena-surprise')
  await page.tap('.arena-fight')
  await phase('fight')
  await page.waitForSelector('.words .name')
  await page.tap('.arena-skip')
  await page.waitForSelector('.words .move')
  await page.screenshot({ path: 'previews/arena-phone.png' })
  // Leaving in the middle of a fight goes back to the choice, and from there to the studio.
  await page.tap('.arena-close')
  await phase('choose')
  assert.ok(await text('.corner.left h3'))
  await page.tap('.arena-close')
  await page.waitForFunction(() => !document.querySelector('#arena'))
  assert.deepEqual(errors, [])
  await page.close()
}
async function calm() {
  const { page, errors, phase } = await visit({ viewport: { width: 900, height: 700 }, reducedMotion: 'reduce' })
  await page.waitForSelector('#stage[data-gesture][aria-busy=false]')
  await page.click('#arena-open')
  await phase('choose')
  await page.click('.arena-fight')
  await phase('fight')
  // One picture stands for two seconds.
  const seen = await page.evaluate(async () => {
    const stage = document.querySelector('.arena-stage'),
      list = [],
      from = performance.now()
    while (performance.now() - from < 3400) {
      if (list.at(-1) !== stage.dataset.time) list.push(stage.dataset.time)
      await new Promise(requestAnimationFrame)
    }
    return list
  })
  assert.ok(seen.length >= 2 && seen.length <= 4, `pictures: ${seen}`)
  // Two or three times, depending on whether the entrances are over by now.
  for (let i = 0; i < 3 && (await page.getAttribute('#arena', 'data-phase')) !== 'over'; i++) {
    await page.click('.arena-skip')
    await page.waitForTimeout(300)
  }
  await phase('over')
  await page.screenshot({ path: 'previews/arena-calm.png' })
  await page.click('.done')
  await page.waitForFunction(() => !document.querySelector('#arena'))
  assert.deepEqual(errors, [])
  await page.close()
}
try {
  await Promise.all([computer(), ...(brief ? [] : [phone(), calm()])])
  console.log('Arena passed')
} finally {
  await browser.close()
}
