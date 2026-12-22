import * as T from 'three'
import { random } from './dna.ts'

// The ground that passes under a walking dragon. It fades out before its edge,
// so the pedestal can take its place again without a seam.
const reach = 6.4,
  across = 3.4
const tile = 6.4

// Worn paving that repeats in both directions.
function paving() {
  const S = 512,
    canvas = document.createElement('canvas')
  canvas.width = canvas.height = S
  const g = canvas.getContext('2d')!,
    rand = random(907)
  g.fillStyle = '#6f7080'
  g.fillRect(0, 0, S, S)
  const rows = 6,
    h = S / rows
  for (let r = 0; r < rows; r++) {
    let x = rand() * 60
    const start = x
    while (x < start + S - 1) {
      const left = start + S - x,
        w = left < 150 ? left : Math.min(left, 74 + rand() * 62)
      const tone = 146 + rand() * 58
      g.fillStyle = `rgb(${tone},${tone},${tone + 9})`
      // Draw what leaves on the right again on the left.
      for (const at of [x, x - S]) {
        g.beginPath()
        g.roundRect(at + 3, r * h + 3, w - 6, h - 6, 9 + rand() * 7)
        g.fill()
      }
      x += w
    }
  }
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = rand() < 0.5 ? '#0000000f' : '#ffffff12'
    const s = 1 + rand() * 3
    g.fillRect(rand() * S, rand() * S, s, s)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 8
  map.repeat.set((2 * reach) / tile, (2 * across) / tile)
  return map
}
function vignette() {
  const S = 128,
    pixels = new Uint8Array(S * S * 4)
  for (let i = 0; i < S * S; i++) {
    const x = ((i % S) + 0.5) / S - 0.5,
      y = (Math.floor(i / S) + 0.5) / S - 0.5
    const a = 1 - T.MathUtils.smoothstep(2 * Math.hypot(x, y), 0.42, 0.98)
    pixels.fill(Math.round(255 * a), 4 * i, 4 * i + 4)
  }
  const map = new T.DataTexture(pixels, S, S)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

export function trail() {
  const group = new T.Group(),
    map = paving()
  const path = new T.MeshStandardMaterial({ map, alphaMap: vignette(), transparent: true, roughness: 0.94, depthWrite: false })
  const ground = new T.Mesh(new T.PlaneGeometry(2 * reach, 2 * across), path)
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.02
  ground.receiveShadow = true
  // Pebbles lie flat and crystals stand, clear of the feet.
  const rand = random(411)
  const stone = new T.MeshStandardMaterial({ roughness: 0.9, flatShading: true }),
    gem = new T.MeshStandardMaterial({ roughness: 0.32, flatShading: true, emissiveIntensity: 0.32 })
  const rocks = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), stone, 22)
  const gems = new T.InstancedMesh(new T.ConeGeometry(0.34, 1, 5).translate(0, 0.42, 0), gem, 16)
  rocks.frustumCulled = gems.frustumCulled = false
  rocks.castShadow = gems.castShadow = true
  const lane = () => {
    const back = rand() < 0.68
    return back ? -1.7 - rand() * 0.9 : 1.8 + rand() * 0.65
  }
  const scatter = [
    ...Array.from({ length: 22 }, (_, i) => ({ mesh: rocks, i, x: rand(), z: lane(), size: 0.05 + 0.13 * rand() ** 2, tilt: rand() * 6 })),
    // Crystals grow in clusters of four.
    ...Array.from({ length: 4 }, (_, k) => {
      const x = (k + rand() * 0.6) / 4,
        z = -2.1 - rand() * 0.45
      return Array.from({ length: 4 }, (_, j) => ({
        mesh: gems,
        i: 4 * k + j,
        x: x + (rand() - 0.5) * 0.035,
        z: z + (rand() - 0.5) * 0.3,
        size: 0.24 + 0.34 * rand(),
        tilt: (rand() - 0.5) * 0.7,
      }))
    }).flat(),
  ]
  const put = new T.Object3D(),
    rock = new T.Color(),
    white = new T.Color(1, 1, 1)
  group.add(ground, rocks, gems)
  group.visible = false
  let gone = 0
  return {
    group,
    tint(skin: T.Color, dark: T.Color, light: T.Color) {
      path.color.set(0x4b4d68).lerp(dark, 0.2)
      rock.set(0x5a5d74).lerp(dark, 0.25)
      gem.color.copy(skin)
      gem.emissive.copy(light)
    },
    // Move on by a distance. `shown` grows it in from nothing.
    update(step: number, shown: number, paved: boolean, size: number) {
      gone += step / size
      group.visible = shown > 0
      if (!group.visible) return
      group.scale.setScalar(size)
      // On the light background only what lies on the ground tells the speed.
      ground.visible = paved
      path.opacity = Math.min(1, 1.8 * shown)
      stone.color.copy(rock).lerp(white, paved ? 0 : 0.4)
      map.offset.x = -(gone / tile) % 1
      for (const { mesh, i, x, z, size, tilt } of scatter) {
        const at = (((x + gone / (2 * reach)) % 1) + 1) % 1
        const far = Math.hypot(2 * at - 1, z / across)
        const s = size * shown * (1 - T.MathUtils.smoothstep(far, 0.62, 0.93))
        put.position.set((2 * at - 1) * reach, mesh === rocks ? 0.22 * s - 0.02 : -0.04, z)
        put.rotation.set(tilt * (mesh === rocks ? 1 : 0.6), tilt * 3, mesh === rocks ? tilt : tilt * 0.8)
        put.scale.set(s, mesh === rocks ? 0.62 * s : s, s)
        put.updateMatrix()
        mesh.setMatrixAt(i, put.matrix)
      }
      rocks.instanceMatrix.needsUpdate = gems.instanceMatrix.needsUpdate = true
    },
  }
}
