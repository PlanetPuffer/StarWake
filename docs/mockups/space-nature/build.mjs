// The game with the space-nature choices in it, for draw.mjs and for `npm run gpuframe -- --html`:
//   node docs/mockups/space-nature/build.mjs <out.html> [rocks=A small=A rings=A comet=A nebula=A]
// Each of the game's own modules named here gives way to this folder's, which reads window.LOOK as a sector is made.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../../..');
const SWAPS = { './asteroids.js': 'rocks.js', './bodies.js': 'rings.js', './spaceevents.js': 'comet.js', './nebula.js': 'banks.js', './backdrop.js': 'sky.js' };

export async function buildMockup(out, look = {}) {
  const swap = { name: 'swap', setup: (b) => b.onResolve({ filter: /^\.\/(asteroids|bodies|spaceevents|nebula|backdrop)\.js$/ }, ({ path, importer }) => (/src[\\/]render[\\/]view\.js$/.test(importer) ? { path: join(here, SWAPS[path]) } : null)) };
  const { outputFiles: [{ text }] } = await build({ stdin: { contents: `import './look.js'; import './fog.js'; import '../../../src/main.js';`, resolveDir: here }, bundle: true, format: 'esm', minify: true, write: false, target: 'es2022', external: ['three', 'three/addons/*'], define: { __LOOK__: JSON.stringify(look) }, plugins: [swap], logLevel: 'error' });
  writeFileSync(out, readFileSync(join(root, 'src', 'index.template.html'), 'utf8').replace('/*BUNDLE*/', () => text.replace(/<\/script/gi, '<\\/script')));
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await buildMockup(resolve(process.argv[2]), Object.fromEntries(process.argv.slice(3).map((a) => a.split('='))));
