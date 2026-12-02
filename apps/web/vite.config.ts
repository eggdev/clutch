import { readFileSync } from 'node:fs';
import path from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { checker } from 'vite-plugin-checker';

import { bootScript } from './lib/boot-script.ts';
import { chunkModules } from './lib/chunk-modules.ts';

const root = path.resolve(import.meta.dirname, '../..');
const project: string = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf-8')).name;
const api = new URL(process.env['DEV_API_URL'] ?? `http://api.${project}.localhost:1355`);

export default defineConfig({
  resolve: {
    alias: {
      '@': import.meta.dirname,
      '@repo': path.join(root, 'packages'),
      '@features': path.join(root, 'features'),
      '@tools': path.join(root, 'tools'),
    },
  },
  server: {
    allowedHosts: (process.env['SYNC_ORIGINS'] ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
      .map((origin) => new URL(origin).hostname),
    host: process.env['HOST'] ?? '127.0.0.1',
    ...(process.env['PORT'] ? { port: Number(process.env['PORT']), strictPort: true } : {}),
    proxy: {
      '/sync': {
        target: `ws://127.0.0.1:${api.port || '80'}`,
        ws: true,
        headers: { host: api.host },
      },
      '/api/auth': {
        target: `http://127.0.0.1:${api.port || '80'}`,
        headers: { host: api.host },
      },
      '/mcp': { target: `http://127.0.0.1:${api.port || '80'}`, headers: { host: api.host } },
    },
  },
  build: { outDir: 'dist/client', manifest: true },
  plugins: [
    tailwindcss(),
    checker({
      typescript: { buildMode: true, tsconfigPath: 'tsconfig.json' },
      overlay: { initialIsOpen: 'error', badge: false },
    }),
    chunkModules(root),
    {
      name: 'clutch:boot-document',
      transformIndexHtml: (html) =>
        html.replace('<!-- boot-script -->', `<script>${bootScript}</script>`),
    },
  ],
});
