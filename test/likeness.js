// Put the hatchlings beside their concept pictures, seen from the same side: one row per
// view, the source first and then one column per level.
// Usage: LAB_URL=http://127.0.0.1:5197/ node test/likeness.js [--who=0,1,2] [--views=front,side,rear,face,profile]
//   [--levels=1,2,3] [--fidelity] [--size=520] [--dna='{"face":1}'] [--out=previews/likeness]
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

const lab = new URL('/likeness.html', process.env.LAB_URL || 'http://127.0.0.1:5188/')
if (!['http:', 'https:'].includes(lab.protocol)) throw new Error('This capture needs a running Vite server')
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [, key, value] = a.match(/^--(\w+)(?:=(.*))?$/s)
    return [key, value ?? true]
  }),
)
// Each view: the plate, the angle it was drawn from, and a square around every hatchling
// as left, top and size. The first plate faces the other way.
const views = {
  front: { plate: 'hatchlings-front', theta: -2.403, flip: true, crops: [[25, 395, 570], [540, 440, 540], [915, 300, 680]] },
  side: { plate: 'hatchlings-side', theta: -0.099, crops: [[30, 385, 590], [555, 445, 520], [925, 300, 660]] },
  rear: { plate: 'hatchlings-rear', theta: 2.42, crops: [[25, 385, 590], [550, 445, 540], [915, 300, 680]] },
  face: { plate: 'hatchlings-front', theta: -2.403, flip: true, close: true, crops: [[205, 400, 360], [590, 495, 350], [1095, 330, 400]] },
  profile: { plate: 'hatchlings-side', theta: -0.099, close: true, crops: [[30, 405, 350], [560, 495, 350], [930, 340, 380]] },
}
const list = (s) => s.split(',')
const spec = {
  levels: list(args.levels ?? '1,2,3').map(Number),
  hd: !!args.fidelity,
  S: Number(args.size ?? 520),
  edit: JSON.parse(args.dna ?? '{}'),
}
const out = args.out ?? 'previews/likeness'
await mkdir(dirname(out), { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 900))
  })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/likeness.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
  )
  await page.goto(lab.href)
  for (const who of list(args.who ?? '0,1,2').map(Number)) {
    const rows = []
    for (const name of list(args.views ?? 'front,side,rear')) {
      const { crops, plate, ...view } = views[name]
      const png = await readFile(new URL(`../docs/references/${plate}.png`, import.meta.url), 'base64')
      rows.push({ name, ...view, crop: crops[who], png })
    }
    const png = await page.evaluate(async ({ who, rows, levels, hd, S, edit }) => {
      const T = await import('/node_modules/three/build/three.module.js')
      const { lighting, contactShadow } = await import('/src/stage.ts')
      const { dragon } = await import('/src/dragon.ts')
      const { hatchlings } = await import('/src/dna.ts')
      const { finishes, dispose } = await import('/src/mesh.ts')
      const { createRefiner, samples } = await import('/src/fidelity.ts')
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
      renderer.setPixelRatio(1)
      renderer.setSize(S * 1.5, S * 1.5)
      renderer.shadowMap.enabled = true
      const scene = new T.Scene(),
        key = lighting(scene),
        contact = contactShadow(),
        materials = finishes()
      scene.add(contact.mesh)
      const refiner = hd && createRefiner(renderer, materials)
      const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 80)
      const canvas = document.createElement('canvas')
      canvas.width = S * (levels.length + 1)
      canvas.height = S * rows.length
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fffefd'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.imageSmoothingQuality = 'high'
      for (const [r, { png, crop: [x, y, size] }] of rows.entries()) {
        const image = new Image()
        image.src = 'data:image/png;base64,' + png
        await image.decode()
        ctx.drawImage(image, x, y, size, size, 0, r * S, S, S)
      }
      for (const [col, level] of levels.entries()) {
        const { root, head, pose, portrait } = dragon({ ...hatchlings[who], ...edit, generation: level - 1 }, materials)
        scene.add(root)
        pose(0)
        for (const [r, { theta, flip, close }] of rows.entries()) {
          root.scale.z = flip ? -root.scale.x : root.scale.x
          root.updateMatrixWorld(true)
          contact.update(root)
          camera.position.set(Math.sin(theta), 0.086, Math.cos(theta)).multiplyScalar(30)
          camera.lookAt(0, 0, 0)
          camera.updateMatrixWorld()
          const target = new T.Vector3()
          let half
          if (close) {
            half = portrait.half * 1.12 * Math.abs(head.getWorldScale(new T.Vector3()).x)
            head.localToWorld(target.set(portrait.at[0] + 0.12, portrait.at[1], 0))
          } else {
            const box = new T.Box3(),
              v = new T.Vector3()
            root.traverseVisible((o) => {
              if (!o.isMesh) return
              const m = new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld)
              const p = o.geometry.attributes.position
              for (let i = 0; i < p.count; i += 3) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m))
            })
            const size = box.getSize(new T.Vector3())
            half = Math.max(size.x, size.y) * 0.53
            box.getCenter(target).setZ(0).applyQuaternion(camera.quaternion)
          }
          camera.position.add(target)
          Object.assign(camera, { left: -half, right: half, top: half, bottom: -half })
          camera.updateProjectionMatrix()
          if (refiner) for (let i = 0; i < samples; i++) refiner.sample(scene, camera, root, key, i)
          else renderer.render(scene, camera)
          ctx.drawImage(renderer.domElement, (col + 1) * S, r * S, S, S)
        }
        scene.remove(root)
        dispose(root)
      }
      renderer.dispose()
      return canvas.toDataURL().split(',')[1]
    }, { who, rows, ...spec })
    const file = `${out}-${['ashling', 'skipper', 'aurelia'][who]}.png`
    await writeFile(file, Buffer.from(png, 'base64'))
    console.log('wrote', file)
  }
  assert.equal(errors[0], undefined)
} finally {
  await browser.close()
}
