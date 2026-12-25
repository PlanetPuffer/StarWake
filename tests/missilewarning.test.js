// The missile warning (plan docs/superpowers/plans/2026-11-24-hud-missile-warning.md): it follows a missile homing on
// the player from launch to its end, not only the lock before it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { HUNTER_WARNED, MISSILE_URGENT, alarming, incomingMissiles, lockWarning, missileWarning } from '../src/ui/hud.js';
import { DT, arena, controls, run } from './simkit.js';

/** A point `d` ahead of the player (behind, for a negative `d`), `side` to its right. */
const along = (sim, d, side = 0) => {
  const f = sim.player.flight;
  return forwardOf(f.quaternion, new Vector3()).multiplyScalar(d).addScaledVector(rightOf(f.quaternion, new Vector3()), side).add(f.position);
};

/** An enemy missile at `pos` flying at the player (homing on `target`, the player by default). */
function enemyMissile(sim, pos, { target = sim.player, life = 6, speed = 95 } = {}) {
  const vel = sim.player.flight.position.clone().sub(pos).normalize().multiplyScalar(speed);
  return sim.ordnance.spawn({ kind: 'missile', pos, vel, damage: 18, life, turnRate: 1.2, speed, target, targetId: target.id, owner: 'enemy' });
}

/** A kit seeker on a strafer `ahead` of the player, held there at rest facing it; `hold()` each step. */
function seekerAhead(sim, ahead = 300) {
  const e = sim.spawnEnemy('strafer', along(sim, ahead));
  sim.armKit(e, { primary: null, secondaries: ['seeker'], level: 1 });
  const hold = () => {
    const pf = sim.player.flight;
    pf.velocity.set(0, 0, 0);
    e.flight.position.copy(along(sim, ahead));
    e.flight.velocity.set(0, 0, 0);
    e.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), pf.position.clone().sub(e.flight.position).normalize());
  };
  hold();
  return { e, hold };
}

test("an elite seeker's warning lasts from its lock through the missile's flight to the hit", () => {
  const sim = arena();
  const s = seekerAhead(sim);
  let launched = -1, gone = -1;
  const seen = [];
  for (let i = 0; i < 12 / DT && gone < 0; i++) {
    s.hold();
    sim.step(DT, controls(sim));
    const events = sim.drainEvents();
    if (launched < 0 && events.some((ev) => ev.type === 'missile' && ev.owner === 'enemy')) launched = i;
    const n = incomingMissiles(sim).length;
    if (launched >= 0) seen.push({ i, n, lock: lockWarning(sim), text: missileWarning(incomingMissiles(sim)) });
    if (launched >= 0 && events.some((ev) => ev.type === 'ordnanceHit' && ev.targetId === sim.player.id)) gone = i;
  }
  assert.ok(launched >= 0, 'the seeker never launched');
  assert.ok(gone > launched, 'the missile never hit the player');
  const flight = seen.filter((x) => x.i < gone);
  assert.ok(flight.length > 30, `a flight of only ${flight.length} steps`);
  assert.ok(flight.every((x) => x.n === 1 && x.text.startsWith('MISSILE')), 'the warning dropped while the missile flew');
  assert.ok(flight.some((x) => x.lock === ''), 'the lock is over while the missile flies: the gap the warning now covers');
  const last = seen.find((x) => x.i === gone);
  assert.equal(last.n, 0, 'the warning ends with the hit');
  assert.equal(last.text, '');
});

test('the warning ends when a flare meets the missile', () => {
  const sim = arena({ moduleSlots: 1, modules: [{ id: 'flares', level: 1 }, null] });
  const m = enemyMissile(sim, along(sim, -150));
  run(sim, DT, () => controls(sim));
  assert.equal(incomingMissiles(sim).length, 1);
  run(sim, DT, () => controls(sim, { modules: [true] }));
  for (let i = 0; i < 1.5 / DT && m.active; i++) run(sim, DT, () => controls(sim));
  assert.ok(!m.active, 'no flare met it');
  assert.deepEqual(incomingMissiles(sim), [], 'a met missile still warns');
});

test('the warning ends when the missile is shot down', () => {
  const sim = arena();
  const at = along(sim, 200);
  const m = enemyMissile(sim, at, { speed: 40 });
  assert.equal(incomingMissiles(sim).length, 1);
  const from = sim.player.flight.position.clone();
  sim.projectiles.spawn({ pos: from, vel: at.clone().sub(from).normalize().multiplyScalar(420), damage: 1e6, owner: 'player', life: 2, radius: 0.6 });
  run(sim, 0.6, () => controls(sim));
  assert.ok(!m.active, 'the bolt missed it');
  assert.deepEqual(incomingMissiles(sim), []);
});

test('the warning ends when the missile runs out its life', () => {
  const sim = arena();
  const m = enemyMissile(sim, along(sim, 900), { life: 0.5 });
  run(sim, 0.4, () => controls(sim));
  assert.equal(incomingMissiles(sim).length, 1);
  run(sim, 0.2, () => controls(sim));
  assert.ok(!m.active);
  assert.deepEqual(incomingMissiles(sim), []);
});

test('the warning ends when the player is destroyed: the missile left flying homes on nothing', () => {
  const sim = arena();
  sim.invincible = false;
  sim.player.flight.velocity.set(0, 0, 0);
  const left = enemyMissile(sim, along(sim, 900));
  sim.ordnance.spawn({ ...{ kind: 'missile', life: 6, turnRate: 1.2, speed: 95, owner: 'enemy' }, pos: along(sim, 20), vel: along(sim, -10).sub(along(sim, 20)).setLength(95), damage: 1e6, target: sim.player, targetId: sim.player.id });
  const events = run(sim, 0.4, () => controls(sim));
  assert.ok(events.some((ev) => ev.type === 'playerDestroyed'), 'the hit did not destroy the player');
  assert.ok(left.active, 'the far missile still flies');
  assert.equal(left.target, null, 'and has lost the player');
  assert.deepEqual(incomingMissiles(sim), []);
});

test("a missile that will burn out first shows no time to impact, and is not urgent", () => {
  const sim = arena();
  sim.player.flight.velocity.set(0, 0, 0);
  const m = enemyMissile(sim, along(sim, 300), { life: 2 }); // 300 at 95: 3.2 s away, 2 s of life
  assert.equal(missileWarning(incomingMissiles(sim)), 'MISSILE', 'a time it cannot reach');
  m.life = 4;
  assert.equal(missileWarning(incomingMissiles(sim)), 'MISSILE 3.2s');
  const short = enemyMissile(sim, along(sim, 90), { life: 0.5 }); // 0.95 s away, 0.5 s of life
  const got = incomingMissiles(sim);
  assert.equal(got.at(-1).missile, short, 'it sorts after every missile that can reach');
  assert.equal(got.at(-1).urgent, false);
});

test('several missiles: the count, the soonest one first with its time to impact', () => {
  const sim = arena();
  sim.player.flight.velocity.set(0, 0, 0);
  const far = enemyMissile(sim, along(sim, 600)), near = enemyMissile(sim, along(sim, 190)), mid = enemyMissile(sim, along(sim, -380));
  const got = incomingMissiles(sim);
  assert.deepEqual(got.map((x) => x.missile), [near, mid, far]);
  assert.ok(Math.abs(got[0].eta - 2) < 1e-9, `${got[0].eta}`);
  assert.equal(missileWarning(got), 'MISSILE ×3 2.0s');
  assert.equal(missileWarning(got.slice(0, 1)), 'MISSILE 2.0s');
});

test('a missile not closing warns without a time; the last MISSILE_URGENT seconds are urgent', () => {
  const sim = arena();
  sim.player.flight.velocity.set(0, 0, 0);
  const m = enemyMissile(sim, along(sim, 300));
  m.vel.negate(); // turned away, coming about
  assert.equal(missileWarning(incomingMissiles(sim)), 'MISSILE');
  assert.equal(incomingMissiles(sim)[0].urgent, false);
  const close = enemyMissile(sim, along(sim, 90));
  const got = incomingMissiles(sim);
  assert.equal(got[0].missile, close);
  assert.ok(got[0].eta <= MISSILE_URGENT && got[0].urgent);
});

test('a missile homing on another ship does not warn the player', () => {
  const sim = arena();
  const wingman = sim.spawnEnemy('dart', along(sim, 50, 40)); // a stand-in for an ally
  enemyMissile(sim, along(sim, 400), { target: wingman });
  run(sim, 0.2, () => controls(sim));
  assert.deepEqual(incomingMissiles(sim), []);
  assert.equal(missileWarning(incomingMissiles(sim)), '');
});

test("a swarm's missiles and a frigate's pair all warn", () => {
  const sim = arena();
  const e = sim.spawnEnemy('strafer', along(sim, 320));
  sim.armKit(e, { primary: null, secondaries: ['swarm'], level: 1 });
  const fwd = new Vector3(0, 0, -1);
  let most = 0;
  for (let i = 0; i < 8 / DT; i++) {
    sim.player.flight.velocity.set(0, 0, 0);
    e.flight.position.copy(along(sim, 320));
    e.flight.velocity.set(0, 0, 0);
    e.flight.quaternion.setFromUnitVectors(fwd, sim.player.flight.position.clone().sub(e.flight.position).normalize());
    sim.step(DT, controls(sim));
    sim.drainEvents();
    most = Math.max(most, incomingMissiles(sim).length);
  }
  assert.ok(most >= 2, `the swarm's missiles: at most ${most} warned`);

  const plain = arena();
  const f = plain.spawnEnemy('frigate', along(plain, 260));
  let pair = 0;
  for (let i = 0; i < 20 / DT && pair === 0; i++) {
    plain.player.flight.velocity.set(0, 0, 0);
    plain.step(DT, controls(plain));
    if (plain.drainEvents().some((ev) => ev.type === 'missile' && ev.owner === 'enemy')) pair = incomingMissiles(plain).length;
  }
  assert.equal(pair, f.plan.guns.length, "the frigate's launcher pair");
});

test("an arsenal's missile or torpedo is warned of, in words and tone, only when about to hit; any other missile from the start", () => {
  const at = (missile, eta) => ({ missile: { kind: 'missile', ...missile }, eta });
  for (const hunter of [{ ribbon: true }, { torpedo: true }]) {
    assert.deepEqual(alarming([at(hunter, HUNTER_WARNED + 0.1), at(hunter, Infinity)]), []);
    assert.equal(missileWarning(alarming([at(hunter, 0.8), at(hunter, 4)])), 'MISSILE 0.8s');
  }
  assert.equal(missileWarning(alarming([at({ ribbon: true }, 5), at({}, 6)])), 'MISSILE 6.0s');
  const other = [at({}, 6)];
  assert.equal(alarming(other), other);
});
