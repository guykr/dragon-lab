// The body sliders on every body: one row per dragon, one column per end of a slider,
// with the dragon as it was drawn first. `--mixes` shows whole figures instead.
// Usage: LAB_URL=http://127.0.0.1:5188/ node test/figures.js [--bodies=0,10] [--level=8]
//   [--knobs=chest,belly] [--turn=0] [--size=300] [--dna='{"wings":5}'] [--mixes] [--out=previews/figures.png]
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

const lab = new URL('/figures.html', process.env.LAB_URL || 'http://127.0.0.1:5188/')
if (!['http:', 'https:'].includes(lab.protocol)) throw new Error('This capture needs a running Vite server')
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [, key, value] = a.match(/^--(\w+)(?:=(.*))?$/s)
    return [key, value ?? true]
  }),
)
const spread = ['chest', 'belly', 'hips', 'limbs', 'trunk', 'neck', 'heft']
const out = args.out ?? 'previews/figures.png'
const spec = {
  bodies: (args.bodies ?? '0,1,2,3,4,5,6,7,8,9,10,11,12').split(',').map(Number),
  level: Number(args.level ?? 8),
  turn: Number(args.turn ?? 0),
  S: Number(args.size ?? 300),
  edit: JSON.parse(args.dna ?? '{}'),
  looks: args.mixes
    ? {
        'at rest': {},
        brawny: { chest: 140, belly: 90, hips: 80, limbs: 135, neck: 80 },
        round: { chest: 105, belly: 140, hips: 125, legs: 70, arms: 70, trunk: 80, heft: 130 },
        lean: { chest: 85, belly: 60, hips: 75, limbs: 70, trunk: 135, heft: 70 },
        tall: { neck: 140, arms: 130, legs: 130, belly: 80, trunk: 80 },
        'all high': Object.fromEntries(spread.map((k) => [k, 140])),
        'all low': Object.fromEntries(spread.map((k) => [k, 60])),
      }
    : Object.fromEntries([['at rest', {}], ...(args.knobs?.split(',') ?? spread).flatMap((k) => [60, 140].map((n) => [`${k} ${n}`, { [k]: n }]))]),
}
await mkdir(dirname(out), { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text().slice(0, 900)))
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/figures.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
  )
  await page.goto(lab.href)
  const png = await page.evaluate(async ({ bodies, level, turn, S, edit, looks }) => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { lighting, contactShadow } = await import('/src/stage.ts')
    const { dragon } = await import('/src/dragon.ts')
    const { bases, traits } = await import('/src/dna.ts')
    const { finishes, dispose } = await import('/src/mesh.ts')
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
    canvas.width = S * Object.keys(looks).length
    canvas.height = (S + M) * bodies.length
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fffdfa'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#382f42'
    ctx.font = '700 15px sans-serif'
    for (const [row, body] of bodies.entries())
      for (const [col, [title, look]] of Object.entries(looks).entries()) {
        const model = dragon({ ...bases[body], ...edit, ...look, generation: level - 1 }, materials)
        const { root, pose } = model
        scene.add(root)
        pose(0)
        contact.update(root)
        root.updateMatrixWorld(true)
        camera.position.set(-0.533, 0.184, 0.846).applyAxisAngle(new T.Vector3(0, 1, 0), turn).multiplyScalar(30)
        camera.lookAt(0, 0, 0)
        camera.updateMatrixWorld()
        // Like the studio, every dragon fills its own frame.
        const box = new T.Box3(),
          v = new T.Vector3()
        root.traverseVisible((o) => {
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
        renderer.render(scene, camera)
        ctx.drawImage(renderer.domElement, col * S, row * (S + M) + M, S, S)
        ctx.fillText(`${traits.body[body]} ${level} · ${title}`, col * S + 8, row * (S + M) + 18)
        scene.remove(root)
        dispose(root)
      }
    return canvas.toDataURL().split(',')[1]
  }, spec)
  assert.equal(errors[0], undefined)
  await writeFile(out, Buffer.from(png, 'base64'))
  console.log('wrote', out)
} finally {
  await browser.close()
}
