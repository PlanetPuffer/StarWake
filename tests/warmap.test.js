// The war map (the war map design): the land and its named places (mapplaces.js), the traced ships it is drawn with
// (mapshapes.js) and the hangar's War tab, driven through a stand-in DOM (domkit.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeElement, installDom } from './domkit.js';
import { PLACES } from '../src/sim/campaign.js';
import { RAIDED } from '../src/sim/capitalraid.js';
import { SHIP_IDS, startingProgress } from '../src/sim/progress.js';
import { BOSS_DRAW } from '../src/sim/run.js';
import { warTabView } from '../src/ui/frontmapmodel.js';
import { homesOn, land, lineOn, placesOf } from '../src/ui/mapplaces.js';
import { SHAPES } from '../src/ui/mapshapes.js';

installDom();
let resized = null, stopped = 0; // the last observer's callback, and how many were let go
globalThis.ResizeObserver = class { constructor(fn) { resized = fn; } observe() {} disconnect() { stopped += 1; } };
const { drawWarMap } = await import('../src/ui/warmap.js');

const PILOTS = ['compact', 'hegemony', 'bloom', null];
/** Progress for a pilot of `side`, the campaign's line at `line` (the Compact's gain) after standing at `was`. */
const at = (side, { seed = 1, line = 0, was = null } = {}) => {
  const p = startingProgress(seed);
  return { ...p, side, war: { ...p.war, campaign: { ...p.war.campaign, line, runs: was === null ? 0 : 2, path: was === null ? [] : [was, line] } } };
};
/** The War tab's map for `progress` on a page that gives it `w` by `h`: the parts of its drawing by what they are. */
function drawn(progress, { w = 960, h = 430, ship = 'wayfarer' } = {}) {
  const parent = new FakeElement('div'), append = parent.appendChild.bind(parent);
  parent.appendChild = (c) => { c.clientWidth = w; c.clientHeight = h; return append(c); };
  const box = drawWarMap(parent, warTabView(progress), ship);
  const texts = () => box.querySelectorAll('text').map((t) => ({ text: t.textContent, x: Number(t.getAttribute('x')), y: Number(t.getAttribute('y')), size: Number(/(\d+(\.\d+)?)px/.exec(t.getAttribute('style'))[1]), fill: t.getAttribute('fill') }));
  return { box, texts, word: (name) => texts().find((t) => t.text === name) };
}

test("a front's named places are the same for its whole campaign, on the map, the front's own near the middle", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const places = placesOf(seed, 'Lorrick Verge');
    assert.deepEqual(placesOf(seed, 'Lorrick Verge'), places);
    assert.equal(places.length, 6);
    assert.equal(new Set(places.map((p) => p.name)).size, 6, 'no name twice');
    assert.ok(places.every((p) => PLACES.includes(p.name)));
    const own = places.find((p) => p.name === 'Lorrick');
    assert.ok(own && Math.abs(own.x - 0.5) < 0.1, `seed ${seed}: the front's own near its middle`);
    assert.ok(places.every((p) => p.x > 0.1 && p.x < 0.9 && p.y > 0.1 && p.y < 0.8));
  }
  assert.notDeepEqual(placesOf(1, 'Lorrick Verge'), placesOf(2, 'Lorrick Verge'));
});

test('every ship the map can draw has a shape', () => {
  const sides = ['compact', 'hegemony', 'rogue'];
  const names = [
    ...Object.keys(BOSS_DRAW).map((id) => (id === 'droneswarm' ? 'drone' : id)), ...Object.values(RAIDED), ...SHIP_IDS, // the Swarm is made of its drones
    ...sides.flatMap((s) => [`raider-${s}`, `courier-${s}`]), 'creature', 'freighter', 'station-compact', 'station-hegemony',
  ];
  for (const name of names) {
    const s = SHAPES[name];
    assert.ok(s?.body && s.lit && s.w > 0 && s.h > 0, `no shape for ${name}: run node scripts/mapshapes.mjs ${name}`);
  }
});

test('the map is a place: whoever flies, the Compact is on the left in blue, the Hegemony on the right in bronze', () => {
  const seen = PILOTS.map((side) => {
    const { word } = drawn(at(side, { line: 30 })), c = word('COMPACT'), h = word('HEGEMONY');
    assert.ok(c.x < 200 && h.x > 760, `${side}: ${c.x}, ${h.x}`);
    return [c, h];
  });
  for (const s of seen) assert.deepEqual(s, seen[0]);
});

test('each ground, its home and its places wear the colour of the side that holds them, and a place changes hands with the line', () => {
  const blue = (hex) => { const [r, , b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return b > r; };
  let changed = 0;
  for (const side of PILOTS) for (let seed = 1; seed <= 12; seed++) {
    const held = [-90, 90].map((line) => {
      const { box, texts, word } = drawn(at(side, { seed, line })), front = land(960, 430, line, side).front;
      const [near, far] = ['compact', 'hegemony'].map((id) => box.querySelector(`.war-map-ground-${id}`).getAttribute('fill'));
      assert.ok(blue(near) && !blue(far), `${side}: the grounds ${near}, ${far}`);
      assert.match(box.querySelector('.war-map-ground-compact').getAttribute('d'), /L0 430L0 0Z$/, 'the Compact\'s to the left edge');
      assert.match(box.querySelector('.war-map-ground-hegemony').getAttribute('d'), /L960 430L960 0Z$/, 'the Hegemony\'s to the right');
      assert.ok(blue(word('COMPACT').fill) && !blue(word('HEGEMONY').fill));
      const places = texts().filter((t) => PLACES.includes(t.text));
      for (const p of places) assert.equal(blue(p.fill), p.x < front(p.y), `${side}, seed ${seed}, line ${line}: ${p.text} in the colour of its ground`);
      return new Map(places.map((p) => [p.text, blue(p.fill)]));
    });
    for (const [name, was] of held[0]) if (held[1].get(name) === !was) changed += 1;
  }
  assert.ok(changed > 40, `places that changed hands: ${changed}`);
});

test("most of a front's places show, its own above all, and open space and the Bloom are named", () => {
  for (const [w, h, least] of [[960, 430, 4], [343, 257, 3]]) for (const side of PILOTS) {
    let own = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const p = at(side, { seed, line: 18, was: 6 }), { box, texts, word } = drawn(p, { w, h });
      const shown = texts().filter((t) => PLACES.includes(t.text));
      assert.ok(shown.length >= least, `${w} by ${h}, ${side}, seed ${seed}: ${shown.length} places`);
      assert.ok(word('OPEN SPACE') && word('THE BLOOM') && box.querySelectorAll('.war-map-strip').length === 2);
      own += Boolean(word(p.war.campaign.front.name.split(' ')[0]));
    }
    assert.ok(own >= 38, `${w} by ${h}, ${side}: the front's own in ${own} of 40`);
  }
});

test('the line stands where it stands in the galaxy: a gain for the Hegemony moves it left, whoever looks', () => {
  assert.equal(lineOn(30, 'compact'), 30);
  assert.equal(lineOn(30, 'hegemony'), -30);
  const front = (line) => land(960, 430, line, null).front(200);
  assert.ok(front(-50) < front(0) && front(0) < front(50));
  const lines = PILOTS.map((side) => drawn(at(side, { line: -40 })).box.querySelector('.war-map-line').getAttribute('d'));
  assert.equal(new Set(lines.slice(0, 2)).size, 1, 'both navies see one line');
  assert.equal(lines[3], lines[0], 'and one of no side');
  assert.ok(Number(/M([\d.]+)/.exec(lines[0])[1]) < front(0));
});

test('you stand beside your own home, in white, looking at the rival; a pilot of no side is not on the War tab', () => {
  for (const [side, dx] of [['compact', 1], ['hegemony', -1], ['bloom', 1]]) {
    const { box, word } = drawn(at(side), { ship: 'gunship' }), you = word('You'), home = homesOn(land(960, 430, 0, side), side)[side];
    assert.ok((you.x - home.x) * dx > 50 && (you.x - home.x) * dx < 100, `${side}: ${you.x} beside ${home.x}`);
    assert.equal(you.fill, '#ffffff');
    const [, x] = /scale\((-?[\d.]+)/.exec(box.querySelector('.war-map-you').getAttribute('transform'));
    assert.equal(Math.sign(Number(x)), dx, `${side}: its bow to the rival`);
    assert.equal(box.querySelector('.war-map-you').children[0].getAttribute('d'), SHAPES.gunship.body, 'the ship you fly');
  }
  const none = drawn(at(null));
  assert.equal(none.word('You'), undefined);
  assert.equal(none.box.querySelector('.war-map-you'), null);
  assert.deepEqual(PILOTS.filter((side) => drawn(at(side)).word('YOUR HIVE')), ['bloom']);
});

test('where the line stood before the last run is a dashed line, only when it moved', () => {
  assert.equal(drawn(at('compact')).box.querySelector('.war-map-was'), null, 'no run yet');
  assert.equal(drawn(at('compact', { line: 8, was: 8 })).box.querySelector('.war-map-was'), null, 'not moved');
  for (const side of ['compact', 'hegemony']) {
    const { box } = drawn(at(side, { line: 20, was: 5 })), x = (cls) => Number(/M([\d.]+)/.exec(box.querySelector(cls).getAttribute('d'))[1]);
    assert.ok(x('.war-map-was') < x('.war-map-line'), `${side}: the Compact gained, so it stood further left`);
  }
});

test('no name covers another, a home, you or the line, at any size, wherever the line stands', () => {
  const box = (t) => { const half = (t.text.length * t.size * 0.62) / 2; return { ...t, half, top: t.y - t.size * 0.75, foot: t.y + 2 }; };
  for (const [w, h] of [[960, 430], [640, 287], [343, 257], [300, 225]]) for (const side of PILOTS) for (const line of [-99, -40, 0, 25, 99]) for (let seed = 1; seed <= 12; seed++) {
    const { texts } = drawn(at(side, { seed, line, was: line - 9 }), { w, h }), all = texts().map(box), L = land(w, h, line, side), was = land(w, h, Math.max(-100, line - 9), side);
    const where = `${w} by ${h}, ${side}, line ${line}, seed ${seed}`;
    all.forEach((a, i) => {
      assert.ok(a.x - a.half >= 0 && a.x + a.half <= w && a.top >= 0 && a.foot <= h, `${a.text} off the map: ${where}`);
      for (const b of all.slice(0, i)) assert.ok(Math.abs(a.x - b.x) >= a.half + b.half || a.top >= b.foot || b.top >= a.foot, `${a.text} over ${b.text}: ${where}`);
      if (!PLACES.includes(a.text)) return;
      for (const l of [L, was]) for (const y of [a.top, a.foot]) assert.ok(Math.abs(l.front(y) - a.x) >= a.half, `the line through ${a.text}: ${where}`);
    });
  }
});

test('it is drawn again when its size changes, and left alone while it is not shown', () => {
  const { box, texts } = drawn(at('compact')), svg = box.querySelector('svg');
  resized();
  assert.equal(box.querySelector('svg'), svg, 'the same size: as it was');
  box.clientWidth = box.clientHeight = 0;
  resized();
  assert.equal(box.querySelector('svg'), svg);
  box.clientWidth = 343; box.clientHeight = 257;
  resized();
  assert.equal(box.querySelectorAll('svg').length, 1);
  assert.equal(box.querySelector('svg').getAttribute('viewBox'), '0 0 343 257');
  assert.ok(texts().every((t) => t.x < 343));
});

test('a map drawn anew lets go of the one before: one size is watched at a time', () => {
  drawn(at('compact'));
  stopped = 0;
  drawn(at('compact'));
  drawn(at('hegemony'));
  assert.equal(stopped, 2);
});

test('its sentence says which ground is where, and who is recovering, the drawing hidden from a screen reader', () => {
  const said = (side) => drawn(at(side)).box.querySelector('.sr-only').textContent;
  assert.match(said('compact'), /Your Compact ground is on the left, the Hegemony's on the right\./);
  assert.match(said('hegemony'), /Your Hegemony ground is on the right, the Compact's on the left\./);
  const p = at('hegemony'), [pilot] = p.war.campaign.rosters.hegemony;
  pilot.out = 2;
  const { box } = drawn(p);
  assert.match(box.querySelector('.sr-only').textContent, new RegExp(`Recovering: ${pilot.callsign}\\.$`));
  assert.equal(box.querySelector('svg').getAttribute('aria-hidden'), 'true');
});

test("the Starwake's old road is one faint line, the same whoever flies and wherever the front has moved, under the line and every place", () => {
  const roads = PILOTS.flatMap((side) => [-40, 0, 40].map((line) => drawn(at(side, { line })).box.querySelectorAll('.war-map-road')));
  assert.ok(roads.every((r) => r.length === 1 && Number(r[0].getAttribute('opacity')) <= 0.3));
  assert.equal(new Set(roads.map(([r]) => r.getAttribute('d'))).size, 1);
  const svg = drawn(at('compact')).box.querySelector('svg'), names = svg.children.map((c) => c.getAttribute('class')), road = names.indexOf('war-map-road');
  assert.ok(road > names.lastIndexOf('war-map-ground-hegemony') && road < names.indexOf('war-map-line') && road < svg.children.findIndex((c) => c.tagName?.toLowerCase() === 'text'));
});
