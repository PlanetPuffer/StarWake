// The smoke of a big missile (src/render/ribbons.js): bright at its motor, thin to nothing at its far end and, its motor stopped, from its front; no corners in a turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRibbons } from '../src/render/ribbons.js';
import { DT } from './simkit.js';

/** One missile at 90, `wide`, its way `way(t)` each step; `seen()` is its trail as it is drawn, from its head: where, and how much of it is there. */
function flown(way, wide = 1) {
  const scene = new THREE.Group(), ribbons = createRibbons(scene, {}), o = { index: 1, serial: 1, pos: new THREE.Vector3(), prev: new THREE.Vector3() };
  const mesh = scene.getObjectByName('missileRibbons'), g = mesh.geometry, out = new THREE.Vector3();
  let t = 0;
  return { mesh,
    fly(seconds) { for (const until = t + seconds; t < until; t += DT) { o.prev.copy(o.pos); o.pos.addScaledVector(way(t, out), 90 * DT); ribbons.follow(o, o.pos, wide); ribbons.update(DT); } },
    rest(seconds) { for (let s = 0; s < seconds; s += DT) ribbons.update(DT); },
    seen() {
      const { position, age, left } = g.attributes, last = g.index.getX(g.drawRange.count - 1);
      return Array.from({ length: Math.ceil((last + 1) / 2) }, (_, i) => ({ at: new THREE.Vector3().fromBufferAttribute(position, i * 2), there: left.getX(i * 2) * Math.max(0, 1 - age.getX(i * 2)) }));
    } };
}
const ahead = (t, out) => out.set(0, 0, -1);

test('a trail is whole at its motor and thins to nothing at its far end, however short it still is', () => {
  for (const wide of [1, 2.6]) for (const seconds of [0.3, 1, 4]) {
    const d = flown(ahead, wide);
    d.fly(seconds);
    const all = d.seen();
    assert.ok(all[0].there > 0.95, `${all[0].there} at its head after ${seconds} s`);
    assert.ok(all.at(-1).there < 0.01, `${all.at(-1).there} at its end after ${seconds} s`);
    for (let i = 1; i < all.length; i++) assert.ok(all[i].there <= all[i - 1].there + 1e-6, 'less and less of it');
  }
});

test('its motor stopped, it goes from the front first, and then altogether', () => {
  const d = flown(ahead, 2.6);
  d.fly(3);
  const was = d.seen();
  d.rest(0.15);
  const now = d.seen(), mid = Math.floor(now.length / 2);
  assert.ok(now[0].there < 0.01, `${now[0].there} left at its front`);
  assert.ok(now[mid].there > was[mid].there * 0.5, 'its middle still there');
  d.rest(1);
  assert.equal(d.mesh.visible, false);
});

test('a turn of a radian a second has no corner in it', () => {
  const d = flown((t, out) => out.set(Math.sin(t), 0, -Math.cos(t)), 2.6);
  d.fly(3);
  const at = d.seen().map((p) => p.at), one = new THREE.Vector3(), two = new THREE.Vector3();
  let most = 0;
  for (let i = 1; i < at.length - 1; i++) {
    one.subVectors(at[i], at[i - 1]); two.subVectors(at[i + 1], at[i]);
    if (one.length() > 0.01 && two.length() > 0.01) most = Math.max(most, one.angleTo(two));
  }
  assert.ok(most < 0.07, `${((most * 180) / Math.PI).toFixed(1)} degrees in one step`);
});

test('its far end creeps off as it flies, and never by leaps', () => {
  const d = flown(ahead, 2.6);
  d.fly(4);
  const there = (z) => { const all = d.seen(); const i = all.findIndex((p) => p.at.z > z); return i < 0 ? 0 : all[i].there; };
  const spot = d.seen()[30].at.z;
  let was = there(spot), leap = 0;
  for (let i = 0; i < 90; i++) { d.fly(DT); const now = there(spot); leap = Math.max(leap, Math.abs(was - now)); was = now; }
  assert.ok(leap < 0.06, `${leap.toFixed(3)} gone in one frame`);
});
