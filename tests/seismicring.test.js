// The seismic charge drawn (src/render/seismicring.js): its edge where the sim's harm is, its drum and its lamps, and nothing left of it after.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { SEISMIC, createCharge, stepCharge } from '../src/sim/seismic.js';
import { SIDES, blinks, createSeismicRings } from '../src/render/seismicring.js';
import { DT } from './simkit.js';

test('the edge is drawn within 1 of where it harms, in its plane, all the way out', () => {
  const root = new Group(), rings = createSeismicRings(root), charge = createCharge({ id: 1 }), up = new Vector3(0.3, 0.9, -0.2).normalize(), { edge, body } = rings.pool[0];
  Object.assign(charge, { phase: 'ring' }); charge.up.copy(up); charge.at.set(40, -7, 12);
  const who = { id: 2, flight: { position: new Vector3() } }, out = new Vector3(1, 0, 0).cross(up).normalize();
  let harmed = null;
  const io = { ships: (each) => each(who), rocks() {}, breaks() {}, size: () => 0.01, hurt: (w, amount, at) => { harmed = at.clone(); } };
  for (const far of [20, 100, 250, 400]) {
    charge.met.clear(); harmed = null;
    who.flight.position.copy(charge.at).addScaledVector(out, far);
    while (!harmed) stepCharge(charge, DT, io);
    rings.begin(); rings.add(charge, 0); rings.end(); edge.updateMatrixWorld(true);
    const r = edge.material.uniforms.uR.value, sag = r * (1 - Math.cos(Math.PI / SIDES)), local = edge.worldToLocal(harmed.clone());
    assert.ok(edge.visible && !body.visible);
    assert.ok(Math.abs(local.y) < 0.01 && Math.abs(Math.hypot(local.x, local.z) - r) + sag < 1 + SEISMIC.speed * DT, `${far}: harm at ${Math.hypot(local.x, local.z)}, drawn at ${r}`);
    assert.ok(Math.abs(r - charge.r) + sag < 1);
  }
});
test('a drum whose lamps blink faster, dark in the silence, and nothing once it is over or cleared away', () => {
  const root = new Group(), rings = createSeismicRings(root), charge = createCharge({ id: 1 }), { edge, body } = rings.pool[0], lamp = body.material.uniforms.uLamp;
  const draw = (phase, t) => { Object.assign(charge, { phase, t }); rings.begin(); rings.add(charge, 0); rings.end(); return [body.visible, edge.visible]; };
  assert.deepEqual(draw('roll', SEISMIC.fuse), [true, false]);
  assert.equal(lamp.value, 1);
  const turns = (from, to) => { let n = 0; for (let a = from; a < to; a += 0.005) if (blinks(a) !== blinks(a + 0.005)) n++; return n; };
  assert.ok(turns(0.75, 1.5) > 1.8 * turns(0, 0.75));
  assert.deepEqual(draw('hush', 0.1), [true, true]);
  assert.equal(lamp.value, 0);
  assert.equal(edge.material.uniforms.uLight.value, 0);
  assert.deepEqual(draw(null, 0), [false, false]);
  rings.dispose();
  assert.equal(root.children.length, 0);
});
