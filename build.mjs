// Bundles src/main.js into the single module script of src/index.template.html
// and writes dist/starwake.html, with the packs of recorded music beside it in dist/music/. Three.js stays external (import map → CDN).
import { build } from 'esbuild';
import { cpSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { baker } from './scripts/baker.mjs';

const root = dirname(fileURLToPath(import.meta.url));

const result = await build({
  entryPoints: [join(root, 'src', 'main.js')],
  bundle: true,
  format: 'esm',
  minify: true,
  write: false,
  target: 'es2022',
  external: ['three', 'three/addons/*'],
  define: await baker(),
  logLevel: 'error',
});

const bundle = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const template = readFileSync(join(root, 'src', 'index.template.html'), 'utf8');
if (!template.includes('/*BUNDLE*/')) throw new Error('template is missing the /*BUNDLE*/ placeholder');
const html = template.replace('/*BUNDLE*/', () => bundle);

mkdirSync(join(root, 'dist'), { recursive: true });
rmSync(join(root, 'dist', 'music'), { recursive: true, force: true });
cpSync(join(root, 'music'), join(root, 'dist', 'music'), { recursive: true });
writeFileSync(join(root, 'dist', 'starwake.html'), html);
console.log(`dist/starwake.html ${(Buffer.byteLength(html) / 1024).toFixed(1)} KB`);
