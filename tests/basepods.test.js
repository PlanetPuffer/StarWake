// The Bloom's pods over your base (src/sim/basepods.js): where they come down, what each moment they can be shot at is worth, and how a raid of them goes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { OUTPOSTS, SPOTS, inWall } from '../src/gen/baseplan.js';
import { podsFor } from '../src/sim/baseattack.js';
import { BELLS_MOST, POD_LANDS, POD_TIME, placeFor } from '../src/sim/basepods.js';
import { openAt } from '../src/sim/basevehicles.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim } from './basefightkit.js';

const raid = (o = {}) => baseSim({ by: 'bloom', size: 'raid', base: BASES.start, sector: 8, ...o });
/** `sim` flown till `done(fight)`, or `most` s; what was told of its pods. */
function until(sim, done, most = 60, each = () => {}) {
  const told = [];
  for (let i = 0; i < most / DT && !done(sim.baseFight); i++) {
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) if (ev.type === 'pod') told.push(ev);
    each(sim);
  }
  assert.ok(done(sim.baseFight), 'it came to that');
  return told;
}
const kill = (sim, ship) => sim.projectiles.spawn({ pos: ship.flight.position.clone(), vel: ship.flight.velocity.clone(), damage: 1e5, owner: 'player', life: 0.2, radius: 2, source: sim.player.id });
const quiet = (sim) => { for (const e of [...sim.enemies]) if (e.friendly || e.role === 'skimmer') e.stun = 1e9; }; // (the base's guns and the flyers keep still)

test('a pod comes down beside a way, on open ground outside the wall, off every gun and outpost, on the side it is for', () => {
  const sides = ['east', 'north', 'west', 'north-east', 'north-west'], found = Object.fromEntries(sides.map((s) => [s, 0]));
  for (let seed = 1; seed <= 200; seed++) for (const side of sides) {
    const at = placeFor(createRng(seed).fork('t'), side);
    if (!at) continue;
    found[side]++;
    const off = Math.hypot(at.x, at.z);
    assert.ok(off >= POD_LANDS.near && off <= POD_LANDS.far && !inWall(at.x, at.z, -12) && openAt(at.x, at.z, POD_LANDS.half), `${side} ${seed}`);
    assert.ok(SPOTS.every((s) => Math.hypot(at.x - s.x, at.z - s.z) > s.r + POD_LANDS.half) && OUTPOSTS.every((o) => Math.hypot(at.x - o.x, at.z - o.z) >= POD_LANDS.post));
  }
  for (const side of sides) assert.ok(found[side] >= 199, `${side}: ${found[side]}`);
});

test('a raid is six pods in two waves, each wave on as many sides as it has pods, both on all five; four soldiers in one, six from sector 8', () => {
  assert.deepEqual([5, 8].map((s) => [podsFor(s, 'raid').each, podsFor(s, 'raid').waves.map((w) => w.length)]), [[4, [3, 3]], [6, [3, 3]]]);
  for (let seed = 1; seed <= 6; seed++) {
    const sim = raid({ seed });
    until(sim, (f) => f.landings.length === 6, 140, quiet);
    const { landings } = sim.baseFight, sides = (w) => new Set(landings.filter((k) => k.wave === w).map((k) => k.on.id));
    assert.deepEqual([sides(0).size, sides(1).size, new Set(landings.map((k) => k.on.id)).size], [3, 3, 5]);
  }
});

test('it falls out of reach, hidden, then in reach, then drills, stands and opens, its soldiers one after another; its shell is nobody\'s mark', () => {
  const sim = raid(), told = until(sim, (f) => f.landings.length >= 3 && f.landings.slice(0, 3).every((k) => k.phase === 'shell'), 60, (s) => {
    quiet(s);
    for (const k of s.baseFight.landings) if (k.ship.alive) assert.equal(k.ship.hidden, k.phase === 'far');
  });
  const [k] = sim.baseFight.landings, own = told.filter((e) => e.id === k.ship.id).map((e) => e.what);
  assert.deepEqual(own, ['sent', 'falls', 'lands', 'stands', 'opens', ...Array(6).fill('out'), 'empty']);
  assert.equal(k.ship.alive, false);
  assert.equal(sim.baseFight.packs[0].bells.length, 6);
  assert.ok(sim.baseFight.vehicles.length === 18);
});

for (const [phase, wait, lost] of [['falls', 1, 6], ['drills', 1, 6], ['stands', 0.5, 6], ['opens', POD_TIME.out * 2 + 0.2, 4]]) test(`shot as it ${phase}: ${lost} of its six soldiers never come`, () => {
  const sim = raid();
  until(sim, (f) => f.landings[0]?.phase === phase && f.landings[0].t >= wait, 60, quiet);
  const [k] = sim.baseFight.landings, before = sim.score;
  kill(sim, k.ship);
  until(sim, () => k.phase === 'broken', 1);
  assert.equal(k.lost, lost);
  until(sim, () => sim.time > 0 && k.t > 5, 8, quiet);
  assert.equal(k.pack?.bells.length ?? 0, 6 - lost, 'nobody climbs out of a broken one');
  assert.ok(sim.score > before);
  assert.equal(sim.baseFight.worth(k.ship), lost / 6 / 6);
});

test('all of a raid destroyed is won, and pays its force once over', () => {
  const sim = raid({ sector: 5 }), paid = new Map();
  until(sim, (f) => f.over === 'won', 200, (s) => {
    quiet(s);
    for (const e of s.enemies) if (!e.friendly && e.alive && !e.hidden && e.role === 'shellpod' && e.grounded && e.id % 2) kill(s, e);
    for (const { ship } of s.baseFight.vehicles) if (ship.alive) kill(s, ship);
    for (const k of s.baseFight.landings) for (const ship of [k.ship, ...(k.pack?.bells.map((b) => b.ship) ?? [])]) if (!ship.alive && !paid.has(ship)) paid.set(ship, s.baseFight.worth(ship));
  });
  assert.ok(Math.abs([...paid.values()].reduce((a, b) => a + b, 0) - 1) < 1e-9);
});

test('a pod that comes down on you hurts you, and nobody a little way off', () => {
  for (const [off, hit] of [[0, true], [60, false]]) {
    const sim = raid({ invincible: false });
    until(sim, (f) => f.landings[0]?.phase === 'falls' && f.landings[0].t > POD_TIME.falls - 0.1, 40, (s) => { quiet(s); s.player.flight.position.set(0, 900, 0); });
    const [k] = sim.baseFight.landings, had = sim.player.dmg.shield + sim.player.dmg.hull;
    until(sim, () => k.phase === 'drills', 1, (s) => { s.player.flight.position.copy(k.at).add({ x: off, y: 4, z: 0 }); });
    assert.equal(sim.player.dmg.shield + sim.player.dmg.hull < had - 10, hit);
  }
});

test('never more soldiers on the ground than there is room for', () => {
  assert.ok(podsFor(12, 'raid').waves.flat().length * podsFor(12, 'raid').each <= BELLS_MOST);
});

test('the raid is flown the same again from its seed', () => {
  const flown = () => {
    const sim = raid({ seed: 3 }), out = [];
    for (let i = 0; i < 45 / DT; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
    for (const { ship } of sim.baseFight.vehicles) out.push(...ship.flight.position.toArray(), ship.dmg.hull);
    return out;
  };
  const a = flown();
  assert.ok(a.length > 20);
  assert.deepEqual(a, flown());
});
