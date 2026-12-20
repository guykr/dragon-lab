import { MathUtils, Vector3, type BufferGeometry } from 'three'

// The jaw is a separate morph target. Fit a common tangent and skin tone
// to its overlap with the skull while keeping both meshes free to animate.
// Only the bridge and upper cheek participate, never the lip or socket.
export function blendMuzzle(
  skull: BufferGeometry,
  halves: BufferGeometry[],
  stride: number,
  strength: number,
) {
  const radius = 0.164
  const smooth = MathUtils.smoothstep
  const grid = new Map<number, number[]>()
  const key = (p: Vector3) =>
    Math.floor(p.x / radius) + 64 * Math.floor(p.y / radius) + 4096 * Math.floor(p.z / radius)
  const p = new Vector3(),
    q = new Vector3(),
    n = new Vector3(),
    m = new Vector3()
  const skin = skull.attributes
  for (let i = 0; i < skin.position.count; i++) {
    p.fromBufferAttribute(skin.position, i)
    if (p.x > -0.39 || p.y < -0.38 || p.y > 0.62) continue
    const k = key(p)
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k)!.push(i)
  }
  // Accumulate on both sides before writing. This makes the result
  // independent of which half of the face is processed first.
  function contacts(g: BufferGeometry) {
    const { position, normal, color } = g.attributes
    const sum = new Float32Array(position.count * 8)
    function add(i: number, other: BufferGeometry['attributes'], j: number, w: number) {
      const a = i * 8
      sum[a] += w
      sum[a + 1] = Math.max(sum[a + 1], w)
      sum[a + 2] += w * other.normal.getX(j)
      sum[a + 3] += w * other.normal.getY(j)
      sum[a + 4] += w * other.normal.getZ(j)
      sum[a + 5] += w * other.color.getX(j)
      sum[a + 6] += w * other.color.getY(j)
      sum[a + 7] += w * other.color.getZ(j)
    }
    function apply() {
      for (let i = 0; i < position.count; i++) {
        const a = 8 * i
        if (!sum[a]) continue
        const t = 0.5 * strength * smooth(sum[a + 1], 0.08, 0.72)
        n.fromBufferAttribute(normal, i)
          .lerp(m.fromArray(sum, a + 2).normalize(), t)
          .normalize()
        normal.setXYZ(i, n.x, n.y, n.z)
        q.fromBufferAttribute(color, i).lerp(m.fromArray(sum, a + 5).divideScalar(sum[a]), t)
        color.setXYZ(i, q.x, q.y, q.z)
      }
    }
    return { add, apply }
  }
  const base = contacts(skull)
  const jaws = halves.map((half) => {
    const jaw = contacts(half)
    const { position, normal } = half.attributes
    for (let i = 0; i < position.count; i++) {
      if (i % stride > 6) continue
      p.fromBufferAttribute(position, i)
      if (p.x < -1.31 || p.x > -0.32) continue
      n.fromBufferAttribute(normal, i)
      const cell = key(p)
      for (let z = -1; z <= 1; z++)
        for (let y = -1; y <= 1; y++)
          for (let x = -1; x <= 1; x++) {
            const near = grid.get(cell + x + y * 64 + z * 4096)
            if (!near) continue
            for (const j of near) {
              q.fromBufferAttribute(skin.position, j)
              const distance = p.distanceToSquared(q) / (radius * radius)
              if (distance >= 1) continue
              const align = n.dot(m.fromBufferAttribute(skin.normal, j))
              if (align <= 0) continue
              const eye = Math.hypot(q.x + 0.63, 1.3 * (q.y - 0.1), Math.abs(q.z) - 0.68)
              const w = (1 - distance) ** 2 * smooth(align, 0, 0.56) * smooth(eye, 0.163, 0.26)
              if (w > 0) {
                base.add(j, half.attributes, i, w)
                jaw.add(i, skin, j, w)
              }
            }
          }
    }
    return jaw
  })
  base.apply()
  jaws.forEach((jaw) => jaw.apply())
}
