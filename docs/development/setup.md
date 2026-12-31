# Entorno

1. Instala [Node.js](https://nodejs.org) 22 o superior. Compruébalo con `node -v`.
2. Obtén el código. Desde el paquete entregado: `git clone surco.bundle surco`.
3. En la carpeta del proyecto: `npm ci` y luego `npm run dev`.

En Windows usa PowerShell, cmd o la terminal de VS Code. No hace falta WSL. Si PowerShell bloquea `npm`, usa `npm.cmd` o cmd.

`npm run dev -- --host` permite abrirla desde el teléfono en la misma red, por HTTP. Así no hay service worker ni instalación: para eso hay que publicarla con HTTPS.

## Variables opcionales

| Variable | Efecto |
| --- | --- |
| `BASE_PATH` | Ruta base de la compilación. Por defecto relativa: sirve en cualquier carpeta |
| `BUILD_ID` | Texto que aparece en Ajustes, Privacidad y acerca de |

No hay archivos `.env` ni claves.

## Solo Linux y macOS

`scripts/persist.sh` guarda un paquete git y una copia del código en otra carpeta. `npm run layout` y los guiones de `scripts/arte` necesitan Python con `weasyprint` y `pillow`, además de poppler. Ninguno hace falta para desarrollar.
