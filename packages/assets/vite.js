// For pages that are built with Vite: serves the pictures and films while you work, and puts them into the finished page.
import { createReadStream, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { copyTo, filesFor, folder } from './index.js';

const TYPES = {
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.bin': 'application/octet-stream',
};

/**
 * @param {{ to?: string, dogs?: string[], looks?: string[] }} [options] to: the folder on the server, wander-pets unless told
 *   otherwise ('' for the root); dogs and looks: only these
 * @returns {import('vite').Plugin}
 */
export function wanderPets({ to = 'wander-pets', ...choice } = {}) {
  let config;
  return {
    name: 'wander-pets',
    config: () => ({
      optimizeDeps: { exclude: ['@wander-pets/engine', '@wander-pets/react'] }, // its workers have to stay files of their own
      worker: { format: 'es' },
    }),
    configResolved(resolved) {
      config = resolved;
    },
    configureServer(server) {
      const files = new Set(filesFor(choice));
      const start = `${config.base}${to ? `${to}/` : ''}`;
      server.middlewares.use((req, res, next) => {
        const path = decodeURI(new URL(req.url, 'http://localhost').pathname);
        const file = path.startsWith(start) ? path.slice(start.length) : null;
        if (!files.has(file)) return next();
        serve(join(folder, file), req, res);
      });
    },
    async closeBundle() {
      if (config.command !== 'build' || config.build.ssr) return;
      await copyTo(resolve(config.root, config.build.outDir, to), choice);
    },
  };
}

/** A film is asked for in pieces. */
function serve(path, req, res) {
  const { size } = statSync(path);
  const [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '') ?? [];
  const start = Number(from ?? 0);
  const end = Math.min(to ? Number(to) : size - 1, size - 1);
  res.writeHead(from === undefined ? 200 : 206, {
    'Content-Type': TYPES[extname(path)],
    'Content-Length': end - start + 1,
    'Accept-Ranges': 'bytes',
    ...(from !== undefined && { 'Content-Range': `bytes ${start}-${end}/${size}` }),
  });
  if (req.method === 'HEAD') return res.end();
  createReadStream(path, { start, end }).pipe(res);
}
