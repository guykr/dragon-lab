import { Vector3, BufferGeometry, Float32BufferAttribute, MathUtils } from 'three'
import type { Part } from './mesh.ts'
import { random, maturity, type DNA } from './dna.ts'

// Build keeled, overlapping shields directly on the sculpted surface. Each
// accepted skin sample supplies its own normal and the underlying pigment.
// The exposed lip faces downstream, toward the nape or down the limb.
export function scutes(part: Part, d: DNA, face: boolean, preview: boolean) {
  const stage = MathUtils.smoothstep(maturity(d), 0.29, 1)
  if (!stage || preview || d.body === 5 || (d.body === 10 && d.element !== 1) || d.body === 6) return
  const { position, normal, color } = part.batches.get('hide')![0].attributes
  const rng = random(d.seed + (face ? 1609 : 3319))
  const point = new Vector3(),
    n = new Vector3(),
    flow = new Vector3(),
    across = new Vector3(),
    q = new Vector3()
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const occupied = new Set<number>()
  const pitch = face ? 0.078 : 0.128
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i)
    n.fromBufferAttribute(normal, i)
    const { x, y, z } = point
    const side = Math.abs(z)
    if (n.y < -0.34) continue
    const temple = face && y < 0.355 && y > -0.2 && x > -0.392 && x < 0.27 && side > 0.762
    if (face) {
      // Only the skull receives scales. Leave the eye opening, bill and lip free.
      if (
        (!temple && y < 0.22) ||
        x < -0.884 ||
        (d.face === 1 && x < -0.54) ||
        (!temple && x < -0.32 && side > 0.43 && y < 0.364)
      )
        continue
      // Fan out from the outer eye corner, following the cheek and brow.
      flow.set(1, temple ? 0.084 + 0.86 * y : 0.52, temple ? 0.32 * z : 1.04 * z)
    } else {
      if (y < 0.276 || (side < 0.53 && n.x < -0.38) || (x > 1.62 && y < 0.56)) continue
      if (d.body === 12 && (x < -0.8 || y > 2.3)) continue
      const limb = MathUtils.smoothstep(side, 0.61, 0.87) * (1 - MathUtils.smoothstep(y, 1.19, 2.24))
      flow.set(1 - 0.86 * limb, -0.12 - 0.92 * limb, z * 0.08)
    }
    const cell = Math.floor(x / pitch) + 128 * Math.floor(y / pitch) + 16384 * Math.floor(z / pitch)
    if (occupied.has(cell) || rng() > (temple ? 0.59 : face ? 0.32 : 0.127) * stage) continue
    occupied.add(cell)
    flow.addScaledVector(n, -n.dot(flow))
    if (flow.lengthSq() < 0.031) continue
    flow.normalize()
    across.crossVectors(n, flow).normalize()
    const size = pitch * (0.72 + rng() * 0.61) * (0.68 + 0.32 * stage)
    // Armored shoulders carry longer shields than the flanks. Short
    // scales on the bridge give way to swept plates at the horn roots.
    const ridge = face
      ? MathUtils.smoothstep(y, 0.34, 0.689)
      : MathUtils.smoothstep(side, 0.728, 1.09) * MathUtils.smoothstep(y, 0.91, 1.62)
    const length = size * ((temple ? 1.91 : face ? 1.52 : 1.25) + ridge * 0.475)
    const width = size * (0.46 + rng() * 0.18)
    const height =
      size * (temple ? 0.214 : face ? 0.169 : 0.127) * (1 + ridge * 1.19) * (0.73 + 0.58 * rng())
    const pigment = 0.83 + rng() * 0.37
    for (let j = 0; j < 5; j++) {
      const u = j / 4
      const shape = Math.sin(Math.PI * u) ** 0.62
      for (let k = 0; k < 5; k++) {
        const v = k / 2 - 1,
          at = positions.length / 3
        const edge = v * v
        const h =
          height * ((1.083 - 0.98 * edge) * shape + (0.49 + 0.48 * ridge) * u - 0.426 - 0.201 * ridge)
        q.copy(point)
          .addScaledVector(flow, length * (u - 0.41 - 0.147 * edge * shape))
          .addScaledVector(across, width * v * (0.026 + 0.974 * shape))
          .addScaledVector(n, h)
        positions.push(q.x, q.y, q.z)
        const tint = pigment * (0.67 + 0.37 * u + 0.174 * shape - 0.23 * edge)
        colors.push(color.getX(i) * tint, color.getY(i) * tint, color.getZ(i) * tint)
        if (j * k) indices.push(at - 6, at - 1, at, at - 6, at, at - 5)
      }
    }
  }
  if (!indices.length) return
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  if (!part.batches.has('armor')) part.batches.set('armor', [])
  part.batches.get('armor')!.push(g)
}
