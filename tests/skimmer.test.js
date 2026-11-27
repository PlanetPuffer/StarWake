// The skimmer (the creature expansion, §3): the Bloom's own fighter, a manta-shaped creature that arrives in shoals,
// fast and soft, spitting acid. It takes its prey as the other hunting creatures do (PREY_ROLES), and flies as a dart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { PREY_ROLES, ROLE_STATS, hunts } from '../src/sim/ai.js';
import { POINTS, createSim } from '../src/sim/world.js';
import { SKIMMER_SHOAL, packOf, DART_PACK } from '../src/sim/run.js';
import { planShip } from '../src/gen/shipplan.js';
import { typeColor, TYPE_COLORS } from '../src/gen/palettes.js';
import { fireKind } from '../src/sim/sides.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { DT, arena, controls, placeAhead, run } from './simkit.js';

test('the skimmer is a creature of the Bloom: soft and fast, a bolt gun, and it hunts', () => {
  const s = ROLE_STATS.skimmer, dart = ROLE_STATS.dart;
  assert.equal(s.class, 'creature');
  assert.equal(s.creature, true);
  assert.equal(s.shield, 0);
  assert.ok(s.hull < dart.hull, `soft: hull ${s.hull} against a dart's ${dart.hull}`);
  assert.ok(s.flight.maxSpeed > dart.flight.maxSpeed, 'fast: quicker than a dart');
  assert.ok(Number.isFinite(s.fireInterval), 'it fires');
  assert.ok(PREY_ROLES.includes('skimmer'));
  assert.ok(hunts({ role: 'skimmer', fenced: false }));
  assert.equal(fireKind('bloom', 'skimmer'), 'acid');
  assert.ok(POINTS.skimmer > 0 && POINTS.skimmer < POINTS.dart, 'it pays less than a dart, as it is softer');
});

test("it wears a creature's flesh, its type colour red (it shoots bolts), with glowing aqua veins on its manta wings", () => {
  assert.equal(typeColor('skimmer'), TYPE_COLORS.red);
  for (let seed = 1; seed <= 10; seed++) {
    const plan = planShip(createRng(seed), 'skimmer');
    assert.equal(plan.design, 'skimmer');
    assert.ok(plan.guns.length >= 1, 'a mouth to spit from');
    assert.ok(plan.parts.some((p) => p.material === 'vein'), 'aqua veins');
    assert.ok(plan.parts.some((p) => p.kind === 'wing' && p.mirror), 'manta wings, both sides');
    const span = Math.max(...plan.parts.map((p) => Math.abs(p.pos[0]) + p.size[0] / 2));
    const length = Math.max(...plan.parts.filter((p) => p.kind !== 'tail').map((p) => Math.abs(p.pos[2]) + p.size[2] / 2));
    assert.ok(span > length, `its wings broader than its body is long, as a manta's (span ${span.toFixed(2)}, length ${length.toFixed(2)})`);
  }
});

test('it arrives in shoals: a group spawns as one shoal of its count, of one look', () => {
  assert.equal(packOf('dart'), DART_PACK);
  assert.equal(packOf('skimmer'), SKIMMER_SHOAL[1]);
  assert.equal(packOf('gunboat'), 1);
  const sim = arena();
  const shoal = sim.spawnGroup('skimmer', new Vector3(0, 0, -300), 4);
  assert.equal(shoal.length, 4);
  assert.ok(shoal.every((e) => e.side === 'bloom' && e.role === 'skimmer' && e.look === shoal[0].look));
  assert.equal(arena().spawnGroup('skimmer', new Vector3(0, 0, -500)).length, SKIMMER_SHOAL[1], 'a shoal of its most with no limit');
});

test('a shoal comes at you and spits acid bolts, each of its fins on its dive', () => {
  const sim = arena();
  const shoal = sim.spawnGroup('skimmer', new Vector3(0, 0, -200), 4);
  const events = run(sim, 6, () => {
    sim.player.flight.position.set(0, 0, 0);
    sim.player.flight.velocity.set(0, 0, 0);
    return controls(sim);
  });
  const shots = events.filter((ev) => ev.type === 'shot' && shoal.some((e) => e.id === ev.id));
  assert.ok(shots.length >= shoal.length, `${shots.length} shots`);
});

test("its bolts are acid: they eat a Compact pilot's shield at 1.5×", () => {
  const sim = arena();
  const e = sim.spawnEnemy('skimmer', new Vector3(0, 0, -400));
  const seen = [];
  const spawn = sim.projectiles.spawn;
  sim.projectiles.spawn = (p) => { if (p.source === e.id) seen.push(p.damageKind); return spawn.call(sim.projectiles, p); };
  run(sim, 6, () => controls(sim));
  assert.ok(seen.length > 0 && seen.every((k) => k === 'acid'), JSON.stringify(seen));
});

test('it hunts a raider far nearer to it than you, as every hunting creature does', () => {
  const sim = createSim({ seed: 5, environment: 'belt', loadout: mergeLoadout({}), raiders: 'hegemony', tuning: TUNING_DEFAULTS });
  sim.invincible = true;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  const sk = sim.spawnEnemy('skimmer', new Vector3(0, 0, -1500));
  const rival = sim.spawnEnemy('dart', new Vector3(0, 0, -1560));
  rival.stun = 1000;
  run(sim, 0.5, () => {
    sim.player.flight.position.set(0, 0, 0);
    sim.player.flight.velocity.set(0, 0, 0);
    placeAhead(sim, rival, 1560);
    return controls(sim);
  });
  assert.equal(sk.ai.quarry, rival);
});
