// node docs/mockups/war-map/bake.mjs [bakeflat.js]: draws bake.js's pictures (or bakeflat.js's) in headless Chrome into art/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';

const here = dirname(fileURLToPath(import.meta.url)), art = join(here, 'art');
const { outputFiles: [{ text }] } = await build({ entryPoints: [join(here, process.argv[2] ?? 'bake.js')], bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error' });
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log(String(e).slice(0, 400)));
  await page.setContent('<body></body>');
  await page.addScriptTag({ content: text });
  const out = await page.evaluate(() => window.bakeAll());
  mkdirSync(art, { recursive: true });
  for (const [name, url] of Object.entries(out)) writeFileSync(join(art, `${name}.webp`), Buffer.from(url.split(',')[1], 'base64'));
  console.log(Object.entries(out).map(([n, u]) => `${n} ${Math.round(u.length * 0.75 / 1024)}k`).join(', '));
} finally { await browser.close(); }
