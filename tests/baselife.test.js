// The life of Cairn (src/render/base/life.js): what moves there goes where it can, whatever has been built, and costs a frame next to nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { inOneGo } from '../src/core/steps.js';
import { BASE_PLAN, CARTWAYS, DOME_REACH, LEVEL, SPOTS, STRIP, bare, offWay, topAt } from '../src/gen/baseplan.js';
import { createTerrain } from '../src/gen/terrain.js';
import { drawPiece, piecesOf } from '../src/render/base/build.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { createLife, gathering, landings, trips } from '../src/render/base/life.js';
import { createPlants } from '../src/render/base/plants.js';
import { createShade } from '../src/render/base/shade.js';

const plants = createPlants(createTerrain(BASE_PLAN));
const sites = new Map(); // a piece drawn once for all the states that share it
const done = new Map(); // …and each state once for all the tests
function stood(state) { if (!done.has(state)) done.set(state, standing(state)); return done.get(state); }
/** `state` as it stands: its triangles' points, piece by piece, and what moves over it. */
function standing(state) {
  const pieces = Object.entries(piecesOf(state)).map(([name, part]) => { const key = name + JSON.stringify(part); if (!sites.has(key)) { const { s, vines } = drawPiece(name, part, bare); s.join(vines); sites.set(key, Float32Array.from(s.pos)); } return [name, sites.get(key)]; });
  const shade = createShade();
  for (const [, p] of pieces) shade.add(p);
  const ways = trips(shade.top), m = inOneGo(gathering(state, shade.top, ways));
  m.finish();
  plants.terraces(shade.top, landings(ways));
  const trees = [], [near, , wild, , town] = plants.group.children, at = new THREE.Matrix4(), size = new THREE.Vector3(), foot = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const mesh of [near, wild, town]) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, at); at.decompose(foot, q, size); if (mesh !== wild || (Math.hypot(foot.x + 80, foot.z - 420) < 150)) trees.push([...foot.toArray(), size.x, size.y]); }
  return { pieces, m, trees, top: shade.top, ways };
}
const PEACE = Object.entries(BASE_STATES).filter(([, s]) => !s.fight);

test('nothing that moves goes through anything that stands, whatever has been built or broken', () => {
  const { floor, round } = Math, key = (x, y, z) => (floor(x) + 1024) * 4194304 + (floor(y) + 512) * 2048 + floor(z) + 1024, turn = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3();
  const all = [];
  for (const [name, state] of PEACE) {
    const { pieces, m, trees } = stood(state), taken = new Map(), columns = new Set(), gone = new Map();
    m.list.forEach((mover, row) => {
      if (gone.get(mover.way)?.has(mover.name)) return; // another of its look goes the same way
      gone.set(mover.way, (gone.get(mover.way) ?? new Set()).add(mover.name));
      const { pos } = m.shapes.get(mover.name).soup, points = [];
      for (let t = 0; t < pos.length; t += 9) for (const [a, b, c] of [[1, 0, 0], [0.5, 0.5, 0], [1 / 3, 1 / 3, 1 / 3]]) points.push([0, 1, 2].map((i) => 0.94 * (pos[t + i] * a + pos[t + 3 + i] * b + pos[t + 6 + i] * c)));
      const seen = new Set(), solid = points.filter((q) => { const k = key(q[0] * 2, q[1] * 2, q[2] * 2); return q[1] > 0.9 && !seen.has(k) && seen.add(k); });
      for (let i = 0; i < 400; i++) {
        const { yaw = 0, pitch = 0, roll = 0 } = mover.way(i / 400), at = m.at(row, (i / 400 - mover.phase) * mover.period);
        turn.set(pitch, yaw, roll);
        for (const q of solid) { p.fromArray(q).multiplyScalar(mover.size).applyEuler(turn); const [x, y, z] = [p.x + at[0], p.y + at[1], p.z + at[2]]; taken.set(key(x, y, z), mover.name); columns.add(floor(x / 8) * 4096 + floor(z / 8)); }
      }
    });
    const hit = new Map();
    for (const [piece, pos] of pieces) for (let t = 0; t < pos.length; t += 9) {
      const u = [0, 1, 2].map((i) => pos[t + 3 + i] - pos[t + i]), v = [0, 1, 2].map((i) => pos[t + 6 + i] - pos[t + i]), x0 = Math.min(pos[t], pos[t + 3], pos[t + 6]), x1 = Math.max(pos[t], pos[t + 3], pos[t + 6]), z0 = Math.min(pos[t + 2], pos[t + 5], pos[t + 8]), z1 = Math.max(pos[t + 2], pos[t + 5], pos[t + 8]);
      let near = false;
      for (let a = floor(x0 / 8); a <= floor(x1 / 8) && !near; a++) for (let b = floor(z0 / 8); b <= floor(z1 / 8) && !near; b++) near = columns.has(a * 4096 + b);
      if (!near) continue;
      const A = Math.ceil(Math.hypot(...u) / 0.8) + 1, B = Math.ceil(Math.hypot(...v) / 0.8) + 1;
      for (let i = 0; i <= A; i++) for (let j = 0; i / A + j / B <= 1 + 1e-9; j++) {
        const [x, y, z] = [0, 1, 2].map((k) => pos[t + k] + (u[k] * i) / A + (v[k] * j) / B), by = taken.get(key(x, y, z));
        if (by) { const w = `${by} in the ${piece} at ${round(x / 10) * 10}, ${round(y / 10) * 10}, ${round(z / 10) * 10}`; hit.set(w, (hit.get(w) ?? 0) + 1); }
      }
    }
    for (const [x, y, z, wide, tall] of trees) for (let a = -wide; a <= wide; a += 0.8) for (let b = -wide; b <= wide; b += 0.8) if (Math.hypot(a, b) < wide * 0.9) for (let h = Math.hypot(a, b) < 1 ? 0 : tall * 0.6; h < tall * 1.1; h += 0.8) {
      const by = taken.get(key(x + a, y + h, z + b));
      if (by) { const w = `${by} in a tree at ${round(x)}, ${round(y)}, ${round(z)}`; hit.set(w, (hit.get(w) ?? 0) + 1); }
    }
    all.push(...[...hit].map(([w, n]) => `${name}: ${w} (${n})`));
  }
  assert.deepEqual(all, []);
});

test('carts keep their distance for good, on the ground and off the edge', () => {
  const { m } = stood(BASE_STATES.full), carts = m.list.map((l, row) => [l, row]).filter(([l]) => l.name.startsWith('cart') && l.period > 100);
  assert.ok(carts.length >= 14, `${carts.length} carts`);
  const [a, b] = CARTWAYS.map((_, w) => carts.find(([l], i) => i === (w ? carts.length - 1 : 0))[0].period), all = 60 * 60; // an hour
  assert.notEqual(a, b);
  let least = Infinity, off = 0;
  for (let t = 0; t < all; t += 1.7) {
    const at = carts.map(([, row]) => m.at(row, t));
    for (let i = 0; i < at.length; i++) { off = Math.max(off, Math.abs(at[i][1] - topAt(at[i][0], at[i][2]))); for (let j = 0; j < i; j++) least = Math.min(least, Math.hypot(at[i][0] - at[j][0], at[i][2] - at[j][2])); }
  }
  assert.ok(least > 14, `two carts ${least.toFixed(1)} apart`);
  assert.ok(off < 0.8, `${off.toFixed(2)} off the ground`);
});

test('nothing that moves crosses the strip where ships run, nor the way in from the drop', () => {
  for (const [name, state] of PEACE) {
    const { m } = stood(state);
    m.list.forEach(({ name: what, period }, row) => {
      for (let i = 0; i < 500; i++) {
        const [x, y, z] = m.at(row, (i / 500) * period);
        assert.ok(!(x > 200 && Math.abs(z - STRIP.z) < 40), `${name}: ${what} at ${x.toFixed()}, ${y.toFixed()}, ${z.toFixed()}`);
      }
    });
  }
});

test('the air lanes keep clear of the shuttles, of each other and of the domes', () => {
  for (const name of ['start', 'full']) {
    const state = BASE_STATES[name], { m } = stood(state), rows = m.list.map((l, row) => [l, row]), one = (kind) => rows.find(([l]) => l.name.startsWith(kind));
    const line = ([l, row]) => Array.from({ length: 900 }, (_, i) => m.at(row, (i / 900) * l.period)), gap = (a, b) => Math.min(...a.map((p) => Math.min(...b.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])))));
    const lanes = [line(one('skiff')), line(one('ferry'))], hops = rows.filter(([l]) => l.name.startsWith('shuttle')).map(line);
    assert.ok(gap(...lanes) > 16, `${name}: the lanes ${gap(...lanes).toFixed(1)} apart`);
    for (const lane of lanes) {
      for (const h of hops) assert.ok(gap(lane, h) > 12, `${name}: a shuttle ${gap(lane, h).toFixed(1)} off a lane`);
      for (const { id, x, z } of SPOTS) if (state.spots[id]?.id === 'generator') for (const p of lane) assert.ok(Math.hypot(p[0] - x, p[1] - LEVEL, p[2] - z) > DOME_REACH + 6, `${name}: in the dome at ${p.map(Math.round)}`);
    }
  }
});

test('its places in the picture are the way it was given, to half a unit', () => {
  const { m } = stood(BASE_STATES.full);
  m.list.forEach((l, row) => { for (let i = 0; i < 700; i++) { const u = i / 700, p = m.at(row, (u - l.phase) * l.period), q = l.way(u).at; assert.ok(Math.hypot(...p.map((v, k) => v - q[k])) < 0.5, `${l.name} at ${u}: ${p} is not ${q}`); } });
});

test('the glows are drawn by night only; none in a fight, and on Low nothing is made till it is High', () => {
  const life = createLife(new THREE.Texture()), eye = { position: new THREE.Vector3(0, 300, 500) }, { top, ways } = stood(BASE_STATES.full), fog = new THREE.Color();
  const drawn = (state, quality, lamps) => { inOneGo(life.showing(state, [[0, 210, 0, 1, '#ffffff', 0]], top, ways, quality)); life.update(1, eye, quality, lamps, fog, 900); return life.object.visible ? life.object.children.filter((o) => o.visible).map((o) => o.name) : []; };
  const movers = life.object.children.find((o) => o.name === 'movers');
  assert.deepEqual(drawn(BASE_STATES.full, 'low', 0), []);
  assert.equal(movers.geometry.attributes.position, undefined, 'made on Low');
  const day = drawn(BASE_STATES.full, 'high', 0);
  assert.ok(day.includes('movers') && !day.includes('glows'), String(day));
  const { geometry } = movers;
  for (const [name, state] of PEACE) { const n = stood(state).m.list.reduce((sum, l) => sum + stood(state).m.shapes.get(l.name).swing.length / 3, 0); assert.ok(n < 16000, `${name}: ${n} triangles`); }
  const night = drawn(BASE_STATES.full, 'high', 1);
  assert.ok(night.includes('glows'), String(night));
  assert.equal(movers.geometry, geometry, 'made again though nothing changed');
  assert.deepEqual(drawn({ ...BASE_STATES.full, fight: true }, 'high', 1), []);
  drawn(BASE_STATES.broken, 'high', 0);
  assert.notEqual(movers.geometry, geometry, 'not made again though it was broken');
  life.rest();
});

test('no tree stands in the lift, its stage or the water, and no grass on the carts\' road', () => {
  const { pieces, trees } = stood(BASE_STATES.full), cliff = pieces.find(([name]) => name === 'cliff')[1], feet = new Set(), at = new THREE.Matrix4();
  for (let t = 0; t < cliff.length; t += 9) for (let i = 0; i <= 12; i++) for (let j = 0; i + j <= 12; j++) { const p = [0, 2].map((k) => cliff[t + k] + ((cliff[t + 3 + k] - cliff[t + k]) * i + (cliff[t + 6 + k] - cliff[t + k]) * j) / 12); feet.add(`${Math.round(p[0] / 2)},${Math.round(p[1] / 2)}`); }
  const inside = trees.filter(([x, , z]) => feet.has(`${Math.round(x / 2)},${Math.round(z / 2)}`));
  assert.deepEqual(inside, []);
  const grass = plants.group.children[3];
  let least = Infinity;
  for (let i = 0; i < grass.count; i++) { grass.getMatrixAt(i, at); for (const way of CARTWAYS) least = Math.min(least, offWay(way, at.elements[12], at.elements[14])); }
  assert.ok(least > 2, `a tuft ${least.toFixed(2)} off the middle of the road`);
});

test('fire carts come out to what is broken, and stay in when nothing is', () => {
  const fire = (state) => stood(state).m.list.filter((l) => l.name === 'fire cart').length;
  assert.ok(fire(BASE_STATES.broken) >= 1);
  assert.equal(fire(BASE_STATES.full), 0);
});
