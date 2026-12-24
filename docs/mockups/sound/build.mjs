// `node docs/mockups/sound/build.mjs`: bundles src/page.js, with the game's own src/audio/ for its "Now" buttons, into
// the one self-contained sound.html beside this file. Run it after changing anything under src/ here.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const { outputFiles } = await build({ entryPoints: [join(here, 'src', 'page.js')], bundle: true, format: 'iife', write: false, target: 'es2022', minify: true, legalComments: 'none', logLevel: 'error' });
const html = readFileSync(join(here, 'src', 'page.html'), 'utf8').replace('/*BUNDLE*/', () => outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
writeFileSync(join(here, 'sound.html'), html);
console.log(`sound.html ${(Buffer.byteLength(html) / 1024).toFixed(1)} KB`);
