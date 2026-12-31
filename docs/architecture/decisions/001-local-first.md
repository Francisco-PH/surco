# 001. PWA local, sin servidor

**Contexto.** Uso diario y personal, en iPhone y computadora, sin conexión y sin costo de operación.
**Decisión.** Aplicación estática con datos en IndexedDB. Sin cuentas ni red.
**Motivo.** Respuesta inmediata, privacidad verificable (la CSP bloquea cualquier envío) y publicación gratuita en cualquier servidor de archivos.
**Costo.** No hay sincronización entre dispositivos ni avisos push. Los respaldos son responsabilidad de la persona. Se compensa con exportación completa, copias automáticas y un puerto `Repository` listo para otra implementación.
