// The outlines: node docs/mockups/capital-look/outline.mjs <out.jpg> [ship ...]
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..', '..', '..');
const LABEL = { meridian: 'MERIDIAN, TODAY', bastion: 'BASTION, TODAY' };
const [out, ...names] = process.argv.slice(2), ships = names.length ? names : ['meridian', 'talon', 'lyre', 'bastion', 'anvil', 'axe'];
const made = await build({ entryPoints: [join(here, 'outline.js')], bundle: true, format: 'iife', write: false, logLevel: 'error', nodePaths: [join(root, 'node_modules')] });
const b = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
try {
  const p = await b.newPage(); p.on('pageerror', (e) => console.error(e.message));
  await p.setContent('<body></body>'); await p.addScriptTag({ content: made.outputFiles[0].text });
  const url = await p.evaluate(async ([ships, LABEL]) => {
    const V = [['side', 640, 330], ['front', 330, 330], ['quarter', 560, 330], ['top', 640, 330]], W = V.reduce((s, v) => s + v[1], 0), H = 366, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = W; c.height = H * ships.length; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    for (const [i, n] of ships.entries()) { let x = 0, tris; for (const [v, w, h] of V) { const o = window.outline(n, v, w, h); tris = o.tris; const im = new Image(); im.src = o.url; await im.decode(); g.drawImage(im, x, i * H + 36); x += w; } g.fillStyle = '#c33'; g.font = '600 26px Helvetica'; g.fillText(`${LABEL[n] ?? n.toUpperCase()}${tris ? `  ${tris}` : ''}`, 10, i * H + 28); }
    return c.toDataURL('image/jpeg', 0.9);
  }, [ships, LABEL]);
  writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
} finally { await b.close(); }
