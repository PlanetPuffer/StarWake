// The round's page built into dist/cairn-life.html, and opened in a browser. For draw.mjs, and for `npm run film -- ... --html`.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';
import { openPage, root, toDock } from '../../../tests/tools/gamepage.mjs';

export async function buildPage() {
  mkdirSync(join(root, 'dist'), { recursive: true }); const file = join(root, 'dist', 'cairn-life.html');
  const { outputFiles: [{ text }] } = await build({ entryPoints: [join(root, 'docs/mockups/cairn-life/page.js')], bundle: true, format: 'esm', write: false, target: 'es2022', external: ['three', 'three/addons/*'], logLevel: 'error' });
  writeFileSync(file, readFileSync(join(root, 'src', 'index.template.html'), 'utf8').replace('/*BUNDLE*/', () => text.replace(/<\/script/gi, '<\\/script'))); return file;
}
export async function openLife({ size = [1400, 800], ratio = 1.5 } = {}) {
  const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
  try {
    const tab = await openPage(browser, await buildPage(), { size, ratio }); await toDock(tab);
    await tab.waitForFunction(() => starwake.landWhole, null, { timeout: 90000 }); await tab.evaluate(() => { if (starwake.gfx.quality !== 'high') starwake.gfx.setQuality('high'); });
    return { tab, browser, shot: (view, size_) => tab.evaluate(([v, s]) => life.shot(v, s), [view, size_]), close: () => browser.close() };
  } catch (error) { await browser.close(); throw error; }
}
if (process.argv[1]?.endsWith('cairn-life/open.mjs')) console.log(await buildPage());
