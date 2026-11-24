// The needlefin shoal: six small fins that circle, bunch and stream through you; flares lure and burn them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ROLE_STATS, SHOAL_EVERY, SHOAL_RANGE, SHOAL_SIZE, SHOAL_TELL } from '../src/sim/ai.js';
import { WAVE_WEIGHT, planWaves, roleMix } from '../src/sim/run.js';
import { FIN_NIP, MAX_ENEMIES, MAX_SHOALS, POINTS, createSim } from '../src/sim/world.js';
import { DT, controls } from './simkit.js';

const share = (mix, role) => mix.find(([r]) => r === role)?.[1] ?? 0;

/** A sector of a run in a ringed giant's field, the player still and (unless asked) invincible. */
function ringed(number = 4, seed = 3, invincible = true) {
  const sim = createSim({ seed, environment: 'ringed', sector: { number, boss: 'carrier', hull: null, score: 0, slot: 0, twist: null } });
  sim.invincible = invincible;
  for (const e of sim.enemies) e.alive = false; // no hostile satellite or anything else
  sim.step(DT, controls(sim));
  sim.phase = 'free';
  return sim;
}

function hold(sim, seconds, each = () => {}) {
  for (let t = 0; t < seconds; t += DT) {
    sim.player.flight.velocity.set(0, 0, 0);
    each();
    sim.step(DT, controls(sim));
  }
}

const shoalAt = (sim, d = SHOAL_RANGE) => sim.spawnGroup('needlefin', sim.player.flight.position.clone().add(new Vector3(0, 0, -d)));

test('needlefins join ringed giants (0.12) and coronas (0.08) from sector 2; the other creatures keep their shares', () => {
  assert.equal(share(roleMix(1, 'ringed'), 'needlefin'), 0);
  assert.equal(share(roleMix(2, 'ringed'), 'needlefin'), 0.12);
  assert.equal(share(roleMix(5, 'corona'), 'needlefin'), 0.08);
  assert.equal(share(roleMix(5, 'ringed'), 'leech'), 0.08);
  assert.equal(share(roleMix(5, 'corona'), 'jelly'), 0.08);
  assert.equal(share(roleMix(5, 'belt'), 'needlefin'), 0);
  for (const env of ['ringed', 'corona']) assert.ok(Math.abs(roleMix(6, env).reduce((n, [, p]) => n + p, 0) - 1) < 1e-9);
});

test('a wave holds at most one shoal, a group of one weighing 3', () => {
  assert.equal(WAVE_WEIGHT.needlefin, 3);
  let shoals = 0;
  for (let seed = 1; seed <= 300; seed++) {
    for (const wave of planWaves(createRng(seed), 6, 'ringed')) {
      const fins = wave.filter((g) => g.role === 'needlefin');
      assert.ok(fins.length <= 1);
      for (const g of fins) assert.equal(g.count, 1);
      shoals += fins.length;
    }
  }
  assert.ok(shoals > 50, `${shoals} shoals in 300 sectors`);
});

test('a shoal spawns whole, sharing one shoal, its fins a third of a ship each under MAX_ENEMIES; at most MAX_SHOALS live', () => {
  const s = ROLE_STATS.needlefin;
  assert.deepEqual([s.class, s.hull, POINTS.needlefin, SHOAL_SIZE], ['creature', 8, 30, 6]);
  const sim = ringed();
  const fins = shoalAt(sim);
  assert.equal(fins.length, SHOAL_SIZE);
  assert.ok(fins.every((f) => f.ai.shoal === fins[0].ai.shoal));
  let n = 0;
  while (sim.spawnEnemy('strafer', new Vector3(n * 40 - 200, 200, -300))) n++;
  assert.equal(n, MAX_ENEMIES - SHOAL_SIZE / 3, 'a shoal takes the room of two ships');
  const full = ringed();
  for (let i = 0; i < MAX_ENEMIES - 1; i++) full.spawnEnemy('strafer', new Vector3(i * 40 - 200, 200, -300));
  assert.equal(shoalAt(full).length, 0, 'a shoal spawned into room for one ship');
  const two = ringed();
  for (let i = 0; i < MAX_SHOALS; i++) assert.equal(shoalAt(two, 150 + i * 40).length, SHOAL_SIZE);
  assert.equal(shoalAt(two, 300).length, 0, 'a third shoal');
});

test('a shoal circles about SHOAL_RANGE out, bunches for SHOAL_TELL every SHOAL_EVERY, then runs through you', () => {
  const sim = ringed();
  const fins = shoalAt(sim);
  const shoal = fins[0].ai.shoal;
  const modes = [];
  let t = 0, worst = 0;
  hold(sim, SHOAL_EVERY + SHOAL_TELL + 0.5, () => {
    t += DT;
    if (modes.at(-1)?.mode !== shoal.mode) modes.push({ mode: shoal.mode, t });
    if (t > 2.5 && shoal.mode === 'circle') for (const f of fins) worst = Math.max(worst, Math.abs(f.flight.position.distanceTo(sim.player.flight.position) - SHOAL_RANGE));
  });
  assert.deepEqual(modes.map((m) => m.mode), ['circle', 'bunch', 'run']);
  assert.ok(Math.abs(modes[1].t - SHOAL_EVERY) < 0.1 && Math.abs(modes[2].t - modes[1].t - SHOAL_TELL) < 0.1, JSON.stringify(modes));
  assert.ok(worst < 60, `a circling fin strayed ${worst.toFixed(0)} from the ring`);
});

test('a fin that touches you on a run nips once a run, for FIN_NIP times the damage scale', () => {
  const sim = ringed(4, 3, false);
  const fins = shoalAt(sim);
  const shoal = fins[0].ai.shoal;
  sim.player.dmg.shield = 0;
  const before = sim.player.dmg.hull;
  shoal.mode = 'run';
  shoal.timer = 2;
  hold(sim, 0.3, () => fins[0].flight.position.copy(sim.player.flight.position));
  assert.ok(Math.abs(before - sim.player.dmg.hull - FIN_NIP * sim.difficulty.damage) < 1e-6, `${before - sim.player.dmg.hull}`);
});

test('a shoal of one fin still bunches and runs, so it never stalls a wave', () => {
  const sim = ringed();
  const fins = shoalAt(sim);
  for (const f of fins.slice(1)) f.alive = false;
  const seen = new Set();
  hold(sim, SHOAL_EVERY + SHOAL_TELL + 0.5, () => seen.add(fins[0].ai.shoal.mode));
  assert.ok(seen.has('run'));
});

test('a flare lures fins out of the shoal and burns one for each flare, as kills; the rest keep with the shoal', () => {
  const sim = ringed();
  const fins = shoalAt(sim, 120);
  const nearest = fins[0].flight.position.clone();
  const fl = sim.flares.spawn({ pos: nearest.clone().add(new Vector3(30, 0, 0)), vel: new Vector3(), life: 8, lure: 250 });
  sim.step(DT, controls(sim));
  assert.ok(fins.some((f) => f.ai.lure === fl), 'no fin lured');
  hold(sim, 6);
  assert.ok(!fl.alive, 'the flare never burned');
  assert.equal(fins.filter((f) => !f.alive).length, 1, 'one flare, one fin');
  assert.equal(sim.defeated.needlefin, 1);
  assert.ok(fins.filter((f) => f.alive).every((f) => f.ai.lure === null), 'a fin still chases a burnt flare');
});

test("a fin's geometry sits inside its collision sphere, and the fins are amber Creatures", async () => {
  const { finGeometry } = await import('../src/render/needlefins.js');
  const { typeColor } = await import('../src/gen/palettes.js');
  const { ENCOUNTER_SECTIONS } = await import('../src/sim/encounters.js');
  const pos = finGeometry().attributes.position;
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) assert.ok(v.fromBufferAttribute(pos, i).length() <= 1 + 1e-6);
  assert.equal(typeColor('needlefin').name, 'Amber');
  assert.ok(ENCOUNTER_SECTIONS.find((s) => s.title === 'Creatures').ids.includes('needlefin'));
});
