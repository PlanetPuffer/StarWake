// The game with another Hive-ark in it, to look at and to measure: node docs/mockups/ark-look/build.mjs <out.html> [improved|parting]
// Three modules are swapped as it is bundled, nothing in src/ is touched: the ark's plan (plan.js), its look (look.js) and
// its parts (parts.js). The result is a whole game: `npm run shot`'s scenes, gpuframe and raids run on it as on any other.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../../..');
const SWAPS = { 'src/gen/hiveplan.js': 'plan.js', 'src/gen/hiveparts.js': 'parts.js', 'src/render/hiveark.js': 'look.js' };

export async function buildArk(out, state = 'plain') {
  const swap = {
    name: 'ark',
    setup(b) {
      b.onResolve({ filter: /hive(plan|parts|ark)\.js(\?today)?$/ }, ({ path, resolveDir }) => {
        const file = join(resolveDir, path.replace('?today', '')), to = SWAPS[file.slice(root.length + 1)];
        return { path: !to || path.endsWith('?today') ? file : join(here, to) };
      });
      b.onLoad({ filter: /src\/render\/capital\.js$/ }, ({ path }) => ({
        contents: readFileSync(path, 'utf8').replace('function solidPieces(spec, sides, colors) {', "function solidPieces(spec, sides, colors) {\n  if (spec.part.startsWith('ark')) return []; // drawn by its shape"),
      }));
    },
  };
  const result = await build({
    entryPoints: [join(root, 'src/main.js')], bundle: true, format: 'esm', minify: true, write: false, target: 'es2022',
    external: ['three', 'three/addons/*'], logLevel: 'error', plugins: [swap], define: { ARK_STATE: JSON.stringify(state) },
  });
  const bundle = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  writeFileSync(out, readFileSync(join(root, 'src/index.template.html'), 'utf8').replace('/*BUNDLE*/', () => bundle));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildArk(process.argv[2], process.argv[3]);
