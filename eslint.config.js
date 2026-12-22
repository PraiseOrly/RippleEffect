import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['_site/**', 'node_modules/**', 'test-results/**', 'playwright-report/**'] },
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
    files: ['src/assets/js/**/*.js', 'lib/contact-rules.js'],
    languageOptions: { globals: { ...globals.browser } },
  },
];
