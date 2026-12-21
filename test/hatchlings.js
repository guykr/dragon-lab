// Compare the same three seed models from the front quarter, profile and rear quarter.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

const lab = new URL('/hatchlings.html', process.env.LAB_URL || 'http://127.0.0.1:5188/')
if (!['http:', 'https:'].includes(lab.protocol)) throw new Error('This capture needs a running Vite server')
await mkdir('previews', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.route('**/hatchlings.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
  )
  await page.goto(lab.href)
  const hd = process.argv.includes('--fidelity')
  const sheets = await page.evaluate(async (hd) => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { lighting, contactShadow } = await import('/src/stage.ts')
    const { dragon } = await import('/src/dragon.ts')
    const { hatchlings } = await import('/src/dna.ts')
    const { finishes, dispose } = await import('/src/mesh.ts')
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: hd })
    const scene = new T.Scene()
    const key = lighting(scene)
    renderer.shadowMap.enabled = true
    if (!hd) renderer.setClearColor(0xfffefd)
    const m = finishes()
    const { createRefiner, samples } = await import('/src/fidelity.ts')
    const refiner = hd ? createRefiner(renderer, m) : null
    const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 50)

    const models = hatchlings.map((d) => dragon(d, m))
    const sheets = {}
    const shadow = contactShadow()
    scene.add(shadow.mesh)
    const width = 540,
      height = 510
    renderer.setSize(width * 1.5, height * 1.5)
    const canvas = document.createElement('canvas')
    canvas.width = width * 3
    canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fffefd'
    for (const [name, theta] of [
      ['hatchlings', -2.403],
      ['side', -0.099],
      ['rear', 2.42],
      ['hatchling-faces', -0.872],
      ['paws', -0.725],
      ['hatchling-blink', -0.872],
    ]) {
      for (const [i, { root, head, pose }] of models.entries()) {
        // Mirror the stance for the right-facing plate, keeping the gaze toward the lens.
        root.scale.z = name === 'hatchlings' ? -root.scale.x : root.scale.x
        scene.add(root)
        shadow.update(root)
        camera.position.set(Math.sin(theta), 0.086, Math.cos(theta)).multiplyScalar(15)
        camera.lookAt(0, 0, 0)
        camera.updateMatrixWorld()
        const box = new T.Box3()
        const v = new T.Vector3()
        root.traverseVisible((obj) => {
          if (!obj.isMesh) return
          const mat = new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse, obj.matrixWorld)
          const pos = obj.geometry.getAttribute('position')
          for (let k = 0; k < pos.count; k++)
            box.expandByPoint(v.fromBufferAttribute(pos, k).applyMatrix4(mat))
        })
        const size = Math.max(
          (box.max.x - box.min.x) * 1.045,
          ((box.max.y - box.min.y) * 1.16 * width) / height,
          [4.71, 4.98, 4.59][i],
        )
        camera.left = -size / 2
        camera.right = size / 2
        camera.bottom = box.min.y - size * 0.082
        camera.top = camera.bottom + (size * height) / width
        camera.position.add(
          new T.Vector3((box.min.x + box.max.x) / 2, 0, 0).applyQuaternion(camera.quaternion),
        )
        if (name === 'hatchling-blink') pose(2.21)
        if (name === 'hatchling-faces' || name === 'hatchling-blink' || name === 'paws') {
          const target = head.localToWorld(new T.Vector3(-0.105, 0.204, 0))
          const feet = name === 'paws'
          if (feet) target.set(i === 1 ? -0.223 : -0.64, 0.584, 0.32)
          const half = feet ? 0.936 : 1.445 * head.getWorldScale(new T.Vector3()).x
          camera.position
            .set(Math.sin(theta), feet ? 0.182 : 0.071, Math.cos(theta))
            .multiplyScalar(15)
            .add(target)
          camera.lookAt(target)
          Object.assign(camera, {
            left: -half,
            right: half,
            bottom: (-half * height) / width,
            top: (half * height) / width,
          })
        }
        camera.updateProjectionMatrix()
        if (refiner) for (let i = 0; i < samples; i++) refiner.sample(scene, camera, root, key, i)
        else renderer.render(scene, camera)
        if (hd) ctx.fillRect(width * i, 0, width, height)
        ctx.drawImage(renderer.domElement, width * i, 0, width, height)
        scene.remove(root)
      }
      sheets[hd ? 'hd-' + name : name] = canvas.toDataURL().split(',')[1]
    }
    models.forEach(({ root }) => dispose(root))
    return sheets
  }, hd)
  assert.deepEqual(errors, [])
  for (const [name, png] of Object.entries(sheets))
    await writeFile('previews/' + name + '.png', Buffer.from(png, 'base64'))
} finally {
  await browser.close()
}
