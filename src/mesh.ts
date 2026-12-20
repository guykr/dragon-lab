import { cornea } from './eyes.ts'
import { membrane, fibers, scaledHide, keratin } from './hide.ts'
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
    this.tube(
      [a, plus(lerp(a, b, 0.36), bend), plus(lerp(a, b, 0.72), times(bend, 0.86)), b],
      m === 'plume'
        ? [0.004, w * 0.79, w, w * 0.91, w * 0.77, w * 0.53, 0.003]
        : [0.001, w, w * 0.73, 0],
      c,
      thickness,
      axis,
      m,
      10,
      11,
    )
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
    if (o instanceof T.Points) {
      o.geometry.dispose()
      o.material.dispose()
    }
  })
  group.removeFromParent()
}
