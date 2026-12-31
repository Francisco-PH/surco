import type { Snapshot, TableName, Tables } from '@/domain/types'

/** Cambio atómico sobre una tabla. Una lista de Op se guarda completa o no se guarda. */
export type Op = {
  [K in TableName]: { table: K; put?: Tables[K][]; del?: string[] }
}[TableName]

export interface SafetyCopy {
  id: string
  at: number
  reason: 'before-import' | 'before-reset' | 'before-restore'
  data: Snapshot
}

/**
 * Puerto de persistencia. La interfaz no conoce IndexedDB: una futura
 * sincronización solo necesita otra implementación (docs/architecture/overview.md).
 */
export interface Repository {
  readonly kind: 'indexeddb' | 'memory'
  load(): Promise<Snapshot>
  apply(ops: Op[]): Promise<void>
  /** Reemplaza todo en una sola transacción. */
  replaceAll(data: Snapshot): Promise<void>
  saveSafetyCopy(copy: SafetyCopy): Promise<void>
  safetyCopies(): Promise<SafetyCopy[]>
  close(): void
}

/** Copias de seguridad automáticas que se conservan. */
export const MAX_SAFETY_COPIES = 5
