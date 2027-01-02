// Surface props: the scatter per chunk, and the big ones solid in the sim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { BIOMES, WILDS as WILD, createTerrain, planSurface } from '../src/gen/terrain.js';
import { createSim } from '../src/sim/world.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { DT, controls, run } from './simkit.js';
import { PROP_CHUNK, createProps, fieldChunks } from '../src/gen/props.js';

/** The worlds with loose rock on them, and the wild ones of these: a lava planet's land is a country of its own, with none. */
const STREWN = BIOMES.filter((b) => b !== 'lava'), WILDS = WILD.filter((b) => b !== 'lava');

const terrain = (biome, seed = 7) => createTerrain(planSurface(seed, biome));
const all = (props, half = 2000) => fieldChunks(half).flatMap(([i, j]) => props.chunk(i, j));

test('the field is the arena square and one ring of chunks past it, the same on every side', () => {
  const chunks = fieldChunks(2000), is = chunks.map(([i]) => i), js = chunks.map(([, j]) => j);
  for (const k of [is, js]) {
    assert.equal(Math.min(...k) * PROP_CHUNK, -Math.max(...k) * PROP_CHUNK - PROP_CHUNK, 'lopsided');
    assert.ok(Math.min(...k) * PROP_CHUNK <= -2000 - PROP_CHUNK && (Math.max(...k) + 1) * PROP_CHUNK >= 2000 + PROP_CHUNK);
  }
});

test('the scatter is the same for the same seed, chunk and clearings', () => {
  const t = terrain('rocky'), clear = [{ x: 0, z: 0, r: 150 }];
  assert.deepEqual(createProps(t, 7, clear).chunk(2, -1), createProps(t, 7, clear).chunk(2, -1));
  assert.notDeepEqual(createProps(t, 7, clear).chunk(2, -1), createProps(t, 8, clear).chunk(2, -1));
});

test("a chunk's big props alone are exactly the big ones of its full scatter, asked for first or after", () => {
  for (const biome of STREWN) {
    const t = terrain(biome), clear = [{ x: 0, z: 0, r: 150 }];
    const first = createProps(t, 7, clear), after = createProps(t, 7, clear);
    for (const [i, j] of fieldChunks(2000).slice(0, 40)) {
      const full = after.chunk(i, j).filter((p) => p.big);
      assert.deepEqual(first.big(i, j), full, `${biome} (${i}, ${j})`);
      assert.deepEqual(after.big(i, j), full, `${biome} (${i}, ${j})`);
    }
  }
});

test("a chunk's full scatter, rubble and all, is the same whether its big props were asked for first or not", () => {
  for (const biome of STREWN) {
    const t = terrain(biome), clear = [{ x: 0, z: 0, r: 150 }];
    const bigFirst = createProps(t, 7, clear), alone = createProps(t, 7, clear);
    const chunks = fieldChunks(2000);
    for (const [i, j] of chunks) bigFirst.big(i, j);
    for (const [i, j] of chunks) assert.deepEqual(bigFirst.chunk(i, j), alone.chunk(i, j), `${biome} (${i}, ${j})`);
  }
});

test('every wild biome makes small and big props; small ones are never solid, big ones always', () => {
  for (const biome of WILDS) {
    const props = all(createProps(terrain(biome), 7, []));
    const small = props.filter((p) => !p.big), big = props.filter((p) => p.big);
    assert.ok(small.length > 200, `${biome}: ${small.length} small props`);
    assert.ok(big.length > 20, `${biome}: ${big.length} big props`);
    assert.ok(small.every((p) => p.spheres.length === 0 && p.height < 8), biome);
    assert.ok(big.every((p) => p.spheres.length > 0 && p.height >= 30 && p.height <= 150), biome);
  }
});

test("a prop belongs to the chunk holding its base (a formation's, its anchor's), and keeps out of clearings and off liquid unless it stands in water", () => {
  for (const biome of WILDS) {
    const t = terrain(biome), clear = [{ x: 300, z: -200, r: 120 }];
    const props = createProps(t, 7, clear);
    for (const [i, j] of fieldChunks(2000)) {
      for (const p of props.chunk(i, j)) {
        if (p.formation) assert.equal(p.formation, `${i},${j}`, "a formation belongs to its anchor's chunk");
        if (!p.formation || p.role === 'anchor') {
          assert.equal(Math.floor(p.x / PROP_CHUNK), i);
          assert.equal(Math.floor(p.z / PROP_CHUNK), j);
        }
        assert.ok(Math.hypot(p.x - 300, p.z + 200) > 120 + p.size, `${biome}: a ${p.kind} in the clearing`);
        assert.equal(!!t.liquidAt(p.x, p.z), p.wet, `${biome}: a ${p.kind} ${p.wet ? 'on dry ground' : 'in liquid'}`);
      }
    }
  }
});

test('a big prop standing in water rises at least half out of it', () => {
  for (const seed of [7, 11]) {
    const t = createTerrain(planSurface(seed, 'ocean')), level = t.plan.liquid.level;
    const wet = all(createProps(t, seed, [])).filter((p) => p.big && p.wet);
    assert.ok(wet.length >= 8, `seed ${seed}: ${wet.length} sea stacks`);
    for (const p of wet) assert.ok(p.y + p.height - level >= (p.height * 0.5), `seed ${seed}: a ${p.kind} shows ${(p.y + p.height - level).toFixed(0)} of its ${p.height.toFixed(0)}`);
  }
});

test('no big prop floats: the base of every foot (both legs of an arch) is under the ground all across it', () => {
  for (const biome of STREWN) {
    for (const seed of [7, 8, 9]) {
      const t = terrain(biome, seed);
      for (const p of all(createProps(t, seed, [])).filter((q) => q.big)) {
        // A skybridge, a pipe run or a deck is held up by what it spans, a parked ship lies on its pad and a station's
        // roof sits on its station (city.test.js).
        if (p.shape === 'bridge' || p.shape === 'hull' || p.kind === 'station roof' || p.carried) continue;
        // Each base sphere: a column's, an arch's legs, a slab's row; a dome's base is the circle its sphere cuts at its foot.
        const feet = p.shape === 'dome' ? [{ pos: [p.x, p.y, p.z], radius: Math.sqrt(p.size ** 2 - (p.size - p.height) ** 2) }] : p.spheres.filter((s) => s.pos[1] === p.y);
        if (p.shape === 'arch') assert.equal(feet.length, 2);
        else assert.ok(feet.length >= 1, `${biome}: a ${p.kind} with no foot`);
        for (const f of feet) {
          for (const ring of [0.2, 0.5, 0.8, 1.05]) {
            for (let k = 0; k < 32; k++) {
              const a = (k / 32) * Math.PI * 2, x = f.pos[0] + Math.cos(a) * f.radius * ring, z = f.pos[2] + Math.sin(a) * f.radius * ring;
              const gap = p.y - t.heightAt(x, z);
              assert.ok(gap < 1, `${biome} seed ${seed}: a ${p.kind} at (${p.x | 0}, ${p.z | 0}) floats ${gap.toFixed(1)} over the ground`);
            }
          }
        }
      }
    }
  }
});

const surface = (biome = 'rocky', seed = 7) => createSim({ seed, surface: { biome } });
const surfaceRun = (biome, n, seed = 1, environment = 'belt') =>
  createSim({ seed, environment, surface: { biome }, sector: { number: n, boss: 'carrier', hull: null, score: 0, slot: 0 } });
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
  // Steering round keeps about 29 off it; with no avoidance the dart's weave alone passes about 14 off.
  assert.ok(closest > 20, `the dart passed ${closest.toFixed(1)} from the prop`);
});

// A mimic lurks 250–400 ahead of the player, within 40° of their heading, so each case points the player at a tall prop.
test('no enemy spawns inside a big prop', () => {
  for (const biome of ['rocky', 'ice']) {
    const sim = surface(biome);
    sim.invincible = true;
    const spheres = sim.props.flatMap((p) => p.spheres).map((s) => ({ c: v3(s.pos), r: s.radius }));
    const tall = sim.props.filter((p) => p.height > 80 && Math.hypot(p.x, p.z) < 1600).slice(0, 8); // 1600: rocky seed 7's river took one
    let spawns = 0, lurks = 0;
    for (const p of tall) {
      const toward = new Vector3(-p.x, 0, -p.z).normalize(), f = sim.player.flight;
      f.position.set(p.x, p.y + p.height * 0.75, p.z).addScaledVector(toward, 320);
      f.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(toward.x, toward.z)); // nose (-z) at the prop
      for (let i = 0; i < 150; i++) {
        const [ship] = sim.spawnGroup('mimic');
        if (ship) {
          spawns++;
          const at = ship.flight.position;
          for (const s of spheres) assert.ok(at.distanceTo(s.c) > s.r + ship.radius, `${biome}: a mimic spawned inside a prop near a ${p.kind}`);
          if (at.distanceTo(f.position) <= 400) lurks++; // with no clear lurk it arrives on the usual ring
        }
        sim.killAllEnemies();
      }
      sim.drainEvents();
    }
    assert.ok(tall.length >= 4 && lurks > (spawns * 2) / 3, `${biome}: ${tall.length} tall props, ${lurks} of ${spawns} spawns lurking`);
  }
});

test('the ground spots and the start are clear of props', () => {
  for (const biome of STREWN) {
    const sim = surfaceRun(biome, 6);
    assert.ok(sim.clearings.length > 1, `${biome}: no ground spots cleared`);
    const props = createProps(sim.terrain, sim.seed, sim.clearings);
    const every = fieldChunks(2000).flatMap(([i, j]) => props.chunk(i, j));
    for (const c of sim.clearings) for (const p of every) if (p.big || !c.tall) assert.ok(Math.hypot(p.x - c.x, p.z - c.z) > c.r, `${biome}: a ${p.kind} in a clearing`); // (a great walker's beat keeps its small stones)
    for (const e of sim.enemies.filter((q) => q.grounded && !sim.fort?.has(q))) { // each well inside a clearing (a site's, for the targets and its flak; a sky fortress's parts hang in the air)
      assert.ok(sim.clearings.some((c) => Math.hypot(e.flight.position.x - c.x, e.flight.position.z - c.z) + 16 <= c.r), `${biome}: a target with no clearing`);
    }
  }
});

// Nothing is strewn on a lava country's picture (render/places/lava.js), so a rock the sim held there could not be seen.
test('a lava country holds no strewn rocks for a ship to fly into', () => {
  for (const sim of [surface('lava'), surface('lava', 1)]) assert.equal(sim.props.length, 0);
});
