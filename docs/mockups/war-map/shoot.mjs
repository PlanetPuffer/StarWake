// node docs/mockups/war-map/shoot.mjs <out dir> <name=query[@WxH]> ...: the mockup (index.html?query) in headless Chrome, a PNG each.
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';

const [out, ...shots] = process.argv.slice(2), page0 = pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), 'index.html')).href;
const browser = await chromium.launch({ executablePath: findChrome(), args: [...chromeArgs({ gpu: true }), '--allow-file-access-from-files'] });
try {
  for (const s of shots) {
    const [, name, query, w = 1600, h = 900] = /^([^=]+)=([^@]*)(?:@(\d+)x(\d+))?$/.exec(s);
    const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
    page.on('pageerror', (e) => console.log(name, String(e.stack).slice(0, 500)));
    await page.goto(`${page0}?${query}`);
    await page.waitForFunction(() => window.ready, null, { timeout: 20000 });
    await page.screenshot({ path: join(out, `${name}.png`) });
    await page.close();
  }
} finally { await browser.close(); }
