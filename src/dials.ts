import type { Knob } from './dna.ts'

// A picture for every slider: a little dragon, or its face, with the part that
// changes lit up and arrows for the way it goes.
export type Dial = Knob | 'size' | 'horns' | 'span' | 'hue'

const pieces = {
  head: 'M1.6 8.6C2 6.6 4.6 6.2 7 5.2L11.6 2.6 11 5.8C12.4 7.4 12 9.6 10 10.4 7 11.4 3.6 11 1.9 10.2Z',
  neck: 'M7.6 10.6C10 10.4 11.6 8.6 11.7 6.6 15 8 17 10.6 18.4 13.4L12.4 18C12.2 14.4 10.4 12 7.6 10.6Z',
  trunk: 'M12 16.6C12 12.8 15 11.8 18.4 12.2L27 13C30 13.4 31 15.6 30.4 18 29.6 20.6 26 20.8 23.4 20.6L16.4 21.4C13.4 21.4 12 19.6 12 16.6Z',
  tail: 'M28.4 13.8C33 15.4 35.2 13.6 35.4 10.8 35.6 8 37 6.4 39.2 6.6 37.8 8.4 38.2 10.4 38 12.6 37.4 17.6 33 20 28 19.4Z',
  arm: 'M13.4 18.6L18 18.6 17.2 25.4C17.2 26.8 16.6 27.4 15.4 27.4L11.4 27.4C11.6 26 12.6 25.4 13.8 25.2Z',
  leg: 'M24.6 18.2L30 17 28.6 21.8 29 25.6C29 26.8 28.4 27.4 27.2 27.4L23.2 27.4C23.4 26 24.4 25.4 25.6 25.2L25 21.8Z',
}
type Piece = keyof typeof pieces
// Horn and spikes, or it would be a dog.
const thorns = 'M9.6 4.4L15.6 .4 11.8 6.2ZM13.4 8.4L17 6.6 16 10.4ZM17.6 12.6L20 8.6 21.8 12.8ZM22.2 12.8L24.8 9.2 26.4 13.2ZM26.8 13.4L30 10.4 31 14.4Z'
const picture = (inside: string, box = '0 0 40 30') => '<svg class="dial" viewBox="' + box + '" aria-hidden="true">' + inside + '</svg>'
const body = (lit: Piece[], more = '') =>
  picture(
    '<path class="' + (lit.length > 5 ? 'lit' : 'dim') + '" d="' + thorns + '"/>' +
    (Object.keys(pieces) as Piece[])
      .sort((a, b) => +lit.includes(a) - +lit.includes(b))
      .map((k) => '<path class="' + (lit.includes(k) ? 'lit' : 'dim') + '" d="' + pieces[k] + '"/>')
      .join('') + more,
  )
// An arrow with a head at both ends.
const span = (x0: number, y0: number, x1: number, y1: number, h = 1.9) => {
  const n = Math.hypot(x1 - x0, y1 - y0),
    u = ((x1 - x0) / n) * h,
    v = ((y1 - y0) / n) * h
  const tip = (x: number, y: number, s: number) =>
    'M' + [x + s * (u - v), y + s * (v + u)].map((q) => q.toFixed(1)) + 'L' + x + ' ' + y + 'L' + [x + s * (u + v), y + s * (v - u)].map((q) => q.toFixed(1))
  return '<path class="way" d="M' + x0 + ' ' + y0 + 'L' + x1 + ' ' + y1 + tip(x0, y0, 1) + tip(x1, y1, -1) + '"/>'
}
const blob = (x: number, y: number, rx: number, ry: number) => '<ellipse class="lit" cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '"/>'

// The face looks left as well: skull, then muzzle.
const skull = 'M14.6 8.4C17 4.4 22 3.4 26.4 5L34 2.6 30.6 8.4C32.6 12.6 31.6 18.6 27.4 21.4 23.4 24 18.4 22.8 15.4 21Z',
  muzzle = 'M16 9.2C12 11 8.4 11.4 5 13.4 3 14.6 3 17.6 5 18.8 8.4 20.6 12.4 21 16.6 21.4Z'
const face = (lit: 'skull' | 'muzzle' | '', more = '') =>
  picture(
    '<path class="' + (lit === 'skull' ? 'lit' : 'dim') + '" d="' + skull + '"/><path class="' + (lit ? 'lit' : 'dim') + '" d="' + muzzle + '"/><circle class="hole" cx="19.6" cy="11.4" r="2"/><circle class="hole" cx="6.4" cy="14.6" r=".9"/><path class="mouth" d="M5.4 18.2C10 17 14 18.8 18.6 17"/>' + more,
  )
const almond = 'M4 15C9 7.4 14.4 5 20 5S31 7.4 36 15C31 22.6 25.6 25 20 25S9 22.6 4 15Z'
const wedge = (i: number, n: number, r: number) => {
  const at = (a: number) => (20 + r * Math.cos(a)).toFixed(2) + ' ' + (15 + r * Math.sin(a)).toFixed(2)
  const a = (2 * Math.PI * i) / n
  return '<path fill="hsl(' + (360 * i) / n + ' 80% 64%)" d="M20 15L' + at(a) + 'A' + r + ' ' + r + ' 0 0 1 ' + at(a + (2 * Math.PI) / n + 0.03) + 'Z"/>'
}
const wing = 'M7 27C6 14 15 5 35 3 33.6 8.6 30.6 11.6 26.6 13 27.4 17 24 20 19.6 19.8 19 24 14.4 26.8 7 27Z'

export const dials: Record<Dial, string> = {
  size: body(['head', 'neck', 'trunk', 'tail', 'arm', 'leg'], span(29, 8.6, 35, 2.6) + span(2.4, 22, 8.4, 16)),
  chest: body([], blob(15.6, 16.4, 5.8, 6.4) + span(15.6, 11.4, 15.6, 21.4)),
  belly: body([], blob(21.6, 18.6, 6.4, 5.8) + span(21.6, 14.2, 21.6, 23)),
  hips: body([], blob(27.4, 16.6, 5.8, 6) + span(27.4, 12, 27.4, 21.2)),
  trunk: body(['trunk'], span(13, 4.4, 31, 4.4)),
  neck: body(['neck'], span(3.6, 13.8, 9.4, 20.4)),
  limbs: body(['arm', 'leg'], span(9.4, 30, 19.6, 30) + span(21.6, 30, 31.8, 30)),
  arms: body(['arm'], span(8.4, 17.6, 8.4, 28)),
  legs: body(['leg'], span(33.4, 18.6, 33.4, 28)),
  heft: body(['tail'], span(30.4, 8.6, 35.8, 21.6)),
  muzzle: face('muzzle', span(4, 26.4, 17, 26.4)).replace(/class="lit"(?= d="M14.6)/, 'class="dim"'),
  skull: face('skull', span(31, 27, 37, 21) + span(4, 9, 10, 3)),
  eyes: picture('<path class="dim" d="' + almond + '"/><circle class="lit" cx="20" cy="15" r="8"/><circle class="hole" cx="20" cy="15" r="3.4"/>' + span(3, 26, 9, 20) + span(37, 4, 31, 10)),
  iris: picture('<path class="dim" d="' + almond + '"/>' + Array.from({ length: 9 }, (_, i) => wedge(i, 9, 8.4)).join('') + '<circle class="hole" cx="20" cy="15" r="3.6"/>'),
  horns: picture('<path class="lit" d="M8 25L5 9 13.4 15 20 4 26.6 15 35 9 32 25Z"/>' + span(20, 12, 20, 22)),
  span: picture('<path class="lit" d="' + wing + '"/>' + span(12.4, 21.4, 25.6, 8.2)),
  sweep: picture('<path class="dim" d="' + wing + '" transform="rotate(24 7 27)"/><path class="lit" d="' + wing + '" transform="rotate(-8 7 27) scale(.96)"/><path class="way" d="M36.6 7.4C38.4 11.6 38.4 16 36.8 20.4M34.6 9.6L36.6 7.2 39 9M34.6 18.4L36.6 20.8 39.2 19.2"/>'),
  hue: picture('<path class="lit" d="M20 3C26 10 30 14.4 30 19A10 9.4 0 0 1 10 19C10 14.4 14 10 20 3Z"/><path class="hole" d="M20 3C26 10 30 14.4 30 19A10 9.4 0 0 1 20 28.4Z" opacity=".5"/>'),
}
