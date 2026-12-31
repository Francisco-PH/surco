# Rachas

Código: `domain/streaks.ts`. Pruebas: `tests/domain/streaks.test.ts`, con 400 historias aleatorias contra un cálculo independiente.

**Racha = obligaciones consecutivas cumplidas**, en la unidad del hábito: días, semanas o meses.

1. Un día no programado no genera obligación: no suma ni rompe. Lunes, miércoles y viernes cumplidos son 3 seguidos.
2. Una pausa, un descanso o un periodo recortado sin alcanzar son neutrales.
3. Lo abierto no rompe. Hoy suma en cuanto se cumple.
4. Un incumplimiento, un parcial vencido o un límite sin registro cierran la racha.
5. En cuotas cuentan periodos completos seguidos. La semana suma al llegar a la meta, sin esperar al domingo.
6. Registrar un día pasado puede unir dos rachas; quitarlo puede partirlas.
7. Al pasar de días a semanas o meses la racha se cierra por "cambio de frecuencia", no como interrupción. El récord se compara solo dentro de la misma unidad.

Se muestran: actual con su inicio, mejor, anteriores con motivo de cierre, cuánto falta para el récord y cuántos días tarda en promedio en volver.

Las fechas son días del calendario: horario de verano, fin de año y 29 de febrero no pueden mover ni duplicar un día.
