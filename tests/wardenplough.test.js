// What a warden's plough stops, and what an engine shot off it costs it (src/sim/warden.js ploughStops, src/sim/pieces.js; the
// planet fights design, section 2).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quaternion, Vector3 } from 'three';
import { FLIGHT_DEFAULTS } from '../src/sim/flight.js';
import { LIFTS } from '../src/gen/shipkit/warden.js';
import { PIECES } from '../src/sim/pieces.js';
import { ROLE_STATS, flightOf } from '../src/sim/ai.js';
import { flyOn, put, wardenSim } from './wardenkit.js';

const left = (e) => e.dmg.hull + e.dmg.shield;
/** The way out from `one`, `side` radians round from its nose and `up` over that. */
const way = (one, side, up = 0) => new Vector3(Math.sin(side) * Math.cos(up), Math.sin(up), -Math.cos(side) * Math.cos(up)).applyQuaternion(one.flight.quaternion);
/** A warden held still and level, stunned, high over the ground so that nothing else stands in the way. */
function held(over) {
  const { sim, one } = wardenSim(over);
  one.flight.position.y += 250;
  one.flight.quaternion.copy(new Quaternion());
  one.stun = 1e6;
  put(sim, one.flight.position.clone().add(new Vector3(0, 300, 900)));
  return { sim, one, at: one.flight.position.clone() };
}
/** A shot of yours of `damage` at `one` from `side`, `up`: the events of the half second it takes. */
function shot({ sim, one, at }, side, up = 0, { damage = 5, more = {} } = {}) {
  one.flight.position.copy(at); one.flight.velocity.set(0, 0, 0);
  const out = way(one, side, up), all = [];
  sim.projectiles.spawn({ pos: at.clone().addScaledVector(out, 60), vel: out.clone().multiplyScalar(-600), damage, owner: 'player', life: 1, radius: 0.3, source: sim.player.id, ...more });
  flyOn(sim, 0.2, null, (events) => { all.push(...events); one.flight.position.copy(at); one.flight.velocity.set(0, 0, 0); one.flight.quaternion.identity(); });
  return all.filter((e) => e.type === 'hit' && e.targetId === one.id);
}

test('the plough stops every kind of shot from the 90 degrees ahead, and each such hit is told as stopped', () => {
  const t = held(), whole = left(t.one);
  for (const [side, up] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0.4, 0.4]]) for (const damageKind of [null, 'kinetic', 'energy', 'explosive', 'acid']) {
    const hits = shot(t, side, up, { more: { damageKind } });
    assert.deepEqual(hits.map((e) => e.effect), ['sealed'], `${side}, ${up}, ${damageKind}`);
    assert.equal(left(t.one), whole);
  }
});

test('from either side of that, from over it, from under it and from behind they hurt it', () => {
  for (const [side, up] of [[0.9, 0], [-0.9, 0], [1.6, 0], [3.1, 0], [0, 0.95], [0, 1.5], [0, -1]]) {
    const t = held(), whole = left(t.one), hits = shot(t, side, up);
    assert.ok(left(t.one) < whole, `${side}, ${up}`);
    assert.notEqual(hits[0]?.effect, 'sealed');
  }
});

test('a missile that comes round behind it hurts it; one that comes at its plough does not', () => {
  for (const [side, hurts] of [[0, false], [3.1, true]]) {
    const { sim, one, at } = held(), whole = left(one), out = way(one, side);
    sim.ordnance.spawn({ kind: 'missile', owner: 'player', pos: at.clone().addScaledVector(out, 60), vel: out.clone().multiplyScalar(-200), damage: 30, life: 2, source: sim.player.id });
    flyOn(sim, 0.6, null, () => { one.flight.position.copy(at); one.flight.velocity.set(0, 0, 0); one.flight.quaternion.identity(); });
    assert.equal(left(one) < whole, hurts, `from ${side}`);
  }
});

test('a lift engine is where it is drawn, and one shot off halves how fast it turns', () => {
  assert.deepEqual(new Set(PIECES.warden.list.map((p) => p.name)), new Set(Object.keys(LIFTS).flatMap((n) => [n, `${n}-left`])));
  for (const p of PIECES.warden.list) assert.deepEqual(p.at.map((v, i) => (i ? v : Math.abs(v))), LIFTS[p.name.replace('-left', '')], p.name);
  const t = held(), { sim, one } = t, was = flightOf(one).yawRate, lost = [];
  one.dmg.shield = 0;
  one.dmg.hull = one.dmg.hullMax;
  const { yawRate } = ROLE_STATS.warden.flight;
  assert.ok(yawRate < FLIGHT_DEFAULTS.yawRate && was === yawRate);
  for (let i = 0; i < 20 && one.alive && !lost.length; i++) { // at the right one before, square on
    const at = new Vector3(4.7, -0.1, -0.7).multiplyScalar(one.radius / 10).add(t.at), from = at.clone().add(new Vector3(60, 0, 0));
    sim.projectiles.spawn({ pos: from, vel: new Vector3(-600, 0, 0), damage: 6, owner: 'player', life: 1, radius: 0.3, source: sim.player.id });
    flyOn(sim, 0.2, null, (events) => { lost.push(...events.filter((e) => e.type === 'pieceOff')); one.flight.position.copy(t.at); one.flight.velocity.set(0, 0, 0); one.flight.quaternion.identity(); });
  }
  assert.deepEqual(lost.map((e) => [e.piece, e.does]), [['lift', 'engine']]);
  assert.ok(one.alive);
  assert.equal(flightOf(one).yawRate, yawRate / 2);
});
