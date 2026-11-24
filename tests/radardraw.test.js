import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { createRadar } from '../src/ui/radar.js';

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

const ship = (x, z, glow) => ({ alive: true, hidden: false, mount: null, grounded: false, kit: null, palette: { glow }, flight: { position: new Vector3(x, 0, z) } });
const missile = (z) => ({ active: true, kind: 'missile', owner: 'enemy', pos: new Vector3(0, 0, z) });
const level = { position: new Vector3(), quaternion: new Quaternion() };

/** A radar drawing the field each frame: its blip elements in DOM order, and a frame step. */
function drawn(ordnance, incoming) {
  const parent = new FakeElement();
  const radar = createRadar(parent);
  const sim = { player: { alive: true }, wing: [], boss: null, pickups: [], scan: 0, enemies: Array.from({ length: 4 }, (_, i) => ship(i * 50, -200, 0x100000 + i)), ordnance: { forEachActive: (fn) => ordnance.forEach(fn) } };
  const out = createBlips();
  const blips = parent.children[0].children.filter((e) => e.attrs.class?.startsWith('blip'));
  return { blips, frame: () => radar.update(out, radarBlips(sim, level, incoming, out)) };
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

test('a blip keeps its element while the count changes, so the red blip’s blink is never restarted', () => {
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
