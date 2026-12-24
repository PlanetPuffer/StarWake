// The enemy looks' page, bundled and opened in the installed Chrome on the GPU: what pictures.mjs and draft.mjs share.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';

const here = (name) => fileURLToPath(new URL(name, import.meta.url));
export const bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');

/** Opens the page (its file kept in `out`), hands it to `work`, closes all. */
export async function withPage(out, work, limit = 540000) {
  mkdirSync(out, { recursive: true });
  const file = join(out, 'enemy-looks.html');
  const { outputFiles } = await build({ entryPoints: [here('look.js')], bundle: true, minify: true, write: false, format: 'iife', legalComments: 'none' });
  writeFileSync(file, `<!DOCTYPE html><meta charset="utf-8"><title>Enemy looks</title><canvas></canvas><script>${outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
  const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
  const stop = setTimeout(() => browser.close(), limit);
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 1000 } });
    page.on('console', (m) => { if (m.type() !== 'log') console.log(m.type(), m.text().slice(0, 1500)); });
    page.on('pageerror', (e) => console.log('error', e.stack.slice(0, 800)));
    await page.goto(`file://${encodeURI(file)}`);
    await work(page);
  } finally {
    clearTimeout(stop);
    await browser.close();
    rmSync(file, { force: true });
  }
}
