// The Bloom's gear in the sim (the creature expansion, §5; PR 5): the acid sprayer and the spore pod, each in a quiet
// arena flying for the Bloom. Their sale and arming are in sidegear.test.js, their model in curvekit.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { statsFor } from '../src/sim/arsenal.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { EVENT_TYPES, SPORE_PUFFS } from '../src/sim/world.js';
import { multiplier } from '../src/sim/matchups.js';
import { BLOOM_EDGE } from '../src/sim/sides.js';
import { SPRAY_BURN_KIND } from '../src/sim/guns.js';
import { DT, arena, controls, placeAhead, run } from './simkit.js';
import { createDome } from '../src/sim/domes.js';

const BLOOM = () => shipStats({ ...startingProgress(0), side: 'bloom' });
/** A quiet arena flying for the Bloom with `loadout`, its raiders the rogues. */
const bloomArena = (loadout = {}) => arena(loadout, {}, 5, { ship: BLOOM() });
const sprayer = (level = 1, loadout = {}) => bloomArena({ primary: { id: 'acidsprayer', level }, ...loadout });
const podded = (level = 1) => bloomArena({ secondaries: [{ id: 'sporepod', level }, null, null, null] });
const ofType = (events, type) => events.filter((e) => e.type === type);

/** A rogue `role` at rest `ahead` of you (and `side` to your right), stunned, with `hull` and `shield`, its shield never back. */
function sitting(sim, role, ahead, side = 0, { hull = 1000, shield = 0 } = {}) {
  const e = placeAhead(sim, sim.spawnEnemy(role, new Vector3()), ahead, side);
  e.dmg.hull = e.dmg.hullMax = hull;
  e.dmg.shield = e.dmg.shieldMax = shield;
  e.dmg.regenTimer = Infinity;
  e.stun = 1000;
  e.arrival = 0;
  return e;
}
/** Keep `ships` where they are, at rest, each step (a stunned ship still drifts). */
const holding = (sim, ships, extra = {}) => {
  const at = ships.map((e) => e.flight.position.clone());
  return () => {
    ships.forEach((e, k) => { e.flight.position.copy(at[k]); e.flight.velocity.set(0, 0, 0); });
    return controls(sim, extra);
  };
};

test("the gear's new events are registered", () => {
  for (const type of ['podFire', 'spores']) assert.ok(EVENT_TYPES.includes(type), type);
});

// ---- The acid sprayer ----

test('the acid sprayer fires a stream of acid droplets, its pellets a pull, out to its short reach', () => {
  const sim = sprayer();
  const st = statsFor('acidsprayer', 1);
  sim.step(DT, controls(sim, { fire: true }));
  const shots = [];
  sim.projectiles.forEachActive((b) => shots.push([b.kind, b.damageKind, b.owner]));
  assert.deepEqual(shots, Array.from({ length: st.pellets }, () => ['spray', 'acid', 'player']));
  const near = sitting(sim, 'dart', st.range * 0.6);
  run(sim, 1, () => controls(sim, { fire: true }));
  assert.ok(near.dmg.hull < 1000, 'within its reach');
  const far = sprayer(), out = sitting(far, 'dart', st.range + 120);
  run(far, 1.5, () => controls(far, { fire: true }));
  assert.equal(out.dmg.hull, 1000, 'beyond its reach');
});

test("the acid sprayer eats shields: acid on a shield, your refit's edge on it", () => {
  const sim = sprayer();
  const st = statsFor('acidsprayer', 1);
  const e = sitting(sim, 'dart', 150, 0, { shield: 1000 });
  sim.ship.shieldEdge = BLOOM_EDGE;
  const events = run(sim, 0.6, holding(sim, [e], { fire: true }));
  const droplets = ofType(events, 'hit').filter((h) => h.targetId === e.id).length;
  assert.ok(droplets > 0);
  assert.equal(e.dmg.hull, 1000, 'nothing reaches the hull through a shield');
  const eaten = 1000 - e.dmg.shield, each = st.damage * multiplier('acid', 'shield') * BLOOM_EDGE;
  const burnt = eaten - droplets * each; // the rest is the burn's, untyped (×1 on a shield, your edge on it), for at most the time it ran
  assert.ok(burnt > -1e-6 && burnt <= st.burn * BLOOM_EDGE * 0.6 + 1e-6, `${eaten.toFixed(1)} eaten by ${droplets} droplets of ${each}`);
});

test('a droplet that hurts a ship sets it burning, and it burns on for its time after the stream leaves it', () => {
  const sim = sprayer();
  const st = statsFor('acidsprayer', 1);
  const e = sitting(sim, 'dart', 150);
  let events = [];
  for (let i = 0; i < 60 && !e.burn; i++) events.push(...run(sim, DT, holding(sim, [e], { fire: true })));
  assert.ok(e.burn, 'burning');
  assert.deepEqual([e.burn.dps, e.burn.kind], [st.burn, SPRAY_BURN_KIND]);
  run(sim, 0.5, holding(sim, [e], { fire: true }));
  assert.ok(e.burn.left > st.burnTime - 0.2, 'kept burning while the stream is on it');
  const hull = e.dmg.hull;
  events = run(sim, 0.3, holding(sim, [e])); // droplets still in flight land
  const before = e.dmg.hull;
  events.push(...run(sim, st.burnTime, holding(sim, [e])));
  assert.ok(hull - e.dmg.hull > 0, 'it burned on');
  assert.equal(e.burn, null, 'its time is up');
  assert.ok(before - e.dmg.hull <= st.burn * st.burnTime + 1e-6, 'no longer than its time');
  assert.ok(ofType(events, 'burning').some((x) => x.id === e.id), 'it fumes');
});

test('only your own droplets set a burn: one turned back at you (a mirror plate) does not', () => {
  const sim = sprayer();
  sim.invincible = false;
  run(sim, 2 * DT, (i) => controls(sim, { fire: i === 0 })); // your gun has fired, so its shot carries its burn
  assert.ok(sim.player.primary.shot.burn > 0);
  const at = sim.player.flight.position, from = at.clone().add(new Vector3(0, 0, -60));
  sim.projectiles.spawn({ pos: from, vel: at.clone().sub(from).normalize().multiplyScalar(600), damage: 5, owner: 'enemy', life: 0.3, radius: 0.6, kind: 'spray', damageKind: 'acid' });
  const before = sim.player.dmg.hull + sim.player.dmg.shield;
  run(sim, 0.2, () => controls(sim));
  assert.ok(sim.player.dmg.hull + sim.player.dmg.shield < before, 'it hit you');
  assert.ok(!sim.player.burn, 'and set nothing burning');
});

test("a sprayer's burn is your fire: a ship it burns to death is your kill", () => {
  const sim = sprayer();
  const st = statsFor('acidsprayer', 1);
  const e = sitting(sim, 'dart', 150, 0, { hull: 1000 });
  for (let i = 0; i < 60 && !e.burn; i++) run(sim, DT, holding(sim, [e], { fire: true }));
  assert.ok(e.burn);
  e.dmg.hull = st.burn * 0.5; // the burn alone finishes it
  const events = run(sim, st.burnTime, holding(sim, [e]));
  assert.equal(e.alive, false);
  assert.ok(ofType(events, 'kill').length === 1, 'scored as yours');
});

test('one burn a ship: a stronger burn is never cut short by a weaker one, and takes its place', () => {
  const st = statsFor('acidsprayer', 1), spit = statsFor('acidspit', 5);
  assert.ok(spit.burn * (spit.burnTime - 0.6) > st.burn * st.burnTime, "a fresh spit's burn has more to deal than the spray's");
  const sim = sprayer(1, { abilities: { bloom: { id: 'acidspit', level: 5 } } });
  const e = sitting(sim, 'dart', 120, 0, { hull: 5000 });
  run(sim, 3 * DT, (i) => controls(sim, { ability: i === 1 })); // the spit's gout and its burn
  assert.deepEqual([e.burn?.dps, e.burn?.kind], [spit.burn, 'acid'], "the spit's");
  run(sim, 0.5, holding(sim, [e], { fire: true }));
  assert.equal(e.burn.dps, spit.burn, "the spray's burn, with less left to deal, waits");
  run(sim, spit.burnTime, holding(sim, [e], { fire: true }));
  assert.equal(e.burn.dps, st.burn, "once the spit's has less left than a fresh one, the spray's takes over");
});

// ---- The spore pod ----

test('a spore pod flies from your nose and bursts into a cloud beside the first enemy it passes', () => {
  const sim = podded();
  const st = statsFor('sporepod', 1);
  const e = sitting(sim, 'dart', 300);
  const events = run(sim, 3, (i) => holding(sim, [e], { secondary: i === 2 })());
  assert.equal(ofType(events, 'podFire').length, 1);
  const [burst] = ofType(events, 'spores');
  assert.ok(burst, 'it burst');
  assert.ok(burst.pos.distanceTo(e.flight.position) < st.fuse + e.radius * 2, `${burst.pos.distanceTo(e.flight.position).toFixed(1)} from it`);
  assert.equal(sim.spores.activeCount, SPORE_PUFFS, 'its cloud hangs, a puff on its burst and one out each way');
  assert.equal(sim.player.secondaries[0].charges, st.charges - 1, 'a charge spent');
});

test('with nothing in its way a spore pod bursts at the end of its flight: its range, carried on by your own speed', () => {
  const sim = podded();
  const st = statsFor('sporepod', 1);
  const events = run(sim, st.range / st.speed + 1, (i) => controls(sim, { secondary: i === 2 }));
  const [fired] = ofType(events, 'podFire'), [burst] = ofType(events, 'spores');
  const carried = sim.player.flight.velocity.length() * (st.range / st.speed); // you fly on at your cruise
  assert.ok(burst && Math.abs(burst.pos.distanceTo(fired.pos) - (st.range + carried)) < 20, `burst ${burst?.pos.distanceTo(fired.pos).toFixed(0)} out`);
});

test('its cloud eats at every enemy inside for its linger: a shield as acid does (your edge on it), any hull alike; then it is gone', () => {
  const sim = podded();
  const st = statsFor('sporepod', 1);
  sim.ship.shieldEdge = BLOOM_EDGE;
  const shielded = sitting(sim, 'dart', 300, 0, { shield: 1000 }), armoured = sitting(sim, 'gunboat', 300, 14);
  const outside = sitting(sim, 'dart', 300, 400);
  assert.equal(armoured.class, 'armoured');
  const held = holding(sim, [shielded, armoured, outside]);
  run(sim, 3 * DT, (i) => ({ ...held(), secondary: i === 1 }));
  while (sim.spores.activeCount === 0 && sim.time < 5) run(sim, DT, held);
  const eaten = () => [1000 - shielded.dmg.shield, 1000 - armoured.dmg.hull];
  const [s0, h0] = eaten();
  run(sim, 0.5, held);
  const [s1, h1] = eaten();
  const close = (a, b, what) => assert.ok(Math.abs(a - b) < 0.05 * b, `${what}: ${a.toFixed(2)} against ${b.toFixed(2)}`);
  close(s1 - s0, st.damage * 0.5 * multiplier('acid', 'shield') * BLOOM_EDGE, 'a shield eaten as acid eats it');
  close(h1 - h0, st.damage * 0.5, 'an armoured hull eaten in full: no class resists it');
  run(sim, st.linger + 1, held);
  assert.equal(shielded.dmg.hull, 1000, 'the shield took it all');
  assert.ok(1000 - armoured.dmg.hull <= st.damage * st.linger + 1e-6, 'no more than its linger');
  assert.equal(outside.dmg.hull, 1000, 'nothing outside it');
  assert.equal(sim.spores.activeCount, 0, 'gone');
});

/** A spore puff of a level-1 pod's (its `damage` set, as sporeBurst lays it) at `pos`. */
const puffAt = (sim, pos, st = statsFor('sporepod', 1)) => Object.assign(sim.spores.lay(pos, st.blast, st.linger), { damage: st.damage });
/** What `e` has left, every layer. */
const whole = (e) => e.dmg.hull + e.dmg.shield + e.dmg.flesh;

test("its cloud never touches you, your wing or a ship on your side", () => {
  const sim = podded();
  sim.invincible = false;
  const ally = sim.spawnEnemy('skimmer', new Vector3(), undefined, undefined, { side: 'bloom' }); // a skimmer: the Bloom's, so yours
  const [mate] = sim.callWing({ elite: false });
  const foe = sitting(sim, 'dart', 300, 400);
  puffAt(sim, sim.player.flight.position);
  puffAt(sim, sim.player.flight.position.clone().add(new Vector3(0, 0, -60)));
  placeAhead(sim, ally, 60);
  placeAhead(sim, mate, 30, 10);
  puffAt(sim, foe.flight.position);
  ally.arrival = 0;
  mate.arrival = 0;
  const you = whole(sim.player), allyHas = whole(ally), mateHas = whole(mate);
  run(sim, 1, holding(sim, [ally, mate, foe]));
  assert.ok(whole(foe) < 1000, 'a foe in it is eaten');
  assert.equal(whole(sim.player), you, 'not you');
  assert.equal(whole(mate), mateHas, 'not your wing');
  assert.equal(whole(ally), allyHas, 'not a ship on your side');
});

test('its cloud eats a body once a step: a ship and its parts in it take what a lone ship takes', () => {
  const sim = podded();
  const st = statsFor('sporepod', 1);
  const saw = sitting(sim, 'buzzsaw', 300), dart = sitting(sim, 'dart', 300, 400);
  const parts = sim.enemies.filter((e) => e.mount?.host === saw);
  assert.ok(parts.length > 0, 'it has parts');
  for (const p of parts) p.arrival = 0;
  const held = holding(sim, [saw, dart]);
  run(sim, 2 * DT, held);
  puffAt(sim, saw.flight.position);
  puffAt(sim, dart.flight.position);
  const s0 = whole(saw), d0 = whole(dart);
  run(sim, 1, held);
  const sawLost = s0 - whole(saw), dartLost = d0 - whole(dart);
  assert.ok(dartLost > 0.9 * st.damage, `the dart: ${dartLost.toFixed(1)}`);
  assert.ok(Math.abs(sawLost - dartLost) < 0.02 * dartLost, `the saw ${sawLost.toFixed(1)} against the dart ${dartLost.toFixed(1)}`);
});

test("its cloud does not reach through a standing dome", () => {
  const sim = podded();
  const st = statsFor('sporepod', 1);
  const e = sitting(sim, 'dart', 300);
  sim.domes.push(createDome(e.flight.position.clone(), 25, null));
  puffAt(sim, e.flight.position.clone().add(new Vector3(0, 0, 40)), st);
  run(sim, 1, holding(sim, [e]));
  assert.equal(e.dmg.hull, 1000);
});

test('a puff a dome stops never shields a ship from another puff that reaches it', () => {
  const sim = podded();
  const st = statsFor('sporepod', 1);
  const e = sitting(sim, 'dart', 300);
  const behind = e.flight.position.clone().add(new Vector3(0, 0, 20));
  sim.domes.push(createDome(behind.clone(), 12, null)); // over the first puff alone
  puffAt(sim, behind, st);
  puffAt(sim, e.flight.position.clone().add(new Vector3(0, 0, -20)), st);
  run(sim, 1, holding(sim, [e]));
  assert.ok(1000 - e.dmg.hull > 0.9 * st.damage, `${(1000 - e.dmg.hull).toFixed(1)} eaten`);
});

test('the gear draws nothing: a run with it fired takes the same course from a seed', () => {
  const trace = () => {
    const sim = bloomArena({ primary: { id: 'acidsprayer', level: 3 }, secondaries: [{ id: 'sporepod', level: 3 }, null, null, null] });
    sitting(sim, 'dart', 200);
    sitting(sim, 'strafer', 280, 30);
    run(sim, 4, (i) => controls(sim, { fire: true, secondary: i % 90 === 5 }));
    return sim.enemies.map((e) => [e.dmg.hull.toFixed(6), e.dmg.shield.toFixed(6)]).join();
  };
  assert.equal(trace(), trace());
});
