import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['.github/**', '_site/**', 'node_modules/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.node } },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      eqeqeq: ['error', 'smart'],
      'prefer-const': 'error',
    },
  },
  {
    // Browser code, and test callbacks that run inside the page.
    files: ['src/assets/js/**/*.js', 'tests/**/*.js'],
    languageOptions: { globals: { ...globals.browser } },
  },
];
