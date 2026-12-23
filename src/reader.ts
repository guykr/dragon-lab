import { decipher, type Card, type Trouble } from './cardcode.ts'
import { scan, type Gray } from './scan.ts'
import { uncarve } from './teeth.ts'

// Read dragon cards from picture files and from a live camera. Everything stays
// on this device.
export type Glimpse = Card | Trouble | 'no picture' | 'no code' | 'blurry'
const meaning = (teeth: number[]) => uncarve(teeth, decipher)

type Source = ImageBitmap | HTMLVideoElement
function gray(source: Source, width: number, height: number, long: number): Gray {
  const scale = Math.min(1, long / Math.max(width, height)),
    canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const w = (canvas.width = Math.max(1, Math.round(width * scale))),
    h = (canvas.height = Math.max(1, Math.round(height * scale)))
  // The corners of a card are clear, so lay it on white.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, w, h)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, w, h),
    light = new Uint8Array(w * h)
  for (let i = 0; i < light.length; i++) light[i] = (data[4 * i] * 77 + data[4 * i + 1] * 150 + data[4 * i + 2] * 29) >> 8
  return { data: light, width: w, height: h }
}

const heaviest = 60e6
export async function readPicture(file: Blob): Promise<Glimpse> {
  if (file.size > heaviest) return 'no picture'
  let image: ImageBitmap
  try {
    image = await createImageBitmap(file)
  } catch {
    return 'no picture'
  }
  try {
    const { width, height } = image,
      long = Math.max(width, height)
    let seen = false
    // A card fills its own picture. In a photo it may be small, so look closer.
    for (const size of [1500, 3000, 800]) {
      if (size > 1500 && long <= 1500) continue
      if (size < 1500 && long <= size) continue
      const { result, seen: near } = scan(gray(image, width, height, size), meaning)
      if (result) return result
      seen ||= near
      await new Promise((done) => setTimeout(done))
    }
    return seen ? 'blurry' : 'no code'
  } finally {
    image.close()
  }
}

// Watch the camera until `found` accepts what it reads. Call the result to stop.
export async function watch(video: HTMLVideoElement, found: (glimpse: Card | Trouble) => boolean) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
  })
  let timer = 0,
    live = true
  const stop = () => {
    live = false
    clearTimeout(timer)
    for (const track of stream.getTracks()) track.stop()
    video.srcObject = null
  }
  const facing = stream.getVideoTracks()[0]?.getSettings().facingMode
  // People expect a mirror from a camera that faces them.
  video.classList.toggle('mirror', facing !== 'environment')
  video.srcObject = stream
  await video.play().catch(() => {})
  const look = () => {
    if (!live) return
    if (video.videoWidth) {
      const { result } = scan(gray(video, video.videoWidth, video.videoHeight, 1280), meaning, false)
      if (result && found(result)) return stop()
    }
    timer = window.setTimeout(look, 90)
  }
  look()
  return stop
}
