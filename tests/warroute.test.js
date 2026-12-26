// The warp screen's half of the war map (the war map design, PR 2): a spot for each choice of a route and the way you came
// (mapplaces.js, warmap.js choose), over runs of the game's own cards (warmapkit.js), and the drawing of both.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeElement, installDom } from './domkit.js';
import { SHOWN, dotsOf, hidden, homesOn, legsOf, meets, wayOver, youAt } from '../src/ui/mapplaces.js';
import { TONES } from '../src/ui/mapsymbols.js';
import { card, flown, installPen } from './warmapkit.js';

installDom();
installPen();
const { drawWarMap } = await import('../src/ui/warmap.js');

const PILOTS = ['compact', 'hegemony', 'bloom', null], LINES = [-100, 0, 100], SIZES = [[343, 457], [560, 360], [868, 488], [960, 540]];
const HOME = card({ territory: { kind: 'open', sides: ['rogue'] }, planet: true, biome: 'ocean' }); // a fifth thing to pick, in open space, as a home planet would be
/** `fn` for every warp of `runs` runs of each kind of pilot, at each end of the line and its middle and at each size. */
const everyWarp = (runs, fn, more) => {
  for (const side of PILOTS) for (const line of LINES) for (const [w, h] of SIZES) for (let seed = 1; seed <= runs; seed++) {
    for (const v of flown({ seed, side, line, w, h, extra: seed % 2, sectors: 10, more })) fn(v, `${side} ${line} ${w}x${h} seed ${seed} sector ${v.sector}`);
  }
};
const wayOf = (v) => wayOver(v.trail, v.L, v.near === 'compact' ? 1 : -1);
const dotted = (v) => dotsOf(wayOf(v), v.placed, v.L, Object.values(homesOn(v.L, v.side)));

for (const [name, more, runs] of [['the choices', [], 20], ['five choices, one more in open space,', [HOME], 6]]) {
  test(`no two of ${name} overlap, all are on the map and none covers you, at every size, wherever the line stands`, () => {
    let warps = 0, full = 0;
    everyWarp(runs, (v, at) => {
      const { w, h } = v.L, me = youAt(wayOf(v).at(-1), v.L), small = v.placed[0].small;
      warps += 1;
      full += small === 1;
      assert.equal(v.placed.length, v.cards.length);
      for (const [i, c] of v.placed.entries()) {
        assert.ok(c.x - c.w / 2 >= 0 && c.x + c.w / 2 <= w && c.y - c.h / 2 >= 0 && c.y + c.h / 2 <= h, `off the map: ${at}`);
        for (const b of v.placed.slice(0, i)) assert.ok(!meets(b, c), `over each other: ${at}`);
        if (small > 0.4) assert.ok(!meets(me, c), `over you: ${at}`);
      }
      assert.ok(me.y >= 0.25 * h - 1 && me.y <= 0.75 * h + 8 * v.L.k + 1, `you, in the middle half: ${at}`);
    }, more);
    assert.ok(full / warps > (more.length ? 0.75 : 0.8), `only ${full} of ${warps} at full size`);
  });
}

test('a choice stands on its own ground: across the line on its hand, on the line, in open space or on the Bloom, and nothing else in the strip along the top', () => {
  everyWarp(5, (v, at) => {
    const { front, top, foot, k } = v.L;
    for (const c of v.placed) {
      const pic = { x: c.x, y: c.y - c.up }, low = c.y - c.h / 2;
      if (c.zone === 'open') assert.ok(low < 0.36 * v.L.h, at);
      else if (c.small > 0.4) assert.ok(low > top(c.x), `in the strip along the top: ${at}`);
      if (c.zone === 'bloom' || c.zone === 'border') assert.ok(c.y + c.h / 2 > foot(c.x) - 0.36 * v.L.h, at);
      if (c.zone === 'line' && c.small === 1 && c.x > c.w / 2 + 6 && c.x < v.L.w - c.w / 2 - 6) assert.ok(Math.abs(pic.x - front(pic.y)) < 1, at);
      if (c.small === 1 && ['yours', 'attack', 'rival', 'raid'].includes(c.zone)) {
        const left = c.zone === 'yours' ? v.near === 'compact' : v.near !== 'compact';
        assert.ok(left ? c.x + c.w / 2 < front(c.y) + 12 * k : c.x - c.w / 2 > front(c.y) - 12 * k, `${c.zone} on the wrong side: ${at}`);
      }
    }
  });
});

test('the last three sectors you flew all show, whenever there are three, clear of every choice, of you and of each other, the way joining them', () => {
  let late = 0;
  everyWarp(20, (v, at) => {
    const way = wayOf(v), { start, dots, you } = dotted(v), { k, w, h } = v.L;
    assert.equal(dots.length, Math.min(SHOWN, way.length - 2), `not all of the way: ${at}`);
    if (dots.length === SHOWN) late += 1;
    assert.deepEqual(dots.map((d) => d.n), Array.from({ length: dots.length }, (_, i) => way.length - 1 - dots.length + i), 'the last ones, in order');
    for (const [i, d] of dots.entries()) {
      const p = { ...d, w: 8 * k, h: 8 * k };
      assert.ok(d.x > 0 && d.x < w && d.y > 0 && d.y < h, at);
      assert.ok(!v.placed.some((c) => meets(c, p)) && !meets(youAt(you, v.L), { ...d, w: 0, h: 0 }), `under a choice or you: ${at}`);
      for (const e of dots.slice(0, i)) assert.ok(Math.hypot(d.x - e.x, d.y - e.y) > 20 * k, `on each other: ${at}`);
    }
    const legs = legsOf([...(start ? [start] : []), ...dots, you], v.placed, v.L, Object.values(homesOn(v.L, v.side)));
    for (const leg of legs.slice(start ? 1 : 0)) for (const [x, y] of leg) assert.ok(x >= 0 && x <= w && y >= 0 && y <= h, `the way leaves the map: ${at}`);
    assert.ok(!start || way.length <= SHOWN + 2, 'from home only at first');
  });
  assert.ok(late > 5000, String(late));
});

test('a leg bows out from under a choice where it can', () => {
  const L = { w: 960, h: 540, k: 1 }, c = [{ x: 480, y: 270, w: 160, h: 60 }];
  const straight = [[200, 270], [396, 270], [564, 270], [760, 270]], [leg] = legsOf([{ x: 200, y: 270 }, { x: 760, y: 270 }], c, L, []);
  assert.ok(hidden(straight, c, 10) > 0.3);
  assert.equal(hidden(leg, c, 10), 0);
  const [round] = legsOf([{ x: 200, y: 270 }, { x: 760, y: 270 }], [], L, [{ x: 480, y: 262 }]);
  assert.notEqual(round[1][1], 270, 'and from a home and its name');
  assert.deepEqual(legsOf([{ x: 200, y: 270 }, { x: 760, y: 270 }], [], L, [])[0].map((p) => p[1]), [270, 270, 270, 270], 'and is straight where nothing is in the way');
});

test('the same warp always draws the same map', () => {
  const [a, b] = [0, 1].map(() => flown({ seed: 4, side: 'hegemony', line: 95, w: 343, h: 457 }).map((v) => [v.trail, v.placed]));
  assert.deepEqual(a, b);
  assert.notDeepEqual(flown({ seed: 5 })[8].placed, flown({ seed: 6 })[8].placed);
});

/** Warp `v` drawn on the page, `w` by `h`. */
function drawn(v) {
  const parent = new FakeElement('div'), append = parent.appendChild.bind(parent);
  parent.appendChild = (c) => { c.clientWidth = v.L.w; c.clientHeight = v.L.h; return append(c); };
  let map = null;
  const box = drawWarMap(parent, v, 'wayfarer', (m) => { map = m; });
  return { box, map, texts: box.querySelectorAll('text').map((t) => t.textContent) };
}

test('it is drawn with the way you came, you in white looking at the rival, and every choice in its place, for all four kinds of pilot', () => {
  for (const side of PILOTS) {
    const v = flown({ seed: 3, side })[8], { box, map, texts } = drawn(v);
    assert.deepEqual(map.chosen, v.placed);
    assert.deepEqual(map.trail, v.trail);
    assert.equal(box.querySelectorAll('.war-map-dot').length, 3);
    assert.equal(box.querySelectorAll('.war-map-choice').length, v.cards.length);
    const you = box.querySelector('.war-map-you'), [, turn] = /scale\((-?)/.exec(you.getAttribute('transform'));
    assert.deepEqual(you.children.map((p) => p.getAttribute('fill')), TONES.you);
    assert.equal(turn, side === 'hegemony' ? '-' : '');
    assert.ok(texts.includes('You') && texts.includes('OPEN SPACE') && texts.includes('THE BLOOM'), `${side}: ${texts}`);
    const [blue, bronze] = ['compact', 'hegemony'].map((g) => box.querySelectorAll(`.war-map-ground-${g}`));
    assert.ok(blue.every((p) => p.getAttribute('d').includes('L0 ')) && bronze.every((p) => p.getAttribute('d').includes(`L${v.L.w} `)), `${side}: the Compact on the left, the Hegemony on the right`);
  }
});

test("as a run's first sector is left, the way comes from your home to that sector, placed on its own", () => {
  for (const side of PILOTS) {
    const [v] = flown({ seed: 2, side });
    assert.deepEqual(v.way, []);
    const { map, box } = drawn(v), home = homesOn(v.L, side)[side];
    assert.equal(map.trail.length, 2);
    if (home) assert.deepEqual(map.trail[0], [home.x / v.L.w, home.y / v.L.h]);
    assert.equal(box.querySelectorAll('.war-map-way').length, 1);
  }
});

test('a rival you met is a red mark with a name: over you for the sector you left, at its dot for one before, gone with the dot', () => {
  const v = flown({ seed: 3 })[8], now = v.way.length, rival = (callsign, sector) => ({ kind: 'rival', id: callsign, callsign, downed: false, sector });
  const { box, texts } = drawn({ ...v, marks: [rival('ANVIL', now), rival('KILN', now), rival('VISE', 1), { kind: 'recovering', id: 'a', callsign: 'LARK' }] });
  assert.equal(box.querySelectorAll('.war-map-met').length, 1);
  assert.ok(texts.includes('ANVIL, KILN'), String(texts));
  assert.ok(!texts.includes('VISE') && !texts.includes('LARK'));
  const n = dotted(v).dots[1].n;
  assert.equal(drawn({ ...v, marks: [rival('VISE', n)] }).box.querySelectorAll('.war-map-met').length, 1);
});
