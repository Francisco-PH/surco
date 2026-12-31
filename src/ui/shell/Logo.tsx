/** Nombre propio: no se traduce. */
export const BRAND = 'Surco'

/** Marca: tres surcos que se abren. El mismo trazo que el icono de la app. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" strokeLinecap="round" aria-hidden>
      <path d="M6 16C16 9 28 22 42 13" stroke="currentColor" strokeWidth="3.4" opacity="0.55" />
      <path d="M6 26C17 18 29 33 42 23" stroke="currentColor" strokeWidth="4.8" opacity="0.8" />
      <path d="M6 37C18 28 30 45 42 34" stroke="#f0b93a" strokeWidth="6.4" />
    </svg>
  )
}
