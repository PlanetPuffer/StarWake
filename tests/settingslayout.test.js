// The settings page laid out in Chrome from its own code and styles: from 720 tall up every row of every tab is in view
// without scrolling, in one card of one size; shorter, what lies past an edge is said by a fade there, and a row the keys
// reach is scrolled into view. Skipped where there is no Chrome.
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

const TABS = ['sound', 'graphics', 'controls'];
const wide = 'Verdana, "DejaVu Sans"'; // for a computer without the game's own

async function withPage(name, run) {
  const { outputFiles: [{ text }] } = await build({
    stdin: { contents: "export { createSettings } from './src/ui/settings.js';", resolveDir: fileURLToPath(new URL('..', import.meta.url)) },
    bundle: true, format: 'iife', globalName: 'Settings', write: false,
  });
  await onPage(name, async (page) => {
    await page.route('**/*', (route) => route.abort()); // no web fonts: nothing leaves this machine
    await run(page, async (width, height, font) => {
      await page.setViewportSize({ width, height });
      await page.setContent(template);
      if (font) await page.addStyleTag({ content: `:root { --font-display: ${font}, sans-serif !important; }` });
      await page.addScriptTag({ content: text });
      await page.evaluate(() => {
        for (const e of document.querySelectorAll('#screen > :not(#settings)')) e.hidden = true; // as the game has it (ui/screens.js)
        window.page = Settings.createSettings(document.getElementById('settings'), {});
        window.page.open();
      });
    });
  });
}

test('settings: from 720 tall up every row of every tab is in view, in a card of one size', { skip: !chrome && 'no Chrome here' }, async (t) => {
  await withPage(t.name, async (page, open) => {
    for (const [width, height, font] of [[1000, 720], [1280, 720], [1280, 720, wide], [1440, 900], [2560, 1440]]) {
      await open(width, height, font);
      const sizes = [];
      for (const tab of TABS) {
        await page.click(`#set-tab-${tab}`);
        const { over, out, card } = await page.evaluate(() => {
          const body = document.querySelector('.set-body'), box = body.getBoundingClientRect();
          const card = document.getElementById('settings').getBoundingClientRect();
          const rows = [...body.querySelectorAll('button, input, p')].filter((e) => e.getClientRects().length > 0);
          const out = rows.filter((e) => { const r = e.getBoundingClientRect(); return r.top < box.top - 0.5 || r.bottom > box.bottom + 0.5; }).map((e) => e.getAttribute('aria-label') ?? (e.id || e.textContent));
          return { over: body.scrollHeight - body.clientHeight, out, card: { x: card.x, y: card.y, width: card.width, height: card.height } };
        });
        const at = `${tab} at ${width}x${height}${font ? ' in a wide font' : ''}`;
        assert.deepEqual(out, [], `out of view: ${at}`);
        assert.ok(over <= 0, `nothing to scroll: ${at}, ${over} over`);
        assert.ok(card.y >= 0 && card.y + card.height <= height, `the card is in the window: ${at}`);
        sizes.push(card);
      }
      assert.deepEqual(sizes[1], sizes[0]);
      assert.deepEqual(sizes[2], sizes[0]);
    }
  });
});

test('settings: a short window fades the edge that hides more, and the keys bring a row into view', { skip: !chrome && 'no Chrome here' }, async (t) => {
  await withPage(t.name, async (page, open) => {
    const body = page.locator('.set-body');
    const edges = () => body.evaluate((b) => ({ above: b.classList.contains('more-above'), below: b.classList.contains('more-below'), mask: getComputedStyle(b).maskImage }));
    /** The focused control shows whole, clear of a fading edge. */
    const shows = () => page.evaluate(() => {
      const b = document.querySelector('.set-body'), box = b.getBoundingClientRect(), r = document.activeElement.getBoundingClientRect();
      const fade = (edge) => (b.classList.contains(edge) ? 24 : 0);
      return !b.contains(document.activeElement) || (r.top >= box.top + fade('more-above') - 0.5 && r.bottom <= box.bottom - fade('more-below') + 0.5);
    });
    for (const height of [640, 520]) {
      await open(1024, height);
      await page.waitForFunction(() => document.querySelector('.set-body').classList.contains('more-below'));
      assert.equal((await edges()).above, false);
      assert.match((await edges()).mask, /gradient/);
      for (const key of ['ArrowDown', 'Tab']) {
        await page.focus('#set-tab-sound');
        await body.evaluate((b) => { b.scrollTop = 0; });
        for (let i = 0; i < 24; i++) {
          await page.keyboard.press(key);
          await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
          assert.ok(await shows(), `${key}, press ${i + 1} at ${height} tall`);
        }
      }
    }
    await body.evaluate((b) => { b.scrollTop = b.scrollHeight; });
    await page.waitForFunction(() => !document.querySelector('.set-body').classList.contains('more-below'));
    assert.equal((await edges()).above, true);
    // A tab with nothing past its edges fades neither.
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.waitForFunction(() => !document.querySelector('.set-body').matches('.more-above, .more-below'));
    assert.equal((await edges()).mask, 'none');
  });
});
