import { Sprite, type Pose } from '../art/Sprite'

/** Nombre propio: no se traduce. */
export const BRAND = 'Surco'

/** Marca: Brío, el cerillo que corre. El mismo dibujo que el icono de la app. */
export function Logo({ k = 1, pose = 'listo' }: { k?: number; pose?: Pose }) {
  return <Sprite row={0} k={k} pose={pose} />
}
