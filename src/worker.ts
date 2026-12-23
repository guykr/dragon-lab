import { dragon } from './dragon.ts'
import { groomed } from './groom.ts'
import { finishes } from './mesh.ts'
import { record } from './tape.ts'
import type { DNA } from './dna.ts'

const materials = finishes()
self.onmessage = ({ data }: MessageEvent<{ d: DNA; preview: boolean; up: boolean }>) => {
  try {
    const tape = record(() => {
      const model = dragon(data.d, materials, data.preview, data.up)
      if (!data.preview) groomed(model, materials)
    })
    const buffers = new Set(tape.filter((e) => ArrayBuffer.isView(e)).map((e) => e.buffer as ArrayBuffer))
    self.postMessage(tape, { transfer: [...buffers] })
  } catch {
    // The page builds this one itself, and reports whatever is wrong.
    self.postMessage(undefined)
  }
}
