// The Bloom's sky guard (src/sim/skyguard.js): out of its pod, with its pack, planted, hit and lost; and that a fight without it is what it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Vector3 } from 'three';
import { shipGap, shipHit } from '../src/sim/boss.js';
import { DT, controls } from './simkit.js';
import { baseSim, baseWith } from './basefightkit.js';
import { SKYGUARD_COMES } from '../src/sim/skyguard.js';
import { debugCommand } from '../src/input/debugkeys.js';
const attack = (o = {}) => baseSim({ by: 'bloom', size: 'assault', base: baseWith({}, { free: false }), sector: 8, ...o });

/** …with sky guards asked for. */
const guarded = (o = {}) => baseSim({ by: 'bloom', size: 'assault', base: baseWith({}, { free: false }), sector: 8, ...o }, { skyguards: true });

/** What became of everybody in `seconds` of the attack `o`, in few letters. */
function hashOf(o, seconds) {
  const sim = attack(o), h = createHash('sha1');
  for (let i = 0; i < seconds / DT; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (i % 60 === 0) for (const e of sim.enemies) h.update(`${e.id}${e.role}${e.alive} ${e.flight.position.toArray().map((v) => v.toFixed(2))} ${e.dmg.hull.toFixed(2)};`);
  }
  return h.digest('hex').slice(0, 10);
}
const WAS = [[{ seed: 1 }, '01946e660c'], [{ seed: 2, size: 'siege' }, 'bbe710d646'], [{ seed: 3, sector: 12 }, '6d463f3de4'], [{ seed: 4, size: 'raid' }, '9114e8c7e6'], [{ seed: 5, kind: 'both' }, '5c74b5f7f3']];
test('a fight without it is to the last figure what it was before there was one', () => {
  assert.deepEqual(WAS.map(([o]) => hashOf(o, 90)), WAS.map(([, h]) => h));
});

/** `sim` flown for `seconds` with nothing of theirs in the air, `each(sim)` after every step. */
function fly(sim, seconds, each = () => {}) {
  for (let i = 0; i < seconds / DT; i++) {
    for (const e of sim.enemies) if (!e.ofLanding && !e.grounded && !e.friendly) e.alive = false;
    sim.step(DT, controls(sim));
    sim.drainEvents();
    each(sim);
  }
}
const all = (sim) => sim.baseFight.packs.flatMap((p) => p.bells);
test('asked for, one pod of a wave has one from sector 8, in the place of three soldiers, never in a raid nor beside a bulwark or a digger, and no more than two are there at once', () => {
  for (const o of [{ seed: 2 }, { seed: 3, size: 'siege' }, { seed: 4, sector: 12 }]) {
    const with1 = guarded(o);
    let most = 0;
    fly(with1, 150, () => { most = Math.max(most, all(with1).filter((b) => b.ship.role === 'skyguard' && b.ship.alive).length); });
    const packs = with1.baseFight.packs.filter((p) => p.all), has = packs.filter((p) => p.guards);
    assert.ok(has.length >= 1 && most >= 1 && most <= SKYGUARD_COMES.most, `${has.length} of ${packs.length}, ${most} at once`);
    for (const p of packs) {
      assert.equal(p.bells.reduce((n, b) => n + b.counts, 0), 6, 'as many as without');
      if (p.guards) assert.ok(p.bells[0].ship.role === 'skyguard' && p.bells.length === 4 && !p.bears && !p.digs);
      else assert.ok(p.bells.every((b) => b.ship.role !== 'skyguard'));
    }
  }
  for (const o of [{ sector: 7 }, { size: 'raid', sector: 12 }]) {
    const sim = guarded(o);
    fly(sim, 60);
    assert.ok(sim.baseFight.packs.length > 0 && all(sim).every((b) => b.ship.role !== 'skyguard'));
  }
});
test('it has a debug key beside that of the attack', () => {
  assert.deepEqual(debugCommand({ code: 'F9' }, 'playing', true), ['bloomAttack', 'guarded']);
  assert.deepEqual(debugCommand({ code: 'Delete' }, 'playing', true), ['bloomAttack']);
});
test('a shot at the end of its gun hits it, and one under the barrel goes by', () => {
  const sim = guarded({ seed: 2 });
  let b = null;
  fly(sim, 60, () => { b ??= all(sim).find((o) => o.ship.role === 'skyguard'); });
  const { ship } = b, { flight: { position: p, quaternion: q } } = ship, at = (x, y, z) => new Vector3(x, y, z).applyQuaternion(q).add(p);
  assert.ok(shipHit(ship, at(-30, 2.65, -13), at(30, 2.65, -13), 0, 1) !== null, 'across its mouth');
  assert.ok(shipHit(ship, at(-30, -4, 0), at(30, -4, 0), 0, 1) !== null, 'its drum');
  assert.equal(shipHit(ship, at(-30, -3, -10), at(30, -3, -10), 0, 1), null, 'under the barrel');
  assert.ok(shipGap(ship, at(0, 2.65, -13.2), 1) < 0.1);
});
