import { cp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import { LOOKS } from '@wander-pets/assets';
import { wanderPets } from '@wander-pets/assets/vite';
import { defaultClientConditions, defineConfig } from 'vite';

const root = import.meta.dirname;

/** What Chrome wants beside the pages: the manifest with the version of package.json, and the icons. */
const chromeFiles = {
  name: 'chrome-files',
  apply: 'build',
  async closeBundle() {
    const read = async (file) => JSON.parse(await readFile(join(root, file), 'utf8'));
    const { version } = await read('package.json');
    const manifest = { ...(await read('manifest.json')), version };
    await writeFile(join(root, 'dist/manifest.json'), JSON.stringify(manifest, null, 2));
    await cp(join(root, 'icons'), join(root, 'dist/icons'), { recursive: true });
    await cp(join(root, '../../THIRD-PARTY.md'), join(root, 'dist/THIRD-PARTY.md'));
    await cp(join(root, '../../LICENSE'), join(root, 'dist/LICENSE'));
  },
};

export default defineConfig({
  root,
  base: './',
  plugins: [react(), wanderPets({ to: '', looks: LOOKS }), chromeFiles],
  // the packages of this repository are used as they are written, not as they are built for npm
  resolve: { conditions: ['source', ...defaultClientConditions] },
  build: {
    target: 'chrome123',
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: { panel: 'panel.html', welcome: 'welcome.html', background: 'src/background.js' },
      // Chrome finds the background worker by its name
      output: {
        entryFileNames: ({ name }) =>
          name === 'background' ? 'background.js' : 'js/[name]-[hash].js',
        chunkFileNames: 'js/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
