import { desc, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { LikesNotebook } from '@/components/likes-notebook'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { notes } from '@/lib/db/schema'
import type { NoteRecord } from '@/lib/notes'

export default async function Page() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')

  const rows = await db
    .select({
      id: notes.id,
      title: notes.title,
      content: notes.content,
      category: notes.category,
      createdAt: notes.createdAt,
      updatedAt: notes.updatedAt,
    })
    .from(notes)
    .where(eq(notes.userId, session.user.id))
    .orderBy(desc(notes.createdAt))

  const userNotes: NoteRecord[] = rows.map((row) => ({
    id: row.id,
    title: row.title,
    content: row.content,
    category: row.category,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }))

  return <LikesNotebook notes={userNotes} name={session.user.name} email={session.user.email} />
}
