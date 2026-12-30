import * as T from 'three'
import type { DNA } from '../dna.ts'
import { dragon } from '../dragon.ts'
import { rises } from '../gait.ts'
import { governor } from '../governor.ts'
import { groomed, isHair } from '../groom.ts'
import { trusting } from '../lens.ts'
import { dispose, finishes } from '../mesh.ts'
import { afar } from '../scales.ts'
import { replay, type Tape } from '../tape.ts'
import { refine, thinned, wear, type Finer } from '../thin.ts'
import { shade, tiers } from '../tiers.ts'
import { blasts } from './blasts.ts'
import type { Corner, Fight } from './duel.ts'
import { fighter, type Fighter } from './fighter.ts'
import { keepsake, type Faces } from './keepsake.ts'
import { arena } from './place.ts'
import { show, type Noise, type Show, type Words } from './show.ts'

export type Sculpt = (d: DNA, second: boolean, lighten: (lists: Finer[]) => void) => Promise<Tape | undefined>
export type Moment = { t: number; health: [number, number]; words: Words[]; over: boolean; since: number }
export type Hooks = {
  // Every frame, or every picture where nothing may move.
  frame: (m: Moment) => void
  noise: (what: Noise, loud: number, element: number) => void
  // The tier, when it changes.
  changed?: (tier: number) => void
}
// Low sun from behind the wall, warm light on the faces and a cool rim.
function daylight(scene: T.Scene) {
  scene.add(new T.HemisphereLight(0xffd0d8, 0x8a5a52, 0.72))
  const lamp = (color: number, power: number, x: number, y: number, z: number) => {
    const l = new T.DirectionalLight(color, power)
    l.position.set(x, y, z)
    scene.add(l, l.target)
    return l
  }
  const key = lamp(0xffe2c0, 3.1, -5, 9, 7.5)
  key.castShadow = true
  key.shadow.mapSize.setScalar(2048)
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 0.1, far: 32 })
  key.shadow.bias = -0.0005
  key.shadow.normalBias = 0.025
  key.shadow.radius = 4
  lamp(0xff9148, 4.4, -4.5, 3.4, -8)
  lamp(0xb9a4ff, 1.9, 6, 4.5, -6)
  return key
}
// A dark spot under each dragon that fades as it leaves the ground.
function blot() {
  const m = new T.Mesh(
    new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { much: { value: 0.5 } },
      vertexShader: 'varying vec2 at;void main(){at=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 at;uniform float much;void main(){float r=length(at);gl_FragColor=vec4(.05,.02,.05,much*pow(max(0.,1.-r),1.3));}',
    }),
  )
  m.position.y = 0.012
  m.renderOrder = 1
  return m
}
// Stars that go round the head of someone who had enough.
function dizziness() {
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 0.45 : 1
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r)
  }
  const g = new T.ExtrudeGeometry(shape, { depth: 0.25, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2 }).translate(0, 0, -0.12),
    m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: 0xffcf3a, emissive: 0xb86a00, emissiveIntensity: 0.7, roughness: 0.4 }), 5)
  m.frustumCulled = false
  const at = new T.Object3D()
  return {
    mesh: m,
    update(center: T.Vector3, size: number, t: number, much: number) {
      m.visible = much > 0.01
      if (!m.visible) return
      for (let i = 0; i < 5; i++) {
        const a = t * 2.4 + (i * Math.PI * 2) / 5
        at.position.set(center.x + Math.cos(a) * size, center.y + 0.14 * size * Math.sin(a * 2 + t), center.z + Math.sin(a) * size * 0.8)
        at.rotation.set(0, t * 3 + i, 0)
        at.scale.setScalar(0.17 * size * much + 0.001)
        at.updateMatrix()
        m.setMatrixAt(i, at.matrix)
      }
      m.instanceMatrix.needsUpdate = true
    },
  }
}

// How high a dragon may reach in the ring.
const tallest = 4.1

// The live picture of the arena, with a renderer of its own that is gone once it closes.
// The studio rests meanwhile.
// A worker remembers its last job for as long as the page is open. This is all it gets to
// hold on to, so a closed arena can go.
type Ear = { hear?: (i: number, lists: Finer[]) => void }
const relay = (to: Ear, i: number) => (lists: Finer[]) => to.hear?.(i, lists)

export function stadium(host: HTMLElement, detail: { start: number; hold?: number; calm: () => boolean }, hooks: Hooks) {
  const renderer = trusting(new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })),
    canvas = renderer.domElement
  host.append(canvas)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const mat = finishes(),
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(34, 1, 0.08, 160),
    key = daylight(scene),
    fx = blasts(scene),
    spots = [blot(), blot()],
    dizzy = dizziness(),
    prize = keepsake()
  dizzy.mesh.visible = false
  scene.add(...spots, dizzy.mesh, prize.group)
  let place: ReturnType<typeof arena> | undefined,
    pair: [Fighter, Fighter] | undefined,
    film: Show | undefined,
    gone = false
  const pilot = governor(tiers.length, detail.start)
  let shown = detail.hold ?? pilot.tier
  const near: [boolean, boolean] = [false, false]
  const aspect = () => cam.aspect
  function sharpen() {
    const ratio = Math.min(tiers[shown].ratio, Math.max(1.1, devicePixelRatio)),
      w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
  }
  function dress(tier: number) {
    shown = tier
    host.dataset.tier = String(tier)
    pair?.forEach((f, i) => wear(f.model.root, tiers[tier], near[i]))
    pair?.forEach((f) => f.model.root.traverse((o) => isHair(o) && (o.visible = !o.userData.bare)))
    sharpen()
  }
  const watcher = new ResizeObserver(() => {
    if (gone) return
    pilot.ignore(performance.now())
    sharpen()
    if (film) draw(0)
  })
  watcher.observe(host)

  // Where the film is, and how long the fires have burned. Those never slow down.
  let t = 0,
    wind = 0,
    playing = false,
    last = 0,
    cue = 0,
    odd = false
  const crown = new T.Vector3()
  function set() {
    film!.pose(t)
    for (const f of film!.pair) f.place.updateMatrixWorld(true)
  }
  // Move on, with everything that happens on the way.
  function step(dt: number, loud: boolean) {
    t += dt
    set()
    fx.advance(dt)
    const { cues } = film!
    while (cue < cues.length && cues[cue].at <= t) {
      const { run, noise, loud: much = 1, element = 0 } = cues[cue++]
      run?.(fx)
      if (loud && noise) hooks.noise(noise, much, element)
    }
  }
  const moving = () => !detail.calm()
  function draw(dt: number) {
    const f = film!,
      view = f.view(t, moving())
    cam.position.copy(view.eye)
    cam.up.set(0, 1, 0)
    cam.lookAt(view.at)
    if (view.roll) cam.rotateZ(view.roll)
    cam.fov = view.fov
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    // How tall the picture is where each dragon stands tells which lists it needs.
    f.pair.forEach((one, i) => {
      const { x, y, z } = one.head(crown),
        tall = 2 * Math.tan((view.fov * Math.PI) / 360) * Math.hypot(view.eye.x - x, view.eye.y - y, view.eye.z - z),
        close = tall < (near[i] ? 4.6 : 4.2)
      if (close !== near[i]) {
        near[i] = close
        wear(one.model.root, tiers[shown], close)
      }
      const spot = spots[i],
        air = one.air
      spot.visible = one.place.visible
      spot.position.set(one.place.position.x - one.way * 0.5 * (one.back - one.front), 0.012, one.place.position.z)
      spot.scale.set(0.62 * one.long, 1, 0.5 * one.long).multiplyScalar((1 + 0.2 * air) * (one.place.scale.x / one.size))
      ;(spot.material as T.ShaderMaterial).uniforms.much.value = 0.55 / (1 + 1.6 * air)
    })
    const [a, b] = f.pair.map((one) => one.place.position.x)
    key.target.position.set((a + b) / 2, 0.8, 0)
    key.position.set((a + b) / 2 - 5, 9.8, 7.5)
    wind += dt
    const thrill = f.thrill(t)
    place!.update(wind, moving() ? thrill : 0.1, f.dark(t), f.gates(t))
    dizzy.update(f.loser.crest(crown).setY(crown.y + 0.16 * f.loser.skull), 0.75 * f.loser.skull + 0.12, wind, f.dizzy(t))
    const held = f.card(t)
    prize.put(held)
    host.dataset.card = String(!!held)
    render()
    hooks.frame({ t, health: f.health(t), words: f.captions.filter((w) => w.from <= t && w.to > t), over: t >= f.over, since: t - f.over })
    // Browser tests and captures read where the film is.
    host.dataset.time = t.toFixed(2)
  }
  let shadowed = true
  function render() {
    const tier = tiers[shown]
    afar.value = Math.min(...near.map((close) => shade(tier, close)))
    renderer.shadowMap.autoUpdate = shadowed || !tier.slowShadow
    renderer.render(scene, cam)
    afar.value = 1
    shadowed = !shadowed
  }
  function seek(to: number) {
    const from = Math.max(0, to - 1.6)
    fx.clear(film!.fight.seed)
    t = from
    cue = film!.cues.findIndex((c) => c.at > from)
    if (cue < 0) cue = film!.cues.length
    const n = Math.max(1, Math.round((to - from) * 60))
    for (let i = 0; i < n; i++) step((to - from) / n, false)
    t = to
    shadowed = true
    draw(0)
  }
  // Where nothing may move, the fight is a series of pictures that fade into each other.
  let still = -1,
    held = 0
  function turnTo(k: number) {
    still = k
    held = 0
    const from = getComputedStyle(canvas).opacity
    seek(film!.stills[k])
    canvas.animate({ opacity: [k ? Math.min(0.25, +from) : 0, 1] }, { duration: 450, easing: 'ease-out' })
  }
  const pixel = new Uint8Array(4)
  function time(tier: number) {
    dress(tier)
    const gl = renderer.getContext(),
      finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    render()
    finish()
    const from = performance.now()
    render()
    render()
    finish()
    return (performance.now() - from) / 2
  }
  let called = 0,
    drawn = 0,
    frames = 0,
    warmed = false
  renderer.setAnimationLoop((now) => {
    if (called) pilot.tick(now - called, !playing)
    called = now
    if (!playing || !film || document.hidden) return
    const gap = now - last
    if (gap < 15) return
    last = now
    frames++
    const dt = Math.min(0.05, gap / 1000)
    if (detail.calm()) {
      held += dt
      if (still < 0) turnTo(Math.max(0, film.stills.findIndex((s) => s >= t)))
      else if (held > 2 && still + 1 < film.stills.length) turnTo(still + 1)
      return
    }
    still = -1
    if (detail.hold === undefined && drawn === frames - 1 && pilot.drew(gap, now, () => time(pilot.tier))) {
      dress(pilot.tier)
      hooks.changed?.(pilot.tier)
    }
    drawn = frames
    // Short steps, so that slow motion starts where it should.
    let passed = 0
    for (let left = dt; left > 0; left -= 0.004) passed += Math.min(left, 0.004) * film.rate(t + passed)
    step(passed, true)
    draw(dt)
  })
  // Everything a pair leaves behind.
  let ear: Ear = {}
  function leave() {
    ear.hear = undefined
    playing = false
    film = undefined
    pair?.forEach((f) => f.dispose())
    pair = undefined
    place?.dispose()
    place = undefined
    fx.clear()
  }
  return {
    // Build both and get everything ready to play, unseen. False once it was closed.
    async enter(dna: [DNA, DNA], sculpt: Sculpt) {
      leave()
      const lists: (Finer[] | undefined)[] = [],
        built: ReturnType<typeof dragon>[] = []
      const mine: Ear = (ear = {
        hear(i, found) {
          lists[i] = found
          if (gone || pair?.[i].d !== dna[i]) return
          refine(pair[i].model.root, found)
          dress(shown)
        },
      })
      const tapes = await Promise.all(dna.map((d, i) => sculpt(d, !!i, relay(mine, i))))
      for (const [i, d] of dna.entries()) {
        if (gone) break
        const build = () => thinned(groomed(dragon(d, mat, false, rises(d)), mat, true), mat)
        built.push(tapes[i] ? replay(tapes[i], build) : build())
        // One task for each, so the page stays awake.
        await new Promise((done) => setTimeout(done))
      }
      if (gone) return built.forEach((m) => dispose(m.root)), false
      const large = Math.max(...built.map((m, i) => fighter(dna[i], m, i as Corner).tall)),
        size = Math.min(1, tallest / large)
      pair = built.map((m, i) => fighter(dna[i], m, i as Corner, size)) as [Fighter, Fighter]
      pair.forEach((f, i) => {
        scene.add(f.place)
        if (lists[i]) refine(f.model.root, lists[i])
      })
      place = arena(scene, [dna[0].element, dna[1].element])
      dress(shown)
      return true
    },
    // A rematch skips the entrances.
    // `card` belongs to whoever loses.
    async play(fight: Fight, names: [string, string], again = false, card?: Faces) {
      if (!pair) return
      if (card) prize.print(card, renderer)
      host.dataset.face = String(!!card?.face)
      sharpen()
      film = show(pair, fight, names, aspect)
      if (!warmed) {
        // Link every shader and time a full view before anyone looks.
        seek(film.stills[1] + 1)
        await renderer.compileAsync(scene, cam)
        if (gone) return
        if (detail.hold === undefined) {
          const tier = pilot.begin(time, performance.now())
          dress(tier)
          hooks.changed?.(tier)
        }
        warmed = true
      }
      fx.clear(fight.seed)
      t = again ? film.begins : 0
      cue = again ? film.cues.findIndex((c) => c.at >= t) : 0
      still = -1
      last = performance.now()
      pilot.ignore(last, 800)
      if (detail.calm()) turnTo(again ? 2 : 0)
      else step(0, false), draw(0)
      playing = true
    },
    // Past the entrances, to the loser's card, or straight to the winner.
    skip() {
      if (!film || t >= film.over) return
      const { begins, turns, stills } = film
      if (detail.calm()) return turnTo(t < begins ? 2 : stills.length - (t < turns ? 2 : 1))
      if (t < begins) return seek(begins + 0.01)
      if (t < turns) return seek(turns + 0.02)
      seek(film.over + 0.02)
      hooks.noise('win', 1, film.winner.d.element)
    },
    pause: (on: boolean) => void (playing = !on && !!film),
    seek(to: number) {
      playing = false
      seek(to)
    },
    get film() {
      return film
    },
    get info() {
      return renderer.info
    },
    dispose() {
      gone = true
      renderer.setAnimationLoop(null)
      watcher.disconnect()
      leave()
      fx.dispose()
      for (const m of [...spots, dizzy.mesh]) {
        m.geometry.dispose()
        ;(m.material as T.Material).dispose()
      }
      dizzy.mesh.dispose()
      prize.dispose()
      for (const m of Object.values(mat)) m.dispose()
      key.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
export type Stadium = ReturnType<typeof stadium>
