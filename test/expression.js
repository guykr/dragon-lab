// Inspect the real pose at exact animation times, independent of browser frame rate.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

const lab = new URL('/expression.html', process.env.LAB_URL || 'http://127.0.0.1:5188/')
if (!['http:', 'https:'].includes(lab.protocol)) throw new Error('This capture needs a running Vite server')
await mkdir('previews', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.route('**/expression.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
  )
  await page.goto(lab.href)
  const sheets = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { lighting } = await import('/src/stage.ts')
    const { dragon } = await import('/src/dragon.ts')
    const { hatchlings, portraitStudies } = await import('/src/dna.ts')
    const { finishes, dispose } = await import('/src/mesh.ts')
    const renderer = new T.WebGLRenderer({ antialias: true })
    const scene = new T.Scene()
    lighting(scene)
    renderer.shadowMap.enabled = true
    renderer.setClearColor(0xfbf9f7)
    const m = finishes()
    const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 50)
    const sheets = {}
    for (const [name, ages, times, width, height] of [
      ['portraits', [0, 7], [0], 490, 380],
      ['blink', [0], [1.42, 2.16, 2.21, 2.32], 338, 267],
      ['profile', [0, 7], [0], 422, 340],
      ['gestures', [7], [0, 1.41, 3.32], 450, 356],
      ['studies', [7], [0], 592, 521],
      ['head-on', [7], [0], 436, 410],
      ['transition', [2, 4, 6], [0], 384, 312],
    ]) {
      const canvas = document.createElement('canvas')
      canvas.width = width * (times.length > 1 ? times.length : 3)
      canvas.height = height * (times.length > 1 ? 3 : ages.length)
      const ctx = canvas.getContext('2d')
      renderer.setSize(width * 1.5, height * 1.5)
      let i = 0
      for (const generation of ages)
        for (const d of ['studies', 'head-on', 'transition', 'gestures'].includes(name)
          ? portraitStudies
          : hatchlings) {
          const { root, head, pose } = dragon({ ...d, generation }, m)
          scene.add(root)
          for (const t of times) {
            pose(t)
            const target = head.localToWorld(
              new T.Vector3(
                name === 'profile' && generation ? -0.761 : name === 'gestures' ? -0.54 : -0.35,
                ['studies', 'head-on', 'transition'].includes(name) ? 0.531 : 0.014,
                0,
              ),
            )
            const scale = head.getWorldScale(new T.Vector3())
            const extent =
              name === 'studies' || name === 'head-on' ? Math.max(scale.z, scale.y * 1.12) : scale.z
            const size =
              (['studies', 'head-on', 'transition'].includes(name)
                ? 1.975
                : name === 'gestures' || (name === 'profile' && generation)
                  ? 1.63
                  : 1.24) * extent
            Object.assign(camera, {
              left: (-size * width) / height,
              right: (size * width) / height,
              top: size,
              bottom: -size,
            })
            camera.updateProjectionMatrix()
            camera.position
              .set(
                name === 'head-on'
                  ? -2.05
                  : name === 'studies'
                    ? -0.517
                    : name === 'profile'
                      ? 0.18
                      : -0.62,
                0.097,
                0.79,
              )
              .normalize()
              .multiplyScalar(18)
              .add(target)
            camera.lookAt(target)
            renderer.render(scene, camera)
            ctx.drawImage(
              renderer.domElement,
              (i * width) % canvas.width,
              Math.floor((i * width) / canvas.width) * height,
              width,
              height,
            )
            i++
          }
          dispose(root)
        }
      sheets[name] = canvas.toDataURL().split(',')[1]
    }
    return sheets
  })
  assert.deepEqual(errors, [])
  for (const [name, png] of Object.entries(sheets))
    await writeFile('previews/' + name + '.png', Buffer.from(png, 'base64'))
} finally {
  await browser.close()
}
