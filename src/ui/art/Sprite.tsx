import type { CSSProperties } from 'react'
import { rowOf, type Look } from './cast'

/** quieto y listo son fijos; los demás se mueven, salvo con el movimiento reducido. */
export type Pose = 'quieto' | 'reposo' | 'duerme' | 'camina' | 'festeja' | 'listo'

/** Personaje. `k` es la escala entera: un pixel del dibujo mide k pixeles de pantalla. Decorativo. */
export function Sprite({ look, row, k = 2, pose = 'quieto' }: { look?: Look; row?: number; k?: number; pose?: Pose }) {
  return (
    <i
      className={`sprite p-${pose}`}
      style={{ '--k': k, '--row': row ?? (look ? rowOf(look) : 0) } as CSSProperties}
      aria-hidden
    />
  )
}
