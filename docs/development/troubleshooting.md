# Problemas frecuentes

| Síntoma | Causa y salida |
| --- | --- |
| Sigo viendo la versión anterior | El service worker espera permiso. Toca Actualizar en el aviso, o cierra todas las ventanas y abre de nuevo |
| En desarrollo no funciona sin conexión | Es a propósito. Usa `npm run build` y `npm run preview` |
| "Maximum update depth exceeded" | Un selector de Zustand devuelve un objeto nuevo en cada lectura. Usa una constante, como `NO_SETTINGS` en `store.ts` |
| El lint rechaza un texto | Pásalo por `t('…')` |
| `check:arch` falla | El archivo importa de una capa no permitida. Mueve la función a la capa correcta en vez de abrir la regla |
| `check:build` dice que `sw.js` no guarda archivos | Cambió la línea `const FILES = __FILES__` de la plantilla |
| Una prueba falla solo a veces | Falta esperar con `settle()` a que cargue una pantalla diferida |
| `npm run e2e` no encuentra navegador | Ejecuta una vez `npm run e2e:install` |
| `npm install` pide otra versión de ESLint | `eslint-plugin-jsx-a11y` limita a la 9. Quédate en esa |
| No aparece "Instalar" | Hace falta HTTPS. En iPhone siempre es manual, desde Compartir |
| Los datos del iPhone no están en la app instalada | Safari y la app instalada guardan por separado. Exporta e importa un respaldo |
