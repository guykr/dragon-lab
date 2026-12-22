import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 895 },
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      console.error(m.text())
      errors.push(m.text())
    }
  })
  const click = (q) => page.locator(q).click()
  const age = (v) => page.locator('#age').fill(String(v))
  const capture = async (name, q = '#viewer') => {
    await page.mouse.move(2, 2)
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    await page.locator(q).screenshot({ path: 'previews/' + name + '.png' })
  }
  await page.goto(process.env.LAB_URL || 'http://127.0.0.1:5188/')
  await page.waitForFunction(() => document.querySelectorAll('#lineup img[src]').length === 6)
  const sheet = await browser.newPage({ viewport: { width: 1680, height: 780 } })
  const frames = []
  const record = async () =>
    frames.push(
      await page.evaluate(async () => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        return {
          src: document.querySelector('#stage canvas').toDataURL(),
          name:
            Number(document.querySelector('#body').dataset.value) < 3
              ? document.querySelector('#body [aria-pressed=true]').textContent
              : document.querySelector('h1').textContent,
        }
      }),
    )
  const print = async (name, cols, width) => {
    await sheet.setViewportSize({ width, height: 700 })
    await sheet.setContent(
      `<style>*{margin:0}main{display:grid;grid-template-columns:repeat(${cols},1fr);background:#fff;padding:16px 6px 32px;row-gap:20px}img{display:block;width:100%}figcaption{text-align:center;font:500 24px Georgia;color:#342c31}small{font:600 12px system-ui;color:#77686b;letter-spacing:2px;text-transform:uppercase;display:block;margin:4px 0}</style><main></main>`,
    )
    await sheet.evaluate(
      async ({ frames, name }) => {
        for (const [i, f] of frames.entries()) {
          const figure = document.createElement('figure'),
            img = new Image(),
            caption = document.createElement('figcaption')
          img.src = f.src
          await img.decode()
          caption.textContent = f.name
          const age = document.createElement('small')
          age.textContent = 'Level ' + ((name === 'starters' || name === 'faces') && i < 3 ? '1' : '8')
          caption.append(age)
          figure.append(img, caption)
          document.querySelector('main').append(figure)
        }
      },
      { frames, name },
    )
    await sheet.locator('main').screenshot({ path: 'previews/' + name + '.png' })
    frames.length = 0
  }
  await click('#light')
  for (let i = 0; i < 3; i++) {
    await page.locator('#lineup button').nth(i).click()
    await capture('young' + i)
    await record()
    await age(8)
    await capture('adult' + i)
    await record()
  }
  const pairs = frames.splice(0)
  for (const index of [0, 2, 4, 1, 3, 5]) frames.push(pairs[index])
  await print('starters', 3, 1920)
  await click('#portrait')
  for (const stage of [1, 8])
    for (let i = 0; i < 3; i++) {
      await page.locator('#lineup button').nth(i).click()
      if (stage === 8) await age(8)
      await capture('face-' + stage + '-' + i)
      await record()
    }
  await print('faces', 3, 1800)
  await click('#fit')
  assert.equal(await page.locator('#portrait').getAttribute('aria-pressed'), 'false')
  if (!process.env.QUICK) {
    for (let i = 3; i < 10; i++) {
      await click('#atlas')
      await page.locator('#collection button').nth(i).click()
      await age(8)
      await record()
    }
    for (const i of [0, 1, 2]) {
      await page.click('#part-body')
      await page.click(`#body [data-value="${i}"]`)
      await record()
    }
    await print('other-adults', 5, 1900)
    await page.reload()
    await page.waitForFunction(() => document.querySelectorAll('#lineup img[src]').length === 6)
  } else await click('#light')
  await page.locator('#lineup button').first().click()
  const slider = page.getByRole('slider', { name: 'Preview level' })
  await slider.press('ArrowRight')
  assert.equal(await slider.inputValue(), '2')
  assert.equal(await page.locator('#age-label').innerText(), 'Lv 2 · Whelp')
  assert.equal(await page.locator('#level').innerText(), 'Preview')
  await slider.press('Home')
  assert.equal(await page.locator('#level').innerText(), 'Level 1')
  await click('#growth')
  await capture('maturation', 'dialog')
  await click('#portraits button:last-child')
  assert.equal(await page.locator('#age').inputValue(), '8')
  await capture('mature-studio', 'body')
  await click('#silhouette')
  await capture('adult-silhouette')
  await click('#silhouette')
  assert.equal(await page.locator('#save span').textContent(), 'Save Lv 8')
  await click('#save')
  assert.equal(await page.locator('#save span').textContent(), 'Saved Lv 8')
  await click('#combine')
  assert.equal(await page.locator('#level').innerText(), 'Level 2')
  await page.setViewportSize({ width: 390, height: 844 })
  await age(8)
  await capture('adult-phone', 'body')
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
  for (const width of [320, 375, 390, 430]) {
    await page.setViewportSize({ width, height: 765 })
    const tools = await page.locator('.tools').boundingBox()
    const ageTools = await page.locator('.age-tools').boundingBox()
    assert.ok(ageTools.x + ageTools.width < tools.x, 'controls overlap at ' + width)
  }
  await click('#saved')
  await click('#collection button')
  assert.equal(await page.locator('#level').innerText(), 'Level 8')
  assert.equal(await page.locator('#age').inputValue(), '8')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('#light')
  await capture('studio-phone-light', '#viewer')
  await click('#light')
  await page.setViewportSize({ width: 1360, height: 895 })
  // Breed up from a hatchling again.
  await page.locator('#lineup button').nth(1).click()
  await click('#combine')
  for (let n = 3; n <= 8; n++) {
    await click('#next-gen')
    await click('#collection .again')
    assert.equal(await page.locator('#level').innerText(), 'Level ' + n)
    assert.equal(await page.locator('#age').inputValue(), String(n))
  }
  await page.waitForFunction(() => document.querySelectorAll('#siblings img[src]').length === 6)
  await capture('bred-adult', 'body')
  await click('#save')
  await click('#next-gen')
  await click('#collection .again')
  assert.equal(await slider.inputValue(), '9')
  await slider.press('ArrowLeft')
  assert.equal(await page.locator('#level').innerText(), 'Preview')
  await slider.press('End')
  assert.equal(await page.locator('#level').innerText(), 'Level 9')
  await page.reload()
  await click('#saved')
  await click('#collection button:first-child')
  assert.equal(await page.locator('#level').innerText(), 'Level 8')
  const url = new URL(page.url())
  url.hash = 'portrait'
  await page.goto(url.href)
  await page.reload()
  await page.waitForFunction(
    () => document.querySelector('#portrait')?.getAttribute('aria-pressed') === 'true',
  )
  assert.equal(await page.locator('#light').getAttribute('aria-pressed'), 'true')
  await capture('portrait-studio', 'body')
  await page.setViewportSize({ width: 375, height: 812 })
  await capture('portrait-phone', '#viewer')
  await page.setViewportSize({ width: 1360, height: 895 })
  for (const [i, element] of ['ember', 'tide', 'storm'].entries()) {
    url.hash = element + '-face'
    await page.goto(url.href)
    await page.reload()
    await page.waitForFunction(
      () => document.querySelector('#portrait')?.getAttribute('aria-pressed') === 'true',
    )
    assert.equal(await page.locator('#age').inputValue(), '8')
    assert.equal(await page.locator('#body').getAttribute('data-value'), String(10 + i))
    assert.match(await page.locator('#save span').textContent(), /^Saved? Lv 8$/)
    await capture(element + '-study', 'body')
  }
  await page.locator('#lineup button').first().click()
  assert.equal(await page.locator('#age').inputValue(), '8')
  await click('#breed')
  await click('#collection .again')
  assert.equal(await page.locator('#level').innerText(), 'Level 2')
  url.hash = 'hatchlings'
  await page.goto(url.href)
  await page.reload()
  await page.waitForFunction(
    () => document.querySelector('#light')?.getAttribute('aria-pressed') === 'true',
  )
  for (let i = 0; i < 3; i++) {
    await page.locator('#lineup button').nth(i).click()
    assert.equal(await page.locator('#body').getAttribute('data-value'), String(10 + i))
    assert.equal(await page.locator('#level').innerText(), 'Level 1')
    if (i === 1) await capture('hatchling-studio', 'body')
  }
  assert.deepEqual(errors, [])
  console.log('Maturity preview and breeding passed')
} finally {
  await browser.close()
}
