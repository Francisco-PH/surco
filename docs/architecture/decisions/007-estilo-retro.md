# 007. Estilo retro con personajes propios

**Contexto.** La persona dueña pidió una interfaz completamente nueva: más minimalista y con aire de videojuego de los noventa, con personajes inventados. La primera versión excluía mascotas.
**Decisión.** Un personaje por hábito, en pixel art propio, que muestra su estado. La interfaz alrededor se reduce a fondo liso, un color de acción y números grandes. Las fuentes pasan a Jersey 10 y Rubik.
**Motivo.** El personaje da identidad y dice de un vistazo si algo falta, sin sumar puntos ni premios: habla con datos reales.
**Datos.** Nada cambia en la base. El personaje elegido se guarda en `habit.icon`, que ya aceptaba texto; los hábitos anteriores reciben el suyo por su icono y conservan ese valor hasta que se elige otro. Una versión anterior de la app que lea ese dato muestra su icono por defecto.
**Costo.** Una lámina de 25 kB y sus guiones en `scripts/arte`. Los hábitos ya no se distinguen por 50 iconos sino por nueve personajes, tres paletas, su color y su nombre; las categorías conservan los iconos.
