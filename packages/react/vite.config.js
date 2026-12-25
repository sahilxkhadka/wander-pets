import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: {
    lib: { entry: 'src/index.js', formats: ['es'], fileName: 'index' },
    rollupOptions: {
      external: [/^react($|\/)/, /^@wander-pets\//],
      // frameworks that render pages on a server need to know that a dog lives in the browser
      output: { banner: "'use client';" },
    },
    minify: false,
    sourcemap: true,
  },
});
