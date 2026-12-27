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
import * as THREE from 'three';
import { createLowFrame } from './src/render/lowframe.js';
import { createRenderer } from './src/render/renderer.js';
let density = 2, asked = null;
Object.defineProperty(window, 'devicePixelRatio', { get: () => density });
window.matchMedia = (query) => ({ addEventListener: (type, heard) => { asked = { query, heard }; } });
let resizes = 0;
window.addEventListener('resize', () => resizes++); // what redraws a picture standing still
const canvas = document.body.appendChild(document.createElement('canvas'));
const gfx = createRenderer(canvas, { quality: 'low' });
gfx.setSpare(true);
/** On to a screen of \`to\` (none: stay): what was asked about the one left, the canvas's pixels to a point, and the GPU's complaint. */
window.on = (to) => {
  const { query, heard } = asked;
  if (to) { density = to; heard(); }
  gfx.render();
  return [query, canvas.width / window.innerWidth, resizes, gfx.renderer.getContext().getError()];
};
window.copied = () => {
  const SIZE = 256, renderer = new THREE.WebGLRenderer(), gl = renderer.getContext(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
  renderer.setSize(SIZE, SIZE);
  const bars = new THREE.Scene().add(...Array.from({ length: 64 }, (_, i) => {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.0315, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(i % 2 ? 0.3 : 0.1) }));
    bar.position.set(-1 + (i + 0.31) / 32, 0, -1); // edges a quarter into a pixel: one half one grey and half the other is left as it is
    return bar;
  }));
  return [1.4, 2].map((shown) => {
    const frame = createLowFrame(), pixels = new Uint8Array(SIZE * 4);
    frame.setSize(SIZE, SIZE, 1.4, shown);
    frame.render(renderer, bars, camera);
    gl.readPixels(0, SIZE / 2, SIZE, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return Array.from({ length: 216 }, (_, x) => pixels[(x + 20) * 4]);
  });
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
    assert.deepEqual(await on(0), ['(resolution: 2dppx)', 1.4, 0, 0]);
    assert.deepEqual(await on(1), ['(resolution: 2dppx)', 1, 1, 0]);
    assert.deepEqual(await on(1.5), ['(resolution: 1dppx)', 1.4, 2, 0]);
    assert.deepEqual(await on(2), ['(resolution: 1.5dppx)', 1.4, 3, 0]);
    // The copy itself: bars of two greys, their edges soft, drawn at 1.4 of a display's 2 and of a display of 1.4.
    const [soft, sharp] = await page.evaluate(() => window.copied());
    const steps = (row) => row.reduce((sum, v, i) => sum + (i ? (v - row[i - 1]) ** 2 : 0), 0);
    assert.ok(steps(sharp) > 1.02 * steps(soft), `no crisper: ${steps(sharp)}, ${steps(soft)} unsharpened`);
    assert.ok(Math.max(...sharp) <= Math.max(...soft) + 1 && Math.min(...sharp) >= Math.min(...soft) - 1, 'no rims');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
