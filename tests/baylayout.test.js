// The bay panel's buttons, and the dock's cards, each stand in a place of their own and take a click: laid out in Chrome
// from the game's own panel and styles (a style of the HUD's once shared the name `card` with them, and piled every one
// up in one spot that no click reached). Skipped where there is no Chrome.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { findChrome } from '../scripts/shot-lib.mjs';

const template = readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
let chrome = null;
try { chrome = findChrome(); } catch { /* none here: the test says so */ }

const MODEL = {
  wallet: 38560, timeLeft: 31,
  repair: { label: 'Repair · 120 cr', disabled: false },
  rearm: { label: 'Rearm · 60 cr', disabled: false },
  strip: { enemies: 12, allies: 50, battle: { ours: { side: 'compact', hull: 0.63 }, theirs: { side: 'hegemony', hull: 0.57 } } },
  ships: ['Mattock', 'Nightjar'].map((name) => ({ id: name.toLowerCase(), label: `Change to the ${name} · 246 cr`, disabled: false })),
};

const meets = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
const apart = (boxes, at) => boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => assert.ok(!meets(a, b), `${a.name} is clear of ${b.name}: ${at}`)));

test('aboard, and in the dock, every button has its own place and takes a click', { skip: !chrome && 'no Chrome here' }, async () => {
  const { outputFiles: [{ text }] } = await build({
    entryPoints: [fileURLToPath(new URL('../src/ui/bay.js', import.meta.url))], bundle: true, format: 'iife', globalName: 'Bay', write: false,
  });
  const browser = await chromium.launch({ executablePath: chrome, args: ['--headless=new'] });
  try {
    const page = await browser.newPage();
    await page.route('**/*', (route) => route.abort()); // no web fonts: nothing leaves this machine
    for (const [width, height] of [[1280, 720], [1512, 982], [2560, 1440]]) {
      const at = `${width}x${height}`;
      await page.setViewportSize({ width, height });
      await page.setContent(template);
      await page.addScriptTag({ content: text });
      const { bay, dock } = await page.evaluate((model) => {
        const box = (e) => {
          const { x, y, width: w, height: h } = e.getBoundingClientRect();
          return { name: e.textContent.trim() || e.className, x, y, width: w, height: h };
        };
        document.body.dataset.mode = 'aboard';
        const root = document.getElementById('landing-bay');
        const noop = () => {};
        Bay.createBay(root, { onRepair: noop, onRearm: noop, onLoadout: noop, onSwap: noop, onLaunch: noop }).open(model);
        const parts = [...root.querySelectorAll('button, .bay-clock, .bay-strip, .dock-note')].map((e) => {
          const b = box(e);
          return { ...b, button: e.tagName === 'BUTTON', hit: document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === e };
        });
        const grid = document.createElement('div');
        grid.className = 'dock-cards';
        grid.innerHTML = ['Beacon', 'Decoy', 'Flare'].map((name) => `<button class="card"><span class="card-name">${name}</span></button>`).join('');
        document.body.append(grid);
        return { bay: parts, dock: [...grid.children].map(box) };
      }, MODEL);
      assert.equal(bay.filter((b) => b.button).length, 7, 'close, Repair, Rearm, Loadout, two ships and Launch');
      apart(bay, at);
      for (const b of bay) if (b.button) assert.ok(b.hit, `${b.name} takes a click: ${at}`);
      apart(dock, at);
      if (process.env.BAY_SHOT) await page.screenshot({ path: `${process.env.BAY_SHOT}-${width}.png` });
    }
  } finally {
    await browser.close();
  }
});
