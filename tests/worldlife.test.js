// The life of the alien, lava and city worlds (src/render/planetlife: cups, lavalake, overcity; a city's liners: cityliners): that cups stand on open ground, that fountains and the plated beast
// are in the lakes alone, that liners and airships fly through nothing, walked over the very things shown; that they are few; that Low has none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createProps } from '../src/gen/props.js';
import { GEYSER } from '../src/sim/hazards.js';
import { CORNERS, alive, allFreed, drawnAt, free, landed, places, readsLittle, ring, soundBody } from './lifekit.js';
import { CUPS } from '../src/render/planetlife/cups.js';
import { roomOf, worksOf } from '../src/gen/places/foundry.js';
import { planLava } from '../src/gen/places/lava.js';
import { createSim } from '../src/sim/world.js';
import { FOUNTAINS, PLATED, boiling } from '../src/render/planetlife/lavalake.js';
import { AIRSHIP, LINER, ROUNDS, along, lengthOf } from '../src/gen/citytraffic.js';
import { createCityLiners } from '../src/render/cityliners.js';
import { BANNERS } from '../src/render/planetlife/overcity.js';
import { airship, banner, cup, lavaBeast, liner } from '../src/render/planetlife/worldbodies.js';

const SEEDS = [1, 2, 3, 4, 5].map((n) => n * 7919), WORLDS = ['alien', 'lava', 'city'];
const each = (geometry, name = 'aAt') => { const a = geometry.attributes[name].array; return Array.from({ length: geometry.instanceCount }, (_, i) => [...a.slice(i * 4, i * 4 + 4)]); };
const cups = (a, x, z) => { a.fly(x, 300, z, 0, 0, 3); return each(a.drawn('cups').geometry); };

test('cups stand on open, gentle ground, off the targets\' and out of all that is solid, small and few', () => {
  let seen = 0;
  const up = new THREE.Vector3();
  for (const seed of SEEDS) {
    const sim = landed('alien', seed), a = alive(sim);
    for (const [x, z] of [[0, 0], [700, -500], [-800, 600]]) {
      const all = cups(a, x, z);
      assert.ok(all.length <= 320, `${seed}: ${all.length}`);
      seen += all.length;
      for (const [cx, y, cz, high] of all) {
        assert.ok(high >= CUPS.high[0] && high <= CUPS.high[1] && sim.terrain.normalAt(cx, cz, up).y >= CUPS.up);
        assert.ok(Math.abs(y - drawnAt(sim.terrain, cx, cz)) < 1e-3, `${seed}: ${y - drawnAt(sim.terrain, cx, cz)} over the ground as it is drawn`);
        free(sim, cx, cz, 1, y, y + high, `${seed}`);
        for (const p of sim.terrain.pads) assert.ok(Math.hypot(p.x - cx, p.z - cz) > p.radius + CUPS.off);
      }
    }
  }
  assert.ok(seen / 15 > 40 && seen / 15 < 240, `${seen / 15} at once`);
});

test('the cups know where you are and where you were some seconds ago, and forget it after a leap', () => {
  const a = alive(landed('alien', SEEDS[0]));
  a.fly(0, 200, 0, 80, 0, 6);
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <fog_vertex>', fragmentShader: 'void main() {\n#include <emissivemap_fragment>\n#include <fog_fragment>' };
  a.drawn('cups').material.onBeforeCompile(shader);
  const { uShip, uWent } = shader.uniforms, behind = uShip.value.x - uWent.value.x;
  assert.ok(behind > 80 && behind < 200, `${behind} behind`);
  a.fly(-1500, 200, 900);
  assert.ok(uWent.value.distanceTo(uShip.value) < 1);
});

const lakes = SEEDS.map((seed) => { const sim = landed('lava', seed), a = alive(sim); return { seed, sim, a, ...places(a, ['fountains']) }; });
/** How far out the furthest clot of a fountain comes down, and its size. */
const thrown = ({ wide }) => 2.5 + 1.25 * wide + 1.5;

test('a fountain is in a lake, all that it throws falls back into it, and it is off by itself', () => {
  let seen = 0;
  for (const { seed, sim, fountains } of lakes) for (const f of fountains) {
    const { terrain } = sim, { level } = terrain.plan.liquid, say = `${seed} ${f.x | 0},${f.z | 0}`;
    seen++;
    assert.equal(f.y, level);
    for (const r of [6, 13, 20, thrown(f)]) for (const [x, z] of ring(f.x, f.z, r, 20)) { assert.ok(drawnAt(terrain, x, z) < level, `${say}: ${r} out it is over dry land`); free(sim, x, z, 1, level, level + f.high, say); }
    for (const p of terrain.pads) assert.ok(Math.hypot(p.x - f.x, p.z - f.z) > p.radius + FOUNTAINS.off, `${say}: by a target`);
    for (const v of sim.hazards.vents) assert.ok(Math.hypot(v.x - f.x, v.z - f.z) > thrown(f) + GEYSER.radius + 20, `${say}: by a vent that burns`);
    assert.ok(f.high * 4 < GEYSER.height && thrown(f) * 2 > f.high, `${say}: broader than it is high, not a column`); // (half as high again as at first, as the owner asked)
    const cell = (v) => Math.floor(v / FOUNTAINS.apart);
    for (const b of f.bars) for (const k of ['x', 'z']) assert.ok(cell(b[k] - b.r) === cell(f[k]) && cell(b[k] + b.r) === cell(f[k]), `${say}: over the edge of its square`);
    let on = 0;
    for (let t = 0; t < 300; t += 0.1) if (boiling(f, t) < FOUNTAINS.lasts) on++;
    assert.ok(on / 3000 > 0.25 && on / 3000 < 0.6, `${on / 3000} of the time`);
  }
  assert.ok(seen > 12, `${seen} fountains`);
});

test('a fountain in a caldera’s lake keeps all that it throws clear of the foundry over it', () => {
  for (const seed of [1, 5, 12]) {
    const country = planLava(seed), room = roomOf(country.works), solid = worksOf(country)[0].spheres;
    const a = alive(createSim({ seed, sector: { number: 9, boss: 'dreadnought', hull: null, score: 0, slot: 0 }, environment: 'belt', surface: { biome: 'lava', country } }));
    const { fountains } = places(a, ['fountains'], [[room.x, room.z], ...ring(room.x, room.z, room.r, 8)]);
    assert.ok(fountains.some((f) => Math.hypot(f.x - room.x, f.z - room.z) < room.r), `seed ${seed}: none in the lake`);
    for (const f of fountains) for (const { pos: [x, y, z], radius } of solid) if (y - radius < f.y + f.high && y + radius > f.y) assert.ok(Math.hypot(x - f.x, z - f.z) > radius + thrown(f), `seed ${seed}: ${f.x | 0},${f.z | 0} throws at the foundry`);
  }
});

/** Laps round the planet, `each()` after every frame. */
const laps = (a, sim, n, step) => { for (let lap = 0; lap < n; lap++) { const t = lap * 0.9, d = 200 + lap * 60; a.fly(Math.cos(t) * d, sim.terrain.mean + 90, Math.sin(t) * d, -Math.sin(t) * 70, Math.cos(t) * 70, 12, 1 / 20, step); } };

test('the plated beast: under the lake where it comes and goes, all of it in the lake alone, never by a target, a fountain or a rock', () => {
  let came = 0;
  for (const { seed, sim, a, fountains } of lakes) {
    const { part } = a.drawn('lava beast').userData, { geometry } = a.drawn('lava beast').children[0], { terrain } = sim, { level } = terrain.plan.liquid, top = geometry.boundingBox.max.y;
    let last = null;
    laps(a, sim, 14, () => {
      const b = part.beast;
      if (b && b !== last) came++;
      last = b;
      if (!b) return;
      const [px, py, pz, long] = geometry.attributes.aAt.array, c = Math.cos(b.dir), s = Math.sin(b.dir), say = `${seed} ${px | 0},${pz | 0}`;
      if (b.share < 0.01) assert.ok(py + top * long < level, `${say}: seen to come or go`);
      for (const q of [-0.5, -0.25, 0, 0.25, 0.5]) for (const side of [-0.26, 0, 0.26]) { const x = px + c * q * long - s * side * long, z = pz + s * q * long + c * side * long; assert.ok(drawnAt(terrain, x, z) < level, `${say}: on dry land`); free(sim, x, z, 0, level - 2, level + 5, say); }
      for (const p of terrain.pads) assert.ok(Math.hypot(p.x - px, p.z - pz) > p.radius + PLATED.off / 2, `${say}: by a target`);
      for (const f of fountains) assert.ok(Math.hypot(f.x - px, f.z - pz) > thrown(f) + long / 2, `${say}: through a fountain`);
    });
  }
  assert.ok(came > 12, `it came ${came} times`);
});

test('the beast does not come up by a flying foe', () => {
  const sim = landed('lava', SEEDS[0]), a = alive(sim), { part } = a.drawn('lava beast').userData, met = () => { let n = 0, last = null; laps(a, sim, 10, () => { if (part.beast && part.beast !== last) n++; last = part.beast; }); return n; };
  assert.ok(met() > 0);
  sim.enemies.splice(0, 999, ...Array.from({ length: 169 }, (_, k) => ({ alive: true, grounded: false, hidden: false, flight: { position: new THREE.Vector3(((k % 13) - 6) * 280, 200, (Math.floor(k / 13) - 6) * 280) } })));
  a.fly(0, 5000, 0, 0, 0, 16, 1 / 20);
  assert.equal(met(), 0);
});

const cities = SEEDS.map((seed) => { const sim = landed('city', seed), a = alive(sim); a.fly(0, 400, 0, 0, 0, 40, 1 / 60); return { seed, sim, a, rounds: sim.traffic.plan.rounds }; });

test('a round is one smooth closed way, and its craft face along it', () => {
  for (const way of [1, -1]) {
    const round = { x: 100, z: -50, w: 320, d: 240, way }, long = lengthOf(round), p = {}, q = {};
    for (let s = 0; s < long; s += 3) { along(round, s, p); along(round, s + way * 0.5, q); const d = Math.hypot(q.x - p.x, q.z - p.z); assert.ok(Math.abs(d - 0.5) < 0.01, `${s}: ${d}`); assert.ok(((q.x - p.x) * p.fx + (q.z - p.z) * p.fz) / d > 0.99, `${s}`); }
    assert.ok(Math.hypot(along(round, 0, p).x - along(round, long - 1e-6, q).x, p.z - q.z) < 1e-3);
  }
});

test('liners and airships go through no tower, dome or target\'s ground, nor one another, all the way round', () => {
  let liners = 0, airships = 0;
  const at = {}, by = {}, hit = new THREE.Vector3(), far = new THREE.Vector3();
  for (const { seed, sim, rounds } of cities) {
    for (const r of rounds) {
      const size = r.kind === 'liners' ? LINER : AIRSHIP, say = `${seed} ${r.kind}`, long = lengthOf(r);
      if (r.kind === 'liners') liners++; else airships++;
      for (let s = 0; s < long; s += 5) {
        along(r, s, at);
        for (const n of [-size.long, 0, size.long]) {
          const x = at.x + at.fx * n, z = at.z + at.fz * n;
          for (const o of sim.obstacleGrid.queryBox(hit.set(x - 60, r.y - 60, z - 60), far.set(x + 60, r.y + 60, z + 60), [])) assert.ok(Math.hypot(o.pos.x - x, o.pos.y - r.y, o.pos.z - z) > o.radius + size.wide, `${say}: in a tower at ${x | 0},${z | 0}`);
          for (const d of sim.domes) assert.ok(Math.hypot(d.center.x - x, d.center.y - r.y, d.center.z - z) > d.radius, `${say}: in a dome`);
        }
        for (const p of sim.terrain.pads) assert.ok(Math.hypot(p.x - at.x, p.z - at.z) > p.radius + ROUNDS[r.kind].off, `${say}: over a target`);
        for (const o of rounds) if (o !== r && Math.abs(o.y - r.y) < 22) for (let q = 0; q < lengthOf(o); q += 10) { along(o, q, by); assert.ok(Math.hypot(by.x - at.x, by.z - at.z) > 28, `${say}: into another`); }
        assert.ok(r.y - size.down > sim.terrain.surfaceAt(at.x, at.z) + 20, `${say}: on the ground`);
      }
    }
  }
  assert.ok(liners >= 15 && airships >= 8, `${liners} liners and ${airships} airships in five cities`);
});

test('the liners and airships are all there from the start, on both qualities, go slowly and never come or go; one shot down noses over and comes apart in two', () => {
  const { sim } = cities[0], sun = new THREE.DirectionalLight(0xffffff, 1.7), seen = createCityLiners(sim, sun), at = () => seen.object.children.map((m) => (m.visible ? each(m.geometry) : []));
  seen.update(0, 0);
  let was = at();
  const n = was.map((l) => l.length);
  assert.ok(n[0] > 0 && n[0] <= ROUNDS.liners.of && n[1] <= ROUNDS.airships.of);
  for (let t = 0; t < 40; t += 0.1) { seen.update(t, t); const now = at(); now.forEach((list, k) => { assert.equal(list.length, n[k]); list.forEach((p, i) => assert.ok(Math.hypot(p[0] - was[k][i][0], p[2] - was[k][i][2]) < 1.4 || t === 0)); }); was = now; }
  const lost = sim.traffic.craft.find((c) => c.kind === 'liner');
  sim.traffic.blast(sim.traffic.whereIs(lost, sim.time, {}), 1, 1e4);
  const { from, lasts, halves } = lost.fall, counts = [from - 0.01, from + 0.1, from + lasts + 0.1, from + lasts + 30].map((t) => { seen.update(t, t); return at()[0].length; });
  assert.deepEqual(counts, [n[0], n[0], n[0] + 1, n[0] - 1]);
  assert.equal(halves.length, 2);
  seen.dispose();
});

test('banners fly on the roofs of what is lived in, over the streets', () => {
  let seen = 0;
  for (const { seed, sim, a } of cities) {
    const props = createProps(sim.terrain, seed, sim.clearings, sim.rails ?? undefined), all = each(a.drawn('banners').geometry), roofs = [];
    for (let i = -4; i < 4; i++) for (let j = -4; j < 4; j++) roofs.push(...props.chunk(i, j).filter((p) => p.big));
    assert.ok(all.length <= 90);
    seen += all.length;
    for (const [x, y, z, size] of all) {
      const p = roofs.find((o) => { const r = o.tiers?.at(-1)[0], q = Math.hypot(o.x - x, o.z - z); return r ? q < r && Math.abs(o.y + o.height - r + Math.sqrt(r * r - q * q) - y) < 0.01 : q < 0.01 && Math.abs(o.y + o.height - y) < 0.01; }); // (a round tower's roof is a cap)
      assert.ok(p && p.height >= BANNERS.over[0] && p.height <= BANNERS.over[1] && /tower|slab/.test(p.kind) && size <= BANNERS.size[1], `${seed}: ${x},${y},${z}`);
      if (p.tiers) assert.ok(Math.hypot(p.x - x, p.z - z) > 6, `${seed}: through the board in the middle of its roof`);
    }
  }
  assert.ok(seen / 5 > 8, `${seen / 5} at once`);
});

test('they are fewer than the trial\'s, and smaller (a fountain half as high again since): 3 fountains 80 high, 4 beasts 84 long, 12 liners up to 170 long, cups up to 24 high', () => {
  assert.ok(FOUNTAINS.near <= 2 && FOUNTAINS.high[1] <= 26 * 1.5 && PLATED.long[1] <= 30 && CUPS.high[1] <= 10);
  assert.ok(ROUNDS.liners.of + ROUNDS.airships.of < 12 && LINER.long * 2 < 65);
});

test('the same places from the same seed, whichever way you came', () => {
  const spots = (all) => all.map((p) => `${(p.x ?? p[0]).toFixed(2)},${(p.z ?? p[2]).toFixed(2)}`).sort();
  const [{ seed, fountains }] = lakes;
  const other = alive(landed('lava', seed)), found = places(other, ['fountains'], CORNERS.slice().reverse()).fountains;
  for (const f of fountains) { other.fly(f.x, 5000, f.z, 0, 0, 1); assert.ok(spots(other.shown('fountains')).includes(spots([f])[0])); } // (looked for over each: from afar the two nearest alone are shown)
  assert.ok(found.length >= fountains.length - 2);
  assert.deepEqual(spots(cups(alive(landed('alien', seed)), 200, 200)), spots(cups((() => { const a = alive(landed('alien', seed)); cups(a, -900, 900); return a; })(), 200, 200)));
});

test('the land is read a little a frame, and nothing is made or read on Low', () => { for (const biome of WORLDS) readsLittle(landed(biome, SEEDS[2]), 220); });

test('all it made is freed on leaving', () => { allFreed(lakes[4].a, 'lava'); allFreed(cities[4].a, 'city'); const a = alive(landed('alien', SEEDS[4])); cups(a, 0, 0); allFreed(a, 'alien'); });

test('every body is sound and in nobody\'s red or amber', () => { for (const [name, draw, size] of [['cup', cup, 8], ['lava beast', lavaBeast, 26], ['liner', liner, 1], ['airship', airship, 1], ['banner', banner, 1]]) soundBody(name, draw, size); });
