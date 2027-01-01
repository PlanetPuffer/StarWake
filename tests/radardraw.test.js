import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { RADAR_RANGE, createBlips, createPlace, radarBlips, radarPlace } from '../src/ui/radarmodel.js';
import { createRadar } from '../src/ui/radar.js';
import { COMET, FLARE } from '../src/sim/spaceevents.js';
import { SIDE_MARKS, sidesPresent } from '../src/ui/sidemarks.js';

/** Just enough of an SVG element for the drawer: its attributes, its style, its children in order. */
class FakeElement {
  constructor() { this.attrs = {}; this.style = {}; this.children = []; }
  setAttribute(k, v) {
    if (k === 'style') for (const decl of String(v).split(';')) { const [prop, val] = decl.split(':'); this.style[prop.trim()] = val.trim(); }
    else this.attrs[k] = String(v);
  }
  getAttribute(k) { return this.attrs[k]; }
  appendChild(c) { this.children.push(c); }
  prepend(c) { this.children.unshift(c); }
}
globalThis.document ??= { createElementNS: () => new FakeElement() };

const SIDES = ['compact', 'hegemony', 'bloom', 'rogue'];
const ship = (x, z, side) => ({ alive: true, hidden: false, mount: null, grounded: false, kit: null, side, palette: { glow: 0x123456 }, flight: { position: new Vector3(x, 0, z) } });
const missile = (z) => ({ active: true, kind: 'missile', owner: 'enemy', pos: new Vector3(0, 0, z) });
const level = { position: new Vector3(), quaternion: new Quaternion() };

/** The element of class `cls` under `e`, depth first. */
const find = (e, cls) => (e.attrs.class === cls ? e : e.children.map((c) => find(c, cls)).find(Boolean));

/** A radar drawing the field each frame: its blip elements in DOM order, its legend, and a frame step. */
function drawn(ordnance, incoming) {
  const parent = new FakeElement();
  const radar = createRadar(parent);
  const sim = { player: { alive: true, side: null }, wing: [], freighters: [], pods: [], boss: null, pickups: [], scan: 0, enemies: SIDES.map((side, i) => ship(i * 50, -200, side)), ordnance: { forEachActive: (fn) => ordnance.forEach(fn) } };
  const out = createBlips();
  const blips = find(parent, 'radar').children.filter((e) => e.attrs.class?.startsWith('blip'));
  const legend = find(parent, 'radar-legend');
  return { sim, blips, legend, frame: () => radar.update(out, radarBlips(sim, level, incoming, out), sidesPresent(sim), sim.player.side) };
}
const shown = (blips) => blips.filter((e) => e.style.display !== 'none');

test('the first blips are drawn last, on top; the slots left over are hidden', () => {
  const hunting = missile(-100);
  const { blips, frame } = drawn([hunting], [{ missile: hunting }]);
  frame();
  const on = shown(blips);
  assert.equal(on.length, 5);
  assert.equal(on.at(-1).attrs.class, 'blip homing');
  assert.equal(on.at(-1), blips.at(-1));
});

test('a blip keeps its element while blips after it come and go, so the red blip’s blink is not restarted', () => {
  const hunting = missile(-100);
  const ordnance = [hunting];
  const { blips, frame } = drawn(ordnance, [{ missile: hunting }]);
  frame();
  const before = shown(blips).map((e) => ({ e, d: e.attrs.d, color: e.style.color, cls: e.attrs.class }));
  ordnance.push(missile(-300)); // a missile fired: one more blip, after the rest
  frame();
  for (const { e, d, color, cls } of before) assert.deepEqual([e.attrs.d, e.style.color, e.attrs.class], [d, color, cls]);
  assert.equal(shown(blips).length, before.length + 1);
  ordnance.pop();
  frame();
  for (const { e, d, color, cls } of before) assert.deepEqual([e.attrs.d, e.style.color, e.attrs.class, e.style.display], [d, color, cls, '']);
  assert.equal(shown(blips).length, before.length);
});

test('a blip that takes another’s path takes its shape, colour and look too', () => {
  const ordnance = [];
  const { sim, blips, frame } = drawn(ordnance, []);
  sim.pickups = [{ alive: true, kind: 'hull', pos: new Vector3(0, 0, -50) }];
  frame();
  const look = (e) => [e.attrs.d, e.style.color, e.attrs.class];
  const before = shown(blips).map(look); // the drop first (drawn under), then the four ships, the first last
  sim.enemies.splice(1, 1); // a ship in the middle of the list dies: every blip after it moves down a path
  frame();
  const after = shown(blips).map(look);
  assert.equal(after.length, before.length - 1);
  assert.deepEqual(after[0], before[0]); // the drop, a + in the hull colour, now in the path a ship held
  assert.deepEqual(look(blips.at(-4)), before[0]); // the path the fourth ship held now draws the drop…
  assert.notDeepEqual(before[0], before[1]);      // …which differs from that ship in every way drawn
  assert.deepEqual(after.slice(1), [before[1], before[2], before[4]]);
});

test('a path hidden when the count falls is shown again when it rises', () => {
  const ordnance = [missile(-300)];
  const { blips, frame } = drawn(ordnance, []);
  frame();
  const last = shown(blips)[0]; // the missile's, the lowest path in use
  ordnance.pop();
  frame();
  assert.equal(last.style.display, 'none');
  ordnance.push(missile(-300));
  frame();
  assert.equal(last.style.display, '');
});

test('a path that drew a hidden ship hollow under a scan drops the look when a plain blip takes it', () => {
  const { sim, blips, frame } = drawn([], []);
  sim.enemies[1].hidden = true;
  sim.scan = 5;
  frame();
  const path = blips.at(-2); // the second blip's: the hidden ship, hollow
  assert.equal(path.attrs.class, 'blip hollow');
  sim.scan = 0; // the scan ends: the hidden ship goes, and the third ship's blip moves into its path
  frame();
  assert.equal(path.attrs.class, 'blip');
  assert.equal(path.style.color, SIDE_MARKS.bloom.css); // the third ship's, the Bloom's
});

test('each side’s shape draws its own path, and an elite’s ring draws round it', () => {
  const { sim, blips, frame } = drawn([], []);
  frame();
  const paths = shown(blips).map((e) => e.attrs.d);
  assert.equal(new Set(paths).size, 4, 'four sides, four shapes');
  sim.enemies[0].kit = {};
  frame();
  const ringed = blips.at(-1).attrs.d;
  assert.notEqual(ringed, paths.at(-1), 'the Compact’s elite: its triangle in a ring');
  assert.ok(ringed.length > paths.at(-1).length);
});

/** The legend's shown rows: each its label and colour. */
const rows = (legend) => legend.children.filter((g) => g.style.display !== 'none').map((g) => [g.children[1].textContent, g.style.color]);

test('the legend beside the disc: a row per side present, in its colour, coming and going', () => {
  const { sim, legend, frame } = drawn([], []);
  frame();
  assert.deepEqual(rows(legend), [['COMPACT', SIDE_MARKS.compact.css], ['HEGEMONY', SIDE_MARKS.hegemony.css], ['BLOOM', SIDE_MARKS.bloom.css], ['ROGUES', SIDE_MARKS.rogue.css]]);
  sim.enemies[1].alive = false;
  sim.enemies[3].alive = false;
  frame();
  assert.deepEqual(rows(legend).map((r) => r[0]), ['COMPACT', 'BLOOM']);
  sim.wing.push({ ...ship(0, -100, null) });
  frame();
  assert.deepEqual(rows(legend).map((r) => r[0]), ['ALLIES', 'COMPACT', 'BLOOM']);
  sim.player.alive = false;
  frame();
  assert.deepEqual(rows(legend), []);
});

test('with no ships about there is no legend at all, not an empty plate', () => {
  const { sim, legend, frame } = drawn([], []);
  for (const e of sim.enemies) e.alive = false;
  frame();
  assert.equal(legend.style.display, 'none');
  sim.enemies[0].alive = true;
  frame();
  assert.equal(legend.style.display, '');
});

test('the legend is rewritten only when the sides present change', () => {
  const { legend, frame } = drawn([], []);
  frame();
  const label = legend.children[0].children[1];
  label.textContent = 'TOUCHED';
  frame();
  assert.equal(label.textContent, 'TOUCHED', 'the same sides: nothing written');
});

test('the legend is rewritten when only your side changes: your wing under its new name', () => {
  const { sim, legend, frame } = drawn([], []);
  sim.enemies = [ship(0, -200, 'rogue')];
  sim.wing.push(ship(0, -100, 'compact'));
  sim.player.side = 'compact';
  frame();
  assert.deepEqual(rows(legend).map((r) => r[0]), ['COMPACT', 'ROGUES']);
  sim.wing[0].side = 'hegemony';
  sim.player.side = 'hegemony';
  frame();
  assert.deepEqual(rows(legend).map((r) => r[0]), ['HEGEMONY', 'ROGUES']);
});

test('the links are drawn under the blips, clipped at the rim; the slots left over are hidden', () => {
  const parent = new FakeElement();
  const radar = createRadar(parent);
  const root = find(parent, 'radar');
  const lines = [];
  const walk = (e) => { if (e.attrs.class === 'radar-link') lines.push(e); e.children.forEach(walk); };
  walk(root);
  assert.equal(lines.length, 16);
  const group = root.children.find((e) => e.attrs['clip-path']);
  assert.equal(group.attrs['clip-path'], 'url(#radar-rim)');
  assert.ok(root.children.indexOf(group) < root.children.findIndex((e) => e.attrs.class?.startsWith('blip')), 'the links over the blips');
  radar.update(createBlips(), 0, 0, null, [{ x1: 0, y1: 0.5, x2: 0.5, y2: 1 }], 1);
  assert.deepEqual([lines[0].attrs.x1, lines[0].attrs.y1, lines[0].attrs.x2, lines[0].attrs.y2], ['0.0', '-45.0', '45.0', '-90.0']);
  assert.equal(lines[0].style.display, '');
  assert.ok(lines.slice(1).every((l) => l.style.display === 'none'));
  radar.update(createBlips(), 0, 0, null, [], 0);
  assert.equal(lines[0].style.display, 'none');
});

test("a solar flare's place is a band at its true size: dashed while it is coming, filled once it is there, gone with it", () => {
  const parent = new FakeElement(), radar = createRadar(parent), place = createPlace();
  const band = find(parent, 'radar-place'), [fill, edge] = band.children;
  const space = { kind: 'flare', phase: 'idle', from: new Vector3(-400, 90, 1000), dir: new Vector3(0, 0, -1), length: 2000 }, sim = { player: { alive: true }, space };
  const draw = (me = level) => radar.place(radarPlace(sim, me, place));
  draw();
  assert.equal(band.style.display, 'none');
  space.phase = 'warn';
  draw();
  assert.equal(band.style.display, '');
  assert.equal(band.attrs.class, 'radar-place flare');
  const xs = [...fill.attrs.d.matchAll(/[ML](-?[\d.]+) /g)].map((m) => Number(m[1]));
  assert.ok(Math.max(...xs) < 0, 'it lies on your left');
  assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - (2 * FLARE.radius * 92) / RADAR_RANGE) < 6, `${xs}`);
  space.phase = 'on';
  draw({ position: new Vector3(), quaternion: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI) }); // you turn round
  assert.equal(band.attrs.class, 'radar-place flare lit');
  assert.ok([...edge.attrs.d.matchAll(/[ML](-?[\d.]+) /g)].every((m) => Number(m[1]) > 0), 'now on your right');
  space.phase = 'over';
  draw();
  assert.equal(band.style.display, 'none');
});

test("a comet's place is its trail: from its lump, widening to its end", () => {
  const parent = new FakeElement(), radar = createRadar(parent), place = createPlace(), band = find(parent, 'radar-place');
  const space = { kind: 'comet', phase: 'on', from: new Vector3(0, 0, -400), dir: new Vector3(0, 0, 1), length: 800 };
  radar.place(radarPlace({ player: { alive: true }, space }, level, place));
  assert.equal(band.attrs.class, 'radar-place comet lit');
  const [a, b, c, d] = [...band.children[0].attrs.d.matchAll(/[ML](-?[\d.]+) /g)].map((m) => Math.abs(Number(m[1])));
  assert.ok(Math.abs(a - (COMET.near * 90) / RADAR_RANGE) < 0.1 && Math.abs(d - a) < 0.1, `${a} ${d} at the lump`);
  assert.ok(Math.abs(b - (COMET.far * 90) / RADAR_RANGE) < 0.1 && Math.abs(c - b) < 0.1, `${b} ${c} at its end`);
});

test('jammed, the disc is snow under the blips, clipped at the rim, and it is off the moment the jamming ends', () => {
  const parent = new FakeElement(), radar = createRadar(parent), kids = find(parent, 'radar').children, snow = find(parent, 'radar-snow');
  assert.ok(snow && kids.indexOf(snow) < kids.findIndex((e) => e.attrs.class?.startsWith('blip')) && kids.indexOf(snow) >= 0);
  assert.equal(snow.attrs['clip-path'], 'url(#radar-rim)');
  assert.ok(snow.children.length >= 3 && snow.children.every((e) => e.attrs.d.length > 100), 'some layers of it, each fading in its own time');
  const at = () => snow.style.display;
  assert.equal(at(), 'none');
  radar.snow(true);
  assert.equal(at(), '');
  radar.snow(false);
  assert.equal(at(), 'none');
});
