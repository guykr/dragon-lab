// Follow lineages from hatchling to adult: one row per dragon, one column per level.
// Usage: LAB_URL=http://127.0.0.1:5196/ node test/lineage.js [--bodies=0,10] [--levels=1,2,3,5,8]
//   [--view=body|face|side|rear] [--fidelity] [--size=420] [--dna='{"face":1}'] [--out=previews/lineage.png]
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

const lab = new URL('/lineage.html', process.env.LAB_URL || 'http://127.0.0.1:5188/')
if (!['http:', 'https:'].includes(lab.protocol)) throw new Error('This capture needs a running Vite server')
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [, key, value] = a.match(/^--(\w+)(?:=(.*))?$/s)
    return [key, value ?? true]
  }),
)
const list = (s) => s.split(',').map(Number)
const view = args.view ?? 'body'
const out = args.out ?? `previews/lineage-${view}.png`
const spec = {
  bodies: list(args.bodies ?? '0,1,2,3,4,5,6,7,8,9,10,11,12'),
  levels: list(args.levels ?? '1,2,3,5,8'),
  view,
  hd: !!args.fidelity,
  S: Number(args.size ?? 420),
  edit: JSON.parse(args.dna ?? '{}'),
}
await mkdir(dirname(out), { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 900))
  })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/lineage.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
  )
  await page.goto(lab.href)
  const png = await page.evaluate(async ({ bodies, levels, view, hd, S, edit }) => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { lighting, contactShadow } = await import('/src/stage.ts')
    const { dragon } = await import('/src/dragon.ts')
    const { starters, specimens, hatchlings, traits } = await import('/src/dna.ts')
    const { finishes, dispose } = await import('/src/mesh.ts')
    const { createRefiner, samples } = await import('/src/fidelity.ts')
    const natives = [...starters.slice(0, 3), ...specimens, ...hatchlings]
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
    const aim = {
      body: [-0.533, 0.184, 0.846],
      face: [-0.76, 0.1, 0.64],
      side: [-0.05, 0.08, 1],
      rear: [0.62, 0.24, 0.75],
    }[view]
    const canvas = document.createElement('canvas'),
      M = 34
    canvas.width = S * levels.length
    canvas.height = (S + M) * bodies.length
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fffdfa'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#382f42'
    ctx.font = '700 18px sans-serif'
    for (const [row, body] of bodies.entries())
      for (const [col, level] of levels.entries()) {
        const d = { ...natives[body], ...edit, generation: level - 1 }
        if (level < 4) delete d.mutation
        const { root, head, pose, portrait } = dragon(d, materials)
        scene.add(root)
        pose(0)
        root.updateMatrixWorld(true)
        contact.update(root)
        const target = new T.Vector3()
        let half
        camera.position.set(...aim).multiplyScalar(30)
        camera.lookAt(0, 0, 0)
        camera.updateMatrixWorld()
        if (view === 'face') {
          target.set(...(portrait?.at ?? [-0.28, 0.12, 0]))
          half = (portrait?.half ?? 1.25) * head.getWorldScale(new T.Vector3()).x
          head.localToWorld(target)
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
        ctx.drawImage(renderer.domElement, col * S, row * (S + M) + M, S, S)
        ctx.fillText(`${traits.body[body]} · level ${level}`, col * S + 12, row * (S + M) + 23)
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
