export type Delivery = 'shared' | 'downloaded' | 'cancelled'

let blocked: (() => void) | null = null
/** La vista previa incrustada no puede descargar ni compartir: avisa en vez de fingir. */
export const blockDelivery = (notice: () => void) => {
  blocked = notice
}

/**
 * Entrega un archivo. En móviles abre la hoja de compartir (en iPhone permite
 * "Guardar en Archivos"); en escritorio lo descarga.
 */
export async function deliver(blob: Blob, name: string, preferShare = isTouch()): Promise<Delivery> {
  if (blocked) {
    blocked()
    return 'cancelled'
  }
  const file = new File([blob], name, { type: blob.type })
  if (preferShare && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name })
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
  return 'downloaded'
}
export const isTouch = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
export const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
export const isStandalone = () =>
  (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches) ||
  (navigator as { standalone?: boolean }).standalone === true
