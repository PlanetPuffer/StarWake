// A capital raid's goal line, its steps and its cards do not lie over one another (the capital raid design §5): measured
// in Chrome, from the game's own styles, at three window sizes (tests/hudpanelslayout.test.js holds the marks clear of
// them). Skipped where there is no Chrome.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { findChrome } from '../scripts/shot-lib.mjs';

const template = readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
let chrome = null;
try { chrome = findChrome(); } catch { /* none here: the test says so */ }

/** The longest the raid says: its goal line and steps, over each card. */
const GOAL = 'FORE WORKS · SILENCE THE BATTERIES · 0 OF 2';
const STEPS = ['✓ BATTERIES', '✓ FIRE CONTROL', 'HANGARS'];
const CARDS = [
  { over: 'SECTOR 12 · ASTEROID BELT', head: 'CAPITAL RAID', under: 'MERIDIAN CARRIER', style: 'chapter' },
  { head: 'SCRAMBLE', under: 'seven fighters from its bays', style: 'danger' },
  { head: 'SHIELD DOWN', under: 'its guns answer to one node, under the ring', style: 'chapter' },
];

const meets = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

test('goal line, steps and cards are clear of one another at 1280x720, 1512x982 and 2560x1440', { skip: !chrome && 'no Chrome here' }, async () => {
  const browser = await chromium.launch({ executablePath: chrome, args: ['--headless=new'] });
  try {
    const page = await browser.newPage();
    await page.route('**/*', (route) => route.abort()); // no web fonts: nothing leaves this machine
    for (const [width, height] of [[1280, 720], [1512, 982], [2560, 1440]]) {
      await page.setViewportSize({ width, height });
      await page.setContent(template);
      for (const card of CARDS) {
        const boxes = await page.evaluate(({ goal, steps, card: c }) => {
          document.body.dataset.mode = 'playing';
          document.getElementById('layout')?.remove();
          const host = document.getElementById('hud');
          const root = document.createElement('div');
          root.id = 'layout';
          root.innerHTML = `<div class="top"><div class="status"><div class="status-sector">SECTOR 12 · ASTEROID BELT</div><div class="status-phase">${goal}</div>
            <div class="status-steps">${steps.map((s) => `<span class="status-step" data-state="now">${s}</span>`).join('')}</div></div></div>
            <div class="flight-card" data-style="${c.style}"><div class="flight-card-over">${c.over ?? ''}</div><div class="flight-card-head">${c.head}</div><div class="flight-card-under">${c.under}</div></div>`;
          host.append(root);
          const rect = (q) => { const { x, y, width: w, height: h } = root.querySelector(q).getBoundingClientRect(); return { x, y, width: w, height: h }; };
          return { card: rect('.flight-card'), sector: rect('.status-sector'), goal: rect('.status-phase'), steps: rect('.status-steps') };
        }, { goal: GOAL, steps: STEPS, card });
        const at = `${width}x${height}, ${card.head}`;
        assert.ok(boxes.card.width > 0 && boxes.goal.width > 0, `drawn: ${at}`);
        for (const line of ['sector', 'goal', 'steps']) {
          assert.ok(!meets(boxes.card, boxes[line]), `the card is clear of the ${line}: ${at} ${JSON.stringify(boxes)}`);
        }
      }
    }
  } finally {
    await browser.close();
  }
});

/** The longest a fleet battle says up top: its bars with their guns, and its goal line and steps under them. */
const BATTLE_GOAL = 'FORE WORKS · SILENCE THE BATTERIES · 0 OF 2';
const BATTLE_CARD = { over: 'SECTOR 12 · ASTEROID BELT', head: 'THE FLEETS CLOSE', under: 'Hegemony against Compact', style: 'chapter' };

test('a fleet battle\'s hull bars, goal line, steps and card are clear of one another', { skip: !chrome && 'no Chrome here' }, async () => {
  const browser = await chromium.launch({ executablePath: chrome, args: ['--headless=new'] });
  try {
    const page = await browser.newPage();
    await page.route('**/*', (route) => route.abort());
    for (const [width, height] of [[1280, 720], [1512, 982], [2560, 1440]]) {
      await page.setViewportSize({ width, height });
      await page.setContent(template);
      const boxes = await page.evaluate(({ goal, steps, card: c }) => {
        document.body.dataset.mode = 'playing';
        const root = document.createElement('div');
        const side = (kind, name) => `<div class="battle-side ${kind}"><div class="battle-head"><span class="battle-name">${name}</span><span class="battle-state">CORE 20s</span></div>
          <div class="battle-track"><div class="battle-hull"></div></div><div class="battle-broadside">BROADSIDE ×1.90</div></div>`;
        root.innerHTML = `<div class="top"><div class="battle">${side('ours', 'COMPACT MERIDIAN CARRIER')}${side('theirs', 'HEGEMONY BASTION')}</div>
          <div class="status"><div class="status-sector">SECTOR 12 · ASTEROID BELT</div><div class="status-phase">${goal}</div>
          <div class="status-steps">${steps.map((s) => `<span class="status-step" data-state="now">${s}</span>`).join('')}</div></div></div>
          <div class="flight-card under-bars" data-style="${c.style}"><div class="flight-card-over">${c.over}</div><div class="flight-card-head">${c.head}</div><div class="flight-card-under">${c.under}</div></div>`;
        document.getElementById('hud').append(root);
        const rect = (q) => { const { x, y, width: w, height: h } = root.querySelector(q).getBoundingClientRect(); return { x, y, width: w, height: h }; };
        for (const b of root.querySelectorAll('.battle-broadside')) {
          const line = document.createRange();
          line.selectNodeContents(b);
          const text = line.getBoundingClientRect(), side = b.parentElement.getBoundingClientRect();
          if (text.height > 1.8 * parseFloat(getComputedStyle(b).fontSize) || text.left < side.left - 0.5 || text.right > side.right + 0.5) throw new Error(`the broadside's line does not fit its bar at ${innerWidth}`);
        }
        return { card: rect('.flight-card'), bars: rect('.battle'), sector: rect('.status-sector'), goal: rect('.status-phase'), steps: rect('.status-steps') };
      }, { goal: BATTLE_GOAL, steps: STEPS, card: BATTLE_CARD });
      const at = `${width}x${height} ${JSON.stringify(boxes)}`;
      const names = Object.keys(boxes);
      for (const [i, a] of names.entries()) for (const b of names.slice(i + 1)) assert.ok(!meets(boxes[a], boxes[b]), `${a} clear of ${b}: ${at}`);
    }
  } finally {
    await browser.close();
  }
});
