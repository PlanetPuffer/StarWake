// Opens the studio: the game with stage.js and a module's models in it, built afresh into dist/studio.html and played in
// headless Chrome. No port is used and no save is touched (tests/tools/gamepage.mjs).
//
//   const studio = await openStudio('scripts/studio/kitmodels.js');
//   await studio.sky('rose', 0.9); ... studio.tab.evaluate(() => studio.put('wayfarer')); await studio.close();
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../shot-lib.mjs';
import { SKIES, STAGE, openGame, root, setScene } from '../../tests/tools/gamepage.mjs';

export { SKIES };

/** The studio with the models `module` exports as `MODELS`: `{ tab, sky(name, bearing), close() }`. */
export async function openStudio(module, { size = [640, 400], ratio = 1 } = {}) {
  const entry = `import { MODELS } from ${JSON.stringify(resolve(module))}; window.MODELS = MODELS; import './stage.js';`;
  const { outputFiles: [{ text }] } = await build({ stdin: { contents: entry, resolveDir: join(root, 'scripts', 'studio') }, bundle: true, format: 'esm', minify: true, write: false, target: 'es2022', external: ['three', 'three/addons/*'], logLevel: 'error' });
  const file = join(root, 'dist', 'studio.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, readFileSync(join(root, 'src', 'index.template.html'), 'utf8').replace('/*BUNDLE*/', () => text.replace(/<\/script/gi, '<\\/script')));
  const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
  try {
    const tab = await openGame(browser, file, { size, ratio });
    return {
      tab,
      // STAGE stands the warships' stage; the studio stands its own after it.
      sky: (name, bearing) => setScene(tab, `window.warships = { stand: studio.stand }; ${STAGE(SKIES[name], bearing)}`),
      close: () => browser.close(),
    };
  } catch (error) { await browser.close(); throw error; }
}
