// The flight deck fits its window (the HUD design §2): measured in Chrome, from the game's own deck, radar, cards and
// styles, at seven sizes with the fullest kit, with a wing out and without, under the longest radio line. Skipped
// where there is no Chrome.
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

const ENTRY = `
  export { createDeck } from './src/ui/deck.js';
  export { rosterCard } from './src/ui/hud.js';
  export { createRadar } from './src/ui/radar.js';
  export { createBlips } from './src/ui/radarmodel.js';
  export { createSecondary } from './src/sim/weapons.js';
  export { createModule } from './src/sim/modules.js';
  export { createAbility } from './src/sim/abilities.js';
  export { defaultBindings, rebind, setBindings } from './src/input/bindings.js';
`;
/** The three the design names, and four where the fullest deck reaches under the comms. */
const SIZES = [[1280, 720], [1728, 1117], [2560, 1440], [1280, 1024], [1600, 1200], [1920, 1440], [1120, 720]];
const LINE = 'HAWSER Keep your heading, Wayfarer, and count your missiles: the next pass takes your shield off and the one after takes the rest.';

const meets = (a, b) => a.x < b.x + b.w - 0.5 && a.x + a.w > b.x + 0.5 && a.y < b.y + b.h - 0.5 && a.y + a.h > b.y + 0.5;

test('the fullest deck is inside the window and clear of the left column and its own line, at seven sizes', { skip: !chrome && 'no Chrome here' }, async () => {
  const { outputFiles: [{ text }] } = await build({
    stdin: { contents: ENTRY, resolveDir: fileURLToPath(new URL('..', import.meta.url)) }, bundle: true, format: 'iife', globalName: 'Game', write: false,
  });
  const browser = await chromium.launch({ executablePath: chrome, args: ['--headless=new'] });
  try {
    const page = await browser.newPage();
    await page.route('**/*', (route) => route.abort()); // no web fonts: nothing leaves this machine
    for (const [width, height] of SIZES) for (const wing of [true, false]) {
      await page.setViewportSize({ width, height });
      await page.setContent(template);
      await page.addScriptTag({ content: text });
      const at = `${width}x${height}${wing ? ', a wing out' : ''}`;
      const got = await page.evaluate(({ wing, line }) => {
        document.body.dataset.mode = 'playing';
        const G = globalThis.Game, hud = document.getElementById('hud'), el = (cls, parent, words = '') => {
          const e = parent.appendChild(document.createElement('div'));
          e.className = cls;
          e.textContent = words;
          return e;
        };
        // The longest names a key can have, each in its cap.
        let keys = G.defaultBindings();
        for (const [action, code] of [['module1', 'Space'], ['useConsumable', 'PageDown'], ['secondary1', 'Numpad0']]) keys = G.rebind(keys, action, code).bindings ?? keys;
        G.setBindings(keys);
        const column = el('left-column', hud);
        G.createRadar(column).update(G.createBlips(), 0, 31, 'compact'); // its key at its fullest
        const log = el('log', column);
        el('log-news', log).append(el('news', log, 'HAWSER ARRIVES · THE NEMESIS OF THE ASTEROID BELT · VETERAN · SQUADRON OF 4'));
        el('log-voices', log).append(el('voice foe', log, line));
        if (wing) {
          const roster = el('roster', column);
          for (const callsign of ['KINGFISHER', 'NIGHTHERON']) {
            G.rosterCard(roster, { callsign, name: 'WILHELMINA STRAND', tag: 'VETERAN', chips: ['PLS', 'SWRM', 'RPD'].map((abbr) => ({ abbr, name: abbr, kind: 'primary' })) });
          }
        }
        const deck = G.createDeck(hud);
        const gun = (id, slot) => G.createSecondary(id, 3, slot);
        const player = {
          alive: true, selected: 0, acid: 1,
          secondaries: [gun('seeker', 0), gun('penetrator', 1), gun('siegemortar', 2), gun('mines', 3)],
          modules: [G.createModule('cloak', 3, 0), G.createModule('repair', 3, 1), G.createModule('overdrive', 3, 2)],
          ability: G.createAbility('mortarstrike', 3),
          consumables: ['repairkit', 'shieldcell', 'overcharge', 'scanner'].map((id) => ({ id, count: 9 })), pick: 0,
          primary: { id: 'beamcarbine', ramp: 0.5 }, dark: { stats: { wait: 3, time: 5, window: 2, cooldown: 9 }, active: 4, strike: 0, cooldown: 0, quiet: 0 }, dmg: { shield: 10, shieldMax: 100, hull: 999, hullMax: 9999, flesh: 0, fleshMax: 0 }, flight: { boost: 100 },
        };
        deck.update({ player, playerParams: { boostMax: 100 }, ship: { side: 'compact' } });
        el('kit-note', deck.kitNotes, 'OVERCHARGE CELL · 8 S');
        el('kit-note', deck.kitNotes, '+1 SCANNER PULSE · TO STOCK');
        deck.notice.classList.add('show');
        deck.notice.textContent = 'NO MOUSE LOCK HERE · STEER WITH THE CURSOR OFF-CENTRE';
        const box = (e) => {
          const { x, y, width: w, height: h } = e.getBoundingClientRect();
          return { name: `${e.className.baseVal ?? e.className} ${e.textContent.slice(0, 20)}`, x, y, w, h };
        };
        const all = (q) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length > 0);
        return {
          deck: box(document.querySelector('.deck')),
          parts: all('.deck .vital, .tile, .sup, .sup-next, .deck-pips').map(box),
          column: all('.left-column .news, .left-column .voice, .roster-card, .radar, .radar-legend').map(box),
          line: all('.deck-line > *, .kit-note').map(box),
          spilt: all('.tile-name, .deck .key, .tile-count, .vital b, .vital-label').filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.textContent),
        };
      }, { wing, line: LINE });
      assert.equal(got.parts.filter((p) => p.name.startsWith('tile')).length, 8, at);
      assert.ok(got.parts.some((p) => p.name.startsWith('vital dark')) && got.parts.some((p) => p.name.startsWith('vital warm')), `every row of the deck is up: ${at}`);
      if (width === 1280 && height === 720) assert.ok(got.column.some((c) => c.name.startsWith('radar-legend') && c.w > 0 && c.h > 0), 'the radar keeps its key');
      for (const p of [got.deck, ...got.parts, ...got.line]) assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= width + 0.5 && p.y + p.h <= height + 0.5, `${p.name} is inside the window: ${at}`);
      for (const c of got.column) for (const p of [got.deck, ...got.line]) assert.ok(!meets(c, { ...p, y: p.y - 4 }), `${c.name} is clear of ${p.name}: ${at} ${JSON.stringify([c, p])}`);
      for (const p of got.line) assert.ok(p.y + p.h <= got.deck.y + 0.5, `the line over the deck is clear of it: ${at} ${JSON.stringify([p, got.deck])}`);
      assert.deepEqual(got.spilt, [], `no word spills its box: ${at}`);
      const aboard = await page.evaluate(() => {
        document.body.dataset.mode = 'aboard';
        const box = (q) => { const { x, y, width: w, height: h } = document.querySelector(q).getBoundingClientRect(); return { x, y, w, h }; };
        return { deck: box('.deck'), tiles: document.querySelector('.deck .use').getClientRects().length };
      });
      assert.equal(aboard.tiles, 0, `no tiles aboard: ${at}`);
      assert.ok(aboard.deck.x + aboard.deck.w <= width - 464, `left of the bay panel: ${at} ${JSON.stringify(aboard.deck)}`);
      for (const c of got.column) assert.ok(!meets(c, aboard.deck), `${c.name} is clear of the deck aboard: ${at} ${JSON.stringify([c, aboard.deck])}`);
    }
    // Aboard at sizes where the comms and the bay panel leave less than the deck's width.
    for (const [width, height] of [[1100, 720], [1280, 1024]]) {
      await page.setViewportSize({ width, height });
      await page.setContent(template);
      await page.addScriptTag({ content: text });
      const got = await page.evaluate(() => {
        document.body.dataset.mode = 'aboard';
        const G = globalThis.Game, hud = document.getElementById('hud');
        const column = hud.appendChild(Object.assign(document.createElement('div'), { className: 'left-column' }));
        const log = column.appendChild(Object.assign(document.createElement('div'), { className: 'log' }));
        log.textContent = 'HAWSER ARRIVES · VETERAN · SQUADRON OF FOUR';
        G.createDeck(hud);
        const box = (e) => { const { x, width: w } = e.getBoundingClientRect(); return { left: x, right: x + w }; };
        return { log: box(log), deck: box(document.querySelector('.deck')), vitals: [...document.querySelectorAll('.vital b, .vital-bar')].filter((e) => e.getClientRects().length).map(box) };
      });
      const at = `aboard ${width}x${height} ${JSON.stringify(got.deck)}`;
      assert.ok(got.deck.left >= got.log.right && got.deck.right <= width - 464, `between the comms and the panel: ${at}`);
      for (const v of got.vitals) assert.ok(v.right <= got.deck.right + 0.5 && v.right > v.left, `a bar or its number inside the deck: ${at}`);
    }
  } finally {
    await browser.close();
  }
});
