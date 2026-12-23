import { decipher, type Card, type Trouble } from './cardcode.ts'
import { remember, scan, type Gray, type Memory, type Scan } from './scan.ts'
import { uncarve } from './teeth.ts'

// Looks for a card in one picture after another. The camera has a worker of its
// own run this, so that its picture stays smooth meanwhile.
export type Shot = { pixels: Uint8ClampedArray; width: number; height: number }
export type Look = Scan<Card | Trouble> & { light: number }
export function gray({ pixels, width, height }: Shot): Gray {
  const data = new Uint8Array(width * height)
  for (let i = 0; i < data.length; i++) data[i] = (pixels[4 * i] * 77 + pixels[4 * i + 1] * 150 + pixels[4 * i + 2] * 29) >> 8
  return { data, width, height }
}
export function look(shot: Shot, memory?: Memory): Look {
  const image = gray(shot)
  let light = 0
  for (let i = 0; i < image.data.length; i += 97) light += image.data[i]
  return { ...scan(image, (teeth, trust) => uncarve(teeth, decipher, trust), memory), light: light / Math.ceil(image.data.length / 97) }
}
export { remember }
