// Bundles the ships' design page into one file that asks for nothing: node docs/mockups/ship-looks/build.mjs [out.html]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = (name) => fileURLToPath(new URL(name, import.meta.url));

/** The page, written to `out`. */
export async function buildPage(out) {
  const { outputFiles } = await build({ entryPoints: [here('look.js')], bundle: true, minify: true, write: false, format: 'iife', legalComments: 'none' });
  const script = outputFiles[0].text.replaceAll('</script', '<\\/script');
  writeFileSync(out, readFileSync(here('page.html'), 'utf8').replace('/*SCRIPT*/', () => script));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await buildPage(process.argv[2] ?? here('ship-looks.html'));
