# Surco

Aplicación de hábitos en español. Lo que repites deja huella.

Registra con un toque, entiende tus rachas y mira cómo cada hábito avanza por un recorrido de hitos durante años. Funciona sin conexión, no pide cuenta y guarda todo en tu dispositivo.

## Empezar

Necesitas [Node.js](https://nodejs.org) 22 o superior. En PowerShell, Terminal o cmd:

```
npm ci
npm run dev
```

Abre la dirección que aparece. Para verla con datos ficticios: `npm run dev:demo`.

## Comprobar y compilar

```
npm run validate
npm run build
npm run preview
```

`validate` revisa tipos, reglas, formato, arquitectura, contraste, pruebas y compilación. `preview` sirve la versión de producción en http://localhost:4173, ya con uso sin conexión.

Pruebas en navegador real, la primera vez con `npm run e2e:install`:

```
npm run e2e
```

## Instalar en un teléfono

La app debe estar publicada con HTTPS ([cómo publicarla](docs/development/deployment.md)).

- **iPhone:** ábrela en Safari, toca Compartir, luego Agregar a inicio.
- **Android:** ábrela en Chrome, menú, Instalar app.
- **Computadora:** icono de instalar en la barra de Chrome o Edge.

En iPhone la app instalada guarda sus datos aparte de Safari. Instálala antes de empezar a registrar o pasa tus datos con un respaldo.

## Tus datos

Viven solo en tu dispositivo. Si borras la app o los datos del navegador, se pierden. En Ajustes, Datos y respaldos puedes exportar un archivo JSON completo y restaurarlo donde quieras. El respaldo no está cifrado.

## Documentación

[AGENTS.md](AGENTS.md) es la guía técnica y el índice de documentos. [memory.md](memory.md) guarda el estado del proyecto. [docs/ENTREGA.md](docs/ENTREGA.md) resume la versión 1.0, sus pruebas y sus límites.
