// Every held pose on every body: one row per dragon, one column per pose. With
// `--walk=8` the columns are eight moments of one stride instead.
// Usage: LAB_URL=http://127.0.0.1:5188/ node test/poses.js [--bodies=0,10] [--level=8]
//   [--poses=roar,asleep] [--turn=0] [--size=300] [--dna='{"wings":0}'] [--walk=8] [--out=previews/poses.png]
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

const lab = new URL('/poses.html', process.env.LAB_URL || 'http://127.0.0.1:5188/')
if (!['http:', 'https:'].includes(lab.protocol)) throw new Error('This capture needs a running Vite server')
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [, key, value] = a.match(/^--(\w+)(?:=(.*))?$/s)
    return [key, value ?? true]
  }),
)
const out = args.out ?? 'previews/poses.png'
const spec = {
  bodies: (args.bodies ?? '0,1,2,3,4,5,6,7,8,9,10,11,12').split(',').map(Number),
  names: args.poses?.split(','),
  level: Number(args.level ?? 8),
  turn: Number(args.turn ?? 0),
  S: Number(args.size ?? 300),
  edit: JSON.parse(args.dna ?? '{}'),
  steps: Number(args.walk === true ? 8 : (args.walk ?? 0)),
}
await mkdir(dirname(out), { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text().slice(0, 900)))
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/poses.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
  )
  await page.goto(lab.href)
  const png = await page.evaluate(async ({ bodies, names, level, turn, S, edit, steps }) => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { closeup, lighting, contactShadow } = await import('/src/stage.ts')
    const { dragon } = await import('/src/dragon.ts')
    const { bases, traits } = await import('/src/dna.ts')
    const { finishes, dispose } = await import('/src/mesh.ts')
    const { posesOf, hold, standsFor } = await import('/src/poses.ts')
    const { walk, rises } = await import('/src/gait.ts')
    if (steps) names = Array.from({ length: steps }, (_, i) => i / steps)
    names ??= posesOf({ generation: level - 1 })
    const { closeOf } = await import("/src/poses.ts")
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setPixelRatio(1)
    renderer.setSize(S * 1.5, S * 1.5)
    renderer.shadowMap.enabled = true
    const scene = new T.Scene(),
      contact = contactShadow(),
      materials = finishes()
    lighting(scene)
    scene.add(contact.mesh)
    const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 80)
    const canvas = document.createElement('canvas'),
      M = 26
    canvas.width = S * names.length
    canvas.height = (S + M) * bodies.length
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fffdfa'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#382f42'
    ctx.font = '700 15px sans-serif'
    for (const [row, body] of bodies.entries()) {
      const d = { ...bases[body], ...edit, generation: level - 1 }
      const sitting = dragon(d, materials),
        upright = rises(d) ? dragon(d, materials, false, true) : sitting
      const box = new T.Box3()
      for (const [col, name] of names.entries()) {
        const model = (steps ? rises(d) : standsFor(name, d)) ? upright : sitting,
          { root, pose } = model
        scene.add(root)
        pose(0)
        contact.update(root)
        pose(0, undefined, steps ? walk(d, name) : hold(name, d))
        root.updateMatrixWorld(true)
        camera.position.set(-0.533, 0.184, 0.846).applyAxisAngle(new T.Vector3(0, 1, 0), turn).multiplyScalar(30)
        camera.lookAt(0, 0, 0)
        camera.updateMatrixWorld()
        // A walk keeps the frame of its first moment, so the ground stays put.
        const v = new T.Vector3()
        if (!steps || !col) box.makeEmpty()
        if (!steps || !col) root.traverseVisible((o) => {
          if (!o.isMesh) return
          const p = o.geometry.attributes.position
          for (let i = 0; i < p.count; i += 7)
            box.expandByPoint(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse))
        })
        const size = box.getSize(new T.Vector3()),
          half = Math.max(size.x, size.y) * 0.53
        camera.position.add(box.getCenter(v).setZ(0).applyQuaternion(camera.quaternion))
        Object.assign(camera, { left: -half, right: half, top: half, bottom: -half })
        camera.updateProjectionMatrix()
        const close = !steps && closeOf(name)
        if (close) closeup(camera, model, 1, close)
        renderer.render(scene, camera)
        ctx.drawImage(renderer.domElement, col * S, row * (S + M) + M, S, S)
        ctx.fillText(`${traits.body[body]} ${level} · ${name}`, col * S + 8, row * (S + M) + 18)
        scene.remove(root)
      }
      for (const model of new Set([sitting, upright])) dispose(model.root)
    }
    return canvas.toDataURL().split(',')[1]
  }, spec)
  assert.equal(errors[0], undefined)
  await writeFile(out, Buffer.from(png, 'base64'))
  console.log('wrote', out)
} finally {
  await browser.close()
}
