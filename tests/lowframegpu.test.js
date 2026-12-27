// The renderer at Low quality in a real browser: the canvas follows the display's density as the window moves from one screen
// to another, and its copy shades and sharpens without complaint. Software GL; skipped where there is no Chrome.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../scripts/shot-lib.mjs';

let chrome = null;
try { chrome = findChrome(); } catch { /* none here: the test says so */ }

// The screen's density is played: headless Chrome tells of a change only as it happens to draw.
const PAGE = `
import { createRenderer } from './src/render/renderer.js';
let density = 2, asked = null;
Object.defineProperty(window, 'devicePixelRatio', { get: () => density });
window.matchMedia = (query) => ({ addEventListener: (type, heard) => { asked = { query, heard }; } });
const canvas = document.body.appendChild(document.createElement('canvas'));
const gfx = createRenderer(canvas, { quality: 'low' });
gfx.setSpare(true);
/** On to a screen of \`to\` (none: stay): what was asked about the one left, the canvas's pixels to a point, and the GPU's complaint. */
window.on = (to) => {
  const { query, heard } = asked;
  if (to) { density = to; heard(); }
  gfx.render();
  return [query, canvas.width / window.innerWidth, gfx.renderer.getContext().getError()];
};
`;

test('Low draws 1.4 pixels to a point of a dense screen and 1 of a plain one, as the window moves between them with its size unchanged', { skip: !chrome && 'no Chrome here' }, async () => {
  const { outputFiles: [{ text }] } = await build({ stdin: { contents: PAGE, resolveDir: fileURLToPath(new URL('..', import.meta.url)) }, bundle: true, format: 'iife', write: false, logLevel: 'error' });
  const browser = await chromium.launch({ executablePath: chrome, args: chromeArgs({ gpu: false }) });
  try {
    const page = await browser.newPage({ viewport: { width: 500, height: 300 } }), errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 600)); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setContent('<!DOCTYPE html><html><body></body></html>');
    await page.addScriptTag({ content: text });
    const on = (to) => page.evaluate((to) => window.on(to), to);
    assert.deepEqual(await on(0), ['(resolution: 2dppx)', 1.4, 0]);
    assert.deepEqual(await on(1), ['(resolution: 2dppx)', 1, 0]);
    assert.deepEqual(await on(1.5), ['(resolution: 1dppx)', 1.4, 0]);
    assert.deepEqual(await on(2), ['(resolution: 1.5dppx)', 1.4, 0]);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
