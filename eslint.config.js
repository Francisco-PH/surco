import js from '@eslint/js'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import ts from 'typescript-eslint'

/** Texto visible escrito directo en JSX: debe pasar por t() para poder traducirse. */
const LITERAL_TEXT = {
  selector: 'JSXText[value=/[A-Za-zÁÉÍÓÚáéíóúÑñ]{2,}/]',
  message: 'El texto visible pasa por t("…"). Ver docs/design/components.md.',
}
const LITERAL_ARIA = {
  selector:
    'JSXAttribute[name.name=/^(aria-label|title|placeholder|alt)$/] > Literal[value=/[A-Za-zÁÉÍÓÚáéíóúÑñ]{2,}/]',
  message: 'Las etiquetas accesibles pasan por t("…").',
}

export default ts.config(
  { ignores: ['dist', 'dist-demo', 'node_modules', 'playwright-report', 'test-results', '.layout', 'coverage'] },
  js.configs.recommended,
  ...ts.configs.strict,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-unused-expressions': 'off',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      eqeqeq: 'error',
    },
  },
  {
    files: ['src/ui/**/*.tsx'],
    rules: { 'no-restricted-syntax': ['error', LITERAL_TEXT, LITERAL_ARIA] },
  },
  {
    files: ['tests/**', 'tools/**', 'e2e/**', '*.config.ts'],
    rules: { 'no-console': 'off', '@typescript-eslint/no-dynamic-delete': 'off' },
  },
  {
    files: ['src/sw/*.js', 'public/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: Object.fromEntries(
        [
          'self',
          'caches',
          'fetch',
          'URL',
          'Request',
          'document',
          'localStorage',
          'matchMedia',
          'window',
          '__FILES__',
        ].map((g) => [g, 'readonly']),
      ),
    },
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: { console: 'readonly', process: 'readonly', URL: 'readonly', setTimeout: 'readonly' } },
    rules: { 'no-console': 'off' },
  },
)
