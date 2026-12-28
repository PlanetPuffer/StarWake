// Which cities, lava worlds and gas giants have a sky fortress, where it drifts, and that nothing else of any planet is changed by it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORT } from '../src/gen/fortplan.js';
import { hasFort } from '../src/gen/fortloop.js';
import { onLoop } from '../src/gen/diverloop.js';
import { createSim } from '../src/sim/world.js';

const world = (seed, biome, over = {}, sector = {}) => createSim({ seed, surface: { biome }, sector: { number: 8, curve: 8, boss: null, stage: 'surface', planet: true, score: 0, hull: null, slot: 0, ...sector }, ...over });
const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1), SKIES = ['city', 'lava', 'gas'];
const made = Object.fromEntries(SKIES.map((b) => [b, SEEDS.map((seed) => world(seed, b))]));

test('half of the cities, lava worlds and gas giants with no convoy have one, from sector 5; no other ground does, nor one the Bloom holds', () => {
  for (const biome of SKIES) {
    const free = made[biome].filter((s) => !s.convoy), found = free.filter((s) => s.fort);
    assert.ok(found.length >= 0.36 * free.length && found.length <= 0.64 * free.length, `${biome}: ${found.length} of ${free.length}`);
    assert.ok(made[biome].every((s) => !(s.convoy && s.fort)), 'one with a convoy');
    assert.equal(world(SEEDS[made[biome].findIndex((s) => s.fort)], biome, {}, { territory: { kind: 'rival', sides: ['bloom'] } }).fort, null);
  }
  for (const biome of ['rocky', 'forest', 'ice', 'desert', 'ocean', 'alien']) assert.ok(SEEDS.every((s) => !hasFort(s, 8, biome)), biome);
  assert.ok(SEEDS.every((s) => !hasFort(s, 4, 'city')));
});

test('one planet has one mini-boss at the most, and with a fortress no warden: it takes that turn, and adds to none', () => {
  let wardens = 0;
  for (const biome of SKIES) for (const s of made[biome]) {
    const warden = s.enemies.some((e) => e.role === 'warden');
    if (warden) wardens++;
    assert.ok([s.walker, s.diver, s.fort, warden || null].filter(Boolean).length <= 1, biome);
  }
  assert.ok(wardens > 10, `${wardens} wardens`);
});

test('its loop: 450 off every target, 600 to 1200 from where you arrive, over everything solid by 40 even sunk, with room over it', () => {
  let seen = 0;
  for (const biome of SKIES) made[biome].forEach((sim, i) => {
    if (!sim.fort || seen > 45) return;
    seen++;
    const { terrain, fort: { beat }, enemies } = sim, at = {}, targets = enemies.filter((e) => e.required).map((e) => e.flight.position), low = beat.y - 90 - FORT.keel - 5, near = [];
    let least = Infinity;
    for (let k = 0; k < 60; k++) {
      const { x, z } = onLoop(beat, (k / 60) * 2 * Math.PI, at);
      least = Math.min(least, Math.hypot(x, z));
      for (const t of targets) assert.ok(Math.hypot(x - t.x, z - t.z) > 445, `${biome} ${SEEDS[i]}: a target too near`);
      for (let a = 0; a < 6.2; a += 0.5) for (const d of [0, 60, 130]) assert.ok(low - terrain.surfaceAt(x + Math.cos(a) * d, z + Math.sin(a) * d) > 34, `${biome} ${SEEDS[i]}: the ground too near`);
      near.push({ x, z });
    }
    assert.ok(least >= 595 && least <= 1200, `${least}`);
    const under = (x, z, r) => near.some((p) => Math.hypot(p.x - x, p.z - z) < r + 130);
    for (const s of [...sim.props.flatMap((p) => p.spheres).map((o) => ({ pos: o.pos, radius: o.radius })), ...sim.structures.flatMap((o) => o.spheres).map((o) => ({ pos: [o.pos.x, o.pos.y, o.pos.z], radius: o.radius }))]) {
      if (under(s.pos[0], s.pos[2], s.radius)) assert.ok(low - s.pos[1] - s.radius > 38, `${biome} ${SEEDS[i]}: it hangs ${low - s.pos[1] - s.radius} over what stands there`);
    }
    for (const o of [...(sim.works ?? []), ...sim.afloat]) if (under(o.flight.position.x, o.flight.position.z, o.radius)) assert.ok(low - o.flight.position.y - o.hull.max.y > 25, `${biome} ${SEEDS[i]}: a works too near`);
    assert.ok(beat.y + FORT.top + 80 < terrain.ceiling, 'no room over it');
  });
  assert.ok(seen > 30, `${seen}`);
});

test('drawn after everything else: a planet with one is the same planet without it, but for its warden', () => {
  for (const biome of SKIES) made[biome].filter((s) => s.fort).slice(0, 5).forEach((sim) => {
    const plain = createSim({ seed: sim.seed, surface: { biome, walker: 'siege' }, sector: { number: 8, curve: 8, boss: null, stage: 'surface', planet: true, score: 0, hull: null, slot: 0 } });
    assert.equal(plain.fort, null);
    if (plain.walker) return; // (lava may have a beat for one that is asked for)
    const flat = (s) => s.enemies.filter((e) => e.role !== 'warden' && !sim.fort.has(e) && !e.role.startsWith('fort')).map((e) => [e.role, ...e.flight.position.toArray()]);
    assert.deepEqual(flat(sim), flat(plain));
    assert.equal(sim.props.length, plain.props.length);
  });
});
