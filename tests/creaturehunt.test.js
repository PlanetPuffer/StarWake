// The creatures hunt every hostile ship (the creature expansion, §7; PR 7: the spore, the mimic, the barbshell and the
// jelly): a creature's prey is the nearest ship of a side hostile to the Bloom, preferring you as the raiders' quarry
// does, and its effect lands on whatever it hunts, through the paths yours take. For a Bloom pilot they are allies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { createSim, BITE_DAMAGE, FIN_NIP, LEECH_DRAIN, RAKE_DAMAGE, SPORE_DAMAGE } from '../src/sim/world.js';
import { JELLY_WAVE, LEECH_MAX, PREY_ROLES, QUARRY_ROLES, ROLE_STATS, hunts } from '../src/sim/ai.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { DT, controls, landed, placeAhead, run } from './simkit.js';

const ofType = (events, type) => events.filter((e) => e.type === type);

/**
 * A quiet belt sim flying for `side` against `raiders`. The Bloom is not playable yet (no refit, no paint), so a Bloom
 * pilot is an unaligned one with the Bloom's side set on their ship in the sim.
 */
function field({ side = null, raiders = 'hegemony', seed = 5 } = {}) {
  const ship = shipStats({ ...startingProgress(1), side: side === 'bloom' ? null : side });
  const sim = createSim({ seed, environment: 'belt', loadout: mergeLoadout({}), ship, raiders });
  if (side === 'bloom') sim.player.side = 'bloom';
  sim.plan.arena = BATTLE_ARENA_RADIUS; // a battle sector's, so a rival can be held far across it from you (see across)
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1000;
  d.shield = d.shieldMax = 100;
  d.regenTimer = Infinity;
  return sim;
}

/** An enemy of `role` `dist` ahead of the player (and `side` to its right), at rest. */
const ahead = (sim, role, dist, side = 0, opts) => placeAhead(sim, sim.spawnEnemy(role, new Vector3(0, 0, -dist), undefined, undefined, opts), dist, side);

/** A stunned dart with a deep hull and no shield, held `dist` ahead and `side` across each step it is kept (see keep). */
function sitter(sim, dist, side = 0) {
  const e = ahead(sim, 'dart', dist, side);
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.hull = e.dmg.hullMax = 1000;
  e.stun = 1000;
  return e;
}

/** Hold the player still at its start, and each of `held` (`[ship, dist, side]`) where it was put. */
const keep = (sim, held) => {
  const p = sim.player.flight;
  p.position.set(0, 0, 0);
  p.velocity.set(0, 0, 0);
  for (const [s, d, side] of held) placeAhead(sim, s, d, side);
  return controls(sim);
};
const health = (s) => s.dmg.shield + s.dmg.hull;

// A hunter counts you at PREY_YOU (a tenth) of your distance, so a rival it takes is one far nearer to it than you are:
// the tests of a hunt on a rival hold you at one edge of the arena and the rival across it.
const FAR = 4400; // you at one edge of a battle arena, a rival at the other
/** Hold the player still at the arena's near edge, facing across it, and each of `held` (`[ship, dist, side]`) where it was put. */
const across = (sim, held) => {
  const p = sim.player.flight;
  p.position.set(0, 0, FAR / 2);
  p.velocity.set(0, 0, 0);
  for (const [s, d, side] of held) placeAhead(sim, s, d, side);
  return controls(sim);
};
/** `e` turned to face across the arena, away from you (a ship spawns facing you). */
const facingAcross = (e) => {
  e.flight.quaternion.identity();
  return e;
};
/** A stunned dart across the arena, with a deep hull and `shield`. */
function farSitter(sim, shield = 0, side = 0) {
  across(sim, []);
  const e = sitter(sim, FAR, side);
  e.dmg.shield = e.dmg.shieldMax = shield;
  e.dmg.regenTimer = Infinity;
  return e;
}


test('the hunting creatures are the nine: the spore, the mimic, the barbshell, the jelly, the leech, the needlefin, the veilwing, the skimmer and the rider; a fenced one does not hunt', () => {
  assert.deepEqual([...PREY_ROLES].sort(), ['barbshell', 'jelly', 'leech', 'mimic', 'needlefin', 'rider', 'skimmer', 'spore', 'veilwing']);
  for (const role of PREY_ROLES) assert.ok(ROLE_STATS[role].creature && !QUARRY_ROLES.includes(role), role);
  const sim = field();
  assert.equal(hunts(ahead(sim, 'jelly', 300)), true);
  assert.equal(hunts(ahead(sim, 'spore', 300, 20, { fenced: true })), false, "a boss's or a hive's brood stays on you");
  assert.equal(hunts(ahead(sim, 'leech', 300, 40)), true);
  assert.equal(hunts(ahead(sim, 'needlefin', 300, -40, { fenced: true })), false, "an ovarch's shoal stays on you");
});

test("a creature's prey is the nearest ship of a side hostile to the Bloom, still preferring you; never the Bloom's nor a fenced ship", () => {
  const sim = field();
  sim.invincible = true;
  const jelly = ahead(sim, 'jelly', 300);
  const dart = sitter(sim, 300, 10);
  ahead(sim, 'leech', 300, 10).stun = 100; // the Bloom's own: never prey
  const [fenced] = landed(sim.spawnGroup('dart', new Vector3(0, 0, -300), 1, undefined, undefined, { fenced: true }));
  placeAhead(sim, fenced, 300, -20);
  fenced.stun = 100;
  run(sim, DT, () => controls(sim));
  assert.equal(jelly.ai.quarry, dart, 'the dart 10 off against you at 300 (18 as it counts you)');
  const near = field();
  const j2 = ahead(near, 'jelly', 100);
  sitter(near, 100, 80);
  run(near, DT, () => controls(near));
  assert.equal(j2.ai.quarry, near.player, 'you at 100 (6 as it counts you) against the dart at 80');
});

test('a spore homes on a rival and pops on it; the rival it kills pays you nothing', () => {
  const sim = field();
  sim.invincible = true;
  const dart = farSitter(sim, 0, 40);
  const spore = facingAcross(ahead(sim, 'spore', FAR - 60, 40)); // its nose on the dart
  const at = [[dart, FAR, 40]];
  run(sim, 4, () => across(sim, at));
  assert.equal(spore.alive, false, 'it reached the dart and popped');
  assert.equal(dart.dmg.hullMax - dart.dmg.hull, SPORE_DAMAGE * sim.difficulty.damage);
  dart.dmg.hull = 1;
  facingAcross(ahead(sim, 'spore', FAR - 60, 40));
  const ev = run(sim, 4, () => across(sim, at));
  assert.equal(dart.alive, false, 'the next spore killed it');
  assert.deepEqual([sim.score, sim.kills], [0, 0]);
  assert.ok(!ev.some((e) => e.type === 'kill'));
  assert.ok(sim.pickups.every((p) => !p.alive), 'no drop');
});

test('a dormant mimic springs on a rival that comes close and bites it', () => {
  const sim = field();
  sim.invincible = true;
  const dart = farSitter(sim, 0, 100);
  const mimic = ahead(sim, 'mimic', FAR);
  assert.equal(mimic.hidden, true);
  let ev = run(sim, 1, () => across(sim, [[dart, FAR, 100]]));
  assert.equal(ofType(ev, 'mimicWake').length, 1, 'the dart within 130 woke it');
  assert.equal(mimic.ai.quarry, dart);
  ev = run(sim, 12, () => across(sim, [[dart, FAR, 100]]));
  const bitten = dart.dmg.hullMax - dart.dmg.hull;
  assert.ok(bitten > 0 && bitten % (BITE_DAMAGE * sim.difficulty.damage) === 0, `bitten for ${bitten}`);
  assert.equal(health(sim.player), 1100, 'not you');
});

test('a barbshell shoots its prey: a rival before its mouth takes its barbs', () => {
  const sim = field();
  sim.invincible = true;
  const dart = farSitter(sim, 0, 150);
  const shell = ahead(sim, 'barbshell', FAR);
  run(sim, 12, () => across(sim, [[shell, FAR, 0], [dart, FAR, 150]]));
  assert.equal(shell.ai.quarry, dart);
  assert.ok(dart.dmg.hull < dart.dmg.hullMax, 'barbs struck it');
});

test("a jelly pulses on a rival in its reach though you are out of it, and its ring hurts every hostile ship it passes, never the Bloom's", () => {
  const sim = field();
  sim.invincible = true;
  const jelly = ahead(sim, 'jelly', 500);
  const dart = sitter(sim, 500, 20);
  const leech = ahead(sim, 'leech', 500, -50);
  leech.stun = 1000;
  const [w] = landed(sim.callWing());
  const held = [[jelly, 500, 0], [dart, 500, 20], [leech, 500, -50], [w, 520, 0]];
  jelly.ai.timer = 0;
  const ev = run(sim, DT, () => keep(sim, held));
  assert.ok([dart, w].includes(jelly.ai.quarry), 'you at 500 count 30; the dart and the wingman 20 each');
  assert.equal(ofType(ev, 'shockRing').length, 1, 'it pulsed with you 500 off');
  const [ring] = sim.rings;
  run(sim, 2, () => keep(sim, held));
  assert.ok(ring.hits.includes(dart) && ring.hits.includes(w), 'the dart and your wingman, each once');
  assert.ok(!ring.hits.includes(leech) && !ring.hits.includes(sim.player), "not the leech (the Bloom's), nor you out of its reach");
  assert.equal(w.attacker, jelly.id, 'your wingman knows who hit it');
});

test("a pulse drone's ring still hurts only you, never a rival it passes", () => {
  const sim = field();
  sim.invincible = true;
  const drone = ahead(sim, 'pulsedrone', 300);
  const leech = ahead(sim, 'leech', 300, 30);
  leech.stun = 1000;
  sim.emitWave(drone, ROLE_STATS.pulsedrone.wave);
  run(sim, 2, () => keep(sim, [[drone, 300, 0], [leech, 300, 30]]));
  assert.equal(leech.dmg.hull, leech.dmg.hullMax);
});

test("a hive's spore (fenced) still goes for you, past a nearer rival", () => {
  const sim = field();
  const spore = ahead(sim, 'spore', 150, 0, { fenced: true });
  sitter(sim, 150, 20);
  run(sim, 7, () => keep(sim, []));
  assert.equal(spore.ai.quarry ?? null, null);
  assert.ok(health(sim.player) < 1100, 'it popped on you');
});

// ---- For a Bloom pilot they are allies ----

test('flying for the Bloom, no creature preys on you: the spore, the mimic, the barbshell and the jelly leave you be', () => {
  const sim = field({ side: 'bloom' });
  assert.equal(sim.player.side, 'bloom');
  const spore = ahead(sim, 'spore', 40);
  const mimic = ahead(sim, 'mimic', 60, 30);
  const shell = ahead(sim, 'barbshell', 200, -30);
  const jelly = ahead(sim, 'jelly', 80, -60);
  jelly.ai.timer = 0;
  const held = [[mimic, 60, 30], [shell, 200, -30], [jelly, 80, -60]];
  const ev = run(sim, 8, () => keep(sim, held));
  for (const e of [spore, mimic, shell, jelly]) assert.equal(e.ai.quarry, null, e.role);
  assert.equal(health(sim.player), 1100, 'nothing hurt you');
  assert.ok(spore.alive, 'the spore never popped on you');
  assert.equal(mimic.hidden, true, 'the mimic slept on beside you');
  assert.equal(ofType(ev, 'shockRing').length, 0, 'the jelly never pulsed at you');
  sim.emitWave(jelly, JELLY_WAVE);
  run(sim, 2, () => keep(sim, held));
  assert.equal(health(sim.player), 1100, 'a Bloom ring passes you');
});

test("flying for the Bloom, a boss's or a hive's fenced spore still comes for you", () => {
  const sim = field({ side: 'bloom' });
  const spore = ahead(sim, 'spore', 60, 0, { fenced: true });
  run(sim, 4, () => keep(sim, []));
  assert.equal(spore.alive, false, 'it popped on you');
  assert.ok(health(sim.player) < 1100);
});

test('flying for the Bloom, the creatures hunt the raiders instead', () => {
  const sim = field({ side: 'bloom' });
  const dart = sitter(sim, 300, 60);
  const spore = ahead(sim, 'spore', 400, 60); // beyond it, facing you: it turns little to meet it
  run(sim, 6, () => keep(sim, [[dart, 300, 60]]));
  assert.equal(spore.alive, false);
  assert.ok(dart.dmg.hull < dart.dmg.hullMax, 'it popped on the dart');
  assert.equal(health(sim.player), 1100);
});

// ---- PR 8: the leech, the needlefin and the veilwing ----

test('a leech latches onto a rival and drains its shield, as it does yours; the warning is not yours', () => {
  const sim = field();
  const dart = farSitter(sim, 200);
  const leech = facingAcross(ahead(sim, 'leech', FAR - 15));
  const at = [[dart, FAR, 0]];
  const ev = run(sim, 1, () => across(sim, at));
  const [latch] = ofType(ev, 'leechLatch');
  assert.ok(latch, 'it latched');
  assert.equal(latch.you, false);
  assert.equal(leech.latch?.host, dart, 'on the dart');
  const before = dart.dmg.shield;
  run(sim, 1, () => across(sim, at));
  const drained = before - dart.dmg.shield;
  assert.ok(Math.abs(drained - LEECH_DRAIN * sim.difficulty.damage) < 0.5, `drained ${drained}`);
  assert.equal(health(sim.player), 1100, 'not you');
  const local = leech.flight.position.clone().sub(dart.flight.position).applyQuaternion(dart.flight.quaternion.clone().invert());
  assert.ok(local.y > 0 && local.z > 0, "it rides the dart's upper rear hull");
});

test('a leech bleeds a rival to death and comes off; the kill pays you nothing', () => {
  const sim = field();
  const dart = farSitter(sim, 0);
  dart.dmg.hull = 1;
  const leech = facingAcross(ahead(sim, 'leech', FAR - 15));
  const ev = run(sim, 3, () => across(sim, dart.alive ? [[dart, FAR, 0]] : []));
  assert.equal(dart.alive, false, 'its bite killed the dart');
  assert.equal(ofType(ev, 'leechShed').length, 1, 'it came off its dead host');
  assert.equal(leech.latch, null);
  assert.deepEqual([sim.score, sim.kills], [0, 0]);
  assert.ok(!ev.some((e) => e.type === 'kill'));
});

test('at most LEECH_MAX leeches latch onto one rival', () => {
  const sim = field();
  const dart = farSitter(sim, 500);
  const leeches = [0, 1, 2, 3].map((i) => facingAcross(ahead(sim, 'leech', FAR - 12 - 3 * i, i - 1.5)));
  run(sim, 2, () => across(sim, [[dart, FAR, 0]]));
  assert.equal(leeches.filter((l) => l.latch?.host === dart).length, LEECH_MAX);
});

test('a leech latches onto your wingman and drains it until its boost throws the leech off, as yours does', () => {
  const sim = field();
  across(sim, []);
  const wing = landed(sim.callWing());
  const held = wing.map((w, i) => [w, FAR, 300 * i]);
  across(sim, held);
  const [w] = wing;
  w.dmg.shield = w.dmg.shieldMax = 300;
  w.dmg.regenTimer = Infinity;
  const leech = facingAcross(ahead(sim, 'leech', FAR - 15));
  const ev = run(sim, 2, () => across(sim, held));
  assert.equal(ofType(ev, 'leechLatch').filter((e) => e.id === leech.id && !e.you).length, 1, 'it latched on your wingman');
  assert.ok(w.dmg.shield < 300, 'drained');
  assert.equal(w.attacker, leech.id, 'your wingman knows who it is');
  assert.equal(ofType(ev, 'leechShed').filter((e) => e.id === leech.id && !e.you).length, 1, "your wingman's boost threw it off");
  assert.equal(leech.latch, null);
});

test('a rival stunned (an EMP) cannot shake a leech off: it rides on', () => {
  const sim = field();
  const dart = farSitter(sim, 500); // stunned
  const leech = facingAcross(ahead(sim, 'leech', FAR - 15));
  run(sim, 3, () => across(sim, [[dart, FAR, 0]]));
  assert.equal(leech.latch?.host, dart);
});

test('a leech on you still warns you', () => {
  const sim = field();
  ahead(sim, 'leech', 12);
  const ev = run(sim, 2, () => keep(sim, []));
  assert.equal(ofType(ev, 'leechLatch')[0]?.you, true);
});

test('a needlefin shoal takes one prey and runs through it: a rival across the arena, not you', () => {
  const sim = field();
  const dart = farSitter(sim, 0);
  const fins = landed(sim.spawnGroup('needlefin', new Vector3(40, 0, -FAR / 2)));
  assert.ok(fins.length > 1);
  run(sim, 3, () => across(sim, [[dart, FAR, 0]]));
  for (const f of fins) assert.equal(f.ai.shoal.quarry, dart, 'the shoal hunts as one, circling it');
  run(sim, 9, () => across(sim, [[dart, FAR, 0]]));
  const nipped = dart.dmg.hullMax - dart.dmg.hull;
  assert.ok(nipped > 0 && nipped % (FIN_NIP * sim.difficulty.damage) === 0, `nipped for ${nipped}`);
  assert.equal(health(sim.player), 1100, 'not you');
});

test('a veilwing stalks a rival and rakes its hull, veiled until near it', () => {
  const sim = field();
  const dart = farSitter(sim, 0);
  const wing = ahead(sim, 'veilwing', FAR - 150, 60); // 162 off the dart, nearer than you count (265)
  assert.equal(wing.hidden, true);
  run(sim, 1, () => across(sim, [[dart, FAR, 0]]));
  assert.equal(wing.ai.quarry, dart);
  assert.equal(wing.hidden, true, 'veiled, stalking it');
  run(sim, 11, () => across(sim, [[dart, FAR, 0]]));
  const raked = dart.dmg.hullMax - dart.dmg.hull;
  assert.ok(raked > 0 && raked % (RAKE_DAMAGE * sim.difficulty.damage) === 0, `raked for ${raked}`);
  assert.equal(health(sim.player), 1100, 'not you');
});

test('your flares meet a creature coming for you, never one on a rival', () => {
  const sim = createSim({ seed: 5, environment: 'belt', loadout: mergeLoadout({ moduleSlots: 1, modules: [{ id: 'flares', level: 1 }, null] }), raiders: 'hegemony' });
  sim.invincible = true;
  sim.plan.arena = BATTLE_ARENA_RADIUS;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  const dart = farSitter(sim, 500);
  const leech = facingAcross(ahead(sim, 'leech', FAR - 15));
  run(sim, 1, () => across(sim, [[dart, FAR, 0]]));
  assert.equal(leech.latch?.host, dart);
  const near = [[dart, 200, 0]]; // the dart brought within your flares' reach, its leech riding it (its quarry is its host)
  run(sim, DT, () => across(sim, near));
  run(sim, 0.5, () => ({ ...across(sim, near), modules: [true] }));
  assert.equal(leech.latch?.host, dart, 'still on the dart');
  const out = [];
  sim.flares.forEachAlive((f) => out.push(f));
  assert.ok(out.length > 0, 'flares are out');
  assert.ok(out.every((f) => !(f.threat && f.target === leech)), 'none took the leech on the dart as a threat');
});

test('a raider free to fly boosts its leech off', () => {
  const sim = field();
  sim.invincible = true;
  const dart = farSitter(sim, 500);
  const leech = facingAcross(ahead(sim, 'leech', FAR - 15));
  run(sim, 1, () => across(sim, [[dart, FAR, 0]]));
  assert.equal(leech.latch?.host, dart);
  dart.stun = 0;
  const ev = run(sim, 5, () => across(sim, []));
  assert.equal(ofType(ev, 'leechShed').filter((e) => e.id === leech.id && !e.you).length, 1, 'the dart threw it off');
});

test('the LEECH_MAX cap is per ship: three on you leave a rival free for three more', () => {
  const sim = field();
  sim.invincible = true;
  const dart = farSitter(sim, 500);
  const mine = [0, 1, 2].map((i) => ahead(sim, 'leech', 12 + 2 * i, i - 1));
  const theirs = [0, 1, 2].map((i) => facingAcross(ahead(sim, 'leech', FAR - 12 - 3 * i, i - 1)));
  run(sim, 2, () => across(sim, [[dart, FAR, 0]]));
  assert.equal(mine.filter((l) => l.latch?.host === sim.player).length, 3, 'three on you');
  assert.equal(theirs.filter((l) => l.latch?.host === dart).length, 3, 'three on the dart');
});

test('flying for the Bloom, the leech, the needlefin and the veilwing never prey on you or your wing', () => {
  const sim = field({ side: 'bloom' });
  const wing = landed(sim.callWing());
  for (const w of wing) w.side = 'bloom'; // your wing flies for your side (the Bloom has no refit yet: see field)
  const held = wing.map((w, i) => [w, 30, 30 * (i + 1)]);
  keep(sim, held);
  for (const w of wing) w.dmg.regenTimer = Infinity;
  const wingHealth = wing.map(health);
  const leech = ahead(sim, 'leech', 15);
  const fins = landed(sim.spawnGroup('needlefin', new Vector3(0, 0, -60)));
  const veil = ahead(sim, 'veilwing', 120, -40);
  const ev = run(sim, 14, () => keep(sim, held));
  assert.equal(ofType(ev, 'leechLatch').length, 0, 'no leech latched on you or your wingman');
  for (const e of [leech, veil, ...fins]) assert.equal(e.ai.shoal ? e.ai.shoal.quarry : e.ai.quarry, null, e.role);
  assert.equal(health(sim.player), 1100, 'nothing hurt you');
  assert.deepEqual(wing.map(health), wingHealth, 'nor your wing');
});

test("flying for the Bloom, an ovarch's shoal (fenced) still runs through you", () => {
  const sim = field({ side: 'bloom' });
  const fins = landed(sim.spawnGroup('needlefin', new Vector3(0, 0, -60), Infinity, undefined, undefined, { fenced: true }));
  assert.ok(fins.length > 0);
  run(sim, 12, () => keep(sim, []));
  assert.ok(health(sim.player) < 1100, 'it nipped you');
});
