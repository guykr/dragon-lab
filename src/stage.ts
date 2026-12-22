import * as T from 'three'
import { createRefiner, samples } from './fidelity.ts'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { dragon } from './dragon.ts'
import { performer, taps, touched } from './gestures.ts'
import { auras, bursts } from './sparks.ts'
import { random, maturity, type DNA } from './dna.ts'
import { Part, dispose, finishes, type V } from './mesh.ts'
import { builder } from './builder.ts'
import { egg } from './egg.ts'
import { replay } from './tape.ts'

export function lighting(scene: T.Scene) {
  scene.add(new T.HemisphereLight(0xfff8ee, 0xe6c5a3, 0.674))
  function lamp(color: number, power: number, x: number, y: number, z: number) {
    const l = new T.DirectionalLight(color, power)
    l.position.set(x, y, z)
    scene.add(l)
    return l
  }
  const key = lamp(0xfff0dd, 3.47, -4.2, 7, 4.6)
  key.castShadow = true
  key.shadow.mapSize.setScalar(2048)
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.1, far: 20 })
  key.shadow.bias = -0.00032
  key.shadow.normalBias = 0.018
  key.shadow.radius = 4.5
  lamp(0xc3d9ff, 2.14, 3, 4, -5)
  lamp(0xffd3a1, 3.46, -1.5, 2.7, -5.5)
  lamp(0xc6dcff, 0.34, 3, 1, 4)
  return key
}
const direction = new T.Vector3(-0.533, 0.184, 0.846).normalize()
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
  const size = Math.max(w / aspect, h, stage ? 5.97 : 0) * (stage ? 1.065 : 1.218)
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
// A low-frequency contact shadow supplements the narrow directional shadow.
// Sample the actual model because stance and foot count vary by age and species.
export function contactShadow() {
  const size = 256,
    width = 18
  const pixels = new Uint8Array(size * size * 4)
  const map = new T.DataTexture(pixels, size, size)
  map.magFilter = map.minFilter = T.LinearFilter
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, width),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = -0.014
  const point = new T.Vector3()
  function update(root: T.Group) {
    const weights = new Float32Array(size * size)
    root.updateMatrixWorld()
    root.traverseVisible((o) => {
      if (!(o instanceof T.Mesh)) return
      const pos = o.geometry.attributes.position
      for (let k = 0; k < pos.count; k += 17) {
        point.fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld)
        if (point.y > 2.1) continue
        const cx = size * (0.5 + point.x / width),
          cy = size * (0.5 - point.z / width)
        const r = ((0.177 + 0.41 * Math.max(0, point.y)) * size) / width
        const density = 0.00171 / (0.225 + Math.max(0, point.y)) ** 3
        for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(size - 1, cx + r); i++)
          for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(size - 1, cy + r); j++)
            weights[i + size * j] +=
              density * Math.max(0, 1 - ((i - cx) ** 2 + (j - cy) ** 2) / (r * r)) ** 2
      }
    })
    for (let i = 0; i < weights.length; i++) {
      pixels[i * 4] = 32
      pixels[i * 4 + 1] = 22
      pixels[i * 4 + 2] = 28
      pixels[i * 4 + 3] = Math.round(169 * (1 - Math.exp(-weights[i])))
    }
    map.needsUpdate = true
  }
  return { mesh, update }
}
export type Focus = 'body' | 'face'
export function studio(
  host: HTMLElement,
  progress: (completed: number, total: number) => void,
  attend: (focus: Focus) => void,
) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  })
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
  const floor = new T.Mesh(
    new T.PlaneGeometry(50, 50),
    new T.ShadowMaterial({ opacity: 0.127, color: 0x332534, depthWrite: false }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.022
  floor.receiveShadow = true
  const contact = contactShadow()
  stage.add(floor, contact.mesh)
  const particles = dust()
  stage.add(particles)
  const key = lighting(stage)
  const flat = new T.MeshBasicMaterial({ color: 0x101221, side: T.DoubleSide })
  let current: ReturnType<typeof dragon>, base: T.Group
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let last = 0,
    t = 0,
    closeup = false,
    day = false,
    mono = false
  let quality = false,
    completed = 0,
    settleAt = 0,
    dirty = false
  let refiner: ReturnType<typeof createRefiner> | undefined
  function invalidate() {
    if (quality && !dirty) progress(0, samples)
    dirty = true
  }
  const act = performer(),
    burst = bursts()
  stage.add(burst.points)
  let shown: DNA
  const pointer = new T.Vector2()
  let hovering = false
  function releaseGaze() {
    hovering = false
  }
  function aim(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || event.buttons || quality || mono || motion.matches)
      return releaseGaze()
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return releaseGaze()
    pointer.set(
      (2 * (event.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (event.clientY - rect.top)) / rect.height,
    )
    // OrbitControls can deliver the release outside the captured canvas.
    hovering = Math.abs(pointer.x) <= 1 && Math.abs(pointer.y) <= 1
  }
  canvas.addEventListener('pointermove', aim)
  canvas.addEventListener('pointerup', aim)
  canvas.addEventListener('pointerenter', aim)
  for (const event of ['pointerdown', 'pointerleave', 'pointercancel'])
    canvas.addEventListener(event, releaseGaze)
  window.addEventListener('blur', releaseGaze)
  motion.addEventListener('change', () => {
    releaseGaze()
    invalidate()
  })
  // Zooming glides between the whole body and the face. Remember where each is
  // and half the height that frames it.
  const home = new T.Vector3(),
    visage = new T.Vector3(),
    probe = cam.clone()
  let wide = 1,
    tight = 1,
    focus: Focus | undefined,
    fitting = false
  function locate(aspect: number) {
    const { head, portrait, age } = current
    head.updateWorldMatrix(true, false)
    visage
      .set(...(portrait?.at ?? ([-0.28, 0.012 + 0.507 * age, 0] as const)))
      .applyMatrix4(head.matrixWorld)
    const scale = head.getWorldScale(new T.Vector3())
    // Account for a high vault and horns even when the cheeks are narrow.
    const extent = Math.max(scale.z, scale.y * (1 + 0.12 * age))
    tight = portrait
      ? portrait.half * scale.y * Math.max(1, 1.02 / aspect)
      : Math.max((1.35 + 0.65 * age) * extent, ((1.55 + 0.43 * age) * scale.x) / aspect)
  }
  const shift = new T.Vector3()
  function follow() {
    if (!current || fitting) return
    const half = cam.top / cam.zoom
    const near = Math.log(tight * 1.15),
      far = Math.max(near + 0.01, Math.log(wide * 0.92))
    shift
      .lerpVectors(visage, home, T.MathUtils.smoothstep(Math.log(half), near, far))
      .sub(controls.target)
    cam.position.add(shift)
    controls.target.add(shift)
    // Leave a margin around the switch, so the controls never flicker.
    const middle = Math.sqrt(tight * wide)
    const next = half < middle * 0.94 ? 'face' : half > middle * 1.06 ? 'body' : (focus ?? 'body')
    if (next === focus) return
    focus = next
    closeup = next === 'face'
    attend(next)
  }
  controls.addEventListener('change', () => {
    follow()
    invalidate()
  })
  function fit() {
    if (!current) return
    current.pose(0)
    // Resetting passes through states that are not a choice of framing.
    fitting = true
    controls.reset()
    const aspect = host.clientWidth / host.clientHeight
    locate(aspect)
    const lens = closeup ? probe : cam
    home.copy(frame(lens, current.root, aspect, !day && !mono))
    wide = lens.top
    controls.minZoom = closeup ? Math.min(0.56, (0.9 * tight) / wide) : 0.56
    controls.maxZoom = closeup ? 3.2 : Math.max(3.2, (1.6 * wide) / tight)
    if (closeup) {
      const half = tight
      cam.position
        .set(-0.64 + 0.13 * current.age, 0.11, 0.785)
        .normalize()
        .multiplyScalar(18)
        .add(visage)
      controls.target.copy(visage)
      Object.assign(cam, {
        left: -half * aspect,
        right: half * aspect,
        top: half,
        bottom: -half,
        zoom: 1,
      })
      cam.updateProjectionMatrix()
    } else controls.target.copy(home)
    controls.update(0)
    fitting = false
    follow()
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
  // Stills, silhouettes and reduced motion hold the resting pose. A soft glow
  // around the canvas takes the place of a gesture there. It is drawn by the
  // page, so it neither restarts a still nor reaches an exported image.
  const resting = () => quality || mono || motion.matches
  function glow(power: number) {
    const color = auras[shown.element]
    const halo = (radius: number, strength: number) =>
      `drop-shadow(0 0 ${radius}px color-mix(in srgb, ${color} ${strength}%, transparent))`
    canvas.animate(
      {
        filter: [[0, 0], [1, 100], [1, 80], [0, 0]].map(
          ([r, a]) => halo(9 * r, 0.7 * a * power) + ' ' + halo(30 * r, a * power),
        ),
      },
      { duration: 1700, easing: 'ease-in-out' },
    )
  }
  function breathe() {
    const { head, root } = current
    const jaw = head.getObjectByName('Jaw')
    const bite = root.getObjectByName('Bite')
    if (!jaw || !(bite instanceof T.Mesh)) return
    const ahead = new T.Vector3(-1, 0.3, 0).transformDirection(head.matrixWorld)
    // The lower jaw runs from its hinge to the lips.
    bite.geometry.boundingBox ?? bite.geometry.computeBoundingBox()
    const { min, max } = bite.geometry.boundingBox!
    const length = (max.x - min.x) * root.scale.x
    const mouth = jaw.getWorldPosition(new T.Vector3()).addScaledVector(ahead, 0.8 * length)
    burst.breath(shown.element, shown.seed, mouth, ahead, Math.max(0.5, length), 0.72)
  }
  // The dragon that was saved may still be on its way to the screen.
  async function celebrate(size = 1) {
    await waiting
    if (!current) return
    if (resting()) return glow(1)
    act.play('celebrate')
    const crown = current.head.getWorldPosition(new T.Vector3())
    // Center it over the shoulders, or on the face when the camera is close.
    if (!closeup) crown.x *= 0.6
    burst.celebrate(shown.element, shown.seed, crown, size * Math.min(1.35, (0.36 * cam.top) / cam.zoom))
  }
  taps(canvas, (x, y, touch) => {
    if (!current || quality || mono) return
    const rect = canvas.getBoundingClientRect()
    const spot = new T.Vector2((2 * (x - rect.left)) / rect.width - 1, 1 - (2 * (y - rect.top)) / rect.height)
    const reach = (2 * (touch ? 18 : 9)) / rect.height
    const at = touched(current.root, cam, spot, reach, rect.width / rect.height)
    if (!at) return
    if (motion.matches) return glow(0.6)
    if (act.play() === 'roar') breathe()
    const toward = cam.getWorldDirection(new T.Vector3()).negate()
    burst.touch(shown.element, shown.seed, at, toward, Math.min(1.5, (0.42 * cam.top) / cam.zoom))
  })
  // The dragon on screen stays until its successor is ready. Only the latest
  // request counts, and a new framing it asked for carries over.
  const sculptor = builder()
  let request = 0,
    waiting: Promise<void> | undefined,
    refit = false
  // An egg takes the stage while its dragon is built. It opens when both the
  // dragon and the knocking are done.
  let shell:
    | { egg: ReturnType<typeof egg>; age: number; open?: number; due: Promise<void>; ready: () => void }
    | undefined
  const closed = () => !!shell && shell.open === undefined
  function discard() {
    if (!shell) return
    const old = shell
    shell = undefined
    stage.remove(old.egg.group)
    old.egg.dispose()
    if (current) current.root.visible = true
    old.ready()
  }
  // Resolves once the dragon is on screen. Close-ups and still modes skip the egg.
  async function hatch(d: DNA, crack: () => void) {
    discard()
    if (current && !resting() && !closeup && !document.hidden) {
      let ready = () => {}
      const due = new Promise<void>((done) => (ready = done))
      burst.clear()
      shell = { egg: egg(d), age: 0, due, ready }
      shell.egg.group.position.x = 0.13
      stage.add(shell.egg.group)
      current.root.visible = false
    }
    show(d, true, true)
    const mine = request
    while (waiting) await waiting
    if (mine !== request) return false
    if (shell) shell.open = 0
    crack()
    void celebrate(d.mutation ? 1.35 : 1)
    return true
  }
  function show(d: DNA, reset = true, hatching = false) {
    if (!hatching) discard()
    const id = ++request,
      dna = { ...d }
    refit ||= reset
    sculptor.clear()
    invalidate()
    host.setAttribute('aria-busy', 'true')
    waiting = sculptor.build(dna).then(async (tape) => {
      if (hatching && id === request) await shell?.due
      if (id !== request) return waiting
      waiting = undefined
      host.setAttribute('aria-busy', 'false')
      const fresh = refit
      refit = false
      present(dna, replay(tape, () => dragon(dna, mat)), fresh)
    })
  }
  function present(d: DNA, next: ReturnType<typeof dragon>, reset: boolean) {
    if (act.meet(d)) burst.clear()
    shown = d
    if (current) {
      dispose(current.root)
      dispose(base)
    }
    current = next
    base = dais(mat, current.c)
    base.scale.setScalar(1 + 0.176 * maturity(d))
    contact.update(current.root)
    stage.add(current.root, base)
    particles.material.color.copy(current.c.light)
    host.style.setProperty('--glow', '#' + current.c.skin.getHexString())
    if (reset) fit()
    else {
      locate(host.clientWidth / host.clientHeight)
      follow()
      render()
    }
  }
  // An export asks for a still, so it never catches a gesture midway.
  function render(dt = 0, still = false) {
    if (!current) {
      if (quality) progress(0, samples)
      return
    }
    current.sparkles.visible = !mono
    for (const spark of [...current.accents, ...current.glows]) spark.visible = !mono
    floor.visible = day && !mono
    contact.mesh.visible = floor.visible && !closed()
    particles.visible = base.visible = !mono && !day
    stage.overrideMaterial = mono ? flat : null
    // Hold a neutral, open-eyed pose during a photograph. Never blend
    // different poses, cameras, models or canvas sizes into one image.
    const live = !resting()
    act.hold(!live)
    if (!live && burst.active) burst.clear()
    burst.points.visible = live && !still
    const gesture = still ? undefined : act.motion()
    // The painted contact shadow softens while the feet leave the ground.
    contact.mesh.material.opacity = 1 - Math.min(0.55, 2.6 * Math.max(0, gesture?.lift ?? 0))
    current.pose(
      quality || motion.matches ? 0 : t,
      live ? { camera: cam, pointer: hovering ? pointer : null, dt } : undefined,
      gesture,
    )
    particles.rotation.y = (quality ? 0 : t) * 0.026
    dirty = false
    completed = 0
    settleAt = performance.now() + 160
    if (quality) progress(0, samples)
    renderer.render(stage, cam)
  }
  renderer.setAnimationLoop((now) => {
    if (document.hidden || !current) return
    const dt = Math.min(0.06, (now - last) / 1000)
    if (dt < 0.016) return
    last = now
    if (!quality && !motion.matches) t += dt
    if (shell) {
      shell.age += dt
      if (shell.open !== undefined) shell.open += dt
      if (shell.age > 1.3) shell.ready()
      shell.egg.update(shell.age, shell.open)
      if (resting() || (shell.open ?? 0) > 1) discard()
    }
    if (!resting()) {
      burst.advance(dt)
      if (act.advance(dt, hovering) === 'roar') breathe()
    }
    // Browser tests watch this attribute.
    const doing = act.current ?? ''
    if (host.dataset.gesture !== doing) host.dataset.gesture = doing
    const moving = controls.update(dt)
    if (moving || dirty || (!quality && !motion.matches)) render(dt)
    else if (quality && !waiting && completed < samples && now >= settleAt) {
      refiner ??= createRefiner(renderer, mat)
      refiner.sample(stage, cam, current.root, key, completed)
      progress(++completed, samples)
    }
  })
  // Draw thumbnails with the same lighting. One offscreen context serves the entire gallery.
  const assistant = builder()
  const small = new T.WebGLRenderer({ alpha: true, antialias: true })
  const scene = new T.Scene(),
    lens = cam.clone()
  lighting(scene)
  small.setSize(320, 232)
  async function thumb(d: DNA) {
    const tape = await assistant.build(d, true)
    const model = replay(tape, () => dragon(d, mat, true))
    scene.add(model.root)
    frame(lens, model.root, 320 / 232, false)
    small.render(scene, lens)
    const url = small.domElement.toDataURL('image/webp', 0.93)
    dispose(model.root)
    return url
  }
  function eggThumb(d: DNA) {
    const one = egg(d)
    one.update(0)
    scene.add(one.group)
    frame(lens, one.group, 320 / 232, false)
    small.render(scene, lens)
    const url = small.domElement.toDataURL('image/webp', 0.93)
    scene.remove(one.group)
    one.dispose()
    return url
  }
  const studyShadow = contactShadow()
  // Reuse one context and keep only the encoded image between cells.
  async function study(d: DNA, face: boolean) {
    const tape = await assistant.build(d)
    const { root, head } = replay(tape, () => dragon(d, mat))
    // Use the same three-quarter angle at each age of a given lineage.
    root.rotation.y = d.body === 10 ? 0.334 : d.body === 11 ? 0.211 : d.body === 12 ? 0.014 : 0.15
    const aspect = 800 / 616
    scene.add(root)
    try {
      small.setSize(800, 616)
      small.shadowMap.enabled = true
      const center = frame(lens, root, aspect, false)
      lens.zoom = 1.106
      if (face) {
        const aim = head.localToWorld(new T.Vector3(-0.34, 0.27, 0))
        lens.position.add(aim.sub(center))
        lens.zoom =
          (lens.top - lens.bottom) /
          ((2.72 + 0.88 * maturity(d)) * head.getWorldScale(new T.Vector3()).z)
      } else {
        studyShadow.update(root)
        scene.add(studyShadow.mesh)
      }
      lens.updateProjectionMatrix()
      small.render(scene, lens)
      const height = (lens.top - lens.bottom) / lens.zoom
      const y = center.dot(new T.Vector3(0, 1, 0).applyQuaternion(lens.quaternion))
      return {
        url: small.domElement.toDataURL('image/webp', 0.96),
        above: height / 2 + y,
        below: height / 2 - y,
      }
    } finally {
      studyShadow.mesh.removeFromParent()
      dispose(root)
      small.shadowMap.enabled = false
      small.setSize(320, 232)
    }
  }
  // Fit the union once so all growth portraits use the very same lens
  // and floor line, including long tails and unusual wing spans.
  async function portraits(rows: DNA[]) {
    const tapes = await Promise.all(rows.map((row) => assistant.build(row, true)))
    const family = new T.Group()
    const roots = rows.map((row, i) => replay(tapes[i], () => dragon(row, mat, true)).root)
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
    study,
    portraits,
    invalidate,
    fit,
    show,
    hatch,
    celebrate,
    thumb,
    eggThumb,
    portrait(on: boolean) {
      closeup = on
      fit()
    },
    rotate(on: boolean) {
      controls.autoRotate = on
    },
    light(on: boolean) {
      day = on
      host.classList.toggle('day', day)
      fit()
    },
    silhouette(on: boolean) {
      releaseGaze()
      mono = on
      host.classList.toggle('mono', on)
      render()
    },
    fidelity(on: boolean) {
      releaseGaze()
      quality = on
      if (!on) {
        refiner?.release()
        progress(0, 0)
      }
      render()
    },
    async exportPNG(name: string) {
      await waiting
      if (!quality) render(0, true)
      else if (completed < samples || dirty) return
      const link = document.createElement('a')
      link.download = name + '.png'
      link.href = canvas.toDataURL()
      link.click()
      if (!quality) render()
    },
  }
}
