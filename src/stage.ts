import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { dragon } from './dragon.ts'
import { random, type DNA } from './dna.ts'
import { Part, dispose, finishes, type V } from './mesh.ts'

function lighting(scene: T.Scene) {
  scene.add(new T.HemisphereLight(0xfff6ff, 0xc1bbff, 0.915))
  function lamp(color: number, power: number, x: number, y: number, z: number) {
    const l = new T.DirectionalLight(color, power)
    l.position.set(x, y, z)
    scene.add(l)
    return l
  }
  const key = lamp(0xffefdb, 2.43, -4, 8, 4)
  key.castShadow = true
  key.shadow.mapSize.setScalar(2048)
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.1, far: 20 })
  key.shadow.bias = -0.00032
  key.shadow.normalBias = 0.018
  key.shadow.radius = 3
  lamp(0xa5dcff, 3.56, 3, 4, -5)
  lamp(0xffcbca, 1.01, -2, 2, -4)
  lamp(0xc6ccff, 0.555, 3, 1, 4)
}
const direction = new T.Vector3(-0.533, 0.258, 0.846).normalize()
function frame(camera: T.OrthographicCamera, root: T.Group, aspect: number, stage: boolean) {
  camera.position.copy(direction).multiplyScalar(18)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  root.updateMatrixWorld()
  const v = new T.Vector3(),
    bounds = new T.Box3()
  const modelView = new T.Matrix4()
  root.traverseVisible((o) => {
    if (!(o instanceof T.Mesh)) return
    modelView.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld)
    const pos = o.geometry.attributes.position
    for (let i = 0; i < pos.count; i++)
      bounds.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(modelView))
  })
  const mid = bounds.getCenter(v)
  const y = stage ? Math.max(1.55, mid.y - 0.36) : mid.y
  const x = stage ? mid.x * 0.61 : mid.x
  const target = new T.Vector3(x, y, 0).applyQuaternion(camera.quaternion)
  camera.position.add(target)
  const w = 2 * Math.max(bounds.max.x - x, x - bounds.min.x, stage ? 3.49 + Math.abs(x - 0.13) : 0)
  const h = 2 * Math.max(bounds.max.y - y, stage ? y + 1.217 : y - bounds.min.y)
  const size = Math.max(w / aspect, h, stage ? 5.97 : 0) * (stage ? 1.052 : 1.097)
  Object.assign(camera, {
    left: (-size * aspect) / 2,
    right: (size * aspect) / 2,
    top: size / 2,
    bottom: -size / 2,
    zoom: 1,
  })
  camera.updateProjectionMatrix()
  return target
}
function dais(m: ReturnType<typeof finishes>, c: ReturnType<typeof dragon>['c']) {
  const part = new Part(),
    rand = random(137)
  function disk(r1: number, r2: number, y: number, h: number, col: number) {
    const g = new T.CylinderGeometry(r1, r2, h, 96)
    part.add(g.translate(0.13, y - h / 2, 0), new T.Color(col))
  }
  disk(3.23, 3.39, -0.016, 0.117, 0x28293e)
  // A matte altar with a radial falloff and soft contact shadows.
  const floor = new T.RingGeometry(0.001, 3.223, 146, 68)
  floor.rotateX(-Math.PI / 2).translate(0.13, -0.011, 0)
  part.add(
    floor,
    (u, v) => {
      const x = (u - 0.5) * 6.45 + 0.13,
        z = (v - 0.5) * 6.45
      const shade = (cx: number, cz: number, w: number, h: number) =>
        Math.exp(-((x - cx) ** 2 / w ** 2 + (z - cz) ** 2 / h ** 2))
      let ao = 1 - 0.72 * shade(0.2, 0, 1.97, 1.04) - 0.46 * shade(1.78, 0.53, 0.88, 0.446)
      for (const i of [-1, 1])
        for (const j of [-1, 1]) ao -= 0.61 * shade(i * 0.718 - 0.087, j * 0.61, 0.454, 0.288)
      const base = new T.Color(0x36374d).lerp(c.dark, 0.18)
      const rad = Math.hypot(x - 0.13, z)
      return base.multiplyScalar(
        Math.max(0.048, ao) *
          (0.68 + 0.085 * rand()) *
          (1 - 0.41 * Math.exp(-((rad - 2.72) ** 2) / 0.059)),
      )
    },
    'stone',
  )
  disk(3.394, 3.37, -0.133, 0.08, 0x202338)
  disk(3.375, 3.18, -0.213, 0.17, 0x191b30)
  disk(3.175, 2.99, -0.383, 0.125, 0x121426)
  for (const r of [2.958, 3.105, 3.39]) {
    part.add(
      new T.TorusGeometry(r, 0.008, 6, 160)
        .rotateX(-Math.PI / 2)
        .translate(0.13, r > 3.3 ? -0.156 : -0.003, 0),
      c.light.clone().multiplyScalar(0.66),
      'light',
    )
  }
  for (let j = 0; j < 60; j++) {
    const a = (Math.PI * 2 * j) / 60
    part.oval(
      [0.13 + 3.032 * Math.cos(a), 0.003, 3.032 * Math.sin(a)],
      [j % 5 ? 0.014 : 0.065, 0.012, j % 5 ? 0.029 : 0.067],
      c.light,
      [0, -a, 0],
      'light',
      6,
    )
  }
  // Outcrops leave the front clear and pick up the current element.
  for (const a of [-2.85, -1.9, -0.45, 0.038, 2.73]) {
    for (let i = 0; i < 8; i++) {
      const angle = a + rand() * 0.264,
        r = 2.596 + rand() * 0.35
      const b: V = [0.13 + Math.cos(angle) * r, -0.048, Math.sin(angle) * r]
      const height = 0.116 + rand() * 0.518
      const rock: V = [b[0] + 0.146 * rand(), height, b[2] - 0.12 * rand()]
      if (i < 3)
        part.tube(
          [b, [b[0], 0.047, b[2]], [rock[0], height * 0.78, rock[2]], rock],
          [0.122, 0.106, 0.075, 0],
          [c.dark, c.skin, c.light],
          1,
          [0, 0, 1],
          'facet',
          5,
          5,
        )
      else
        part.oval(
          b,
          [0.178, 0.078 + rand() * 0.141, 0.179],
          new T.Color(0x50556a),
          [0, angle, 0],
          'satin',
          6,
        )
    }
  }
  return part.finish(m)
}
function dust() {
  const g = new T.BufferGeometry(),
    pts = [],
    rand = random(588)
  for (let i = 0; i < 246; i++) pts.push(rand() * 17 - 8, rand() * 9 - 2, rand() * 14 - 7)
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  return new T.Points(
    g,
    new T.PointsMaterial({ size: 2, transparent: true, opacity: 0.38, depthWrite: false }),
  )
}
export function studio(host: HTMLElement) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  const canvas = renderer.domElement
  host.append(canvas)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const mat = finishes(),
    stage = new T.Scene(),
    cam = new T.OrthographicCamera(-4, 4, 3, -3, 0.1, 60)
  const controls = new OrbitControls(cam, canvas)
  controls.enablePan = false
  controls.enableDamping = true
  controls.dampingFactor = 0.13
  controls.minZoom = 0.56
  controls.maxZoom = 3.2
  controls.minPolarAngle = 0.2
  controls.maxPolarAngle = Math.PI * 0.499
  controls.rotateSpeed = 0.56
  controls.autoRotateSpeed = 1.08
  const particles = dust()
  stage.add(particles)
  lighting(stage)
  const flat = new T.MeshBasicMaterial({ color: 0x101221, side: T.DoubleSide })
  let current: ReturnType<typeof dragon>, base: T.Group
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let last = 0,
    t = 0,
    mono = false
  function fit() {
    if (!current) return
    current.pose(0)
    controls.reset()
    controls.target.copy(frame(cam, current.root, host.clientWidth / host.clientHeight, true))
    controls.update(0)
    render()
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(2, Math.max(1.35, devicePixelRatio)))
    renderer.setSize(w, h, false)
    fit()
  }
  resize()
  new ResizeObserver(resize).observe(host)
  function show(d: DNA, reset = true) {
    if (current) {
      dispose(current.root)
      dispose(base)
    }
    current = dragon(d, mat)
    base = dais(mat, current.c)
    stage.add(current.root, base)
    particles.material.color.copy(current.c.light)
    host.style.setProperty('--glow', '#' + current.c.skin.getHexString())
    if (reset) fit()
    else render()
  }
  function render() {
    if (!current) return
    current.sparkles.visible = particles.visible = base.visible = !mono
    stage.overrideMaterial = mono ? flat : null
    current.pose(t)
    particles.rotation.y = t * 0.026
    renderer.render(stage, cam)
  }
  renderer.setAnimationLoop((now) => {
    if (document.hidden || !current) return
    const dt = Math.min(0.06, (now - last) / 1000)
    if (dt < 0.016) return
    last = now
    if (!motion.matches) t += dt
    if (controls.update(dt) || !motion.matches) render()
  })
  // Draw thumbnails with the same lighting. One offscreen context serves the entire gallery.
  const small = new T.WebGLRenderer({ alpha: true, antialias: true })
  const scene = new T.Scene(),
    lens = cam.clone()
  lighting(scene)
  small.setSize(320, 232)
  function thumb(d: DNA) {
    const model = dragon(d, mat, true)
    scene.add(model.root)
    frame(lens, model.root, 320 / 232, false)
    small.render(scene, lens)
    const url = small.domElement.toDataURL('image/webp', 0.93)
    dispose(model.root)
    return url
  }
  // Fit the union once so all growth portraits use the very same lens
  // and floor line, including long tails and unusual wing spans.
  function portraits(rows: DNA[]) {
    const family = new T.Group()
    const roots = rows.map((row) => dragon(row, mat, true).root)
    family.add(...roots)
    frame(lens, family, 1, false)
    small.setSize(512, 512)
    scene.add(family)
    try {
      return roots.map((root) => {
        for (const r of roots) r.visible = r === root
        small.render(scene, lens)
        return small.domElement.toDataURL('image/webp', 0.95)
      })
    } finally {
      dispose(family)
      small.setSize(320, 232)
    }
  }
  return {
    portraits,
    fit,
    show,
    thumb,
    rotate(on: boolean) {
      controls.autoRotate = on
    },
    silhouette(on: boolean) {
      mono = on
      host.classList.toggle('mono', on)
      render()
    },
    exportPNG(name: string) {
      render()
      const link = document.createElement('a')
      link.download = name + '.png'
      link.href = canvas.toDataURL()
      link.click()
    },
  }
}
