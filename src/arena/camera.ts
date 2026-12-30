import * as T from 'three'
import type { Fighter } from './fighter.ts'
import { floorRadius, openness } from './place.ts'

// Where a camera stands. Every view is worked out from where the dragons are at this very
// moment, so any moment of a fight can be looked at on its own.
export type View = { eye: T.Vector3; at: T.Vector3; fov: number; roll?: number }
const { sin, cos, tan, abs, min, max, PI } = Math
const rad = PI / 180
const mix = (a: number, b: number, t: number) => a + (b - a) * t

// The towers beside the gates are higher than the wall and reach further in.
const gate = (x: number, z: number) => abs(x) > floorRadius - 1.4 && abs(z) < 4.2
// Whether a camera hangs in the air of the arena and not inside a wall or over the seats.
const free = ({ x, y, z }: T.Vector3) => {
  const r = Math.hypot(x, z)
  if (gate(x, z) && y < 7.5) return false
  return r < floorRadius - 0.7 || z > r * sin(openness + 0.06) || y > 5 + 0.8 * max(0, r - floorRadius)
}

// Whether nothing that was built stands between a camera and a dragon.
const clear = (eye: T.Vector3, p: T.Vector3) => {
  // A long tail may lie at the wall itself.
  if (Math.hypot(p.x, p.z) > floorRadius - 2.5) return true
  for (let k = 0; k < 1; k += 0.06) {
    const x = mix(eye.x, p.x, k),
      z = mix(eye.z, p.z, k),
      r = Math.hypot(x, z)
    if (gate(x, z) && mix(eye.y, p.y, k) < 7.5) return false
    if (r > floorRadius - 0.2 && z < r * sin(openness + 0.05) && mix(eye.y, p.y, k) < 2.6 + 0.95 * (r - floorRadius) + (r > floorRadius + 5 ? 3 : 0)) return false
  }
  return true
}

// Where a dragon stands at some moment that is not now.
export type Post = { x: number; z: number; air: number }

export function director(aspect: () => number) {
  // A tall phone sees two dragons best from nearly behind one of them.
  const upright = () => T.MathUtils.clamp((1.15 - aspect()) / 0.55, 0, 1)
  // What has to be in view: the body, not the tips of its wings.
  function bounds(f: Fighter, list: T.Vector3[], tight = 0, { x, z, air }: Post = { x: f.place.position.x, z: f.place.position.z, air: f.air }) {
    const deep = min(0.9, 0.3 * f.long)
    for (const dx of [f.way * f.front, -f.way * mix(f.back, 0.35 * f.back, tight)])
      for (const y of [air * 0.9, air + f.tall])
        for (const dz of [-deep, deep]) list.push(new T.Vector3(x + dx, y, z + dz))
  }
  // The closest camera in some direction that sees all these points. Bars and words cover
  // the top and the bottom of the picture, so both are kept free.
  function fit(points: T.Vector3[], azimuth: number, height: number, fov: number, room = 1): View {
    // Turns toward the open side first, and only then climbs above the wall.
    let spare: View | undefined
    for (let el = height, k = 0; ; k++) {
      if (k) (k < 7 && upright() < 0.5 ? (azimuth *= 0.8) : ((el += 3), (azimuth *= 0.95)))
      const dir = new T.Vector3(sin(azimuth * rad) * cos(el * rad), sin(el * rad), cos(azimuth * rad) * cos(el * rad)),
        right = new T.Vector3(cos(azimuth * rad), 0, -sin(azimuth * rad)),
        up = dir.clone().cross(right),
        th = (tan((fov / 2) * rad) * aspect() * 0.92) / room,
        tall = tan((fov / 2) * rad) / room,
        top = tall * mix(0.68, 0.6, upright()),
        low = tall * mix(0.84, 0.72, upright())
      let r = -Infinity,
        l = -Infinity,
        u = -Infinity,
        d = -Infinity
      for (const p of points) {
        const x = p.dot(right),
          y = p.dot(up),
          z = -p.dot(dir)
        r = max(r, x - th * z)
        l = max(l, -x - th * z)
        u = max(u, y - top * z)
        d = max(d, -y - low * z)
      }
      const across = -(r + l) / (2 * th),
        along = -(u + d) / (top + low),
        z = min(across, along),
        x = (r - l) / 2,
        // Whatever height is left over goes to both sides alike.
        y = (u + top * z - (d + low * z)) / 2
      const eye = right.multiplyScalar(x).addScaledVector(up, y).addScaledVector(dir, -z)
      const open = free(eye),
        view = { eye, at: eye.clone().addScaledVector(dir, -10), fov }
      eye.y = max(0.3, eye.y)
      if (open && points.every((p) => clear(eye, p))) return view
      // Better a stone in the corner of the picture than a view from the clouds.
      if (open) spare ??= view
      if (el > 48) return spare ?? view
    }
  }
  return {
    upright,
    fit,
    // Both dragons. `azimuth` runs from the front toward the right. With `posts` it sees all of
    // these places, whatever the dragons do in the meantime.
    pair(list: Fighter[], azimuth: number, height = 7, fov = 32, room = 1, tight = 0, posts?: Post[][]) {
      const points: T.Vector3[] = []
      list.forEach((f, i) => (posts ? posts[i].forEach((p) => bounds(f, points, tight, p)) : bounds(f, points, tight)))
      const k = upright(),
        side = Math.sign(azimuth) || 1
      return fit(points, mix(azimuth, side * 42, k), mix(height, height + 9, k), mix(fov, 46, k), room)
    },
    // Close to a face, from the side of the foe and a little toward the viewer.
    face(f: Fighter, around: number, height = 4, fov = 30, room = 1): View {
      const at = f.head(new T.Vector3()),
        nose = f.snout(new T.Vector3())
      at.lerp(nose, 0.35)
      const a = (90 - around) * rad,
        far = (f.skull * 2.3 * room) / tan((fov / 2) * rad) / min(1, 0.55 + 0.5 * aspect())
      const eye = new T.Vector3(f.way * sin(a) * cos(height * rad), sin(height * rad), cos(a) * cos(height * rad)).multiplyScalar(far).add(at)
      eye.y = max(0.22, eye.y)
      return { eye, at: at.addScaledVector(new T.Vector3(0, 1, 0), 0.12 * f.skull), fov }
    },
    // Past the shoulder of one at the other.
    over(f: Fighter, foe: Fighter, side = 1, room = 1): View {
      const big = max(f.tall, 0.5 * foe.tall),
        { x, z } = f.place.position
      const eye = new T.Vector3(x - f.way * (f.back * 0.75 + 0.9 * big * room + 0.6), max(0.5, f.tall * 1.12 + 0.25 * foe.tall + 0.2), z + side * (0.5 + 0.62 * big * room))
      const goal = foe.place.position
      // With its back to the wall there is no room behind it.
      if (!free(eye) || !clear(eye, f.head(new T.Vector3())) || !clear(eye, foe.head(new T.Vector3()))) return this.pair([f, foe], 34 * f.way * side, 9, 34, 1.04 * room, 0.7)
      return { eye, at: new T.Vector3(mix(goal.x, x, 0.22), mix(0.5 * foe.tall, 0.62 * f.tall, 0.35), mix(goal.z, z, 0.3)), fov: mix(38, 52, upright()) }
    },
    // From the sand up at one of them, all of it in view.
    hero(f: Fighter, around: number, room = 1, fov = 34): View {
      const points: T.Vector3[] = []
      bounds(f, points, 0.6)
      const v = fit(points, f.way * (90 - around), 1, fov, room)
      return v
    },
  }
}
export type Director = ReturnType<typeof director>
