import type { DNA } from './dna.ts'
import type { Tape } from './tape.ts'
import Sculptor from './worker.ts?worker&inline'

// One background builder that works through its jobs in order. Without workers
// every job resolves to nothing, and the page builds on its own thread.
export function builder() {
  type Job = { d: DNA; preview: boolean; up: boolean; done: (tape?: Tape) => void }
  const jobs: Job[] = []
  let worker: Worker | undefined,
    active: Job | undefined,
    broken = false
  function finish(tape?: Tape) {
    const job = active
    active = undefined
    job?.done(tape)
    advance()
  }
  function advance() {
    if (active || !(active = jobs.shift())) return
    if (broken) return finish()
    try {
      if (!worker) {
        worker = new Sculptor()
        worker.onmessage = ({ data }) => finish(data)
        worker.onerror = () => {
          broken = true
          finish()
        }
      }
      worker.postMessage({ d: active.d, preview: active.preview, up: active.up })
    } catch {
      broken = true
      finish()
    }
  }
  return {
    build: (d: DNA, preview = false, up = false) =>
      new Promise<Tape | undefined>((done) => {
        jobs.push({ d: { ...d }, preview, up, done })
        advance()
      }),
    // Drop what has not started. Those jobs resolve empty, so check they are
    // still wanted before building anything.
    clear: () => jobs.splice(0).forEach((job) => job.done()),
  }
}
