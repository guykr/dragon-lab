// A sheet of dragon cards, for judging the artwork.
// It bundles the sources itself, so no server has to run.
// Usage: node test/deck.js [--bodies=0,10] [--level=8]
//   [--pose=regal] [--dna='{"mutation":"Gilded"}'] [--name='Old Smoke'] [--size=500]
//   [--back] adds the back that every card shares.
//   [--full] writes every card at its full size as well. [--out=previews/deck.png]
//   [--read] loads a small, badly compressed copy of every card back in.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { build } from 'vite'

const entry = 'virtual:deck'
const [{ output }] = await build({
  configFile: false,
  logLevel: 'error',
  build: { write: false, minify: false, lib: { entry, formats: ['es'], fileName: 'deck' } },
  plugins: [
    {
      name: 'deck',
      resolveId: (id) => (id.endsWith(entry) ? process.cwd() + '/src/deck-entry.ts' : undefined),
      load: (id) =>
        id.endsWith('/src/deck-entry.ts')
          ? `import * as T from 'three'
             import font from '@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2?inline'
             import { easel } from './stage.ts'
             import { dragon } from './dragon.ts'
             import { bases } from './dna.ts'
             import { finishes, dispose } from './mesh.ts'
             import { posesOf, standsFor } from './poses.ts'
             import { cardPose, paintBack, paintCard, portraitSize } from './card.ts'
             import { cardSize } from './teeth.ts'
             import { readPicture } from './reader.ts'
             Object.assign(window, { lab: { T, font, easel, dragon, bases, finishes, dispose, posesOf, standsFor, cardPose, cardSize, paintBack, paintCard, portraitSize, readPicture } })`
          : undefined,
    },
  ],
})
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [, key, value] = a.match(/^--(\w+)(?:=(.*))?$/s)
    return [key, value ?? true]
  }),
)
const out = args.out ?? 'previews/deck.png'
const bodies = (args.bodies ?? '0,1,2,3,4,5,6,7,8,9,10,11,12').split(',').map(Number)
await mkdir(dirname(out), { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text().slice(0, 900)))
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.addScriptTag({ type: 'module', content: output[0].code })
  await page.waitForFunction(() => window.lab)
  const cards = await page.evaluate(
    async ({ bodies, levels, poses, edits, name, S, full, read, back }) => {
      const { T, font, easel, dragon, bases, finishes, dispose, posesOf, standsFor, cardPose, cardSize, paintBack, paintCard, portraitSize, readPicture } = window.lab
      document.fonts.add(await new FontFace('Manrope Variable', `url(${font})`, { weight: '200 800' }).load())
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
      renderer.shadowMap.type = T.PCFShadowMap
      const mat = finishes(),
        sit = easel(renderer, mat)
      const list = bodies.flatMap((body) => levels.flatMap((level) => poses.map((pose) => ({ body, level, pose }))))
      const count = list.length + (back ? 1 : 0),
        columns = Math.min(count, count > 8 ? 5 : 4),
        tall = (S * cardSize[1]) / cardSize[0]
      const sheet = document.createElement('canvas'),
        files = []
      sheet.width = columns * (S + 16) + 16
      sheet.height = Math.ceil(count / columns) * (tall + 16) + 16
      const ctx = sheet.getContext('2d')
      ctx.fillStyle = '#d9d6e0'
      ctx.fillRect(0, 0, sheet.width, sheet.height)
      ctx.imageSmoothingQuality = 'high'
      const lay = (card, i) => ctx.drawImage(card, 16 + (i % columns) * (S + 16), 16 + Math.floor(i / columns) * (tall + 16), S, tall)
      for (const [i, { body, level, pose }] of list.entries()) {
        const d = { ...bases[body], generation: level - 1, ...edits[i % edits.length] }
        const stance = pose && posesOf(d).includes(pose) ? pose : cardPose(d)
        const model = dragon(d, mat, false, standsFor(stance, d))
        const card = document.createElement('canvas')
        const sitting = await sit(model, d, stance, portraitSize, () => true)
        dispose(model.root)
        await paintCard(card, { dragon: d, name }, sitting)
        lay(card, i)
        if (read) {
          const copy = Object.assign(document.createElement('canvas'), { width: 420, height: 588 }),
            pen = copy.getContext('2d')
          pen.imageSmoothingQuality = 'high'
          pen.drawImage(card, 0, 0, 420, 588)
          const found = await readPicture(await new Promise((done) => copy.toBlob(done, 'image/jpeg', 0.4)))
          const flat = (o) => JSON.stringify(Object.entries(o ?? {}).filter(([, v]) => v !== undefined).sort())
          if (flat(found.dragon) !== flat(d)) throw new Error('Lost ' + JSON.stringify(d) + ': ' + JSON.stringify(found))
        }
        if (full) files.push(card.toDataURL().split(',')[1])
      }
      if (back) {
        const card = document.createElement('canvas')
        await paintBack(card)
        lay(card, list.length)
        if (full) files.push(card.toDataURL().split(',')[1])
      }
      return [sheet.toDataURL().split(',')[1], ...files]
    },
    {
      bodies,
      levels: String(args.level ?? 8).split(',').map(Number),
      poses: args.pose?.split(',') ?? [undefined],
      edits: [JSON.parse(args.dna ?? '{}')].flat(),
      name: args.name,
      S: Number(args.size ?? 500),
      full: !!args.full,
      read: !!args.read,
      back: !!args.back,
    },
  )
  assert.equal(errors[0], undefined)
  for (const [i, png] of cards.entries()) {
    const file = i ? out.replace(/\.png$/, `-${i}.png`) : out
    await writeFile(file, Buffer.from(png, 'base64'))
    console.log('wrote', file)
  }
} finally {
  await browser.close()
}
