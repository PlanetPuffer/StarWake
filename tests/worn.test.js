// The worn hulls (render/worn.js): who has one, that its soot goes only where its guns are, and that nothing crosses a
// hull number.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ARSENAL } from '../src/gen/warships/arsenal.js';
import { DREADNOUGHTS, FITS } from '../src/gen/warships/dreadnought.js';
import { STORMFORT } from '../src/gen/warships/stormfort.js';
import { SLOTS } from '../src/gen/shipkit/kit.js';
import { get } from '../src/render/kitbuild.js';
import { createWarship } from '../src/render/warship.js';
import { createCruiser } from '../src/render/cruiser.js';
import { SOURCES } from '../src/render/worn.js';
import { DRAW_CRUISER } from '../src/gen/shipkit/cruisers.js';
import { createKit } from '../src/gen/shipkit/kit.js';

globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };

const materialOf = (ship) => ship.hull.material;

test('the Dreadnought and the Arsenal ask to be worn and are built so; the Storm Fort does not, and carries none of it', () => {
  for (const design of [DREADNOUGHTS[1], DREADNOUGHTS[2], DREADNOUGHTS[3], ARSENAL]) {
    const shape = get({ warship: design }, true), ship = createWarship(design);
    assert.ok(shape.geometry.attributes.sootBy, design.name);
    assert.ok(shape.soot.length > 0 && shape.soot.length <= SOURCES);
    assert.ok(materialOf(ship).userData.u.uMarks.value, 'its marks are drawn by the time it is built');
    assert.equal(materialOf(ship).defines.WORN, '');
    ship.dispose();
  }
  const shape = get({ warship: STORMFORT }, true), fort = createWarship(STORMFORT);
  assert.equal(shape.soot, null);
  assert.equal(shape.geometry.attributes.sootBy, undefined);
  assert.equal(materialOf(fort).defines.WORN, undefined);
  fort.dispose();
});

test('a cruiser is worn, near and far, and its far shape reads the same sources as its near one', () => {
  for (const draw of Object.values(DRAW_CRUISER)) {
    const [near, far] = [true, false].map((fine) => { const k = createKit({ fine }); draw(k); return k.engines.map((e) => e.slice(0, 5)); }); // place and size; the far kit has no moving part
    assert.deepEqual(far, near);
  }
  for (const design of ['vigil', 'bombard']) {
    const ship = createCruiser(design);
    assert.ok(ship.object.children[0].geometry.attributes.sootBy, design);
    ship.dispose();
  }
});

test('a ring with no gun on it blackens nothing with its muzzle', () => {
  for (const fit of [1, 2, 3]) {
    const muzzles = get({ warship: DREADNOUGHTS[fit] }, true).soot.filter((s) => s.gun && s.at[0] > 1);
    assert.equal(muzzles.length, FITS[fit].guns.length, `form ${fit}`);
  }
});

test('nothing crosses the hull number: from outside, every part of it is the first thing seen', () => {
  const mark = SLOTS.indexOf('mark');
  for (const fit of [1, 2, 3]) {
    const design = DREADNOUGHTS[fit], { position, slot, part } = get({ warship: design }, true).geometry.attributes;
    const triangle = (v) => new THREE.Triangle(...[0, 1, 2].map((i) => new THREE.Vector3().fromBufferAttribute(position, v + i).multiplyScalar(design.unit)));
    const marks = [], others = [];
    for (let v = 0; v < position.count; v += 3) (slot.getX(v) === mark ? marks : others).push(v);
    assert.ok(marks.length > 0);
    let seen = 0;
    for (const v of marks) {
      const t = triangle(v), normal = t.getNormal(new THREE.Vector3()), mid = t.getMidpoint(new THREE.Vector3()), side = Math.sign(mid.x);
      if (normal.x * side < 0.8) continue; // its face, not its edges
      const box = new THREE.Box3().setFromPoints([t.a, t.b, t.c]).expandByScalar(0.1);
      const near = others.filter((o) => part.getX(o) < 0).map(triangle).filter((o) => { const b = new THREE.Box3().setFromPoints([o.a, o.b, o.c]); return b.max.z > box.min.z && b.min.z < box.max.z && b.max.y > box.min.y && b.min.y < box.max.y && b.max.x * side > 0; });
      for (const [a, b, c] of [[1 / 3, 1 / 3, 1 / 3], [0.8, 0.1, 0.1], [0.1, 0.8, 0.1], [0.1, 0.1, 0.8]]) {
        const at = new THREE.Vector3().addScaledVector(t.a, a).addScaledVector(t.b, b).addScaledVector(t.c, c);
        const ray = new THREE.Ray(at.clone().setX(at.x + side * 20), new THREE.Vector3(-side, 0, 0)), hit = new THREE.Vector3();
        const over = near.some((o) => ray.intersectTriangle(o.a, o.b, o.c, false, hit) && hit.distanceTo(ray.origin) < ray.origin.distanceTo(at) - 1e-3);
        assert.ok(!over, `form ${fit}: something stands over the number at ${at.toArray().map((n) => n.toFixed(1))}`);
        seen++;
      }
    }
    assert.ok(seen > 40);
  }
});
