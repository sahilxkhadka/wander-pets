import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const source = {
  // the packages are tested as they are written, not as they were built last
  conditions: ['source'],
  alias: {
    vscode: fileURLToPath(new URL('extensions/vscode/test/stub/vscode.js', import.meta.url)),
  },
};

export default defineConfig({
  plugins: [react()],
  resolve: source,
  ssr: { resolve: source },
  test: {
    include: ['{apps,extensions,packages,tools}/*/test/**/*.test.{js,jsx}', 'tools/test/*.test.js'],
    restoreMocks: true,
    testTimeout: 30_000, // to paint a few pictures takes a small computer a while
  },
});
