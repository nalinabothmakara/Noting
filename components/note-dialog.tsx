'use client'

import { useRef, useState, type FormEvent, type RefObject } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Check, X } from 'lucide-react'
import {
  NOTE_CATEGORIES,
  NOTE_CONTENT_MAX,
  NOTE_TITLE_MAX,
  type NoteDraft,
} from '@/lib/notes'

type NoteDialogProps = {
  open: boolean
  formKey: string
  mode: 'create' | 'edit'
  initial: NoteDraft
  saving: boolean
  error: string
  onClose: () => void
  onSave: (draft: NoteDraft) => void
}

export function NoteDialog({
  open,
  formKey,
  mode,
  initial,
  saving,
  error,
  onClose,
  onSave,
}: NoteDialogProps) {
  const titleRef = useRef<HTMLInputElement>(null)

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !saving) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="modal-backdrop" />
        <Dialog.Popup className="note-dialog" initialFocus={titleRef}>
          <NoteForm
            key={formKey}
            mode={mode}
            initial={initial}
            saving={saving}
            error={error}
            titleRef={titleRef}
            onClose={onClose}
            onSave={onSave}
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

type NoteFormProps = {
  mode: 'create' | 'edit'
  initial: NoteDraft
  saving: boolean
  error: string
  titleRef: RefObject<HTMLInputElement | null>
  onClose: () => void
  onSave: (draft: NoteDraft) => void
}

function NoteForm({ mode, initial, saving, error, titleRef, onClose, onSave }: NoteFormProps) {
  const [title, setTitle] = useState(initial.title)
  const [content, setContent] = useState(initial.content)
  const [category, setCategory] = useState(initial.category)
  const [attempted, setAttempted] = useState(false)

  const missingTitle = attempted && title.trim().length === 0
  const shownError = missingTitle ? 'Give this note a name first.' : error

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setAttempted(true)
    if (title.trim().length === 0) {
      titleRef.current?.focus()
      return
    }
    onSave({ title: title.trim(), content: content.trim(), category })
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="dialog-heading">
        <div>
          <p className="eyebrow">{mode === 'edit' ? 'EDIT NOTE' : 'NEW NOTE'}</p>
          <Dialog.Title>{mode === 'edit' ? 'Tidy this note.' : 'A thing you like.'}</Dialog.Title>
        </div>
        <Dialog.Close className="icon-button tiny" aria-label="Close note editor">
          <X size={17} aria-hidden />
        </Dialog.Close>
      </div>

      <label className="field-label" htmlFor="note-title">
        <span>Name it</span>
      </label>
      <input
        id="note-title"
        name="title"
        ref={titleRef}
        className="form-input"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="That café on the corner"
        maxLength={NOTE_TITLE_MAX}
        autoComplete="off"
        aria-invalid={missingTitle || undefined}
      />

      <label className="field-label" htmlFor="note-content">
        <span>Jot down the details</span>
        <span className="field-count">
          {content.length} / {NOTE_CONTENT_MAX}
        </span>
      </label>
      <textarea
        id="note-content"
        name="content"
        className="form-input note-textarea"
        value={content}
        onChange={(event) => setContent(event.target.value)}
        placeholder="What makes it worth keeping?"
        maxLength={NOTE_CONTENT_MAX}
      />

      <label className="field-label" htmlFor="note-category">
        <span>File it under</span>
      </label>
      <select
        id="note-category"
        name="category"
        className="form-input category-select"
        value={category}
        onChange={(event) => setCategory(event.target.value)}
      >
        {NOTE_CATEGORIES.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>

      {shownError ? (
        <p className="form-error" role="alert">
          {shownError}
        </p>
      ) : null}

      <div className="dialog-actions">
        <button type="button" className="cancel-button" onClick={onClose} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="save-button" disabled={saving}>
          {saving ? (
            <span className="spinner" aria-hidden />
          ) : (
            <Check size={15} aria-hidden />
          )}
          {saving ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Save to my archive'}
        </button>
      </div>
    </form>
  )
}
