// The navies' destroyers as drawn (src/gen/shipkit/destroyers.js, src/render/destroyerview.js; docs/superpowers/specs/2026-12-31-destroyers-design.md §7).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DESTROYERS, MUZZLES } from '../src/gen/shipkit/destroyers.js';
import { get } from '../src/render/kitbuild.js';
import { NEAR, createDestroyers } from '../src/render/destroyerview.js';

globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };

const SIDES = ['hegemony', 'compact'], V = THREE.Vector3, FAR = new V(0, 0, NEAR + 1), CLOSE = new V(0, 0, NEAR - 1);
const HELD = { hegemony: ['gun', 'plate-r1', 'plate-l3', 'engine-r', 'engine-l'], compact: ['dish', 'rack-r', 'rack-l', 'engine-r', 'engine-l'] }; // some of what can be shot off
const drawn = (warship) => get({ warship }, true);
const triangles = ({ geometry }) => (geometry.index?.count ?? geometry.attributes.position.count) / 3;
const stand = (side) => {
  const root = new THREE.Group(), all = createDestroyers(root, new V(0, 0, -1));
  return { root, all, ship: all.add(side, { position: new V(), quaternion: new THREE.Quaternion() }) };
};

for (const side of SIDES) {
  test(`the ${side}'s: at most 14,000 triangles whole and 6,000 from afar, which moves by the same fittings`, () => {
    const near = drawn(DESTROYERS[side]), far = drawn(DESTROYERS[side].far);
    assert.ok(triangles(near) <= 14000, `${triangles(near)} whole`);
    assert.ok(triangles(far) <= 6000, `${triangles(far)} from afar`);
    assert.deepEqual(far.parts.map((p) => p.name), near.parts.map((p) => p.name));
    const dials = (shape) => [...new Set(shape.acts.slice(1).map((a) => a.dial))].sort();
    assert.deepEqual(dials(far), dials(near));
    assert.equal(dials(near).length, DESTROYERS[side].fittings.length, 'a fitting nothing is drawn of');
  });

  test(`the ${side}'s is drawn whole near by and cheap farther off`, () => {
    const { all, ship } = stand(side), whole = ship.hull.geometry;
    all.update(0.1, 0, 'high', FAR);
    assert.notEqual(ship.hull.geometry, whole);
    all.update(0.1, 0, 'high', CLOSE);
    assert.equal(ship.hull.geometry, whole);
    all.dispose();
  });

  test(`what is shot off the ${side}'s burns, and mended it is there again`, () => {
    const { all, ship } = stand(side);
    ship.pose();
    const shown = () => JSON.stringify(ship.hull.material.userData.u, (k, v) => (v?.isTexture ? null : k === 'uWound' ? v.value.map((w) => w.w) : v)), whole = shown();
    for (const name of HELD[side]) {
      ship.hurt(name);
      assert.notEqual(shown(), whole, `${name} is seen to go`);
      assert.ok(ship.fittings[name].gone && ship.fires.length > 0, name);
      ship.mend(name);
      assert.ok(!ship.fittings[name].gone && ship.fires.length === 0, name);
      assert.equal(shown(), whole, `${name} stands as it did`);
    }
    const piece = ship.throwOff(HELD[side][0]);
    assert.ok(piece.object.isObject3D && ship.fittings[HELD[side][0]].gone);
    piece.dispose();
    all.dispose();
  });
}

test('a rack shot off takes its lamps with it', () => {
  const { all, ship } = stand('compact');
  ship.hurt('rack-r');
  assert.ok(ship.fittings['cells-r'].gone && !ship.fittings['cells-l'].gone);
  ship.mend('rack-r');
  assert.ok(!ship.fittings['cells-r'].gone);
  all.dispose();
});

test('each shot has its own way out: a hatch for each of eight missiles, a cell for each of six drones', () => {
  assert.equal(new Set(MUZZLES.compact.hatches.map(String)).size, 8);
  assert.equal(new Set(MUZZLES.compact.drones.map(String)).size, 6);
  const { boundingBox: box } = (() => { const { geometry } = drawn(DESTROYERS.hegemony); geometry.computeBoundingBox(); return geometry; })();
  assert.ok(MUZZLES.hegemony.gun[2] < box.min.z + 15 && MUZZLES.hegemony.charge[2] > 0, 'the gun fires at the bow, the charge drops astern');
});
