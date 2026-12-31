import { ArrowLeft, Pencil, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toDay } from '@/domain/dates'
import type { HabitNote } from '@/domain/types'
import { t } from '@/i18n'
import { cap, fmtDate } from '@/i18n/format'
import { deleteNote, saveNote } from '@/state/actions'
import { useApp } from '@/state/store'
import { useToday } from '../hooks'
import { Chip, Empty, Sheet } from '../kit'
import { back } from '../router'
import { DayNote } from './Today'

type Kind = 'all' | 'day' | 'habit' | 'review' | 'break'
/** Diario: todas las notas en un solo lugar, con búsqueda. */
export function Journal() {
  const memory = useApp((s) => s.memory)
  const today = useToday()
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<Kind>('all')
  const [edit, setEdit] = useState<HabitNote | null>(null)
  const [writing, setWriting] = useState(false)
  const all = [...memory.notes.values()].sort((a, b) =>
    a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1,
  )
  const match = (n: HabitNote) =>
    (kind === 'all' || (kind === 'habit' ? ['habit', 'entry', 'achievement'].includes(n.kind) : n.kind === kind)) &&
    `${n.text} ${memory.habits.get(n.habitId ?? '')?.name ?? ''}`.toLowerCase().includes(q.trim().toLowerCase())
  const list = all.filter(match)
  const title = (n: HabitNote) =>
    ({
      day: t('Día'),
      habit: t('Hábito'),
      entry: t('Registro'),
      achievement: t('Logro'),
      break: t('Interrupción'),
      review: t('Revisión'),
    })[n.kind]
  const todayNote = all.find((n) => n.kind === 'day' && toDay(n.date) === today)
  return (
    <div className="screen narrow">
      <header className="topbar">
        <button type="button" className="icon-btn" onClick={() => back('ajustes')} aria-label={t('Volver')}>
          <ArrowLeft size={21} aria-hidden />
        </button>
        <h1>{t('Diario')}</h1>
        <button type="button" className="btn primary sm" onClick={() => setWriting(true)}>
          {t('Escribir')}
        </button>
      </header>
      {!all.length ? (
        <Empty
          title={t('Una línea al día basta')}
          body={t('Aquí se reúnen las notas de tus días, registros, logros e interrupciones.')}
        />
      ) : (
        <>
          <label className="search">
            <Search size={18} aria-hidden />
            <span className="sr">{t('Buscar en el diario')}</span>
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('Buscar en tus notas')}
            />
          </label>
          <div className="chips" role="group" aria-label={t('Tipo de nota')}>
            {(
              [
                ['all', t('Todas')],
                ['day', t('Días')],
                ['habit', t('Hábitos')],
                ['review', t('Revisiones')],
                ['break', t('Interrupciones')],
              ] as [Kind, string][]
            ).map(([k, l]) => (
              <Chip key={k} on={kind === k} onClick={() => setKind(k)}>
                {l}
              </Chip>
            ))}
          </div>
          {!list.length && <p className="quiet-line">{t('Ninguna nota coincide.')}</p>}
          <ul className="journal">
            {list.map((n) => (
              <li key={n.id}>
                <p className="hint">
                  {cap(fmtDate(toDay(n.date), 'full'))} · {title(n)}
                  {n.habitId && memory.habits.has(n.habitId) && ` · ${memory.habits.get(n.habitId)!.name}`}
                </p>
                <p className="journal-text">{n.text}</p>
                <div className="journal-actions">
                  <button type="button" className="icon-btn" onClick={() => setEdit(n)} aria-label={t('Editar nota')}>
                    <Pencil size={17} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => deleteNote(n.id)}
                    aria-label={t('Eliminar nota')}
                  >
                    <Trash2 size={17} aria-hidden />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {writing && <DayNote day={today} note={todayNote} onClose={() => setWriting(false)} />}
      {edit && <EditNote note={edit} onClose={() => setEdit(null)} />}
    </div>
  )
}
function EditNote({ note, onClose }: { note: HabitNote; onClose: () => void }) {
  const [text, setText] = useState(note.text)
  return (
    <Sheet
      title={t('Editar nota')}
      onClose={onClose}
      footer={
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            saveNote({ ...note, text })
            onClose()
          }}
        >
          {t('Guardar')}
        </button>
      }
    >
      <textarea
        className="input tall"
        aria-label={t('Texto de la nota')}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </Sheet>
  )
}
