// How long the great warships take to be shaped before they are met: `node tests/tools/buildtime.mjs [barge,organ,...] [--root <checkout>]`
// builds each as the game does from its warning on, 3 ms of every frame (render/actors.js BUILD_MS), in a process of its own, and prints the frames it took
// (a warning is some 240), the milliseconds, the longest frame's share and its triangles. With nothing else running: it is timed. For a bigger ship,
// or a change to the kit. What the browser then makes of it: bossframes.mjs.
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2), at = args.indexOf('--root'), root = resolve(at < 0 ? join(import.meta.dirname, '../..') : args.splice(at, 2)[1]);
const from = (path) => import(pathToFileURL(join(root, 'src', path)).href), ship = async (file, name) => (await from(`gen/warships/${file}.js`))[name];
const SHIPS = {
  barge: async () => [await ship('barge', 'BARGE')], stormfort: async () => [await ship('stormfort', 'STORMFORT')], arsenal: async () => [await ship('arsenal', 'ARSENAL')], ghost: async () => [await ship('ghost', 'GHOST')],
  organ: async () => [await ship('organ', 'ORGAN'), await ship('organsats', 'ORGAN_SATS'), await ship('organracks', 'ORGAN_RACKS')], maelstrom: async () => [await ship('maelstrom', 'MAELSTROM')], ovarch: async () => [await ship('ovarch', 'OVARCH')],
  prism: async () => [await ship('prism', 'PRISM'), ...Object.values(await ship('prism', 'PRISM_SHIPS'))], devilfish: async () => [await ship('devilfish', 'DEVILFISH')],
  ...Object.fromEntries([1, 2, 3].flatMap((n) => [[`carrier${n}`, async () => [(await ship('carrier', 'CARRIERS'))[n]]], [`dreadnought${n}`, async () => [(await ship('dreadnought', 'DREADNOUGHTS'))[n]]]])),
};

const names = args[0]?.split(',') ?? Object.keys(SHIPS);
if (names.length > 1) for (const name of names) spawnSync(process.execPath, [fileURLToPath(import.meta.url), name, '--root', root], { stdio: 'inherit' });
else {
  const { buildSlices, peek, pending, want } = await from('render/kitbuild.js'), designs = await SHIPS[names[0]](), took = [];
  for (const warship of designs) want({ warship }, true);
  while (pending() > 0) { const start = performance.now(); buildSlices(3); took.push(performance.now() - start); }
  const triangles = designs.reduce((sum, warship) => sum + peek({ warship }, true).geometry.attributes.position.count / 3, 0);
  console.log(`${names[0].padEnd(13)}${String(took.length).padStart(4)} frames, ${took.reduce((a, b) => a + b, 0).toFixed(0).padStart(5)} ms, the longest ${Math.max(...took).toFixed(0)} ms, ${triangles} triangles`);
}
