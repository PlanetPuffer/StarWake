// The life of Cairn (src/render/base/life.js): what moves there goes where it can, whatever has been built, and costs a frame next to nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { inOneGo } from '../src/core/steps.js';
import { BASE_PLAN, CARTWAYS, DOME_REACH, LEVEL, SPOTS, STRIP, bare, offWay, topAt } from '../src/gen/baseplan.js';
import { createTerrain } from '../src/gen/terrain.js';
import { drawPiece, piecesOf } from '../src/render/base/build.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { createLife, gathering } from '../src/render/base/life.js';
import { createPlants } from '../src/render/base/plants.js';
import { createShade } from '../src/render/base/shade.js';
import { BEAT, ROUND } from '../src/render/base/timetable.js';
import { FLIGHTS, landings } from '../src/render/base/traffic.js';

const land = createTerrain(BASE_PLAN), plants = createPlants(land);
const sites = new Map(); // a piece drawn once for all the states that share it
const done = new Map(); // …and each state once for all the tests
function stood(state) { if (!done.has(state)) done.set(state, standing(state)); return done.get(state); }
/** `state` as it stands: its triangles' points, piece by piece, and what moves over it. */
function standing(state) {
  const pieces = Object.entries(piecesOf(state)).map(([name, part]) => { const key = name + JSON.stringify(part); if (!sites.has(key)) { const { s, vines } = drawPiece(name, part, bare); s.join(vines); sites.set(key, Float32Array.from(s.pos)); } return [name, sites.get(key)]; });
  const shade = createShade();
  for (const [, p] of pieces) shade.add(p);
  const m = inOneGo(gathering(state, shade.top));
  m.finish();
  plants.terraces(shade.top, landings(state, shade.top));
  const trees = [], [near, , wild, , town] = plants.group.children, at = new THREE.Matrix4(), size = new THREE.Vector3(), foot = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const mesh of [near, wild, town]) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, at); at.decompose(foot, q, size); if (mesh !== wild || (Math.hypot(foot.x + 80, foot.z - 420) < 150)) trees.push([...foot.toArray(), size.x, size.y]); }
  return { pieces, m, trees, top: shade.top };
}
/** Those of `m` that go by the timetable, `kind` of them: { what, at(k), here(k), goes(k) } at `k` keys into the round, at any share of one. */
const flying = (m, kind = () => true) => m.list.flatMap(({ name, rows, way }, n) => (rows === 4 && kind(name) ? [{ what: name, at: (k) => m.at(n, k * BEAT), here: (k) => way((Math.floor(k) % ROUND) / ROUND).size > 0, goes: (k) => apart(way((Math.floor(k) % ROUND) / ROUND).at, way(((Math.floor(k) + 1) % ROUND) / ROUND).at) > 0.01 }] : []));
const inAir = (name) => !/^(cart|load)/.test(name), apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
/** Whether it is on its way at `k`, not standing and not gone. */
const aloft = ({ here, goes }, k) => here(k) && goes(k);
const domesOn = (...ids) => ({ ...BASE_STATES.full, spots: { ...Object.fromEntries(Object.entries(BASE_STATES.full.spots).filter(([, s]) => s.id !== 'generator')), ...Object.fromEntries(ids.map((id) => [id, { id: 'generator', level: 1 }])) } });
/** Bases at peace, and `full` with its domes on other spots, which cover other places to land. */
const PEACE = [...Object.entries(BASE_STATES).filter(([, s]) => !s.fight), ...[['i1', 'i2'], ['i3'], ['i4', 'i7'], ['i5', 'i6'], ['i6', 'i8']].map((ids) => [`domes on ${ids}`, domesOn(...ids)])];

test('nothing that moves goes through anything that stands, whatever has been built or broken', () => {
  const { floor, round } = Math, key = (x, y, z) => (floor(x) + 1024) * 4194304 + (floor(y) + 512) * 2048 + floor(z) + 1024, turn = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3();
  const all = [];
  for (const [name, state] of PEACE) {
    const { pieces, m, trees, top } = stood(state), taken = new Map(), columns = new Set();
    m.list.forEach((mover, row) => {
      const { pos } = m.shapes.get(mover.name).soup, points = [];
      for (let t = 0; t < pos.length; t += 9) for (const [a, b, c] of [[1, 0, 0], [0.5, 0.5, 0], [1 / 3, 1 / 3, 1 / 3]]) points.push([0, 1, 2].map((i) => 0.94 * (pos[t + i] * a + pos[t + 3 + i] * b + pos[t + 6 + i] * c)));
      const seen = new Set(), solid = points.filter((q) => { const k = key(q[0] * 2, q[1] * 2, q[2] * 2); return q[1] > 0.9 && !seen.has(k) && seen.add(k); });
      const all = mover.rows === 4 ? ROUND * 4 : 400, before = new Set(); // (a craft's round holds each of its ways several times over: once will do)
      for (let i = 0; i < all; i++) {
        const { at: place, yaw = 0, pitch = 0, roll = 0, size = 1 } = mover.way(mover.rows === 4 ? Math.floor(i / 4) / ROUND : i / all), at = m.at(row, (i / all - mover.phase) * mover.period);
        if (mover.rows === 4) { const id = `${place}${yaw}${i % 4}`; if (!size || before.has(id) || at[1] - 45 > Math.max(LEVEL, top(at[0], at[2]))) continue; before.add(id); }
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

test('all of it flies and drives, no two ever near each other', () => {
  for (const [name, state] of PEACE) {
    const { m } = stood(state), air = flying(m, inAir), carts = flying(m, (n) => n.startsWith('cart'));
    assert.equal(air.length, FLIGHTS.reduce((n, f) => n + (f.pair ? 2 : 1), 0), `${name}: some craft found no room`);
    assert.equal(carts.length, 10, `${name}: ${carts.length} carts`);
    for (const [list, least, still] of [[air, 15, 15], [carts, 14, 5.8]]) for (let k = 0; k < ROUND; k += 0.25) {
      const at = list.map((c) => c.at(k)), goes = list.map((c) => aloft(c, k));
      for (let i = 0; i < list.length; i++) if (list[i].here(k)) for (let j = 0; j < i; j++) if (list[j].here(k)) { const d = apart(at[i], at[j]); assert.ok(d > (goes[i] && goes[j] ? least : still), `${name}: ${list[i].what} and ${list[j].what} ${d.toFixed(1)} apart at ${k * BEAT} s, ${at[i].map(Math.round)}`); }
    }
  }
});

test('it is no pattern: over its whole round, near thirteen minutes, no row at even gaps that lasts, none that goes round the tower, and between 8 and 20 on their way', () => {
  for (const name of ['start', 'full']) {
    const air = flying(stood(BASE_STATES[name]).m, inAir);
    let before = new Set(); // the rows of the look before: four that fall in line for a moment as they cross are not one
    for (let t = 0; t < ROUND * BEAT; t += 3) {
      const k = t / BEAT, goes = air.filter((c) => aloft(c, k)), at = goes.map((c) => c.at(k)), rows = new Set();
      assert.ok(at.length >= 8 && at.length <= 20, `${name}: ${at.length} in the air at ${t} s`);
      for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) {
        const long = apart(at[i], at[j]), way = at[j].map((v, a) => (v - at[i][a]) / long), along = [];
        at.forEach((p, n) => { const d = p.map((v, a) => v - at[i][a]), s = d[0] * way[0] + d[1] * way[1] + d[2] * way[2]; if (Math.hypot(...d.map((v, a) => v - s * way[a])) < 60) along.push([s, air.indexOf(goes[n])]); });
        along.sort((a, b) => a[0] - b[0]);
        for (let n = 0; n + 3 < along.length; n++) {
          const four = along.slice(n, n + 4), gaps = [1, 2, 3].map((g) => four[g][0] - four[g - 1][0]);
          if (Math.max(...gaps) < 1.25 * Math.min(...gaps)) rows.add(String(four.map(([, id]) => id).sort((a, b) => a - b)));
        }
      }
      for (const row of rows) assert.ok(!before.has(row), `${name}: a row at ${t} s of ${row.split(',').map((n) => `${air[n].what} at ${air[n].at(k).map(Math.round)}`).join('; ')}`);
      before = rows;
    }
    for (const c of flying(stood(BASE_STATES[name]).m, (n) => !n.startsWith('cart'))) {
      let turned = 0, low = 0, high = 0, last = null;
      for (let k = 0; k <= ROUND; k++) {
        if (!c.here(k)) { turned = low = high = 0; last = null; continue; }
        const [x, , z] = c.at(k), a = Math.atan2(z, x);
        if (last !== null) turned += Math.atan2(Math.sin(a - last), Math.cos(a - last));
        last = a; low = Math.min(low, turned); high = Math.max(high, turned);
        assert.ok(high - low < 2 * Math.PI * 0.95, `${name}: ${c.what} goes round the tower by ${Math.round(k * BEAT)} s`);
      }
    }
  }
});

test('every craft comes down on the ground or a roof, never under it, and a cart stays on its road', () => {
  const { m, top } = stood(BASE_STATES.full), under = (x, z) => Math.max(land.heightAt(x, z), Math.hypot(x, z) < 380 || (z < 170 && Math.hypot(x, z) < 600) ? topAt(x, z) : -99, top(x, z));
  let pairs = 2; // of the skiffs, the two that only pass over
  for (const c of flying(m)) {
    let down = 0;
    for (let k = 0; k < ROUND; k += 0.5) {
      if (!c.here(k)) continue;
      const [x, y, z] = c.at(k), over = y - under(x, z);
      if (!c.what.startsWith('cart')) assert.ok(over > -0.8, `${c.what} ${over.toFixed(1)} under what is there at ${x.toFixed()}, ${y.toFixed()}, ${z.toFixed()}`);
      else assert.ok(Math.abs(y - topAt(x, z)) < 0.8, `${c.what} ${(y - topAt(x, z)).toFixed(2)} off the ground`);
      if (!aloft(c, k)) down++;
    }
    assert.ok(c.what === 'cutter' || c.what === 'plane' || (c.what === 'skiff 1' && pairs-- > 0) || down > 100, `${c.what} never rests`);
  }
});

test('a hauler has its crate under it or leaves it standing where it set it down', () => {
  for (const [name, state] of PEACE) {
    const { list } = stood(state).m, rows = list.map((l, n) => [l, n]).filter(([l]) => l.name === 'hauler');
    assert.equal(rows.length, 2);
    for (const [hauler, n] of rows) {
      let carried = 0, left = 0;
      for (let k = 0; k < ROUND; k++) {
        const [h, h2, c, c2] = [hauler, hauler, list[n + 1], list[n + 1]].map(({ way }, i) => way(((k + (i % 2)) % ROUND) / ROUND)), goes = apart(c.at, c2.at) > 0;
        if (goes) { carried++; assert.ok(apart(h.at, c.at) < 0.01 && apart(h2.at, c2.at) < 0.01, `${name}: a crate goes by itself at key ${k}`); } else if (apart(h.at, h2.at) > 0) left++;
        if (apart(h.at, c.at) < 6) assert.ok(Math.abs(Math.sin(h.yaw - c.yaw)) < 0.1 || h.at[1] - c.at[1] > 5, `${name}: a hauler across its crate at key ${k}`);
      }
      assert.ok(carried > 100, `${name}: ${carried} keys with a crate, ${left} without`);
    }
  }
});

test('nothing that moves crosses the strip where ships run, nor the way in from the drop', () => {
  for (const [name, state] of PEACE) {
    const { m } = stood(state);
    m.list.forEach(({ name: what, period, rows }, row) => {
      for (let i = 0; i < 512 * rows; i++) {
        const [x, y, z] = m.at(row, (i / (512 * rows)) * period);
        assert.ok(!(x > 200 && Math.abs(z - STRIP.z) < 40), `${name}: ${what} at ${x.toFixed()}, ${y.toFixed()}, ${z.toFixed()}`);
      }
    });
  }
});

test('no craft turns on the spot in the air', () => {
  for (const [name, state] of PEACE) for (const c of flying(stood(state).m, inAir)) for (let k = 0; k < ROUND; k++) {
    const [p, q, r] = [0, 1, 2].map((n) => c.at(k + n)), a = [q[0] - p[0], q[2] - p[2]], b = [r[0] - q[0], r[2] - q[2]];
    if (![0, 1, 2, 3].every((n) => c.here(k + n)) || Math.min(Math.hypot(...a), Math.hypot(...b)) < 6) continue; // it stands, goes straight up or is gone
    const turn = Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));
    assert.ok(turn < 1.2, `${name}: ${c.what} turns ${turn.toFixed(2)} at ${q.map(Math.round)}`);
  }
});

test('no craft flies through a dome', () => {
  for (const [name, state] of PEACE) for (const c of flying(stood(state).m, inAir)) for (let k = 0; k < ROUND; k += 0.5) {
    const p = c.at(k);
    for (const { id, x, z } of SPOTS) if (state.spots[id]?.id === 'generator' && c.here(k)) assert.ok(Math.hypot(p[0] - x, p[1] - LEVEL, p[2] - z) > DOME_REACH + 3, `${name}: ${c.what} in the dome at ${p.map(Math.round)}`);
  }
});

test('its places in the picture are the way it was given, to half a unit', () => {
  const { m } = stood(BASE_STATES.full);
  m.list.forEach((l, row) => { const all = l.rows === 4 ? ROUND : 700; for (let i = 0; i < all; i++) { const u = i / all, p = m.at(row, (u - l.phase) * l.period), q = l.way(u).at; assert.ok(Math.hypot(...p.map((v, k) => v - q[k])) < 0.5, `${l.name} at ${u}: ${p} is not ${q}`); } });
});

test('the glows are drawn by night only; none in a fight, and on Low nothing is made till it is High', () => {
  const life = createLife(new THREE.Texture()), eye = { position: new THREE.Vector3(0, 300, 500) }, { top } = stood(BASE_STATES.full), fog = { color: new THREE.Color(), near: 700, far: 2150 };
  const drawn = (state, quality, lamps) => { inOneGo(life.showing(state, [[0, 210, 0, 1, '#ffffff', 0]], top, quality)); life.update(1, eye, quality, lamps, fog, 900); return life.object.visible ? life.object.children.filter((o) => o.visible).map((o) => o.name) : []; };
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
