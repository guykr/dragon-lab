// Every crown, wing or tail on a few dragons: one row per dragon, one column per option.
// Usage: LAB_URL=http://127.0.0.1:5188/ node test/addons.js [--gene=wings|crown|tail] [--who=0:8,10:1]
//   [--only=2,3] [--view=whole|head|tail|wing|root] [--turn=0] [--size=300] [--dna='{"element":3}'] [--preview]
//   [--fidelity] [--close=0.5] [--out=previews/addons.png]
// `--close` shows a smaller part of the view, for example the joint of a tail.
// `--who` lists body:level. `--preview` draws the cheap geometry of the thumbnails.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

const lab = new URL('/addons.html', process.env.LAB_URL || 'http://127.0.0.1:5188/')
if (!['http:', 'https:'].includes(lab.protocol)) throw new Error('This capture needs a running Vite server')
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [, key, value] = a.match(/^--(\w+)(?:=(.*))?$/s)
    return [key, value ?? true]
  }),
)
const gene = args.gene ?? 'wings'
const out = args.out ?? 'previews/addons.png'
const spec = {
  gene,
  who: (args.who ?? '0:8,10:8,12:8,1:1').split(',').map((s) => s.split(':').map(Number)),
  only: args.only?.split(',').map(Number),
  view: args.view ?? { wings: 'whole', crown: 'head', tail: 'tail' }[gene],
  turn: Number(args.turn ?? 0),
  S: Number(args.size ?? 300),
  edit: JSON.parse(args.dna ?? '{}'),
  preview: !!args.preview,
  fidelity: !!args.fidelity,
  close: Number(args.close ?? 1),
}
await mkdir(dirname(out), { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text().slice(0, 900)))
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route('**/addons.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
  )
  await page.goto(lab.href)
  const { png, counts } = await page.evaluate(async ({ gene, who, only, view, turn, S, edit, preview, fidelity, close }) => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { lighting, contactShadow } = await import('/src/stage.ts')
    const { dragon } = await import('/src/dragon.ts')
    const { bases, offered, traits } = await import('/src/dna.ts')
    const { finishes, dispose, solid } = await import('/src/mesh.ts')
    const { stillFinishes } = await import('/src/fidelity.ts')
    const { groomed } = await import('/src/groom.ts')
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setPixelRatio(1)
    renderer.setSize(S * 1.5, S * 1.5)
    renderer.shadowMap.enabled = true
    const scene = new T.Scene(),
      contact = contactShadow(),
      materials = finishes(),
      stills = stillFinishes(materials)
    lighting(scene)
    scene.add(contact.mesh)
    const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 80)
    const list = only ?? offered(gene)
    const canvas = document.createElement('canvas'),
      M = 24
    canvas.width = S * list.length
    canvas.height = (S + M) * who.length
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fffdfa'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#382f42'
    ctx.font = '700 14px sans-serif'
    const counts = []
    for (const [row, [body, level]] of who.entries())
      for (const [col, i] of list.entries()) {
        const d = { ...bases[body], ...(gene === 'wings' ? {} : { wings: 5 }), ...edit, [gene]: i, generation: level - 1 }
        const { root, head, pose, tip } = dragon(d, materials, preview)
        if (fidelity) groomed({ root }, materials)
        let faces = 0
        root.traverse((o) => {
          if (!o.isMesh) return
          if (solid(o)) faces += o.geometry.index.count / 3
          if (fidelity && stills.has(o.material)) o.material = stills.get(o.material)
        })
        counts.push(`${traits.body[body]} ${level} ${traits[gene][i]}: ${Math.round(faces)}`)
        scene.add(root)
        pose(0)
        contact.update(root)
        root.updateMatrixWorld(true)
        camera.position.set(-0.533, 0.184, 0.846).applyAxisAngle(new T.Vector3(0, 1, 0), turn).multiplyScalar(30)
        camera.lookAt(0, 0, 0)
        camera.updateMatrixWorld()
        const v = new T.Vector3(),
          center = new T.Vector3()
        let half
        if (view === 'head') {
          head.getWorldPosition(center)
          half = head.getWorldScale(v).x * (level > 2 ? 2.7 : 2.1)
          center.y += half * 0.3
          center.x += half * 0.12
        } else if (view === 'root') {
          // Where the near wing leaves the shoulder.
          const wings = []
          root.traverse((o) => o.userData.rest && o.userData.size && wings.push(o))
          const near = wings.sort((a, b) => b.getWorldPosition(v).z - a.getWorldPosition(new T.Vector3()).z)[0]
          near?.getWorldPosition(center)
          half = root.scale.x * (level > 2 ? 0.9 : 0.6)
        } else if (view === 'tail') {
          center.set(...tip).applyMatrix4(root.matrixWorld)
          half = root.scale.x * (level > 2 ? 1.7 : 1.15)
        } else {
          const box = new T.Box3()
          const wings = []
          root.traverse((o) => o.userData.rest && o.userData.size && wings.push(o))
          const of = view === 'wing' && wings[1] ? [wings[1]] : [root]
          for (const part of of)
            part.traverseVisible((o) => {
              if (!o.isMesh || !solid(o)) return
              const p = o.geometry.attributes.position
              for (let i = 0; i < p.count; i += 5)
                box.expandByPoint(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse))
            })
          const size = box.getSize(v.clone())
          half = Math.max(size.x, size.y) * 0.53
          center.copy(box.getCenter(v)).setZ(0).applyQuaternion(camera.quaternion).add(camera.position)
          camera.position.copy(center)
          center.set(NaN, 0, 0)
        }
        half *= close
        if (!Number.isNaN(center.x)) camera.position.add(center)
        Object.assign(camera, { left: -half, right: half, top: half, bottom: -half })
        camera.updateProjectionMatrix()
        renderer.render(scene, camera)
        ctx.drawImage(renderer.domElement, col * S, row * (S + M) + M, S, S)
        ctx.fillText(`${traits.body[body]} ${level} · ${traits[gene][i]}`, col * S + 8, row * (S + M) + 17)
        scene.remove(root)
        dispose(root)
      }
    return { png: canvas.toDataURL().split(',')[1], counts }
  }, spec)
  assert.equal(errors[0], undefined)
  await writeFile(out, Buffer.from(png, 'base64'))
  console.log('wrote', out, '\n' + counts.join('\n'))
} finally {
  await browser.close()
}
