// The war round two armies as it is drawn (src/render/groundwar.js, wararound.js), with no GPU: what is kept of who falls, and what is lit.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SLOTS, createKit } from '../src/gen/shipkit/kit.js';
import { ATTACKERS, MOUNT, onField } from '../src/gen/shipkit/vehicles.js';
import { createWarView } from '../src/render/groundwar.js';
import { warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';

test("a mast's lamp is in its holder's own colour on High and on Low, where nothing brighter than white is drawn", () => {
  const sim = warSim(), root = new THREE.Group(), uniform = () => ({ value: new THREE.Vector3(0, 1, 0) }), c = new THREE.Color(), { places } = sim.groundFight;
  const view = createWarView(sim, root, new THREE.Vector3(0, 1000, 0), { sheet: null, air: { uSunDir: uniform(), uZenith: uniform(), uHorizon: uniform() } }), lamps = root.children.find((m) => m.name === 'lamps');
  for (const quality of ['high', 'low']) {
    view.update(DT, 0, quality, [], () => null);
    for (const [i, { side }] of places.entries()) {
      if (!side) continue;
      lamps.getColorAt(i, c);
      const [r, g, b] = c.toArray().map((v) => Math.min(1, v)), most = side === 'compact' ? b : r;
      if (quality === 'low') assert.ok(most === 1 && g < 0.6, `${side}: ${[r, g, b]}`);
      else assert.ok(Math.max(...c.toArray()) > 3);
    }
  }
});

test('a hulk is left where each vehicle fell, each that lives has its shadow and its navy\'s light under it, the ground goes up where its shells land, and nothing grows without end', () => {
  const sim = warSim({ seed: 4 }), root = new THREE.Group(), uniform = () => ({ value: new THREE.Vector3(0, 1, 0) });
  sim.invincible = true;
  const view = createWarView(sim, root, new THREE.Vector3(0, 1000, 0), { sheet: null, air: { uSunDir: uniform(), uZenith: uniform(), uHorizon: uniform() } });
  const hulks = root.children.filter((m) => m.name === 'hulks'), lights = root.children.find((m) => m.name === 'war lights'), drawn = root.children.length, old = hulks.map((m) => m.count), fell = new Set();
  const shells = root.children.find((m) => m.material?.uniforms?.uShell).material.uniforms.uShell.value, thrown = () => shells.map((q) => q.toArray());
  const standing = () => { const { armies, places } = sim.groundFight; return armies.reduce((n, a) => n + a.driven.list.filter((v) => v.ship.alive).length, 0) + places.flatMap((p) => [p.gun, p.bunker]).filter((e) => e?.alive).length; };
  let burning = 0, kicked = 0, blown = 0;
  for (let i = 0; i < 200 / DT; i++) {
    for (const a of sim.groundFight.armies) for (const { ship } of a.driven.list) if (!ship.alive) fell.add(ship);
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) { if (ev.type === 'explode') fell.add(ev.id); if (ev.type === 'shellLands') kicked++; const were = thrown(); view.handle(ev); if (ev.type === 'explode' && ev.role === 'vehicle') { blown++; assert.notDeepEqual(thrown(), were, 'earth goes up with a vehicle'); } }
    view.update(DT, i * DT, 'high', [], () => null);
    if (i % 60 === 0) assert.equal(lights.geometry.instanceCount, standing(), 'a light under each, however many drive');
    burning = Math.max(burning, root.children.find((m) => m.name === 'wreckfire').geometry.instanceCount);
  }
  const dust = root.children.find((m) => m.name === 'war smoke').geometry.attributes.aAt.array;
  assert.ok(Array.from(dust).filter((v, i) => i % 4 === 3 && v > 190).length > 5, 'dust behind who drives');
  assert.ok(kicked > 30, `${kicked} tank shells came down`);
  assert.ok(blown > 5, `${blown} vehicles went up`);
  assert.equal(root.children.length, drawn);
  assert.ok(fell.size > 6 && hulks.some((m, k) => m.count > old[k]), 'hulks of this hour');
  assert.ok(burning >= 3);
  for (const m of hulks) for (const v of m.instanceMatrix.array) assert.ok(Number.isFinite(v));
  // Burnt out, a weapon is the browns its hull is.
  const count = (list, is) => { let n = 0; for (let i = 0; i < list.count; i++) if (is(list.getX(i))) n++; return n; }, rising = (list) => list.sort((a, b) => a - b);
  const forms = ['compact', 'hegemony'].flatMap((side) => ['tank', 'siegegun', 'flaktank', 'rack', 'shield', 'greatrockets', 'arcgun'].map((kind) => { const k = createKit(); ATTACKERS[`${side} ${onField(side, kind)}`].draw(k); return k.finish().attributes.slot; }));
  for (const [own, hex] of [['body', 0x3a322d], ['patch', 0x4a3f37]]) {
    const brown = new THREE.Color(hex).r;
    assert.deepEqual(rising(hulks.map((m) => count(m.geometry.attributes.color, (r) => Math.abs(r - brown) < 1e-6))), rising(forms.map((slot) => count(slot, (n) => SLOTS[n] === own || SLOTS[n] === MOUNT[own]))), own);
  }
  const { armies, places } = sim.groundFight, alive = standing();
  assert.equal(lights.geometry.instanceCount, alive);
  // Whose each is, and as large as what stands in it: a flak tank's the smallest, a heavy one's the largest; a post's is a ring.
  const { aAt, aFoot } = lights.geometry.attributes, under = (p) => { for (let i = 0; i < alive; i++) if (Math.hypot(aAt.getX(i) - p.x, aAt.getZ(i) - p.z) < 0.01) return i; return assert.fail('no light under it'); };
  const sizes = armies.flatMap((a) => a.driven.list.filter((v) => v.ship.alive).map((v) => { const i = under(v.ship.flight.position); assert.equal(aAt.getW(i), a.side === 'compact' ? 1 : -1); return [v.kind, aFoot.getX(i) * aFoot.getY(i)]; }));
  const sizeOf = (kind) => sizes.find(([k]) => k === kind)?.[1], ORDER = ['flaktank', 'tank', 'rack', 'siegegun', 'shield'].filter(sizeOf);
  assert.ok(ORDER.length >= 3);
  for (let i = 1; i < ORDER.length; i++) assert.ok(sizeOf(ORDER[i]) > sizeOf(ORDER[i - 1]), `${ORDER[i]} over ${ORDER[i - 1]}`);
  for (const e of places.flatMap((p) => [p.gun, p.bunker]).filter((e) => e?.alive)) { const i = under(e.flight.position); assert.ok(aFoot.getX(i) > 5); assert.equal(aFoot.getY(i), 0); }
  // Each lies under its own, on the ground: whatever stands on the hull is over it.
  for (let i = 0; i < alive; i++) assert.ok(Math.abs(aAt.getY(i) - sim.terrain.surfaceAt(aAt.getX(i), aAt.getZ(i))) < 0.01);
});
