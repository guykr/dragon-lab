import * as T from 'three'
import type { Order, Reply } from './builder.ts'
import { dragon } from './dragon.ts'
import { groomed } from './groom.ts'
import { address, compose, lighting, sitters, thumbSize, trusting } from './lens.ts'
import { finishes } from './mesh.ts'
import { ready, simplify } from './simplify.ts'
import { record } from './tape.ts'
import { finer, thinned } from './thin.ts'

const materials = finishes()
const reply = (what: Reply, transfer: Transferable[] = []) => self.postMessage(what, { transfer })
// Counts what it was asked for.
let asked = 0
async function sculpt(order: Order) {
  const { d, preview, up } = order,
    mine = asked
  let lists: ReturnType<typeof finer> | undefined
  const tape = record(() => {
    const model = dragon(d, materials, preview, up)
    if (preview) return
    thinned(groomed(model, materials, order.afar), materials)
    if (order.afar) lists = finer(model.root, simplify)
  })
  reply({ made: tape }, [...new Set(tape.filter((e) => ArrayBuffer.isView(e)).map((e) => e.buffer as ArrayBuffer))])
  // The dragon can be shown by now. The rest makes it lighter to draw, unless the next one is due.
  const done = []
  for (const one of lists ?? []) {
    done.push(one)
    await new Promise((next) => setTimeout(next))
    if (asked !== mine) return
  }
  if (lists) reply({ finer: done })
}

// Small pictures never touch the page: they are built, drawn and encoded here.
function studio() {
  const canvas = new OffscreenCanvas(...thumbSize),
    renderer = trusting(new T.WebGLRenderer({ canvas, alpha: true, antialias: true })),
    scene = new T.Scene(),
    lens = new T.OrthographicCamera(-4, 4, 3, -3, 0.1, 60)
  renderer.setSize(...thumbSize, false)
  lighting(scene)
  const sitter = sitters((d, up) => dragon(d, materials, true, up))
  return async ({ d, up, look = {}, quality }: Order) => {
    const model = await sitter(d, up, look)
    scene.add(model.root)
    compose(lens, model, d, look)
    renderer.render(scene, lens)
    scene.remove(model.root)
    return address(await canvas.convertToBlob({ type: 'image/webp', quality }))
  }
}
let paint: ReturnType<typeof studio> | undefined

self.onmessage = async ({ data }: MessageEvent<Order>) => {
  asked++
  try {
    await ready
    if (data.look) reply({ made: await (paint ??= studio())(data) })
    else await sculpt(data)
  } catch {
    // The page builds this one itself, and reports whatever is wrong.
    reply({})
  }
}
