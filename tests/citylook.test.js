// How a city looks (docs/superpowers/specs/2026-12-07-city-look-design.md §3, §4, §8): its small detail under its
// caps, its triangles within twice what they were, and its palettes, which the sim never reads and none of whose
// colours is near the red of a target's beacon.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync, readdirSync } from 'node:fs';
import { CAPS, detailOf } from '../src/render/citydetail.js';
import { LOOKS, cityLook } from '../src/render/palettes.js';
import { buildingsGeometry } from '../src/render/buildings.js';
import { createCity } from '../src/gen/city.js';
import { fieldChunks } from '../src/gen/props.js';
import { SURFACE, createTerrain, planSurface } from '../src/gen/terrain.js';

/** Main's buildings triangles a city, the mean over seeds 1–5, start cleared (measured at ea5f5ce). */
const BEFORE = 222077;
const cities = [1, 2, 3, 4, 5].map((seed) => {
  const city = createCity(createTerrain(planSurface(seed, 'city')), seed, [{ x: 0, z: 0, r: 150 }]);
  return { chunks: fieldChunks(SURFACE.half).map(([i, j]) => city.chunk(i, j)) };
});
const buildings = cities.flatMap((c) => c.chunks.flat());

test('small detail stays small: masts thin and short, vents low, signs thin and narrow; no building carries more than a little', () => {
  const seen = new Set();
  for (const p of buildings) {
    for (const d of detailOf(p, LOOKS[0])) {
      seen.add(d.kind);
      const [w, h, depth] = d.size;
      if (d.kind === 'mast') assert.ok(w <= CAPS.mast.thick && depth <= CAPS.mast.thick && h <= CAPS.mast.high, `a mast ${d.size}`);
      if (d.kind === 'vent') assert.ok(h <= CAPS.vent.high, `a vent ${d.size}`);
      if (d.kind === 'sign') assert.ok(depth <= CAPS.sign.thick && w <= CAPS.sign.wide, `a sign ${d.size}`);
      if (d.kind === 'sign') assert.ok(p.hood === 'downtown' || p.hood === 'residential', `a sign in the ${p.hood}`);
      if (d.kind === 'post') assert.ok(w <= CAPS.mast.thick, `a pipe's post ${d.size}`);
    }
    assert.deepEqual(detailOf(p, LOOKS[0]), detailOf(p, LOOKS[0]), 'the same building, the same detail');
  }
  for (const kind of ['mast', 'vent', 'sign', 'post', 'housing', 'pad light', 'wing']) assert.ok(seen.has(kind), `no ${kind} anywhere`);
});

test("a city's buildings stay within twice the triangles they had", () => {
  const counts = cities.map(({ chunks }) => chunks.reduce((n, list) => {
    const geo = buildingsGeometry(list);
    if (!geo) return n;
    const count = geo.attributes.position.count / 3;
    geo.dispose();
    return n + count;
  }, 0));
  const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
  assert.ok(mean <= 2 * BEFORE, `${mean.toFixed(0)} triangles a city, ${(mean / BEFORE).toFixed(2)}× what it was`);
});

test("no palette colour is near the beacon's red, and each palette gives everything a city wears", () => {
  const beacon = new THREE.Color(0xff5547).getHSL({});
  const colours = (v) => (typeof v === 'number' && v > 1 ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(colours) : []);
  assert.equal(LOOKS.length, 5);
  for (const look of LOOKS) {
    for (const hex of colours({ clad: look.clad, roof: look.roof, glass: look.glass, window: look.window, accents: look.accents, sky: look.sky })) {
      const c = new THREE.Color(hex), { h, s } = c.getHSL({});
      const apart = Math.min(Math.abs(h - beacon.h), 1 - Math.abs(h - beacon.h)) * 360;
      assert.ok(apart > 25 || s <= 0.5, `${look.name}: 0x${hex.toString(16)} is ${apart.toFixed(0)}° from the beacon's red at saturation ${s.toFixed(2)}`);
    }
    for (const hood of ['downtown', 'residential', 'industrial', 'spaceport']) {
      assert.ok(look.clad[hood].length >= 2, `${look.name}: ${hood} walls`);
      assert.ok(look.lit[hood] <= 0.3, `${look.name}: ${hood} lit windows ${look.lit[hood]}`);
    }
  }
});

test("a city's palette comes from its seed, every one of the five from some seed, and the sim reads none of it", () => {
  assert.equal(cityLook(9), cityLook(9));
  assert.deepEqual([...new Set(Array.from({ length: 60 }, (_, i) => cityLook(i)))].sort(), [0, 1, 2, 3, 4]);
  for (const dir of ['sim', 'gen']) {
    const at = new URL(`../src/${dir}/`, import.meta.url);
    for (const file of readdirSync(at, { recursive: true }).filter((f) => f.endsWith('.js'))) {
      assert.ok(!/from '[^']*render\/(palettes|citydetail)\.js'/.test(readFileSync(new URL(file, at), 'utf8')), `src/${dir}/${file} reads the city's look`);
    }
  }
});

test('a palette recolours the city and leaves its shape as it is', () => {
  const list = cities[0].chunks.find((c) => c.length > 4);
  const a = buildingsGeometry(list, { look: LOOKS[0], detail: false }), b = buildingsGeometry(list, { look: LOOKS[1], detail: false });
  assert.deepEqual(a.attributes.position.array, b.attributes.position.array);
  assert.notDeepEqual(a.attributes.color.array, b.attributes.color.array);
});

test('the facades differ: each neighbourhood draws several kinds, a curtain wall downtown alone', () => {
  const kinds = new Map();
  for (const p of buildings.filter((q) => q.shape === 'block' || q.shape === 'tower')) {
    if (['tank', 'smokestack', 'pier', 'control tower', 'hangar', 'shed', 'station'].includes(p.kind)) continue;
    const geo = buildingsGeometry([p], { detail: false }), [bay, , , kind] = geo.attributes.facade.array;
    geo.dispose();
    if (bay > 0) kinds.set(p.hood, (kinds.get(p.hood) ?? new Set()).add(kind));
  }
  assert.ok(kinds.get('downtown').size >= 4 && kinds.get('residential').size >= 3, [...kinds].map(([h, k]) => `${h}: ${[...k]}`).join('; '));
  assert.ok(!kinds.get('residential').has(1), 'a curtain wall among the homes');
});

test("every tower's and block's trim stays as solid as it looks, and a district's stand has none", () => {
  const trimmed = (p) => buildingsGeometry([p], { detail: false }).attributes.position;
  const v = new THREE.Vector3();
  for (const p of buildings.filter((q) => q.shape === 'tower')) {
    const pos = trimmed(p);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      if (v.y < p.y) continue;
      const out = Math.min(...p.spheres.map((s) => Math.hypot(v.x - s.pos[0], v.y - s.pos[1], v.z - s.pos[2]) - s.radius));
      assert.ok(out <= 1, `a ${p.kind} ${p.height.toFixed(0)} tall drawn ${out.toFixed(2)} outside its spheres`);
    }
  }
  const tower = buildings.find((q) => q.kind === 'tower' && q.height > 100);
  assert.ok(trimmed({ ...tower, hood: undefined }).count < trimmed(tower).count);
});
