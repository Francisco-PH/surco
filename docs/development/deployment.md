# Publicar

`npm run build` deja en `dist/` archivos estáticos. Sirven en la raíz de un dominio o en una subcarpeta, sin configurar rutas. Requisito: HTTPS.

Está publicada en https://francisco-ph.github.io/surco/ desde el repositorio `Francisco-PH/surco`. Para actualizarla basta el paso 4.

## GitHub Pages

1. Crea un repositorio vacío en GitHub, por ejemplo `surco`.
2. En la carpeta del proyecto:

```
git remote add origin https://github.com/USUARIO/surco.git
git push -u origin main
```

3. En GitHub: Settings, Pages, Source: **GitHub Actions**.
4. Actions, **Publicar**, Run workflow. Valida, compila y publica.

Queda en `https://USUARIO.github.io/surco/`. En cuentas gratuitas Pages necesita repositorio público: el código sería visible, los datos no, porque nunca salen del dispositivo. Con cada `push` corre **Validar**, que incluye las pruebas de navegador. Publicar siempre es manual; para que sea automático agrega `push` a `publicar.yml`.

## Otros servicios

Netlify, Cloudflare Pages o Vercel: comando `npm run build`, carpeta `dist`. Conviene servir `sw.js` e `index.html` sin caché larga; el resto lleva huella en el nombre.

## Cambiar de dirección

Los datos pertenecen a la dirección exacta. Si cambia el dominio o la carpeta, la app empieza vacía: exporta un respaldo antes e impórtalo después.

## Compartir dominio

Varias apps en `usuario.github.io` comparten almacenamiento, pero no se mezclan: Surco usa nombres propios en la base, las cachés y `localStorage`.

## Lista antes de publicar

1. Subir la versión en `package.json` y anotar en `CHANGELOG.md`.
2. `npm run validate -- --e2e`.
3. Revisar en un teléfono: instalar, registrar, modo avión, actualizar.
