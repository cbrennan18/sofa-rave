// Builds the project site into dist/site: the page, plus the app's own analysis, palette and
// Ribbons files. With --serve (npm run site) it also serves it locally.
import { cpSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const out = new URL('dist/site/', root);

rmSync(out, { recursive: true, force: true });
cpSync(new URL('site/', root), out, { recursive: true, filter: (from) => !from.endsWith('.DS_Store') });
for (const file of ['analysis.js', 'palette.js', 'visuals/ribbons.js']) {
  cpSync(new URL(`src/${file}`, root), new URL(file, out));
}

if (process.argv.includes('--serve')) {
  const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.woff2': 'font/woff2',
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.txt': 'text/plain; charset=utf-8',
  };
  const folder = fileURLToPath(out);
  const port = Number(process.env.PORT) || 8080;
  createServer(async (request, response) => {
    try {
      // Resolving against a dummy origin removes any ".." before it reaches the disk.
      const { pathname } = new URL(request.url, 'http://localhost');
      const path = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
      if (path.includes('..')) throw new Error('outside the site');
      const body = await readFile(join(folder, path));
      response.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' });
      response.end(body);
    } catch {
      response.writeHead(404).end('Not found');
    }
  }).listen(port, '127.0.0.1', () => console.log(`Site at http://localhost:${port}/`));
}
