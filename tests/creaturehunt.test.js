// The creatures hunt every hostile ship (the creature expansion, §7; PR 7: the spore, the mimic, the barbshell and the
// jelly): a creature's prey is the nearest ship of a side hostile to the Bloom, preferring you as the raiders' quarry
// does, and its effect lands on whatever it hunts, through the paths yours take. For a Bloom pilot they are allies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim, BITE_DAMAGE, SPORE_DAMAGE } from '../src/sim/world.js';
import { JELLY_WAVE, PREY_ROLES, QUARRY_ROLES, ROLE_STATS, hunts } from '../src/sim/ai.js';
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

test('the hunting creatures are the spore, the mimic, the barbshell and the jelly; a fenced one does not hunt', () => {
  assert.deepEqual([...PREY_ROLES].sort(), ['barbshell', 'jelly', 'mimic', 'spore']);
  for (const role of PREY_ROLES) assert.ok(ROLE_STATS[role].creature && !QUARRY_ROLES.includes(role), role);
  const sim = field();
  assert.equal(hunts(ahead(sim, 'jelly', 300)), true);
  assert.equal(hunts(ahead(sim, 'spore', 300, 20, { fenced: true })), false, "a boss's or a hive's brood stays on you");
  assert.equal(hunts(ahead(sim, 'leech', 300, 40)), false, 'not the leech yet (PR 8)');
});

test("a creature's prey is the nearest ship of a side hostile to the Bloom, still preferring you; never the Bloom's nor a fenced ship", () => {
  const sim = field();
  sim.invincible = true;
  const jelly = ahead(sim, 'jelly', 300);
  const dart = sitter(sim, 300, 60);
  ahead(sim, 'leech', 300, 10).stun = 100; // the Bloom's own: never prey
  const [fenced] = landed(sim.spawnGroup('dart', new Vector3(0, 0, -300), 1, undefined, undefined, { fenced: true }));
  placeAhead(sim, fenced, 300, -20);
  fenced.stun = 100;
  run(sim, DT, () => controls(sim));
  assert.equal(jelly.ai.quarry, dart, 'the dart 60 off against you at 300 (180 as it counts you)');
  const near = field();
  const j2 = ahead(near, 'jelly', 100);
  sitter(near, 100, 80);
  run(near, DT, () => controls(near));
  assert.equal(j2.ai.quarry, near.player, 'you at 100 (60 as it counts you) against the dart at 80');
});

test('a spore homes on a rival and pops on it; the rival it kills pays you nothing', () => {
  const sim = field();
  sim.invincible = true;
  const dart = sitter(sim, 200, 40);
  const spore = ahead(sim, 'spore', 200, -40);
  const at = [[dart, 200, 40]];
  run(sim, 4, () => keep(sim, at));
  assert.equal(spore.alive, false, 'it reached the dart and popped');
  assert.equal(dart.dmg.hullMax - dart.dmg.hull, SPORE_DAMAGE * sim.difficulty.damage);
  dart.dmg.hull = 1;
  ahead(sim, 'spore', 200, -40);
  const ev = run(sim, 4, () => keep(sim, at));
  assert.equal(dart.alive, false, 'the next spore killed it');
  assert.deepEqual([sim.score, sim.kills], [0, 0]);
  assert.ok(!ev.some((e) => e.type === 'kill'));
  assert.ok(sim.pickups.every((p) => !p.alive), 'no drop');
});

test('a dormant mimic springs on a rival that comes close and bites it', () => {
  const sim = field();
  sim.invincible = true;
  const mimic = ahead(sim, 'mimic', 600);
  assert.equal(mimic.hidden, true);
  const dart = sitter(sim, 600, 100);
  let ev = run(sim, 1, () => keep(sim, [[dart, 600, 100]]));
  assert.equal(ofType(ev, 'mimicWake').length, 1, 'the dart within 130 woke it');
  assert.equal(mimic.ai.quarry, dart);
  ev = run(sim, 12, () => keep(sim, [[dart, 600, 100]]));
  const bitten = dart.dmg.hullMax - dart.dmg.hull;
  assert.ok(bitten > 0 && bitten % (BITE_DAMAGE * sim.difficulty.damage) === 0, `bitten for ${bitten}`);
  assert.equal(health(sim.player), 1100, 'not you');
});

test('a barbshell shoots its prey: a rival before its mouth takes its barbs', () => {
  const sim = field();
  sim.invincible = true;
  const shell = ahead(sim, 'barbshell', 700);
  const dart = sitter(sim, 700, 150);
  run(sim, 12, () => keep(sim, [[shell, 700, 0], [dart, 700, 150]]));
  assert.equal(shell.ai.quarry, dart);
  assert.ok(dart.dmg.hull < dart.dmg.hullMax, 'barbs struck it');
});

test("a jelly pulses on a rival in its reach though you are out of it, and its ring hurts every hostile ship it passes, never the Bloom's", () => {
  const sim = field();
  sim.invincible = true;
  const jelly = ahead(sim, 'jelly', 500);
  const dart = sitter(sim, 500, 50);
  const leech = ahead(sim, 'leech', 500, -50);
  leech.stun = 1000;
  const [w] = landed(sim.callWing());
  const held = [[jelly, 500, 0], [dart, 500, 50], [leech, 500, -50], [w, 540, 0]];
  jelly.ai.timer = 0;
  const ev = run(sim, DT, () => keep(sim, held));
  assert.ok([dart, w].includes(jelly.ai.quarry), 'you at 500 count 300; the dart and the wingman 50 and 40');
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

test("flying for the Bloom, a boss's or a hive's fenced spore still comes for you, and so does a creature that does not hunt yet", () => {
  const sim = field({ side: 'bloom' });
  const spore = ahead(sim, 'spore', 60, 0, { fenced: true });
  run(sim, 4, () => keep(sim, []));
  assert.equal(spore.alive, false, 'it popped on you');
  assert.ok(health(sim.player) < 1100);
  const leech = ahead(sim, 'leech', 300);
  const from = leech.flight.position.distanceTo(sim.player.flight.position);
  run(sim, 1, () => keep(sim, []));
  assert.ok(leech.flight.position.distanceTo(sim.player.flight.position) < from - 20, 'the leech (PR 8) still comes at you');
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
