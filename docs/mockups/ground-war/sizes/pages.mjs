// The game built three times over, for a film's `--html`: as it is, and with each of choices.js in it. Nothing in src/ is changed on disk.
//
//   node docs/mockups/ground-war/sizes/pages.mjs      (shots/sizes-today.html, sizes-A.html, sizes-B.html)
//   npm run film -- docs/mockups/ground-war/sizes/scenes.mjs <out> --stills --pictures 2 --html shots/sizes-A.html
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { otherPage } from '../../../../tests/tools/gamepage.mjs';

const CHOICES = JSON.stringify(fileURLToPath(new URL('./choices.js', import.meta.url)));
/** What is changed in which file on its way into the build: [what stands there, what stands there instead]. */
const changes = (choice) => ({
  'gen/shipkit/kit.js': [
    ['  /** `draw()` less every triangle', '  function stretched(map, by, draw) { const out = here, was = [even, grain]; if (!out) even = true; here = (p) => (out ? out(map(p)) : map(p)); grain *= by; draw(); here = out; [even, grain] = was; }\n  /** `draw()` less every triangle'],
    ['place, turned, mirrored,', 'place, stretched, turned, mirrored,'],
  ],
  'gen/shipkit/breakers.js': [
    ['  pods(b, { at: [-3.75, 3.85], X: 3.75 });', '  if (!bare) pods(b, { at: [-3.75, 3.85], X: 3.75 });'],
    ['  pods(b, { at: HEAVY.pods, X: HEAVY.out, u: 1.29, raised: 1 });', '  if (!bare) pods(b, { at: HEAVY.pods, X: HEAVY.out, u: 1.29, raised: 1 });'],
    ['const STERN = 6.4;', 'let bare = false;\nexport const podless = (draw) => (b) => { bare = true; draw(b); bare = false; };\nconst STERN = 6.4;'],
  ],
  'gen/shipkit/lances.js': [
    ['of SHOULDER.at)', 'of S.at ?? SHOULDER.at)'],
    ['const WALL = {', "export { body as fanned };\nexport { LIGHT, HEAVY as HEAVIER };\nconst WALL = {"],
  ],
  'gen/shipkit/vehicles.js': [
    ["import { BREAKERS } from './breakers.js';", `import { BREAKERS, podless, pods } from './breakers.js';\nimport { chosen } from ${CHOICES};`],
    ["import { LANCES } from './lances.js';", "import { HEAVIER, LANCES, LIGHT, fanned } from './lances.js';"],
    ['export const ATTACKERS = Object.freeze(Object.fromEntries([...makes(\'hegemony\', BREAKERS), ...makes(\'compact\', LANCES)]));',
      `export const ATTACKERS = chosen('${choice}', Object.fromEntries([...makes('hegemony', BREAKERS), ...makes('compact', LANCES)]), { BREAKERS, LANCES, podless, pods, fanned, LIGHT, HEAVIER });`],
  ],
  // (the light under each as large as it is, and under those the scene stands there)
  'render/wararound.js': [["const { list: driven } = a.driven;", 'const driven = [...a.driven.list, ...(globalThis.vehicleStands ?? []).filter(({ army }) => army === k)];'], ['light(ship, a.side, 1);', 'light(ship, a.side, globalThis.vehicleLights[a.side][kind] ?? 1);']],
});
const plugin = (choice) => ({ name: 'sizes', setup(b) {
  for (const [file, edits] of Object.entries(changes(choice))) b.onLoad({ filter: new RegExp(`src/${file.replace('.', '\\.')}$`) }, ({ path }) => {
    let contents = readFileSync(path, 'utf8');
    for (const [was, now] of edits) { if (!contents.includes(was)) throw new Error(`${file} has no "${was}"`); contents = contents.replace(was, () => now); }
    return { contents };
  });
} });
for (const choice of ['today', 'A', 'B']) console.log(await otherPage(`sizes-${choice}`, { minify: true, plugins: [plugin(choice)] }));
