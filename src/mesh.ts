import { cornea } from './eyes.ts'
import { membrane, fibers, scaledHide, keratin } from './hide.ts'
import { flame, gauze, gem, plated, plume, sail, water } from './scales.ts'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type V = [number, number, number]
export const vec = (a: V) => new T.Vector3(...a)
export const plus = (v: V, w: V) => vec(v).add(vec(w)).toArray()
export const times = (v: V, t: number) => vec(v).multiplyScalar(t).toArray()
export const lerp = (v: V, w: V, t: number) => vec(v).lerp(vec(w), t).toArray()
export type Tint = T.Color | T.Color[]
export const grad = (cs: T.Color[], t: number) => {
  const x = T.MathUtils.clamp(t, 0, 1) * (cs.length - 1),
    i = Math.floor(x)
  return cs[i].clone().lerp(cs[Math.min(i + 1, cs.length - 1)], x - i)
}
export function finishes() {
  const make = (roughness: number, metalness = 0) =>
    new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: T.DoubleSide })
  return {
    stone: make(1),
    cornea: cornea(),
    web: membrane(),
    pelt: fibers(false),
    plume: fibers(true),
    glass: new T.MeshPhysicalMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.57,
      depthWrite: false,
      roughness: 0.2,
      iridescence: 1,
    }),
    hide: scaledHide(),
    pearl: scaledHide(false, false, true),
    armor: scaledHide(false, true),
    horn: keratin(),
    nap: scaledHide(true),
    crust: plated('crust'),
    slick: plated('slick'),
    claw: plated('claw'),
    sail: sail(),
    water: water(),
    vane: plume(),
    gem: gem(),
    flame: flame(),
    gauze: gauze(),
    satin: make(0.59),
    gloss: make(0.22),
    gold: make(0.34, 0.34),
    facet: make(0.29, 0.16),
    light: new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  }
}
type Finish = keyof ReturnType<typeof finishes>
export type Materials = ReturnType<typeof finishes>
export type Paint = (u: number, v: number) => T.Color
export class Part {
  group = new T.Group()
  batches = new Map<Finish, T.BufferGeometry[]>()
  // How many vertices each list holds so far.
  counts() {
    return new Map([...this.batches.values()].map((list) => [list, list.reduce((n, g) => n + g.attributes.position.count, 0)]))
  }
  add(g: T.BufferGeometry, c: Tint | Paint, m: Finish = 'satin') {
    const p = g.getAttribute('position'),
      uv = g.getAttribute('uv')
    const colors = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const col =
        typeof c === 'function' ? c(uv.getX(i), uv.getY(i)) : Array.isArray(c) ? grad(c, uv.getY(i)) : c
      col.toArray(colors, i * 3)
    }
    if (m === 'plume' || m === 'pelt') {
      for (let i = 0; i < p.count; i++) uv.setX(i, Math.sin(2 * Math.PI * uv.getX(i)))
    } else if (m !== 'horn' && m !== 'web') g.deleteAttribute('uv')
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    if (!this.batches.has(m)) this.batches.set(m, [])
    this.batches.get(m)!.push(g)
  }
  oval(p: V, r: V, c: Tint | Paint, rot: V = [0, 0, 0], m: Finish = 'satin', n = 20) {
    const g = new T.SphereGeometry(1, n, Math.ceil(n * 0.7))
    g.scale(...r)
      .rotateX(rot[0])
      .rotateY(rot[1])
      .rotateZ(rot[2])
      .translate(...p)
    this.add(g, c, m)
  }
  // Parallel transport keeps the cross section continuous through tight bends.
  tube(
    points: V[],
    r: number[],
    color: Tint | Paint,
    flat = 1,
    axis: V = [0, 0, 1],
    m: Finish = 'satin',
    sides = 12,
    steps = (points.length - 1) * 5,
  ) {
    const curve = new T.CatmullRomCurve3(points.map(vec), false, 'catmullrom', 0.46)
    const widths = new T.CatmullRomCurve3(
      r.map((x, i) => new T.Vector3(i, x, 0)),
      false,
      'catmullrom',
      0.45,
    )
    const pos = [],
      uv = [],
      idx = []
    let a = vec(axis)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        o = curve.getPoint(t),
        dir = curve.getTangent(t),
        w = Math.max(0.0001, widths.getPoint(t).y)
      if (Math.abs(a.dot(dir)) > 0.999)
        a = Math.abs(dir.x) < 0.85 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0)
      const b = dir.clone().cross(a).normalize()
      a = b.clone().cross(dir)
      for (let j = 0; j < sides; j++) {
        const u = j / sides,
          phi = u * Math.PI * 2
        pos.push(
          ...o
            .clone()
            .addScaledVector(a, Math.cos(phi) * w * flat)
            .addScaledVector(b, Math.sin(phi) * w)
            .toArray(),
        )
        uv.push(u, t)
        const k = i * sides + j,
          next = i * sides + ((j + 1) % sides)
        if (i) idx.push(k - sides, next - sides, k, next - sides, next, k)
      }
    }
    // Close roots and tips even when they are visible at extreme trait sizes.
    for (let i = 1; i < sides - 1; i++) {
      const k = steps * sides
      idx.push(0, i + 1, i, k, k + i, k + i + 1)
    }
    this.surface(pos, uv, idx, color, m)
  }
  surface(pos: number[], uv: number[], idx: number[], c: Tint | Paint, m: Finish) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    this.add(g, c, m)
  }
  // A thin cambered vane. The two halves differ in width and sweep
  // and curl away from the quill as it twists toward the point.
  private feather(points: V[], width: number, paint: Tint | Paint, axis: V, cup: number) {
    const curve = new T.CatmullRomCurve3(points.map(vec), false, 'catmullrom', 0.46)
    const end = points[3]
    const phase = end[0] * 17.3 + end[1] * 9.7 + Math.abs(end[2]) * 6.1
    const chirality = Math.sign(axis[2]) || 1
    const pos: number[] = [],
      uv: number[] = [],
      idx: number[] = []
    const normal = vec(axis).normalize()
    const cross = [-1, -0.63, -0.16, 0, 0.16, 0.63, 1]
    const rows = 17
    for (let j = 0; j <= rows; j++) {
      const t = j / rows,
        tangent = curve.getTangent(t)
      if (Math.abs(normal.dot(tangent)) > 0.999)
        normal.copy(Math.abs(tangent.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0))
      const across = normal.clone().cross(tangent).normalize()
      normal.crossVectors(tangent, across).normalize()
      const span = across
        .clone()
        .applyAxisAngle(
          tangent,
          chirality * (0.29 * t * t * Math.sin(phase) + 0.087 * Math.sin(t * 6 + phase)),
        )
      const up = tangent.clone().cross(span)
      const arc = Math.sin(Math.PI * t)
      const w = width * (0.012 + Math.pow(arc, 0.69) * (1.08 - 0.36 * t))
      const stem = curve.getPoint(t)
      for (const [i, x] of cross.entries()) {
        const s = Math.abs(x),
          side = x * chirality
        const asym = 1 + 0.17 * side + 0.044 * s * Math.sin(j * 2.18 + phase + side * 3)
        const point = stem
          .clone()
          .addScaledVector(span, w * x * asym)
          .addScaledVector(up, w * cup * (0.12 - 0.85 * s * s - 0.24 * s))
          .addScaledVector(tangent, w * (0.284 * s + 0.146 * s * s + 0.095 * side))
        const k = pos.length / 3
        pos.push(...point.toArray())
        // Part.add projects circumferential U onto signed vane width.
        uv.push(0.5 - Math.asin(x) / (Math.PI * 2), t)
        if (i && j) idx.push(k - cross.length - 1, k - cross.length, k, k - cross.length - 1, k, k - 1)
      }
    }
    this.surface(pos, uv, idx, paint, 'plume')
  }
  blade(
    a: V,
    b: V,
    w: number,
    c: Tint | Paint,
    axis: V = [0, 0, 1],
    bend: V = [0, 0, 0],
    thickness = 0.29,
    m: Finish = 'satin',
  ) {
    const path = [a, plus(lerp(a, b, 0.36), bend), plus(lerp(a, b, 0.72), times(bend, 0.86)), b]
    if (m === 'plume') return this.feather(path, w, c, axis, thickness)
    this.tube(path, [0.001, w, w * 0.73, 0], c, thickness, axis, m, 10, 11)
  }
  finish(materials: Materials) {
    for (const [type, geos] of this.batches) {
      const g = mergeGeometries(geos)
      if (type === 'facet') materials.facet.flatShading = true
      const mesh = new T.Mesh(g, materials[type])
      mesh.castShadow = type !== 'light'
      mesh.receiveShadow = type !== 'light'
      this.group.add(mesh)
      geos.forEach((o) => o.dispose())
    }
    this.batches.clear()
    return this.group
  }
}
export function dispose(group: T.Object3D) {
  group.traverse((o) => {
    if (o instanceof T.Mesh) o.geometry.dispose()
    if (o instanceof T.SkinnedMesh) o.skeleton.dispose()
    if (o instanceof T.Points) {
      o.geometry.dispose()
      o.material.dispose()
    }
  })
  group.removeFromParent()
}
