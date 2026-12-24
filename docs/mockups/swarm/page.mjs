// The Swarm's page (look.js), bundled and opened in the installed Chrome on the GPU, for pictures.mjs.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';

export const bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');

/** Opens the page (its file kept in `out` meanwhile) at `size` and `ratio`, hands it to `work`, closes all. */
export async function withPage(out, work, { size = [1280, 720], ratio = 1, args = [], limit = 540000 } = {}) {
  mkdirSync(out, { recursive: true });
  const file = join(out, `swarm-${process.pid}.html`);
  const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL('look.js', import.meta.url))], bundle: true, minify: true, write: false, format: 'iife', legalComments: 'none' });
  writeFileSync(file, `<!DOCTYPE html><meta charset="utf-8"><title>Swarm</title><style>html,body{margin:0;background:#000}canvas{display:block}</style><canvas></canvas><script>${outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
  const browser = await chromium.launch({ executablePath: findChrome(), args: [...chromeArgs({ gpu: true }), ...args] });
  const stop = setTimeout(() => browser.close(), limit);
  try {
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: ratio });
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 1200)); });
    page.on('pageerror', (e) => console.log('error', e.stack.slice(0, 900)));
    await page.goto(`file://${encodeURI(file)}`);
    await work(page);
  } finally {
    clearTimeout(stop);
    await browser.close();
    rmSync(file, { force: true });
  }
}
