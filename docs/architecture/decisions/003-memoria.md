# 003. Cargar todo a memoria

**Contexto.** Las vistas históricas necesitan todos los registros.
**Decisión.** Leer la base completa al abrir y trabajar con mapas inmutables. IndexedDB queda como respaldo duradero.
**Motivo.** Un hábito diario durante diez años son 3,650 registros pequeños. Cinco años con 30 hábitos (36 mil registros) caben con holgura y evitan consultas asíncronas en cada pantalla.
**Alternativas.** Consultas por pantalla: más estados de carga y más riesgo de incoherencia. Web Worker: medido, no hace falta todavía. Conviene reconsiderarlo si abrir pasa de un segundo en un teléfono real.
