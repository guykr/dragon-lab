import * as T from 'three'
import { createRefiner, samples } from './fidelity.ts'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { dragon } from './dragon.ts'
import { pace, rises, walk } from './gait.ts'
import { blend, performer, stillness, taps, touched, type Motion } from './gestures.ts'
import { closeOf, hold, standsFor, type PoseName } from './poses.ts'
import { paint, ratio, shapes, type Scene, type Shape } from './backdrop.ts'
import { auras, bursts } from './sparks.ts'
import { random, maturity, type DNA } from './dna.ts'
import { Part, dispose, finishes, solid, type V } from './mesh.ts'
import { builder } from './builder.ts'
import { diorama, veil } from './diorama.ts'
import { governor } from './governor.ts'
import { groomed, isHair } from './groom.ts'
import { afar } from './scales.ts'
import { thinned, wear } from './thin.ts'
import { shade, tiers } from './tiers.ts'
import { egg } from './egg.ts'
import { replay } from './tape.ts'
import { trail } from './trail.ts'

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
// Half the height that shows a hatchling's pedestal.
const standing = (5.97 * 1.065) / 2
const direction = new T.Vector3(-0.533, 0.184, 0.846).normalize()
// A held pose bends the skin, so `posed` measures it as drawn, from any side.
// Its picture may include the pedestal.
type Posed = { from?: T.Vector3; base?: T.Group }
function frame(camera: T.OrthographicCamera, root: T.Group, aspect: number, stage: boolean, posed?: Posed) {
  camera.position.copy(posed?.from ?? direction).multiplyScalar(18)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  root.updateMatrixWorld()
  const v = new T.Vector3(),
    bounds = new T.Box3()
  const modelView = new T.Matrix4()
  const measure = (o: T.Object3D) => {
    if (!solid(o)) return
    modelView.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld)
    const pos = o.geometry.attributes.position
    for (let i = 0; i < pos.count; i += posed ? 5 : 1)
      bounds.expandByPoint((posed ? o.getVertexPosition(i, v) : v.fromBufferAttribute(pos, i)).applyMatrix4(modelView))
  }
  root.traverseVisible(measure)
  posed?.base?.updateMatrixWorld()
  posed?.base?.traverse(measure)
  const mid = bounds.getCenter(v)
  const y = stage ? Math.max(1.55, mid.y - 0.36) : mid.y
  const x = stage ? mid.x * 0.61 : mid.x
  const target = new T.Vector3(x, y, 0).applyQuaternion(camera.quaternion)
  camera.position.add(target)
  const w = 2 * Math.max(bounds.max.x - x, x - bounds.min.x, stage ? 3.49 + Math.abs(x - 0.13) : 0)
  const h = 2 * Math.max(bounds.max.y - y, stage ? y + 1.217 : y - bounds.min.y)
  const size = Math.max(w / aspect, h, stage ? 5.97 : 0) * (stage ? 1.065 : posed?.base ? 1.1 : 1.218)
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
// Half the height that shows all of a dragon to a camera looking at `at`.
function reach(camera: T.Camera, at: T.Vector3, root: T.Group, aspect: number) {
  camera.updateMatrixWorld()
  root.updateMatrixWorld()
  const mid = at.clone().applyMatrix4(camera.matrixWorldInverse),
    modelView = new T.Matrix4(),
    v = new T.Vector3()
  let half = 0
  root.traverseVisible((o) => {
    if (!solid(o)) return
    modelView.multiplyMatrices(camera.matrixWorldInverse, o.matrixWorld)
    const pos = o.geometry.attributes.position
    for (let i = 0; i < pos.count; i += 5) {
      v.fromBufferAttribute(pos, i).applyMatrix4(modelView).sub(mid)
      half = Math.max(half, Math.abs(v.y), Math.abs(v.x) / aspect)
    }
  })
  return half
}
// Point `at` the face, and return half the height that frames it.
export function spot({ head, portrait, age }: ReturnType<typeof dragon>, aspect: number, at: T.Vector3) {
  head.updateWorldMatrix(true, false)
  at
    .set(...(portrait?.at ?? ([-0.28, 0.012 + 0.507 * age, 0] as const)))
    .applyMatrix4(head.matrixWorld)
  const scale = head.getWorldScale(new T.Vector3())
  // Account for a high vault and horns even when the cheeks are narrow.
  const extent = Math.max(scale.z, scale.y * (1 + 0.12 * age))
  return portrait
    ? portrait.half * scale.y * Math.max(1, 1.02 / aspect)
    : Math.max((1.35 + 0.65 * age) * extent, ((1.55 + 0.43 * age) * scale.x) / aspect)
}
// Aim a camera at the head, `close` times as wide as the face, with room for horns.
export function closeup(camera: T.OrthographicCamera, model: ReturnType<typeof dragon>, aspect: number, close: number, from = direction) {
  const at = new T.Vector3(),
    half = close * spot(model, aspect, at)
  at.y += 0.1 * half
  camera.position.copy(from).multiplyScalar(18).add(at)
  camera.lookAt(at)
  Object.assign(camera, { top: half, bottom: -half, left: -half * aspect, right: half * aspect, zoom: 1 })
  camera.updateProjectionMatrix()
  return at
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
      if (!solid(o)) return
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
// Expose one posed dragon away from the viewer, for its card: once standing in
// the world of its element, and once alone, so that a card can let a wing or a
// horn reach over the edge of the art.
// A close-up is cut off by the window, so nothing of it reaches out. It is still
// exposed alone once, for the outline that the air behind it follows.
export type Sitting = { place: HTMLCanvasElement; figure?: HTMLCanvasElement }
export const exposures = 2 * samples + 1,
  closeExposures = samples + 1
// The empty share of a picture under its subject.
function below(picture: HTMLCanvasElement) {
  const [w, h] = [72, 96],
    small = Object.assign(document.createElement('canvas'), { width: w, height: h }),
    ctx = small.getContext('2d')!
  ctx.drawImage(picture, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, w, h)
  for (let i = data.length - 1; i > 0; i -= 4) if (data[i] > 90) return 1 - (Math.floor(i / 4 / w) + 1) / h
  return 0
}
// A soft halo in the shape of a dragon, and how light that dragon is at its edges.
const halo = { w: 158, h: 138, near: 3, wide: 13 }
function outline(picture: HTMLCanvasElement) {
  const { w, h } = halo,
    small = Object.assign(document.createElement('canvas'), { width: w, height: h }),
    ctx = small.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(picture, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, w, h),
    // Row zero of a texture is at the bottom.
    solid = Float32Array.from({ length: w * h }, (_, i) => data[4 * ((h - 1 - Math.floor(i / w)) * w + (i % w)) + 3] / 255)
  // Three box blurs in a row come close to a round one.
  const blur = (from: Float32Array, r: number) => {
    let now = from
    for (let pass = 0; pass < 6; pass++) {
      const next = new Float32Array(w * h),
        [n, m, along, across] = pass % 2 ? [h, w, w, 1] : [w, h, 1, w]
      for (let line = 0; line < m; line++) {
        const at = (k: number) => line * across + Math.min(n - 1, Math.max(0, k)) * along
        let sum = 0
        for (let k = -r; k <= r; k++) sum += now[at(k)]
        for (let k = 0; k < n; k++) {
          next[at(k)] = sum / (2 * r + 1)
          sum += now[at(k + r + 1)] - now[at(k - r)]
        }
      }
      now = next
    }
    return now
  }
  const [near, wide] = [blur(solid, halo.near), blur(solid, halo.wide)]
  let light = 0,
    area = 0
  for (let i = 0; i < solid.length; i++) {
    const at = 4 * ((h - 1 - Math.floor(i / w)) * w + (i % w)),
      edge = solid[i] * Math.max(0, 1 - near[i])
    light += (edge * (0.213 * data[at] + 0.715 * data[at + 1] + 0.072 * data[at + 2])) / 255
    area += edge
  }
  const map = new T.DataTexture(Uint8Array.from(near, (v, i) => 255 * Math.min(1, 0.38 * v + 0.57 * wide[i])), w, h, T.RedFormat)
  map.minFilter = map.magFilter = T.LinearFilter
  map.unpackAlignment = 1
  map.needsUpdate = true
  return { map, light: area ? light / area : 0 }
}
// Low lights from behind, one on each side of the picture. They catch the edges
// of the dragon, and only graze the ground.
function kickers(scene: T.Scene) {
  const right = new T.Vector3(direction.z, 0, -direction.x).normalize()
  return [-0.9, 0.9].map((side) => {
    const l = new T.DirectionalLight(0xffffff, 1.9)
    l.position.copy(direction).multiplyScalar(-1).setY(0.16).addScaledVector(right, side).multiplyScalar(9)
    scene.add(l)
    return l
  })
}
// `pause` answers with a promise while the painting has to wait.
export function easel(renderer: T.WebGLRenderer, mat: ReturnType<typeof finishes>, pause: () => Promise<void> | undefined = () => undefined) {
  const scene = new T.Scene(),
    lens = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 60),
    key = lighting(scene),
    [sky, , , rim] = scene.children as [T.HemisphereLight, ...T.DirectionalLight[]],
    lamps = [sky.color, sky.groundColor, rim.color].map((c) => [c, c.clone()] as const),
    lampAt = key.position.clone(),
    edges = kickers(scene),
    contact = contactShadow()
  let refiner: ReturnType<typeof createRefiner> | undefined
  return async function sit(
    model: ReturnType<typeof dragon>,
    d: DNA,
    pose: PoseName,
    [w, h]: readonly [number, number],
    step: (done: number) => boolean,
  ): Promise<Sitting | undefined> {
    const motion = hold(pose, d),
      close = closeOf(pose),
      home = renderer.getSize(new T.Vector2())
    model.pose(0)
    contact.update(model.root)
    contact.mesh.material.opacity = 1 - Math.min(0.55, 2.6 * Math.max(0, motion.lift))
    model.pose(0, undefined, motion)
    if (close) closeup(lens, model, w / h, close)
    else frame(lens, model.root, w / h, false, {})
    // The card has a margin of its own.
    lens.zoom = close ? 1 : 1.05
    lens.updateProjectionMatrix()
    refiner ??= createRefiner(renderer, mat)
    const tall = (lens.top - lens.bottom) / lens.zoom,
      unit = tall / 7,
      reach = Math.max(1, unit)
    const world = diorama(d.element, d.seed, 1 - maturity(d))
    const film = () => Object.assign(document.createElement('canvas'), { width: w, height: h })
    const figure = film(),
      place = film()
    let done = 0,
      ring: ReturnType<typeof outline> | undefined
    // The thumbnails share this renderer, so hand it back after every sample.
    const expose = async (count: number, into: HTMLCanvasElement) => {
      for (let i = 0; i < count; i++) {
        renderer.setSize(w, h)
        renderer.shadowMap.enabled = true
        scene.add(model.root)
        refiner!.sample(scene, lens, model.root, key, i)
        if (i + 1 === count) into.getContext('2d')!.drawImage(renderer.domElement, 0, 0)
        scene.remove(model.root)
        renderer.shadowMap.enabled = false
        renderer.setSize(home.x, home.y)
        if (!step(++done)) return false
        await new Promise((next) => setTimeout(next))
        if (pause()) {
          await pause()
          if (!step(done)) return false
        }
      }
      return true
    }
    try {
      // The place throws its own light back on the dragon.
      for (const [i, [c, plain]] of lamps.entries()) c.copy(plain).lerp(new T.Color([world.above, world.under, world.rim][i]), [0.4, 0.6, 0.6][i])
      for (const l of edges) l.color.set(world.rim)
      key.position.copy(lampAt).multiplyScalar(reach)
      Object.assign(key.shadow.camera, { left: -8 * reach, right: 8 * reach, top: 8 * reach, bottom: -8 * reach, far: 20 * reach })
      key.shadow.camera.updateProjectionMatrix()
      if (!close) {
        // Every dragon stands at one height, also a long and low one.
        if (!(await expose(1, figure))) return
        const up = (below(figure) - 0.105) * tall
        lens.top += up
        lens.bottom += up
        figure.getContext('2d')!.clearRect(0, 0, w, h)
      }
      const away = 30 * unit
      lens.position.addScaledVector(direction, away)
      lens.far = 18 + away + 40 * unit
      lens.updateProjectionMatrix()
      if (!(await expose(close ? 1 : samples, figure))) return
      ring = outline(figure)
      veil.outline.value = ring.map
      veil.veilTone.value.set(ring.light > world.pale ? world.dusk : world.glow)
      veil.veilFrom.value = 18 + away - 0.8 * unit
      veil.veilTo.value = 18 + away + 2.4 * unit

      const right = new T.Vector3(1, 0, 0).applyQuaternion(lens.quaternion)
      world.root.rotation.y = Math.atan2(direction.x, direction.z)
      world.root.scale.setScalar(unit)
      if (close) {
        // A head shows no ground, so the world waits behind it.
        world.root.position
          .copy(lens.position)
          .addScaledVector(direction, -18 - away - 9 * unit)
          .addScaledVector(new T.Vector3(0, 1, 0).applyQuaternion(lens.quaternion), -3.5 * unit)
      } else {
        world.root.position.copy(right).multiplyScalar(lens.position.dot(right))
        scene.add(contact.mesh)
      }
      scene.add(world.root)
      scene.fog = new T.Fog(world.haze, 18 + away + (close ? 11 : 3) * unit, 18 + away + (close ? 31 : 23) * unit)
      if (!(await expose(samples, place))) return
    } finally {
      scene.fog = null
      scene.remove(contact.mesh)
      dispose(world.root)
      if (veil.outline.value === ring?.map) veil.outline.value = null
      ring?.map.dispose()
      refiner.release()
    }
    return close ? { place } : { place, figure }
  }
}
export type Focus = 'body' | 'face'
// The part of a dragon that a preview shows.
export type Detail = 'whole' | 'head' | 'tail'
export type Shot = { pose: PoseName; scene: Scene; shape: Shape }
export function studio(
  host: HTMLElement,
  progress: (completed: number, total: number) => void,
  attend: (focus: Focus) => void,
  // The tier that suited this device last time, one the person holds instead, and whom to
  // tell about the next one.
  detail: { start?: number; hold?: number; changed?: (tier: number) => void } = {},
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
  let current: ReturnType<typeof dragon>, base: T.Group, hairs: T.Mesh[] = []
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let last = 0,
    t = 0,
    faced = false,
    day = false,
    mono = false
  let quality = false,
    completed = 0,
    settleAt = 0,
    dirty = false
  let refiner: ReturnType<typeof createRefiner> | undefined
  // Photo mode holds one pose in a frame. A change of pose glides from `before`.
  let shot: Shot | undefined,
    before: Motion | undefined,
    glide = 1,
    plain = false,
    exposing = false
  // A walk eases in and out. The ground passes as fast as the feet push it back.
  let walking = false,
    going = 0,
    phase = 0.79
  const path = trail()
  stage.add(path.group)
  // A dragon that rests sitting walks in a body of its own, built when it is needed.
  // `folded` lowers that body into a seat, so it gets up and sits down again.
  const smooth = (x: number) => T.MathUtils.smoothstep(x, 0, 1)
  // Fitted so that the head stays where the sitting body holds it.
  const squat = { crouch: 0.31, rear: 0.38, nod: 0.26, hoist: -0.19, reach: 0.22, lean: 0.12 }
  let raised = false,
    folded = 0,
    posed: PoseName = 'rest'
  const wanted = () => rises(shown) && (shot ? standsFor(shot.pose, shown) : going > 0 || (walking && !quality) || (raised && folded < 1 && !quality))
  const ready = () => !rises(shown) || raised
  function gait() {
    if (shot || closed()) return
    const seat = raised && folded ? smooth(folded) : 0
    if (!going && !seat) return
    const m = walk(shown, phase, smooth(going))
    if (seat) for (const [k, v] of Object.entries(squat) as [keyof Motion, number][]) m[k] += v * seat
    return m
  }
  // The pose to hold. Until the body for a new one is there, the last one stays.
  function stance(): PoseName {
    if (shot && standsFor(shot.pose, shown) === raised) posed = shot.pose
    return posed
  }
  const podium = () => !mono && (shot ? shot.scene === 'stage' : !day)
  const ground = () => !mono && (shot ? shot.scene === 'light' || shot.scene === 'color' : day)
  function held(): Motion | undefined {
    if (!shot || !current) return
    const next = hold(stance(), shown)
    if (!before || glide >= 1) return next
    const at = T.MathUtils.smootherstep(glide, 0, 1)
    for (const k of Object.keys(next) as (keyof Motion)[]) next[k] = before[k] + (next[k] - before[k]) * at
    return next
  }
  // The part of the viewer that a picture shows, in page pixels.
  function crop() {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!shot) return { w, h }
    const pad = Math.min(26, 0.045 * h),
      wide = ratio(shot.shape)
    const tall = Math.min(h - 2 * pad, (w - 2 * pad) / wide)
    return { w: tall * wide, h: tall }
  }
  const board = document.createElement('canvas'),
    mask = document.createElement('div')
  board.className = 'board'
  mask.className = 'mask'
  const backdrop = (target: HTMLCanvasElement) =>
    paint(target.getContext('2d')!, target.width, target.height, shot!.scene, '#' + current.c.skin.getHexString(), auras[shown.element])
  function mount() {
    host.classList.toggle('shooting', !!shot)
    if (!shot || !current) {
      board.remove()
      mask.remove()
      return
    }
    const { w, h } = crop()
    for (const o of [board, mask]) Object.assign(o.style, { width: w + 'px', height: h + 'px' })
    board.classList.toggle('clear', shot.scene === 'none')
    board.width = Math.round(w)
    board.height = Math.round(h)
    backdrop(board)
    if (!board.isConnected) {
      canvas.before(board)
      canvas.after(mask)
    }
  }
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
    stood = new T.Vector3(),
    headed = new T.Vector3(),
    probe = cam.clone()
  let wide = 1,
    tight = 1,
    focus: Focus | undefined,
    fitting = false
  function locate() {
    // Walking may carry the head somewhere else, as when a sitting dragon stands.
    if (!shot) current.pose(0, undefined, walking && ready() ? walk(shown, 0.25) : raised ? { ...stillness(), ...squat } : undefined)
    const inner = crop()
    // The camera covers the whole viewer, and its subject fits the frame.
    tight = (spot(current, inner.w / inner.h, visage) * host.clientHeight) / inner.h
  }
  const shift = new T.Vector3()
  // A changed dragon leaves the view alone, so the camera may look past the spot it would
  // choose for this one, by `drift`. Zooming takes that back little by little. `seen` is the
  // zoom it was last measured at. In `room` it backs away from a dragon that has outgrown
  // the view.
  const drift = new T.Vector3()
  let seen = NaN,
    room: { at: number; from: number; to: number; drift: T.Vector3 } | undefined
  function settled() {
    drift.set(0, 0, 0)
    seen = NaN
    room = undefined
  }
  // The spot to look at for a zoom: the whole body, the face or in between.
  function sight(half: number) {
    const near = Math.log(tight * 1.15),
      far = Math.max(near + 0.01, Math.log(wide * 0.92))
    return shift.lerpVectors(visage, home, T.MathUtils.smoothstep(Math.log(half), near, far))
  }
  function look(at: T.Vector3) {
    cam.position.sub(controls.target).add(at)
    controls.target.copy(at)
  }
  function follow() {
    if (!current || fitting) return
    const half = cam.top / cam.zoom,
      zoomed = half !== seen
    if (zoomed && seen > 0) drift.multiplyScalar(Math.exp(-3 * Math.abs(Math.log(half / seen))))
    seen = half
    look(sight(half).add(drift))
    // Only a zoom chooses between the body and the face, never a dragon of another size.
    if (!zoomed) return
    // Leave a margin around the switch, so the controls never flicker.
    const middle = Math.sqrt(tight * wide)
    const next = half < middle * 0.94 ? 'face' : half > middle * 1.06 ? 'body' : (focus ?? 'body')
    if (next === focus) return
    focus = next
    faced = next === 'face'
    wear(current.root, shownAt, faced)
    attend(next)
  }
  controls.addEventListener('change', () => {
    follow()
    invalidate()
  })
  // Whether the dragon is all in view, or about to be.
  const whole = () =>
    !!room || reach(cam, controls.target, current.root, cam.right / cam.top) <= (1.01 * cam.top) / cam.zoom
  // Stay where the camera is although the dragon or its surroundings changed. A face stays
  // in a close-up. A dragon that was `all` in view and no longer fits gets more room, from
  // the same side. `eye` is where the face was, `least` a height to show in any case.
  function keep(all: boolean, eye: { at: T.Vector3; tight: number }, anew = true, least = 0) {
    const half = cam.top / cam.zoom,
      aspect = host.clientWidth / host.clientHeight
    if (anew) {
      current.pose(0)
      home.copy(frame(probe, current.root, aspect, podium()))
      wide = probe.top
    }
    const zoom = wide / half
    Object.assign(cam, { left: -wide * aspect, right: wide * aspect, top: wide, bottom: -wide, zoom })
    controls.minZoom = Math.min(0.56, zoom)
    controls.maxZoom = Math.max(3.2, ((faced ? 3.2 : 1.6) * wide) / tight, zoom)
    cam.updateProjectionMatrix()
    let to = half
    if (faced) {
      look(shift.copy(controls.target).add(visage).sub(eye.at))
      to = Math.max(half, Math.min(1, half / eye.tight) * tight)
    } else if (all) {
      if (reach(cam, controls.target, current.root, aspect) > 1.05 * half)
        to = Math.max(half, 1.065 * reach(cam, home, current.root, aspect))
      to = Math.max(to, least)
    }
    drift.copy(controls.target).sub(sight(half))
    seen = cam.top / cam.zoom
    room = to > 1.001 * half ? { at: 0, from: half, to, drift: drift.clone() } : undefined
    if (motion.matches || quality) widen(1)
    follow()
    render()
  }
  function widen(by: number) {
    if (!room) return
    room.at = Math.min(1, room.at + by)
    const at = T.MathUtils.smootherstep(room.at, 0, 1)
    cam.zoom = cam.top / T.MathUtils.lerp(room.from, room.to, at)
    controls.minZoom = Math.min(controls.minZoom, cam.zoom)
    cam.updateProjectionMatrix()
    if (!faced) drift.copy(room.drift).multiplyScalar(1 - at)
    seen = cam.top / cam.zoom
    if (room.at === 1) room = undefined
    follow()
    invalidate()
  }
  // Photo mode frames the held pose from the angle the player chose. The camera
  // glides along with a change of pose.
  const old = { top: 1, home: new T.Vector3() },
    goal = { top: 1, home: new T.Vector3() }
  function compose(at: number) {
    const half = T.MathUtils.lerp(old.top, goal.top, at),
      aspect = host.clientWidth / host.clientHeight
    Object.assign(cam, { top: half, bottom: -half, left: -half * aspect, right: half * aspect })
    locate()
    wide = half
    controls.minZoom = 0.56
    controls.maxZoom = Math.max(3.2, (1.6 * wide) / tight)
    cam.zoom = T.MathUtils.clamp(cam.zoom, controls.minZoom, controls.maxZoom)
    cam.updateProjectionMatrix()
    home.lerpVectors(old.home, goal.home, at)
    settled()
    follow()
  }
  function reframe(gliding = false) {
    if (!shot || !current) return
    mount()
    const inner = crop(),
      from = cam.position.clone().sub(controls.target).normalize()
    old.top = cam.top
    old.home.copy(home)
    current.pose(0, undefined, hold(stance(), shown))
    const close = closeOf(shot.pose),
      aspect = inner.w / inner.h
    goal.home.copy(
      close
        ? closeup(probe, current, aspect, close, from)
        : frame(probe, current.root, aspect, false, { from, base: podium() ? base : undefined }),
    )
    goal.top = (probe.top * host.clientHeight) / inner.h
    glide = gliding ? 0 : 1
    compose(glide)
    render()
  }
  function fit() {
    if (!current) return
    settled()
    mount()
    if (shot) {
      const face = faced
      fitting = true
      controls.reset()
      controls.target.set(0, 0, 0)
      if (face) cam.position.set(-0.64 + 0.13 * current.age, 0.11, 0.785)
      else cam.position.copy(direction)
      cam.position.normalize().multiplyScalar(18)
      cam.zoom = 1
      reframe()
      if (face) cam.zoom = Math.min(controls.maxZoom, wide / tight)
      cam.updateProjectionMatrix()
      fitting = false
      follow()
      controls.update(0)
      return render()
    }
    current.pose(0)
    // Resetting passes through states that are not a choice of framing.
    fitting = true
    controls.reset()
    const aspect = host.clientWidth / host.clientHeight
    locate()
    current.pose(0)
    const lens = faced ? probe : cam
    home.copy(frame(lens, current.root, aspect, podium()))
    wide = lens.top
    controls.minZoom = faced ? Math.min(0.56, (0.9 * tight) / wide) : 0.56
    controls.maxZoom = faced ? 3.2 : Math.max(3.2, (1.6 * wide) / tight)
    if (faced) {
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
  // How much detail the live view draws. A touch screen starts in the middle and is timed
  // with its first dragon. Everything else starts with all of it, or is timed as well if it
  // had to give up some last time.
  const touch = matchMedia('(pointer: coarse)').matches,
    pilot = governor(tiers.length, detail.start ?? (touch ? 2 : 0))
  let fixed = detail.hold,
    timed = !touch && !detail.start,
    shownAt = tiers[fixed ?? pilot.tier]
  // High fidelity and photos keep every pixel.
  const density = () => Math.min(quality ? tiers[0].ratio : shownAt.ratio, Math.max(1.35, devicePixelRatio))
  host.dataset.tier = String(fixed ?? pilot.tier)
  function sharpen() {
    const ratio = density()
    if (renderer.getPixelRatio() === ratio || exposing) return
    renderer.setPixelRatio(ratio)
    renderer.setSize(host.clientWidth, host.clientHeight, false)
  }
  function dress(tier: number) {
    shownAt = tiers[tier]
    host.dataset.tier = String(tier)
    if (current) wear(current.root, shownAt, focus === 'face')
    sharpen()
  }
  // Draw the live view. Only this one is shaded from afar, since thumbnails, stills and
  // cards share its materials.
  let shadowed = true
  function draw() {
    afar.value = quality ? 1 : shade(shownAt, focus === 'face')
    renderer.shadowMap.autoUpdate = shadowed || !shownAt.slowShadow
    renderer.render(stage, cam)
    afar.value = 1
    renderer.shadowMap.autoUpdate = shadowed = true
  }
  // How long a frame of some tier takes from start to finish. Nobody sees it: the page
  // only shows what is on the canvas once this task ends.
  const pixel = new Uint8Array(4)
  function time(tier: number) {
    dress(tier)
    const gl = renderer.getContext(),
      finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    // The first one also uploads the dragon and compiles its materials.
    render()
    finish()
    const from = performance.now()
    render()
    render()
    finish()
    return (performance.now() - from) / 2
  }
  function settleOn(tier: number) {
    dress(tier)
    render()
    detail.changed?.(tier)
  }
  // Time the dragon that stands there, unseen, and start with the tier it can afford.
  function gauge() {
    if (timed || fixed !== undefined || !current || quality || document.hidden) return
    timed = true
    settleOn(pilot.begin(time, performance.now()))
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h || exposing) return
    pilot.ignore(performance.now())
    renderer.setPixelRatio(density())
    renderer.setSize(w, h, false)
    if (shot) reframe()
    else fit()
  }
  resize()
  new ResizeObserver(resize).observe(host)
  // Stills, silhouettes and reduced motion hold the resting pose. A soft glow
  // around the canvas takes the place of a gesture there. It is drawn by the
  // page, so it neither restarts a still nor reaches an exported image.
  const resting = () => quality || mono || motion.matches || !!shot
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
    if (!faced) crown.x *= 0.6
    burst.celebrate(shown.element, shown.seed, crown, size * Math.min(1.35, (0.36 * cam.top) / cam.zoom))
  }
  taps(canvas, (x, y, touch) => {
    if (!current || quality || mono || shot) return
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
    if (current && !resting() && !faced && !document.hidden) {
      let ready = () => {}
      const due = new Promise<void>((done) => (ready = done))
      burst.clear()
      shell = { egg: egg(d), age: 0, due, ready }
      shell.egg.group.position.x = 0.13
      stage.add(shell.egg.group)
      current.root.visible = false
      going = 0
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
    const up = rises(dna) && (shot ? standsFor(shot.pose, dna) : walking && !quality)
    waiting = sculptor.build(dna, false, up).then(async (tape) => {
      if (hatching && id === request) await shell?.due
      if (id !== request) return waiting
      waiting = undefined
      host.setAttribute('aria-busy', 'false')
      const fresh = refit
      refit = false
      const same = up && !raised && shown && rises(shown) && dna.seed === shown.seed
      raised = up
      folded = same && !motion.matches ? 1 : 0
      present(dna, replay(tape, () => thinned(groomed(dragon(dna, mat, false, up), mat), mat)), fresh)
    })
  }
  function present(d: DNA, next: ReturnType<typeof dragon>, reset: boolean) {
    if (act.meet(d)) burst.clear()
    // The same dragon on its feet or sitting is framed as before.
    const anew = !shown || JSON.stringify(d) !== JSON.stringify(shown),
      all = !!current && !reset && !shot && !faced && whole()
    shown = d
    if (current) {
      dispose(current.root)
      dispose(base)
    }
    current = next
    hairs = []
    current.root.traverse((o) => isHair(o) && hairs.push(o))
    wear(current.root, shownAt, focus === 'face')
    base = dais(mat, current.c)
    base.scale.setScalar(1 + 0.176 * maturity(d))
    path.tint(current.c.skin, current.c.dark, current.c.light)
    contact.update(current.root)
    stage.add(current.root, base)
    particles.material.color.copy(current.c.light)
    host.style.setProperty('--glow', '#' + current.c.skin.getHexString())
    if (reset) fit()
    else if (shot) reframe()
    else {
      const eye = { at: stood.copy(visage).clone(), tight }
      locate()
      // A body that is about to get up takes the view along with it.
      headed.copy(visage)
      if (folded) visage.copy(stood)
      keep(all, eye, anew)
    }
    pilot.ignore(performance.now(), 700)
    gauge()
  }
  // An export asks for a still, so it never catches a gesture midway.
  function render(dt = 0, still = false) {
    if (!current) {
      if (quality) progress(0, samples)
      return
    }
    for (const spark of [...current.accents, ...current.glows]) spark.visible = !mono
    // A silhouette takes its shape from the strips alone.
    for (const o of hairs) o.visible = !mono && !o.userData.bare
    floor.visible = ground()
    const paved = podium() && !shot && !closed()
    contact.mesh.visible = (floor.visible || (paved && going > 0)) && !closed()
    particles.visible = base.visible = podium()
    // The pedestal sinks out of sight while the path fades in over it.
    const ease = shot || closed() ? 0 : T.MathUtils.smoothstep(going, 0, 1)
    base.position.y = -2.6 * T.MathUtils.smoothstep(ease, 0.25, 1) ** 2
    base.visible &&= ease < 1
    path.update(0, mono ? 0 : ease, paved, base.scale.x)
    stage.overrideMaterial = mono ? flat : null
    // Hold a neutral, open-eyed pose during a photograph. Never blend
    // different poses, cameras, models or canvas sizes into one image.
    const live = !resting()
    act.hold(!live)
    if (!live && burst.active) burst.clear()
    burst.points.visible = live && !still
    // A walk caught in a still stops midway through the step.
    const gesture = shot ? held() : blend(gait(), still ? undefined : act.motion())
    // The painted contact shadow softens while the feet leave the ground.
    // While walking, the feet are no longer where it was painted.
    contact.mesh.material.opacity = (1 - Math.min(0.55, 2.6 * Math.max(0, gesture?.lift ?? 0))) * (1 - 0.45 * ease)
    current.pose(
      quality || motion.matches || shot ? 0 : t,
      live ? { camera: cam, pointer: hovering ? pointer : null, dt } : undefined,
      gesture,
    )
    particles.rotation.y = (quality || shot ? 0 : t) * 0.026
    dirty = false
    completed = 0
    settleAt = performance.now() + 160
    if (quality) progress(0, samples)
    draw()
    // Browser tests read where the camera is: its angle, half the height it shows and its target.
    const { x, y, z } = controls.target
    const eye = [controls.getAzimuthalAngle(), controls.getPolarAngle(), cam.top / cam.zoom, x, y, z].map((n) => n.toFixed(3)).join()
    if (host.dataset.eye !== eye) host.dataset.eye = eye
  }
  // While the camera looks for a card, nothing behind it is drawn. Whatever was
  // being painted carries on from there afterwards.
  let hush: Promise<void> | undefined,
    wake = () => {}
  function rest(on: boolean) {
    if (on === !!hush) return
    wake()
    hush = on ? new Promise((done) => (wake = done)) : undefined
  }
  // On a phone the controls lie below the viewer. Nothing is drawn while it is out of sight.
  let inSight = true
  new IntersectionObserver(([{ isIntersecting }]) => (inSight = isIntersecting)).observe(host)
  let called = 0,
    drawn = -1,
    frames = 0
  renderer.setAnimationLoop((now) => {
    const nothing = hush || document.hidden || !current || exposing || !inSight
    if (called) pilot.tick(now - called, !!nothing)
    called = now
    if (nothing) return
    const dt = Math.min(0.06, (now - last) / 1000)
    if (dt < 0.016) return
    const gap = now - last
    last = now
    frames++
    if (fixed === undefined && !quality && !shot) {
      // Only two frames in a row tell how long one takes.
      if (waiting) pilot.ignore(now)
      else if (drawn === frames - 1 && pilot.drew(gap, now, () => time(pilot.tier))) settleOn(pilot.tier)
      else if (pilot.curious && !touching && !act.current && !shell) {
        const usual = pilot.tier
        if (pilot.tried(time(usual - 1), now)) settleOn(pilot.tier)
        else dress(usual)
        last = performance.now()
        pilot.ignore(last)
      }
    }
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
    if (!waiting && !closed() && wanted() !== raised) show(shown, false)
    // First on its feet, then off. Then the other way around.
    const seat = +!(walking || going),
      was = going - folded
    if (raised && !shot && !quality && folded !== seat) {
      folded = motion.matches ? seat : T.MathUtils.clamp(folded + (seat ? dt : -dt) / 0.55, 0, 1)
      invalidate()
    }
    if (going !== +(walking && ready()) && !quality && !closed()) {
      going = motion.matches ? +walking : T.MathUtils.clamp(going + (walking ? dt : -dt) / 0.7, 0, 1)
      invalidate()
    }
    if (faced && going - folded !== was) {
      const up = raised ? (1 + going - folded) / 2 : going
      visage.lerpVectors(stood, headed, smooth(walking ? up : 1 - up))
      follow()
    }
    // Reduced motion holds one moment of the stride.
    if (going && !quality && !motion.matches && !shot && !closed()) {
      const { period, speed } = pace(shown)
      phase = (phase + (dt * going) / period) % 1
      path.update(dt * going * speed * current.legs.stand.height * current.root.scale.x, 0, false, base.scale.x)
    }
    if (glide < 1) {
      glide = Math.min(1, glide + dt / 0.42)
      compose(T.MathUtils.smootherstep(glide, 0, 1))
      invalidate()
    }
    widen(dt / 0.5)
    const moving = controls.update(dt)
    if (moving || dirty || (!quality && !motion.matches && !shot)) {
      shadowed = frames % 2 === 0
      render(dt)
      drawn = frames
    }
    else if (quality && !waiting && completed < samples && now >= settleAt) {
      refiner ??= createRefiner(renderer, mat)
      refiner.sample(stage, cam, current.root, key, completed)
      progress(++completed, samples)
    }
  })
  // Small pictures take a while each, so they wait while a finger turns the dragon.
  let touching = false,
    released: Promise<void> | undefined,
    release = () => {}
  controls.addEventListener('start', () => {
    room = undefined
    touching = true
    released ??= new Promise((done) => (release = done))
  })
  controls.addEventListener('end', () => {
    touching = false
    setTimeout(() => {
      if (touching) return
      release()
      released = undefined
    }, 250)
  })
  async function lull() {
    while (hush || released) await (hush ?? released)
    pilot.ignore(performance.now())
  }
  // Draw thumbnails with the same lighting. One offscreen context serves the entire gallery.
  const assistant = builder()
  const small = new T.WebGLRenderer({ alpha: true, antialias: true })
  const scene = new T.Scene(),
    lens = cam.clone()
  lighting(scene)
  small.setSize(320, 232)
  // Assembling, drawing and encoding a picture each get a task of their own, or a phone
  // would skip several frames of the dragon for every one. Encoding runs beside the page.
  async function breather() {
    await new Promise((done) => setTimeout(done))
    await lull()
  }
  const picture = (quality: number) =>
    new Promise<string>((done, fail) =>
      small.domElement.toBlob(
        (blob) => {
          if (!blob) return fail(new Error('The picture could not be encoded.'))
          const reader = new FileReader()
          reader.onload = () => done(reader.result as string)
          reader.onerror = () => fail(reader.error)
          reader.readAsDataURL(blob)
        },
        'image/webp',
        quality,
      ),
    )
  async function thumb(d: DNA) {
    await lull()
    const tape = await assistant.build(d, true)
    await lull()
    const model = replay(tape, () => dragon(d, mat, true))
    await breather()
    scene.add(model.root)
    frame(lens, model.root, 320 / 232, false)
    small.render(scene, lens)
    const url = picture(0.93)
    dispose(model.root)
    return url
  }
  // A close look at one part, for choosing it.
  async function peek(d: DNA, detail: Detail) {
    await lull()
    const tape = await assistant.build(d, true)
    await lull()
    const model = replay(tape, () => dragon(d, mat, true)),
      aspect = 320 / 232
    await breather()
    scene.add(model.root)
    frame(lens, model.root, aspect, false)
    lens.zoom = 1.12
    if (detail !== 'whole') {
      const at = new T.Vector3(),
        whole = lens.top
      let half = 0.5 * whole
      if (detail === 'head') half = Math.min(whole, 1.3 * spot(model, aspect, at))
      else model.torso.localToWorld(at.set(...model.tip))
      // Leave room above for horns, and for plumes that rise from the tip.
      if (detail === 'head') at.y += 0.16 * half
      else at.y += 0.12 * half
      lens.position.copy(direction).multiplyScalar(18).add(at)
      lens.zoom = whole / half
    }
    lens.updateProjectionMatrix()
    small.render(scene, lens)
    const url = picture(0.9)
    dispose(model.root)
    return url
  }
  // One picture per pose of the same dragon, handed over as each is drawn.
  // The reader answers false once it has lost interest.
  async function stances(d: DNA, names: PoseName[], ready: (name: PoseName, url: string) => boolean) {
    const make = async (up: boolean) => {
      await lull()
      const tape = await assistant.build(d, true, up)
      await lull()
      return replay(tape, () => dragon(d, mat, true, up))
    }
    const sitting = await make(false)
    const upright = names.some((name) => standsFor(name, d)) ? await make(true) : sitting
    for (const name of names) {
      const model = standsFor(name, d) ? upright : sitting
      model.pose(0, undefined, hold(name, d))
      scene.add(model.root)
      const close = closeOf(name)
      if (close) closeup(lens, model, 320 / 232, close)
      else {
        frame(lens, model.root, 320 / 232, false, {})
        lens.zoom = 1.12
        lens.updateProjectionMatrix()
      }
      small.render(scene, lens)
      scene.remove(model.root)
      if (!ready(name, await picture(0.93))) break
      await breather()
    }
    for (const model of new Set([sitting, upright])) dispose(model.root)
  }
  // The dragon on a card holds a pose of its own, whatever the viewer shows.
  // `step` counts samples and answers false once nobody is waiting.
  const paintable = easel(small, mat, () => hush)
  async function sitting(d: DNA, pose: PoseName, size: readonly [number, number], step: (done: number) => boolean) {
    const up = standsFor(pose, d),
      tape = await assistant.build(d, false, up)
    await hush
    if (!step(0)) return
    const model = replay(tape, () => groomed(dragon(d, mat, false, up), mat))
    try {
      return await paintable(model, d, pose, size, step)
    } finally {
      dispose(model.root)
    }
  }
  // Render the framed picture at its full size with the high fidelity samples.
  async function photograph(name: string, step: (done: number) => void) {
    if (!waiting && wanted() !== raised) show(shown, false)
    while (waiting) await waiting
    if (!shot || !current || exposing) return
    if (glide < 1) compose((glide = 1))
    render(0, true)
    exposing = true
    const framed = shot,
      [w, h] = shapes[shot.shape].size,
      model = current,
      room = [host.clientWidth, host.clientHeight]
    // The page keeps showing the last frame while the canvas is away.
    const veil = document.createElement('canvas')
    veil.className = 'veil'
    veil.width = canvas.width
    veil.height = canvas.height
    veil.getContext('2d')!.drawImage(canvas, 0, 0)
    canvas.after(veil)
    const film = document.createElement('canvas')
    film.width = w
    film.height = h
    try {
      const eye = cam.clone()
      eye.top = cam.top * (crop().h / host.clientHeight)
      Object.assign(eye, { bottom: -eye.top, left: (-eye.top * w) / h, right: (eye.top * w) / h })
      eye.updateProjectionMatrix()
      renderer.setPixelRatio(1)
      renderer.setSize(w, h, false)
      refiner ??= createRefiner(renderer, mat)
      for (let i = 0; i < samples; i++) {
        refiner.sample(stage, eye, model.root, key, i)
        step(i + 1)
        // Copy the last sample before anything else can draw on the canvas.
        if (i + 1 === samples) {
          backdrop(film)
          film.getContext('2d')!.drawImage(canvas, 0, 0)
        }
        await new Promise((done) => setTimeout(done))
        if (current !== model || shot !== framed) return
      }
    } finally {
      exposing = false
      renderer.setPixelRatio(density())
      renderer.setSize(host.clientWidth, host.clientHeight, false)
      if (room[0] !== host.clientWidth || room[1] !== host.clientHeight) resize()
      else render()
      veil.remove()
    }
    const blob = await new Promise<Blob | null>((done) => film.toBlob(done, 'image/png'))
    if (!blob) return
    const link = document.createElement('a'),
      url = URL.createObjectURL(blob)
    link.download = name + '.png'
    link.href = url
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
    return true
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
    peek,
    eggThumb,
    stances,
    sitting,
    rest,
    photograph,
    // Enter, adjust or leave photo mode. It previews in high fidelity.
    photo(next?: Shot) {
      const last = shot,
        altar = podium()
      before = held()
      if (next && !last) {
        releaseGaze()
        burst.clear()
        before = stillness()
        plain = !quality
        faced = false
        quality = true
        sharpen()
        cam.zoom = 1
      }
      shot = next
      if (!next && last) {
        faced = false
        // Back to the resting body at once, framed afresh.
        if (raised) {
          folded = +!walking
          refit = true
        }
        if (plain) {
          quality = false
          sharpen()
          refiner?.release()
          progress(0, 0)
        }
      }
      if (!next) return last && fit()
      if (!last || next.shape !== last.shape) reframe()
      else if (next.pose !== last.pose || altar !== podium()) reframe(!motion.matches)
      else {
        mount()
        render()
      }
    },
    portrait(on: boolean) {
      faced = on
      fit()
    },
    walk(on: boolean) {
      walking = on
      if (!current) return
      stood.copy(visage)
      locate()
      headed.copy(visage)
      if (faced) visage.copy(stood)
      invalidate()
    },
    rotate(on: boolean) {
      controls.autoRotate = on
    },
    light(on: boolean) {
      const all = !!current && !shot && whole()
      day = on
      host.classList.toggle('day', day)
      if (!current) return
      if (shot) return reframe()
      locate()
      // Show all of the pedestal when it comes back.
      keep(all, { at: visage.clone(), tight }, true, podium() ? standing : 0)
    },
    // The tier on display.
    get tier() {
      return tiers.indexOf(shownAt)
    },
    // Hold one tier, or let the speed of the device decide again from where it left off.
    hold(tier?: number) {
      fixed = tier
      pilot.ignore(performance.now())
      settleOn(tier ?? pilot.tier)
      gauge()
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
      sharpen()
      if (!on) {
        refiner?.release()
        progress(0, 0)
      }
      render()
    },
    async exportPNG(name: string) {
      await waiting
      const usual = shownAt
      if (!quality) {
        // A file gets everything, whatever the live view can afford.
        dress(0)
        render(0, true)
      } else if (completed < samples || dirty) return
      const link = document.createElement('a')
      link.download = name + '.png'
      link.href = canvas.toDataURL()
      link.click()
      if (!quality) {
        dress(tiers.indexOf(usual))
        render()
      }
    },
  }
}
