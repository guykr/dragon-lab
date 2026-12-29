import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
// Photo mode: poses, frames, backgrounds and the exported file.
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const url = process.env.LAB_URL || 'http://127.0.0.1:5188/'
const errors = []
async function open(options, level) {
  const page = await browser.newPage({ reducedMotion: 'reduce', ...options })
  page.setDefaultTimeout(60000)
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url)
  await page.waitForFunction(() => document.querySelectorAll('#lineup img[src]').length === 6)
  if (level) await page.fill('#age', String(level))
  await page.waitForFunction(() => document.querySelector('#stage').getAttribute('aria-busy') === 'false')
  return page
}
const pick = (page, id, value) => page.click(`#${id} [data-value=${value}]`)
const drawn = (page) =>
  page.waitForFunction(() => [...document.querySelectorAll('#pose-list img')].every((i) => i.src))
async function save(page, button = '#shoot') {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click(button)])
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) }
}
// Size, corner opacity, and how much of the edge the dragon touches.
const inspect = (page, bytes) =>
  page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob())
    const c = new OffscreenCanvas(image.width, image.height).getContext('2d')
    c.drawImage(image, 0, 0)
    const { data: px } = c.getImageData(0, 0, image.width, image.height)
    const alpha = (x, y) => px[4 * (x + y * image.width) + 3]
    let edge = 0,
      solid = 0
    for (let x = 0; x < image.width; x++) edge += +(alpha(x, 0) > 40) + +(alpha(x, image.height - 1) > 40)
    for (let y = 0; y < image.height; y++) edge += +(alpha(0, y) > 40) + +(alpha(image.width - 1, y) > 40)
    for (let i = 3; i < px.length; i += 4) solid += +(px[i] > 250)
    return { size: [image.width, image.height], corner: alpha(3, 3), edge, solid: solid / (px.length / 4) }
  }, bytes.toString('base64'))

async function desktop() {
  const page = await open({ viewport: { width: 1320, height: 852 } }, 8)
  await page.click('#photo')
  await drawn(page)
  assert.equal(await page.locator('#pose-list button:visible').count(), 12)
  // Close-ups fill the frame with the head, and going back frames the body again.
  await pick(page, 'pose-kinds', 'face')
  assert.equal(await page.locator('#pose-list button:visible').count(), 5)
  assert.equal(await page.locator('#pose-list [data-value=gaze]').getAttribute('aria-pressed'), 'true')
  await pick(page, 'scenes', 'none')
  await pick(page, 'pose-list', 'peer')
  const near = await inspect(page, (await save(page)).bytes)
  assert.ok(near.edge > 300 && near.solid > 0.3, `close-up fills the frame: ${near.edge} ${near.solid}`)
  await pick(page, 'scenes', 'stage')
  await pick(page, 'pose-kinds', 'body')
  assert.ok(await page.locator('#pose-list [data-value=roar]').isVisible())
  assert.equal(await page.locator('#studio-controls').isVisible(), false)
  // The viewer and both panels keep their height beside each other.
  const [a, b] = await page.evaluate(() =>
    ['#photo-controls', '#viewer'].map((s) => document.querySelector(s).getBoundingClientRect().top),
  )
  assert.equal(a, b)
  // Turn the dragon. The angle survives every other choice.
  await pick(page, 'scenes', 'none')
  await pick(page, 'pose-list', 'display')
  const front = await save(page)
  const box = await page.locator('#stage').boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 330, box.y + box.height / 2, { steps: 5 })
  await page.mouse.up()
  await page.waitForTimeout(700)
  await pick(page, 'shapes', 'portrait')
  await pick(page, 'shapes', 'square')
  const turned = await save(page)
  assert.notDeepEqual(turned.bytes, front.bytes)
  for (const shot of [front, turned]) assert.equal((await inspect(page, shot.bytes)).edge, 0)
  await page.screenshot({ path: 'previews/photo-turned.png' })
  await pick(page, 'pose-list', 'roar')
  const cut = await save(page)
  assert.match(cut.name, /-Roar\.png$/)
  const clear = await inspect(page, cut.bytes)
  assert.deepEqual(clear.size, [2048, 2048])
  assert.equal(clear.corner, 0)
  assert.equal(clear.edge, 0, 'the whole dragon fits the frame')
  assert.ok(clear.solid > 0.12, 'the dragon fills the frame: ' + clear.solid)
  // A click on another setting waits for the picture.
  await pick(page, 'scenes', 'color')
  await pick(page, 'shapes', 'wide')
  const busy = page.waitForEvent('download')
  await page.evaluate(() => {
    document.querySelector('#shoot').click()
    document.querySelector('#scenes [data-value=none]').click()
  })
  const wide = await inspect(page, await readFile(await (await busy).path()))
  assert.deepEqual(wide.size, [2560, 1440])
  assert.equal(wide.corner, 255)
  await page.screenshot({ path: 'previews/photo.png' })
  // The header button exports the same picture.
  await pick(page, 'shapes', 'portrait')
  assert.deepEqual((await inspect(page, (await save(page, '#download')).bytes)).size, [1640, 2050])
  // Leaving restores the viewer.
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#studio-controls').isVisible())
  assert.equal(await page.locator('.board, .mask, .veil').count(), 0)
  assert.equal(await page.locator('#download').isDisabled(), false)
  assert.equal(await page.locator('#fidelity').getAttribute('aria-pressed'), 'false')
  await page.waitForFunction(() => {
    const c = document.querySelector('#stage canvas'),
      ratio = Math.min(2, Math.max(1.35, devicePixelRatio))
    return Math.abs(c.width - ratio * c.clientWidth) < 2 && Math.abs(c.height - ratio * c.clientHeight) < 2
  })
  // Choosing another dragon also leaves.
  await page.click('#photo')
  await page.click('#tab')
  assert.equal(await page.locator('#poses').isVisible(), false)
  console.log('PASS desktop')
}
async function hatchling() {
  const page = await open({ viewport: { width: 1320, height: 852 } })
  await page.click('#photo')
  await drawn(page)
  assert.ok(await page.locator('#pose-list [data-value=cheer]').isVisible())
  assert.equal(await page.locator('#pose-list [data-value=roar]').count(), 0)
  await page.click('#photo-done')
  // Photo opens from Combine and returns there.
  await page.click('#combine')
  await page.waitForFunction(() => document.querySelectorAll('#siblings img[src]').length === 6)
  await page.click('#photo')
  await drawn(page)
  await page.screenshot({ path: 'previews/photo-combine.png' })
  await page.click('#photo-done')
  assert.ok(await page.locator('#brood').isVisible())
  assert.ok(await page.locator('#breeding').isVisible())
  console.log('PASS hatchling')
}
async function link() {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url + '#photo')
  // On a development server the page loads in two steps, so its menus come a little later.
  await page.waitForSelector('#scenes [data-value=none]', { state: 'attached' })
  // Quick fingers change the picture before the first dragon is there.
  await page.evaluate(() => {
    if (document.querySelector('#photo-controls').hidden) document.querySelector('#photo').click()
    for (const value of ['none', 'stage']) document.querySelector(`#scenes [data-value=${value}]`).click()
  })
  await drawn(page)
  await page.waitForFunction(() => document.querySelectorAll('#pose-list img').length === 17)
  await page.click('#photo-done')
  await page.evaluate(() => (location.hash = 'photo'))
  await page.waitForSelector('#poses', { state: 'visible' })
  console.log('PASS link')
}
async function phone(width, height = 780) {
  const page = await open({ viewport: { width, height }, isMobile: true, hasTouch: true }, 5)
  await page.screenshot({ path: `previews/photo-studio-${width}-${height}.png` })
  await page.click('#photo')
  await drawn(page)
  await pick(page, 'shapes', 'story')
  await page.screenshot({ path: `previews/photo-${width}-${height}.png` })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
  const frame = await page.locator('.mask').boundingBox()
  assert.ok(Math.abs(frame.x + frame.width / 2 - width / 2) < 1, 'the frame is centered')
  const done = await page.locator('#photo-done').boundingBox()
  assert.ok(done.y + done.height <= height, 'every control fits the screen')
  assert.deepEqual((await inspect(page, (await save(page)).bytes)).size, [1440, 2560])
  console.log('PASS phone', width, height)
}
await Promise.all([desktop(), hatchling(), link(), phone(390), phone(320), phone(322, 586), phone(411, 748)])
assert.deepEqual(errors, [])
await browser.close()
console.log('PASS photo')
