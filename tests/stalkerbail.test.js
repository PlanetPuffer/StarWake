// A stalker whose dropship is shot down gets out of it and comes down by its own jets (src/sim/stalkers.js, vehicles.js bailOut).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { LEVEL, offWall } from '../src/gen/baseplan.js';
import { FALL, WHEN, fallAt, fallFrom, leaping } from '../src/gen/shipkit/stalkerleap.js';
import { ATTACKERS } from '../src/gen/shipkit/vehicles.js';
import { drops } from '../src/sim/baseattack.js';
import { shipHit } from '../src/sim/boss.js';
import { GLIDE_TIME } from '../src/sim/dropships.js';
import { BAIL, COUNTS, CROUCHED } from '../src/sim/stalkers.js';
import { LANDS, STALKERS } from '../src/sim/smallforce.js';
import { DT, controls } from './simkit.js';
import { landerLook } from '../src/render/landerlook.js';
import { baseSim, baseWith } from './basefightkit.js';

const WALLS = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, { level: 3 }])), OTHER = { hegemony: 'compact', compact: 'hegemony' }, SECTOR = 8;
/** An attack by `by` on a base of walls alone, stepped till a dropship with a stalker in it (`stalker` false: with seven vehicles) has glided for `at` seconds. */
function loaded({ by = 'hegemony', seed = 1, at = 12, stalker = true } = {}) {
  const sim = baseSim({ seed, sector: SECTOR, by, side: OTHER[by], base: { ...baseWith({}, { free: false }), walls: WALLS } });
  sim.player.flight.position.set(0, 1500, 0);
  for (let i = 0; i < 700 / DT; i++) {
    step(sim);
    for (const v of sim.baseFight.vehicles) v.ship.alive = false;
    for (const f of sim.baseFight.fliers) f.alive = false;
    const k = sim.baseFight.landings.find((l) => l.ship.alive && l.ship.lander.cargo && (l.ship.lander.cargo.all[0].kind === 'stalker') === stalker && l.phase === 'glide' && l.t >= at);
    if (k) return { sim, k, ship: k.ship };
    for (const l of sim.baseFight.landings) if (l.phase === 'landed') l.ship.alive = false;
  }
  throw new Error('no such dropship came');
}
const step = (sim) => { for (const s of sim.standing) s.dmg.hull = s.dmg.hullMax; const c = controls(sim); c.fire = false; sim.step(DT, c); return sim.drainEvents(); };
/** `ship` is shot down by you, by a shot of `share` of its hull. */
function shoot(sim, ship, share = 0.01) {
  ship.dmg.shield = 0;
  ship.dmg.hull = 1e-3;
  sim.projectiles.spawn({ pos: ship.flight.position.clone().add(new Vector3(0, 60, 0)), vel: new Vector3(0, -900, 0), damage: share * ship.dmg.hullMax, owner: 'player', life: 1, radius: 0.5, damageKind: 'kinetic' });
  const events = [];
  for (let i = 0; i < 20 && ship.alive; i++) events.push(...step(sim));
  assert.ok(!ship.alive, 'shot down');
  return events;
}
/** `k`'s dropship comes in over the town instead, `t` seconds into its glide. */
function overTown(k, t) {
  k.from.set(k.spot.x, 0, k.spot.z).setLength(Math.hypot(k.spot.x, k.spot.z) - 900);
  k.t = t;
  const p = k.ship.flight.position, y = p.y;
  p.lerpVectors(k.spot, k.from, (1 - t / GLIDE_TIME) ** 1.6).setY(y); // there already: it did not fly there in a step
}
const walkersOf = (sim) => sim.baseFight.vehicles.filter((v) => v.walker), walkerOf = (sim) => walkersOf(sim)[0];
/** The events of `said` that are of `v` and of type `type` (none: all a stalker's). */
const its = (said, v, type = 'stalker') => said.filter((e) => e.id === v.ship.id && e.type.startsWith(type));

test('its fall as numbers: down from where it was to the ground, never a jump, its jets lit before they bite, and slow as it lands', () => {
  const { rig } = Object.values(ATTACKERS).find((a) => a.rig), out = leaping();
  for (const [high, down, far] of [[45, 4, 20], [90, 11, 100], [250, 18, 300], [300, 20, 500]]) {
    const fall = fallFrom(high, down, far);
    let was = high, fast = down;
    for (let t = DT; t < fall.long; t += DT) {
      const { up, burn, tuck } = fallAt(rig, fall, high, t, out), v = (was - up) / DT;
      assert.ok(v > 0 && Math.abs(v - fast) < 60 * DT + 0.1, `${high}: ${v} after ${fast} at ${t}`);
      if (t > fall.burns) assert.ok(burn > 0.5 && tuck === 0, 'lit, and unfolded');
      if (t < fall.burns - FALL.lights) assert.equal(burn, 0);
      [was, fast] = [up, v];
    }
    assert.ok(was < 2 && fast < 1.6 * FALL.meets, `${high}: lands at ${fast}`);
  }
  assert.equal(fallFrom(25, 5, 0), null, 'too low to brake');
  assert.equal(fallFrom(60, 5, 600), null, 'too far off for so low');
});

for (const by of ['hegemony', 'compact']) test(`${by}: shot down on its way in, each stalker gets out hurt, falls with its jets lit, lands clear of the city and walks on`, () => {
  let sim, k, ship, from, said, v;
  for (let seed = 1; seed < 9 && (!v || v.fall.springs); seed++) { // (one that would come down near a wall springs over it: the next test)
    ({ sim, k, ship } = loaded({ by, seed }));
    from = ship.flight.position.clone();
    said = shoot(sim, ship);
    v = walkerOf(sim);
  }
  assert.ok(v, 'it got out');
  assert.equal(said.filter((e) => e.type === 'stalkerBail').length, STALKERS);
  assert.ok(v.ship.flight.position.distanceTo(from) < 15, 'from where its ship was');
  assert.equal(v.ship.dmg.hull, BAIL.hull * v.ship.dmg.hullMax);
  assert.equal(v.walker.off.size, 0);
  assert.ok(!v.ship.grounded, 'in the air it is no ground target');
  let was = v.ship.flight.position.clone(), lit = 0, shots = 0;
  const events = [];
  for (let i = 0; i < 15 / DT && v.fall; i++) {
    const now = step(sim), p = v.ship.flight.position;
    events.push(...now);
    shots += now.filter((e) => e.type === 'shot' && e.id === v.ship.id).length;
    assert.ok(p.distanceTo(was) < 130 * DT, `a jump of ${p.distanceTo(was)}`);
    assert.ok(p.y > sim.terrain.surfaceAt(p.x, p.z), 'never in the ground');
    lit += v.walker.burn > 0.3 ? DT : 0;
    was = p.clone();
  }
  assert.equal(v.fall, null);
  assert.ok(lit > 0.8, `its jets burn ${lit} s`);
  assert.equal(shots, 0, 'it fires nothing as it falls');
  assert.deepEqual(its(events, v).map((e) => e.type), ['stalkerJets', 'stalkerLand']);
  assert.ok(v.ship.grounded && !v.ship.landing && !v.walker.air);
  const { x, y, z } = v.ship.flight.position;
  assert.ok(offWall(x, z) > 100 && Math.hypot(x, z) > 300 && Math.abs(y - LEVEL) < 20, `down at ${x}, ${y}, ${z}`);
  assert.ok(k.squad.includes(v) && sim.baseFight.over === null);
  const at = v.next;
  for (let i = 0; i < 20 / DT; i++) step(sim);
  assert.ok(v.next > at + 3, 'it walks on');
});

test('one that would come down near a wall that stands lands right before it, warns of it all the way down, and springs over from its landing', () => {
  let seen = 0;
  for (const by of ['hegemony', 'compact']) for (const t of [9, 11]) {
    const { sim, k, ship } = loaded({ by, at: 1 }), said = [];
    overTown(k, t);
    step(sim);
    said.push(...shoot(sim, ship)); // (it is warned of as it gets out)
    const v = walkerOf(sim), own = (type) => its(said, v, type).length, section = v.lane.way.section, wall = sim.standing.find((s) => s.stand.at === `wall${section}`);
    if (!v.fall.springs) continue;
    seen++;
    let warned = 0, inAir = 0;
    for (let i = 0; i < 20 / DT && !(v.next > 1 && !v.leap); i++) {
      said.push(...step(sim));
      if (own('stalkerCrouch') && !own('stalkerLeap')) warned += DT;
      if (v.leap && v.walker.air) { inAir += DT; assert.equal(shipHit(wall, v.ship.flight.position, v.ship.flight.position.clone().setY(v.ship.flight.position.y + 0.01), 0, 1), null, 'in the wall'); }
    }
    assert.deepEqual([own('stalkerJets'), own('stalkerCrouch'), own('stalkerLeap'), own('stalkerLand')], [1, 1, 1, 2]);
    const told = its(said, v, 'stalkerCrouch')[0].seconds;
    assert.ok(Math.abs(warned - told) < 0.1 && warned > WHEN.go + CROUCHED - 0.1, `told ${told} s before, and ${warned}`);
    assert.ok(inAir > 2.5 && v.lane.left[v.next] < v.lane.left[v.lane.breach], 'inside');
  }
  assert.ok(seen >= 2, `${seen} came down by a wall`);
});

test('hit very hard its ship goes and a leg with it; seven vehicles are lost with theirs; and what is paid adds up', () => {
  const { sim, ship } = loaded(), was = sim.baseFight.worth(ship), all = drops(SECTOR) * 4;
  shoot(sim, ship, 0.5);
  const two = walkersOf(sim);
  assert.deepEqual(two.map((v) => v.walker.off.size), Array(STALKERS).fill(1));
  assert.equal(two.reduce((n, v) => n + v.counts, 0), COUNTS * BAIL.counts);
  assert.ok(sim.baseFight.worth(ship) > 0.6 * was, 'its ship still pays well');
  assert.ok(Math.abs(sim.baseFight.worth(ship) + two.reduce((n, v) => n + sim.baseFight.worth(v.ship), 0) - 4 / all) < 1e-9);
  const seven = loaded({ stalker: false });
  shoot(seven.sim, seven.ship);
  assert.equal(seven.sim.baseFight.vehicles.length, 0);
  assert.equal(seven.sim.baseFight.worth(seven.ship), 4 / all);
});

test("a deck shot off the Compact's lets its stalkers go, and all of it is paid once", () => {
  const { sim, k, ship } = loaded({ by: 'compact' }), all = drops(SECTOR) * 4, lost = sim.baseFight.spill(ship), two = walkersOf(sim);
  assert.ok(ship.alive && two.length === STALKERS && ship.lander.freed.size === STALKERS);
  for (const v of two) assert.ok(v.fall && k.squad.includes(v) && v.walker.off.size === 0);
  assert.ok(Math.abs(lost + sim.baseFight.worth(ship) + two.reduce((n, v) => n + sim.baseFight.worth(v.ship), 0) - 4 / all) < 1e-9);
});

test('stunned as it falls it comes down all the same; with two legs off it lies where it lands; and it walks where the wall it was to spring over has gone', () => {
  for (const what of ['stun', 'legs', 'wall']) {
    const { sim, k, ship } = loaded({ at: 1 });
    overTown(k, 9);
    step(sim);
    shoot(sim, ship);
    const v = walkerOf(sim), said = [];
    assert.ok(v.fall.springs, 'it means to spring');
    if (what === 'stun') v.ship.stun = 30;
    if (what === 'legs') v.walker.off.add(0).add(1);
    if (what === 'wall') sim.standing.find((s) => s.stand.at === `wall${v.lane.way.section}`).alive = false;
    for (let i = 0; i < 14 / DT; i++) said.push(...its(step(sim), v).map((e) => e.type));
    assert.ok(!v.fall && !v.walker.air, `${what}: down`);
    assert.equal(said.includes('stalkerLeap'), false, what);
    if (what === 'wall') assert.ok(v.next > 2, 'it walks on');
    if (what === 'legs') assert.ok(v.ship.dmg.hull < BAIL.hull * v.ship.dmg.hullMax, 'it burns out');
  }
});

test('the two of one ship get out beside each other, never touch as they fall, and come down apart', () => {
  for (const by of ['hegemony', 'compact']) for (const [seed, at, over] of [[1, 12], [2, 8], [3, 14], [1, 1, 9], [2, 1, 11]]) {
    const { sim, k, ship } = loaded({ by, seed, at });
    if (over) { overTown(k, over); step(sim); }
    shoot(sim, ship);
    const two = walkersOf(sim), [a, b] = two.map((v) => v.ship), tell = `${by} ${seed} ${over ?? at}`;
    assert.equal(two.length, STALKERS, `${tell}: both get out`);
    let near = Infinity;
    for (let i = 0; i < 15 / DT && two.some((v) => v.fall); i++) { near = Math.min(near, a.flight.position.distanceTo(b.flight.position)); step(sim); }
    assert.ok(near >= BAIL.passes, `${tell}: ${near.toFixed(1)} from each other as they fall`);
    assert.ok(two.every((v) => !v.fall) && a.flight.position.distanceTo(b.flight.position) > 20, `${tell}: down ${a.flight.position.distanceTo(b.flight.position).toFixed(1)} apart`);
  }
});

test('a stalker that got out is drawn as itself alone: what is lost with its ship falls as wreckage, the other of two that did not get out with it', () => {
  for (const [stalker, freed, falls] of [[true, null, 0], [true, [1], 1], [true, [], 2], [false, null, LANDS]]) {
    const { sim, ship } = loaded({ stalker }), aboard = ship.lander.cargo.all.length;
    shoot(sim, ship);
    if (freed) ship.lander.freed = new Set(freed);
    let fell = 0, gone = 0;
    const meshes = Array.from({ length: aboard }, () => ({ userData: { dispose: () => gone++ } })), load = { userData: { meshes } }, entry = { ship, mesh: { remove() {} }, own: { load } };
    landerLook.spill(entry, () => fell++);
    assert.deepEqual([fell, gone, entry.own.load], [falls, aboard - falls, null]);
  }
});

test('too low to brake, it is lost with its ship', () => {
  const { sim, k, ship } = loaded({ at: 19 });
  while (!(k.phase === 'settle' && k.t > 3.6)) step(sim);
  const said = shoot(sim, ship);
  assert.equal(walkerOf(sim), undefined);
  assert.ok(!said.some((e) => e.type === 'stalkerBail'));
  assert.equal(sim.baseFight.worth(ship), 4 / (drops(SECTOR) * 4));
});

test('shot in the air it falls the way it was going and harms nothing', () => {
  const { sim, ship } = loaded();
  shoot(sim, ship);
  const v = walkerOf(sim), standing = sim.standing.map((s) => [s, s.dmg.hull]);
  for (let i = 0; i < 1.5 / DT; i++) step(sim);
  v.ship.dmg.hull = 1;
  sim.projectiles.spawn({ pos: v.ship.flight.position.clone().add(new Vector3(0, 14, 0)), vel: new Vector3(0, -900, 0), damage: 50, owner: 'player', life: 1, radius: 0.5, damageKind: 'kinetic' });
  const c = controls(sim); c.fire = false;
  sim.step(DT, c); sim.step(DT, c);
  assert.ok(!v.ship.alive);
  assert.ok(sim.drainEvents().some((e) => e.type === 'explode' && e.wreck && e.wreck.velocity.y < -10));
  for (const [s, hull] of standing) assert.equal(s.dmg.hull, hull, s.stand.at);
});
