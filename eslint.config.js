import js from '@eslint/js';
import hooks from 'eslint-plugin-react-hooks';
import refresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const style = {
  'one-var': ['error', 'never'],
  'prefer-const': 'error',
  'object-shorthand': 'error',
  eqeqeq: ['error', 'smart'],
  curly: ['error', 'multi-line', 'consistent'],
  'no-empty': ['error', { allowEmptyCatch: true }],
};
const unused = ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }];

export default defineConfig([
  globalIgnores(['**/dist', '**/coverage', '**/playwright-report', '**/test-results']),
  {
    files: ['**/*.{js,jsx,mjs}'],
    extends: [js.configs.recommended],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: { ...style, 'no-unused-vars': unused },
  },
  {
    files: ['extensions/vscode/src/**/*.ts', 'extensions/vscode/test/**/*.ts'],
    extends: [ts.configs.recommended],
    rules: { ...style, '@typescript-eslint/no-unused-vars': unused },
  },
  {
    files: ['packages/engine/**', 'packages/react/src/**', 'apps/**', 'extensions/**'],
    ignores: ['**/vite.config.js', '**/build.mjs', '**/tools/**'],
    languageOptions: { globals: { ...globals.browser, ...globals.worker } },
  },
  {
    files: ['extensions/chrome/**', 'e2e/**', 'tools/measure.js'],
    languageOptions: { globals: globals.webextensions },
  },
  {
    files: ['extensions/vscode/page/**', 'extensions/vscode/maker/**'],
    languageOptions: { globals: { acquireVsCodeApi: 'readonly' } },
  },
  {
    files: ['extensions/vscode/paint/**'],
    languageOptions: { globals: globals.commonjs },
  },
  {
    files: [
      '*.js',
      '**/vite.config.js',
      '**/*.mjs',
      '**/tools/**',
      '**/test/**',
      'extensions/vscode/paint/**',
      'e2e/**',
      'packages/assets/**',
    ],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    files: ['**/*.jsx'],
    extends: [hooks.configs.flat['recommended-latest'], refresh.configs.vite],
  },
]);
