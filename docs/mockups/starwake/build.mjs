// Bundles the Starwake's design page into one file that asks for nothing: node docs/mockups/starwake/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const here = (name) => new URL(name, import.meta.url);
const { outputFiles } = await build({ entryPoints: [here('starwake.js').pathname.replaceAll('%20', ' ')], bundle: true, minify: true, write: false, format: 'iife', legalComments: 'none' });
const script = outputFiles[0].text.replaceAll('</script', '<\\/script');
writeFileSync(here('starwake.html'), readFileSync(here('page.html'), 'utf8').replace('/*SCRIPT*/', () => script));
