import type { DNA } from './dna.ts'
import { hire } from './hire.ts'
import type { Look } from './lens.ts'
import type { Tape } from './tape.ts'
import type { Finer } from './thin.ts'

// What a worker is asked for: the tape of a dragon, or a small picture of one.
// `afar` asks for a dragon that is drawn with less detail. Its lists for that come after the tape.
export type Order = { d: DNA; preview: boolean; up: boolean; afar?: boolean; look?: Look; quality?: number }
export type Reply = { made?: Tape | string; finer?: Finer[] }

// One background builder that works through its jobs in order. Without workers
// every job resolves to nothing, and the page builds on its own thread.
export function builder() {
  type Job = { order: Order; done: (made?: Tape | string) => void; finer?: (lists: Finer[]) => void }
  const jobs: Job[] = []
  let worker: Worker | undefined,
    active: Job | undefined,
    last: Job | undefined,
    broken = false,
    // Some browsers cannot draw in a worker. Then only the page does.
    blind = false
  function finish(made?: Tape | string) {
    const job = active
    last = active
    active = undefined
    job?.done(made)
    advance()
  }
  function advance() {
    if (active || !(active = jobs.shift())) return
    if (broken) return finish()
    try {
      if (!worker) {
        worker = hire()
        worker.onmessage = ({ data: { made, finer } }: MessageEvent<Reply>) => {
          // The worker gives them up once it is asked for something else.
          if (finer) last?.finer?.(finer)
          else finish(made)
        }
        worker.onerror = () => {
          broken = true
          finish()
        }
      }
      worker.postMessage(active.order)
    } catch {
      broken = true
      finish()
    }
  }
  const ask = <M extends Tape | string>(order: Order, finer?: Job['finer']) =>
    new Promise<M | undefined>((done) => {
      jobs.push({ order, finer, done: done as Job['done'] })
      advance()
    })
  return {
    build: (d: DNA, preview = false, up = false, finer?: Job['finer']) => ask<Tape>({ d: { ...d }, preview, up, afar: !!finer }, finer),
    // The address of a finished picture, or nothing where the page has to draw it.
    async paint(d: DNA, look: Look, up: boolean, quality: number) {
      if (blind || broken || typeof OffscreenCanvas === 'undefined') return
      const url = await ask<string>({ d: { ...d }, preview: true, up, look, quality })
      if (!url) blind = true
      return url
    },
    // Drop what has not started. Those jobs resolve empty, so check they are
    // still wanted before building anything.
    clear: () => jobs.splice(0).forEach((job) => job.done()),
  }
}
