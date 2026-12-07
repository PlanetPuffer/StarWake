// The Bloom's abilities' rules (the creature expansion, §5; PR 4b and 4c): what a Rider may take, which wreck a Wake
// raises, where a Shoal's skimmers come out, what Regrow knits, what an acid spit's gout reaches, a shed's fresh skin. The sim's side is in abilitiessim3.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ATTACKS, RAISES, SPIT_CONE, createAbility, drainProof, inGout, regrowInto, regrowRefusal, riderRefusal, shoalSpots, wreckFor } from '../src/sim/abilities.js';
import { QUARRY_ROLES } from '../src/sim/ai.js';
import { createDamageable } from '../src/sim/damage.js';
import { WEAPON_KINDS, kindOf } from '../src/sim/matchups.js';
import { fireKind } from '../src/sim/sides.js';

test('a rider takes your target within its reach, if a rider could take it: never a boss or part, a structure, a freighter, a station, or a ship already ridden', () => {
  const a = createAbility('launchrider', 1), reach = a.stats.reach;
  const ship = (extra = {}) => ({ role: 'gunboat', fenced: false, mount: null, grounded: false, freighter: false, station: false, taken: null, ...extra });
  assert.equal(riderRefusal(a, null, Infinity), 'none');
  assert.equal(riderRefusal(a, ship(), reach + 1), 'far');
  assert.equal(riderRefusal(a, ship(), reach), null);
  assert.equal(riderRefusal(a, ship({ role: 'frigate' }), 10), null, 'a big ship a rider could take, it takes');
  for (const extra of [{ fenced: true }, { mount: {} }, { grounded: true }, { freighter: true }, { station: true }, { taken: { rider: {} } }]) {
    assert.equal(riderRefusal(a, ship(extra), 10), 'held', JSON.stringify(Object.keys(extra)));
  }
  assert.equal(riderRefusal(a, ship(), 10, true), 'held', 'another rider holds it');
  assert.ok(ATTACKS.has('launchrider'), 'it strikes at a ship: it breaks a cloak');
  assert.ok(!ATTACKS.has('wakewreck') && !ATTACKS.has('callshoal'));
});

test('a wake raises the nearest fresh wreck in reach of a role that fights whatever it takes', () => {
  const st = createAbility('wakewreck', 1).stats, at = new Vector3();
  const fell = (role, x, t) => ({ as: { role, host: 'compact' }, pos: new Vector3(x, 0, 0), t });
  for (const role of RAISES) assert.ok(QUARRY_ROLES.includes(role), `${role} takes a quarry`);
  const near = fell('strafer', 100, 9), nearer = fell('dart', 50, 2), far = fell('dart', st.reach + 1, 9), stale = fell('dart', 10, 10 - st.recent - 0.01);
  const sniper = fell('sniper', 5, 9);
  assert.equal(wreckFor([near, nearer, far, stale, sniper], at, 10, st), nearer, 'the nearest of those it may raise');
  assert.equal(wreckFor([near, far, stale, sniper], at, 10, st), near);
  assert.equal(wreckFor([far, stale, sniper], at, 10, st), null);
  assert.equal(wreckFor([], at, 10, st), null);
  assert.equal(wreckFor([fell('gunboat', st.reach, 10 - st.recent)], at, 10, st)?.as.role, 'gunboat', 'at its reach and its time, still');
});

test("a shoal's skimmers come out behind your tail, spread across it, none on another", () => {
  for (const n of [3, 4]) {
    const spots = shoalSpots(n);
    assert.equal(spots.length, n);
    for (const [, , back] of spots) assert.ok(back > 0, 'behind');
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) assert.ok(Math.hypot(spots[i][0] - spots[j][0], spots[i][1] - spots[j][1], spots[i][2] - spots[j][2]) >= 8, `${i} and ${j} apart`);
    assert.ok(Math.abs(spots.reduce((s, [x]) => s + x, 0)) < 1e-9, 'centred on the tail');
  }
});

// ---- PR 4c: Regrow, Acid spit, Shed ----

test('regrow knits the hull first, the flesh with what is left, never the shield, and says what it grew', () => {
  const d = createDamageable({ hull: 100, shield: 50, flesh: 40 });
  Object.assign(d, { hull: 70, flesh: 10, shield: 5 });
  assert.equal(regrowInto(d, 20), 20);
  assert.deepEqual([d.hull, d.flesh, d.shield], [90, 10, 5], 'the hull beneath first');
  assert.equal(regrowInto(d, 25), 25);
  assert.deepEqual([d.hull, d.flesh], [100, 25], 'then the flesh over it');
  assert.equal(regrowInto(d, 100), 15, 'no more than was lost');
  assert.deepEqual([d.hull, d.flesh, d.shield], [100, 40, 5]);
  assert.equal(regrowRefusal(d), 'whole', 'nothing to regrow');
  d.shield = 0;
  assert.equal(regrowRefusal(d), 'whole', 'the shield is not its');
  d.flesh = 39;
  assert.equal(regrowRefusal(d), null);
  assert.ok(!ATTACKS.has('regrow') && !ATTACKS.has('shed'));
});

test("an acid spit's gout: the ships within its reach and SPIT_CONE of the nose, by their hulls; acid, the Bloom's fire and the item's kind", () => {
  const fwd = new Vector3(0, 0, -1), at = new Vector3(), reach = 200;
  const ship = (x, z, radius = 5) => ({ flight: { position: new Vector3(x, 0, z) }, radius });
  assert.ok(inGout(ship(0, -150), at, fwd, reach));
  assert.ok(inGout(ship(0, -203), at, fwd, reach), 'its hull within reach');
  assert.ok(!inGout(ship(0, -210), at, fwd, reach), 'beyond it');
  assert.ok(!inGout(ship(0, 50), at, fwd, reach), 'behind');
  const edge = Math.tan(SPIT_CONE);
  assert.ok(inGout(ship(100 * edge - 1, -100, 0.5), at, fwd, reach), 'just inside the cone');
  assert.ok(!inGout(ship(100 * edge + 8, -100, 0.5), at, fwd, reach), 'outside it');
  assert.ok(inGout(ship(100 * edge + 3, -100, 6), at, fwd, reach), 'a hull that reaches into the cone');
  assert.ok(inGout(ship(0, 0, 3), at, fwd, reach), 'one on your nose');
  assert.equal(kindOf('acidspit'), fireKind('bloom', 'skimmer'), "the spit deals the Bloom's fire");
  assert.equal(kindOf('acidspit'), 'acid');
  assert.ok(WEAPON_KINDS.includes('acid'), "acid is a kind your weapons deal (the Bloom's gear, PR 5)");
  assert.ok(ATTACKS.has('acidspit'), 'it strikes at ships: it breaks a cloak');
});

test("a shed's fresh skin is proof against every drain while it runs, and only then", () => {
  const a = createAbility('shed', 1);
  assert.equal(drainProof(a), false);
  a.active = 1;
  assert.equal(drainProof(a), true);
  assert.equal(drainProof(null), false);
  const other = createAbility('regrow', 1);
  other.active = 1;
  assert.equal(drainProof(other), false);
});
