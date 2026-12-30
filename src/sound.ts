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

// The arena. Every noise is made on the spot, like the rest.
function rush(at: number, length: number, volume: number, sweep: [number, number, number], q = 0.8, type: BiquadFilterType = 'bandpass') {
  const c = context!,
    buffer = c.createBuffer(1, Math.ceil(c.sampleRate * length), c.sampleRate),
    data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const source = c.createBufferSource(),
    filter = c.createBiquadFilter(),
    g = c.createGain()
  source.buffer = buffer
  filter.type = type
  filter.Q.value = q
  filter.frequency.setValueAtTime(sweep[0], at)
  filter.frequency.exponentialRampToValueAtTime(sweep[1], at + 0.4 * length)
  filter.frequency.exponentialRampToValueAtTime(sweep[2], at + length)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(volume, at + 0.22 * length)
  g.gain.exponentialRampToValueAtTime(0.0001, at + length)
  source.connect(filter).connect(g).connect(c.destination)
  source.start(at)
}
function roar(at: number, size: number, length: number, volume: number) {
  const c = context!,
    pitch = 300 / (0.7 + 0.45 * size),
    filter = c.createBiquadFilter(),
    g = c.createGain()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(pitch * 3, at)
  filter.frequency.linearRampToValueAtTime(pitch * 7, at + 0.3 * length)
  filter.frequency.linearRampToValueAtTime(pitch * 2, at + length)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(volume, at + 0.14 * length)
  g.gain.exponentialRampToValueAtTime(0.0001, at + length)
  filter.connect(g).connect(c.destination)
  // A trembling voice in three parts.
  const shake = c.createOscillator(),
    much = c.createGain()
  shake.frequency.value = 27
  much.gain.value = pitch * 0.09
  shake.connect(much)
  for (const part of [1, 1.012, 0.502]) {
    const o = c.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(pitch * part * 0.8, at)
    o.frequency.linearRampToValueAtTime(pitch * part * 1.15, at + 0.25 * length)
    o.frequency.linearRampToValueAtTime(pitch * part * 0.6, at + length)
    much.connect(o.frequency)
    o.connect(filter)
    o.start(at)
    o.stop(at + length)
  }
  shake.start(at)
  shake.stop(at + length)
  rush(at, length, 0.3 * volume, [pitch * 3, pitch * 6, pitch * 2], 0.6)
}
const drop = (at: number, from: number, to: number, length: number, volume: number) => tone(at, from, length, volume).frequency.exponentialRampToValueAtTime(to, at + length)
// How a breath sounds: from, over and to these pitches.
const breaths: [number, number, number][] = [
  [900, 1700, 700],
  [260, 620, 180],
  [2400, 4200, 1800],
  [1400, 3000, 1200],
  [500, 1100, 380],
]
export function battle(what: string, loud = 1, element = 0) {
  const c = output()
  if (!c || document.hidden) return
  const at = c.currentTime + 0.01,
    much = Math.min(1, Math.max(0.2, loud))
  if (what === 'whoosh') rush(at, 0.34, 0.2 * much, [380, 1500, 320])
  else if (what === 'step') drop(at, 110, 50, 0.14, 0.2 * much)
  else if (what === 'thud' || what === 'fall') {
    drop(at, 150, 42, 0.32, 0.5 * much)
    rush(at, 0.24, 0.3 * much, [500, 260, 120], 0.5, 'lowpass')
  } else if (what === 'boom') {
    drop(at, 190, 34, 0.6, 0.6 * much)
    rush(at, 0.7, 0.42 * much, [1600, 420, 90], 0.5, 'lowpass')
    crackle(at, 0.3, 0.5 * much, 2200)
    ;[1, 1.5].forEach((s) => tone(at + 0.03, keys[element] * s, 0.5, 0.06, 'triangle'))
  } else if (what === 'roar') roar(at, loud, 0.75 + 0.12 * Math.min(4, loud), 0.2)
  else if (what === 'breath') {
    rush(at, 1.25, 0.34, breaths[element], element === 2 ? 1.6 : 0.6)
    if (element === 3) for (let i = 0; i < 9; i++) crackle(at + 0.12 * i, 0.08, 0.5, 3200 - 200 * i)
    if (element === 1) crackle(at, 1.1, 0.5, 900)
  } else if (what === 'charge') tone(at, keys[element] / 2, 0.75, 0.07, 'triangle').frequency.exponentialRampToValueAtTime(keys[element] * 2, at + 0.7)
  else if (what === 'block') {
    ;[1, 1.48, 2.1].forEach((s, i) => tone(at, 740 * s, 0.5 - 0.1 * i, 0.09, 'triangle'))
    drop(at, 140, 60, 0.2, 0.3)
  } else if (what === 'heart') [1, 1.335, 1.68].forEach((s, i) => tone(at + 0.11 * i, 660 * s, 0.5, 0.08))
  else if (what === 'firework') {
    drop(at, 240, 70, 0.24, 0.12)
    crackle(at + 0.05, 0.5, 0.22, 3000)
  } else if (what === 'shot') {
    drop(at, keys[element] * 1.5, keys[element] / 2, 0.24, 0.16 * much)
    rush(at, 0.3, 0.3 * much, breaths[element], 0.7)
  } else if (what === 'storm') {
    rush(at, 2.3, 0.4, [240, 900, 200], 0.8)
    rush(at + 0.3, 1.9, 0.2, [700, 1900, 500], 2.4)
    if (element === 3) for (let i = 0; i < 6; i++) crackle(at + 0.5 + 0.25 * i, 0.12, 0.6, 2600)
  } else if (what === 'clash') {
    rush(at, 1.1, 0.4, [500, 2600, 3400], 1.4)
    ;[1, 1.06].forEach((s) => tone(at, 160 * s, 1, 0.1, 'sawtooth').frequency.exponentialRampToValueAtTime(420 * s, at + 1))
  } else if (what === 'gong') [1, 1.41, 2.02, 2.74].forEach((s, i) => tone(at, 128 * s, 1.8 - 0.3 * i, 0.17 / (i + 1)))
  else if (what === 'card') {
    ;[1, 1.26, 1.5, 2, 2.52, 3].forEach((s, i) => tone(at + 0.055 * i, 523.25 * s, 0.7, 0.07))
    rush(at, 0.5, 0.2, [700, 4200, 2200], 0.7)
  } else if (what === 'win')
    [
      [0, 1],
      [0.14, 1],
      [0.28, 1],
      [0.42, 1.335],
      [0.7, 1.189],
      [0.86, 1.335],
      [1.04, 1.682],
    ].forEach(([wait, s]) => {
      tone(at + wait, 392 * s, 0.42, 0.1, 'triangle')
      tone(at + wait, 196 * s, 0.42, 0.07, 'sawtooth')
      tone(at + wait, 588 * s, 0.3, 0.04)
    })
}
