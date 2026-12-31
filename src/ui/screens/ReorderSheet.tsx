import { t } from '@/i18n'
import { moveHabit } from '@/state/actions'
import { useDatasets } from '../hooks'
import { Sprite } from '../art/Sprite'
import { Sheet } from '../kit'
import { ArrowDown, ArrowUp } from '../pixel'

export function ReorderSheet({ onClose }: { onClose: () => void }) {
  const { active } = useDatasets()
  const list = active.timelines.map((x) => x.bundle.habit)
  const ids = list.map((h) => h.id)
  return (
    <Sheet
      title={t('Ordenar hábitos')}
      onClose={onClose}
      footer={
        <button type="button" className="btn primary" onClick={onClose}>
          {t('Listo')}
        </button>
      }
    >
      <ol className="list">
        {list.map((h, i) => (
          <li key={h.id} className="row-setting">
            <Sprite look={h} />
            <span className="grow clip">{h.name}</span>
            <button
              type="button"
              className="icon-btn"
              disabled={i === 0}
              onClick={() => moveHabit(ids, h.id, -1)}
              aria-label={t('Subir {name}', { name: h.name })}
            >
              <ArrowUp size={19} aria-hidden />
            </button>
            <button
              type="button"
              className="icon-btn"
              disabled={i === list.length - 1}
              onClick={() => moveHabit(ids, h.id, 1)}
              aria-label={t('Bajar {name}', { name: h.name })}
            >
              <ArrowDown size={19} aria-hidden />
            </button>
          </li>
        ))}
      </ol>
    </Sheet>
  )
}
