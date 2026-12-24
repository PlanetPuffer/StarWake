// The Grafter's tendril and stolen guns as drawn (src/render/lash.js), its marks on the HUD and the one word for a new gun.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stubCanvas } from './kithull.js';
import { arena, controls, placeAhead, run } from './simkit.js';
import { buy, shipStats, startingProgress } from '../src/sim/progress.js';
import { createLash } from '../src/render/lash.js';
import { rackMarks } from '../src/ui/deckmodel.js';
import { messageFor } from '../src/ui/messages.js';

stubCanvas();
const DT = 1 / 60;
const owned = buy({ ...startingProgress(7), credits: 100000, side: 'bloom', standing: { bloom: { points: 60 } } }, { kind: 'ship', id: 'grafter' }).progress;
const grafter = (perks = []) => arena({}, {}, 5, { ship: shipStats({ ...owned, mastery: { grafter: { points: 60, perks } } }, 'grafter') });

/** A Grafter in the arena with its view: `frame(quality)` flies and draws one frame, `names()` what is in the scene and seen. */
function view(sim) {
  const root = new THREE.Group(), ship = new THREE.Group(), camera = new THREE.PerspectiveCamera(70, 1.6, 0.1, 1000);
  root.add(ship);
  const lash = createLash(sim, root, (e) => e.flight);
  const seen = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const names = () => { const all = []; root.traverse((o) => { if (o.isMesh && seen(o)) all.push(o.parent.name || o.name); }); return all.sort(); };
  const frame = (quality = 'high', dt = DT) => {
    const events = run(sim, DT, () => controls(sim));
    for (const ev of events) if (ev.type === 'gunTaken') lash.taken(ev);
    ship.position.copy(sim.player.flight.position);
    ship.quaternion.copy(sim.player.flight.quaternion);
    camera.position.copy(ship.position).add(new THREE.Vector3(0, 3, 11));
    lash.sync(ship, dt, quality);
    lash.draw(camera, 1000);
    return events;
  };
  return { root, ship, lash, frame, names };
}
function dying(sim, role, d = 40) {
  const e = sim.spawnEnemy(role, new THREE.Vector3(0, 0, -60));
  e.stun = 1e3;
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.hullMax = 1e4;
  e.dmg.hull = 4e3;
  placeAhead(sim, e, d + e.radius + sim.player.radius, 0);
  return e;
}

test('nothing is drawn until it holds something; then one cord, the gun on its way, and the gun on its knot', () => {
  const sim = grafter(), v = view(sim), e = dying(sim, 'dart');
  v.lash.sync(v.ship, DT, 'high');
  assert.deepEqual(v.names(), []);
  assert.equal(v.lash.out, false);
  let taken = null;
  for (let i = 0; i < 90 && !taken; i++) {
    placeAhead(sim, e, 40 + e.radius + sim.player.radius, 0);
    taken = v.frame().find((ev) => ev.type === 'gunTaken');
    if (!taken && sim.rack.prey) { assert.deepEqual(v.names(), ['tendril']); assert.ok(v.lash.out, 'its bow is open'); }
  }
  assert.ok(taken, 'torn off');
  e.dmg.hull = e.dmg.hullMax;
  assert.deepEqual(v.names(), ['stolen', 'tendril'], 'the gun comes in along the cord');
  for (let i = 0; i < 90; i++) v.frame();
  assert.deepEqual(v.names(), ['stolen']);
  assert.equal(v.ship.children.length, 1, 'it rides on the ship');
  assert.equal(v.lash.out, false);
  v.lash.dispose();
  assert.equal(v.ship.children.length, 0);
  assert.deepEqual(v.root.children, [v.ship]);
});

test('its cord ends on the ship it holds, and is as many corners on Low, only stiller', () => {
  const sim = grafter(), v = view(sim), e = dying(sim, 'dart', 60);
  for (let i = 0; i < 20; i++) v.frame('low');
  const cord = v.root.children.find((o) => o.name === 'tendril'), at = cord.geometry.attributes.position, tip = tipOf(v);
  assert.ok(tip.distanceTo(e.flight.position) < 0.5, `${tip.distanceTo(e.flight.position)} from it`);
  const middle = new THREE.Vector3().fromBufferAttribute(at, Math.floor(at.count / 2)), line = new THREE.Line3(v.ship.position, e.flight.position);
  assert.ok(line.closestPointToPoint(middle, true, new THREE.Vector3()).distanceTo(middle) < 1.5, 'straight on Low');
});

/** Where the cord of `v` ends. */
const tipOf = (v) => {
  const at = v.root.children.find((o) => o.name === 'tendril').geometry.attributes.position, tip = new THREE.Vector3();
  for (let i = at.count - 7; i < at.count; i++) tip.add(new THREE.Vector3().fromBufferAttribute(at, i).divideScalar(7));
  return tip;
};
test('it takes hold of the next ship while the last gun is still on its way in, which comes in without it', () => {
  const sim = grafter(), v = view(sim), e = dying(sim, 'dart');
  let taken = null;
  for (let i = 0; i < 90 && !taken; i++) taken = v.frame().find((ev) => ev.type === 'gunTaken');
  assert.ok(taken);
  const next = dying(sim, 'gunboat', 60);
  for (let i = 0; i < 14; i++) v.frame();
  assert.equal(sim.rack.prey, next);
  assert.deepEqual(v.names(), ['stolen', 'tendril']);
  assert.ok(tipOf(v).distanceTo(next.flight.position) < 0.5, `${tipOf(v).distanceTo(next.flight.position)} from it`);
  for (let i = 0; i < 25; i++) v.frame();
  assert.equal(sim.rack.prey, next, 'pulling yet');
  assert.equal(v.ship.children.length, 1, 'the first gun is on its knot');
  e.alive = false;
  next.alive = false;
  for (let i = 0; i < 60; i++) v.frame();
  assert.equal(v.lash.out, false);
});

test('what it wears as a sector starts is grown already, turns as the sim turns it, and fades with the cloak', () => {
  const sim = grafter(), v = view(sim);
  sim.rack.guns = ['repeater', null, 'launcher'].map((kind) => kind && { kind, paint: null });
  v.lash.sync(v.ship, DT, 'high');
  const [left, spine] = v.ship.children;
  assert.equal(v.ship.children.length, 2);
  assert.ok(left.scale.x === spine.scale.x && left.scale.x > 0.5);
  assert.deepEqual(left.position.toArray(), sim.player.plan.pivots[0].at);
  const material = left.children[0].material;
  assert.equal(material.opacity, 1);
  sim.player.cloaked = true;
  v.lash.sync(v.ship, DT, 'high');
  assert.ok(material.opacity < 0.6 && material.transparent);
  sim.player.cloaked = false;
  v.lash.sync(v.ship, DT, 'high');
  assert.ok(material.opacity === 1 && !material.transparent);
  sim.rack.guns[0] = { kind: 'cannon', paint: null };
  v.lash.sync(v.ship, DT, 'high');
  assert.equal(v.ship.children.length, 2, 'one gun in the place of another');
  assert.ok(!v.ship.children.includes(left));
});

test('the fourth gun of Fourth slot stands on its tail, with a mark of its own; without the perk it is kept, not worn', () => {
  const guns = ['repeater', 'lance', 'cannon', 'launcher'].map((kind) => ({ kind, paint: null }));
  for (const [perks, worn] of [[['a', 'a', 'a'], 4], [['a', 'a', 'b'], 3]]) {
    const sim = grafter(perks), v = view(sim);
    sim.rack.guns = [...guns];
    v.lash.sync(v.ship, DT, 'high');
    assert.equal(v.ship.children.length, worn);
    assert.deepEqual(v.ship.children.map((o) => o.position.toArray()), sim.player.plan.pivots.map((p) => p.at));
    assert.deepEqual(rackMarks(sim).guns, guns.slice(0, worn).map((g) => g.kind));
    assert.equal(sim.rack.guns.length, 4);
  }
});

test('every other ship draws nothing of it', () => {
  const sim = arena({}, {}, 5), v = view(sim);
  v.frame();
  assert.deepEqual(v.root.children, [v.ship]);
});

test('the HUD has a mark a place, brighter while it eats, and a new gun says its name once', () => {
  const sim = grafter();
  sim.rack.guns = [{ kind: 'lance', paint: null }, null, null];
  assert.deepEqual(rackMarks(sim), { guns: ['lance', null, null], eating: false });
  sim.rack.feast = 5;
  assert.equal(rackMarks(sim).eating, true);
  assert.equal(rackMarks(arena({}, {}, 5)), null);
  const said = messageFor({ type: 'gunTaken', kind: 'lance', place: 1 }, sim);
  assert.equal([said.news].flat().map((n) => n.text).join(), 'LANCE');
  assert.equal(messageFor({ type: 'gunTaken', kind: 'lance', place: -1 }, sim), null, 'one it eats says nothing');
});
