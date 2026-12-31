import { TRAZOS } from './art/trazos'

/** Iconos de la interfaz: dibujos propios de 12 × 12 (scripts/arte/iconos.py). */
interface Props {
  size?: number
  className?: string
  'aria-label'?: string
  'aria-hidden'?: boolean
}
/** Múltiplos de 12 (o 18, que cae exacto en pantallas de 2x): fuera de ellos los pixeles salen disparejos. */
const snap = (n: number) => (n < 15 ? 12 : n < 20 ? 18 : n < 30 ? 24 : 36)
const icon = (d: string) =>
  function PixelIcon({ size = 24, className, 'aria-label': label }: Props) {
    return (
      <svg
        className={className}
        width={snap(size)}
        height={snap(size)}
        viewBox="0 0 12 12"
        shapeRendering="crispEdges"
        {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      >
        <path d={d} fill="currentColor" />
      </svg>
    )
  }

export const Archive = icon(TRAZOS.caja)
export const ArrowDown = icon(TRAZOS.abajo)
export const ArrowDownUp = icon(TRAZOS.orden)
export const ArrowLeft = icon(TRAZOS.flecha)
export const ArrowUp = icon(TRAZOS.arriba)
export const Bell = icon(TRAZOS.campana)
export const BookOpen = icon(TRAZOS.libro)
export const Lightbulb = icon(TRAZOS.idea)
export const CalendarDays = icon(TRAZOS.calendario)
export const CalendarPlus = icon(TRAZOS.agenda)
export const Cartridge = icon(TRAZOS.logros)
export const ChartNoAxesColumn = icon(TRAZOS.progreso)
export const Check = icon(TRAZOS.check)
export const ChevronDown = icon(TRAZOS.baja)
export const ChevronLeft = icon(TRAZOS.atras)
export const ChevronRight = icon(TRAZOS.sigue)
export const X = icon(TRAZOS.cerrar)
export const Copy = icon(TRAZOS.copia)
export const Crown = icon(TRAZOS.corona)
export const Database = icon(TRAZOS.datos)
export const Download = icon(TRAZOS.bajar)
export const EllipsisVertical = icon(TRAZOS.mastres)
export const Flag = icon(TRAZOS.bandera)
export const Flame = icon(TRAZOS.flama)
export const Hourglass = icon(TRAZOS.reloj)
export const Info = icon(TRAZOS.nota)
export const Minus = icon(TRAZOS.menos)
export const Moon = icon(TRAZOS.luna)
export const Palette = icon(TRAZOS.paleta)
export const Pause = icon(TRAZOS.pausa)
export const Pencil = icon(TRAZOS.lapiz)
export const Smartphone = icon(TRAZOS.telefono)
export const Plane = icon(TRAZOS.viaje)
export const Play = icon(TRAZOS.play)
export const Plus = icon(TRAZOS.mas)
export const Search = icon(TRAZOS.buscar)
export const Shapes = icon(TRAZOS.formas)
export const Share = icon(TRAZOS.compartir)
export const SkipForward = icon(TRAZOS.salta)
export const Settings = icon(TRAZOS.ajustes)
export const Star = icon(TRAZOS.estrella)
export const Sprout = icon(TRAZOS.hoy)
export const Layers = icon(TRAZOS.equipo)
export const Trash2 = icon(TRAZOS.basura)
export const Trophy = icon(TRAZOS.trofeo)
export const RotateCcw = icon(TRAZOS.regreso)
export const Upload = icon(TRAZOS.subir)
