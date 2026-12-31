import './ui/styles/index.css'
import { createRoot } from 'react-dom/client'
import { DexieRepository } from './data/dexieRepository'
import { MemoryRepository } from './data/memoryRepository'
import { registerServiceWorker, watchInstall } from './platform/pwa'
import { flush, start } from './state/store'
import { App } from './ui/App'
import { setupRouter } from './ui/router'

setupRouter('hash')
watchInstall()
createRoot(document.getElementById('app')!).render(<App />)

const repository = typeof indexedDB === 'undefined' ? new MemoryRepository() : new DexieRepository()
void start(repository).then(registerServiceWorker)
// Al ocultarse, termina de escribir lo pendiente.
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && void flush())
