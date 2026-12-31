/**
 * Textos. El español es la clave (estilo gettext): añadir un idioma es registrar un
 * catálogo { 'texto en español': 'traducción' } y permitir su locale en UserSettings.
 */
export type Params = Record<string, string | number>
type Catalog = Record<string, string>
const catalogs: Record<string, Catalog> = { 'es-MX': {} }
let active: Catalog = {}

export function registerCatalog(locale: string, catalog: Catalog) {
  catalogs[locale] = catalog
}
export function activateCatalog(locale: string) {
  active = catalogs[locale] ?? {}
}
export function t(source: string, params?: Params): string {
  const text = active[source] ?? source
  return params ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : text
}
/** Plural: {n} se sustituye por la cantidad con formato. */
export function tn(n: number, one: string, many: string, params?: Params): string {
  return t(n === 1 ? one : many, {
    n: new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 }).format(n),
    ...params,
  })
}
