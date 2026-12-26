// The second round's page opened in a browser, for draw.mjs and film.mjs.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../../scripts/shot-lib.mjs';
import { openPage, root, toDock } from '../../../../tests/tools/gamepage.mjs';

/** `run(tab)` on `page` at `size`, its drawing at `ratio`; the browser is shut after. */
export async function onYard(run, { size = [1400, 800], ratio = 2, page = 'round-2/page.js' } = {}) {
  mkdirSync(join(root, 'dist'), { recursive: true });
  const { outputFiles: [{ text }] } = await build({ entryPoints: [join(root, 'docs/mockups/vehicle-look', page)], bundle: true, format: 'esm', write: false, target: 'es2022', external: ['three', 'three/addons/*'], logLevel: 'error' });
  const file = join(root, 'dist', `vehicle-look-${process.pid}.html`);
  writeFileSync(file, readFileSync(join(root, 'src', 'index.template.html'), 'utf8').replace('/*BUNDLE*/', () => text.replace(/<\/script/gi, '<\\/script')));
  const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
  try {
    const tab = await openPage(browser, file, { size, ratio });
    tab.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 900)); });
    tab.on('pageerror', (e) => console.log(String(e.stack).slice(0, 600)));
    await toDock(tab);
    await tab.waitForFunction(() => starwake.landWhole, null, { timeout: 90000 });
    await tab.evaluate(() => { if (starwake.gfx.quality !== 'high') starwake.gfx.setQuality('high'); });
    return await run(tab);
  } finally { await browser.close(); rmSync(file); }
}
/** A picture's address as bytes. */
export const bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
