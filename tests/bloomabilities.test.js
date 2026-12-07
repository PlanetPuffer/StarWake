// The Bloom's abilities' rules (the creature expansion, §5; PR 4b): what a Rider may take, which wreck a Wake raises,
// where a Shoal's skimmers come out. The sim's side is in abilitiessim3.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ATTACKS, RAISES, createAbility, riderRefusal, shoalSpots, wreckFor } from '../src/sim/abilities.js';
import { QUARRY_ROLES } from '../src/sim/ai.js';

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
