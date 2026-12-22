import { knobs, traits, valid, type DNA } from './dna.ts'

// Everything a dragon is made of. Links and files come from elsewhere, so copy
// only these fields and check them like a saved dragon.
const fields = [
  ...Object.keys(traits),
  ...Object.keys(knobs),
  ...['seed', 'span', 'horns', 'size', 'hue', 'generation', 'echo', 'mutation'],
] as (keyof DNA)[]

export function read(data: unknown): DNA | undefined {
  if (!data || typeof data !== 'object') return
  const raw = data as Record<string, unknown>
  const d = Object.fromEntries(
    fields.filter((k) => Object.hasOwn(raw, k) && raw[k] !== undefined).map((k) => [k, raw[k]]),
  ) as unknown as DNA
  // Dragons saved before builds existed.
  d.build ??= 2
  return valid(d) ? d : undefined
}

const mark = '#dragon='
export const link = (d: DNA) =>
  mark + btoa(JSON.stringify(read(d))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
export const linked = (hash: string) => hash.startsWith(mark)
export function open(hash: string): DNA | undefined {
  try {
    return read(JSON.parse(atob(hash.slice(mark.length).replaceAll('-', '+').replaceAll('_', '/'))))
  } catch {
    return
  }
}

const format = 'dragon-lab:1'
// `extra` holds the names, family records and discoveries that go with them.
export const pack = (dragons: DNA[], extra: object = {}) =>
  JSON.stringify({ format, dragons, ...extra }, null, 1)
// Accepts a backup file or a bare list, and skips whatever is not a dragon.
export function unpack(
  text: string,
): { dragons: DNA[]; skipped: number; notes?: unknown; found?: unknown } | undefined {
  try {
    const data = JSON.parse(text)
    const list = Array.isArray(data) ? data : data?.format === format ? data.dragons : undefined
    if (!Array.isArray(list)) return
    const dragons = list.map(read).filter((d) => d !== undefined)
    const { notes, found } = Array.isArray(data) ? ({} as Record<string, unknown>) : data
    return {
      dragons,
      skipped: list.length - dragons.length,
      ...(notes ? { notes } : {}),
      ...(found ? { found } : {}),
    }
  } catch {
    return
  }
}
