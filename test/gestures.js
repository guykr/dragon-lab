// Draw each gesture at exact moments, one row per dragon, to judge the motion
// without depending on the browser's frame rate. Needs a running Vite server.
// Usage: node test/gestures.js [gesture ...] [--face]
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

const lab = new URL('/gestures.html', process.env.LAB_URL || 'http://127.0.0.1:5188/')
if (!['http:', 'https:'].includes(lab.protocol)) throw new Error('This capture needs a running Vite server')
await mkdir('previews', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.route('**/gestures.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
  )
  await page.goto(lab.href)
  const words = process.argv.slice(2)
  const close = words.includes('--face')
  const sheets = await page.evaluate(async ([only, close]) => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { lighting } = await import('/src/stage.ts')
    const { dragon } = await import('/src/dragon.ts')
    const { performer, gestures } = await import('/src/gestures.ts')
    const { hatchlings, portraitStudies, starters, specimens } = await import('/src/dna.ts')
    const { finishes, dispose } = await import('/src/mesh.ts')
    const renderer = new T.WebGLRenderer({ antialias: true })
    const scene = new T.Scene()
    lighting(scene)
    const W = 300,
      H = 260
    renderer.setSize(W * 1.5, H * 1.5)
    renderer.setClearColor(0xfbf9f7)
    const m = finishes()
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 50)
    const [ember, tide, storm] = portraitStudies
    const grown = { generation: 7 }
    const adults = [
      { ...ember, ...grown },
      { ...tide, ...grown, mutation: 'Twin tails' },
      { ...storm, ...grown, mutation: 'Seraph wings' },
      { ...specimens[3], ...grown },
      { ...starters[2], generation: 2 },
    ]
    const cubs = [hatchlings[0], hatchlings[1], hatchlings[2], starters[1]]
    const small = ['flutter', 'wiggle']
    const sheets = {}
    for (const kind of only.length ? only : gestures) {
      const heads = [0, 1, 2, 3].map((face) => ({ ...(face % 2 ? storm : tide), ...grown, face }))
      const cast = close ? heads : small.includes(kind) ? cubs : kind === 'celebrate' ? [...adults.slice(0, 4), ...cubs] : adults
      const frames = 8
      const canvas = document.createElement('canvas')
      canvas.width = W * frames
      canvas.height = H * cast.length
      const ctx = canvas.getContext('2d')
      for (const [row, d] of cast.entries()) {
        const { root, head, portrait, pose } = dragon(d, m)
        scene.add(root)
        const box = new T.Box3().setFromObject(root)
        const mid = close
          ? head.localToWorld(new T.Vector3(...(portrait?.at ?? [-0.28, 0, 0])))
          : box.getCenter(new T.Vector3())
        const span = box.getSize(new T.Vector3())
        const size = close ? (portrait?.half ?? 1.35) * head.getWorldScale(new T.Vector3()).y : 0.52 * Math.max(span.y * 1.12, (span.x * 0.85 + span.z * 0.53) * (H / W))
        Object.assign(camera, { left: (-size * W) / H, right: (size * W) / H, top: size, bottom: -size })
        camera.updateProjectionMatrix()
        camera.position.set(-0.533, 0.184, 0.846).normalize().multiplyScalar(18).add(mid)
        camera.lookAt(mid)
        const act = performer()
        act.meet(d)
        act.play(kind)
        let steps = 0
        while (act.motion() || !steps) {
          act.advance(0.02)
          steps++
        }
        act.play(kind)
        for (let i = 0; i < frames; i++) {
          pose(1 + (i * steps * 0.02) / (frames - 1), undefined, act.motion())
          renderer.render(scene, camera)
          ctx.drawImage(renderer.domElement, i * W, row * H, W, H)
          for (let k = 0; k < steps / (frames - 1); k++) act.advance(0.02)
        }
        dispose(root)
      }
      sheets[kind] = canvas.toDataURL().split(',')[1]
    }
    return sheets
  }, [words.filter((w) => !w.startsWith('--')), close])
  assert.deepEqual(errors, [])
  for (const [name, png] of Object.entries(sheets))
    await writeFile('previews/gesture-' + name + (close ? '-face' : '') + '.png', Buffer.from(png, 'base64'))
} finally {
  await browser.close()
}
