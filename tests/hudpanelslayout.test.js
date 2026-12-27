// No arrow and no label lies on a panel (the HUD design, "Marks"): the game's own HUD drawn over a real fleet battle in
// Chrome, looking every way round, at every size the design names and two of other shapes, with everything it can say up;
// and the warnings are a row under the sight. Skipped where there is no Chrome.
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
  export { createHud } from './src/ui/hud.js';
  export { battleSector, fly, launched } from './tests/battlekit.js';
  export { PerspectiveCamera, Vector3 } from 'three';
`;
/** What the kits import of node's, which the page has not: never called there. */
const noNode = { name: 'no-node', setup: (b) => {
  b.onResolve({ filter: /^node:/ }, ({ path }) => ({ path, namespace: 'no-node' }));
  b.onLoad({ filter: /.*/, namespace: 'no-node' }, () => ({ contents: 'export default () => {};' }));
} };

/** In the page: the HUD over a battle a minute in, everything it can say said; `look(i)` turns the camera and draws. */
function stage() {
  const G = globalThis.Game, root = document.getElementById('hud');
  document.body.dataset.mode = 'playing';
  const hud = G.createHud(root), sim = G.launched(G.battleSector());
  G.fly(sim, 45);
  sim.player.alive = true;
  sim.combo = 4;
  const camera = new G.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 1e6);
  const view = { poseOf: (x) => ({ position: x.flight.position, quaternion: x.flight.quaternion }) };
  const me = sim.player.flight.position;
  const incoming = [[200, 30, 0], [-200, 0, 80], [0, -150, 60]].map((d) => ({ missile: { kind: 'missile', pos: new G.Vector3(...d).add(me) }, eta: 1.4, urgent: false }));
  const said = {
    centre: { head: 'DREADNOUGHT BEAM CHARGING', under: 'Its jump', seconds: 99 },
    turn: { key: 't', head: 'THE FLEETS CLOSE', under: 'Hegemony against Compact', rank: 1, tone: 'plain' },
    kit: { key: 'a', text: 'OVERCHARGE CELL · 8 S' },
    news: [{ key: 'n1', text: 'HAWSER ARRIVES · VETERAN · SQUADRON OF 4', tone: 'bad' }, { key: 'n2', text: 'BREAKERS INBOUND', tone: 'bad' }],
  };
  hud.show(said);
  hud.show({ kit: { key: 'b', text: '+1 SCANNER PULSE · TO STOCK' } });
  const draw = () => hud.update(sim, view, camera, 60, 0, { locked: false, lockPending: false, lockFailed: false, lockWorked: true, cursor: { x: 0, y: 0 }, steerArmed: true }, { lock: null, incoming });
  globalThis.look = (i) => {
    camera.position.copy(me);
    camera.rotation.set(Math.sin(i * 1.7) * 1.1, i * 0.7, 0, 'YXZ');
    camera.updateMatrixWorld(true);
    draw();
  };
  /** Your target a named pilot too far to hurt, seen (`dx`, `dy`) px from the sight, locking you, `holds` of the holds on you up. */
  globalThis.aimAt = (dx, dy, holds) => {
    const foe = sim.enemies.find((e) => e.alive && !e.hidden && !e.mount && e.side !== sim.player.side); // a hostile ship: not one of yours, nor a gun on a hull
    foe.pilot ??= { callsign: 'VEX', tier: 'veteran', rival: false, id: 'vex' };
    foe.ace = null;
    const from = new G.Vector3(0, 0, 0);
    camera.position.copy(foe.flight.position).add(from.set(0, 0, 900));
    camera.rotation.set(0, 0, 0);
    const px = (2 * 900 * Math.tan((35 * Math.PI) / 180)) / innerHeight;
    camera.position.x -= dx * px;
    camera.position.y += dy * px;
    camera.updateMatrixWorld(true);
    sim.player.flight.position.copy(foe.flight.position).add(from.set(0, 0, 900));
    sim.player.target = foe;
    sim.player.why = 'far'; // said here, not left to whatever the last step flown happened to set
    sim.enemies.filter((e) => e !== foe).slice(0, holds).forEach((e, i) => Object.assign(e, { alive: true, role: i ? e.role : 'leech', latch: i ? null : { host: sim.player }, ai: i ? { ...e.ai, held: sim.player } : e.ai }));
    hud.update(sim, view, camera, 60, 0, { locked: false, lockPending: false, lockFailed: false, lockWorked: true, cursor: { x: 0, y: 0 }, steerArmed: false }, { lock: { from: foe, t: 0.5 }, incoming });
  };
  globalThis.frame = () => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
}

/** In the page: the words of the ship you aim at that lie on one another, on its bracket's middle or on a warning, and a steer hint on the warnings, with it at many places about the sight. */
async function muddles() {
  const box = (e) => { const { left, top, right, bottom } = e.getBoundingClientRect(); return { left, top, right, bottom }; };
  const on = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 2 && a.bottom > b.top + 2; // the boxes hold a line's empty top and foot
  const up = (q) => [...document.querySelectorAll(q)].filter((e) => e.textContent && e.getClientRects().length > 0);
  const out = [];
  let lines = 0;
  for (let holds = 0; holds <= 2; holds++) for (let dy = -60; dy <= 90; dy += 10) {
    aimAt(0, dy, holds);
    await frame();
    aimAt(0, dy, holds);
    const words = up('.pilot-mark text, .target-line'), warns = up('.warn'), hint = up('.steer-hint.show');
    if (words.some((e) => e.classList.contains('target-line')) && words.length > 1) lines++;
    words.forEach((e, i) => { for (const o of [...words.slice(i + 1), ...warns]) if (on(box(e), box(o))) out.push(`${e.textContent} on ${o.textContent} at ${dy}, ${holds} holds: ${JSON.stringify([box(e), box(o)])}`); });
    for (const h of hint) for (const o of warns) if (on(box(h), box(o))) out.push(`the hint on ${o.textContent}`);
  }
  return { out, lines, hint: up('.steer-hint.show').length };
}

/** In the page: every arrow and word over the scene that lies on a panel, for `looks` ways to look. */
async function strays(looks) {
  const box = (e) => { const { left, top, right, bottom } = e.getBoundingClientRect(); return { left, top, right, bottom }; };
  const shown = (e) => e.getClientRects().length > 0 && box(e).right > box(e).left && getComputedStyle(e).visibility !== 'hidden';
  const PANELS = '.status, .battle, .points, .flight-card, .turn, .news, .voice, .roster, .radar, .radar-legend, .deck, .kit-note, .lock-notice, .warn';
  const out = [];
  let arrows = 0, words = 0;
  for (let i = 0; i < looks; i++) {
    look(i);
    await frame(); // laid out, and what changed size measured
    look(i);
    const panels = [...document.querySelectorAll(PANELS)].filter(shown).map((e) => [e, box(e)]);
    for (const e of document.querySelectorAll('.hud-svg .arrow, .hud-svg text')) {
      if (!shown(e) || !(e.textContent || e.classList.contains('arrow'))) continue;
      if (e.classList.contains('arrow')) arrows++; else words++;
      const a = box(e);
      if (a.right < 0 || a.left > innerWidth || a.bottom < 0 || a.top > innerHeight) continue;
      for (const [p, b] of panels) if (a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5) out.push(`${e.getAttribute('class') ?? e.parentNode.getAttribute('class')} ${e.textContent} on ${p.className.baseVal ?? p.className} at look ${i}: ${JSON.stringify([a, b])}`);
    }
  }
  return { out, arrows, words, panels: [...document.querySelectorAll(PANELS)].filter(shown).length };
}

test('looking every way round a fleet battle, no arrow and no word over the scene lies on a panel', { skip: !chrome && 'no Chrome here' }, async (t) => {
  const { outputFiles: [{ text }] } = await build({
    stdin: { contents: ENTRY, resolveDir: fileURLToPath(new URL('..', import.meta.url)) }, bundle: true, format: 'iife', globalName: 'Game', write: false, plugins: [noNode],
  });
  const browser = await chromium.launch({ executablePath: chrome, args: ['--headless=new'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (route) => route.abort()); // no web fonts: nothing leaves this machine
    for (const [width, height] of [[1280, 720], [1728, 1117], [2560, 1440], [1280, 1024], [1600, 1200], [1024, 768], [1280, 620]]) {
      const at = `${width}x${height}`;
      await page.setViewportSize({ width, height });
      await page.setContent(template);
      await page.addScriptTag({ content: text });
      await page.evaluate(stage);
      const got = await page.evaluate(strays, 48);
      assert.ok(got.arrows > 200 && got.words > 60 && got.panels >= 12, `${at}: enough to go by: ${got.arrows} arrows, ${got.words} words, ${got.panels} panels`);
      assert.deepEqual(got.out, [], at);
      const mud = await page.evaluate(muddles);
      assert.ok(mud.lines > 20 && mud.hint === 1, `${at}: enough to go by: ${JSON.stringify(mud).slice(0, 300)}`);
      assert.deepEqual(mud.out, [], `${at}: your target's words are clear of one another and of the warnings`);
      await t.test(`${at}: the warnings are a row of panels under the sight, clear of it, of the ship's deck and of one another`, async () => {
        const warns = await page.evaluate(() => {
          for (const [q, words] of [['.lock-warn', 'LOCK'], ['.missile-warn', 'MISSILE ×12 11.4s'], ['.broadside-warn', 'BROADSIDE']]) document.querySelector(q).textContent = words;
          document.querySelectorAll('.hold-warn').forEach((e, i) => { e.textContent = i ? 'LEECH · BOOST TO SHAKE IT OFF' : 'TRACTOR LOCK · BOOST TO BREAK FREE'; });
          return { deck: document.querySelector('.deck').getBoundingClientRect().top, boxes: [...document.querySelectorAll('.warn')].filter((e) => e.textContent).map((e) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { words: e.textContent, left, right, top, bottom }; }) };
        });
        const [lock, missile, broadside, hold, held] = warns.boxes;
        assert.equal(warns.boxes.length, 5);
        assert.ok(lock.top === missile.top && missile.top === broadside.top, 'one row');
        assert.ok(hold.top > missile.bottom && held.top > hold.bottom, 'then what holds you');
        assert.ok(lock.top >= height / 2 + 24 && held.bottom < warns.deck, JSON.stringify(warns));
        for (const b of warns.boxes) assert.ok(b.left >= 0 && b.right <= width, b.words);
        assert.ok(lock.right < missile.left && missile.right < broadside.left);
      });
    }
    await page.evaluate(() => { globalThis.look(0); return globalThis.frame(); });
    const reads = await page.evaluate(async () => {
      let n = 0;
      const real = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function read() { n++; return real.call(this); };
      for (let i = 0; i < 40; i++) { look(i); await frame(); }
      Element.prototype.getBoundingClientRect = real;
      return n;
    });
    assert.equal(reads, 0, 'forty frames looking about, and nothing measured');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
