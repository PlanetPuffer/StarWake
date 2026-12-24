// A capital raid's marks, cards and goal (docs/superpowers/specs/2026-12-21-capital-raid-design.md §5): only what to break
// next is marked, its label clear of the HUD's words and of the other labels, and each card said once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { raidMarks, sectionOf } from '../src/sim/capitalraid.js';
import { layoutMarks, markLabel, markSide } from '../src/ui/hud.js';
import { DANGER_MAX, HEAD_MAX, UNDER_MAX, messageFor } from '../src/ui/messages.js';
import { breakPart, opener, partsOf, raidSector, watch } from './capitalkit.js';

function arrived(holder = 'compact') {
  const sim = raidSector(3, 8, holder);
  watch(sim, CAPITAL_ARRIVAL + 0.1);
  return { sim, cap: sim.capitals[0] };
}
const marks = (sim, cap) => raidMarks(cap, sim.player.flight.position).map((p) => [p.role, sectionOf(p)]);

for (const [holder, design, first] of [['compact', 'meridian', 'emitter'], ['hegemony', 'bastion', null]]) {
  test(`${design}: one mark a section before you engage, then all of the step in hand, in your section only`, () => {
    const { sim, cap } = arrived(holder);
    assert.equal(cap.design, design);
    const before = marks(sim, cap);
    assert.deepEqual(before.map(([, s]) => s), [0, 1, 2]);
    if (first) assert.deepEqual(before.map(([r]) => r), [first, first, first]);
    breakPart(sim, opener(cap, 1), 1);
    const engaged = raidMarks(cap, sim.player.flight.position);
    assert.ok(engaged.length >= 1);
    assert.ok(engaged.every((p) => sectionOf(p) === 1 && p.role === opener(cap, 1).role), 'its step in hand');
  });
}

test('the mark moves to the next step, and a crippled one has none', () => {
  const { sim, cap } = arrived();
  for (const e of partsOf(cap, 'emitter').filter((p) => p.mount.shields === 0)) breakPart(sim, e);
  assert.deepEqual(marks(sim, cap), [['firenode', 0]]);
  breakPart(sim, raidMarks(cap, sim.player.flight.position)[0]);
  const bays = partsOf(cap, 'bay').filter((b) => sectionOf(b) === 0);
  assert.deepEqual(marks(sim, cap), bays.map(() => ['bay', 0]));
});

test('a hidden part says where it is: the Bastion fore node at the bow, its canyon one underneath', () => {
  const { cap } = arrived('hegemony');
  const node = (s) => partsOf(cap, 'firenode').find((p) => sectionOf(p) === s);
  assert.equal(markSide(node(0)), 'AT THE BOW');
  assert.equal(markSide(node(1)), 'UNDERNEATH');
  assert.equal(markSide(node(2)), 'ON TOP');
});

test('a label says what it is and how far, with its section before you engage', () => {
  const { sim, cap } = arrived();
  const [p] = raidMarks(cap, sim.player.flight.position);
  assert.equal(markLabel(p, 412.4, false), 'FORE · EMITTER 412');
  assert.equal(markLabel(p, 412.4, true), 'EMITTER 412');
  assert.equal(markLabel(p, 412.4, true, true), `EMITTER 412 · ${markSide(p)}`);
});

/** Panels as the HUD's are measured in a `w` × `h` window (see src/ui/panels.js): the goal and its steps, the score, the sight, the left column, the deck, and what else is up. */
function panels(w, h, { card = false, foes = 0, bars = false } = {}) {
  const em = Math.max(12.5, Math.min(20, 0.014325 * h)), deck = 57 * em;
  return [
    { x: 22, y: bars ? 76 : 24, w: 520, h: 60 }, { x: w - 140, y: 20, w: 112, h: 66 }, { x: w / 2 - 60, y: h / 2 - 40, w: 120, h: 90 },
    { x: 1.5 * em, y: h - 330, w: 21 * em, h: 330 - 1.5 * em }, { x: (w - deck) / 2, y: h - 11.3 * em, w: deck, h: 9.8 * em },
    ...(foes ? [{ x: w - 258, y: 150, w: 230, h: foes * 40 }] : []), ...(bars ? [{ x: w / 2 - 360, y: 22, w: 720, h: 46 }] : []),
    ...(card ? [{ x: w / 2 - 230, y: bars ? Math.max(0.15 * h, 140) : 0.15 * h, w: 460, h: 100 }] : []),
  ];
}

const wide = (text) => text.length * 8.6 + 8;
const boxOf = (m) => ({ x: m.lx - wide(m.text) / 2, y: m.ly - 12, w: wide(m.text), h: 16 });
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

for (const [width, height] of [[1280, 720], [1512, 982], [2560, 1440]]) {
  test(`${width}x${height}: labels and arrows stay on screen, off the HUD's words and off each other, wherever the parts are`, () => {
    const spots = [];
    for (const fx of [-0.6, 0.02, 0.2, 0.5, 0.98, 1.6]) for (const fy of [-0.5, 0.03, 0.1, 0.2, 0.5, 0.9, 1.5]) spots.push([fx * width, fy * height]);
    for (const [card, foes] of [[false, 0], [true, 0], [false, 5], [true, 3]]) {
      const keep = panels(width, height, { card, foes });
      for (const [x, y] of spots) {
        const seen = x >= 0 && x <= width && y >= 0 && y <= height;
        const list = ['AFT · FIRE CONTROL 1234', 'MIDSHIP · EMITTER 997', 'FORE · EMITTER 412', 'CANYON · BATTERY 80'].map((text, i) => ({ x: x + i * 7, y: y + i * 3, seen, half: 30, text }));
        layoutMarks(list, list.length, width, height, keep);
        list.forEach((m, i) => {
          const box = boxOf(m), at = `${text(m)} at ${x.toFixed(0)},${y.toFixed(0)} card ${card}`;
          assert.ok(box.x >= 0 && box.x + box.w <= width && box.y >= 0 && box.y + box.h <= height, `on screen: ${at}`);
          for (const k of keep) assert.ok(!overlap(box, k), `clear of the HUD: ${at}`);
          for (const o of list.slice(0, i)) assert.ok(!overlap(box, boxOf(o)), `clear of ${o.text}: ${at}`);
          if (!m.seen) for (const o of list.slice(0, i)) assert.ok(Math.hypot(m.ax - o.ax, m.ay - o.ay) >= 20, `arrows apart: ${at}`);
          if (!m.seen) for (const k of keep) assert.ok(!overlap({ x: m.ax - 9, y: m.ay - 9, w: 18, h: 18 }, k), `arrow clear: ${at}`);
        });
      }
    }
  });
}
const text = (m) => m.text;

test('a fleet battle\'s two-line NEXT mark stays on screen and off the hull bars, the status and the card', () => {
  for (const [width, height] of [[1280, 720], [1512, 982], [2560, 1440]]) {
    const keep = panels(width, height, { card: true, bars: true });
    for (const fx of [-0.6, 0.02, 0.2, 0.5, 0.98, 1.6]) for (const fy of [-0.5, 0.03, 0.1, 0.2, 0.5, 0.9, 1.5]) {
      const x = fx * width, y = fy * height;
      const [m] = layoutMarks([{ x, y, seen: x >= 0 && x <= width && y >= 0 && y <= height, half: 30, text: 'NEXT 1106 · UNDERNEATH', sub: 'COOLANT LINE · OPENS THIS SECTION' }], 1, width, height, keep);
      const box = { x: m.lx - wide(m.sub) / 2, y: m.ly - 12, w: wide(m.sub), h: 31 }, at = `${width}x${height} at ${x.toFixed(0)},${y.toFixed(0)}`;
      assert.ok(box.x >= 0 && box.x + box.w <= width && box.y >= 0 && box.y + box.h <= height, `on screen: ${at}`);
      for (const k of keep) assert.ok(!overlap(box, k), `clear of the HUD: ${at}`);
    }
  }
});

test('the cards: the scramble with its count, a shield down, a section dark, each within a card\'s length', () => {
  const { sim } = arrived();
  const centre = (ev) => messageFor(ev, sim).centre;
  const alarm = centre({ type: 'alarm', count: 7 });
  assert.equal(alarm.head, 'SCRAMBLE');
  assert.equal(alarm.under, 'seven fighters from its bays');
  assert.equal(alarm.style, 'danger');
  const shield = centre({ type: 'sectionShield' });
  assert.equal(shield.head, 'SHIELD DOWN');
  assert.equal(shield.under, 'its guns answer to one node, under the ring');
  assert.equal(centre({ type: 'sectionDark', name: 'THE CANYON', count: 1 }).head, 'CANYON DARK');
  assert.equal(centre({ type: 'sectionDark', name: 'FORE SECTION', count: 2 }).under, 'two sections of three');
  for (const m of [alarm, shield]) {
    assert.ok(m.head.length <= (m.style === 'danger' ? DANGER_MAX : HEAD_MAX), m.head);
    assert.ok(m.under.length <= UNDER_MAX, m.under);
  }
});
