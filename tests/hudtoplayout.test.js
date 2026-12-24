// The top and the left of the HUD fit (the HUD design, build step 3): the game's own HUD in Chrome with the longest words
// each part can say, a wing and a rival flight out, at the three sizes the design names, four of other shapes and two phones lying down: the goal,
// the bars at the top, the score, both rosters, the comms, the radar, the card and the deck are inside the window and
// clear of one another. With reduced motion nothing in it moves by itself. Skipped where there is no Chrome.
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
  export { createHud, kitChips, rosterCard } from './src/ui/hud.js';
  export { createSecondary } from './src/sim/weapons.js';
  export { createModule } from './src/sim/modules.js';
  export { createAbility } from './src/sim/abilities.js';
  export { battleSector, fly, launched } from './tests/battlekit.js';
  export { PerspectiveCamera } from 'three';
`;
/** What the kits import of node's, which the page has not: never called there. */
const noNode = { name: 'no-node', setup: (b) => {
  b.onResolve({ filter: /^node:/ }, ({ path }) => ({ path, namespace: 'no-node' }));
  b.onLoad({ filter: /.*/, namespace: 'no-node' }, () => ({ contents: 'export default () => {};' }));
} };

/**
 * In the page: the HUD over a battle a minute in, with the fullest deck; `say(top)` then puts the longest words in, `top`
 * at the top centre, and `fit()` is what a frame does next: the comms give up what no longer fits.
 */
function stage() {
  const G = globalThis.Game, root = document.getElementById('hud'), $ = (q) => root.querySelector(q);
  document.body.dataset.mode = 'playing';
  const hud = G.createHud(root), sim = G.launched(G.battleSector()), p = sim.player;
  G.fly(sim, 45);
  p.alive = true;
  sim.combo = 8;
  sim.comboTimer = 2;
  sim.score = 1234567;
  p.secondaries = ['seeker', 'penetrator', 'siegemortar', 'mines'].map((id, i) => G.createSecondary(id, 3, i));
  p.modules = ['cloak', 'repair', 'overdrive'].map((id, i) => G.createModule(id, 3, i));
  p.ability = G.createAbility('mortarstrike', 3);
  p.consumables = ['repairkit', 'shieldcell', 'overcharge', 'scanner'].map((id) => ({ id, count: 9 }));
  const camera = new G.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 1e6);
  camera.position.copy(p.flight.position);
  camera.updateMatrixWorld(true);
  const view = { poseOf: (x) => ({ position: x.flight.position, quaternion: x.flight.quaternion }) };
  hud.show({
    centre: { head: 'LEVIATHAN CHARGING', over: 'SECTOR 12 · ASTEROID BELT', under: '“Two ships I have lost to you, and I have never once heard your voice.”', style: 'danger', seconds: 99, weight: 1 },
    news: [{ key: 'n1', text: 'HAWSER ARRIVES · VETERAN · SQUADRON OF 4', tone: 'bad' }, { key: 'n2', text: 'BREAKERS INBOUND', tone: 'bad' }],
  });
  hud.show({ voice: { name: 'HAWSER', text: 'Keep your heading, Wayfarer, and count your missiles: the next pass takes your shield off.', foe: true, css: '#d99', shape: 'nabla', talk: null, weight: 1 } });
  hud.update(sim, view, camera, 60, 0, { locked: true, lockPending: false, lockFailed: false, lockWorked: true, cursor: { x: 0, y: 0 }, steerArmed: true }, { lock: null, incoming: [] });
  globalThis.fit = () => hud.fit();
  const text = (q, words) => { $(q).textContent = words; };
  const show = (q, on) => { $(q).hidden = !on; };
  const chips = ['PULS', 'SWRM', 'FLAK', 'BULW'].map((abbr) => ({ abbr, name: abbr, kind: 'primary' }));
  const cards = (q, rows) => { show(q, true); $(q).replaceChildren(); for (const r of rows) {
    const ui = G.rosterCard($(q), { kit: 'x', chips, ...r });
    ui.left.textContent = r.left ?? '';
    ui.line.classList.toggle('going', 'left' in r);
  } };
  text('.status-sector', 'SECTOR 108 · STAR CORONA');
  const goals = {
    battle: 'FORE WORKS · KNOCK OUT ITS FIRE CONTROL · 0 OF 2', duel: 'BREAK THEIR SQUADRON · 5 LEFT', boss: 'INTERCEPT · 2:30 · CHARGING ITS JUMP · COURIER 100%', none: 'OBJECTIVE UNFINISHED · CLIMB TO LEAVE ANYWAY',
  };
  globalThis.say = (top) => {
    text('.status-phase', goals[top]);
    show('.status-steps', top === 'battle');
    root.querySelectorAll('.status-step').forEach((e, i) => { e.hidden = false; e.textContent = ['✓ BATTERIES', 'FIRE CONTROL', 'HANGARS'][i]; e.dataset.state = ['done', 'now', 'next'][i]; });
    text('.status-twist', top === 'none' ? 'BOUNTY · KESTREL VANE' : '');
    text('.status-calls', top === 'none' ? 'RELAY ACTIVE · REINFORCEMENTS' : '');
    text('.status-bay', top === 'battle' ? 'BAY 2 · TOO FAST TO LAND · 140 / 90' : '');
    const bars = top === 'battle' || top === 'duel';
    show('.battle', bars);
    $('.battle').classList.toggle('duel', top === 'duel');
    show('.boss', top === 'boss');
    if (top === 'boss') { text('.boss-name', 'DREADNOUGHT'); text('.boss-note', 'LAUNCH BAYS SURGING'); show('.boss-tag', true); text('.boss-tag', 'ARMORED · FRENZIED · SEALED 12'); }
    for (const [side, name, squad] of [['ours', 'COMPACT MERIDIAN CARRIER', ['WREN', 'KITE', 'SABLE', 'TALLOW', 'NIGHTHERON']], ['theirs', 'HEGEMONY MERIDIAN CARRIER', ['KITE', 'NAIL', 'TEAL']]]) {
      const q = `.battle-side.${side}`;
      text(`${q} .battle-name`, top === 'duel' ? 'YOUR SQUADRON' : name);
      text(`${q} .battle-state`, top === 'duel' ? '5 LEFT · NEAR BREAKING' : 'BREAKING UP');
      text(`${q} .battle-broadside`, top === 'battle' && side === 'theirs' ? 'BROADSIDE ×1.03' : '');
      text(`${q} .battle-repair`, top === 'battle' && side === 'ours' ? 'REPAIR · FORE SHIELD GENERATOR 30 S' : '');
      $(`${q} .duel-who`).replaceChildren(...squad.map((n) => Object.assign(document.createElement('span'), { className: 'duel-pilot in', textContent: n })));
    }
    cards('.left-column .roster', [{ callsign: 'KINGFISHER', name: 'WILHELMINA STRAND', tag: 'VETERAN', left: 'GUARDING YOU' }, { callsign: 'NIGHTHERON', name: 'A B', tag: 'VETERAN' }, { callsign: 'TEAL', tag: null, chips: [] }]);
    cards('.foes', ['POINT-DEFENCE TURRET', 'UNDERTOW ★', 'BELLOWS', 'SPANNER', 'NAIL'].slice(0, innerHeight > 560 ? 5 : 3).map((name) => ({ name, tag: 'VETERAN' })));
    $('.low-flight').hidden = false;
  };
  globalThis.frame = () => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
}

/** In the page: the panels up, what of their words does not fit its box, and the size of each. */
function measure() {
  const box = (e) => { const { x, y, width: w, height: h } = e.getBoundingClientRect(); return { name: `${e.className.baseVal ?? e.className}`, x, y, w, h }; };
  const up = (q) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length > 0 && e.getBoundingClientRect().width > 0);
  return {
    panels: up('.status, .battle, .boss, .points, .low-flight, .foes, .left-column .roster, .radar, .radar-legend, .log, .flight-card, .deck').map(box),
    spilt: up('.status > *, .battle-head, .boss-head, .battle-broadside, .battle-repair, .roster-kit, .roster-tag, .roster-left, .roster-top').filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => `${e.className} ${e.textContent}`),
    tracks: up('.battle-track').map((e) => e.getBoundingClientRect().y),
    small: up('.top *, .left-column *, .flight-card *').filter((e) => !e.closest('.radar-legend') || e.closest('svg').getBoundingClientRect().width > 0).filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).map((e) => [e.className.baseVal ?? e.className, parseFloat(getComputedStyle(e).fontSize) * (e.closest('.radar-legend') ? e.closest('svg').getBoundingClientRect().width / 84 : 1)]),
  };
}

const meets = (a, b) => a.x < b.x + b.w - 0.5 && a.x + a.w > b.x + 0.5 && a.y < b.y + b.h - 0.5 && a.y + a.h > b.y + 0.5;

test('the top and the left of the HUD are inside the window and clear of one another and of the deck', { skip: !chrome && 'no Chrome here' }, async (t) => {
  const { outputFiles: [{ text }] } = await build({
    stdin: { contents: ENTRY, resolveDir: fileURLToPath(new URL('..', import.meta.url)) }, bundle: true, format: 'iife', globalName: 'Game', write: false, plugins: [noNode],
  });
  const browser = await chromium.launch({ executablePath: chrome, args: ['--headless=new'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (route) => route.abort()); // no web fonts: nothing leaves this machine
    for (const [width, height] of [[1280, 720], [1728, 1117], [2560, 1440], [1512, 982], [1280, 1024], [1600, 1200], [1200, 1600], [844, 390], [812, 375]]) {
      await page.setViewportSize({ width, height });
      const lying = height <= 500; // a phone lying down: the comms give up lines there
      await page.setContent(template);
      await page.addScriptTag({ content: text });
      await page.evaluate(stage);
      for (const top of ['battle', 'duel', 'boss', 'none']) await t.test(`${width}x${height}, ${top}`, async () => {
        await page.evaluate((k) => { globalThis.say(k); return globalThis.frame(); }, top);
        if (lying) await page.evaluate(() => { globalThis.fit(); return globalThis.frame(); });
        const { panels, spilt, small, tracks } = await page.evaluate(measure);
        assert.ok(panels.length >= (top === 'none' ? 9 : 10), `all there: ${panels.map((p) => p.name)}`);
        for (const p of panels) assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= width + 0.5 && p.y + p.h <= height + 0.5, `${p.name} is inside the window: ${JSON.stringify(p)}`);
        panels.forEach((a, i) => { for (const b of panels.slice(i + 1)) assert.ok(!meets(a, b), `${a.name} is clear of ${b.name}: ${JSON.stringify([a, b])}`); });
        assert.deepEqual(spilt, [], `no word spills its box: ${JSON.stringify(spilt)}`);
        assert.ok(tracks.length === 0 || Math.abs(tracks[0] - tracks[1]) < 0.5, `the two bars are level: ${tracks}`);
        const lines = await page.evaluate(() => document.querySelectorAll('.log .news, .log .voice').length);
        assert.equal(lines, !lying ? 3 : width >= 844 ? 2 : 1, 'the comms keep their lines'); // lying down, news goes first
        for (const [name, px] of small) assert.ok(px >= 8.99, `${name} is ${px} px`);
      });
    }
    await t.test('the score gives its corner to the sound button wherever that shows', async () => {
      const both = await page.evaluate(() => ['playing', 'paused', 'tuning', 'aboard', 'jump', 'route', 'title', 'summary'].filter((mode) => {
        document.body.dataset.mode = mode;
        return document.querySelector('.points').getClientRects().length > 0 && document.querySelector('#btn-sound').getClientRects().length > 0;
      }));
      await page.evaluate(() => { document.body.dataset.mode = 'playing'; });
      assert.deepEqual(both, []);
    });
    await t.test('with reduced motion nothing in it moves by itself', async () => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const moving = await page.evaluate(() => {
        globalThis.say('battle');
        document.querySelector('.battle-side').classList.add('hit');
        document.querySelector('.battle-broadside').classList.add('changed');
        document.querySelector('.ion-static').classList.add('on');
        return document.getAnimations().filter((a) => a instanceof CSSAnimation && a.effect.target.closest('#hud')).map((a) => `${a.animationName} ${a.effect.target.className.baseVal ?? a.effect.target.className}`);
      });
      assert.deepEqual(moving, []);
    });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
