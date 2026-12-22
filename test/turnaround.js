// Compare a level 8 study with its concept turnaround: front, profile, three-quarter
// and back views, then matching head close-ups. The reference strip sits above each row.
// Usage: LAB_URL=http://127.0.0.1:5188/ node test/turnaround.js <ember|tide|storm> [out.png] [generation]
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

const lab = new URL('/turnaround.html', process.env.LAB_URL || 'http://127.0.0.1:5188/')
if (!['http:', 'https:'].includes(lab.protocol))
  throw new Error('This capture needs a running Vite server')
const names = ['ember', 'tide', 'storm']
const name = process.argv[2] || 'ember'
const study = names.indexOf(name)
assert(study >= 0, `choose one of ${names.join(', ')}`)
const out = process.argv[3] || `previews/turnaround-${name}.png`
const generation = Number(process.argv[4] ?? 7)
await mkdir(dirname(out), { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 900))
  })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/turnaround.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
  )
  await page.goto(lab.href)
  const [png, info] = await page.evaluate(
    async ({ study, name, generation }) => {
      const T = await import('/node_modules/three/build/three.module.js')
      const { lighting, contactShadow } = await import('/src/stage.ts')
      const { dragon } = await import('/src/dragon.ts')
      const { portraitStudies } = await import('/src/dna.ts')
      const { finishes, dispose } = await import('/src/mesh.ts')
      const ref = new Image()
      ref.src = `/docs/references/adult-${name}-turnaround.png`
      await ref.decode()
      const k = ref.width / 2000
      // Crops in the 2000 x 1125 sheet: body x, y, size, then head x, y, size.
      const crops = [
        [
          [-31, 290, 560, 125, 370, 250],
          [486, 290, 560, 470, 375, 250],
          [1010, 290, 560, 1060, 375, 250],
          [1468, 290, 560, 1625, 370, 250],
        ],
        [
          [-100, 200, 740, 145, 205, 250],
          [410, 200, 740, 505, 205, 310],
          [900, 200, 740, 1035, 205, 290],
          [1375, 200, 740, 1605, 205, 250],
        ],
        [
          [-183, 100, 880, 122, 295, 270],
          [335, 100, 880, 490, 310, 270],
          [830, 100, 880, 1015, 310, 270],
          [1313, 100, 880, 1617, 295, 270],
        ],
      ][study]
      // Pixel scale, origin and ground line of each sheet, shared with the plans in src/adult/bodies.
      const sheet = [
        { k: 0.01, x0: 760, ground: 805, body: [766, 570, 560], head: [595, 500, 250] },
        { k: 0.0074, x0: 700, ground: 915, body: [780, 570, 740], head: [660, 360, 310] },
        { k: 0.0074, x0: 740, ground: 922, body: [775, 540, 880], head: [625, 445, 270] },
      ][study]
      const S = 480
      const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
      renderer.setPixelRatio(1)
      renderer.setSize(S, S)
      renderer.shadowMap.enabled = true
      renderer.setClearColor(0xffffff)
      const scene = new T.Scene()
      const key = lighting(scene)
      const canvas = document.createElement('canvas')
      canvas.width = S * 4
      canvas.height = S * 4
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.imageSmoothingQuality = 'high'
      crops.forEach(([x, y, s, hx, hy, hs], col) => {
        ctx.drawImage(ref, x * k, y * k, s * k, s * k, col * S, 0, S, S)
        ctx.drawImage(ref, hx * k, hy * k, hs * k, hs * k, col * S, 2 * S, S, S)
      })
      const start = performance.now()
      const { root, head, pose } = dragon({ ...portraitStudies[study], generation }, finishes())
      const built = performance.now() - start
      scene.add(root)
      pose(0)
      root.updateMatrixWorld(true)
      const contact = contactShadow()
      contact.update(root)
      scene.add(contact.mesh)
      const box = new T.Box3()
      root.traverseVisible((o) => {
        if (!o.isMesh) return
        const p = o.geometry.attributes.position,
          v = new T.Vector3()
        for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld))
      })
      const size = box.getSize(new T.Vector3())
      const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 80)
      // The muzzle faces -X, so the profile faces left as on the sheets.
      const views = [
        new T.Vector3(-1, 0.1, 0),
        new T.Vector3(0, 0.05, 1),
        new T.Vector3(-0.72, 0.13, 0.69),
        new T.Vector3(1, 0.13, 0),
      ]
      const unit = sheet.k * root.scale.x
      views.forEach((dir, col) => {
        for (const face of [false, true]) {
          const [x, y] = face ? sheet.head : sheet.body
          const half = (crops[col][face ? 5 : 2] / 2) * unit
          Object.assign(camera, { left: -half, right: half, top: half, bottom: -half })
          camera.updateProjectionMatrix()
          const target = new T.Vector3((x - sheet.x0) * unit, (sheet.ground - y) * unit, 0)
          if (face && col === 2) target.x -= 20 * unit
          camera.position.copy(dir).normalize().multiplyScalar(30).add(target)
          camera.lookAt(target)
          renderer.render(scene, camera)
          ctx.drawImage(renderer.domElement, col * S, (face ? 3 : 1) * S, S, S)
        }
      })
      key.dispose()
      let triangles = 0
      root.traverse((o) => {
        if (o.isMesh) triangles += o.geometry.index.count / 3
      })
      const info = `${Math.round(built)} ms, ${triangles} triangles, height ${size.y.toFixed(2)}`
      dispose(root)
      return [canvas.toDataURL().split(',')[1], info]
    },
    { study, name, generation },
  )
  assert.equal(errors[0], undefined)
  await writeFile(out, Buffer.from(png, 'base64'))
  console.log('wrote', out, info)
} finally {
  await browser.close()
}
