// The outlines: node docs/mockups/ironmaw-look/outline.mjs <out.jpg>
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..', '..', '..');
const made = await build({ entryPoints: [join(here, 'outline.js')], bundle: true, format: 'iife', write: false, logLevel: 'error', nodePaths: [join(root, 'node_modules')] });
const b = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
try {
  const p = await b.newPage(); p.on('pageerror', (e) => console.error(e.message));
  await p.setContent('<body></body>'); await p.addScriptTag({ content: made.outputFiles[0].text });
  const url = await p.evaluate(async () => {
    const ROWS = [['Today', 'today', 0], ['Dreadnought', 'dread', 0], ['1 shut', 'v1', 0], ['1 open', 'v1', 1], ['2 shut', 'v2', 0], ['2 open', 'v2', 1], ['3 shut', 'v3', 0], ['3 open', 'v3', 1]];
    const VIEWS = [['side', 500], ['front', 250], ['top', 500], ['quarter', 400]], H = 190, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = VIEWS.reduce((s, v) => s + v[1], 0); c.height = H * ROWS.length; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    for (const [i, [label, name, open]] of ROWS.entries()) {
      let x = 0;
      for (const [view, w] of VIEWS) { const im = new Image(); im.src = window.outline(name, open, view, w, H, 19); await im.decode(); g.drawImage(im, x, i * H); x += w; }
      g.fillStyle = '#c33'; g.font = '600 18px Helvetica'; g.fillText(label, 6, i * H + 20);
    }
    return c.toDataURL('image/jpeg', 0.9);
  });
  writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64'));
} finally { await b.close(); }
