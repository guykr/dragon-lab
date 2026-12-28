import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
// Dragon cards: exporting one, and getting the same dragon back from its picture.
const url = process.env.LAB_URL || 'http://127.0.0.1:5188/'
// Before a commit only the way out and back matters, see test/run.js.
const brief = !!process.env.EVERYDAY
// The camera has a run of its own: node test/card.js --camera
const lens = process.argv.includes('--camera')
const flags = ['--enable-unsafe-swiftshader']
const browser = await chromium.launch({ channel: 'chrome', args: flags })
const errors = []
async function open(options = {}, hash = '', from = browser) {
  const page = await from.newPage({ viewport: { width: 1320, height: 852 }, reducedMotion: 'reduce', ...options })
  page.setDefaultTimeout(60000)
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url + hash)
  await page.waitForFunction(() => document.querySelectorAll('#lineup img[src]').length === 6)
  return page
}
const painted = (page) => page.waitForFunction(() => document.querySelector('#card-save').textContent === 'Download card' && document.querySelector('#card-leaf.up .front'))
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('dragon-lab:1') || '[]'))
const title = (page) => page.locator('h1').innerText()
async function exported(page) {
  await painted(page)
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#card-save')])
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) }
}
// Shrink, turn, blur and recompress a card, the way chats and cameras do.
const worn = (page, bytes, look) =>
  page.evaluate(
    async ([data, { width, quality, turn = 0, room = 1, shade = 0, blur = 0, grain = 0 }]) => {
      const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob())
      const w = width,
        h = (width * image.height) / image.width,
        canvas = document.createElement('canvas'),
        ctx = canvas.getContext('2d')
      canvas.width = w * room
      canvas.height = h * room
      ctx.fillStyle = '#7c5d43'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.translate(canvas.width / 2, canvas.height / 2)
      ctx.rotate(turn)
      ctx.filter = blur ? `blur(${blur}px)` : 'none'
      ctx.drawImage(image, -w / 2, -h / 2, w, h)
      ctx.filter = 'none'
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      const g = ctx.createLinearGradient(0, 0, canvas.width, canvas.height)
      g.addColorStop(0, '#0000')
      g.addColorStop(1, `rgba(0,0,0,${shade})`)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      if (grain) {
        const px = ctx.getImageData(0, 0, canvas.width, canvas.height)
        for (let i = 0; i < px.data.length; i++) if (i % 4 < 3) px.data[i] += grain * (Math.random() - 0.5)
        ctx.putImageData(px, 0, 0)
      }
      return canvas.toDataURL('image/jpeg', quality).split(',')[1]
    },
    [bytes.toString('base64'), look],
  ).then((s) => Buffer.from(s, 'base64'))
const feed = (page, buffer, name = 'card.jpg', mimeType = 'image/jpeg', input = '#card-file') =>
  page.setInputFiles(input, { name, mimeType, buffer })
const closed = (page) => page.waitForFunction(() => !document.querySelector('dialog').open)
const note = (page, text) => page.waitForFunction((t) => document.querySelector('#card-note').textContent.includes(t), text)

// An edited, renamed dragon at a level of the slider makes the round trip.
const page = await open()
await page.fill('#age', '5')
await page.click('#part-face')
await page.fill('#muzzle', '131')
await page.fill('#iris', '-77')
await page.click('#save')
await page.click('#edit-name')
await page.fill('#rename', 'Old Smoke 龍')
await page.press('#rename', 'Enter')
const [dragon] = await saved(page)
assert.equal(dragon.generation, 4)
assert.equal(dragon.muzzle, 131)
await page.click('#card')
const card = await exported(page)
assert.equal(card.name, 'Old Smoke 龍-card.png')
await page.screenshot({ path: 'previews/card-window.png' })
await writeFile('previews/card.png', card.bytes)
assert.deepEqual([card.bytes.readUInt32BE(16), card.bytes.readUInt32BE(20)], [1500, 2100])
assert.equal(card.bytes.toString('latin1', 37, 41), 'pHYs')
assert.equal(card.bytes.readUInt32BE(41), 23622)

async function roundTrip() {
  const guest = await open({}, '#card')
  // Back in an empty browser: the file itself, and worn copies of it.
  const looks = {
    original: undefined,
    small: { width: 600, quality: 0.6 },
    tiny: { width: 430, quality: 0.5 },
    photo: { width: 900, quality: 0.7, turn: 0.21, room: 1.6, shade: 0.55, blur: 1, grain: 30 },
    sideways: { width: 1000, quality: 0.8, turn: Math.PI / 2 + 0.05, room: 1.5, shade: 0.3 },
  }
  for (const [name, look] of Object.entries(looks)) {
    if (brief && !['original', 'photo'].includes(name)) continue
    const bytes = look ? await worn(guest, card.bytes, look) : card.bytes
    if (look) await writeFile(`previews/card-${name}.jpg`, bytes)
    if (!(await guest.locator('dialog').isVisible())) await guest.click('#card')
    await feed(guest, bytes)
    await closed(guest)
    assert.equal(await title(guest), 'Old Smoke 龍', name)
    assert.match(await guest.locator('#status').innerText(), /came out of the card/)
    assert.deepEqual(await saved(guest), [], 'a card is shown, not saved')
    await guest.click('#save')
    assert.deepEqual(await saved(guest), [dragon], name)
    await guest.click('#save')
    // Another dragon takes the stage before the next copy.
    await guest.click('#lineup button >> nth=2')
  }
  // The Saved window and a dropped file accept a card as well.
  await guest.click('#saved')
  await feed(guest, card.bytes, 'card.png', 'image/png', '#backup-file')
  await closed(guest)
  assert.equal(await title(guest), 'Old Smoke 龍')
  await guest.click('#lineup button >> nth=2')
  await guest.evaluate((data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
      files = new DataTransfer()
    files.items.add(new File([bytes], 'card.png', { type: 'image/png' }))
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: files, bubbles: true, cancelable: true }))
  }, card.bytes.toString('base64'))
  await guest.waitForFunction(() => document.querySelector('h1').textContent === 'Old Smoke 龍')
  // A copied picture comes back with the button and with the keyboard.
  await guest.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  const copy = (type, data) =>
    guest.evaluate(
      async ([type, data]) => {
        const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
        await navigator.clipboard.write([new ClipboardItem({ [type]: new Blob([bytes], { type }) })])
      },
      [type, data.toString('base64')],
    )
  const ways = { button: () => guest.click('#card-paste'), keyboard: () => guest.keyboard.press('ControlOrMeta+V') }
  for (const [name, paste] of Object.entries(ways)) {
    await guest.click('#lineup button >> nth=2')
    await guest.click('#card')
    await copy('text/plain', Buffer.from('no card'))
    await paste()
    await note(guest, 'no picture to paste')
    await copy('image/png', card.bytes)
    await paste()
    await closed(guest)
    assert.equal(await title(guest), 'Old Smoke 龍', name)
  }
  console.log('PASS round trip')
}
async function refusals() {
  const guest = await open({}, '#card')
  await painted(guest)
  await feed(guest, Buffer.from('not a picture'), 'cat.png', 'image/png')
  await note(guest, 'not a picture')
  await feed(guest, await guest.screenshot({ clip: { x: 0, y: 0, width: 600, height: 300 } }), 'page.png', 'image/png')
  await note(guest, 'can’t find a dragon card')
  // Scratch out so many teeth that it cannot be mended.
  const scratched = await guest.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob())
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d')
    canvas.width = 1500
    canvas.height = 2100
    ctx.drawImage(image, 0, 0)
    ctx.fillStyle = '#fff'
    ctx.fillRect(1380, 200, 120, 1700)
    ctx.fillRect(300, 1980, 1000, 120)
    return canvas.toDataURL('image/png').split(',')[1]
  }, card.bytes.toString('base64'))
  await feed(guest, Buffer.from(scratched, 'base64'))
  await note(guest, 'can’t read it')
  assert.ok(await guest.locator('dialog').isVisible())
  // Without a window open, the message appears on the page.
  await guest.click('#close')
  await guest.click('#saved')
  await feed(guest, Buffer.from('junk'), 'junk.png', 'image/png', '#backup-file')
  await guest.waitForFunction(() => document.querySelector('dialog #status')?.textContent.includes('not a picture'))
  console.log('PASS refusals')
}
async function poses() {
  const guest = await open()
  await guest.click('#card')
  await painted(guest)
  const before = await exported(guest)
  await guest.click('#card-poses [data-value=curious]')
  await guest.click('#card-poses [data-value=gaze]')
  const after = await exported(guest)
  assert.notDeepEqual(before.bytes, after.bytes)
  await guest.waitForFunction(() => [...document.querySelectorAll('#card-poses img')].every((i) => i.src))
  const squashed = await guest.$$eval('#card-poses button', (all) => all.filter((b) => b.getBoundingClientRect().height < 80).map((b) => b.innerText))
  assert.deepEqual(squashed, [], 'a pose keeps its full button when the list has to scroll')
  await guest.screenshot({ path: 'previews/card-close.png' })
  // The same dragon in the same pose is the same card.
  await guest.click('#card-poses [data-value=portrait]')
  assert.deepEqual((await exported(guest)).bytes, before.bytes)
  // Leaving early does no harm, and Combine makes cards of its siblings.
  await guest.click('#card-poses [data-value=stalk]')
  await guest.keyboard.press('Escape')
  await closed(guest)
  await guest.click('#combine')
  await guest.waitForFunction(() => document.querySelectorAll('#siblings img[src]').length === 6)
  const child = await title(guest)
  await guest.click('#card')
  assert.equal((await exported(guest)).name, child + '-card.png')
  await feed(guest, card.bytes)
  await closed(guest)
  assert.ok(await guest.locator('#studio-controls').isVisible())
  assert.equal(await title(guest), 'Old Smoke 龍')
  console.log('PASS poses')
}
// The card waits face down, and only turns over when it is finished.
async function reveal() {
  const guest = await open({ reducedMotion: 'no-preference' })
  const leaf = guest.locator('#card-leaf')
  // Notes every state in which the picture side can be seen.
  await guest.evaluate(() => {
    window.seen = []
    const leaf = document.querySelector('#card-leaf')
    const look = () => {
      if (leaf.checkVisibility() && new DOMMatrix(getComputedStyle(leaf).transform).m11 > 0) window.seen.push(leaf.querySelector('.front')?.width ?? 0)
      requestAnimationFrame(look)
    }
    look()
  })
  const rest = () => guest.waitForFunction(() => getComputedStyle(document.querySelector('#card-leaf')).transform === 'none')
  // Looks right after the click, before a card could be ready.
  const facing = (selector) =>
    guest.evaluate((s) => {
      document.querySelector(s).click()
      const leaf = document.querySelector('#card-leaf')
      return [leaf.getAttribute('aria-label'), leaf.querySelectorAll('.front').length]
    }, selector)
  assert.deepEqual(await facing('#card'), ['A card, face down', 0])
  await painted(guest)
  await rest()
  assert.match(await leaf.getAttribute('aria-label'), /^Card of /)
  // Another pose, and a change of mind on the way: one new card comes up.
  await guest.evaluate(() => (window.old = document.querySelector('#card-leaf .front')))
  await facing('#card-poses [data-value=curious]')
  assert.equal((await facing('#card-poses [data-value=gaze]'))[0], 'A card, face down')
  await painted(guest)
  await rest()
  assert.ok(await guest.evaluate(() => !window.old.isConnected && document.querySelectorAll('#card-leaf canvas').length === 2))
  const seen = await guest.evaluate(() => window.seen)
  assert.ok(seen.length && seen.every((width) => width === 1500), 'never an empty card: ' + [...new Set(seen)])
  // Closing in the middle leaves the next visit face down.
  await guest.keyboard.press('Escape')
  // The card is cleared away a moment after the window has closed.
  await guest.waitForFunction(() => document.querySelector('#card-room').hidden)
  assert.deepEqual(await facing('#card'), ['A card, face down', 0])
  console.log('PASS reveal')
}
async function phone(width, height) {
  const guest = await open({ viewport: { width, height }, isMobile: true, hasTouch: true })
  await guest.screenshot({ path: `previews/card-studio-${width}.png` })
  await guest.click('#card')
  await painted(guest)
  await guest.waitForFunction(() => [...document.querySelectorAll('#card-poses img')].every((i) => i.src))
  await guest.screenshot({ path: `previews/card-${width}-${height}.png` })
  assert.ok(await guest.locator('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth))
  for (const id of ['card-save', 'card-open', 'card-paste', 'card-camera']) {
    const box = await guest.locator('#' + id).boundingBox()
    assert.ok(box.height >= 44 && box.y + box.height <= height, id + ' fits the screen')
  }
  await feed(guest, card.bytes)
  await closed(guest)
  assert.equal(await title(guest), 'Old Smoke 龍')
  console.log('PASS phone', width)
}
// A camera that looks at the card, and one that nobody allowed.
async function camera() {
  const folder = await mkdtemp(join(tmpdir(), 'cards-')),
    film = join(folder, 'card.mjpeg')
  const frame = await page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob())
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d')
    canvas.width = 720
    canvas.height = 1280
    ctx.fillStyle = '#8a8078'
    ctx.fillRect(0, 0, 720, 1280)
    ctx.translate(360, 640)
    ctx.rotate(-0.06)
    ctx.drawImage(image, -310, -434, 620, 868)
    return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]
  }, card.bytes.toString('base64'))
  await writeFile(film, Buffer.concat(Array(12).fill(Buffer.from(frame, 'base64'))))
  const eye = await chromium.launch({
    channel: 'chrome',
    args: [...flags, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=' + film],
  })
  try {
    const guest = await open({}, '#card', eye)
    await painted(guest)
    await guest.click('#card-camera')
    await closed(guest)
    assert.equal(await title(guest), 'Old Smoke 龍')
    assert.equal(await guest.evaluate(() => document.querySelector('#card-video').srcObject), null)
  } finally {
    await eye.close()
    await rm(folder, { recursive: true })
  }
  const guest = await open({}, '#card')
  await painted(guest)
  await guest.click('#card-camera')
  await note(guest, 'picture instead')
  assert.ok(await guest.locator('#card-leaf .front').isVisible())
  console.log('PASS camera')
}
// The camera says what it sees and what to do, and nothing behind it is painted.
async function guidance(options, shot) {
  const guest = await open({ reducedMotion: 'no-preference', ...options })
  // A camera that can be pointed at one scene after another, and a count of what WebGL draws.
  await guest.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob())
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d')
    const tall = innerHeight > innerWidth
    canvas.width = tall ? 1080 : 1920
    canvas.height = tall ? 1920 : 1080
    let scene = 'desk'
    window.point = (at) => (scene = at)
    setInterval(() => {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.fillStyle = scene === 'night' ? '#0d0c0b' : '#8a7a68'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.translate(canvas.width / 2, canvas.height / 2)
      ctx.rotate(-0.05)
      if (scene === 'half') ctx.translate(0, 400)
      const size = scene === 'far' ? 0.3 : 0.65
      ctx.scale(size, size)
      if (!['desk', 'night'].includes(scene)) ctx.drawImage(image, -310, -434, 620, 868)
      // Scratched beyond repair, but plainly a card.
      if (scene === 'scratched' || scene === 'far') {
        ctx.fillStyle = '#ddd'
        ctx.fillRect(250, -340, 60, 680)
        ctx.fillRect(-310, -200, 60, 540)
      }
    }, 40)
    navigator.mediaDevices.getUserMedia = async () => canvas.captureStream(25)
    window.drawn = 0
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const draw = WebGL2RenderingContext.prototype[name]
      WebGL2RenderingContext.prototype[name] = function (...args) {
        window.drawn++
        return draw.apply(this, args)
      }
    }
  }, card.bytes.toString('base64'))
  const tip = (text) => guest.waitForFunction((t) => document.querySelector('#card-tip').textContent.includes(t), text, { timeout: 25000 })
  const step = () => guest.$$eval('#card-steps li', (all) => all.findIndex((li) => li.hasAttribute('aria-current')))
  const picture = (name) => shot && guest.screenshot({ path: `previews/card-camera-${shot}-${name}.png` })
  await guest.click('#card')
  // The camera opens while the card is still being painted.
  await guest.waitForFunction(() => /[1-9]%/.test(document.querySelector('#card-save').textContent))
  await guest.click('#card-camera')
  await tip('Hold up your dragon card')
  // One sample may still have been on its way.
  await guest.waitForTimeout(300)
  const before = await guest.evaluate(() => [window.drawn, document.querySelector('#card-save').textContent])
  await picture('desk')
  await guest.waitForTimeout(1200)
  assert.deepEqual(await guest.evaluate(() => [window.drawn, document.querySelector('#card-save').textContent]), before, 'nothing is painted behind the camera')
  assert.equal(await step(), 0)
  assert.ok(!(await guest.locator('#card-poses').isVisible()))
  await guest.evaluate(() => window.point('night'))
  await tip('too dark')
  await guest.evaluate(() => window.point('half'))
  await tip('Show all four corners')
  assert.equal(await step(), 1)
  assert.equal(await guest.locator('#card-trace path').count(), 2)
  await picture('half')
  await guest.evaluate(() => window.point('far'))
  await tip('closer')
  await guest.evaluate(() => window.point('scratched'))
  await tip('Hold still')
  assert.equal(await step(), 2)
  // The outline lies on the card, wherever the page has put the picture.
  assert.equal(await guest.locator('#card-trace path').count(), 4)
  await picture('whole')
  assert.ok(await guest.locator('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth && d.scrollHeight <= d.clientHeight))
  // Without a card the painting carries on where it was.
  await guest.click('#card-camera')
  assert.ok(!(await guest.locator('#card-finder').isVisible()))
  await painted(guest)
  assert.ok((await guest.evaluate(() => window.drawn)) > before[0])
  await guest.evaluate(() => window.point('card'))
  await guest.click('#card-camera')
  await tip('Here comes your dragon')
  await picture('found')
  await closed(guest)
  assert.equal(await title(guest), 'Old Smoke 龍')
  // The studio is live again.
  const count = await guest.evaluate(() => window.drawn)
  await guest.waitForFunction((n) => window.drawn > n + 20, count)
  console.log('PASS guidance', shot)
}
if (lens) await Promise.all([camera(), guidance({}, 'desktop'), guidance({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }, 'phone')])
else await Promise.all([reveal(), roundTrip(), ...(brief ? [] : [refusals(), poses(), phone(390, 780), phone(320, 568)])])
assert.deepEqual(errors, [])
await browser.close()
console.log('PASS cards')
