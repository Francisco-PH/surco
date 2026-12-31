import { Check, ChevronRight } from 'lucide-react'
import { useEffect, useId, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import type { ColorKey } from '@/domain/types'
import { clamp } from '@/domain/dates'
import { HabitIcon } from '../icons'

export { Sheet, Confirm, useSheetOpen, useWorkSheetOpen } from './Sheet'

export interface Option<T extends string | number> {
  value: T
  label: string
  short?: string
}

/** Selector exclusivo. Flechas para cambiar, como un grupo de radio. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
  scroll,
}: {
  options: Option<T>[]
  value: T
  onChange: (v: T) => void
  label: string
  scroll?: boolean
}) {
  const root = useRef<HTMLDivElement>(null)
  // La opción activa siempre queda a la vista cuando la fila se desplaza.
  useEffect(() => {
    const box = root.current
    const on = scroll ? box?.querySelector<HTMLElement>('[aria-checked="true"]') : null
    if (box && on) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.clientWidth) / 2
  }, [value, scroll])
  const key = (e: KeyboardEvent) => {
    const dir =
      e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const i = options.findIndex((o) => o.value === value)
    const n = (i + dir + options.length) % options.length
    onChange(options[n]!.value)
    root.current?.querySelectorAll('button')[n]?.focus()
  }
  // Patrón ARIA de radiogroup: el foco vive en la opción activa, no en el contenedor.
  return (
    // eslint-disable-next-line jsx-a11y/interactive-supports-focus
    <div
      ref={root}
      className={`segmented${scroll ? ' scroll' : ''}`}
      role="radiogroup"
      aria-label={label}
      onKeyDown={key}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          aria-label={o.label}
          tabIndex={o.value === value ? 0 : -1}
          onClick={() => onChange(o.value)}
        >
          {o.short ?? o.label}
        </button>
      ))}
    </div>
  )
}

export function Chip({
  on,
  onClick,
  children,
  color,
  label,
}: {
  on: boolean
  onClick: () => void
  children: ReactNode
  color?: ColorKey
  label?: string
}) {
  return (
    <button type="button" className="chip" aria-pressed={on} onClick={onClick} data-color={color} aria-label={label}>
      {children}
    </button>
  )
}

export function Switch({
  on,
  onChange,
  label,
  hint,
  disabled,
}: {
  on: boolean
  onChange: (v: boolean) => void
  label: string
  hint?: string
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div className="row-setting">
      <span className="grow" id={id}>
        {label}
        {hint && <span className="hint">{hint}</span>}
      </span>
      <button
        type="button"
        className="switch"
        role="switch"
        aria-checked={on}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => onChange(!on)}
      >
        <span />
      </button>
    </div>
  )
}

export function Field({
  label,
  hint,
  error,
  children,
  optional,
}: {
  label: string
  hint?: string
  error?: string | null
  optional?: string
  children: (p: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode
}) {
  const id = useId()
  const desc = error || hint ? `${id}-d` : undefined
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional && <span className="opt"> {optional}</span>}
      </label>
      {children({ id, 'aria-describedby': desc, ...(error ? { 'aria-invalid': true } : {}) })}
      {(error || hint) && (
        <p id={desc} className={error ? 'error' : 'hint'} role={error ? 'alert' : undefined}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}

/** Avance lineal con texto accesible. */
export function Bar({ value, label, gold }: { value: number; label: string; gold?: boolean }) {
  const v = clamp(value, 0, 1)
  return (
    <div
      className={`bar${gold ? ' gold' : ''}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
    >
      <span style={{ width: `${v * 100}%` }} />
    </div>
  )
}

/** Anillo de avance alrededor de un control. */
export function Ring({ value, size = 44, stroke = 3 }: { value: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2
  const c = size / 2
  const len = 2 * Math.PI * r
  return (
    <svg className="ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      <circle cx={c} cy={c} r={r} fill="none" strokeWidth={stroke} className="ring-track" />
      {value > 0 && (
        <circle
          cx={c}
          cy={c}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          className="ring-fill"
          strokeDasharray={`${len * clamp(value, 0, 1)} ${len}`}
          transform={`rotate(-90 ${c} ${c})`}
        />
      )}
    </svg>
  )
}

export function Badge({
  icon,
  color,
  size = 40,
  done,
}: {
  icon: string
  color: ColorKey
  size?: number
  done?: boolean
}) {
  return (
    <span
      className={`badge${done ? ' done' : ''}`}
      data-color={color}
      style={{ '--size': `${size}px` } as CSSProperties}
    >
      <HabitIcon name={icon} size={Math.round(size * 0.5)} />
      {done && (
        <i>
          <Check size={11} strokeWidth={3.4} aria-hidden />
        </i>
      )}
    </span>
  )
}

export function Empty({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <EmptyField />
      <h2>{title}</h2>
      <p>{body}</p>
      {children && <div className="actions">{children}</div>}
    </div>
  )
}
/** Surcos sin sembrar: motivo de los estados vacíos. */
function EmptyField() {
  return (
    <svg width="200" height="76" viewBox="0 0 200 76" fill="none" aria-hidden className="empty-art">
      {[0, 1, 2, 3, 4].map((i) => (
        <path
          key={i}
          d={`M4 ${18 + i * 12}C50 ${4 + i * 12} 96 ${30 + i * 13} 196 ${10 + i * 14}`}
          strokeWidth={1.5 + i * 0.6}
          strokeDasharray={i === 2 ? undefined : '2 7'}
        />
      ))}
    </svg>
  )
}

export function Section({
  title,
  action,
  children,
  id,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
  id?: string
}) {
  const auto = useId()
  return (
    <section className="section" aria-labelledby={id ?? auto}>
      <div className="section-head">
        <h2 id={id ?? auto}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Stat({ value, label, note }: { value: ReactNode; label: string; note?: ReactNode }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>
        <span className="display num">{value}</span>
        {note && <span className="note">{note}</span>}
      </dd>
    </div>
  )
}

export function LinkRow({
  onClick,
  icon,
  title,
  note,
  end,
}: {
  onClick: () => void
  icon?: ReactNode
  title: ReactNode
  note?: ReactNode
  end?: ReactNode
}) {
  return (
    <button type="button" className="link-row" onClick={onClick}>
      {icon}
      <span className="grow">
        <span className="title">{title}</span>
        {note && <span className="hint">{note}</span>}
      </span>
      {end}
      <ChevronRight size={18} aria-hidden className="chev" />
    </button>
  )
}
