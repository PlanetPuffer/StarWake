import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ENCOUNTER_IDS, ENCOUNTER_SECTIONS, addDefeats, isEncounter } from '../src/sim/encounters.js';
import { mergeProgress, resetProgress, startingProgress } from '../src/sim/progress.js';
import { advanceRun, createRun, endRun, foldLeg } from '../src/sim/run.js';
import { arena, dartAhead, high, inRun, settle, shoot, topOf } from './simkit.js';

test('the encounters are 22, in four sections, each once', () => {
  assert.deepEqual(ENCOUNTER_SECTIONS.map((s) => s.title), ['Ships', 'Creatures', 'Ground', 'Bosses']);
  assert.deepEqual(ENCOUNTER_IDS, ENCOUNTER_SECTIONS.flatMap((s) => s.ids));
  assert.equal(ENCOUNTER_IDS.length, 22);
  assert.equal(new Set(ENCOUNTER_IDS).size, 22);
  assert.ok(isEncounter('dart') && isEncounter('silo') && isEncounter('leviathan'));
  for (const id of ['turret', 'coil', 'player', 'toString', '__proto__', 'constructor', '']) assert.equal(isEncounter(id), false, id);
});

test('addDefeats sums two records and changes neither', () => {
  const a = { dart: 2 }, b = { dart: 1, silo: 3 };
  assert.deepEqual(addDefeats(a, b), { dart: 3, silo: 3 });
  assert.deepEqual(a, { dart: 2 });
  assert.deepEqual(b, { dart: 1, silo: 3 });
  assert.deepEqual(addDefeats({}, {}), {});
});

test('an older save starts with nothing defeated, and bad counts are dropped', () => {
  assert.deepEqual(startingProgress(1).defeated, {});
  assert.deepEqual(mergeProgress({ credits: 5 }, 1).defeated, {}, 'a save from before encounters');
  for (const bad of [null, [], 'dart', 3, [['dart', 2]]]) assert.deepEqual(mergeProgress({ defeated: bad }, 1).defeated, {}, JSON.stringify(bad));
  const saved = JSON.parse('{"defeated":{"dart":3,"silo":1,"turret":2,"wyvern":4,"toString":1,"__proto__":5,"jelly":-1,"mimic":2.5,"leech":"3","sniper":null,"frigate":0}}');
  const { defeated } = mergeProgress({ defeated: { ...saved.defeated, rammer: NaN, gunboat: Infinity } }, 1);
  assert.deepEqual(defeated, { dart: 3, silo: 1 });
  assert.equal(Object.getPrototypeOf(defeated), Object.prototype);
});

test('reset keeps the encounters', () => {
  const p = { ...startingProgress(1), credits: 900, best: 4000, ships: ['wayfarer', 'gunship'], defeated: { dart: 2 } };
  const r = resetProgress(p, 5);
  assert.deepEqual(r, { ...startingProgress(5), defeated: { dart: 2 } });
  assert.notEqual(r.defeated, p.defeated, 'the record is its own');
});

test('a player kill and a structure brought down are defeats', () => {
  const sim = arena();
  const dart = dartAhead(sim, 80);
  shoot(sim, sim.player.flight.position.clone(), dart.flight.position.clone(), { damage: 1e6 });
  assert.equal(dart.alive, false);
  assert.deepEqual(sim.defeated, { dart: 1 });

  const surface = inRun('rocky', 6, 1);
  surface.invincible = true;
  const silo = surface.structures.find((s) => s.kind === 'silo');
  shoot(surface, topOf(silo).add(new Vector3(0, 60, 0)), topOf(silo), { damage: 1e6, hold: high(surface) });
  assert.equal(silo.alive, false);
  assert.equal(surface.defeated.silo, 1);
});

test('a death the player did not cause is not a defeat', () => {
  const sim = arena();
  const spore = sim.spawnEnemy('spore', sim.player.flight.position.clone().add(new Vector3(0, 0, -200)));
  spore.ai.life = 0; // it withers
  settle(sim, 2);
  assert.equal(spore.alive, false);
  assert.deepEqual(sim.defeated, {});
});

/** A stand-in for a finished sector's sim, as run.test.js has it, with its defeats. */
const sectorSim = (defeated) => ({
  score: 100, kills: 1, cleared: true, chips: 0, defeated, plan: { environment: 'belt' },
  player: {
    dmg: { hull: 30, hullMax: 100, shield: 0 }, flight: { boost: 1 }, secondaries: [], selected: 0, modules: [], novaArmed: false,
  },
});

test('defeats cross the warp and the legs, and bank with the run', () => {
  const run = createRun(1);
  assert.deepEqual(run.defeated, {});
  const next = advanceRun(run, sectorSim({ dart: 2 }));
  assert.deepEqual(next.defeated, { dart: 2 });
  const leg = foldLeg(next, sectorSim({ dart: 1, flak: 1 }), 'surface');
  assert.deepEqual(leg.defeated, { dart: 3, flak: 1 });
  const progress = { ...startingProgress(1), defeated: { flak: 4, carrier: 1 } };
  const r = endRun(leg, sectorSim({ carrier: 1 }), progress);
  assert.deepEqual(r.progress.defeated, { flak: 5, carrier: 2, dart: 3 }, "the last sector's defeats bank with the rest");
  assert.deepEqual(progress.defeated, { flak: 4, carrier: 1 }, 'the progress passed in is unchanged');
});
