import '../ui/styles/index.css'
import './demo.css'
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { deviceTimeZone, habitDay } from '@/domain/dates'
import { MemoryRepository } from '@/data/memoryRepository'
import { blockDelivery } from '@/platform/files'
import { start, toast } from '@/state/store'
import { App } from '@/ui/App'
import { setupRouter } from '@/ui/router'
import { buildScenario, type Scenario } from './scenarios'

/** Vista previa: misma app, con datos ficticios en memoria. No lee ni escribe datos reales. */
const today = habitDay(Date.now(), deviceTimeZone())
const load = (s: Scenario) => start(new MemoryRepository(buildScenario(s, today)))
const NAMES: [Scenario, string][] = [
  ['varios-anos', 'Tres años de uso'],
  ['un-mes', 'Un mes de uso'],
  ['pocos-dias', 'Primeros días'],
  ['nuevo', 'Persona nueva'],
]

function Bar() {
  const [s, set] = useState<Scenario>('varios-anos')
  return (
    <div className="demo-bar">
      <label htmlFor="escenario">Vista previa con datos ficticios. Nada se guarda.</label>
      <select
        id="escenario"
        value={s}
        onChange={(e) => {
          const v = e.target.value as Scenario
          set(v)
          setupRouter('memory')
          void load(v)
        }}
      >
        {NAMES.map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </select>
    </div>
  )
}

blockDelivery(() => toast('La vista previa no puede descargar ni compartir archivos. La app instalada sí.'))
setupRouter('memory')
createRoot(document.getElementById('barra')!).render(<Bar />)
createRoot(document.getElementById('app')!).render(<App />)
void load('varios-anos')
