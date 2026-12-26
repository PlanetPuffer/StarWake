// node docs/mockups/war-map/shoot.mjs <out.jpg> sheet|sizes|hegemony : the mockup in headless Chrome, onto one picture.
// node docs/mockups/war-map/shoot.mjs measure [WxH ...] [--five] : how the choices fit, for the four kinds of pilot and the line
// at the middle and near both ends (page.js measure), a line each; a size takes about a minute.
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
  const page = await browser.newPage({ viewport: { width: what === 'sizes' ? 2030 : 1400, height: 900 } });
  page.on('pageerror', (e) => console.log(String(e.stack).slice(0, 600)));
  await page.setContent('<link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700&family=IBM+Plex+Mono:wght@500;600&display=swap" rel="stylesheet"><body></body>');
  await page.addScriptTag({ content: text.replaceAll('tunnel.jpg', `data:image/jpeg;base64,${readFileSync(join(here, 'tunnel.jpg')).toString('base64')}`) });
  if (out === 'measure') {
    const sizes = process.argv.slice(3).filter((a) => a !== '--five'), five = process.argv.includes('--five');
    for (const [w, h] of (sizes.length ? sizes : ['960x540', '560x360', '343x457']).map((s) => s.split('x').map(Number))) for (const side of ['compact', 'hegemony', 'bloom', null]) for (const line of [0, 95, -95]) {
      const { warps, full, least, grid, over, ms, worst, dots } = await page.evaluate((v) => window.maps.measure(v), { side, line, w, h, five });
      console.log(`${w}x${h} ${side ?? 'none'} ${line}: ${full}% of ${warps} full size, least ${least}, two by two ${grid}, over each other ${over}, ${ms} ms (worst ${worst}), ${dots} of 3 dots`);
    }
  } else {
    await page.evaluate((w) => window.maps[w](), what);
    await page.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 });
  }
} finally { await browser.close(); }
