// node scripts/mapshapes.mjs [name ...]: traces the game's own ships (mapshapes-page.js) in headless Chrome, on the GPU, into
// src/ui/mapshapes.js, the war map's flat shapes; with names, those alone, the rest kept. Run it after a boss, a capital, a ship
// you fly or a raider is added or redrawn. `--views <out.html> [name ...]` writes each from every view to choose from instead.
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from './shot-lib.mjs';

const here = dirname(fileURLToPath(import.meta.url)), file = join(here, '../src/ui/mapshapes.js');
const args = process.argv.slice(2), views = args[0] === '--views' ? args.splice(0, 2)[1] : null;
const { outputFiles: [{ text }] } = await build({ entryPoints: [join(here, 'mapshapes-page.js')], bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error' });
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
try {
  const page = await browser.newPage();
  page.on('console', (m) => console.log(m.text().slice(0, 300)));
  page.on('pageerror', (e) => console.log(String(e.stack).slice(0, 600)));
  await page.setContent('<body></body>');
  await page.addScriptTag({ content: text });
  const names = args.length ? args : await page.evaluate(() => window.names());
  const one = async (name, view) => { try { return await page.evaluate(([n, v]) => window.trace(n, v), [name, view]); } catch (e) { console.log(name, String(e).slice(0, 300)); return null; } };
  if (views) {
    let html = '<body style="margin:0;background:#2b1e20;color:#fff;font:14px sans-serif;display:grid;grid-template-columns:repeat(4,240px);gap:6px">';
    for (const name of names) for (const view of ['side', 'above', 'quarter', 'front']) {
      const s = await one(name, view);
      html += `<div>${name} ${view}<br>${s ? `<svg width="190" height="170" viewBox="0 0 100 ${s.h}"><path d="${s.body}" fill="#b87a62" fill-rule="evenodd"/><path d="${s.lit}" fill="#f3c1a9" fill-rule="evenodd"/></svg>` : 'none'}</div>`;
    }
    writeFileSync(views, html);
  } else {
    const shapes = existsSync(file) && args.length ? { ...(await import(pathToFileURL(file))).SHAPES } : {};
    const failed = [];
    for (const name of names) { const s = await one(name); if (s) shapes[name] = s; else failed.push(name); }
    if (failed.length) throw new Error(`nothing written: no shape for ${failed.join(', ')}`);
    writeFileSync(file, `// Traced by scripts/mapshapes.mjs from the game's own models: never edit by hand. The war map's ships (warmap.js), each 100 wide and \`h\` high, its bow to the right.\nexport const SHAPES = {\n${Object.entries(shapes).map(([n, s]) => `  '${n}': ${JSON.stringify(s)},`).join('\n')}\n};\n`);
    console.log(Object.entries(shapes).map(([n, s]) => `${n} ${((s.body.length + s.lit.length) / 1024).toFixed(1)}k`).join(', '));
  }
} finally { await browser.close(); }
