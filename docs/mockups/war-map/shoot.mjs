// node docs/mockups/war-map/shoot.mjs <out.jpg> sheet|sizes : the mockup in headless Chrome, onto one picture.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';

const [out, what = 'sheet'] = process.argv.slice(2), here = dirname(fileURLToPath(import.meta.url));
const { outputFiles: [{ text }] } = await build({ entryPoints: [join(here, 'page.js')], bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error' });
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs() });
try {
  const page = await browser.newPage({ viewport: { width: what === 'sheet' ? 1400 : 2000, height: 900 } });
  page.on('pageerror', (e) => console.log(String(e.stack).slice(0, 600)));
  await page.setContent('<link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700&family=IBM+Plex+Mono:wght@500;600&display=swap" rel="stylesheet"><body></body>');
  await page.addScriptTag({ content: text.replaceAll('tunnel.jpg', `data:image/jpeg;base64,${readFileSync(join(here, 'tunnel.jpg')).toString('base64')}`) });
  await page.evaluate((w) => window.maps[w](), what);
  await page.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 });
} finally { await browser.close(); }
