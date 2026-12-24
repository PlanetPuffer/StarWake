// The bay panel's buttons, and the dock's cards, each stand in a place of their own and take a click: laid out in Chrome
// from the game's own panel and styles (a style of the HUD's once shared the name `card` with them, and piled every one
// up in one spot that no click reached). The bay panel as full as it gets (a battle, four wingmen and a downed pilot's pod, the other ships
// open): nothing on it meets another or is cut off, and every button can be reached. Skipped where there is no Chrome.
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

const job = (price, over = {}) => ({ price, note: '', disabled: false, ...over });
const row = (key, callsign, tier, state, act, more = {}) => ({ key, id: key, callsign, tier, hull: 0.46, state, act, ...more });
const MODEL = {
  wallet: 38560, timeLeft: 31,
  repair: job('1,280', { note: 'Mends 120 of 410' }),
  rearm: job('94', { note: 'of 1,120' }),
  strip: { enemies: 12, allies: 50, battle: { ours: { side: 'compact', hull: 1 }, theirs: { side: 'hegemony', hull: 0.57 } } },
  ships: ['Mattock', 'Nightjar', 'Interceptor', 'Wayfarer'].map((name) => ({ id: name.toLowerCase(), name, price: '1,246, short', disabled: false })),
  send: { ways: true, cover: true, orders: [
    { id: 'fighters', name: 'Fighters', price: '1,220, short', disabled: false },
    { id: 'elite', name: 'Elite', price: 'Already sent', disabled: false },
    { id: 'bombers', name: 'Bombers', price: 'At Lieutenant', disabled: false },
  ], pilots: ['NIGHTHERON', 'LARK'].map((name) => ({ who: name, name, tier: 'veteran', price: '2,340, short', disabled: false })) },
  mend: { best: 'control 1', jobs: ['Repair midship fire control', 'Repair midship shield'].map((name, i) => ({ id: `control ${1 - i}`, name, tier: '30 s', price: '2,190, short', note: 'If the enemy stops it, half comes back', disabled: false })) },
  home: {
    rows: [
      row(0, 'SPARROW', 'veteran', 'coming home', 'stay'),
      row(1, 'KINGFISHER', 'regular', 'fighting', 'call'),
      row(2, 'LARK', 'rookie', 'aboard', null, { seconds: 9 }),
      row(3, 'NIGHTHERON', 'elite', 'fighting', 'call'),
      row(4, 'KINGFISHER', 'veteran', 'pod adrift', 'fetch', { hull: 0, price: '1,190', disabled: false }),
    ],
    hurt: 2, fleet: { out: 18, repair: 12, aboard: 30 }, hurried: false, crews: { price: '1,190, short', done: false, disabled: false },
  },
};
/** Buttons on it with the other ships open: close, Repair, Rearm, Loadout, Change ship, four ships, three ways, three orders, a named pilot and the next, a repair and the next, All hurt, four rows' (one has none to show), Hurry and Launch. */
const BUTTONS = 26;
/** The Hive-ark's maw: one order, no ways and nobody to hire. */
const MAW = { ...MODEL, maw: true, mend: null, send: { ways: false, cover: false, pilots: [], orders: [{ id: 'regrow', name: 'Regrow Cankerjaw', price: '1,220, short', disabled: false }] } };
const MAW_BUTTONS = 17;

const meets = (a, b) => a.x < b.x + b.width - 0.5 && a.x + a.width > b.x + 0.5 && a.y < b.y + b.height - 0.5 && a.y + a.height > b.y + 0.5;
const apart = (boxes, at) => boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => assert.ok(!meets(a, b), `${a.name} is clear of ${b.name}: ${at}`)));

test('aboard, and in the dock, every button has its own place and takes a click, and nothing is cut off', { skip: !chrome && 'no Chrome here' }, async () => {
  const { outputFiles: [{ text }] } = await build({
    entryPoints: [fileURLToPath(new URL('../src/ui/bay.js', import.meta.url))], bundle: true, format: 'iife', globalName: 'Bay', write: false,
  });
  const browser = await chromium.launch({ executablePath: chrome, args: ['--headless=new'] });
  try {
    const page = await browser.newPage();
    await page.route('**/*', (route) => route.abort()); // no web fonts: nothing leaves this machine
    // The owner's screens and the usual ones, and the smallest the design fits without scrolling.
    // Then the smallest again in a wide font, for a computer without the game's own.
    for (const [width, height, font] of [[1024, 600], [1280, 700], [1280, 720], [1512, 982], [1728, 1117], [2560, 1440], [1024, 600, 'Verdana, "DejaVu Sans"']]) for (const [model, buttons] of [[MODEL, BUTTONS], [MAW, MAW_BUTTONS]]) {
      const at = `${width}x${height}${font ? ' in a wide font' : ''}${model.maw ? ', in the maw' : ''}`;
      await page.setViewportSize({ width, height });
      await page.setContent(template);
      if (font) await page.addStyleTag({ content: `:root { --font-display: ${font}, sans-serif !important; }` });
      await page.addScriptTag({ content: text });
      const { parts, cut, panel, scrolls, dock } = await page.evaluate((model) => {
        const box = (e) => {
          const { x, y, width: w, height: h } = e.getBoundingClientRect(), at = document.elementFromPoint(x + w / 2, y + h / 2);
          return { name: e.textContent.trim() || e.className, x, y, width: w, height: h, button: e.tagName === 'BUTTON', hit: at !== null && e.contains(at) };
        };
        const shown = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
        document.body.dataset.mode = 'aboard';
        const root = document.getElementById('landing-bay');
        const noop = () => {};
        const bay = Bay.createBay(root, { onRepair: noop, onRearm: noop, onLoadout: noop, onSwap: noop, onCall: noop, onStay: noop, onCallHurt: noop, onHurry: noop, onLaunch: noop, onRefused: noop });
        bay.open(model);
        root.querySelector('[data-act="ships"]').click();
        const body = root.querySelector('.bay-body');
        const scrolls = body.scrollHeight - body.clientHeight;
        // Every button, brought into view if the middle scrolls, takes a click.
        const reached = [...root.querySelectorAll('button')].filter(shown).map((e) => {
          e.scrollIntoView({ block: 'nearest' });
          const b = box(e);
          body.scrollTop = 0;
          return { name: b.name, hit: b.hit };
        });
        const parts = [...root.querySelectorAll('button, h2, h3, .bay-clock, .bay-strip, .bay-row b, .bay-bar, .bay-state, .bay-fleet, .bay-crew-line')].filter(shown).map(box);
        const cut = [...root.querySelectorAll('button, b, b span, b small, em, .bay-name, .bay-note, .bay-state, .bay-fleet, .bay-crew-line, .bay-strip, .bay-hull span, .dock-wallet, h2, h3')]
          .filter((e) => shown(e) && (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0)).map((e) => e.textContent);
        const panel = box(root.firstElementChild);
        const foot = box(root.querySelector('.dock-launch'));
        const grid = document.createElement('div');
        grid.className = 'dock-cards';
        grid.innerHTML = ['Beacon', 'Decoy', 'Flare'].map((name) => `<button class="card"><span class="card-name">${name}</span></button>`).join('');
        document.body.replaceChildren(grid);
        return { parts: { reached, all: parts, foot }, cut, panel, scrolls, dock: [...grid.children].map(box) };
      }, model);
      assert.equal(parts.reached.length, buttons, at);
      for (const b of parts.reached) assert.ok(b.hit, `${b.name} takes a click: ${at}`);
      assert.deepEqual(cut, [], `cut off: ${at}`);
      assert.ok(panel.x >= 0 && panel.y >= 0 && panel.x + panel.width <= width && panel.y + panel.height <= height, `the panel is in the window: ${at}`);
      assert.ok(parts.foot.hit, `Launch is always in view: ${at}`);
      assert.ok(scrolls <= 0, `nothing to scroll: ${at}`);
      apart(parts.all, at);
      apart(dock, at);
      for (const b of dock) assert.ok(b.hit, `${b.name} takes a click: ${at}`);
    }
  } finally {
    await browser.close();
  }
});
