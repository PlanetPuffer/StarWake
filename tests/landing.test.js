// Landing on your side's capital ship (see src/sim/landing.js and docs/superpowers/specs/2026-11-26-landing-design.md,
// PR 1): a bay's mouth crossed inward under the speed limit starts a guided glide to the deck; aboard you cannot be
// hit and count as unseen while the fight runs on; the launch flings you out facing away from the hull, protected for
// a moment. A rival's bays are just openings in a hull; your own turns you away, unhurt, when you come in too fast.
// The approach is forgiving (the owner's feedback): any ship at full cruise lands, from well off straight in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { CAPITAL_ARRIVAL, CAPITAL_SPEED, CAPITAL_TURN_BACK } from '../src/sim/capital.js';
import { CORE_WINDOW } from '../src/sim/capitalfight.js';
import { EVENT_TYPES, createSim } from '../src/sim/world.js';
import { forwardOf, scaledParams } from '../src/sim/flight.js';
import { hullPoint, toLocal } from '../src/sim/boss.js';
import { SHIP_IDS, shipStats, startingProgress } from '../src/sim/progress.js';
import { SIDE_IDS } from '../src/sim/sides.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { FLING_SPEED, GLIDE_TIME, LAND_SPEED, LAUNCH_GUARD, approachOf, deckPose, mouthCrossing } from '../src/sim/landing.js';
import { bayLine } from '../src/ui/hud.js';
import { DT, controls, run } from './simkit.js';
import { ALONG, AT, BAY, approach, flyIn, maxedShip, quiet, typed, withCarrier } from './landingkit.js';

/** An enemy bolt fired point-blank at the player. */
function shoot(sim) {
  const p = sim.player.flight.position;
  sim.projectiles.spawn({ pos: p.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 400), damage: 10, owner: 'enemy', life: 1, radius: 0.6 });
}
const health = (sim) => sim.player.dmg.hull + sim.player.dmg.shield;

test('a bay\'s mouth is crossed only inward, through its opening', () => {
  const sim = quiet();
  const cap = sim.warpCapital(AT, ALONG);
  const bay = cap.plan.bays[BAY], [cx, cy, cz] = bay.center, [, hy, hz] = bay.half;
  assert.equal(bay.open[0], 1, 'the first bay opens to +x');
  const mouth = cx + bay.half[0];
  // (dx, y, z): dx out of the mouth, y and z off the opening's middle
  const w = (dx, y, z) => hullPoint(cap, new Vector3(mouth + dx, cy + y, cz + z), new Vector3());
  const t = mouthCrossing(cap, bay, w(10, 0, 0), w(-10, 0, 0));
  assert.ok(Math.abs(t - 0.5) < 1e-9, `half way: ${t}`);
  assert.equal(mouthCrossing(cap, bay, w(-10, 0, 0), w(10, 0, 0)), null, 'outward');
  assert.equal(mouthCrossing(cap, bay, w(10, 0, 0), w(5, 0, 0)), null, 'not yet in');
  assert.equal(mouthCrossing(cap, bay, w(10, hy + 12, 0), w(-10, hy + 12, 0)), null, 'above the opening');
  assert.equal(mouthCrossing(cap, bay, w(10, 0, hz + 5), w(-10, 0, hz + 5)), null, 'past its aft edge');
  assert.ok(mouthCrossing(cap, bay, w(10, hy - 1, hz - 1), w(-10, hy - 1, hz - 1)) !== null, 'just inside its corner');
});

test('the deck pose lies inside the bay, on its floor, facing out of the mouth', () => {
  const sim = quiet();
  const cap = sim.warpCapital(AT, ALONG);
  const bay = cap.plan.bays.find((b) => b.open[0] < 0); // one open to -x
  const pos = new Vector3(), q = new Quaternion();
  deckPose(cap, bay, 5, pos, q);
  const local = toLocal(cap, pos, new Vector3());
  assert.ok(Math.abs(local.x - bay.center[0]) < 1e-9 && Math.abs(local.z - bay.center[2]) < 1e-9);
  assert.ok(Math.abs(local.y - (bay.center[1] - bay.half[1] + 5)) < 1e-9, 'its radius above the floor');
  assert.ok(forwardOf(q, new Vector3()).distanceTo(new Vector3(...bay.open)) < 1e-9, 'nose out of the mouth');
});

test('crossing your capital\'s bay mouth under the limit, the game takes the stick: a glide of GLIDE_TIME to the deck', () => {
  const sim = quiet();
  const cap = withCarrier(sim);
  approach(sim, cap, 20);
  const before = run(sim, 1.5, () => controls(sim));
  assert.equal(typed(before, 'landing').length, 1);
  assert.equal(sim.player.landing.phase, 'glide');
  assert.equal(sim.landings, 1, 'the sector counts its landings');
  const glide = run(sim, GLIDE_TIME + DT, () => controls(sim, { throttle: 1, aimDir: new Vector3(0, 1, 0) })); // the stick is the game's
  assert.equal(typed(glide, 'landed').length, 1);
  assert.equal(sim.player.landing.phase, 'aboard');
  const pos = new Vector3(), q = new Quaternion();
  deckPose(cap, cap.plan.bays[BAY], sim.player.radius, pos, q);
  assert.ok(sim.player.flight.position.distanceTo(pos) < 1e-6, 'on the deck');
  assert.ok(sim.player.flight.quaternion.angleTo(q) < 1e-6, 'facing out');
  run(sim, 2, () => controls(sim));
  deckPose(cap, cap.plan.bays[BAY], sim.player.radius, pos, q);
  assert.ok(sim.player.flight.position.distanceTo(pos) < 1e-6, 'carried with the capital');
  assert.ok(sim.player.flight.velocity.distanceTo(cap.flight.velocity) < 1e-6);
  assert.ok(['landing', 'landed', 'launch'].every((t) => EVENT_TYPES.includes(t)), 'its events are registered');
});

test('the limit is above every ship\'s full cruise, its tracks maxed, closing on a moving capital, and below every ship\'s boost', () => {
  const ships = SIDE_IDS.flatMap((side) => SHIP_IDS.map((id) => scaledParams(TUNING_DEFAULTS, maxedShip(id, side))));
  const cruise = Math.max(...ships.map((p) => p.maxSpeed)), boost = Math.min(...ships.map((p) => p.boostSpeed));
  assert.ok(cruise + CAPITAL_SPEED <= LAND_SPEED, `cruise ${cruise.toFixed(1)} + ${CAPITAL_SPEED} against ${LAND_SPEED}`);
  assert.ok(LAND_SPEED < boost, `the slowest boost ${boost.toFixed(1)}`);
});

test('every ship, its tracks maxed, lands at full throttle without touching it (the owner\'s feedback)', () => {
  for (const side of SIDE_IDS) {
    for (const id of SHIP_IDS) {
      const sim = quiet(side, {}, maxedShip(id, side));
      const cap = withCarrier(sim);
      approach(sim, cap, sim.playerParams.maxSpeed, { out: 40 });
      const ev = run(sim, 1.5, () => controls(sim));
      assert.equal(typed(ev, 'landing').length, 1, `${side} ${id}`);
    }
  }
});

test('capture is generous: well off straight in, or near the opening\'s edge, the stick is taken all the same', () => {
  for (const [angle, inAlong, inUp] of [[60, 0, 0], [0, 3, 3], [45, 5, 4]]) { // how far in from the opening's edges
    const sim = quiet();
    const cap = withCarrier(sim);
    const [, hy, hz] = cap.plan.bays[BAY].half, sign = angle === 45 ? -1 : 1;
    const along = inAlong && sign * (hz - inAlong), up = inUp && sign * (hy - inUp);
    approach(sim, cap, 50, { angle, along, up, out: 30 });
    run(sim, 1.5, () => controls(sim));
    assert.equal(sim.player.landing?.phase, 'glide', `${angle}° at (${along}, ${up})`);
  }
  const sim = quiet();
  const cap = withCarrier(sim);
  sim.invincible = true;
  approach(sim, cap, 50, { angle: 85, out: 30 }); // skimming across the mouth
  run(sim, 1.5, () => controls(sim));
  assert.equal(sim.player.landing, null, 'a skim across the mouth is no landing');
});

test('at the opening\'s rim, full cruise still lands: the stick is taken as the ship\'s sphere reaches the mouth, before the hull', () => {
  for (const id of ['interceptor', 'wayfarer', 'mattock']) {
    for (const edge of [1, -0.5]) { // the way in from the rim, sign the side
      const sim = quiet('compact', {}, maxedShip(id, 'compact'));
      const cap = withCarrier(sim);
      const along = Math.sign(edge) * (cap.plan.bays[BAY].half[2] - Math.abs(edge));
      approach(sim, cap, sim.playerParams.maxSpeed, { along, out: 40 });
      const h = health(sim);
      const ev = run(sim, 1.5, () => controls(sim));
      assert.equal(typed(ev, 'landing').length, 1, `${id} at ${along}`);
      assert.equal(health(sim), h, `${id} at ${along}: unhurt`);
    }
  }
});

test('just past the opening\'s rim, the bay\'s edge does not hurt, whatever the rounding', () => {
  for (const id of ['interceptor', 'wayfarer']) {
    const sim = quiet('compact', {}, maxedShip(id, 'compact'));
    const cap = withCarrier(sim);
    const pad = sim.player.radius * 0.8; // its collide radius
    approach(sim, cap, sim.playerParams.maxSpeed, { along: cap.plan.bays[BAY].half[2] + pad * 1.2, out: 40 }); // its centre past the rim, its sphere over the bulkhead
    const h = health(sim);
    run(sim, 1.5, () => controls(sim));
    assert.equal(health(sim), h, `${id}: turned away or slid in, unhurt either way`);
  }
});

test('the glide does the slowing: it carries on from the speed you came in at, and stays in the bay to the deck', () => {
  const sim = quiet();
  const cap = withCarrier(sim);
  approach(sim, cap, 60, { angle: 30, out: 30 });
  let entry = 0, first = null;
  const bay = cap.plan.bays[BAY];
  for (let i = 0; i < Math.round((1 + GLIDE_TIME) / DT); i++) {
    const was = sim.player.landing;
    if (!was) entry = sim.player.flight.velocity.distanceTo(cap.flight.velocity);
    sim.step(DT, controls(sim));
    if (!sim.player.landing) continue;
    if (!was) first = sim.player.flight.velocity.distanceTo(cap.flight.velocity);
    const local = toLocal(cap, sim.player.flight.position, new Vector3());
    for (const [k, axis] of ['x', 'y', 'z'].entries()) {
      assert.ok(Math.abs(local[axis] - bay.center[k]) <= bay.half[k] + sim.player.radius, `${axis} ${local[axis].toFixed(2)} in the bay (from its mouth)`);
    }
  }
  assert.equal(sim.player.landing?.phase, 'aboard');
  assert.ok(first > 0.5 * entry, `no sudden stop at the mouth: ${entry.toFixed(1)} then ${first.toFixed(1)}`);
});

test('too fast (boosting) is a soft refusal: TOO FAST TO LAND, no landing, and the bay turns you away without a crash', () => {
  const sim = quiet();
  const cap = withCarrier(sim);
  approach(sim, cap, sim.playerParams.boostSpeed);
  const h = health(sim);
  const ev = run(sim, 2, () => controls(sim, { boost: true }));
  assert.equal(typed(ev, 'bayRefused').length, 1);
  assert.equal(typed(ev, 'landing').length, 0);
  assert.equal(sim.player.landing, null);
  assert.equal(health(sim), h, 'no crash damage from the deck');
  const local = toLocal(cap, sim.player.flight.position, new Vector3());
  const back = cap.plan.bays[BAY].center[0] - cap.plan.bays[BAY].half[0];
  assert.ok(local.x > back + sim.player.radius * 0.5, `kept off the bay's back wall at ${back}: x ${local.x.toFixed(1)}`);
  assert.ok(EVENT_TYPES.includes('bayRefused'));
});

test('an ordinary crash into your own capital\'s hull still hurts, away from its bays', () => {
  const sim = quiet();
  const cap = withCarrier(sim);
  const f = sim.player.flight;
  const block = cap.plan.solids.find((s) => s.part === 'bulkhead' && s.center[0] > 0); // forward of the first bay
  assert.ok(block, 'the plan has a bulkhead');
  const [x, y, z] = block.center;
  f.position.copy(hullPoint(cap, new Vector3(x + block.half[0] + 20, y, z), new Vector3())); // off its flank
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(-1, 0, 0));
  f.throttle = 1;
  f.velocity.set(-sim.playerParams.maxSpeed, 0, 0).add(cap.flight.velocity);
  const h = health(sim);
  run(sim, 1, () => controls(sim));
  assert.ok(health(sim) < h);
});

test('a rival\'s bays take no one in', () => {
  const sim = quiet('compact');
  const cap = withCarrier(sim, 'hegemony');
  sim.invincible = true;
  approach(sim, cap, 20);
  assert.equal(typed(flyIn(sim), 'landing').length, 0);
  assert.equal(sim.player.landing, null);
});

test('a capital fallen in a fleet fight takes no one in: its bar is down', () => {
  const sim = quiet();
  const cap = withCarrier(sim);
  cap.core = { left: CORE_WINDOW, foe: -1 }; // its bar down, its core exposed (see capitalfight.js)
  sim.invincible = true;
  approach(sim, cap, 20);
  assert.equal(typed(flyIn(sim, 1.5), 'landing').length, 0);
  assert.equal(sim.player.landing, null);
});

test('your capital fallen while you land on it throws you out of the bay, protected, gliding or aboard', () => {
  for (const phase of ['glide', 'aboard']) {
    const sim = quiet();
    const cap = withCarrier(sim);
    approach(sim, cap, 20);
    run(sim, phase === 'glide' ? 1.5 : 1.5 + GLIDE_TIME + 0.1, () => controls(sim));
    assert.equal(sim.player.landing?.phase, phase);
    const at = sim.player.flight.position.clone();
    cap.core = { left: CORE_WINDOW, foe: -1 };
    const launched = typed(run(sim, DT, () => controls(sim)), 'launch');
    assert.equal(sim.player.landing, null, `${phase}: out`);
    assert.deepEqual(launched.map((e) => e.forced), [true], `${phase}: launched by the fall, said so`);
    assert.ok(sim.player.guard > 0, `${phase}: protected`);
    assert.ok(sim.player.flight.position.distanceTo(at) < 5, `${phase}: flung from where it was, not moved`);
    const out = new Vector3(...cap.plan.bays[BAY].open).applyQuaternion(cap.flight.quaternion);
    assert.ok(forwardOf(sim.player.flight.quaternion, new Vector3()).dot(out) > 0.99, `${phase}: facing out (a step flown since)`);
    const rel = sim.player.flight.velocity.clone().sub(cap.flight.velocity);
    assert.ok(rel.dot(out) > FLING_SPEED * 0.9, `${phase}: flung out at speed`);
  }
});

test('from the mouth on, you cannot be hit and count as unseen; holds are let go and nothing fires', () => {
  const sim = quiet(); // the default loadout, a seeker in its secondary slot
  const cap = withCarrier(sim);
  approach(sim, cap, 20);
  run(sim, 1.5, () => controls(sim));
  assert.equal(sim.player.landing.phase, 'glide');
  assert.equal(sim.player.unseen, true);
  const h = health(sim);
  shoot(sim);
  run(sim, 0.2, () => controls(sim, { fire: true, secondary: true }));
  assert.equal(health(sim), h, 'untouched');
  let own = 0;
  sim.projectiles.forEachActive((b) => { if (b.owner === 'player') own++; });
  assert.equal(own, 0, 'the trigger does nothing aboard');
  run(sim, GLIDE_TIME, () => controls(sim, { fire: true }));
  assert.equal(sim.player.landing.phase, 'aboard');
  assert.equal(sim.player.unseen, true);
  assert.ok(sim.lastSeen.distanceTo(sim.player.flight.position) < 60, 'last seen at the bay');
});

test('the side ability\'s key does nothing from the mouth on', () => {
  const sim = quiet('compact', { abilities: { compact: { id: 'arcburst', level: 1 } } });
  const cap = withCarrier(sim);
  approach(sim, cap, 20);
  run(sim, 1.5, () => controls(sim));
  assert.equal(sim.player.landing?.phase, 'glide');
  const ev = run(sim, 0.5, (i) => controls(sim, { ability: i % 2 === 1 }));
  assert.equal(typed(ev, 'ability').length, 0, 'not started');
  assert.equal(sim.player.ability.cooldown, 0);
});

test('a leech on your hull is scraped off as you land', () => {
  const sim = quiet();
  const cap = withCarrier(sim);
  approach(sim, cap, 20);
  const leech = sim.spawnEnemy('leech', sim.player.flight.position.clone().add(new Vector3(0, 3, 3)));
  leech.latch = { host: sim.player, offset: new Vector3(0, 2, 3) }; // on your hull (see latch.js)
  const ev = run(sim, 1.5, () => controls(sim));
  assert.equal(sim.player.landing?.phase, 'glide');
  assert.equal(leech.latch, null);
  assert.equal(typed(ev, 'leechShed').length, 1);
});

test('launching flings you out of the bay facing away from the hull, protected for LAUNCH_GUARD', () => {
  const sim = quiet();
  const cap = withCarrier(sim);
  assert.equal(sim.launch(), false, 'not aboard');
  approach(sim, cap, 20);
  flyIn(sim);
  assert.equal(sim.player.landing.phase, 'aboard');
  assert.equal(sim.launch(), true);
  assert.equal(typed(sim.drainEvents(), 'launch').length, 1);
  assert.equal(sim.player.landing, null);
  const out = new Vector3(...cap.plan.bays[BAY].open).applyQuaternion(cap.flight.quaternion);
  assert.ok(forwardOf(sim.player.flight.quaternion, new Vector3()).distanceTo(out) < 1e-6, 'facing away from the hull');
  const rel = sim.player.flight.velocity.clone().sub(cap.flight.velocity);
  assert.ok(Math.abs(rel.dot(out) - FLING_SPEED) < 1e-6, 'flung out at speed');
  assert.equal(sim.player.unseen, false, 'seen again');
  const h = health(sim);
  shoot(sim);
  run(sim, 0.2, () => controls(sim));
  assert.equal(health(sim), h, 'protected');
  const local = toLocal(cap, sim.player.flight.position, new Vector3());
  const mouth = cap.plan.bays[BAY].center[0] + cap.plan.bays[BAY].half[0];
  assert.ok(local.x > mouth, `out of the bay: x ${local.x.toFixed(1)} past its mouth at ${mouth}`);
  run(sim, LAUNCH_GUARD, () => controls(sim));
  const h2 = health(sim);
  shoot(sim);
  run(sim, 0.2, () => controls(sim));
  assert.ok(health(sim) < h2, 'and hit again once the guard is over');
});

test('a capital turning as it crawls takes you in at whatever speed you come: its turn never steps a mouth past you', () => {
  const missed = [];
  for (const bay of [0, 1]) for (let speed = 8; speed <= 20; speed += 1) { // a mouth on either flank, one coming and one going as it turns
    const sim = quiet(), cap = sim.warpCapital(new Vector3(0, 0, CAPITAL_TURN_BACK / 2 - sim.plan.arena), ALONG); // nose out, near the edge: it turns for the middle
    run(sim, CAPITAL_ARRIVAL + 10, () => controls(sim));
    approach(sim, cap, speed, { bay, out: 6 });
    const was = cap.flight.quaternion.clone();
    flyIn(sim, 2);
    assert.ok(was.angleTo(cap.flight.quaternion) > 0.02, 'it turns');
    if (!sim.player.landing) missed.push(`bay ${bay} at ${speed}`);
  }
  assert.deepEqual(missed, []);
});

test('the sector is not cleared while you are aboard: its boss\'s clear waits for your launch', () => {
  const ship = shipStats({ ...startingProgress(1), side: 'compact' });
  const sim = createSim({ seed: 3, ship, sector: { number: 1, boss: 'carrier', hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  for (let i = 0; i < 4000 && !(sim.phase === 'boss' && sim.boss); i++) {
    if (sim.phase === 'wave') sim.skipWave();
    sim.step(DT, controls(sim));
  }
  assert.ok(sim.boss, 'the boss is in');
  const cap = sim.warpCapital(sim.player.flight.position.clone().add(new Vector3(0, 0, -700)), ALONG, 'meridian', { side: 'compact' });
  run(sim, CAPITAL_ARRIVAL + DT, () => controls(sim));
  approach(sim, cap, 20);
  flyIn(sim);
  assert.equal(sim.player.landing?.phase, 'aboard');
  sim.skipWave(); // the boss goes down while you are aboard
  const held = run(sim, 1, () => controls(sim));
  assert.equal(typed(held, 'sectorClear').length, 0);
  assert.equal(sim.cleared, false);
  sim.launch();
  const after = run(sim, 0.1, () => controls(sim));
  assert.equal(typed(after, 'sectorClear').length, 1);
  assert.equal(sim.cleared, true);
});

test("a boss-less sector's clear waits for your launch too: its final wave down while you are aboard clears nothing", () => {
  const ship = shipStats({ ...startingProgress(1), side: 'compact' });
  const sim = createSim({ seed: 3, ship, sector: { number: 1, boss: null, hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  for (let i = 0; i < 4000 && !(sim.phase === 'wave' && sim.waveIndex === sim.waveTotal - 1); i++) {
    if (sim.phase === 'wave') sim.skipWave();
    sim.step(DT, controls(sim));
  }
  assert.equal(sim.waveIndex, sim.waveTotal - 1, 'the final wave is in');
  const cap = sim.warpCapital(sim.player.flight.position.clone().add(new Vector3(0, 0, -700)), ALONG, 'meridian', { side: 'compact' });
  run(sim, CAPITAL_ARRIVAL + DT, () => controls(sim));
  approach(sim, cap, 20);
  flyIn(sim);
  assert.equal(sim.player.landing?.phase, 'aboard');
  for (let i = 0; i < 200 && (sim.enemies.some((e) => e.alive && !e.friendly) || sim.phase === 'wave'); i++) {
    sim.skipWave(); // the final wave goes down while you are aboard
    sim.step(DT, controls(sim));
    if (typed(sim.drainEvents(), 'sectorClear').length) assert.fail('cleared while aboard');
  }
  assert.equal(sim.cleared, false);
  sim.launch();
  const after = run(sim, 0.5, () => controls(sim));
  assert.equal(typed(after, 'sectorClear').length, 1);
  assert.equal(sim.cleared, true);
});

test('the approach cue: the bay you are heading for, within range, your closing speed and whether it is fine', () => {
  const sim = quiet();
  const cap = withCarrier(sim);
  assert.equal(approachOf(sim), null, 'far off');
  approach(sim, cap, 50, { out: 60 });
  const a = approachOf(sim);
  assert.equal(a.bay, BAY);
  assert.equal(a.limit, LAND_SPEED);
  assert.ok(Math.abs(a.speed - 50) < 1e-6);
  assert.equal(a.fast, false);
  const b = cap.plan.bays[BAY];
  assert.ok(a.mouth.distanceTo(hullPoint(cap, new Vector3(b.center[0] + b.half[0], 0, b.center[2]), new Vector3())) < 1e-6, 'its mouth, for the marker');
  approach(sim, cap, 50, { bay: 2, out: 60, angle: 20 });
  assert.equal(approachOf(sim).bay, 2, 'the one you are heading for');
  approach(sim, cap, 50, { out: 20, along: cap.plan.bays[BAY].half[2] - 2 });
  assert.equal(approachOf(sim)?.bay, BAY, 'close in, aimed near its rim: still cued');
  sim.player.flight.velocity.negate();
  assert.equal(approachOf(sim), null, 'heading away');
  approach(sim, cap, LAND_SPEED + 5, { out: 60 });
  assert.equal(approachOf(sim).fast, true);
  const rival = quiet();
  approach(rival, withCarrier(rival, 'hegemony'), 20, { out: 60 });
  assert.equal(approachOf(rival), null, 'a rival\'s bays are not yours to land in');
});

test('the HUD\'s bay line names the bay and says whether your speed is fine, or TOO FAST TO LAND; nothing elsewhere', () => {
  const sim = quiet();
  assert.deepEqual(bayLine(sim), { text: '', fast: false });
  const cap = withCarrier(sim);
  approach(sim, cap, 50, { out: 60 });
  assert.deepEqual(bayLine(sim), { text: `BAY ${BAY + 1} · SPEED OK · 50 / ${LAND_SPEED}`, fast: false });
  approach(sim, cap, LAND_SPEED + 7, { out: 60 });
  assert.deepEqual(bayLine(sim), { text: `BAY ${BAY + 1} · TOO FAST TO LAND · ${LAND_SPEED + 7} / ${LAND_SPEED}`, fast: true });
});
