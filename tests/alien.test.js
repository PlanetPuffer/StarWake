// The alien world: the Bloom's planet, a seventh biome on the surface system (see the creature expansion's §6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES, SURFACE, WILDS, createTerrain, planSurface } from '../src/gen/terrain.js';
import { ALIEN_FROM, ALIEN_ODDS, CITY_FROM, nextBiome, planSector } from '../src/gen/scene.js';
import { Vector3 } from 'three';
import { PLANET_FROM } from '../src/sim/run.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { POINTS, createSim } from '../src/sim/world.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { groundRole } from '../src/gen/sites.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { createProps, fieldChunks } from '../src/gen/props.js';
import { planLandmark } from '../src/gen/landmarks.js';
import { DT, controls, inRun } from './simkit.js';

test('the alien world is a biome, but not a wild one, so no scenic or descent draw shifts', () => {
  assert.ok(BIOMES.includes('alien'));
  assert.ok(!WILDS.includes('alien'));
  assert.deepEqual(WILDS, ['rocky', 'ice', 'desert', 'lava', 'ocean']);
});

test('its ground is living land with no liquid, defined everywhere', () => {
  for (const seed of [1, 2, 3]) {
    const plan = planSurface(seed, 'alien');
    assert.equal(plan.liquid, null);
    const t = createTerrain(plan);
    for (let x = -SURFACE.half; x <= SURFACE.half; x += 250) for (let z = -SURFACE.half; z <= SURFACE.half; z += 250) {
      assert.ok(Number.isFinite(t.heightAt(x, z)), `${x},${z}`);
    }
  }
});

test('a planet sector descends to an alien world at its own odds, from its sector, never in place of a city', () => {
  assert.equal(ALIEN_FROM, PLANET_FROM);
  const N = 2000;
  let alien = 0;
  for (let seed = 1; seed <= N; seed++) {
    const p = planSector(seed, null, { descent: true, sector: 9 });
    const d = p.planets[p.descent];
    if (d.type === 'alien') alien++;
    if (d.type !== 'alien') continue;
    // Only the descent planet's type and palette change: it stands where the wild planet would, the same size.
    const early = planSector(seed, null, { descent: true, sector: ALIEN_FROM - 1 }), was = early.planets[early.descent];
    assert.ok(WILDS.includes(was.type), `seed ${seed}`);
    assert.deepEqual({ ...d, type: was.type, colors: was.colors, ground: was.ground }, was, `seed ${seed}`);
    assert.deepEqual({ ...p, planets: p.planets.filter((_, i) => i !== p.descent) }, { ...early, planets: early.planets.filter((_, i) => i !== early.descent) });
  }
  assert.ok(Math.abs(alien / N - ALIEN_ODDS * (1 - 1 / 6)) < 0.03, `${alien} of ${N}`);
  for (let seed = 1; seed <= 200; seed++) {
    const p = planSector(seed, null, { descent: true, sector: ALIEN_FROM - 1 });
    assert.notEqual(p.planets[p.descent].type, 'alien', `seed ${seed} before ALIEN_FROM`);
  }
});

test('the debug biome cycle reaches the alien world in any sector', () => {
  for (const sector of [1, CITY_FROM, 12]) {
    const seen = new Set();
    let b = 'rocky';
    for (let k = 0; k < BIOMES.length; k++) { seen.add(b); b = nextBiome(b, sector); }
    assert.ok(seen.has('alien'), `sector ${sector}`);
  }
});

// ---- The ground creatures: a rooted spitter where a flak gun stands, a hatching sac where a hive does ----

test("the spitter has the flak gun's numbers and the sac the hive's, both creatures", () => {
  const { class: _f, ...flak } = ROLE_STATS.flak, { class: cls, creature, ...spitter } = ROLE_STATS.spitter;
  assert.deepEqual(spitter, flak);
  assert.equal(cls, 'creature');
  assert.equal(creature, true);
  assert.deepEqual(ROLE_STATS.eggsac, ROLE_STATS.hive);
  assert.equal(ROLE_STATS.eggsac.class, 'creature');
  assert.equal(POINTS.spitter, POINTS.flak);
  assert.equal(POINTS.eggsac, POINTS.hive);
  assert.equal(groundRole('alien', 'flak'), 'spitter');
  assert.equal(groundRole('alien', 'hive'), 'eggsac');
  assert.equal(groundRole('rocky', 'flak'), 'flak');
});

test('on an alien world creatures stand where flak guns and hives would, in nests, whatever the field', () => {
  for (const seed of [1, 2, 3]) for (const environment of ['belt', 'corona']) {
    const sim = inRun('alien', 9, seed, { environment });
    const roles = sim.enemies.filter((e) => e.grounded).map((e) => e.role);
    assert.ok(!roles.includes('flak') && !roles.includes('hive'), `seed ${seed} ${environment}: ${roles}`);
    assert.ok(roles.includes('spitter'), `seed ${seed} ${environment}: no spitter in ${roles}`);
    assert.ok(roles.includes('eggsac'), `seed ${seed} ${environment}: no sac in ${roles}`);
    assert.ok(sim.sites.every((s) => s.kind === 'nest'), `seed ${seed} ${environment}`);
  }
  // Elsewhere nothing changed: a rocky world's guards are flak guns.
  const rocky = inRun('rocky', 9, 1);
  assert.ok(rocky.enemies.some((e) => e.grounded && e.role === 'flak'));
  assert.ok(!rocky.enemies.some((e) => e.role === 'spitter' || e.role === 'eggsac'));
});

/** A quiet alien surface (nothing spawns), the player invincible, one `role` on its ground. */
function ground(role) {
  const sim = createSim({ seed: 3, surface: { biome: 'alien' }, tuning: { ...TUNING_DEFAULTS, enemySpread: 0 } });
  sim.invincible = true;
  const e = sim.spawnGround(role, 0, 0);
  return { sim, e, local: (v) => new Vector3(...v).applyQuaternion(e.flight.quaternion).add(e.flight.position) };
}
/** Events from `seconds` with the player held at `at`. */
function held(sim, at, seconds) {
  const out = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.player.flight.position.copy(at);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    out.push(...sim.drainEvents());
  }
  return out;
}

test('a spitter fires up at you as a flak gun does, shot for shot, from its gullet', () => {
  const count = (role) => {
    const { sim, e, local } = ground(role);
    return held(sim, local([150, 250, 80]), 5).filter((ev) => ev.type === 'shot' && ev.id === e.id).length;
  };
  const spat = count('spitter');
  assert.ok(spat >= 4, `${spat} shots`);
  assert.equal(spat, count('flak'));
});

test('a hatching sac sends spores at you as a hive does', () => {
  const { sim, e, local } = ground('eggsac');
  held(sim, local([0, 200, 150]), 8);
  assert.ok(sim.enemies.some((s) => s.role === 'spore' && s.parent === e.id), 'no spore');
});

test("the Encounters list the spitter and the sac, found on alien worlds", () => {
  for (const id of ['spitter', 'eggsac']) {
    const f = encounterFacts(id);
    assert.equal(f.class, 'creature', id);
    assert.ok(f.found.places.every((p) => p.startsWith('Alien worlds')), `${id}: ${f.found.places}`);
    assert.ok(f.found.from >= ALIEN_FROM, id);
  }
  assert.match(encounterFacts('spitter').found.places[0], /flak gun/);
  assert.match(encounterFacts('eggsac').found.places[0], /hive/);
});

// ---- Its look: towering growths, and a wreck the ground is swallowing ----

test('its formations are towering stalks and polyp beds, never rock', () => {
  const t = createTerrain(planSurface(4, 'alien')), props = createProps(t, 4, []);
  const anchors = fieldChunks(SURFACE.half).flatMap(([i, j]) => props.big(i, j)).filter((p) => p.role === 'anchor');
  assert.ok(anchors.length >= 10, `${anchors.length} formations`);
  assert.deepEqual([...new Set(anchors.map((p) => p.group))].sort(), ['polyp bed', 'stalk grove']);
  for (const a of anchors.filter((p) => p.kind === 'stalk')) assert.ok(a.height >= 120, `a stalk ${a.height.toFixed(0)} tall`);
  const small = new Set(fieldChunks(SURFACE.half).flatMap(([i, j]) => props.chunk(i, j)).filter((p) => !p.big).map((p) => p.kind));
  assert.deepEqual([...small].sort(), ['blister', 'frond', 'tendril']);
});

test('its landmark is a wreck half swallowed: a mound over its bow and tendrils over its hull, rooted in the ground', () => {
  for (const seed of [1, 2, 3, 4]) {
    const t = createTerrain(planSurface(seed, 'alien')), l = planLandmark(t, seed, { start: { x: 0, z: 0 }, sites: [] });
    assert.equal(l.kind, 'swallowed');
    assert.ok(l.wreck.pieces.length >= 1, `seed ${seed}`);
    assert.equal(l.orbs.length, 1, `seed ${seed}: the mound`);
    const [mound] = l.orbs, [bx, , bz] = l.wreck.pieces[0].centers[0];
    assert.ok(Math.hypot(mound.c[0] - bx, mound.c[2] - bz) < 1e-9 && mound.c[1] < t.heightAt(bx, bz), `seed ${seed}: the mound is not sunk over the bow`);
    assert.ok(l.bars.length >= 4 * 8, `seed ${seed}: ${l.bars.length} tendril bars`);
    for (const g of l.legs) assert.ok(l.spheres.some((s) => Math.hypot(s.pos[0] - g.x, s.pos[2] - g.z) < s.radius + 1 && s.pos[1] - s.radius < t.heightAt(g.x, g.z)), `seed ${seed}: a leg in the air`);
  }
});
