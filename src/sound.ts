// Small synthesized sounds for hatching and saving. Off until switched on.
const setting = 'dragon-lab:sound'
let on = false,
  context: AudioContext | undefined
try {
  on = localStorage.getItem(setting) === 'on'
} catch {}

export const sounding = () => on
export function sound(next: boolean) {
  on = next
  try {
    localStorage.setItem(setting, next ? 'on' : 'off')
  } catch {}
}
function output() {
  if (!on) return
  context ??= new AudioContext()
  void context.resume()
  return context
}
function tone(at: number, pitch: number, length: number, volume: number, type: OscillatorType = 'sine') {
  const c = context!,
    o = c.createOscillator(),
    g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(pitch, at)
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(volume, at + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, at + length)
  o.connect(g).connect(c.destination)
  o.start(at)
  o.stop(at + length)
  return o
}
function crackle(at: number, length: number, volume: number, pitch: number) {
  const c = context!,
    buffer = c.createBuffer(1, Math.ceil(c.sampleRate * length), c.sampleRate),
    data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) {
    const grain = Math.random() < 0.06 ? 1 : 0.22
    data[i] = (Math.random() * 2 - 1) * grain * (1 - i / data.length) ** 2.4
  }
  const source = c.createBufferSource(),
    filter = c.createBiquadFilter(),
    g = c.createGain()
  source.buffer = buffer
  filter.type = 'bandpass'
  filter.frequency.value = pitch
  filter.Q.value = 0.7
  g.gain.value = volume
  source.connect(filter).connect(g).connect(c.destination)
  source.start(at)
}
// Each element has a scale of its own.
const keys = [392, 330, 523.25, 293.66, 440]
export function knock() {
  const c = output()
  if (!c) return
  for (const [i, at] of [0.12, 0.5, 0.86].entries()) {
    tone(c.currentTime + at, 150 + 25 * i, 0.12, 0.22).frequency.exponentialRampToValueAtTime(70, c.currentTime + at + 0.12)
    crackle(c.currentTime + at, 0.05 + 0.05 * i, 0.25 + 0.15 * i, 2600)
  }
}
export function chime(element: number, rare = false, shell = false) {
  const c = output()
  if (!c) return
  const at = c.currentTime
  if (shell) crackle(at, 0.32, 0.7, 1900)
  const steps = rare ? [1, 1.25, 1.5, 2, 2.5, 3, 4] : [1, 1.25, 1.5, 2]
  steps.forEach((s, i) => {
    tone(at + 0.08 + 0.085 * i, keys[element] * s, 0.7, 0.11)
    tone(at + 0.08 + 0.085 * i, keys[element] * s * 2.01, 0.4, 0.035, 'triangle')
  })
}
