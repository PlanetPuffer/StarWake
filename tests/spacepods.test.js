// The Bloom's raid on your base fought in space (src/sim/spacepods.js in basespace.js): its pods on their way down, what one that gets there does, and who comes with them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { THROUGH } from '../src/sim/basespace.js';
import { FUSION_HOSTS } from '../src/sim/run.js';
import { POD_LANE } from '../src/sim/spacepods.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, usualAt } from './basefightkit.js';

const raid = (o = {}) => baseSim({ by: 'bloom', size: 'raid', kind: 'space', sector: 8, base: usualAt(o.sector ?? 8), ...o });
/** `sim` flown with you far off till `done(fight)`, `most` s at the longest; what was told. */
function go(sim, done, { most = 200, each = () => {}, alone = true } = {}) {
  const told = [];
  for (let i = 0; i < most / DT && !done(sim.baseFight); i++) {
    if (alone) sim.player.flight.position.set(0, 4000, 0);
    each(sim.baseFight, i * DT);
    sim.step(DT, controls(sim));
    told.push(...sim.drainEvents());
  }
  return told;
}
/** What has broken of the base's but its ships. */
const things = (f) => f.broken.filter((at) => !String(at).startsWith('ship')).length;
const still = (f) => { for (const s of f.ships.ships) s.stun = 1e9; }; // (the base's own ships keep out of it)

test('six pods cross to the way down in two waves, each on a lane of its own, in 26 s; every second one through breaks one thing, and none of the tower', () => {
  const sim = raid({ seed: 3 }), starts = [], took = new Map();
  const told = go(sim, (f) => f.landings.length === 6 && f.landings.every((k) => k.phase === 'past'), { each: (f, t) => { still(f); for (const k of f.landings) if (!took.has(k)) { took.set(k, { from: t }); starts.push(k.start); } else if (k.phase === 'past') took.get(k).to ??= t; } });
  const { baseFight: f } = sim;
  assert.deepEqual(f.landings.map((k) => k.wave), [0, 0, 0, 1, 1, 1]);
  for (const { from, to = sim.time } of took.values()) assert.ok(Math.abs(to - from - POD_LANE.takes) < 0.1, `${to - from}`);
  for (const k of f.landings) assert.ok(k.at.distanceTo(new Vector3(...THROUGH.toArray())) <= POD_LANE.apart && k.start.length() > 1400);
  const gaps = starts.slice(0, 3).flatMap((a, i, all) => all.slice(i + 1).map((b) => a.distanceTo(b)));
  assert.ok(Math.min(...gaps) > 60 && new Set(gaps.map((g) => Math.round(g / 20))).size === 3, `${gaps}`);
  assert.equal(told.filter((e) => e.type === 'dropshipPast' && e.pod).length, 6);
  assert.equal(things(f), 3);
  assert.equal(f.towerShare(), 1);
});

test('one shot on its way is lost with all in it, and breaks nothing; it pays its share', () => {
  const sim = raid({ seed: 3 });
  go(sim, (f) => f.landings.length === 3, { each: still });
  const { baseFight: f } = sim, [k] = f.landings;
  assert.ok(Math.abs(f.worth(k.ship) - 1 / 6) < 1e-9);
  sim.projectiles.spawn({ pos: k.ship.flight.position.clone(), vel: k.ship.flight.velocity.clone(), damage: 1e5, owner: 'player', life: 0.2, radius: 2, source: sim.player.id });
  go(sim, () => k.phase === 'broken', { most: 1, each: still });
  assert.equal(k.phase, 'broken');
  go(sim, () => f.landings.slice(0, 3).every((o) => o.phase !== 'crosses'), { most: 40, each: still });
  assert.equal(things(f), 1);
});

test("it is won once every pod is settled and its ships are gone; its own fly with your rival's fused, the shoals no bigger than there is room for", () => {
  const kinds = new Set(), hosts = new Set(), shoals = [];
  for (let seed = 1; seed <= 4; seed++) {
    const sim = raid({ seed }), old = new Map();
    go(sim, (f) => f.over, { most: 160, each: (f, t) => {
      still(f);
      const up = f.fliers.filter((e) => e.alive), fins = up.filter((e) => e.role === 'needlefin').length;
      assert.ok(up.length - fins + fins / 3 <= 6, `${up.map((e) => e.role)}`);
      const fresh = up.filter((e) => e.role === 'skimmer' && !old.has(e)).length;
      if (fresh) shoals.push(fresh);
      for (const e of up) { kinds.add(e.role); if (e.fusion) hosts.add(e.fusion); if (!old.has(e)) old.set(e, t); else if (t > old.get(e) + 9) e.alive = false; }
    } });
    assert.equal(sim.baseFight.over, 'won');
  }
  assert.ok(['skimmer', 'striker', 'gunner'].every((r) => kinds.has(r)) && !kinds.has('mimic') && kinds.size > 7, `${[...kinds]}`);
  assert.ok(Math.max(...shoals) >= 3, `${shoals}`);
  assert.ok(hosts.size === 1 && FUSION_HOSTS.includes([...hosts][0]), `${[...hosts]}`);
});

test('left in the middle, each pod on its way or still to come counts as one of the six, and one that is down no more', () => {
  const sim = raid({ seed: 3 });
  const breaks = () => sim.baseFight.settle().broken;
  assert.equal(sim.baseFight.dropsLeft(), 6);
  const first = breaks();
  assert.ok(first > 0 && !sim.baseFight.settle().fell);
  go(sim, (f) => f.landings.length === 3 && f.landings.every((k) => k.phase === 'past'), { each: still });
  assert.equal(sim.baseFight.dropsLeft(), 3);
  assert.ok(breaks() >= sim.baseFight.broken.length && breaks() <= sim.baseFight.broken.length + first && !sim.baseFight.settle().fell);
  go(sim, (f) => f.over, { each: (f) => { still(f); for (const e of f.fliers) e.alive = false; } });
  assert.deepEqual([sim.baseFight.over, breaks(), sim.baseFight.settle().fell], ['won', sim.baseFight.broken.length, false]);
});

test('a group that has no room is not asked for again and again', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const sim = raid({ seed }), { spawnGroup } = sim;
    let none = 0;
    sim.spawnGroup = (...args) => { const out = spawnGroup(...args); if (out.length === 0) none++; return out; };
    go(sim, (f) => f.over, { most: 110, each: still });
    assert.ok(none < 30, `seed ${seed}: ${none}`);
  }
});

test('the raid in space is flown the same again from its seed', () => {
  const flown = () => {
    const sim = raid({ seed: 5, base: BASES.tenth }), out = [];
    go(sim, () => false, { most: 38, alone: false });
    for (const e of sim.enemies) out.push(...e.flight.position.toArray(), e.dmg.hull);
    return out;
  };
  const a = flown();
  assert.ok(a.length > 12);
  assert.deepEqual(a, flown());
});
