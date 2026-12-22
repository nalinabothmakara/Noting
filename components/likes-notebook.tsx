'use client'

import {
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
} from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowDown,
  ArrowUpRight,
  BookHeart,
  Check,
  ChevronDown,
  CirclePlus,
  Coffee,
  Heart,
  MapPin,
  Music2,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { createNote, deleteNote, updateNote } from '@/app/actions/notes'
import { NoteDialog } from '@/components/note-dialog'
import { authClient } from '@/lib/auth-client'
import { ALL_NOTES, type NoteDraft, type NoteRecord } from '@/lib/notes'

const CATEGORY_ITEMS = [
  { name: 'Everyday', icon: Sparkles },
  { name: 'Places', icon: MapPin },
  { name: 'Food', icon: Coffee },
  { name: 'Music', icon: Music2 },
  { name: 'Little things', icon: BookHeart },
] as const

const EMPTY_DRAFT: NoteDraft = { title: '', content: '', category: 'Everyday' }
const LIBRARY_GOAL = 12

type DialogState =
  | { mode: 'create'; draft: NoteDraft }
  | { mode: 'edit'; note: NoteRecord; draft: NoteDraft }
  | null

type OptimisticAction =
  | { type: 'add'; note: NoteRecord }
  | { type: 'update'; note: NoteRecord }
  | { type: 'remove'; id: string }

type ToastState = { id: number; message: string; tone: 'ok' | 'error' }

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : dateFormatter.format(date)
}

export function LikesNotebook({
  notes,
  name,
  email,
}: {
  notes: NoteRecord[]
  name: string
  email: string
}) {
  const router = useRouter()
  const [selectedCategory, setSelectedCategory] = useState<string>(ALL_NOTES)
  const [query, setQuery] = useState('')
  const [dialog, setDialog] = useState<DialogState>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [toast, setToast] = useState<ToastState | null>(null)
  const [, startTransition] = useTransition()
  const searchRef = useRef<HTMLInputElement>(null)
  const toastTimer = useRef<number | null>(null)

  const [optimisticNotes, applyOptimistic] = useOptimistic(
    notes,
    (current: NoteRecord[], action: OptimisticAction) => {
      if (action.type === 'add') return [action.note, ...current]
      if (action.type === 'update') {
        return current.map((note) => (note.id === action.note.id ? action.note : note))
      }
      return current.filter((note) => note.id !== action.id)
    },
  )

  function showToast(message: string, tone: ToastState['tone'] = 'ok') {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToast({ id: Date.now(), message, tone })
    toastTimer.current = window.setTimeout(() => setToast(null), 2600)
  }

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    }
  }, [])

  const dialogOpen = dialog !== null
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      const typing = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable),
      )
      const commandK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k'
      const slash = event.key === '/' && !typing
      if (!commandK && !slash) return
      if (dialogOpen) return
      event.preventDefault()
      searchRef.current?.focus()
      searchRef.current?.select()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [dialogOpen])

  const counts = useMemo(() => {
    const result: Record<string, number> = { [ALL_NOTES]: optimisticNotes.length }
    for (const item of CATEGORY_ITEMS) result[item.name] = 0
    for (const note of optimisticNotes) {
      if (note.category !== ALL_NOTES && note.category in result) {
        result[note.category] += 1
      }
    }
    return result
  }, [optimisticNotes])

  const exploredCategories = useMemo(
    () => CATEGORY_ITEMS.filter((item) => (counts[item.name] ?? 0) > 0).length,
    [counts],
  )
  const progress = Math.min(100, Math.round((optimisticNotes.length / LIBRARY_GOAL) * 100))

  const visibleNotes = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (selectedCategory === ALL_NOTES && !term) return optimisticNotes
    return optimisticNotes.filter((note) => {
      if (selectedCategory !== ALL_NOTES && note.category !== selectedCategory) return false
      if (!term) return true
      return `${note.title} ${note.content} ${note.category}`.toLowerCase().includes(term)
    })
  }, [optimisticNotes, query, selectedCategory])

  const initials = useMemo(() => {
    const parts = name.trim().split(/\s+/).filter(Boolean)
    if (parts.length === 0) return email.slice(0, 1).toUpperCase() || 'A'
    return parts
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('')
  }, [name, email])

  function selectCategory(category: string) {
    setSelectedCategory(category)
    setQuery('')
  }

  function openCreate(category?: string) {
    const chosen =
      category ?? (selectedCategory !== ALL_NOTES ? selectedCategory : 'Everyday')
    setSaveError('')
    setDialog({ mode: 'create', draft: { title: '', content: '', category: chosen } })
  }

  function openEdit(note: NoteRecord) {
    setSaveError('')
    setDialog({
      mode: 'edit',
      note,
      draft: { title: note.title, content: note.content, category: note.category },
    })
  }

  function closeDialog() {
    if (saving) return
    setDialog(null)
    setSaveError('')
  }

  function handleSave(draft: NoteDraft) {
    if (saving || !dialog) return
    setSaving(true)
    setSaveError('')
    const editing = dialog.mode === 'edit' ? dialog.note : null
    const now = new Date().toISOString()

    startTransition(async () => {
      try {
        if (editing) {
          applyOptimistic({
            type: 'update',
            note: { ...editing, ...draft, updatedAt: now },
          })
          const result = await updateNote(editing.id, draft)
          if (!result.ok) {
            setSaveError(result.error)
            return
          }
          setDialog(null)
          showToast('Note updated')
          return
        }

        applyOptimistic({
          type: 'add',
          note: { id: `pending-${Date.now()}`, ...draft, createdAt: now, updatedAt: now },
        })
        const result = await createNote(draft)
        if (!result.ok) {
          setSaveError(result.error)
          return
        }
        setDialog(null)
        setQuery('')
        showToast(`Saved to ${result.note.category}`)
      } catch {
        setSaveError('We couldn’t save that note just now. Give it another try.')
      } finally {
        setSaving(false)
      }
    })
  }

  function handleDelete(note: NoteRecord) {
    if (note.id.startsWith('pending-')) return
    startTransition(async () => {
      applyOptimistic({ type: 'remove', id: note.id })
      try {
        const result = await deleteNote(note.id)
        if (!result.ok) {
          showToast(result.error, 'error')
          return
        }
        showToast('Removed from your archive')
      } catch {
        showToast('We couldn’t remove that note just now. Try again.', 'error')
      }
    })
  }

  function handleSignOut() {
    startTransition(async () => {
      try {
        await authClient.signOut()
      } finally {
        router.replace('/sign-in')
        router.refresh()
      }
    })
  }

  const formKey = dialog
    ? dialog.mode === 'edit'
      ? `edit-${dialog.note.id}`
      : 'create'
    : 'closed'
  const trimmedQuery = query.trim()
  const noteCountLabel = `${visibleNotes.length} ${visibleNotes.length === 1 ? 'note' : 'notes'}`

  return (
    <div className="app-shell">
      <div className="windowbar">
        <span className="window-title">
          <Heart size={12} fill="currentColor" aria-hidden />
          my little archive
        </span>
        <span className="window-actions" aria-hidden>
          <span>&minus;</span>
          <span>&#9633;</span>
          <span>&times;</span>
        </span>
      </div>

      <div className="app-body">
        <nav className="icon-rail" aria-label="Shortcuts">
          <span className="rail-logo" aria-hidden>
            <Heart size={22} fill="currentColor" />
          </span>
          <span className="rail-divider" aria-hidden />
          <button
            type="button"
            className={`rail-button${selectedCategory === ALL_NOTES && !trimmedQuery ? ' selected' : ''}`}
            aria-label="Show my whole archive"
            aria-pressed={selectedCategory === ALL_NOTES && !trimmedQuery}
            onClick={() => selectCategory(ALL_NOTES)}
          >
            <BookHeart size={20} aria-hidden />
          </button>
          <button
            type="button"
            className="rail-button"
            aria-label="Add something you like"
            onClick={() => openCreate()}
          >
            <Heart size={20} aria-hidden />
          </button>
          <span className="rail-spacer" />
          <span className="rail-avatar" aria-hidden>
            {initials}
          </span>
        </nav>

        <aside className="sidebar" aria-label="Collection navigation">
          <div className="sidebar-heading">
            <span className="sidebar-brand">
              <span className="brand-dot" aria-hidden>
                <Heart size={15} fill="currentColor" />
              </span>
              little archive
            </span>
            <button
              type="button"
              className="icon-button tiny"
              aria-label="Add a note"
              onClick={() => openCreate()}
            >
              <CirclePlus size={17} aria-hidden />
            </button>
          </div>

          <div className="sidebar-scroll">
            <p className="section-label">YOUR COLLECTION</p>
            <button
              type="button"
              className={`side-link${selectedCategory === ALL_NOTES ? ' active' : ''}`}
              aria-pressed={selectedCategory === ALL_NOTES}
              onClick={() => selectCategory(ALL_NOTES)}
            >
              <BookHeart size={15} aria-hidden />
              <span>Everything</span>
              <span className="side-count">{counts[ALL_NOTES]}</span>
            </button>

            <div className="sidebar-rule" />

            <div className="section-heading">
              <p className="section-label">BY CATEGORY</p>
              <ChevronDown size={12} aria-hidden />
            </div>
            {CATEGORY_ITEMS.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.name}
                  type="button"
                  className={`side-link${selectedCategory === item.name ? ' active' : ''}`}
                  aria-pressed={selectedCategory === item.name}
                  onClick={() => selectCategory(item.name)}
                >
                  <Icon size={15} aria-hidden />
                  <span>{item.name}</span>
                  <span className="side-count">{counts[item.name]}</span>
                </button>
              )
            })}

            <div className="sidebar-rule" />

            <div className="sidebar-note">
              <span className="sidebar-note-icon" aria-hidden>
                <Sparkles size={14} />
              </span>
              <p>Small things count. A song, a snack, a Tuesday that felt good.</p>
            </div>
          </div>

          <div className="profile-card">
            <span className="profile-avatar" aria-hidden>
              {initials}
            </span>
            <div className="profile-details">
              <strong>{name}</strong>
              <span>{email}</span>
            </div>
            <button
              type="button"
              className="icon-button tiny profile-logout"
              aria-label="Sign out"
              onClick={handleSignOut}
            >
              <ArrowUpRight size={16} aria-hidden />
            </button>
          </div>
        </aside>

        <section className="workspace">
          <header className="topbar">
            <nav className="breadcrumbs" aria-label="Breadcrumb">
              <span>My archive</span>
              <span className="crumb-divider" aria-hidden>
                /
              </span>
              <strong>{selectedCategory}</strong>
            </nav>
            <span className="topbar-spacer" />
            <button
              type="button"
              className="icon-button topbar-search"
              aria-label="Search your notes"
              onClick={() => searchRef.current?.focus()}
            >
              <Search size={16} aria-hidden />
            </button>
            <button type="button" className="new-note-button" onClick={() => openCreate()}>
              <CirclePlus size={15} aria-hidden />
              New note
            </button>
          </header>

          <div className="content-layout">
            <main className="notes-main">
              <section className="collection-intro">
                <div className="intro-copy">
                  <p className="eyebrow">A LITTLE ARCHIVE</p>
                  <h1>
                    Things I like<span>.</span>
                  </h1>
                  <p className="intro-subtitle">
                    A growing list of whatever makes a day feel like yours.
                  </p>
                </div>
                <div className="intro-stamp" aria-hidden>
                  <Heart size={33} fill="currentColor" />
                </div>
              </section>

              <section className="list-toolbar" aria-label="Collection controls">
                <div className="list-heading">
                  <h2>Your collection</h2>
                  <span>{noteCountLabel}</span>
                </div>
                <div className="search-box">
                  <Search size={15} aria-hidden />
                  <label className="sr-only" htmlFor="notes-search">
                    Search your notes
                  </label>
                  <input
                    id="notes-search"
                    ref={searchRef}
                    type="search"
                    placeholder="Search your notes..."
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  {query ? (
                    <button
                      type="button"
                      className="search-clear"
                      aria-label="Clear search"
                      onClick={() => {
                        setQuery('')
                        searchRef.current?.focus()
                      }}
                    >
                      <X size={13} aria-hidden />
                    </button>
                  ) : null}
                </div>
              </section>

              <p className="sr-only" role="status" aria-live="polite">
                {noteCountLabel} shown
              </p>

              {optimisticNotes.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-heart" aria-hidden>
                    <Heart size={25} />
                  </div>
                  <h3>Your story starts here.</h3>
                  <p>
                    This is where the things you love live — a song on repeat, a place you keep
                    going back to, a small moment worth keeping. Start with just one.
                  </p>
                  <button
                    type="button"
                    className="text-action"
                    onClick={() => openCreate('Everyday')}
                  >
                    Add your first note
                    <ArrowDown size={14} aria-hidden />
                  </button>
                </div>
              ) : visibleNotes.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-heart" aria-hidden>
                    <Search size={23} />
                  </div>
                  <h3>Nothing found just yet.</h3>
                  <p>
                    {trimmedQuery
                      ? `No notes match “${trimmedQuery}”. Try a different word, or browse another category.`
                      : `Nothing is filed under ${selectedCategory} yet. Add something you like there.`}
                  </p>
                  {trimmedQuery ? (
                    <button
                      type="button"
                      className="text-action"
                      onClick={() => {
                        setQuery('')
                        searchRef.current?.focus()
                      }}
                    >
                      Clear search
                      <X size={14} aria-hidden />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="text-action"
                      onClick={() => openCreate(selectedCategory)}
                    >
                      Add a note here
                      <CirclePlus size={14} aria-hidden />
                    </button>
                  )}
                </div>
              ) : (
                <div className="notes-grid" key={selectedCategory}>
                  {visibleNotes.map((note, index) => {
                    const optimistic = note.id.startsWith('pending-')
                    return (
                      <article
                        key={note.id}
                        className="note-card"
                        style={{ '--order': Math.min(index, 10) } as CSSProperties}
                      >
                        <div className="note-card-top">
                          <span className="note-category">{note.category}</span>
                          <div className="note-actions">
                            <button
                              type="button"
                              className="edit-note"
                              aria-label={`Edit ${note.title}`}
                              disabled={optimistic}
                              onClick={() => openEdit(note)}
                            >
                              <Pencil size={14} aria-hidden />
                            </button>
                            <button
                              type="button"
                              className="delete-note"
                              aria-label={`Delete ${note.title}`}
                              disabled={optimistic}
                              onClick={() => handleDelete(note)}
                            >
                              <Trash2 size={14} aria-hidden />
                            </button>
                          </div>
                        </div>
                        <h3>{note.title}</h3>
                        <p className={`note-content${note.content ? '' : ' quiet-note'}`}>
                          {note.content || 'No little details yet.'}
                        </p>
                        <footer className="note-footer">
                          <span>Added {formatDate(note.createdAt)}</span>
                          <Heart size={13} fill="currentColor" aria-hidden />
                        </footer>
                      </article>
                    )
                  })}
                </div>
              )}
            </main>

            <aside className="right-panel" aria-label="Archive summary">
              <section className="panel-section">
                <div className="panel-title">
                  <h2>Little reminder</h2>
                  <Sparkles size={15} aria-hidden />
                </div>
                <div className="reminder-card">
                  <span className="reminder-mark" aria-hidden>
                    &ldquo;
                  </span>
                  <p>Collect what makes you feel something. The rest can wait.</p>
                  <span className="reminder-byline">— a note to self</span>
                </div>
              </section>

              <section className="panel-section">
                <div className="panel-title">
                  <h2>Your archive</h2>
                  <BookHeart size={15} aria-hidden />
                </div>
                <div className="summary-line">
                  <span>Collected so far</span>
                  <strong>{optimisticNotes.length}</strong>
                </div>
                <div className="summary-line">
                  <span>Categories explored</span>
                  <strong>{exploredCategories}</strong>
                </div>
                <div className="summary-progress" aria-hidden>
                  <span style={{ width: `${progress}%` }} />
                </div>
                <p className="summary-caption">No rush. Add things as they find you.</p>
              </section>

              <footer className="panel-footer">
                <span>MADE FOR YOUR FAVORITE THINGS</span>
                <Heart size={12} fill="currentColor" aria-hidden />
              </footer>
            </aside>
          </div>
        </section>
      </div>

      <NoteDialog
        open={dialogOpen}
        formKey={formKey}
        mode={dialog?.mode ?? 'create'}
        initial={dialog?.draft ?? EMPTY_DRAFT}
        saving={saving}
        error={saveError}
        onClose={closeDialog}
        onSave={handleSave}
      />

      {toast ? (
        <div
          key={toast.id}
          className={`toast${toast.tone === 'error' ? ' error' : ''}`}
          role="status"
        >
          {toast.tone === 'error' ? (
            <X size={14} aria-hidden />
          ) : (
            <Check size={14} aria-hidden />
          )}
          {toast.message}
        </div>
      ) : null}
    </div>
  )
}
