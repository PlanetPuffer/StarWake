// Local play server. Serves dist/starwake.html wrapped in the same minimal
// skeleton the Artifact host adds at publish time.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT) || 5173;

const skeleton = (body) => `<!doctype html><html lang="en"><head><meta charset="utf-8">` +
  `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` +
  `<style>body{margin:0}[hidden]{display:none!important}</style></head><body>${body}</body></html>`;

createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path !== '/' && path !== '/index.html') {
    res.writeHead(404).end('Not found');
    return;
  }
  try {
    const body = readFileSync(join(root, 'dist', 'starwake.html'), 'utf8');
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    res.end(skeleton(body));
  } catch {
    res.writeHead(500).end('Run `npm run build` first.');
  }
}).listen(port, () => console.log(`Starwake on http://localhost:${port}`));
