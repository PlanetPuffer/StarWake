// The forest world (gen/woods.js, gen/relicsforest.js, render/forest/, planetlife/timber.js): which runs have one, where its trees
// stand and where they never do, that none is ever seen to appear, and that what lives and works there has its ground.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FOREST_FROM, nextBiome, planSector } from '../src/gen/scene.js';
import { BIOMES, WILDS, createTerrain, planSurface } from '../src/gen/terrain.js';
import { BARE, BROAD, CROWN, FIR, GOLD, LAYERS, OLD, SQUARE, TALL, planWoods } from '../src/gen/woods.js';
import { createLitter } from '../src/render/litter.js';
import { createMist } from '../src/render/forest/mist.js';
import { NEEDLES, brushes, createNeedles } from '../src/render/forest/needles.js';
import { createWood, treeShape } from '../src/render/forest/wood.js';
import { roadCutting } from '../src/render/convoy.js';
import { radialFog } from '../src/render/fog.js';
import { drawnGround } from '../src/render/planetlife/land.js';
import { TIMBER, TIMBER_BODIES, loopOf, truckAt } from '../src/render/planetlife/timber.js';
import { createPlanetLife } from '../src/render/planetlife/index.js';
import { warSim } from './groundwarkit.js';
import { inOneGo } from '../src/core/steps.js';
import { controls } from './simkit.js';
import { surfaceSim } from './surfacekit.js';
import { alive, allFreed, drawnAt, free, landed, places, readsLittle, soundBody } from './lifekit.js';

const wooded = (seed, open = []) => { const terrain = createTerrain(planSurface(seed, 'forest')); return { terrain, woods: planWoods(terrain, seed, { open, ground: drawnGround(terrain).at }) }; };
const all = (woods, layer = 0, reach = 20) => { const out = []; for (let i = -reach; i < reach; i++) for (let j = -reach; j < reach; j++) woods.trees(layer, i, j, SQUARE, LAYERS[layer].tries, out); return out; };

test('a run has forests from sector 3, each in one of its own palettes, and its surface is the same one: which planets they are, gasgiant.test.js holds', () => {
  assert.ok(BIOMES.includes('forest') && !WILDS.includes('forest'), 'only ever a wild planet turned to one');
  let n = 0;
  for (let s = 1; s <= 200; s++) for (const sector of [2, 3, 9]) {
    const { planets, descent } = planSector(s * 104729, null, { descent: true, sector });
    planets.forEach((p, i) => { if (p.type === 'forest') assert.ok(i === descent && sector >= FOREST_FROM, `sector ${sector}, seed ${s}: planet ${i}`); });
    if (planets[descent].type !== 'forest') continue;
    n++;
    assert.deepEqual(planSurface(s, 'forest', planets[descent].ground).ground, planets[descent].colors);
  }
  assert.ok(n > 20, `${n} forests`);
  for (let s = 1; s <= 400; s++) for (const p of planSector(s * 104729, null, { sector: 9 }).planets) assert.notEqual(p.type, 'forest', 'a sector with no way down');
  assert.equal(nextBiome('alien', 9), 'forest');
  assert.equal(nextBiome('forest', 9), 'rocky');
});

test('a wood is the same however you come to it, and of three kinds and many sizes, with clearings in it', () => {
  for (const seed of [1, 5, 9]) {
    const { woods } = wooded(seed), trees = all(woods), kinds = [FIR, BROAD, BARE].map((k) => trees.filter((t) => t[4] === k));
    assert.deepEqual(trees, all(wooded(seed).woods));
    assert.ok(trees.length > 4000, `${trees.length} trees`);
    for (const k of [FIR, BROAD, BARE]) {
      assert.ok(kinds[k].length > trees.length * 0.03, `seed ${seed}: ${kinds.map((t) => t.length)}`);
      const high = kinds[k].map((t) => t[3]).sort((a, b) => a - b);
      assert.ok(high.at(-1) <= TALL[k][1] && high[Math.floor(high.length * 0.95)] > 1.5 * high[Math.floor(high.length * 0.05)], `kind ${k} is all of one size`);
    }
    let clear = 0, n = 0;
    for (let x = -1500; x <= 1500; x += 50) for (let z = -1500; z <= 1500; z += 50) { n++; if (woods.thick(x, z) < 0.05) clear++; }
    assert.ok(clear / n > 0.08 && clear / n < 0.5, `${clear} of ${n} clear`);
  }
});

test('it stands in stands: old ones tall and dark, young ones low and light, groves of gold, and glades in flower', () => {
  let glades = 0, golden = 0, clumped = 0, all_ = 0;
  for (const seed of [1, 5, 9]) {
    const { woods } = wooded(seed), trees = all(woods).filter((t) => t[4] !== BARE), firs = trees.filter((t) => t[4] === FIR), mean = (l) => l.reduce((n, t) => n + t[3], 0) / l.length;
    const old = firs.filter((t) => t[6] < OLD), young = firs.filter((t) => t[6] > 0.5 && t[6] < GOLD), gold = trees.filter((t) => t[6] >= GOLD);
    assert.ok(old.length > 0.05 * firs.length && young.length > 0.05 * firs.length, `seed ${seed}: ${old.length} old, ${young.length} young of ${firs.length}`);
    assert.ok(mean(old) > 1.4 * mean(young), `old ${mean(old).toFixed(1)} high, young ${mean(young).toFixed(1)}`);
    golden += gold.length; all_ += trees.length;
    for (const g of gold.filter((_, i) => i % 9 === 0)) { const round = trees.filter((t) => t !== g && Math.hypot(t[0] - g[0], t[2] - g[2]) < 45); clumped += round.length ? round.filter((t) => t[6] >= GOLD).length / round.length : 0; }
    for (let x = -1500; x <= 1500; x += 50) for (let z = -1500; z <= 1500; z += 50) if (woods.glade(x, z) > 0.5) { glades++; assert.ok(woods.thick(x, z) < 0.4, 'flowers under the trees'); }
  }
  assert.ok(golden > 0.02 * all_ && golden < 0.2 * all_, `${golden} golden of ${all_}`);
  assert.ok(clumped / (golden / 9) > 0.5, `a golden tree stands among golden ones: ${(clumped / (golden / 9)).toFixed(2)}`);
  assert.ok(glades > 100, `${glades}`);
});

test("its hills are broken into ledges a tree can stand on, and are no higher than they were", () => {
  for (const seed of [2, 7, 11]) {
    const terrain = createTerrain(planSurface(seed, 'forest')), up = new THREE.Vector3();
    let hill = 0, ledge = 0, wall = 0;
    for (let x = -1200; x < 1200; x += 17) for (let z = -1200; z < 1200; z += 17) {
      const y = terrain.heightAt(x, z);
      assert.ok(y < 262, `${y}`);
      if (y < terrain.mean + 20) continue;
      hill++;
      terrain.normalAt(x, z, up);
      if (up.y > 0.8) ledge++; else if (up.y < 0.62) wall++;
    }
    assert.ok(hill > 300 && ledge / hill > 0.2 && wall / hill > 0.2, `seed ${seed}: ${hill} on the hills, ${ledge} level, ${wall} wall`);
  }
});

test("no tree stands on a target's ground, in what is kept clear, in the water or on a wall", () => {
  for (const seed of [2, 3, 7]) {
    const sim = landed('forest', seed), { terrain } = sim, woods = planWoods(terrain, seed, { open: sim.clearings, ground: drawnGround(terrain).at }), level = terrain.plan.liquid?.level ?? -Infinity;
    const rings = [...terrain.pads.map((p) => ({ x: p.x, z: p.z, r: p.radius })), ...sim.clearings];
    assert.ok(terrain.pads.length > 2 && sim.landmark);
    for (const layer of [0, 1]) for (const [x, y, z, h, kind] of all(woods, layer, 26)) {
      assert.ok(Math.abs(y - drawnAt(terrain, x, z)) < 1e-9, 'its foot is not on the ground as it is drawn');
      assert.ok(y > level, 'in the water');
      for (const c of rings) assert.ok(Math.hypot(x - c.x, z - c.z) >= c.r + CROWN[kind] * h - 1e-9, `a crown over what is kept clear at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
  }
});

test('nothing that drives goes through a tree, on its road, to what it mends or in a battle: no hull meets a crown', () => {
  const wood = (sim) => { // its trees by squares of 40
    const woods = planWoods(sim.terrain, sim.seed, { open: sim.clearings, cut: sim.convoy ? roadCutting(sim.convoy.plan, sim.terrain) : null, ground: drawnGround(sim.terrain).at }), cells = new Map();
    for (const layer of [0, 1]) for (const t of all(woods, layer, 26)) { const key = `${Math.floor(t[0] / 40)},${Math.floor(t[2] / 40)}`; cells.set(key, [...(cells.get(key) ?? []), t]); }
    return (x, z, r) => [-1, 0, 1].some((i) => [-1, 0, 1].some((j) => (cells.get(`${Math.floor(x / 40) + i},${Math.floor(z / 40) + j}`) ?? []).some((t) => Math.hypot(t[0] - x, t[2] - z) < r + CROWN[t[4]] * t[3])));
  };
  const drove = {};
  /** `sim` for `seconds`, what stands near a rig hurt so that it has somewhere to go. */
  const watch = (sim, seconds) => {
    const near = wood(sim), was = new Map();
    sim.invincible = true;
    const rigs = sim.enemies.filter((e) => e.role === 'repairrig').map((e) => e.flight.position);
    for (const e of sim.enemies) if (e.grounded && e.role !== 'repairrig' && rigs.some((p) => p.distanceTo(e.flight.position) < 200)) e.dmg.hull = 0.5 * e.dmg.hullMax;
    for (let i = 0; i < 30 * seconds; i++) {
      sim.step(1 / 30, controls(sim));
      sim.drainEvents();
      if (i % 15) continue;
      const army = sim.groundFight?.armies.flatMap((a) => a.driven.list.map((v) => v.ship)) ?? [];
      for (const e of [...sim.enemies.filter((o) => o.alive && o.grounded), ...army]) {
        const { x, z } = e.flight.position, o = was.get(e), kind = army.includes(e) ? 'army' : e.role;
        if (o && Math.hypot(x - o.x, z - o.z) > 0.3) drove[kind] = (drove[kind] ?? 0) + 1;
        was.set(e, { x, z });
        assert.ok(!near(x, z, 0.8 * e.radius), `${kind} ${e.id} of ${sim.seed} in a tree at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      }
    }
  };
  for (const seed of [9, 13, 35]) watch(warSim({ seed, biome: 'forest', sector: 8 }), 40); // (whose vehicles go out to the strip's edge)
  for (const [what, seeds] of [['convoy', [5, 6]], ['repairrig', [2, 3, 8]]]) for (const seed of seeds) {
    const sim = surfaceSim({ biome: 'forest', number: 9, seed });
    assert.ok(what === 'convoy' ? sim.convoy : sim.enemies.some((e) => e.role === what), `no ${what} on ${seed}`);
    watch(sim, 30);
  }
  for (const kind of ['army', 'truck', 'repairrig']) assert.ok(drove[kind] > 10, `${kind}: ${drove[kind] ?? 0} looks at one that drives`);
});

test('a tree is of no size where it is planted and where it goes: none is seen to appear', () => {
  const { woods } = wooded(4), wood = createWood(woods, 'forest', 0), eye = { x: 0, y: 300, z: 0 }, a = wood.mesh.geometry.attributes.stands.data;
  wood.update(eye, 0, 'high', { limit: Infinity });
  const now = () => { const out = new Map(); for (let i = 0; i < wood.mesh.geometry.instanceCount; i++) { const o = i * a.stride; out.set(`${a.array[o]},${a.array[o + 2]}`, a.array[o + 7]); } return out; };
  const seen = (key, far) => { const [x, z] = key.split(',').map(Number); return Math.hypot(x - eye.x, z - eye.z) < far; };
  let was = now(), met = 0;
  assert.ok(was.size > 5000, `${was.size} trees`);
  for (let t = 1; t < 240; t++) { // four seconds at 400 a second, a ship at full Boost
    eye.x += 400 / 60; eye.z += 1;
    wood.update(eye, t / 60, 'high');
    if (t % 12) continue;
    const is = now();
    for (const [key, far] of is) if (!was.has(key)) { met++; assert.ok(!seen(key, far - 100), 'a tree appeared'); }
    for (const [key, far] of was) if (!is.has(key)) assert.ok(!seen(key, far), 'a tree went');
    was = is;
  }
  assert.ok(met > 100);
  wood.update(eye, 5, 'low');
  assert.equal(wood.mesh.geometry.instanceCount, wood.standing[0], 'Low draws the first layer alone');
  // It gives way to people as they are found.
  const at = { x: Math.round(eye.x) + 300, z: 0, r: 80 };
  for (let t = 0; t < 30; t++) wood.update(eye, 6 + t / 60, 'high', { settled: [at] });
  for (const key of now().keys()) { const [x, z] = key.split(',').map(Number); assert.ok(Math.hypot(x - at.x, z - at.z) >= at.r, 'a tree in the yard'); }
  wood.dispose();
});

test('no tree in sight is cut for a home found after you land: those near are known before the wood is planted', () => {
  for (const seed of [1, 3, 4, 8]) {
    const sim = landed('forest', seed), { terrain } = sim, woods = planWoods(terrain, seed, { open: sim.clearings, ground: drawnGround(terrain).at }), wood = createWood(woods, 'forest', 0), eye = { x: 0, y: terrain.mean + 60, z: 0 };
    const life = createPlanetLife(sim, new THREE.Group(), { ground: [], sun: new THREE.DirectionalLight(), clouds: { lit: new THREE.Color(), shade: new THREE.Color() }, stones: null, props: null, cut: null, wood });
    inOneGo(life.settle(0, 0));
    assert.ok(life.settled.length > 5);
    wood.update(eye, 0, 'high', { limit: Infinity, settled: life.settled });
    const a = wood.mesh.geometry.attributes.stands.data, ship = { position: new THREE.Vector3(), velocity: new THREE.Vector3(120, 0, 0) }, near = () => { const out = new Set(); for (let i = 0; i < wood.mesh.geometry.instanceCount; i++) { const o = i * a.stride; if (Math.hypot(a.array[o] - eye.x, a.array[o + 2] - eye.z) < 800) out.add(`${a.array[o]},${a.array[o + 2]}`); } return out; };
    let was = near();
    for (let t = 1 / 60, k = 1; t < 8; t += 1 / 60, k++) {
      eye.x = 120 * t; ship.position.set(eye.x, eye.y, 0);
      life.update(t, ship, 'high');
      wood.update(eye, t, 'high', { settled: life.settled });
      if (k % 6) continue;
      const is = near();
      for (const key of was) { const [x, z] = key.split(',').map(Number); assert.ok(is.has(key) || Math.hypot(x - eye.x, z - eye.z) > 780, `seed ${seed}: a tree ${Math.hypot(x - eye.x, z - eye.z).toFixed(0)} off went at ${t.toFixed(1)} s`); }
      was = is;
    }
    life.dispose(); wood.dispose();
  }
});

test('the drawn ground is worked out once as far out as trees stand, and what others read of it is not charged to a home', () => {
  const { terrain } = landed('forest', 4), ground = drawnGround(terrain), { reads } = ground;
  for (let k = 0; k < 2; k++) for (const [x, z] of [[3720, 0], [0, -3720], [-2700, 2700]]) ground.at(x + 3, z + 3);
  assert.ok(ground.reads - reads <= 12, `${ground.reads - reads} heights for 12 corners`);
  /** The frame each new home of a part comes in, once you are far from where you landed, its land counting `others` heights as read before. */
  const pace = (biome, part, others) => {
    const sim = landed(biome, 7919), root = new THREE.Group(), ship = { position: new THREE.Vector3(-1500, sim.terrain.mean + 90, 0), velocity: new THREE.Vector3(0, 0, 0) }, out = [];
    const life = createPlanetLife(sim, root, { ground: [], sun: new THREE.DirectionalLight(), clouds: { lit: new THREE.Color(), shade: new THREE.Color() }, stones: null, props: null, cut: null, wood: null });
    const met = new Set();
    for (let k = 0; k < 400; k++) {
      if (k > 0) drawnGround(sim.terrain).reads = others;
      life.update(k / 60, ship, 'high');
      for (const home of root.getObjectByName(part).userData.shown) if (home && !met.has(home)) { met.add(home); if (k > 0) out.push(k); }
      ship.position.x = 1500;
    }
    life.dispose();
    return out;
  };
  for (const [biome, part] of [['ice', 'geysers'], ['forest', 'timber']]) { const alone = pace(biome, part, 0); assert.ok(alone.length > 0, `${biome}: no ${part}`); assert.deepEqual(pace(biome, part, 1e6), alone, part); }
});

test('Low has the first layer alone: no needle flies from a tree that is not drawn', () => {
  const wood = createWood(wooded(4).woods, 'forest', 0), eye = { x: 0, y: 300, z: 0 }, count = () => { let n = 0; for (let x = -600; x <= 600; x += 192) for (let z = -600; z <= 600; z += 192) wood.near(x, z, () => { n++; }); return n; };
  wood.update(eye, 0, 'high', { limit: Infinity });
  const high = count(), tops = wood.tops(0, 0, 300);
  assert.ok(tops.length > 20 && tops.every((t, i) => i === 0 || t[3] >= tops[i - 1][3]) && tops.at(-1)[3] < 300);
  wood.update(eye, 1, 'low');
  assert.ok(count() < 0.6 * high, `${count()} of ${high}`);
  wood.update(eye, 2, 'high');
  assert.equal(count(), high);
  wood.dispose();
});

test('a tree is one shape of 41 triangles in three forms, each facing out', () => {
  const g = treeShape(), index = g.index.array, m = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Triangle();
  assert.equal(index.length / 3, 41);
  for (const form of ['position', 'broad']) for (let i = 0; i < index.length; i += 3) {
    t.setFromAttributeAndIndices(g.attributes[form], index[i], index[i + 1], index[i + 2]);
    t.getMidpoint(m).setY(0);
    assert.ok(t.getNormal(n).dot(m) > 0, `${form}: face ${i / 3} looks in`);
  }
});

test('flowers stand in its glades alone, and are cut where people live, not where a herd grazes', () => {
  const { terrain, woods } = wooded(5), litter = createLitter(terrain, 5, [], null, woods.glade), mesh = litter.group.children.at(-1), m = new THREE.Matrix4(), p = new THREE.Vector3();
  let at = null;
  for (let x = -900; x <= 900 && !at; x += 20) for (let z = -900; z <= 900 && !at; z += 20) if (woods.glade(x, z) > 0.95 && terrain.normalAt(x, z, p).y > 0.96 && !terrain.liquidAt(x, z)) at = { x, y: terrain.heightAt(x, z) + 10, z };
  const near = () => { let n = 0; for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m); if (Math.hypot(p.x - at.x, p.z - at.z) < 30) n++; assert.ok(woods.glade(p.x, p.z) > 0, 'a flower out of its glade'); } return n; };
  litter.update(at, Infinity);
  const were = near();
  assert.ok(were > 10, `${were} flowers in a glade`);
  litter.update(at, Infinity, [{ x: at.x, z: at.z, r: 70, glade: 58 }]);
  assert.equal(near(), were, 'a herd grazes among them');
  litter.update(at, Infinity, [{ x: at.x, z: at.z, r: 70, glade: 58 }, { x: at.x, z: at.z, r: 60 }]);
  assert.equal(near(), 0, 'flowers in the yard');
  litter.dispose();
});

test('its sun is never high, and every other planet has the sun it had', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const up = (biome) => (planSurface(seed, biome).sunElevation * 180) / Math.PI;
    assert.ok(up('forest') >= 18 && up('forest') <= 32);
    assert.ok(Math.abs((up('rocky') - 25) / 35 - (up('forest') - 18) / 14) < 1e-9);
  }
});

test('the mist has a place in what wears it, and needles fly only from a crown your ship is in', () => {
  const mist = createMist(createTerrain(planSurface(3, 'forest')), new THREE.Vector3(0, 1, 0), new THREE.Color(1, 1, 1), new THREE.Color(1, 1, 1));
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
  mist.wear(radialFog(new THREE.MeshLambertMaterial())).onBeforeCompile(shader);
  assert.ok(shader.uniforms.uMist);
  assert.ok(brushes(3, 12, 0, 0, 0, 0, 30, FIR) && !brushes(3, 60, 0, 0, 0, 0, 30, FIR) && !brushes(30, 12, 0, 0, 0, 0, 30, FIR) && !brushes(0, 12, 0, 0, 0, 0, 30, BARE));
  const needles = createNeedles(new THREE.Color(1, 1, 1)), ship = { position: new THREE.Vector3(0, 12, 0), velocity: new THREE.Vector3(60, 0, 0) }, { array } = needles.points.geometry.attributes.at;
  const flown = () => Array.from({ length: NEEDLES }, (_, i) => array[i * 4 + 3]).filter((t) => t >= 0).length;
  for (let t = 0; t < 1; t += 1 / 60) needles.update(1 / 60, t, ship, () => {});
  assert.equal(flown(), 0);
  for (let t = 1; t < 2; t += 1 / 60) needles.update(1 / 60, t, ship, (x, z, visit) => visit(0, 0, 0, 30, FIR));
  assert.ok(flown() > 40 && flown() <= NEEDLES && needles.points.visible, `${flown()}`);
  const { tint } = needles.points.geometry.attributes, greenest = () => Math.max(...Array.from({ length: NEEDLES }, (_, i) => tint.array[3 * i + 1] - tint.array[3 * i]));
  assert.ok(greenest() > 0);
  for (let t = 2; t < 8; t += 1 / 60) needles.update(1 / 60, t, ship, (x, z, visit) => visit(0, 0, 0, 30, FIR, GOLD + 0.1));
  assert.ok(greenest() < 0, 'a golden crown lets green needles fly');
  needles.update(1 / 60, 19, ship, () => {});
  assert.ok(!needles.points.visible, 'nothing is drawn once they are down');
  needles.dispose();
});

test('a truck goes out empty, loads, and brings its logs home, never leaping', () => {
  const loop = loopOf({ x: 10, z: -20, way: 0.7, long: 160, lanes: TIMBER.lanes }), dt = 0.05;
  let last = null, out = 0, home = 0;
  for (let t = 0; t < 120; t += dt) {
    const { u, laden } = truckAt(t, loop.whole), [x, z] = loop.at(u);
    if (last) assert.ok(Math.hypot(x - last[0], z - last[1]) < TIMBER.speed * 1.4 * dt, `it leapt at ${t.toFixed(1)}`);
    if (u > 0.02 && u < 0.48) { out++; assert.ok(!laden, 'laden on its way out'); }
    if (u > 0.52 && u < 0.98) { home++; assert.ok(laden, 'home with nothing'); }
    last = [x, z];
  }
  assert.ok(out > 100 && home > 100);
});

test('a saw yard, its road and its tower stand on dry open ground, off every target; its birds and herds have theirs, and a frame reads little', () => {
  let yards = 0;
  for (const seed of [1, 5, 9]) {
    const sim = landed('forest', seed), { terrain } = sim, a = alive(sim), level = terrain.plan.liquid?.level ?? -Infinity;
    for (const yard of places(a, ['timber']).timber) {
      yards++;
      for (let i = 0; i < 40; i++) {
        const [x, z] = yard.loop.at(i / 40), y = drawnAt(terrain, x, z), say = `seed ${seed}: the road`;
        assert.ok(y > level + 1, `${say} is wet`);
        free(sim, x, z, 3, y, y + 5, say);
      }
      for (const [what, p, tall] of [['the shed', yard.shed, 12], ...yard.stacks.map((s) => ['a stack', s, 5]), ...(yard.tower ? [['the tower', yard.tower, 60]] : [])]) { assert.ok(Math.abs(p.y - drawnAt(terrain, p.x, p.z)) < 0.01); free(sim, p.x, p.z, 4, p.y, p.y + tall, `seed ${seed}: ${what}`); }
      assert.ok(a.life.settled.some((s) => Math.hypot(s.x - yard.shed.x, s.z - yard.shed.z) < s.r), 'the wood is told to keep off it');
    }
    allFreed(a, `seed ${seed}`);
  }
  assert.ok(yards >= 3, `${yards} yards on three planets`);
  readsLittle(landed('forest', 5), 200);
});

test('what its people build is sound, and in nobody\'s red', () => { for (const [name, draw] of Object.entries(TIMBER_BODIES)) soundBody(`timber ${name}`, draw, 1); });
