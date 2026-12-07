// The Bloom's first three abilities in the sim (the creature expansion, §5; PR 4b): each in a quiet arena, flying for
// the Bloom, on its key, as its rule says. What each brings is a ship of the Bloom's among the enemies, on your side.
// Their rules alone are in bloomabilities.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { statsFor } from '../src/sim/arsenal.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { forwardOf } from '../src/sim/flight.js';
import { EVENT_TYPES, POINTS, WING_SHARE } from '../src/sim/world.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { fusionStats } from '../src/sim/fusion.js';
import { createSim } from '../src/sim/world.js';
import { fillTerritory } from '../src/sim/territory.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { DT, arena, controls, dartAhead, landed, placeAhead, run } from './simkit.js';

/** A quiet arena flying for the Bloom with ability `id` at `level` fitted, its raiders the rogues. */
const fitted = (id, level = 1) => arena({ abilities: { bloom: { id, level } } }, {}, 5, { ship: shipStats({ ...startingProgress(0), side: 'bloom' }) });

/** Press the ability key on step `at` of a run (held one step), with `extra` controls on every step. */
const press = (sim, at = 2, extra = {}) => (i) => controls(sim, { ...extra, ability: i === at });
const ofType = (events, type) => events.filter((e) => e.type === type);
const live = (sim, pred) => sim.enemies.filter((e) => e.alive && pred(e));

/** One overwhelming bolt into `ship` from above, fired for `side` by `source` (the player's when `owner` is): the step's events. */
function kill(sim, ship, { owner = 'player', side = null, source = -1 } = {}) {
  const from = ship.flight.position.clone().add(new Vector3(0, ship.radius + 3, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -600, 0), damage: 1e7, owner, side, source, life: 0.1, radius: 0.6 });
  return run(sim, DT * 2, () => controls(sim));
}

test("every Bloom ability's event is a registered event", () => {
  for (const type of ['riderLaunch', 'wreckRaised', 'shoalCall', 'calledGone']) assert.ok(EVENT_TYPES.includes(type), type);
});

// ---- Rider ----

test('a rider refuses with no target or one out of reach, costing nothing', () => {
  const sim = fitted('launchrider');
  const st = statsFor('launchrider', 1);
  let events = run(sim, 0.2, press(sim));
  assert.ok(ofType(events, 'abilityRefused').some((e) => e.reason === 'none'));
  const far = dartAhead(sim, st.reach + 150);
  run(sim, 0.1, () => controls(sim));
  assert.equal(sim.player.target, far);
  events = run(sim, 0.2, press(sim));
  assert.ok(ofType(events, 'abilityRefused').some((e) => e.reason === 'far'));
  assert.equal(sim.player.ability.cooldown, 0, 'a refusal costs no cooldown');
});

test('a rider leaps onto your target and takes it at once: it fights for the Bloom, on your side, for its time, then is let go, never fused', () => {
  const sim = fitted('launchrider');
  const st = statsFor('launchrider', 1);
  const host = dartAhead(sim, 250);
  host.stun = 0;
  run(sim, 0.1, () => controls(sim));
  const events = run(sim, 3 * DT, press(sim));
  const [leap] = ofType(events, 'riderLaunch');
  assert.ok(leap && leap.host === host.id, 'the leap, onto the target');
  const [rider] = live(sim, (e) => e.role === 'rider');
  assert.equal(rider.latch?.host, host, 'latched on at once');
  assert.equal(rider.called, 'launchrider');
  assert.equal(host.taken?.rider, rider);
  assert.deepEqual([host.side, host.friendly, host.taken.from, host.taken.turned], ['bloom', true, 'rogue', true], 'turned at once: no limp');
  assert.equal(host.stun, 0);
  const prey = landed(placeAhead(sim, sim.spawnEnemy('dart', new Vector3()), 450, 80));
  prey.stun = 1000;
  run(sim, 2, () => controls(sim));
  assert.equal(host.ai.quarry, prey, 'it goes for the nearest hostile ship');
  run(sim, st.duration, () => controls(sim));
  assert.deepEqual([host.side, host.friendly, host.taken, host.fusion], ['rogue', false, null, null], 'let go: its own again, never fused');
  assert.equal(rider.alive, false, 'the rider is gone');
  assert.ok(sim.player.ability.cooldown > 0);
});

test("shooting the rider off frees its ship at once and ends the ability", () => {
  const sim = fitted('launchrider');
  const host = dartAhead(sim, 250);
  run(sim, 0.1, () => controls(sim));
  run(sim, 3 * DT, press(sim));
  const [rider] = live(sim, (e) => e.role === 'rider');
  kill(sim, rider, { owner: 'enemy', side: 'rogue' });
  assert.equal(rider.alive, false);
  assert.deepEqual([host.side, host.taken], ['rogue', null], 'freed');
  assert.equal(sim.player.ability.active, 0, 'ended');
  assert.ok(sim.player.ability.cooldown > 0, 'cooling down');
});

test('a rider never takes a boss or its parts (the rest of what it refuses is in bloomabilities.test.js)', () => {
  const sim = fitted('launchrider');
  const f = sim.player.flight;
  const boss = landed(sim.spawnBoss(forwardOf(f.quaternion, new Vector3()).multiplyScalar(320).add(f.position), 'carrier'));
  boss.stun = 1000;
  run(sim, 0.2, () => controls(sim));
  const t = sim.player.target;
  assert.ok(t === boss || t?.mount?.host === boss, 'the boss or a part of it targeted');
  const events = run(sim, 0.1, press(sim, 1));
  assert.ok(ofType(events, 'abilityRefused').some((e) => e.reason === 'held'), 'a boss or its part');
  assert.ok(!live(sim, (e) => e.role === 'rider').length);
});

test("a ship your rider holds pays its kills to you as the wing's; your fire passes it by", () => {
  const sim = fitted('launchrider');
  const host = dartAhead(sim, 250);
  run(sim, 0.1, () => controls(sim));
  run(sim, 3 * DT, press(sim));
  const prey = landed(placeAhead(sim, sim.spawnEnemy('dart', new Vector3()), 600, 200));
  prey.stun = 1000;
  const score = sim.score;
  const events = kill(sim, prey, { owner: 'enemy', side: 'bloom', source: host.id });
  const [k] = ofType(events, 'kill');
  assert.equal(k?.by, 'wing');
  assert.equal(sim.score - score, Math.round(POINTS.dart * WING_SHARE));
  const hull = host.dmg.hull;
  kill(sim, host);
  assert.equal(host.dmg.hull, hull, 'your bolt passes it by');
});

test("a ship your rider holds keeps its wave open, as it is its own side's again once let go", () => {
  const sector = { number: 6, boss: 'carrier', hull: null, score: 0, slot: 0, twist: null, territory: fillTerritory('open', 'bloom', 'compact') };
  const loadout = mergeLoadout({ abilities: { bloom: { id: 'launchrider', level: 1 } } });
  const sim = createSim({ seed: 3, environment: 'belt', sector, loadout, ship: shipStats({ ...startingProgress(1), side: 'bloom' }) });
  sim.invincible = true;
  for (const w of sim.waves) {
    w.splice(1);
    Object.assign(w[0], { role: 'dart', count: 1 });
  }
  for (let i = 0; i < 40 / DT && !sim.enemies.some((x) => x.alive && x.wave === 0 && !(x.arrival > 0)); i++) run(sim, DT, () => controls(sim));
  const e = sim.enemies.find((x) => x.alive && x.wave === 0);
  e.stun = 1000;
  placeAhead(sim, e, 200);
  run(sim, 0.2, () => controls(sim));
  assert.equal(sim.player.target, e);
  run(sim, 3 * DT, press(sim, 1));
  assert.equal(e.side, 'bloom', 'ridden');
  run(sim, 1, () => controls(sim));
  assert.deepEqual([sim.phase, sim.waveIndex], ['wave', 0], 'its wave still open');
});

// ---- Wake ----

test('a wake refuses with no fresh wreck near: none yet, too far, too old, or one that cannot fight', () => {
  const sim = fitted('wakewreck');
  const st = statsFor('wakewreck', 1);
  let events = run(sim, 0.2, press(sim));
  assert.ok(ofType(events, 'abilityRefused').some((e) => e.reason === 'none'));
  const sniper = landed(placeAhead(sim, sim.spawnEnemy('sniper', new Vector3()), 200));
  kill(sim, sniper);
  const far = landed(placeAhead(sim, sim.spawnEnemy('dart', new Vector3()), st.reach + 200));
  kill(sim, far);
  events = run(sim, 0.2, press(sim));
  assert.ok(ofType(events, 'abilityRefused').some((e) => e.reason === 'none'), 'a sniper, and a dart beyond reach');
  const old = landed(placeAhead(sim, sim.spawnEnemy('dart', new Vector3()), 200));
  kill(sim, old);
  run(sim, st.recent + 0.5, () => controls(sim));
  events = run(sim, 0.2, press(sim));
  assert.ok(ofType(events, 'abilityRefused').some((e) => e.reason === 'none'), 'too old');
  assert.equal(sim.player.ability.cooldown, 0);
});

test('a wake raises the nearest fresh wreck as a fusion on your side, at its hull share, for its time; then it falls apart, unscored', () => {
  const sim = fitted('wakewreck');
  const st = statsFor('wakewreck', 1);
  const e = landed(placeAhead(sim, sim.spawnEnemy('strafer', new Vector3()), 220));
  const at = e.flight.position.clone();
  kill(sim, e);
  const events = run(sim, 3 * DT, press(sim));
  const [raised] = ofType(events, 'wreckRaised');
  assert.ok(raised && raised.of === e.id);
  const [w] = live(sim, (s) => s.id === raised.id);
  assert.deepEqual([w.role, w.fusion, w.side, w.friendly, w.woken, w.called], ['strafer', 'rogue', 'bloom', true, true, 'wakewreck']);
  assert.ok(w.flight.position.distanceTo(at) < 20, 'where it died');
  const grown = fusionStats('strafer', 'rogue');
  assert.ok(Math.abs(w.dmg.hullMax + w.dmg.fleshMax - st.hull * (grown.hull + grown.flesh) * sim.difficulty.hull) < 1e-6, 'at its hull share');
  const score = sim.score;
  run(sim, st.duration + 0.1, () => controls(sim));
  assert.equal(w.alive, false, 'it falls apart');
  assert.equal(sim.score, score, 'unscored');
  sim.player.ability.cooldown = 0;
  const again = run(sim, 0.2, press(sim));
  assert.ok(ofType(again, 'abilityRefused').length > 0, 'a raised wreck never rises again, nor the one it was');
});

test('a wake ends early once what it raised is killed', () => {
  const sim = fitted('wakewreck');
  const e = landed(placeAhead(sim, sim.spawnEnemy('dart', new Vector3()), 220));
  kill(sim, e);
  run(sim, 3 * DT, press(sim));
  const [w] = live(sim, (s) => s.called === 'wakewreck');
  kill(sim, w, { owner: 'enemy', side: 'rogue' });
  assert.equal(sim.player.ability.active, 0);
  assert.ok(sim.player.ability.cooldown > 0);
});

// ---- Shoal ----

test("a shoal's skimmers burst from your tail on your side and hunt the nearest hostile ship; they leave at its end", () => {
  const sim = fitted('callshoal');
  const st = statsFor('callshoal', 1);
  const events = run(sim, 3 * DT, press(sim));
  assert.equal(ofType(events, 'shoalCall').length, 1);
  const shoal = live(sim, (e) => e.called === 'callshoal');
  assert.equal(shoal.length, st.count);
  const back = forwardOf(sim.player.flight.quaternion, new Vector3()).negate();
  for (const s of shoal) {
    assert.deepEqual([s.role, s.side, s.friendly], ['skimmer', 'bloom', true]);
    assert.ok(s.flight.position.clone().sub(sim.player.flight.position).dot(back) > 0, 'behind you');
  }
  const prey = landed(placeAhead(sim, sim.spawnEnemy('gunboat', new Vector3()), 300));
  prey.stun = 1000;
  prey.dmg.shield = prey.dmg.shieldMax = 0;
  prey.dmg.hull = prey.dmg.hullMax = 1e6;
  run(sim, 2, () => controls(sim));
  assert.ok(shoal.every((s) => s.ai.quarry === prey), 'each hunts it');
  run(sim, st.duration, () => controls(sim));
  assert.ok(prey.dmg.hull < 1e6, 'their acid reached it');
  assert.ok(shoal.every((s) => !s.alive), 'gone at its end');
  assert.ok(sim.player.ability.cooldown > 0);
});

test('a shoal takes no room in the field: the waves still spawn as many as before', () => {
  const sim = fitted('callshoal');
  run(sim, 3 * DT, press(sim));
  let spawned = 0;
  while (sim.spawnEnemy('dart', new Vector3(0, 0, -900 - 30 * spawned))) spawned++;
  assert.equal(spawned, sim.fieldMax, 'the whole field still comes');
});

test('a shoal is refused when there is no fight (the gate open, a descent), and ends early once every skimmer is down', () => {
  const sim = fitted('callshoal');
  sim.phase = 'gate';
  const events = run(sim, 0.2, press(sim));
  assert.ok(ofType(events, 'abilityRefused').some((e) => e.reason === 'phase'));
  sim.phase = 'free';
  run(sim, 3 * DT, press(sim));
  for (const s of live(sim, (e) => e.called === 'callshoal')) kill(sim, s, { owner: 'enemy', side: 'rogue' });
  assert.equal(sim.player.ability.active, 0);
});

test('with nothing to hunt a shoal stays about you; a skimmer of it never fires on you', () => {
  const sim = fitted('callshoal');
  sim.invincible = false;
  const hull = sim.player.dmg.hull + sim.player.dmg.shield;
  run(sim, 3 * DT, press(sim, 2, { throttle: 1 }));
  run(sim, 6, () => controls(sim, { throttle: 1 }));
  for (const s of live(sim, (e) => e.called === 'callshoal')) assert.ok(s.flight.position.distanceTo(sim.player.flight.position) < 500, 'about you');
  assert.equal(sim.player.dmg.hull + sim.player.dmg.shield, hull, 'untouched');
  assert.ok(ROLE_STATS.skimmer.creature);
});
