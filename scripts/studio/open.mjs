// Opens the studio: the game with stage.js and a module's models in it, built afresh into dist/studio.html and played in
// headless Chrome. No port is used and no save is touched (tests/tools/gamepage.mjs).
//
//   const studio = await openStudio('scripts/studio/kitmodels.js');
//   await studio.sky('rose', 0.9); ... studio.tab.evaluate(() => studio.put('wayfarer')); await studio.close();
//
// `ground(biome)` stands the stage on a planet instead.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { build } from 'esbuild';
import { startChrome } from '../chrome.mjs';
import { SKIES, STAGE, openGame, openPage, root, setScene, toDock } from '../../tests/tools/gamepage.mjs';

export { SKIES };

/** Page code: down to this sector's planet and on through its biomes (the debug keys; the gas giant has its own) until it is `biome`, then the stage on it. */
const LAND = (biome) => `
  if ('${biome}' === 'gas') { chord('Enter'); sw.advance(1 / 60); }
  for (let i = 0; i < 12 && sw.sim.terrain?.plan.biome !== '${biome}'; i++) { key('KeyL'); sw.advance(1 / 60); }
  if (sw.sim.terrain?.plan.biome !== '${biome}') throw new Error('no ${biome} planet');
  sw.sim.invincible = true; studio.land();`;

/**
 * The studio with the design `module` (`MODELS`, and `FILMS` if it has them), and `before`'s models beside them under
 * their names with " (before)": `{ tab, sky(name, bearing), ground(biome), close() }`. `extra`: a page module bundled
 * beside them; `dock`: the game left in the dock, not flown into a run; `browser`: one the caller has started and will end.
 */
export async function openStudio(module, { before = null, size = [640, 400], ratio = 1, extra = null, dock = false, browser: given = null } = {}) {
  const from = (m) => JSON.stringify(resolve(m));
  // Your ship is always to hand, to set a design beside.
  const entry = `
    import * as design from ${from(module)};
    ${before ? `import { MODELS as BEFORE } from ${from(before)};` : 'const BEFORE = [];'}
    window.DESIGN = { FILMS: design.FILMS ?? [], MODELS: [...design.MODELS, ...BEFORE.map((m) => ({ ...m, name: m.name + ' (before)' })),
      { name: 'your ship', show: { kind: 'ship', role: 'wayfarer', fitted: null } }] };
    import './stage.js';
    ${extra ? `import ${from(extra)};` : ''}`;
  const { outputFiles: [{ text }] } = await build({ stdin: { contents: entry, resolveDir: join(root, 'scripts', 'studio') }, bundle: true, format: 'esm', minify: true, write: false, target: 'es2022', external: ['three', 'three/addons/*'], logLevel: 'error' });
  const file = join(root, 'dist', 'studio.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, readFileSync(join(root, 'src', 'index.template.html'), 'utf8').replace('/*BUNDLE*/', () => text.replace(/<\/script/gi, '<\\/script')));
  const chrome = given ? null : await startChrome(), browser = given ?? chrome.browser, close = async () => chrome?.end();
  try {
    const tab = await (dock ? openPage : openGame)(browser, file, { size, ratio });
    if (dock) await toDock(tab);
    return {
      tab,
      browser,
      // STAGE stands the warships' stage; the studio stands its own after it.
      sky: (name, bearing) => setScene(tab, `window.warships = { stand: studio.stand }; ${STAGE(SKIES[name], bearing)}`),
      ground: (biome) => setScene(tab, LAND(biome)),
      close,
    };
  } catch (error) { await close(); throw error; }
}
