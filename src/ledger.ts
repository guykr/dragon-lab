import { level, mutations, traits, type DNA } from './dna.ts'
import { read } from './share.ts'

// What the collection knows about a dragon beyond its DNA: the name it was
// given and who its parents were. The DNA itself is the key, so an ancestor that
// was never saved can still be drawn.
export const key = (d: DNA) => JSON.stringify(d, Object.keys(d).sort())
export type Note = { name?: string; parents?: [string, string] }
export type Notes = Record<string, Note>
export const nameLength = 24

function dna(k: unknown): DNA | undefined {
  try {
    return read(JSON.parse(String(k)))
  } catch {
    return
  }
}
export const dragonOf = (k: string) => dna(k)!

export const tidy = (name: unknown) =>
  typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, nameLength).trim() : ''

// Notes arrive from storage and from backup files, so rebuild them from parts
// that check out. A child is always younger than its parents, which rules out loops.
export function clean(data: unknown): Notes {
  const notes: Notes = {}
  if (!data || typeof data !== 'object') return notes
  for (const [k, raw] of Object.entries(data)) {
    const d = dna(k)
    if (!d || !raw || typeof raw !== 'object') continue
    const note: Note = {},
      name = tidy(raw.name)
    if (name) note.name = name
    if (Array.isArray(raw.parents) && raw.parents.length === 2) {
      const [a, b] = raw.parents.map(dna)
      if (a && b && Math.max(level(a), level(b)) < level(d)) note.parents = [key(a), key(b)]
    }
    if (note.name || note.parents) notes[key(d)] = note
  }
  return notes
}
// Keep the notes of these dragons and of everyone they descend from.
export function lineage(notes: Notes, roots: string[]): Notes {
  const kept: Notes = {},
    seen = new Set<string>(),
    open = [...roots]
  while (open.length) {
    const k = open.pop()!
    if (seen.has(k)) continue
    seen.add(k)
    if (!notes[k]) continue
    kept[k] = notes[k]
    open.push(...(notes[k].parents ?? []))
  }
  return kept
}

// The discovery book has a page for every body in every element and one for
// every rare mutation.
export const pages = [
  ...traits.body.flatMap((_, body) => traits.element.map((_, element) => body + '-' + element)),
  ...mutations,
]
export const finds = (d: DNA) => [d.body + '-' + d.element, ...(d.mutation ? [d.mutation] : [])]
export const known = (data: unknown) => new Set(Array.isArray(data) ? pages.filter((p) => data.includes(p)) : [])
