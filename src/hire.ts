// The finished page is one script, which knows that it is a worker when there is no document.
// So a worker runs that same script instead of a copy of three.js and all that builds a dragon.
function employ() {
  if (import.meta.env.DEV) {
    // Vite would bundle the worker once more if it could read this address.
    const source = './worker.ts'
    return new Worker(new URL(/* @vite-ignore */ source, import.meta.url), { type: 'module' })
  }
  const script = document.querySelector('script[type=module]')!.textContent!
  // From a file on disk only a plain worker starts, which lacks what a module brings: a scope
  // of its own and strict rules.
  const plain = ['(() => {"use strict";', script, '\n})()']
  return new Worker(URL.createObjectURL(new Blob(plain, { type: 'text/javascript' })))
}
// The first dragon waits for its worker, so that one starts before the page sets itself up.
let early: Worker | undefined,
  failed = false
export function prepare() {
  try {
    early = employ()
    // Nobody listens yet, so remember it for the builder.
    early.onerror = () => (failed = true)
  } catch {
    failed = true
  }
}
// Throws where workers do not work, and then the page builds.
export function hire() {
  if (failed) throw new Error('No worker')
  const worker = early ?? employ()
  early = undefined
  return worker
}
