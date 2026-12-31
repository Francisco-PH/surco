import { Component, type ErrorInfo, type ReactNode } from 'react'
import { t } from '@/i18n'

/** Un fallo de pantalla no toca los datos: ofrece volver, recargar y exportar. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { error: Error | null }> {
  override state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack)
  }
  override componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null })
  }
  override render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="screen narrow">
        <div className="empty" role="alert">
          <h1>{t('Esta pantalla falló')}</h1>
          <p>{t('Tus datos están a salvo. Intenta abrirla otra vez o exporta un respaldo.')}</p>
          <div className="actions">
            <button type="button" className="btn primary" onClick={() => this.setState({ error: null })}>
              {t('Reintentar')}
            </button>
            <button type="button" className="btn" onClick={() => (location.hash = '/ajustes/datos')}>
              {t('Ir a respaldos')}
            </button>
          </div>
          <p className="hint">{this.state.error.message}</p>
        </div>
      </div>
    )
  }
}
