// The HUD's panels and what keeps clear of them (the HUD design, build plan step 2): an edge arrow steps inward off any
// panel it would lie on, a label moves over or under it, and the boxes are measured when a panel or the window changes
// size, never per frame.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARROW_GAP, ARROW_NEAREST, LABEL_MOST, clearLine, createPanels, inward, meets, standArrow } from '../src/ui/panels.js';

const deck = { x: 284, y: 578, w: 712, h: 123 }, radar = { x: 19, y: 592, w: 110, h: 110 }, comms = { x: 19, y: 420, w: 262, h: 160 };
const boxes = [deck, radar, comms];
const at = (k, a) => ({ x: 640 + Math.cos(a) * k, y: 360 + Math.sin(a) * k });
const edge = (a) => Math.min(600 / Math.abs(Math.cos(a) || 1e-6), 320 / Math.abs(Math.sin(a) || 1e-6));
const inside = (p, b, pad) => p.x > b.x - pad && p.x < b.x + b.w + pad && p.y > b.y - pad && p.y < b.y + b.h + pad;

test('an edge arrow steps inward off every panel, on its own line from the centre, and stays at the edge where there is none', () => {
  let moved = 0;
  for (let i = 0; i < 720; i++) {
    const a = (i / 720) * 2 * Math.PI, k = inward(boxes, 640, 360, Math.cos(a), Math.sin(a), edge(a)), p = at(k, a);
    assert.ok(k > 0 && k <= edge(a), `on its line at ${i}`);
    for (const b of boxes) assert.ok(!inside(p, b, ARROW_GAP - 0.01), `clear of the panel at ${b.x},${b.y}: ${JSON.stringify(p)}`);
    if (k < edge(a)) moved++;
    else for (const b of boxes) assert.ok(!inside(at(edge(a), a), b, ARROW_GAP - 0.01));
  }
  assert.ok(moved > 100 && moved < 600, `${moved} of 720 moved`);
  assert.equal(at(inward(boxes, 640, 360, 0, 1, 320), Math.PI / 2).y, 578 - ARROW_GAP, 'straight down: just over the deck');
  assert.equal(inward([], 640, 360, 0, 1, 320), 320);
});

test('an arrow with no room on its own line, the warnings over the kit notes over the deck, turns along them and never comes to the sight', () => {
  // As measured at 1280x620 with two lines of warnings and two kit notes.
  const low = [{ x: 284, y: 479, w: 712, h: 122 }, { x: 520, y: 424, w: 240, h: 50 }, { x: 540, y: 336, w: 200, h: 51 }], out = {};
  assert.ok(inward(low, 640, 310, 0, 1, 270) < 10, 'on its line it would lie on the sight');
  for (let i = 0; i < 720; i++) {
    const a = (i / 720) * 2 * Math.PI;
    standArrow(low, 640, 310, a, 40, out);
    assert.ok(Math.hypot(out.x - 640, out.y - 310) >= ARROW_NEAREST, `${i}: ${JSON.stringify(out)}`);
    for (const b of low) assert.ok(!inside(out, b, ARROW_GAP - 0.01), `${i}: clear of the panel at ${b.x},${b.y}`);
    assert.ok(Math.cos(Math.atan2(out.sin, out.cos) - a) > 0.4, `${i}: still about the way it points`);
  }
  standArrow([], 640, 310, 0.3, 40, out);
  assert.ok(Math.abs(Math.atan2(out.y - 310, out.x - 640) - 0.3) < 1e-9 && out.upright, 'on its own line where there is room');
});

test('a panel over the centre itself does not pull an arrow into it', () => {
  assert.equal(inward([{ x: 580, y: 320, w: 120, h: 90 }], 640, 360, 1, 0, 600), 600);
});

test('a label on a panel goes over or under it, whichever is nearer; a clear one stays to the pixel', () => {
  assert.equal(clearLine(boxes, 640, 400.123, 90, 720), 400.123);
  const over = clearLine(boxes, 640, 590, 90, 720);
  assert.ok(over < 578, 'over the deck');
  const under = clearLine([{ x: 400, y: 20, w: 480, h: 50 }], 640, 62, 90, 720);
  assert.ok(under - 12 > 70, 'under the bars');
  for (const [y, b] of [[over, deck], [under, { x: 400, y: 20, w: 480, h: 50 }]]) assert.ok(!meets(595, y - 12, 90, 16, b));
});

test('a label steps past a second panel it would land on, and is left off where clear is far from its mark or off the screen', () => {
  const stack = [{ x: 600, y: 300, w: 80, h: 20 }, { x: 600, y: 324, w: 80, h: 60 }];
  const y = clearLine(stack, 640, 330, 60, 720);
  assert.ok(stack.every((b) => !meets(610, y - 12, 60, 16, b)));
  assert.equal(clearLine([deck], 640, 578 + LABEL_MOST + 20, 90, 720), null, 'deep under the deck');
  assert.ok(clearLine([deck], 640, 578 + LABEL_MOST + 20, 90, 710, Infinity) < 578, 'unless it must show');
  assert.equal(clearLine([{ x: 0, y: 0, w: 1280, h: 30 }, { x: 0, y: 30, w: 1280, h: 690 }], 640, 40, 90, 720, Infinity), null);
});

/** Panels over stand-ins for elements, with an observer the test fires by hand. */
function panelled(t) {
  const made = [];
  const before = globalThis.ResizeObserver;
  t.after(() => { globalThis.ResizeObserver = before; });
  globalThis.ResizeObserver = class { constructor(fn) { this.fire = fn; this.on = []; made.push(this); } observe(e) { this.on.push(e); } };
  let reads = 0;
  const el = (x, y, w, h) => ({ r: { x, y, w, h }, getBoundingClientRect() { reads++; return { left: this.r.x, top: this.r.y, width: this.r.w, height: this.r.h }; } });
  const root = el(0, 0, 1280, 720), a = el(284, 578, 712, 123), empty = el(19, 580, 0, 0), card = el(500, 100, 0, 0);
  const panels = createPanels(root, [a, empty, card], { card });
  const fire = (...els) => made[0].fire(els.map((e) => ({ target: e, borderBoxSize: [{ inlineSize: e.r.w, blockSize: e.r.h }] })));
  return { panels, root, a, empty, card, fire, reads: () => reads, on: made[0].on };
}

test('the boxes are measured when a panel or the window changes size, and a panel with nothing in it is none', (t) => {
  const { panels, root, a, empty, card, fire, reads, on } = panelled(t);
  assert.equal(reads(), 0, 'nothing is read to make them');
  assert.deepEqual(on, [root, a, empty, card], 'the window and every panel are watched');
  assert.deepEqual(panels.boxes, []);
  fire(root, a, empty, card);
  const mine = panels.boxes;
  assert.deepEqual(mine, [{ x: 284, y: 578, w: 712, h: 123 }]);
  assert.equal(panels.card, null);
  assert.equal(panels.height, 720);
  Object.assign(card.r, { w: 280, h: 110 });
  fire(card);
  assert.equal(panels.boxes, mine, 'the same list, so whoever holds it sees the change');
  assert.equal(mine.length, 2);
  assert.deepEqual(panels.card, { x: 500, y: 100, w: 280, h: 110 });
  assert.ok(panels.keep.length === 3 && panels.keep.some((b) => b.x < 640 && b.x + b.w > 640 && b.y < 360 && b.y + b.h > 360), 'the marks keep clear of the sight too');
});

test('a line whose numbers change its width by a hair is not measured again', (t) => {
  const { root, a, empty, card, fire, reads } = panelled(t);
  fire(root, a, empty, card);
  const once = reads();
  a.r.w += 3;
  fire(a);
  assert.equal(reads(), once);
  a.r.w += 3; // six now since it was measured
  fire(a);
  assert.ok(reads() > once);
});

test('without a ResizeObserver there are no boxes and nothing fails', (t) => {
  const before = globalThis.ResizeObserver;
  t.after(() => { globalThis.ResizeObserver = before; });
  globalThis.ResizeObserver = undefined;
  assert.deepEqual(createPanels({}, [], {}).boxes, []);
});
