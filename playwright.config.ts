import { defineConfig, devices } from '@playwright/test'

/**
 * Pruebas en navegador real contra la compilación de producción.
 * Instalar una vez: npm run e2e:install. Ejecutar: npm run e2e.
 */
const PORT = 4173
export default defineConfig({
  testDir: 'e2e',
  timeout: 45000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['line'], ['html', { open: 'never' }]] : 'list',
  use: {
    // La misma subcarpeta que en GitHub Pages.
    baseURL: `http://localhost:${PORT}/surco/`,
    locale: 'es-MX',
    timezoneId: 'America/Mexico_City',
    trace: 'retain-on-failure',
    actionTimeout: 10000,
    navigationTimeout: 15000,
  },
  webServer: { command: 'npm run preview -- --base /surco/', port: PORT, reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'android', use: { ...devices['Pixel 7'] }, testIgnore: /pantallas/ },
    { name: 'iphone', use: { ...devices['iPhone 14'] }, testIgnore: /pantallas/ },
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] }, testIgnore: /pantallas/ },
    { name: 'pantallas', use: { ...devices['Desktop Chrome'] }, testMatch: /pantallas/ },
  ],
})
