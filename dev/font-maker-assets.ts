import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { unzipSync } from 'fflate';
import type { Plugin } from 'vite';
import { staticMime } from './offline-build.ts';

// Serve the same pinned files in Vite, the local launcher, and the hosted offline build.
export function fontMakerAssets(): Plugin {
  const archive = new URL('../vendor/font-maker-0.1.8.zip', import.meta.url);
  let cache: ReturnType<typeof unzipSync> | undefined;
  const assets = () => cache ??= unzipSync(readFileSync(archive));
  return {
    name: 'goosnav-font-maker',
    configureServer(server) {
      server.middlewares.use('/font-maker', (request, response, next) => {
        const path = new URL(request.url ?? '/', 'http://localhost').pathname.slice(1);
        const files = assets();
        const data = Object.hasOwn(files, path) ? files[path] : undefined;
        if (!data) return next();
        for (const [name, value] of Object.entries(server.config.server.headers ?? {})) {
          if (value !== undefined) response.setHeader(name, value);
        }
        response.setHeader('content-type', staticMime(extname(path)));
        response.end(data);
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use('/font-maker/runtime/pyodide', (request, response, next) => {
        if (request.url?.split('?')[0]?.endsWith('.whl')) response.setHeader('content-type', 'application/octet-stream');
        next();
      });
    },
    generateBundle() {
      for (const [name, source] of Object.entries(assets())) {
        this.emitFile({ type: 'asset', fileName: 'font-maker/' + name, source });
      }
    },
  };
}
