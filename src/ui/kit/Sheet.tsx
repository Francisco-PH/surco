import { X } from 'lucide-react'
import { useEffect, useId, useRef, useSyncExternalStore, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { t } from '@/i18n'

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]'
/** Hojas abiertas, de abajo hacia arriba. Las celebraciones esperan a que se cierren las demás. */
let stack: { id: string; celebration: boolean }[] = []
const listeners = new Set<() => void>()
const setStack = (next: typeof stack) => {
  stack = next
  listeners.forEach((f) => f())
}
const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => listeners.delete(f)
}
export const useSheetOpen = () => useSyncExternalStore(subscribe, () => stack.length > 0)
export const useWorkSheetOpen = () => useSyncExternalStore(subscribe, () => stack.some((s) => !s.celebration))

/** Hoja inferior en móvil y diálogo centrado en escritorio. Se cierra con Esc, fondo, botón o arrastre. */
export function Sheet({
  title,
  onClose,
  children,
  footer,
  wide,
  alert,
  celebration = false,
}: {
  title: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
  alert?: boolean
  celebration?: boolean
}) {
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  const drag = useRef<number | null>(null)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const app = document.getElementById('app')
    setStack([...stack, { id, celebration }])
    app?.setAttribute('inert', '')
    document.documentElement.classList.add('locked')
    panel.current?.focus()
    const key = (e: KeyboardEvent) => {
      if (stack.at(-1)?.id !== id) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        close.current()
      }
      if (e.key !== 'Tab' || !panel.current) return
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
      const first = items[0]
      const last = items.at(-1)
      if (!first || !last) return
      const at = document.activeElement
      if (!panel.current.contains(at)) {
        // El botón que tenía el foco desapareció: el foco regresa a la hoja.
        e.preventDefault()
        first.focus()
      } else if (e.shiftKey && (at === first || at === panel.current)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && at === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
      setStack(stack.filter((s) => s.id !== id))
      if (!stack.length) {
        app?.removeAttribute('inert')
        document.documentElement.classList.remove('locked')
      }
      before?.focus?.({ preventScroll: true })
    }
  }, [id, celebration])

  const move = (e: PointerEvent) => {
    if (drag.current === null || !panel.current) return
    const dy = Math.max(0, e.clientY - drag.current)
    panel.current.style.transform = `translateY(${dy}px)`
  }
  const release = (e: PointerEvent) => {
    if (drag.current === null || !panel.current) return
    const dy = e.clientY - drag.current
    drag.current = null
    panel.current.style.transform = ''
    if (dy > 90) onClose()
  }

  return createPortal(
    <div className="sheet-layer">
      <div className="scrim" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        className={`sheet${wide ? ' wide' : ''}`}
        role={alert ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby={id}
        tabIndex={-1}
      >
        <header
          className="sheet-head"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button')) return
            drag.current = e.clientY
            e.currentTarget.setPointerCapture?.(e.pointerId)
          }}
          onPointerMove={move}
          onPointerUp={release}
          onPointerCancel={release}
        >
          <span className="grab" aria-hidden />
          <h2 id={id}>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('Cerrar')}>
            <X size={20} aria-hidden />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
        {footer && <footer className="sheet-foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}

export function Confirm({
  title,
  body,
  action,
  danger,
  onConfirm,
  onClose,
}: {
  title: string
  body: ReactNode
  action: string
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Sheet
      title={title}
      onClose={onClose}
      alert
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            {t('Cancelar')}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'danger' : 'primary'}`}
            onClick={() => {
              onConfirm()
              onClose()
            }}
          >
            {action}
          </button>
        </>
      }
    >
      <div className="prose">{body}</div>
    </Sheet>
  )
}
