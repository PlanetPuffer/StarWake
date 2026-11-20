// Surface props: the scatter per chunk, and the big ones solid in the sim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { BIOMES, createTerrain, planSurface } from '../src/gen/terrain.js';
import { createSim } from '../src/sim/world.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { DT, controls, run } from './simkit.js';
import { PROP_CHUNK, PROP_KINDS, createProps, fieldChunks } from '../src/gen/props.js';

const terrain = (biome, seed = 7) => createTerrain(planSurface(seed, biome));
const all = (props, half = 2000) => fieldChunks(half).flatMap(([i, j]) => props.chunk(i, j));

test('the scatter is the same for the same seed, chunk and clearings', () => {
  const t = terrain('rocky'), clear = [{ x: 0, z: 0, r: 150 }];
  assert.deepEqual(createProps(t, 7, clear).chunk(2, -1), createProps(t, 7, clear).chunk(2, -1));
  assert.notDeepEqual(createProps(t, 7, clear).chunk(2, -1), createProps(t, 8, clear).chunk(2, -1));
});

test('every biome makes small and big props; small ones are never solid, big ones always', () => {
  for (const biome of BIOMES) {
    const props = all(createProps(terrain(biome), 7, []));
    const small = props.filter((p) => !p.big), big = props.filter((p) => p.big);
    assert.ok(small.length > 200, `${biome}: ${small.length} small props`);
    assert.ok(big.length > 20, `${biome}: ${big.length} big props`);
    assert.ok(small.every((p) => p.spheres.length === 0 && p.height < 8), biome);
    assert.ok(big.every((p) => p.spheres.length > 0 && p.height >= 30 && p.height <= 150), biome);
  }
});

test('a prop belongs to the chunk holding its base, and keeps out of clearings and off liquid unless it stands in water', () => {
  for (const biome of BIOMES) {
    const t = terrain(biome), clear = [{ x: 300, z: -200, r: 120 }];
    const props = createProps(t, 7, clear);
    for (const [i, j] of fieldChunks(2000)) {
      for (const p of props.chunk(i, j)) {
        assert.equal(Math.floor(p.x / PROP_CHUNK), i);
        assert.equal(Math.floor(p.z / PROP_CHUNK), j);
        assert.ok(Math.hypot(p.x - 300, p.z + 200) > 120 + p.size, `${biome}: a ${p.kind} in the clearing`);
        const wet = PROP_KINDS[biome][p.big ? 'big' : 'small'].find((k) => k.name === p.kind).wet;
        assert.equal(!!t.liquidAt(p.x, p.z), wet, `${biome}: a ${p.kind} ${wet ? 'on dry ground' : 'in liquid'}`);
      }
    }
  }
});

test('a big prop standing in water rises at least half out of it', () => {
  for (const seed of [7, 11]) {
    const t = createTerrain(planSurface(seed, 'ocean')), level = t.plan.liquid.level;
    const wet = all(createProps(t, seed, [])).filter((p) => p.big);
    assert.ok(wet.length > 20, `seed ${seed}: ${wet.length} sea stacks`);
    for (const p of wet) assert.ok(p.y + p.height - level >= (p.height * 0.5), `seed ${seed}: a ${p.kind} shows ${(p.y + p.height - level).toFixed(0)} of its ${p.height.toFixed(0)}`);
  }
});

test('no big prop floats: its lowest sphere reaches under the ground all round its base', () => {
  for (const biome of BIOMES) {
    const t = terrain(biome);
    for (const p of all(createProps(t, 7, [])).filter((q) => q.big)) {
      const low = p.spheres.reduce((a, s) => (s.pos[1] < a.pos[1] ? s : a));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2, x = low.pos[0] + Math.cos(a) * low.radius * 0.7, z = low.pos[2] + Math.sin(a) * low.radius * 0.7;
        assert.ok(low.pos[1] - low.radius * 0.7 < t.heightAt(x, z), `${biome}: a ${p.kind} floats at (${p.x | 0}, ${p.z | 0})`);
      }
    }
  }
});

const surface = (biome = 'rocky', seed = 7) => createSim({ seed, surface: { biome } });
const surfaceRun = (biome, n, seed = 1, environment = 'belt') =>
  createSim({ seed, environment, surface: { biome }, sector: { number: n, hull: null, score: 0, slot: 0 } });
/** A tall column prop of `sim` standing on open ground, and its middle sphere. */
function spire(sim) {
  const p = sim.props.find((q) => q.shape === 'column' && q.height > 60 && Math.hypot(q.x, q.z) < 1500);
  return { prop: p, mid: p.spheres[Math.floor(p.spheres.length / 2)] };
}
const v3 = (a) => new Vector3(...a);

test("the sim's solid spheres are exactly the view's big props", () => {
  const sim = surface();
  const props = createProps(sim.terrain, sim.seed, sim.clearings);
  const view = fieldChunks(2000).flatMap(([i, j]) => props.chunk(i, j)).filter((p) => p.big).flatMap((p) => p.spheres);
  assert.deepEqual(sim.props.flatMap((p) => p.spheres), view);
  assert.ok(view.length > 0);
  assert.equal(createSim({ seed: 7 }).props.length, 0, 'props in space');
});

test('a bolt stops on a big prop, with a hit', () => {
  const sim = surface();
  sim.invincible = true;
  const { mid } = spire(sim);
  const c = v3(mid.pos), from = c.clone().add(new Vector3(-(mid.radius + 30), 0, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(400, 0, 0), damage: 10, owner: 'player', life: 1, radius: 0.6 });
  const events = run(sim, 0.3, () => controls(sim));
  const hit = events.find((e) => e.type === 'hit' && e.targetId === null);
  assert.ok(hit, 'no hit');
  assert.ok(hit.pos.distanceTo(c) <= mid.radius + 2, `the hit is ${hit.pos.distanceTo(c).toFixed(1)} from the sphere's centre`);
  sim.projectiles.forEachActive((b) => assert.ok(b.pos.x < c.x, 'a bolt went through the prop'));
});

test('a ship that flies into a big prop is pushed out and hurt', () => {
  const sim = surface();
  const { mid } = spire(sim);
  const c = v3(mid.pos), f = sim.player.flight;
  const east = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2);
  f.position.copy(c).add(new Vector3(-(mid.radius + 8), 0, 0));
  f.quaternion.copy(east);
  f.velocity.set(90, 0, 0);
  run(sim, 0.5, () => controls(sim));
  const d = sim.player.dmg;
  assert.ok(d.hull < d.hullMax || d.shield < d.shieldMax, 'the crash did nothing');
  for (const s of sim.props.flatMap((p) => p.spheres)) assert.ok(f.position.distanceTo(v3(s.pos)) >= s.radius, 'the ship is inside a prop');
});

test('the lance stops at a big prop, and the ship behind it is unhurt', () => {
  const lance = { secondarySlots: 1, secondaries: [{ id: 'lance', level: 1 }, null, null] };
  const sim = createSim({ seed: 7, surface: { biome: 'rocky' }, loadout: mergeLoadout(lance) });
  sim.invincible = true;
  const { mid } = spire(sim);
  const c = v3(mid.pos), from = c.clone().add(new Vector3(-(mid.radius + 60), 0, 0)), behind = c.clone().add(new Vector3(mid.radius + 60, 0, 0));
  const east = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2);
  const dart = sim.spawnEnemy('dart', behind.clone());
  const hold = () => {
    sim.player.flight.position.copy(from);
    sim.player.flight.quaternion.copy(east);
    sim.player.flight.velocity.set(1, 0, 0);
    dart.flight.position.copy(behind);
    dart.flight.velocity.set(0, 0, 0);
    dart.stun = 10;
  };
  const events = [];
  for (let i = 0; i < 1.3 / DT; i++) { hold(); sim.step(DT, controls(sim, { aimDir: new Vector3(1, 0, 0), secondary: true })); events.push(...sim.drainEvents()); }
  hold(); sim.step(DT, controls(sim, { aimDir: new Vector3(1, 0, 0) })); events.push(...sim.drainEvents());
  const beam = events.find((e) => e.type === 'beam');
  assert.ok(beam, 'the lance fired');
  assert.ok(beam.to.x <= c.x, `the beam ran ${(beam.to.x - c.x).toFixed(1)} past the prop's centre`);
  assert.equal(dart.dmg.hull, dart.dmg.hullMax, 'the dart behind the prop was hurt');
});

test('a flier steers round a big prop in its path', () => {
  const sim = surface();
  sim.invincible = true;
  const { prop, mid } = spire(sim);
  const c = v3(mid.pos);
  const east = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2);
  const dart = sim.spawnEnemy('dart', c.clone().add(new Vector3(-300, 0, 0)), east);
  dart.flight.velocity.set(dart.flight.velocity.length() || 80, 0, 0);
  let closest = Infinity;
  for (let i = 0; i < 4 / DT; i++) {
    sim.player.flight.position.copy(c).add(new Vector3(400, 0, 0)); // the dart chases the player, through the prop
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (!dart.alive) break;
    for (const s of prop.spheres) closest = Math.min(closest, dart.flight.position.distanceTo(v3(s.pos)) - s.radius);
  }
  assert.ok(closest > 0, `the dart flew ${(-closest).toFixed(1)} into the prop`);
});

test('no enemy spawns inside a big prop', () => {
  for (const biome of ['rocky', 'desert']) {
    const sim = surfaceRun(biome, 6);
    sim.invincible = true;
    const spheres = sim.props.flatMap((p) => p.spheres).map((s) => ({ c: v3(s.pos), r: s.radius }));
    for (let i = 0; i < 60 / DT; i++) {
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) {
        if (e.type !== 'spawn' || e.ship.grounded) continue;
        for (const s of spheres) assert.ok(e.ship.flight.position.distanceTo(s.c) > s.r + e.ship.radius, `${biome}: a ${e.ship.role} spawned inside a prop`);
      }
      if (i % Math.round(10 / DT) === 0) for (const e of sim.enemies) if (!e.grounded && !e.hidden) e.alive = false;
    }
  }
});

test('the ground spots and the start are clear of props', () => {
  for (const biome of BIOMES) {
    const sim = surfaceRun(biome, 6);
    assert.ok(sim.clearings.length > 1, `${biome}: no ground spots cleared`);
    const props = createProps(sim.terrain, sim.seed, sim.clearings);
    const every = fieldChunks(2000).flatMap(([i, j]) => props.chunk(i, j));
    for (const c of sim.clearings) for (const p of every) assert.ok(Math.hypot(p.x - c.x, p.z - c.z) > c.r, `${biome}: a ${p.kind} in a clearing`);
    for (const e of sim.enemies.filter((q) => q.grounded)) assert.ok(sim.clearings.some((c) => Math.hypot(e.flight.position.x - c.x, e.flight.position.z - c.z) < 5), `${biome}: a target with no clearing`);
  }
});
