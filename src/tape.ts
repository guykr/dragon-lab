import { BufferAttribute, BufferGeometry } from 'three'

// Building a dragon is deterministic, and nearly all of it goes into a few pure
// steps. A worker runs the whole build and records what those steps produced.
// The page then runs the same build and plays the results back, which leaves
// only the light work: the rig, the eyes and the closures that animate them.
export type Entry = number | string | ArrayBufferView | undefined
export type Tape = Entry[]
let tape: Tape | undefined,
  playing = false,
  at = 0

export const replaying = () => playing
export const keep = (...entries: Entry[]) => {
  if (tape && !playing) tape.push(...entries)
}
export const next = <E extends Entry>() => tape![at++] as E

function using<R>(reel: Tape, play: boolean, build: () => R) {
  tape = reel
  playing = play
  at = 0
  try {
    return build()
  } finally {
    tape = undefined
    playing = false
  }
}
export function record(build: () => unknown): Tape {
  const reel: Tape = []
  using(reel, false, build)
  return reel
}
export const replay = <R>(reel: Tape | undefined, build: () => R) =>
  reel ? using(reel, true, build) : build()

// Replay a step that draws from a shared random stream by the number of draws,
// so whatever follows it sees the same numbers.
export function counted(rng: () => number) {
  let draws = 0
  return {
    rng: () => {
      draws++
      return rng()
    },
    keep: () => keep(draws),
  }
}
export function skip(rng: () => number) {
  for (let n = next<number>(); n > 0; n--) rng()
}
// A whole step that only fills a hide. The page skips it, since it gets the finished
// hide from the tape. Everything random in it has to come from the kit it is handed.
export function dressing<K extends { rng: () => number }>(kit: K, dress: (kit: K) => void) {
  if (playing) return skip(kit.rng)
  const { rng, keep } = counted(kit.rng)
  dress({ ...kit, rng })
  keep()
}

const attributes = ['position', 'normal', 'color', 'uv', 'skinIndex', 'skinWeight', 'dye', 'mark'] as const
// Work out one list of numbers, or read what the worker found.
export function worked<A extends ArrayBufferView>(make: () => A | undefined): A | undefined {
  if (playing) return next<A | undefined>()
  const list = make()
  keep(list)
  return list
}
export function keepGeometry(g: BufferGeometry) {
  keep(g.index!.array, ...attributes.map((k) => g.getAttribute(k)?.array))
}
// Name what is needed. Handing over all of three as one object would put all of it into the worker.
export function nextGeometry() {
  const g = new BufferGeometry()
  g.setIndex(new BufferAttribute(next<Uint32Array>(), 1))
  for (const k of attributes) {
    const data = next<Float32Array | undefined>()
    const size = k === 'uv' || k === 'mark' ? 2 : k.startsWith('skin') ? 4 : 3
    if (data) g.setAttribute(k, new BufferAttribute(data, size))
  }
  return g
}
