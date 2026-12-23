import type { Card, Trouble } from './cardcode.ts'
import type { Sight } from './coach.ts'
import { look, remember, type Look, type Shot } from './looker.ts'
import Lookout from './lookout.ts?worker&inline'
import { cardSize } from './teeth.ts'

// Read dragon cards from picture files and from a live camera. Everything stays
// on this device.
export type Glimpse = Card | Trouble | 'no picture' | 'no code' | 'blurry'

type Source = ImageBitmap | HTMLVideoElement
const canvas = document.createElement('canvas')
// `left` and `top` say where the part of the source begins that is looked at.
function shoot(source: Source, width: number, height: number, long: number, left = 0, top = 0): Shot {
  const scale = Math.min(1, long / Math.max(width, height)),
    ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const w = (canvas.width = Math.max(1, Math.round(width * scale))),
    h = (canvas.height = Math.max(1, Math.round(height * scale)))
  // The corners of a card are clear, so lay it on white.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, w, h)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, left, top, width, height, 0, 0, w, h)
  return { pixels: ctx.getImageData(0, 0, w, h).data, width: w, height: h }
}
// A worker that looks at camera frames, or this page where there are no workers.
function lookout() {
  const memory = remember()
  let worker: Worker | undefined, answer: ((look?: Look) => void) | undefined
  const giveUp = () => {
    worker?.terminate()
    worker = undefined
    answer?.()
  }
  try {
    worker = new Lookout()
    worker.onmessage = ({ data }) => answer?.(data)
    worker.onerror = giveUp
  } catch {}
  return {
    async look(shot: Shot): Promise<Look> {
      if (worker) {
        // The page keeps its pixels, in case the worker turns out not to run.
        // It may also just never answer, and the camera must not wait for that.
        const late = setTimeout(giveUp, 5000)
        const found = await new Promise<Look | undefined>((done) => {
          answer = done
          worker!.postMessage(shot)
        })
        clearTimeout(late)
        if (found) return found
      }
      return look(shot, memory)
    },
    stop() {
      worker?.terminate()
      answer = undefined
    },
  }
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
    for (const size of [1500, 800, 3000]) {
      if (size > 1500 && long <= 1500) continue
      if (size < 1500 && long <= size) continue
      const { result, seen: near } = look(shoot(image, width, height, size))
      if (result) return result
      seen ||= near
      await new Promise((done) => setTimeout(done))
    }
    return seen ? 'blurry' : 'no code'
  } finally {
    image.close()
  }
}

// Watch the camera until `see` accepts what it is shown. Call the result to stop.
export type Glance = Sight & { glimpse?: Card | Trouble }
export async function watch(video: HTMLVideoElement, see: (glance: Glance) => boolean) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
  })
  const seer = lookout(),
    lens = video.parentElement!
  let timer = 0,
    live = true
  const stop = () => {
    live = false
    clearTimeout(timer)
    seer.stop()
    for (const track of stream.getTracks()) track.stop()
    if (video.srcObject === stream) video.srcObject = null
  }
  const track = stream.getVideoTracks()[0]
  // People expect a mirror from a camera that faces them.
  lens.classList.toggle('mirror', track?.getSettings().facingMode !== 'environment')
  video.srcObject = stream
  // Some browsers settle this late or never, so the loop below looks for pictures itself.
  void video.play().catch(() => {})
  let focused = false
  const next = () => {
    if (live) timer = window.setTimeout(watchOn, 25)
  }
  const watchOn = async () => {
    const { videoWidth: w, videoHeight: h, clientWidth, clientHeight } = video
    if (!w || !clientWidth || video.readyState < video.HAVE_CURRENT_DATA) return next()
    if (!focused) {
      // Some cameras focus once and never again unless they are asked to. Ask when
      // the picture runs, not while the camera is still starting.
      focused = true
      void track?.applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] }).catch(() => {})
    }
    // Few cameras are sharp up close, and people fill the frame they are given. A
    // closer view keeps the card at a distance where it can be in focus.
    const closer = Math.min(1.5, Math.max(1, Math.min(w, h) / 720))
    lens.style.setProperty('--closer', String(closer))
    // Look at what the page shows of the picture and a little around it. That
    // way what is on screen counts, and the card is seen in more detail.
    const zoom = Math.max(clientWidth / w, clientHeight / h) * closer,
      wide = Math.min(w, (1.12 * clientWidth) / zoom),
      high = Math.min(h, (1.12 * clientHeight) / zoom),
      left = (w - wide) / 2,
      top = (h - high) / 2
    const shot = shoot(video, wide, high, 1280, left, top),
      scale = wide / shot.width,
      { result, ring, marks, soft, light } = await seer.look(shot)
    if (!live) return
    const placed = <P extends { x: number; y: number }>(p: P): P => ({ ...p, x: left + p.x * scale, y: top + p.y * scale })
    const done = see({
      glimpse: result,
      ring: ring?.map(placed),
      marks: marks.map((m) => ({ ...placed(m), unit: m.unit * scale })),
      soft,
      light,
      room: Math.min(clientWidth, (clientHeight * cardSize[0]) / cardSize[1]) / zoom,
    })
    if (!done) next()
  }
  void watchOn()
  return stop
}
