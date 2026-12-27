// The life of the ocean (src/render/planetlife: shore, whales, seafolk, palms): that whales, boats, houses and palms are only where they could be, walked
// along the very things shown; that they are few, small and far from the targets; that the surf waits for its depths; and that Low has none of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSim } from '../src/sim/world.js';
import { checkModel } from '../scripts/studio/check.js';
import { createPlanetLife } from '../src/render/planetlife/index.js';
import { drawnGround } from '../src/render/planetlife/land.js';
import { PALMS } from '../src/render/planetlife/palms.js';
import { HOUSE, boat, house, palm, walk, whale } from '../src/render/planetlife/seabodies.js';
import { BOATS, VILLAGES, along, sailing } from '../src/render/planetlife/seafolk.js';
import { LOW } from '../src/render/planetlife/shore.js';
import { LEAP, REST, WHALES } from '../src/render/planetlife/whales.js';
import { createWater } from '../src/render/water.js';
import { kept } from './lifekit.js';

const SEEDS = [1, 2, 3, 4, 5, 6].map((n) => n * 7919), BODIES = { whale, boat, house, walk, palm };
const landed = (seed, biome = 'ocean') => createSim({ seed, environment: 'belt', surface: { biome }, sector: { number: 9, boss: 'dreadnought', hull: null, score: 0, slot: 0 } });
const ONE = new THREE.Color(1, 1, 1), HALF = new THREE.Color(0.5, 0.5, 0.5);

/** The life over `sim`'s sea; `fly(x, y, z, vx, vz, seconds, dt, each)` flies there on, `each()` after every frame. */
function alive(sim) {
  const root = new THREE.Group(), sun = new THREE.DirectionalLight(0xffffff, 1.7), water = createWater({ horizon: ONE, sunDir: new THREE.Vector3(0, 1, 0), sunColor: ONE });
  sun.position.set(600, 600, 200);
  const life = createPlanetLife(sim, root, { ground: [], sun, clouds: { lit: ONE, shade: HALF }, stones: null, props: null, cut: null, water });
  const ship = { position: new THREE.Vector3(), velocity: new THREE.Vector3() }, clock = { time: 0 };
  const fly = (x, y, z, vx = 0, vz = 0, seconds = 1 / 60, dt = 1 / 60, each = () => {}) => { ship.velocity.set(vx, 0, vz); for (let t = 0; t < seconds; t += dt) { ship.position.set(x + vx * t, y, z + vz * t); clock.time += dt; life.update(clock.time, ship, 'high'); each(); } };
  const part = (key) => life.parts.find((p) => p[key]);
  fly(0, 5000, 0);
  return { life, root, sun, water, ship, clock, fly, whales: part('groups'), folk: part('shown'), shore: part('points') };
}
/** Every village of `sim`'s sea, found by looking from all over it. */
function villages(a) {
  const all = new Set();
  for (const [x, z] of [[-1000, -1000], [1000, -1000], [-1000, 1000], [1000, 1000], [0, 0]]) a.fly(x, 5000, z, 0, 0, 25, 1 / 20, () => a.folk.shown.forEach((v) => v && all.add(v)));
  return [...all];
}
/** `sim` with a rock of `size` standing out of the sea at each of `at(x, z)`, the middle of every square of `apart`, as the game's own rocks stand in its grid. */
function strewn(sim, apart, size, at = (x, z) => [x, z]) {
  const real = sim.obstacleGrid.queryBox.bind(sim.obstacleGrid);
  sim.obstacleGrid.queryBox = (lo, hi, out) => {
    real(lo, hi, out);
    for (let i = Math.floor((lo.x - size) / apart) - 1; i * apart < hi.x + size + apart; i++) for (let j = Math.floor((lo.z - size) / apart) - 1; j * apart < hi.z + size + apart; j++) { const [x, z] = at((i + 0.5) * apart, (j + 0.5) * apart); if (x > lo.x - size && x < hi.x + size && z > lo.z - size && z < hi.z + size) out.push({ pos: new THREE.Vector3(x, 0, z), radius: size }); }
    return out;
  };
  return sim;
}
/** Fails if (x, z), `wide` round, is in what is solid between the heights `from` and `to`, or on a target's ground. */
function free(sim, x, z, wide, from, to, say) {
  for (const { pos, radius } of sim.obstacleGrid.queryBox(new THREE.Vector3(x - 60, -300, z - 60), new THREE.Vector3(x + 60, 400, z + 60), [])) if (pos.y - radius < to && pos.y + radius > from) assert.ok(Math.hypot(pos.x - x, pos.z - z) > radius + wide, `${say}: through what is solid`);
  for (const p of sim.terrain.pads) assert.ok(Math.hypot(p.x - x, p.z - z) > p.radius + wide, `${say}: on a target's ground`);
}

test('whales swim in deep water alone: never aground, through a rock, a target\'s ground, a house or a boat, however long they are watched', () => {
  let leaps = 0, rests = 0;
  for (const [seed, rocks] of [...SEEDS.map((s) => [s, false]), [SEEDS[0], true], [SEEDS[1], true]]) { // (their own few rocks, then a sea full of them)
    const sim = rocks ? strewn(landed(seed), 230, 12) : landed(seed), { terrain } = sim, { level } = terrain.plan.liquid, a = alive(sim), at = a.root.getObjectByName('whales').children[0].geometry.attributes, known = new Set();
    for (let lap = 0; lap < 24; lap++) {
      const t = lap * 0.7, x = Math.cos(t) * (300 + lap * 45), z = Math.sin(t) * (300 + lap * 45);
      a.fly(x, 60, z, -Math.sin(t) * 60, Math.cos(t) * 60, 8, 1 / 20, () => {
        for (const g of a.whales.groups) if (g && !known.has(g)) { known.add(g); if (g.leaps) leaps++; else rests++; }
        for (let k = 0; k < at.aAt.count; k++) {
          const [px, py, pz, long] = at.aAt.array.slice(k * 4, k * 4 + 4), [fx, fy, fz] = at.aWay.array.slice(k * 4, k * 4 + 3), l = Math.hypot(fx, fy, fz);
          if (!long) continue;
          for (const q of [-0.6, -0.3, 0, 0.3, 0.5]) for (const side of [-0.44, 0, 0.44]) { // nose to flukes, fin to fin, bent as its shader bends it
            const down = 0.5 * at.aHow.array[k * 4] * long * q * q * long, flat = Math.hypot(fx, fz) / l, wx = px + (fx / l) * q * long - fz * side * long + (fx / l) * (fy / l) * down / flat, wy = py + (fy / l) * q * long - down * flat, wz = pz + (fz / l) * q * long + fx * side * long + (fz / l) * (fy / l) * down / flat, say = `${seed} ${q}`;
            assert.ok(wy - 0.13 * long > terrain.heightAt(wx, wz), `${say}: aground`);
            free(sim, wx, wz, 0, wy - 3, wy + 3, say);
            for (const v of a.folk.shown) if (v) {
              for (const h of v.houses) assert.ok(Math.hypot(h.x - wx, h.z - wz) > 10, `${say}: in a house`);
              for (const r of v.rounds) assert.ok(Math.abs(Math.hypot(r.x - wx, r.z - wz) - r.r) > 6 || Math.hypot(r.x - wx, r.z - wz) < r.r, `${say}: in a boat's way`);
            }
          }
        }
      });
    }
    for (const g of known) for (const p of terrain.pads) assert.ok(Math.hypot(p.x - g.x, p.z - g.z) >= p.radius + WHALES.off, `${seed}: by a target`);
    assert.ok(level === 0 && known.size > 8, `${seed}: ${known.size} whales or groups in three minutes`);
  }
  assert.ok(leaps > 20 && rests > 20, `${leaps} leaps, ${rests} groups lying there`);
});

test('whales are few: one, or a group of three at most, every 8 to 12 seconds, two at once at most, and none where a foe flies', () => {
  const sim = landed(7919), a = alive(sim), came = [], known = new Set();
  for (const e of sim.enemies) e.alive = false;
  for (let lap = 0; lap < 30; lap++) a.fly(Math.cos(lap) * 700, 60, Math.sin(lap) * 700, 50, 0, 6, 1 / 30, () => {
    const now = a.whales.groups.filter(Boolean);
    assert.ok(now.length <= 2 && now.reduce((s, g) => s + g.whales.length, 0) <= 6);
    for (const g of now) if (!known.has(g)) { known.add(g); came.push(a.clock.time); assert.ok(g.whales.length <= (g.leaps ? 1 : 3) && g.whales.every((w) => w.long <= 27)); }
  });
  for (let i = 1; i < came.length; i++) assert.ok(came[i] - came[i - 1] >= WHALES.every[0] - 0.05, `${came[i] - came[i - 1]} apart`);
  assert.ok(came.length > 10 && came.length <= 180 / 8 + 1);
  const foe = sim.enemies[0], old = known.size;
  Object.assign(foe, { alive: true, grounded: false, hidden: false });
  a.fly(0, 60, 0, 1, 0, 40, 1 / 20, () => { foe.flight.position.copy(a.ship.position).add(new THREE.Vector3(100, 0, 220)); for (const g of a.whales.groups) if (g && !known.has(g)) { known.add(g); assert.ok(Math.hypot(g.x - foe.flight.position.x, g.z - foe.flight.position.z) >= 220); } });
  assert.ok(known.size > old, 'they still come farther off');
  foe.alive = false; // nor where a waterspout stands
  const [spout] = sim.hazards.spouts, before = known.size;
  a.fly(0, 60, 0, 1, 0, 60, 1 / 20, () => { for (const s of sim.hazards.spouts) Object.assign(s, { x: 150, z: -180 }); for (const g of a.whales.groups) if (g && !known.has(g)) { known.add(g); assert.ok(Math.hypot(g.x - spout.x, g.z - spout.z) >= 160); } });
  assert.ok(known.size > before);
  assert.ok(REST.room >= 9.5 + 0.44 * WHALES.long[1], 'the way looked along is as wide as a group, fin to fin');
  assert.ok(WHALES.long[1] <= 27 && LEAP.high[1] <= 11 && REST.of[1] <= 3);
});

test('a leaping whale comes from under the water and goes back under it, throwing it up twice, and nothing is left behind', () => {
  const sim = landed(7919), a = alive(sim), [mesh, foam] = a.root.getObjectByName('whales').children, tall = new Set();
  let g = null, top = -99, first = null, last = null;
  for (let k = 0; k < 400 && !(g && !a.whales.groups.includes(g)); k++) a.fly(Math.cos(k * 0.05) * 700, 60, Math.sin(k * 0.05) * 700, -Math.sin(k * 0.05) * 40, Math.cos(k * 0.05) * 40, 0.25, 1 / 60, () => {
    g ??= a.whales.groups.find((w) => w?.leaps) ?? null;
    if (!g || !a.whales.groups.includes(g)) return;
    const { y } = g.whales[0];
    first ??= y; last = y; top = Math.max(top, y);
    if (g.up) tall.add('up');
    if (g.down) tall.add('down');
  });
  assert.ok(g && first < -14 && last < -14 && top > 7, `${first} ${top} ${last}`);
  assert.deepEqual([...tall], ['up', 'down']);
  a.whales.groups.fill(null); // and with no more to come all of it goes
  a.fly(0, 5000, 0, 0, 0, 20, 1 / 20);
  assert.ok(!mesh.visible && !foam.visible);
});

test('villages stand over their own shallows: no house or walk on land, a steep, a rock or by a target, and no two in one another', () => {
  let met = 0, boats = 0, among = 0;
  for (const [seed, rocks] of [...SEEDS.map((s) => [s, false]), ...SEEDS.map((s) => [s, true])]) {
    const sim = rocks ? strewn(landed(seed), 95, 7) : landed(seed), { terrain } = sim, a = alive(sim), all = villages(a);
    if (!rocks) met += all.length;
    else among += all.length;
    for (const v of all) {
      assert.ok(v.houses.length >= VILLAGES.houses[0] && v.houses.length <= VILLAGES.houses[1] && v.walks.length === v.houses.length - 1);
      for (const p of terrain.pads) assert.ok(Math.hypot(p.x - v.x, p.z - v.z) >= p.radius + VILLAGES.off, `${seed}: by a target`);
      for (const h of v.houses) {
        const c = Math.cos(h.dir), s = Math.sin(h.dir), depths = [];
        for (const [x, z] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([p, q]) => [p * (HOUSE.wide + HOUSE.porch) * h.size, q * (HOUSE.long + HOUSE.porch) * h.size])) { const px = h.x + c * z - s * x, pz = h.z + s * z + c * x; depths.push(-terrain.heightAt(px, pz)); free(sim, px, pz, 0.5, 0, 14, `${seed} a house`); }
        assert.ok(Math.min(...depths) > 1, `${seed}: a house on land (${depths.map((d) => d.toFixed(1))})`);
        assert.ok(Math.max(...depths) < HOUSE.piles * h.size - 3.4 && Math.max(...depths) - Math.min(...depths) < 7, `${seed}: a house on a steep, or its piles short of the bed`);
        for (const o of v.houses) assert.ok(o === h || Math.hypot(o.x - h.x, o.z - h.z) > 12, `${seed}: a house in a house`);
      }
      for (const w of v.walks) for (let q = 0; q <= w.long; q += 1) { const x = w.x + Math.cos(w.dir) * q, z = w.z + Math.sin(w.dir) * q; assert.ok(terrain.heightAt(x, z) < 1, `${seed}: a walk into land`); free(sim, x, z, 1, 0, 6, `${seed} a walk`); }
      assert.ok(v.rounds.length <= BOATS.of);
      if (!rocks) boats += v.rounds.length;
      for (let t = 0; t < 400; t += 0.5) { // each boat, bow to stern and as wide as it is, all its way round
        const at = v.rounds.map((r) => sailing(r, t));
        at.forEach((b, i) => {
          for (const q of [-0.5, 0, 0.5]) for (const side of [-0.17, 0.17]) { const { long } = v.rounds[i], x = b.x + b.fx * q * long - b.fz * side * long, z = b.z + b.fz * q * long + b.fx * side * long; assert.ok(terrain.heightAt(x, z) < -2.5, `${seed}: a boat aground`); if (t % 5 === 0) free(sim, x, z, 0, -1, 12, `${seed} a boat`); for (const h of v.houses) assert.ok(Math.hypot(h.x - x, h.z - z) > 8, `${seed}: a boat in a house`); }
          for (const o of at) assert.ok(o === b || Math.hypot(o.x - b.x, o.z - b.z) > 12, `${seed}: a boat in a boat`);
        });
      }
    }
  }
  assert.ok(among > 0, 'some among rocks too');
  assert.ok(met >= SEEDS.length && met <= SEEDS.length * 5 && boats > met / 2, `${met} villages and ${boats} boats on ${SEEDS.length} oceans`);
});

test('whoever leaves is gone from what is drawn: a whale while another still swims, a village and its boats as another takes its place', () => {
  const sim = landed(39595), a = alive(sim), of = (name) => a.root.getObjectByName(name), at = (mesh) => mesh.geometry.attributes.aAt.array, shownOf = (mesh) => Array.from({ length: at(mesh).length / 4 }, (_, k) => at(mesh)[k * 4 + 3]).filter((s) => s > 0).length;
  const [whale3] = of('whales').children, check = () => assert.equal(shownOf(whale3), a.whales.groups.reduce((s, g) => s + (g?.whales.length ?? 0), 0));
  for (let k = 0; k < 40; k++) a.fly(Math.cos(k) * 600, 60, Math.sin(k) * 600, 50, 0, 5, 1 / 20, check);
  const all = villages(a), there = () => { const now = a.folk.shown.filter(Boolean), count = (key) => now.reduce((s, v) => s + v[key].length, 0), n = (name) => shownOf(of(name)); assert.deepEqual([n('houses'), n('walks'), n('boats')], [count('houses'), count('walks'), count('rounds')]); };
  assert.ok(all.length > 1);
  for (const v of [...all, ...all]) { a.fly(v.x + 120, 90, v.z, 0, 0, 2); there(); }
  const wakes = of('wakes').geometry.attributes.aWay.array;
  assert.equal(Array.from({ length: wakes.length / 4 }, (_, k) => wakes[k * 4 + 2]).filter((s) => s > 0).length, shownOf(of('boats')));
});

test('a boat is gone while a wreck lies in its round, and back once that is cleared', () => {
  const sim = landed(7919), a = alive(sim), v = villages(a).find((o) => o.rounds.length), [r] = v.rounds, real = sim.obstacleGrid.queryBox.bind(sim.obstacleGrid), boats = a.root.getObjectByName('boats').geometry.attributes.aAt.array, slot = () => a.folk.shown.indexOf(v) * BOATS.of;
  const near = (seconds) => a.fly(v.x + 150, 90, v.z, 0, 0, seconds);
  near(4);
  assert.ok(boats[slot() * 4 + 3] >= BOATS.long[0]);
  sim.obstacleGrid.queryBox = (lo, hi, out) => { real(lo, hi, out); out.push({ pos: new THREE.Vector3(r.x + r.r, 0, r.z), radius: 8 }); };
  near(5);
  assert.equal(boats[slot() * 4 + 3], 0);
  sim.obstacleGrid.queryBox = real;
  near(5);
  assert.ok(boats[slot() * 4 + 3] >= BOATS.long[0]);
});

test('the warm-up draws all of it: nothing is hidden after the first frame', () => {
  const { root } = alive(landed(7919));
  root.traverse((o) => assert.ok(o.visible, o.name));
});

test('a boat keeps to the round it was given, bow first', () => {
  const r = { x: 10, z: -20, r: 60, way: -1, speed: 6, from: 1 }, a = sailing(r, 3), b = sailing(r, 3.1);
  assert.ok(Math.abs(Math.hypot(a.x - 10, a.z + 20) - 60) < 1e-9 && ((b.x - a.x) * a.fx + (b.z - a.z) * a.fz) / 0.1 > 5.9);
  assert.equal(along(r, 8).length, 8);
});

test('palms stand on dry, gentle ground by the sea, clear of targets and rocks, and few', () => {
  let met = 0;
  for (const seed of SEEDS) {
    const sim = landed(seed), { terrain } = sim, a = alive(sim), mesh = a.root.getObjectByName('palms'), at = mesh.geometry.attributes.aAt.array, up = new THREE.Vector3();
    for (const [x, z] of [[0, 0], [900, -400], [-1200, 1100]]) {
      a.fly(x, 200, z, 0, 0, 2);
      const n = mesh.geometry.instanceCount;
      assert.ok(n < 250, `${n} palms`);
      for (let i = 0; i < n; i++) {
        const [px, py, pz, high] = at.slice(i * 4, i * 4 + 4);
        met++;
        assert.ok(py > PALMS.over[0] - 0.01 && Math.abs(py - drawnGround(terrain).at(px, pz)) < 0.01 && terrain.normalAt(px, pz, up).y > 0.8, `${seed}: a palm in the water or on a steep`);
        assert.ok(high >= PALMS.high[0] && high <= PALMS.high[1]);
        free(sim, px, pz, 0.4, py, py + high, `${seed} a palm`);
        for (const c of sim.clearings) assert.ok(Math.hypot(c.x - px, c.z - pz) > c.r, `${seed}: a palm on what is kept clear`);
      }
    }
  }
  assert.ok(met > 60, `${met}`);
});

test('the same villages and palms from the same seed', () => {
  const places = () => { const a = alive(landed(39595)), v = villages(a).map((h) => [h.x, h.z, h.houses, h.rounds]), { geometry } = a.root.getObjectByName('palms'); return [v, geometry.instanceCount, [...geometry.attributes.aAt.array.slice(0, 40)]]; };
  assert.deepEqual(places(), places());
});

test('your wake: over the sea, low and moving, nowhere else, and none left where you were taken from', () => {
  const sim = landed(7919), { terrain } = sim, a = alive(sim), { points } = a.shore, mesh = a.root.getObjectByName('your wake'), hard = () => Math.max(...points.map((p) => p.w));
  const spot = (wet) => { for (let k = 0; ; k++) { const x = Math.cos(k * 2.4) * 20 * Math.sqrt(k), z = Math.sin(k * 2.4) * 20 * Math.sqrt(k); if ([-150, -75, 0, 75, 150].every((d) => (wet ? terrain.heightAt(x + d, z) < -5 : terrain.heightAt(x + d / 6, z) > 3))) return [x, z]; } };
  const [x, z] = spot(true), [lx, lz] = spot(false);
  a.fly(x - 100, 12, z, 80, 0, 2);
  assert.ok(mesh.visible && hard() === 1);
  const { uPart } = mesh.material.uniforms, parts = [];
  a.fly(x - 100, 12, z, 80, 0, 1, 1 / 60, () => parts.push(uPart.value));
  assert.ok(Math.min(...parts) < 0.15 && Math.max(...parts) > 0.85 && parts.every((p) => p >= 0 && p <= 1), 'it ages with the time, not by the beat');
  a.fly(x + 60, 800, z, 80, 0, 4);
  assert.ok(!mesh.visible, 'high up');
  a.fly(x - 100, LOW - 10, z, 80, 0, 1);
  assert.ok(hard() > 0 && hard() < 1, 'fainter from higher');
  a.fly(lx, terrain.heightAt(lx, lz) + 5, lz, 1, 0, 0.1);
  assert.ok(!mesh.visible && points.every((p) => p.w === 0), 'none from where you were to where you were put');
});

test('the surf comes up once the sea\'s depth is known, read a little a frame; on Low there is none of it, nor of anything else', () => {
  const sim = landed(7919), { heightAt } = sim.terrain, root = new THREE.Group(), water = createWater({ horizon: ONE, sunDir: new THREE.Vector3(0, 1, 0), sunColor: ONE }), { uShore, uBed, uFine } = water.material.uniforms, ship = { position: new THREE.Vector3(200, 60, 100), velocity: new THREE.Vector3(70, 0, 0) };
  let reads = 0, most = 0;
  sim.terrain.heightAt = (x, z) => { reads++; return heightAt(x, z); };
  const life = createPlanetLife(sim, root, { ground: [], sun: new THREE.DirectionalLight(), clouds: { lit: ONE, shade: HALF }, stones: null, props: null, cut: null, water });
  for (let t = 0; t < 2; t += 0.1) { water.setQuality('low'); life.update(t, ship, 'low'); }
  assert.deepEqual([root.children.length, reads, uShore.value, uBed.value], [0, 0, 0, null]);
  const seen = [];
  for (let t = 2; t < 12; t += 1 / 60) { const from = reads; water.setQuality('high'); ship.position.x += 1; life.update(t, ship, 'high'); most = Math.max(most, reads - from); seen.push(uShore.value); }
  assert.ok(most < 2000, `${most} heights in a frame`); // (0.45 of a millionth of a second each)
  assert.equal(seen[60], 0);
  assert.equal(seen.at(-1), 1);
  assert.ok(seen.every((s, i) => i === 0 || (s >= seen[i - 1] && s - seen[i - 1] < 0.05)), 'it comes up by itself, not at once');
  const { data, width } = uBed.value.image;
  for (const [i, j] of [[150, 150], [40, 220], [260, 31]]) assert.ok(Math.abs(data[j * width + i] / 255 * 60 - 15 - Math.min(45, Math.max(-15, -heightAt(((i + 0.5) / 300 - 0.5) * 4400, ((j + 0.5) / 300 - 0.5) * 4400)))) < 0.3, 'each point is told its own depth');
  water.setQuality('low');
  const was = reads;
  life.update(12.1, ship, 'low');
  assert.ok(uShore.value === 0 && uFine.value === 0 && reads === was && root.children.every((o) => !o.visible));
  water.setQuality('high');
  assert.ok(uShore.value === 1 && uFine.value === 1);
});

test('only the ocean has it, not a planet with a river', () => {
  let rivers = 0;
  for (const biome of ['lava', 'rocky', 'desert', 'ice']) for (const seed of SEEDS) { const sim = landed(seed, biome), { liquid } = sim.terrain.plan, water = liquid?.kind === 'water' ? createWater({ horizon: ONE, sunDir: ONE, sunColor: ONE }) : null, root = new THREE.Group(), life = createPlanetLife(sim, root, { ground: [], sun: new THREE.DirectionalLight(), clouds: { lit: ONE, shade: HALF }, stones: null, props: null, cut: null, water }); if (water) rivers++; life.update(0, { position: new THREE.Vector3(), velocity: new THREE.Vector3() }, 'high'); assert.ok(!root.getObjectByName('whales') && !root.getObjectByName('palms') && !root.getObjectByName('your wake')); }
  assert.ok(rivers > 2, `${rivers} rivers`);
});

test('lamps shine more as the sun goes, and all it made is freed on leaving', () => {
  const a = alive(landed(39595)), left = new Set(), lamps = () => { const s = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader }; a.root.getObjectByName('houses').material.onBeforeCompile(s); return s.uniforms.uLamps.value; };
  const [v] = villages(a);
  a.fly(v.x + 100, 100, v.z, 0, 0, 1);
  const noon = lamps();
  a.sun.intensity = 0.2;
  a.fly(v.x + 100, 100, v.z);
  assert.ok(lamps() > noon * 1.8 && noon > 0.2);
  a.root.traverse((o) => { for (const thing of [o.geometry, o.material]) if (thing) { left.add(thing); thing.addEventListener('dispose', () => left.delete(thing)); } });
  assert.ok(left.size > 12);
  a.life.dispose();
  assert.deepEqual([[...left].filter((x) => !kept(x)).length, a.root.children.length], [0, 0]);
});

test('every body is sound, small, and in nobody\'s red or amber', () => {
  const hsl = {}, c = new THREE.Color();
  for (const [name, draw] of Object.entries(BODIES)) {
    const g = draw(), k = name === 'house' || name === 'walk' ? 2 : 20, plain = new THREE.BufferGeometry().setAttribute('position', g.attributes.position.clone()).setIndex([...g.index.array]).scale(k, k, k), found = checkModel({ name, draw: (kit) => kit.other(plain, 'body') }).findings;
    assert.deepEqual(found.filter((f) => !/no thickness/.test(f.what ?? f.text ?? JSON.stringify(f))), [], name);
    const a = g.attributes.color.array;
    for (let i = 0; i < a.length; i += 3) { c.setRGB(a[i], a[i + 1], a[i + 2]).getHSL(hsl, THREE.SRGBColorSpace); assert.ok(!((hsl.h < 0.14 || hsl.h > 0.94) && hsl.s > 0.62 && hsl.l > 0.32 && hsl.l < 0.9), `${name} ${c.getHexString()}`); } // (a white sail is no warning)
  }
});
