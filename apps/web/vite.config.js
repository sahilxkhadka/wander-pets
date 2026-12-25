import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import { wanderPets } from '@wander-pets/assets/vite';
import { defaultClientConditions, defineConfig } from 'vite';

const licences = () =>
  ['LICENSE', 'THIRD-PARTY.md']
    .map((file) => readFileSync(join(import.meta.dirname, '../..', file), 'utf8'))
    .join('\n\n');

/** The licences of all that is in the page, as a text beside it. */
const credits = {
  name: 'credits',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'licences.txt', source: licences() });
  },
  configureServer(server) {
    server.middlewares.use('/licences.txt', (_, response) => response.end(licences()));
  },
};

export default defineConfig({
  // GitHub Pages serves the page from a folder: BASE=/wander-pets/ npm run build
  base: process.env.BASE ?? '/',
  plugins: [react(), wanderPets({ looks: ['film', 'pixel', 'drawn', 'live'] }), credits],
  // the packages of this repository are used as they are written, not as they are built for npm
  resolve: { conditions: ['source', ...defaultClientConditions] },
  build: {
    // the first ones that know light-dark(): the photos keep their white paper at night
    target: ['chrome123', 'edge123', 'firefox120', 'safari17.5'],
    chunkSizeWarningLimit: 900,
  },
});
