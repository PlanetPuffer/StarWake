// The build map on a visit laid out in Chrome from the game's own screen and styles, at the owner's screens and the
// smallest, in the game's letters and wider ones: its top row and Take off are whole, apart and take a click.
// Skipped where there is no Chrome.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { onPage } from '../scripts/chrome.mjs';
import { findChrome } from '../scripts/shot-lib.mjs';

const template = readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
let chrome = null;
try { chrome = findChrome(); } catch { /* none here: the test says so */ }

const meets = (a, b) => a.x < b.x + b.width - 0.5 && a.x + a.width > b.x + 0.5 && a.y < b.y + b.height - 0.5 && a.y + a.height > b.y + 0.5;

test('the build map on a visit: its credits, its buttons and Take off are whole, apart and take a click', { skip: !chrome && 'no Chrome here' }, async (t) => {
  const { outputFiles: [{ text }] } = await build({
    stdin: { contents: "export { createBaseVisit } from './src/ui/basevisit.js'; export { startingProgress } from './src/sim/progress.js'; export { createSettingsButton } from './src/ui/settingsbutton.js';", resolveDir: fileURLToPath(new URL('..', import.meta.url)) },
    bundle: true, format: 'iife', globalName: 'Visit', write: false,
  });
  await onPage(t.name, async (page) => {
    await page.route('**/*', (route) => route.abort()); // no web fonts: nothing leaves this machine
    const wide = 'Verdana, "DejaVu Sans"'; // for a computer without the game's own
    for (const [width, height, font] of [[1024, 600], [1280, 720], [1512, 982], [2560, 1440], [1024, 600, wide], [1280, 720, wide]]) {
      const at = `${width}x${height}${font ? ' in a wide font' : ''}`;
      await page.setViewportSize({ width, height });
      await page.setContent(template);
      if (font) await page.addStyleTag({ content: `:root { --font-display: ${font}, sans-serif !important; }` });
      await page.addScriptTag({ content: text });
      const { parts, cut } = await page.evaluate(() => {
        document.body.dataset.mode = 'docked';
        const root = document.getElementById('visit'), noop = () => {};
        const progress = { ...Visit.startingProgress(1), credits: 1234567 };
        progress.base = { ...progress.base, walls: { 1: { level: 3 }, 2: { level: 3, broken: true } } };
        Visit.createBaseVisit(root, { onAct: noop, onRefused: noop, onLeave: noop }).show(progress, { missing: 88, points: 66, price: 12345, toFull: 23456 });
        Visit.createSettingsButton(document.getElementById('btn-corner'), noop).set(true); // sound off: its widest
        const parts = [...root.querySelectorAll('.bm-top > *, .bm-do.leave'), document.getElementById('btn-corner')].filter((e) => e.getClientRects().length > 0).map((e) => {
          const { x, y, width, height } = e.getBoundingClientRect(), on = document.elementFromPoint(x + width / 2, y + height / 2);
          return { name: e.textContent, x, y, width, height, hit: on !== null && e.contains(on) };
        });
        return { parts, cut: [...root.querySelectorAll('button')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.textContent) };
      });
      assert.equal(parts.length, 9, `${parts.map((p) => p.name)}: ${at}`); // its name, four figures, two buttons, Take off, Settings
      for (const p of parts) assert.ok(p.hit && p.x >= 0 && p.x + p.width <= width && p.y >= 0 && p.y + p.height <= height, `${p.name} is on screen and takes a click: ${at}`);
      parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => assert.ok(!meets(a, b), `${a.name} is clear of ${b.name}: ${at}`)));
      assert.deepEqual(cut, [], `cut off: ${at}`);
    }
  });
});
