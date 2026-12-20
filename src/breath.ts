import { Float32BufferAttribute, MathUtils, Mesh, type Group } from 'three'
import type { V } from './mesh.ts'

// Bind once after the material batches have been merged. The expanding
// thorax displaces the coat, scales and trim at the same spatial coordinates.
// Feet, distal tail and the detached head lie outside the moving region.
export function bindBreath(torso: Group, spine: V[], breast: number, age: number) {
  const channels: number[][] = []
  const [cx, cy, cz] = spine[3]
  const radius = 0.75 + breast * 0.84
  const height = Math.max(0.92, breast * 1.44)
  const strength = 0.057 * age
  for (const child of torso.children) {
    if (!(child instanceof Mesh)) continue
    const g = child.geometry
    if (g.morphAttributes.position) continue
    const p = g.attributes.position
    const delta = new Float32Array(3 * p.count)
    let active = false
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      if (y <= 0.46) continue
      const dx = p.getX(i) - cx,
        dy = y - cy,
        dz = p.getZ(i) - cz
      const r = (dx / radius) ** 2 + (dy / height) ** 2 + (dz / radius) ** 2
      if (r >= 1.38) continue
      const w =
        strength * (1 - MathUtils.smoothstep(r, 0.16, 1.38)) * MathUtils.smoothstep(y, 0.46, 1.11)
      delta[i * 3] = w * (dx * 0.48 - 0.325)
      delta[i * 3 + 1] = w * (0.474 + 0.39 * dy)
      delta[i * 3 + 2] = w * dz
      active = true
    }
    if (!active) continue
    g.morphTargetsRelative = true
    g.morphAttributes.position = [new Float32BufferAttribute(delta, 3)]
    child.updateMorphTargets()
    channels.push(child.morphTargetInfluences!)
  }
  return (value: number) => {
    for (const weights of channels) weights[0] = value
  }
}
