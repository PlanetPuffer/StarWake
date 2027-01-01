// The hangar's Capital tab laid out in Chrome from the game's own dock and styles (the capital tab's design, §8), at the
// owner's screens, the smallest and phones, all of it broken and then improved: its names, its line and its buttons each have a place of their own, are
// not cut off and take a click, the ship has room, and its names lie round it on a screen and under it on a phone.
// Skipped where there is no Chrome.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { onPage } from '../scripts/chrome.mjs';
import { findChrome } from '../scripts/shot-lib.mjs';
import { SHIP_PARTS } from '../src/sim/capitalparts.js';
import { OWN_UPGRADES } from '../src/sim/capitalstate.js';

const template = readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
let chrome = null;
try { chrome = findChrome(); } catch { /* none here: the test says so */ }

const meets = (a, b) => a.x < b.x + b.width - 0.5 && a.x + a.width > b.x + 0.5 && a.y < b.y + b.height - 0.5 && a.y + a.height > b.y + 0.5;

test('the Capital tab: every name and button has its own place, is whole and takes a click, and the ship has room', { skip: !chrome && 'no Chrome here' }, async (t) => {
  const { outputFiles: [{ text }] } = await build({
    stdin: { contents: "export { createDock } from './src/ui/dock.js'; export { mergeLoadouts, startingProgress } from './src/sim/progress.js'; export { TUNING_DEFAULTS } from './src/sim/tuning.js'; export { createSettingsButton } from './src/ui/settingsbutton.js';", resolveDir: fileURLToPath(new URL('..', import.meta.url)) },
    bundle: true, format: 'iife', globalName: 'Dock', write: false,
  });
  await onPage(t.name, async (page) => {
    await page.route('**/*', (route) => route.abort()); // no web fonts: nothing leaves this machine
    const wide = 'Verdana, "DejaVu Sans"'; // for a computer without the game's own
    for (const [width, height, font] of [[1000, 640], [1024, 600], [1280, 720], [1512, 982], [2560, 1440], [1024, 600, wide], [844, 390], [844, 390, wide], [820, 1180], [600, 960], [390, 844], [390, 844, wide], [360, 640], [360, 640, wide]]) for (const [side, improved] of [['compact'], ['hegemony'], ['compact', true], ['hegemony', true], ['bloom'], ['bloom', true], [null]]) {
      const at = `${side ?? 'no side'}${improved ? ', improved,' : ''} at ${width}x${height}${font ? ' in a wide font' : ''}`;
      await page.setViewportSize({ width, height });
      await page.setContent(template);
      if (font) await page.addStyleTag({ content: `:root { --font-display: ${font}, sans-serif !important; }` });
      await page.addScriptTag({ content: text });
      const { parts, cut, tabs, corner, room, box, body } = await page.evaluate(([side, improved, ids]) => {
        HTMLCanvasElement.prototype.getContext = () => null; // no picture: the layout alone
        document.body.dataset.mode = 'hangar';
        const root = document.getElementById('dock'), noop = () => {};
        const dock = Dock.createDock(root, { tuning: Dock.TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop });
        const progress = { ...Dock.startingProgress(1), side, credits: 100, capitals: side ? { [side]: improved ? { broken: [], levels: Object.fromEntries(ids.map((id) => [id, 1])) } : { broken: ids } } : {} };
        dock.open({ progress, loadouts: Dock.mergeLoadouts(null, null, progress), midRun: false, tab: 'capital' });
        root.querySelector(`.cap-part.${{ bloom: 'gut' }[side] ?? (improved ? 'bays' : 'defences')}`)?.click(); // the longest line
        const of = (e) => { const { x, y, width, height } = e.getBoundingClientRect(); return { x, y, width, height }; };
        const all = [...root.querySelectorAll('.cap-title, .cap-part, .cap-told h4, .cap-told p, .cap-own h4, .cap-up strong, .cap-up p, .cap button.cap-buy, .cap-none p, .cap-none button')].filter((e) => e.getClientRects().length > 0);
        const parts = all.map((e) => {
          const place = of(e);
          e.scrollIntoView({ block: 'nearest' });
          const r = e.getBoundingClientRect(), on = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          root.querySelector('.dock-body').scrollTop = 0;
          return { name: e.textContent, ...place, hit: e.tagName !== 'BUTTON' || (on !== null && e.contains(on)) };
        });
        const cut = [...root.querySelectorAll('.cap button, .cap h3, .cap h4, .cap p, .cap strong, .dock-tab')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.textContent);
        // Each tab once its row has scrolled to it (a phone, in a wide font): what of it shows, and whether that takes a click.
        const tabs = [...root.querySelectorAll('.dock-tab')].map((e) => {
          e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          const row = of(e.parentElement), { x, y, width, height } = of(e), left = Math.max(x, row.x), right = Math.min(x + width, row.x + row.width);
          const on = document.elementFromPoint((left + right) / 2, y + height / 2);
          return { name: e.textContent, x: left, y, width: right - left, height, whole: right - left >= width - 1, hit: on !== null && e.contains(on) };
        });
        Dock.createSettingsButton(document.getElementById('btn-corner'), noop).set(true); // sound off: its widest
        const corner = of(document.getElementById('btn-corner'));
        const stage = root.querySelector('.cap-stage'), panel = root.querySelector('.dock-body');
        return { parts, cut, tabs, corner, room: stage && of(stage), box: of(root.querySelector('.dock-box')), body: { wide: panel.scrollWidth - panel.clientWidth, tall: panel.scrollHeight - panel.clientHeight } };
      }, [side, improved, SHIP_PARTS[side] ?? []]);
      const each = SHIP_PARTS[side]?.length ?? 0;
      const ownRow = 3 * (OWN_UPGRADES[side]?.length ?? 0) + (width > 820 ? 1 : 0); // a name, a line and a button each, under their heading
      assert.equal(parts.length, side ? each + (width > 820 ? 5 : 4) - (improved ? 1 : 0) + ownRow : 2, at); // a whole ship has no Fix all
      for (const p of parts) {
        assert.ok(p.hit, `${p.name} takes a click: ${at}`);
        assert.ok(p.x >= box.x && p.x + p.width <= box.x + box.width + 0.5, `${p.name} is in the dock: ${at}`);
      }
      parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => assert.ok(!meets(a, b), `${a.name} is clear of ${b.name}: ${at}`)));
      assert.deepEqual(cut, [], `cut off: ${at}`);
      assert.ok(box.x >= 0 && box.x + box.width <= width, `the dock is in the window: ${at}`);
      if ((!font || width > 640) && width < 1180) {
        for (const t of tabs) assert.ok(t.whole && t.hit && !meets(t, corner), `${t.name} is whole, clear of the Settings button and takes a click: ${at}`);
      }
      if (width >= 1000) {
        assert.ok(corner.x >= box.x && corner.x + corner.width <= box.x + box.width && corner.y >= box.y, `the Settings button is inside the frame, not across its corner: ${at}`);
      }
      assert.ok(body.wide <= 0, `it never scrolls sideways: ${at}`);
      if (height >= (width > 820 ? 600 : 700)) assert.ok(body.tall <= 0, `nothing to scroll: ${at}, ${body.tall} over`);
      if (!side) continue;
      assert.ok(room.width >= 340 && room.height >= 188, `the ship has room: ${at}, ${room.width}x${room.height}`);
      const names = parts.filter((p) => /(Broken|Improved once|Grown once|Fully grown|Whole)$/.test(p.name));
      assert.equal(names.length, each, at);
      for (const n of names) assert.equal(meets(n, room), width > 820, `${n.name}: ${at}`);
    }
  }, { seconds: 240 }); // (twice the whole file's time on GitHub)
});
