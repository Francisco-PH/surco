import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const root = import.meta.dirname
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string }

/** Une JS, CSS y fuentes en un solo HTML para abrirlo sin servidor. */
function singleFile(): Plugin {
  return {
    name: 'surco-un-archivo',
    enforce: 'post',
    generateBundle(_, bundle) {
      const html = bundle['demo.html']
      if (html?.type !== 'asset') return
      let page = String(html.source)
      for (const [name, item] of Object.entries(bundle)) {
        if (item.type === 'chunk') {
          const code = item.code
            // Sin archivos sueltos no hay nada que precargar.
            .replace(/__VITE_PRELOAD__\w*/g, 'void 0')
            .replaceAll('</script', '<\\/script')
          page = page
            .replace(/<script type="module"[^>]*><\/script>/, '')
            .replace('</body>', () => `<script type="module">${code}</script></body>`)
        } else if (name.endsWith('.css')) {
          page = page.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${String(item.source)}</style>`)
        } else continue
        delete bundle[name]
      }
      html.source = page
    },
  }
}

export default defineConfig({
  root,
  base: './',
  publicDir: false,
  resolve: { alias: { '@': join(root, 'src') } },
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __BUILD_ID__: '"vista previa"' },
  plugins: [react(), singleFile()],
  build: {
    outDir: 'dist-demo',
    target: ['es2022', 'safari16.4'],
    assetsInlineLimit: 1e6,
    cssCodeSplit: false,
    modulePreload: false,
    rolldownOptions: { input: join(root, 'demo.html'), output: { codeSplitting: false } },
  },
})
