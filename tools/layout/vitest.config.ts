import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const root = join(import.meta.dirname, '../..')
export default defineConfig({
  root,
  resolve: { alias: { '@': join(root, 'src') } },
  define: { __APP_VERSION__: '"1.0.0"', __BUILD_ID__: '"local"' },
  plugins: [react()],
  test: {
    environment: 'happy-dom',
    include: ['tools/layout/render.tsx'],
    setupFiles: ['tests/setup.ts'],
    testTimeout: 300000,
  },
})
