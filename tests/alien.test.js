// The alien world: the Bloom's planet, a seventh biome on the surface system (see the creature expansion's §6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES, SURFACE, WILDS, createTerrain, planSurface } from '../src/gen/terrain.js';
import { CITY_FROM, nextBiome, planSector } from '../src/gen/scene.js';
import { BLOOM_FROM } from '../src/sim/territory.js';
import { Vector3 } from 'three';
import { PLANET_FROM } from '../src/sim/run.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { POINTS, createSim } from '../src/sim/world.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { groundRole } from '../src/gen/sites.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { createProps, fieldChunks } from '../src/gen/props.js';
import { planLandmark } from '../src/gen/landmarks.js';
import { UNIT } from '../src/gen/relickit.js';
import { MOUND, OLD } from '../src/gen/relicsalien.js';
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

test("an alien world's skies are a dusky violet or deep green, not grey: its fog (the horizon's colour) is the Bloom's", async () => {
  const { Color } = await import('three');
  const hsl = (hex) => new Color(hex).getHSL({}, 'srgb'); // as the palette is written, before the sky dims it
  const skies = new Map();
  for (let seed = 1; seed <= 60; seed++) { const { sky } = planSurface(seed, 'alien'); skies.set(`${sky.zenith},${sky.horizon}`, sky); }
  assert.equal(skies.size, 3, 'the draw from the seed changed');
  const tinted = (h) => (h >= 250 / 360 && h <= 300 / 360) || (h >= 110 / 360 && h <= 170 / 360); // violet or green
  for (const { zenith, horizon } of skies.values()) {
    const z = hsl(zenith), h = hsl(horizon), name = horizon.toString(16);
    assert.ok(h.s >= 0.25, `horizon ${name} is grey (saturation ${h.s.toFixed(2)})`);
    assert.ok(tinted(h.h) && tinted(z.h), `sky ${zenith.toString(16)} / ${name} is neither violet nor green`);
    assert.ok(z.l < h.l, 'the zenith is not the darker');
  }
});

test('the alien world is found where the Bloom is alone (see bloomspace.test.js), and the Bloom holds space from the first sector a planet may be', () => {
  assert.equal(BLOOM_FROM, PLANET_FROM);
  for (let seed = 1; seed <= 400; seed++) {
    for (const sector of [PLANET_FROM, 9]) {
      const p = planSector(seed, null, { descent: true, sector });
      assert.notEqual(p.planets[p.descent].type, 'alien', `seed ${seed} sector ${sector}: an alien world where the Bloom is not`);
    }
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
  const { class: _f, creature: none, ...flak } = ROLE_STATS.flak, { class: cls, creature, ...spitter } = ROLE_STATS.spitter;
  assert.deepEqual(spitter, flak);
  assert.equal(cls, 'creature');
  assert.equal(creature, true);
  assert.equal(none, undefined);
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
    assert.ok(sim.sites.every((s) => s.nest && ['ridge', 'canyon', 'spread', 'camp'].includes(s.kind)), `seed ${seed} ${environment}: ${sim.sites.map((s) => s.kind)}`);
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
    assert.ok(f.found.from >= BLOOM_FROM, id);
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

test('its swallowed ship: her nose in the ground under a mound, roots up to her, her stern high', () => {
  for (const seed of [1, 2, 3, 4]) {
    const t = createTerrain(planSurface(seed, 'alien')), l = planLandmark(t, seed, { start: { x: 0, z: 0 }, sites: [], kinds: ['swallowed'] });
    assert.equal(l.kind, 'swallowed');
    const [ship, growth] = l.relic.pieces;
    assert.deepEqual([ship.shape, growth.shape], ['oldship', 'overgrowth'], `seed ${seed}`);
    const at = (z) => ship.at.map((v, i) => v + ship.turn[i][2] * z * UNIT), [nose, stern] = [at(OLD.hull[0][0]), at(OLD.stern)];
    assert.ok(nose[1] < t.heightAt(nose[0], nose[2]), `seed ${seed}: her nose is out of the ground`);
    assert.ok(stern[1] > nose[1] + 150, `seed ${seed}: her stern is not raised`);
    const [mound, r] = MOUND[0], world = growth.turn.map((row, i) => growth.at[i] + (row[0] * mound[0] + row[1] * mound[1] + row[2] * mound[2]) * UNIT);
    assert.ok(world[1] + r * UNIT > t.heightAt(world[0], world[2]) && world[1] < t.heightAt(world[0], world[2]), `seed ${seed}: no mound sunk at her bow`);
  }
});

// ---- Found in review ----

test("its declared mean ground is where its ground really lies, as every dry biome's is", () => {
  for (const biome of BIOMES.filter((b) => b !== 'ocean')) { // an ocean's mean is its sea, not its ground
    const lies = new Map(); // by what is declared: a lava planet's each region has a mean of its own, and seeds 1 to 4 land on all four
    for (const seed of [1, 2, 3, 4]) {
      const t = createTerrain({ ...planSurface(seed, biome), overlay: null }), at = lies.get(t.mean) ?? [];
      lies.set(t.mean, at);
      for (let x = -SURFACE.half; x <= SURFACE.half; x += 100) for (let z = -SURFACE.half; z <= SURFACE.half; z += 100) at.push(t.heightAt(x, z));
    }
    for (const [mean, at] of lies) {
      const is = at.reduce((sum, y) => sum + y, 0) / at.length;
      assert.ok(Math.abs(is - mean) < 6, `${biome}: declared ${mean}, lies at ${is.toFixed(1)}`);
    }
  }
});

test("an alien world's ruins are overgrown: patched with its living ground's green, where elsewhere they are worked stone", async () => {
  const { propsGeometry, OVERGROWN } = await import('../src/render/props.js');
  const { Color } = await import('three');
  const colors = { low: new Color(0x4a2a5e), high: new Color(0x2e5a3a), steep: new Color(0x281a34) };
  const wall = { kind: 'ruin wall', shape: 'slab', x: 0, y: 0, z: 0, size: 6, depth: 3, height: 12, yaw: 0, tilt: [0, 0], wet: false, minUp: 0 };
  const greenness = (geo) => {
    const c = geo.attributes.color.array;
    let g = 0;
    for (let i = 0; i < c.length; i += 3) g += c[i + 1] - (c[i] + c[i + 2]) / 2;
    return g / (c.length / 3);
  };
  assert.equal(OVERGROWN.rocky, undefined);
  const plain = greenness(propsGeometry([wall], colors)), overgrown = greenness(propsGeometry([wall], colors, { overgrown: OVERGROWN.alien }));
  assert.ok(overgrown > plain + 0.03, `plain ${plain.toFixed(3)}, overgrown ${overgrown.toFixed(3)}`);
});

/** `role`'s model at rest as it is drawn: its corners in the world about its middle, and which paint each has. */
async function drawn(role, seed) {
  const { stubCanvas } = await import('./kithull.js');
  stubCanvas();
  const [THREE, { planShip }, { createRng }, { buildShipMesh }, { DEFENCE_PAINTS }, { SLOTS }] = await Promise.all([import('three'), import('../src/gen/shipplan.js'), import('../src/core/rng.js'), import('../src/render/ships.js'), import('../src/gen/palettes.js'), import('../src/gen/shipkit/kit.js')]);
  const plan = planShip(createRng(seed), role), mesh = buildShipMesh(plan, { ...DEFENCE_PAINTS.compact }, { ground: true });
  mesh.userData.fly(0, {});
  mesh.updateMatrixWorld(true);
  let hull;
  mesh.traverse((o) => { if (o.userData.standAt) hull = o; });
  const { position, slot } = hull.geometry.attributes, stood = new Float32Array(position.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) hull.userData.standAt(i, v.fromBufferAttribute(position, i)).applyMatrix4(hull.matrixWorld).toArray(stood, i * 3);
  return { THREE, plan, stood, paint: (corner) => SLOTS[slot.getX(corner)], count: position.count, dispose: () => mesh.userData.dispose() };
}

test("a hatching sac's brood shows its light: its glow is seen from every side, never sealed inside it", async () => {
  for (let seed = 1; seed <= 3; seed++) {
    const { THREE, stood, paint, dispose } = await drawn('eggsac', seed);
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(stood, 3));
    geometry.computeBoundingSphere();
    const { center, radius } = geometry.boundingSphere, body = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rays = new THREE.Raycaster();
    for (let bearing = 0; bearing < 8; bearing++) {
      // a sheet of rays at the sac from this side, as a pilot diving on it sees it
      const a = (bearing / 8) * Math.PI * 2, eye = new THREE.Vector3(Math.sin(a), 0.8, Math.cos(a)).normalize(), across = new THREE.Vector3(eye.z, 0, -eye.x).normalize(), up = new THREE.Vector3().crossVectors(eye, across);
      let seen = 0, lit = 0;
      for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) {
        rays.set(center.clone().addScaledVector(eye, radius * 3).addScaledVector(across, (i / 10) * radius).addScaledVector(up, (j / 10) * radius), eye.clone().negate());
        const [hit] = rays.intersectObject(body);
        if (!hit) continue;
        seen++;
        if (paint(hit.face.a) === 'vein') lit++;
      }
      assert.ok(lit > 0.1 * seen, `seed ${seed}, side ${bearing}: ${((100 * lit) / seen).toFixed(1)}% of what is seen is lit`);
    }
    dispose();
  }
});

test("a spitter's fire is on the side it shoots from", async () => {
  for (let seed = 1; seed <= 10; seed++) {
    const { plan, stood, paint, count, dispose } = await drawn('spitter', seed);
    let z = 0, n = 0, top = 0;
    for (let i = 0; i < count; i++) if (paint(i) === 'vein') top = Math.max(top, stood[i * 3 + 1]);
    for (let i = 0; i < count; i++) if (paint(i) === 'vein' && stood[i * 3 + 1] > 0.75 * top) // (the light in its throat, not down its neck)
      z += stood[i * 3 + 2], n++;
    assert.ok(n > 0 && Math.sign(z / n) === Math.sign(plan.guns[0][2]), `seed ${seed}: its fire at z ${(z / n).toFixed(2)}, the gullet at ${plan.guns[0][2].toFixed(2)}`);
    dispose();
  }
});
