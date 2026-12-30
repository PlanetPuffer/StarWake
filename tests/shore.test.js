// The Breaking Shore (src/gen/shore.js) as data, over many seeds: its row, the room to fly, what is solid of it; as a sim's
// ground; and that no other planet is moved by it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Triangle, Vector3 } from 'three';
import { HOMES, START_OPEN, STANDING, THROUGH, UNIT, planShore, shoreFaults } from '../src/gen/shore.js';
import { LITTER } from '../src/gen/shipkit/litter.js';
import { SHORE_KINDS } from '../src/gen/shipkit/shore.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { offLine } from '../src/gen/roguespace.js';
import { BIOMES, SHORE, SHORE_SUN, SURFACE, WILDS, createTerrain, planSurface } from '../src/gen/terrain.js';
import { ROGUE_SPACE, ROGUE_WORLD, planSector, shellOf } from '../src/gen/scene.js';
import { SHIPS, shipStats, startingProgress } from '../src/sim/progress.js';
import { createRun, foldLeg, restartSector, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';

const SEEDS = 200;
const shores = Array.from({ length: SEEDS }, (_, seed) => planShore(seed));
const inReach = (s) => s.hulls.filter((h) => h.spheres.length);
const row = (s) => s.hulls.filter((h) => !h.inland);
const solids = (list) => list.flatMap((o) => o.spheres);
const apart = (a, b) => Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]) - a.radius - b.radius;

test('a row of great ships along the bay, one of them open from end to end, every kind among them', () => {
  for (const [seed, s] of shores.entries()) {
    assert.deepEqual(shoreFaults(s), [], `seed ${seed}`);
    assert.equal(row(s).filter((h) => h.name === 'nave').length, 1);
    const near = inReach(s).filter((h) => !h.inland && Math.abs(h.pos[2]) < SURFACE.half);
    assert.ok(near.length >= 7, `seed ${seed}: ${near.length} in reach`);
    for (const name of ['whole', 'half', 'ribs']) assert.ok(near.some((h) => h.name === name), `seed ${seed}: no ${name}`);
    for (const h of row(s).slice(1)) assert.ok(Math.abs(h.foot[0] - s.edge(h.foot[2])) < 420, 'aground at the water’s edge');
    // Their engines to the sea: the stern (+z of the piece) lies toward +x.
    for (const h of row(s).slice(1)) { const [x, y, z, w] = h.turn; assert.ok(2 * (x * z + w * y) > 0.95, `seed ${seed}: its engines are not to the sea`); }
  }
});

test('two visits differ, and each comes again from its seed', () => {
  const of = (s) => JSON.stringify([s.hulls.map((h) => [h.name, h.foot]), s.things.length]);
  assert.equal(new Set(shores.map(of)).size, SEEDS);
  const again = planShore(7);
  assert.equal(of(again), of(shores[7]));
  assert.equal(again.land(-500, 300), shores[7].land(-500, 300));
});

test('the open hull is clear for the widest ship you can fly, from end to end', () => {
  const widest = Math.max(...Object.keys(SHIPS).map((id) => createSim({ seed: 1, ship: shipStats(startingProgress(0), id) }).player.radius));
  assert.ok(widest * 4 < THROUGH, `radius ${widest}`);
  for (const [seed, s] of shores.entries()) {
    const [a, b] = s.through;
    assert.ok(Math.hypot(...a.map((v, i) => v - b[i])) > 850, 'all of it, and out at both ends');
    for (const o of [...solids(s.hulls), ...solids(s.things)]) assert.ok(offLine(o.pos, a, b) - o.radius >= THROUGH, `seed ${seed}: ${(offLine(o.pos, a, b) - o.radius).toFixed(1)}`);
    for (let t = 0; t <= 1; t += 0.05) { const p = a.map((v, i) => v + (b[i] - v) * t); assert.ok(p[1] - s.land(p[0], p[2]) >= THROUGH, 'and clear of the sand'); }
  }
});

test('there is room to fly: where you come in, and between any two hulls', () => {
  for (const [seed, s] of shores.entries()) {
    for (const o of [...solids(s.hulls), ...solids(s.things)]) assert.ok(Math.hypot(o.pos[0], o.pos[2]) - o.radius > START_OPEN, `seed ${seed}`);
    assert.ok(s.land(0, 0) < 0, 'you come in over the water');
  }
  for (const s of shores.slice(0, 12)) inReach(s).forEach((a, i) => inReach(s).slice(i + 1).forEach((b) => {
    if (Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]) > a.reach + b.reach + 60) return;
    for (const p of a.spheres) for (const q of b.spheres) assert.ok(apart(p, q) > 55, `${a.name} and ${b.name}: ${apart(p, q).toFixed(0)}`);
  }));
});

test('nothing solid stands in another: huts, winches, cranes and chimneys clear of the hulls and of each other', () => {
  for (const [seed, s] of shores.slice(0, 40).entries()) {
    const stands = s.things.filter((t) => t.spheres.length && !t.aboard && !t.heap), hulls = solids(s.hulls);
    for (const t of stands) for (const p of t.spheres) for (const q of hulls) if (Math.abs(p.pos[0] - q.pos[0]) < 60 && Math.abs(p.pos[2] - q.pos[2]) < 60) assert.ok(apart(p, q) > 0, `seed ${seed}: a ${t.name} in a hull, ${apart(p, q).toFixed(1)}`);
    stands.forEach((a, i) => stands.slice(i + 1).forEach((b) => {
      if (Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]) > 90 && !/crane/.test(a.name + b.name)) return;
      for (const p of a.spheres) for (const q of b.spheres) assert.ok(apart(p, q) > -2, `seed ${seed}: a ${a.name} in a ${b.name}, ${apart(p, q).toFixed(1)}`);
    }));
  }
});

test('what stands on the ground stands on it, and there is plenty of it', () => {
  for (const s of shores.slice(0, 40)) {
    const count = (...names) => s.things.filter((t) => names.includes(t.name)).length;
    assert.ok(count(...HOMES) > 200 && count('chimney') >= 5 && count('winch') >= 2 && count('boat') >= 20, JSON.stringify([count(...HOMES), count('chimney'), count('winch'), count('boat')]));
    for (const t of s.things.filter((o) => [...HOMES, 'chimney', 'winch', 'crane', 'canopy', 'lamp'].includes(o.name) && !o.aboard)) assert.ok(Math.abs(t.pos[1] - s.land(t.pos[0], t.pos[2])) < 5 && t.pos[1] > -3, `${t.name} ${t.pos}`);
  }
});

test('there is a bare, level place for a site’s court, two on most shores', () => {
  for (const [seed, s] of shores.entries()) for (const { at: [x, , z], radius } of s.camps) for (const o of [...solids(s.hulls), ...solids(s.things)]) assert.ok(Math.hypot(o.pos[0] - x, o.pos[2] - z) - o.radius > radius - 10, `seed ${seed}`);
  assert.ok(shores.filter((s) => s.camps.length === 2).length > SEEDS / 2 && shores.every((s) => s.camps.length));
});

test('two or three yards, each with places for guns on a hull’s back and level ground kept bare, and ways in for waves', () => {
  for (const [seed, s] of shores.entries()) {
    assert.ok(s.yards.length === 2 || s.yards.length === 3, `seed ${seed}`);
    for (const { hull, at: [x, , z], radius, seats } of s.yards) {
      const h = s.hulls[hull];
      assert.equal(h.name, 'whole');
      assert.ok(seats.length >= 4);
      for (const { pos, up } of seats) {
        const over = h.spheres.filter((o) => Math.hypot(o.pos[0] - pos[0], o.pos[2] - pos[2]) < o.radius), top = Math.max(...over.map((o) => o.pos[1] + Math.sqrt(o.radius ** 2 - (o.pos[0] - pos[0]) ** 2 - (o.pos[2] - pos[2]) ** 2)));
        assert.ok(up[1] > 0.95 && top - pos[1] < 12 && top - pos[1] > -14, `seed ${seed}: a gun ${(pos[1] - top).toFixed(1)} over the back`);
      }
      for (const o of [...solids(s.hulls), ...solids(s.things)]) assert.ok(Math.hypot(o.pos[0] - x, o.pos[2] - z) - o.radius > radius - 10, `seed ${seed}: something stands in a yard`);
      const heights = Array.from({ length: 24 }, (_, i) => s.land(x + Math.cos(i) * radius * 0.7, z + Math.sin(i) * radius * 0.7));
      assert.ok(Math.max(...heights) - Math.min(...heights) < 26, `seed ${seed}: ${(Math.max(...heights) - Math.min(...heights)).toFixed(0)} from side to side`);
    }
    assert.deepEqual([...new Set(s.comes.map((c) => c.from))].sort(), ['hull', 'north', 'south']);
    for (const { pos, way } of s.comes) {
      assert.ok(Math.max(Math.abs(pos[0]), Math.abs(pos[2])) < SURFACE.half - 50 && Math.abs(Math.hypot(...way) - 1) < 1e-6);
      for (const o of solids(s.hulls)) assert.ok(Math.hypot(...pos.map((v, i) => v - o.pos[i])) - o.radius > 40, `seed ${seed}: no room to come from`);
      assert.ok(pos[1] - s.land(pos[0], pos[2]) > 40);
    }
  }
});

test('it is a ground of its own, under the rogues’ space alone', () => {
  assert.ok(!BIOMES.includes(SHORE) && !WILDS.includes(SHORE));
  const plan = planSurface(3, SHORE), sun = new Vector3().setFromSphericalCoords(1, Math.PI / 2 - plan.sunElevation, plan.sunAzimuth);
  assert.ok(sun.distanceTo(new Vector3(...SHORE_SUN)) < 1e-3, 'always the one sun, low over the sea');
  const terrain = createTerrain(plan);
  assert.equal(terrain.heightAt(-700, 90), plan.shore.land(-700, 90));
  assert.equal(terrain.liquidAt(400, 0).kind, 'water');
  for (let seed = 0; seed < 40; seed++) {
    const space = planSector(seed, ROGUE_SPACE, { descent: true }), world = space.planets[space.descent], bare = planSector(seed, ROGUE_SPACE);
    assert.equal(world.type, SHORE);
    assert.deepEqual([bare.planets.length, bare.descent], [0, null]);
    assert.deepEqual(space.litter.ships, bare.litter.ships, 'the space is the same with a way down as without');
    const far = Math.hypot(...world.pos);
    assert.ok(Math.abs(world.radius / far - ROGUE_WORLD.wide) < 1e-9, 'as wide as its sky shows it');
    assert.ok(far - shellOf(world) <= space.arena - 200, 'its air within the arena');
    assert.ok(far - world.radius > space.arena + 200, 'its ground far out of it');
  }
});

/** A run with the rogues' space over their shore as its sector, as Tab+Home makes it. */
const rogueRun = (seed, more = {}) => restartSector(createRun(seed), { sectorSeed: seed, planet: true, rogue: true, boss: null, ...more });

test('the game’s own descent goes from the space down to the shore, and with a boss back up', () => {
  const run = rogueRun(11, { boss: 'dreadnought' }), space = createSim(sectorOptions(run));
  assert.equal(space.plan.environment, ROGUE_SPACE);
  assert.equal(space.stage, 'space');
  const down = foldLeg(run, space, 'surface'), shore = createSim(sectorOptions(down));
  assert.equal(shore.terrain.plan.biome, SHORE);
  assert.equal(shore.stage, 'surface');
  assert.ok(shore.greatPieces.length >= 9);
  const up = createSim(sectorOptions(foldLeg(down, shore, 'orbit')));
  assert.equal(up.plan.environment, ROGUE_SPACE);
  assert.equal(up.stage, 'orbit');
  const world = up.plan.planets[up.plan.descent], off = up.player.flight.position.distanceTo(new Vector3(...world.pos)) - shellOf(world);
  assert.ok(off > 0 && off < 100, `${off.toFixed(0)} over its air`);
});

test('until its own fights are built the usual targets stand on it, none in a hull or a hut', () => {
  let targets = 0;
  for (let seed = 0; seed < 12; seed++) {
    const run = rogueRun(seed, { sector: 8, leg: 'surface' }), sim = createSim(sectorOptions({ ...run, leg: 'surface' })), { shore } = sim.terrain.plan;
    assert.ok(sim.objective?.total > 0, `seed ${seed}: nothing to end it`);
    targets += sim.objective.total;
    assert.ok(sim.enemies.every((e) => e.side === 'rogue' || e.side === 'bloom'), 'the rogues’');
    for (const t of shore.things) if (!t.aboard) for (const p of sim.terrain.pads) assert.ok(Math.hypot(t.pos[0] - p.x, t.pos[2] - p.z) > p.radius, `seed ${seed}: a ${t.name} on a pad`);
    const all = [...solids(shore.hulls), ...solids(shore.things)];
    for (const e of sim.enemies.filter((o) => o.grounded)) for (const o of all) assert.ok(Math.hypot(e.flight.position.x - o.pos[0], e.flight.position.y - o.pos[1], e.flight.position.z - o.pos[2]) > o.radius, `seed ${seed}: a ${e.role} in something`);
    assert.deepEqual([sim.hazards, sim.landmark ?? null, sim.walker ?? null, sim.props.length], [null, null, null, 0]);
  }
  assert.ok(targets >= 12 * 4, `${targets}`);
});

test('every solid thing is one the drawing has, at its size', () => {
  const kinds = { ...LITTER, ...SHORE_KINDS };
  for (const s of shores) for (const o of [...s.hulls, ...s.things]) assert.ok(kinds[o.name], `no drawing of a ${o.name}`);
  for (const [name, balls] of Object.entries(STANDING)) { // every ball about what is drawn, and little drawn far outside them all
    const { draw, unit } = kinds[name], k = createKit(), at = new Vector3();
    draw(k);
    const { position } = k.finish({}).attributes, near = balls.map(() => Infinity), face = new Triangle(), centres = balls.map(([x, y, z]) => new Vector3(x, y, z).multiplyScalar(UNIT / unit));
    let out = 0;
    for (let i = 0; i < position.count; i += 3) {
      face.setFromAttributeAndIndices(position, i, i + 1, i + 2);
      centres.forEach((c, j) => { near[j] = Math.min(near[j], face.closestPointToPoint(c, at).distanceTo(c) * (unit / UNIT) - balls[j][3]); });
      if (face.a.y > 0) out = Math.max(out, Math.min(...centres.map((c, j) => face.a.distanceTo(c) * (unit / UNIT) - balls[j][3])));
    }
    assert.ok(Math.max(...near) < 0.35, `${name}: a ball ${Math.max(...near).toFixed(1)} off all that is drawn`);
    assert.ok(out < 4.2, `${name}: drawn ${out.toFixed(1)} outside its solids`);
  }
});
