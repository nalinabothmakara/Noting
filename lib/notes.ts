export const NOTE_CATEGORIES = ['Everyday', 'Places', 'Food', 'Music', 'Little things'] as const
export type NoteCategory = (typeof NOTE_CATEGORIES)[number]

export const ALL_NOTES = 'Everything'

export const NOTE_TITLE_MAX = 100
export const NOTE_CONTENT_MAX = 5000

export type NoteRecord = {
  id: string
  title: string
  content: string
  category: string
  createdAt: string
  updatedAt: string
}

export type NoteDraft = {
  title: string
  content: string
  category: string
}

export type NoteResult =
  | { ok: true; note: NoteRecord }
  | { ok: false; error: string }

export type ActionResult = { ok: true } | { ok: false; error: string }

export function isNoteCategory(value: unknown): value is NoteCategory {
  return typeof value === 'string' && (NOTE_CATEGORIES as readonly string[]).includes(value)
}
