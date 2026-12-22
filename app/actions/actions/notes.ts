'use server'

import { and, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { notes } from '@/lib/db/schema'
import {
  NOTE_CONTENT_MAX,
  NOTE_TITLE_MAX,
  isNoteCategory,
  type ActionResult,
  type NoteResult,
} from '@/lib/notes'

const SESSION_ENDED = 'Your session ended. Sign in again to keep going.'

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  return session?.user?.id ?? null
}

function parseDraft(input: unknown):
  | { ok: true; value: { title: string; content: string; category: string } }
  | { ok: false; error: string } {
  if (typeof input !== 'object' || input === null) {
    return { ok: false, error: 'That note looks incomplete. Try again.' }
  }
  const { title, content, category } = input as Record<string, unknown>

  if (typeof title !== 'string' || title.trim().length === 0) {
    return { ok: false, error: 'Give this note a name first.' }
  }
  if (title.trim().length > NOTE_TITLE_MAX) {
    return { ok: false, error: `Keep the name to ${NOTE_TITLE_MAX} characters or fewer.` }
  }
  if (content !== undefined && content !== null && typeof content !== 'string') {
    return { ok: false, error: 'That note looks incomplete. Try again.' }
  }
  const cleanContent = typeof content === 'string' ? content.trim() : ''
  if (cleanContent.length > NOTE_CONTENT_MAX) {
    return { ok: false, error: `Keep the details to ${NOTE_CONTENT_MAX} characters or fewer.` }
  }
  if (!isNoteCategory(category)) {
    return { ok: false, error: 'Pick one of the listed categories.' }
  }

  return {
    ok: true,
    value: { title: title.trim(), content: cleanContent, category },
  }
}

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.length > 0 && id.length <= 80
}

function toRecord(row: typeof notes.$inferSelect) {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    category: row.category,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function createNote(input: unknown): Promise<NoteResult> {
  const userId = await getUserId()
  if (!userId) return { ok: false, error: SESSION_ENDED }

  const parsed = parseDraft(input)
  if (!parsed.ok) return parsed

  const [row] = await db
    .insert(notes)
    .values({
      id: crypto.randomUUID(),
      userId,
      ...parsed.value,
    })
    .returning()

  revalidatePath('/')
  return { ok: true, note: toRecord(row) }
}

export async function updateNote(id: string, input: unknown): Promise<NoteResult> {
  const userId = await getUserId()
  if (!userId) return { ok: false, error: SESSION_ENDED }
  if (!isValidId(id)) return { ok: false, error: 'That note is no longer in your archive.' }

  const parsed = parseDraft(input)
  if (!parsed.ok) return parsed

  const [row] = await db
    .update(notes)
    .set({ ...parsed.value, updatedAt: new Date() })
    .where(and(eq(notes.id, id), eq(notes.userId, userId)))
    .returning()

  if (!row) return { ok: false, error: 'That note is no longer in your archive.' }

  revalidatePath('/')
  return { ok: true, note: toRecord(row) }
}

export async function deleteNote(id: string): Promise<ActionResult> {
  const userId = await getUserId()
  if (!userId) return { ok: false, error: SESSION_ENDED }
  if (!isValidId(id)) return { ok: false, error: 'That note is no longer in your archive.' }

  await db.delete(notes).where(and(eq(notes.id, id), eq(notes.userId, userId)))
  revalidatePath('/')
  return { ok: true }
}
