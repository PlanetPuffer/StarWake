// The life of Cairn (src/render/base/life.js): what moves there goes where it can, whatever has been built, and costs a frame next to nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { inOneGo } from '../src/core/steps.js';
import { BASE_PLAN, CARTWAYS, DOME_REACH, FILL, LEVEL, LOTS, OUTPOSTS, PADS, PLATES, POST_FLOOR, SPOTS, STRIP, STRIP_DECK, WAYS_BY_GARAGE, bare, brink, grownBy, offWay, plateSize, topAt } from '../src/gen/baseplan.js';
import { laneFor } from '../src/sim/basevehicles.js';
import { levelStands } from '../src/sim/base.js';
import { createTerrain } from '../src/gen/terrain.js';
import { drawPiece, piecesOf } from '../src/render/base/build.js';
import { createParked } from '../src/render/base/parked.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { createLife, gathering } from '../src/render/base/life.js';
import { COVER, cover, sirensOn } from '../src/render/base/cover.js';
import { ROCKETS, ROUND as FEAST_ROUND, bursts, rockets } from '../src/render/base/lights.js';
import { BEAMS, SHUT, STIR, createMood, moodOf } from '../src/render/base/mood.js';
import { KEYS, createMovers } from '../src/render/base/movers.js';
import { WINDOWS } from '../src/render/base/skin.js';
import { createPlants } from '../src/render/base/plants.js';
import { createShade } from '../src/render/base/shade.js';
import { portAt, portPlan } from '../src/gen/baseport.js';
import { BEAT, ROUND } from '../src/render/base/timetable.js';
import { errands, landings, timetable } from '../src/render/base/traffic.js';

const land = createTerrain(BASE_PLAN), plants = createPlants(land);
const sites = new Map(); // a piece drawn once for all the states that share it
const done = new Map(); // …and each state once for all the tests
function stood(state) { if (!done.has(state)) done.set(state, standing(state)); return done.get(state); }
/** `state` as it stands: its triangles' points, piece by piece, and what moves over it. */
function standing(state) {
  const pieces = Object.entries(piecesOf(state)).map(([name, part]) => { const key = name + JSON.stringify(part); if (!sites.has(key)) { const { s, vines } = drawPiece(name, part, bare); s.join(vines); sites.set(key, Float32Array.from(s.pos)); } return [name, sites.get(key)]; });
  const shade = createShade();
  const ships = inOneGo(createParked(state)).meshes.map(({ geometry }) => ['ships at their berths', geometry.toNonIndexed().attributes.position.array]);
  for (const [, p] of pieces) shade.add(p);
  const sky = inOneGo(timetable(state, shade.top)), m = inOneGo(gathering(state, shade.top));
  m.finish();
  plants.terraces(shade.top, landings(state, shade.top));
  plants.round({});
  plants.round(state.posts, 'l10' in state.lots);
  const trees = [], [near, , wild, , town] = plants.group.children, at = new THREE.Matrix4(), size = new THREE.Vector3(), foot = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const mesh of [near, wild, town]) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, at); at.decompose(foot, q, size); if (mesh !== wild || (Math.hypot(foot.x + 80, foot.z - 420) < 150)) trees.push([...foot.toArray(), size.x, size.y]); }
  return { pieces: [...pieces.filter(([name]) => name !== 'cranes'), ...ships], m, sky, // (the port's cranes stand only while nothing moves)
    trees, top: shade.top };
}
/** Those of `m` that go by the timetable, `kind` of them: { what, at(k), here(k), goes(k) } at `k` keys into the round, at any share of one. */
const flying = (m, kind = () => true) => m.list.flatMap(({ name, rows, way }, n) => (rows === 4 && kind(name) ? [{ what: name, at: (k) => m.at(n, k * BEAT), here: (k) => way((Math.floor(k) % ROUND) / ROUND).size > 0, goes: (k) => apart(way((Math.floor(k) % ROUND) / ROUND).at, way(((Math.floor(k) + 1) % ROUND) / ROUND).at) > 0.01 }] : []));
const LOAD = /^(freight|ammunition|parts|people)$/, inAir = (name) => !/^cart/.test(name) && !LOAD.test(name), apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
/** Whether it is on its way at `k`, not standing and not gone. */
const aloft = ({ here, goes }, k) => here(k) && goes(k);
const domesOn = (...ids) => ({ ...BASE_STATES.full, spots: { ...Object.fromEntries(Object.entries(BASE_STATES.full.spots).filter(([, s]) => s.id !== 'generator')), ...Object.fromEntries(ids.map((id) => [id, { id: 'generator', level: 1 }])) } });
/** `full` with all its places taken by `kinds` in turn, its Hangar (on l5) broken, and the ship `mends` of them mended. */
const parkedBy = (kinds, mends) => ({ ...BASE_STATES.full, ships: BASE_STATES.full.ships.map((s, i) => ({ ...s, ship: kinds[i % kinds.length], level: 3, ...(i === mends && { broken: true, mending: true }) })), lots: { ...BASE_STATES.full.lots, l5: { ...BASE_STATES.full.lots.l5, broken: true } } });
/** Bases at peace, and `full` with its domes on other spots, which cover other places to land. */
const PEACE = [...Object.entries(BASE_STATES).filter(([, s]) => !s.fight), ...[['i1', 'i2'], ['i3'], ['i4', 'i7'], ['i5', 'i6'], ['i6', 'i8']].map((ids) => [`domes on ${ids}`, domesOn(...ids)]),
  ['long and broad ships', parkedBy(['mattock', 'switchblade', 'ironclad'])], ['one mended by the crew', parkedBy(['switchblade', 'ironclad', 'mattock'], 5)]];

test('nothing that moves goes through anything that stands, whatever has been built or broken', () => {
  const { floor, round } = Math, key = (x, y, z) => (floor(x) + 1024) * 4194304 + (floor(y) + 512) * 2048 + floor(z) + 1024, turn = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3();
  const all = [];
  for (const [name, state] of PEACE) {
    const { pieces, m, trees, top } = stood(state), taken = new Map(), columns = new Set();
    m.list.forEach((mover, row) => {
      const { pos } = m.shapes.get(mover.name).soup, points = [];
      for (let t = 0; t < pos.length; t += 9) for (const [a, b, c] of [[1, 0, 0], [0.5, 0.5, 0], [1 / 3, 1 / 3, 1 / 3]]) points.push([0, 1, 2].map((i) => 0.94 * (pos[t + i] * a + pos[t + 3 + i] * b + pos[t + 6 + i] * c)));
      const seen = new Set(), foot = Math.min(...points.map((q) => q[1])), solid = points.filter((q) => { const k = key(q[0] * 2, q[1] * 2, q[2] * 2); return q[1] > Math.max(0, foot) + 0.9 && !seen.has(k) && seen.add(k); });
      const all = mover.rows === 4 ? ROUND * 4 : 400, before = new Set(); // (a craft's round holds each of its ways several times over: once will do)
      for (let i = 0; i < all; i++) {
        const { at: place, yaw = 0, pitch = 0, roll = 0, size = 1 } = mover.way(mover.rows === 4 ? Math.floor(i / 4) / ROUND : i / all), at = m.at(row, (i / all - mover.phase) * mover.period);
        if (mover.rows === 4) { const id = `${place}${yaw}${i % 4}`; if (!size || mover.way(Math.floor(i / 4) / ROUND).stowed || before.has(id) || at[1] - 45 > Math.max(LEVEL, top(at[0], at[2]))) continue; before.add(id); }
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
    const { m, top } = stood(state), air = flying(m, inAir), carts = flying(m, (n) => n.startsWith('cart'));
    assert.equal(air.length, errands(state, top).reduce((n, f) => n + (f.pair ? 2 : 1), 0), `${name}: some craft found no room`);
    assert.ok(carts.length >= (state === BASE_STATES.start ? 5 : 8) && carts.length <= 10, `${name}: ${carts.length} carts`);
    for (const [list, least, still] of [[air, 15, 15], [carts, 14, 5.8]]) for (let k = 0; k < ROUND; k += 0.25) {
      const at = list.map((c) => c.at(k)), goes = list.map((c) => aloft(c, k));
      for (let i = 0; i < list.length; i++) if (list[i].here(k)) for (let j = 0; j < i; j++) if (list[j].here(k)) { const d = apart(at[i], at[j]); assert.ok(d > (goes[i] && goes[j] ? least : still), `${name}: ${list[i].what} and ${list[j].what} ${d.toFixed(1)} apart at ${k * BEAT} s, ${at[i].map(Math.round)}`); }
    }
  }
});

test('it is no pattern: over its whole round, near thirteen minutes, no row at even gaps that lasts, none that goes round the tower, and between 2 and 16 on their way', () => {
  for (const name of ['start', 'full']) {
    const air = flying(stood(BASE_STATES[name]).m, inAir);
    let before = new Set(); // the rows of the look before: four that fall in line for a moment as they cross are not one
    for (let t = 0; t < ROUND * BEAT; t += 3) {
      const k = t / BEAT, goes = air.filter((c) => aloft(c, k)), at = goes.map((c) => c.at(k)), rows = new Set();
      assert.ok(at.length >= 2 && at.length <= 16, `${name}: ${at.length} in the air at ${t} s`);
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
  for (const c of flying(m)) {
    let down = 0;
    for (let k = 0; k < ROUND; k += 0.5) {
      if (!c.here(k) || LOAD.test(c.what)) continue;
      const [x, y, z] = c.at(k), over = y - (Math.abs(z - STRIP.z) < 4 && y < STRIP_DECK + 7 ? STRIP_DECK : under(x, z)); // (on the strip it rolls under a bridge)
      if (!c.what.startsWith('cart')) assert.ok(over > -0.8, `${c.what} ${over.toFixed(1)} under what is there at ${x.toFixed()}, ${y.toFixed()}, ${z.toFixed()}`);
      else assert.ok(Math.abs(y - topAt(x, z)) < 0.8, `${c.what} ${(y - topAt(x, z)).toFixed(2)} off the ground`);
      if (!aloft(c, k)) down++;
    }
    assert.ok(LOAD.test(c.what) || down > 60, `${c.what} never rests`);
  }
});

test('what a craft brings goes with it to where it is for and stays there: it leaves without', () => {
  for (const [name, state] of PEACE) {
    const { m: { list }, top } = stood(state), rows = list.map((l, n) => [l, n]).filter(([l]) => LOAD.test(l.name) && l.name !== 'people');
    assert.equal(rows.length, errands(state, top).filter((f) => f.load && f.load !== 'people').length);
    for (const [load, n] of rows) {
      const craft = list[n - 1], [with_, without] = [new Set(), new Set()];
      let carried = 0, empty = 0;
      for (let k = 0; k < ROUND; k++) {
        const [h, h2, c, c2] = [craft, craft, load, load].map(({ way }, i) => way(((k + (i % 2)) % ROUND) / ROUND));
        if (!h.size || !h2.size || apart(h.at, h2.at) < 0.01) continue;
        if (c.size && apart(h.at, c.at) < 0.01 && apart(h2.at, c2.at) < 0.01) { carried++; with_.add(k); } else { empty++; without.add(k); assert.ok(!c.size || c.stowed || apart(c.at, c2.at) < 1.5 || apart(h.at, h2.at) < 1.5, `${name}: ${load.name} goes by itself at key ${k}`); }
      }
      assert.ok(carried > 30 && empty > 30, `${name}: ${carried} keys with ${load.name}, ${empty} without`);
    }
  }
});

/** The ground, or what stands on it, that whoever walks at (x, y, z) has under them: off the plateau, an outpost's own; on the strip its deck. */
function underfoot(top, x, y, z) {
  if (Math.abs(z - STRIP.z) < STRIP.half + 1 && y < STRIP_DECK + 2) return STRIP_DECK;
  const post = OUTPOSTS.find((o) => Math.hypot(x - o.x, z - o.z) < 62);
  return post ? post.top + POST_FLOOR : Math.max(topAt(x, z), top(x, z));
}
/** Whether what `by` names stands in `state`, or is being mended, and (x, z) is right by it. */
function servedAt(by, x, z, state, reach) {
  if (/^post/.test(by)) return OUTPOSTS.some(({ id, x: p, z: q }) => by === `post${id}` && levelStands(state.posts?.[id]) > 0 && Math.hypot(x - p, z - q) < 62);
  const near = (p, r) => Math.hypot(x - p.x, z - p.z) < r + reach, thing = state.lots[by] ?? state.spots[by], whole = thing && (!thing.broken || thing.mending);
  if (by === 'tower') return !state.tower.hurt && Math.hypot(x, z) < 100;
  if (by === 'town') return Math.hypot(x, z) < 156;
  if (by === 'port') return Boolean(state.port) && portPlan(state.port.level, state.port.broken).berths.some(({ at }) => { const [a, , b] = portAt(at); return Math.hypot(x - a, z - b) < 1; });
  if (by === 'lift') return near({ x: -86, z: 374 }, 40);
  if (by === 'strip') return x > STRIP.from && x < 0 && z === STRIP.z;
  if (by === 'crew' || by === 'hands') return near({ x: PADS[1][0], z: PADS[1][1] }, 14);
  if (/^fill/.test(by)) return grownBy(state) >= FILL[by.slice(4)].from && near(FILL[by.slice(4)], 19);
  return Boolean(whole) && near([...LOTS, ...SPOTS].find((o) => o.id === by), /^l/.test(by) ? 35 : 13);
}
test('people step out of what stands on its plate and walk in at a door, over the ground, and come out in time for the next', () => {
  for (const [name, state] of PEACE) {
    const { m: { list }, top } = stood(state), rows = list.map((l, n) => [l, list[n - 1]]).filter(([l]) => l.name === 'people'), carry = errands(state, top).filter((f) => f.load === 'people');
    assert.equal(rows.length, carry.length); assert.ok(state.tower.hurt || rows.length > 3, `${name}: ${rows.length}`);
    for (const [walk, craft] of rows) {
      let on = 0;
      for (let k = 0; k < ROUND; k++) {
        const [w, w2, c] = [walk.way(k / ROUND), walk.way(((k + 1) % ROUND) / ROUND), craft.way(k / ROUND)];
        if (!w.size) continue;
        on++;
        if (!w2.size || !walk.way(((k + ROUND - 1) % ROUND) / ROUND).size) continue; // in the door, or under the craft
        const [x, y, z] = w.at, from = Math.hypot(x - c.at[0], z - c.at[2]);
        assert.ok(Math.abs(y - underfoot(top, x, y, z)) < 1.6, `${name}: ${craft.name}'s people at ${w.at.map(Math.round)}, ${(y - underfoot(top, x, y, z)).toFixed(1)} off the ground`);
        for (const side of [-1.2, 1.2]) { const high = top(x + Math.cos(w.yaw) * side, z - Math.sin(w.yaw) * side); assert.ok(high < y + 1.6, `${name}: ${craft.name}'s people in a wall ${(high - y).toFixed(1)} high at ${w.at.map(Math.round)}`); }
        assert.ok(from > 5 || Math.abs(c.at[1] - y) < 2, `${name}: under ${craft.name} in the air`);
        assert.ok(apart(w.at, w2.at) < 2.3, `${name}: they run`);
      }
      assert.ok(on > 10, `${name}: ${craft.name}'s people are seen for ${on} keys`);
    }
  }
});

test('every stop is at something that stands, as the base starts, grows and is broken: none on bare ground', () => {
  const cases = PEACE.map(([name, state]) => [name, state, stood(state).top]), { full, middle } = BASE_STATES;
  for (const [name, state] of Object.entries({ full, middle })) for (const kind of ['lots', 'spots']) for (const id of Object.keys(state[kind])) cases.push([`${name}, ${id} broken`, { ...state, [kind]: { ...state[kind], [id]: { ...state[kind][id], broken: true } } }, stood(state).top]);
  const words = new Set();
  for (const [name, state, top] of cases) for (const f of errands(state, top)) {
    assert.ok(f.errand, `${name}: a ${f.what} without an errand`);
    words.add(f.errand);
    assert.ok(f.round.length > 1 && f.round.some((s) => !s.gone));
    for (const s of f.round) assert.ok(s.gone ? Math.hypot(s.at[0], s.at[2]) > 1700 : servedAt(s.by, s.at[0], s.at[2], state, 42), `${name}: ${f.what} (${f.errand}) at ${s.name}, ${s.at.map(Math.round)}`);
  }
  assert.ok(words.size >= 6, [...words].join('; '));
});

test('whatever is bought, and wherever it is put, is somebody\'s errand; and the plates lie clear of each other', () => {
  const { top } = stood(BASE_STATES.start), none = { lots: {}, spots: {}, walls: {}, tower: {}, ships: [] }, goes = (state, words, by) => errands(state, top).some((f) => words.test(f.errand) && f.round.some((s) => s.by === by));
  for (const { id } of LOTS) {
    for (const [what, words] of [['homes', /people between the Homes and the tower/], ['hangar', /parts from the lift to the Hangar/]]) assert.ok(goes({ ...none, lots: { [id]: { id: what, level: 1 } } }, words, id), `${what} on ${id}`);
    const other = id === 'l1' ? 'l5' : 'l1';
    assert.ok(goes({ ...none, lots: { [id]: { id: 'workshop', level: 1 }, [other]: { id: 'hangar', level: 1 } } }, /parts from the Workshop to the Hangar/, id), `a Workshop on ${id}`);
    for (const { id: next } of LOTS) if (next !== id) {
      const [parts] = errands({ ...none, lots: { [id]: { id: 'builders', level: 1 }, [next]: { id: 'medical', level: 1, broken: true, mending: true } } }, top).filter((f) => /being mended/.test(f.errand)), [a, b] = parts.round.map((s) => s.at);
      assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) > 60, `a hop from ${id} to ${next}`);
    }
  }
  for (const { id, zone } of SPOTS) if (zone !== 'wall') assert.ok(goes({ ...none, spots: { [id]: { id: 'mortar', level: 1 } } }, /ammunition/, id), `a gun on ${id}`);
  // The largest there is on every lot, and every gun broken with the crane that mends it: each still has its craft.
  const crowded = { ...BASE_STATES.start, ...none, tower: BASE_STATES.start.tower, lots: Object.fromEntries(LOTS.map(({ id }) => [id, { id: 'hangar', level: 3 }])), spots: Object.fromEntries(SPOTS.map(({ id }) => [id, { id: 'battery', level: 1, broken: true, mending: true }])) }, tall = stood(crowded).top;
  for (const { id } of LOTS) assert.ok(errands({ ...none, lots: { [id]: { id: 'hangar', level: 3 } } }, tall).some((f) => f.load === 'parts' && f.round[0].by === id), `a large Hangar on ${id}`);
  for (const { id, zone } of SPOTS) if (zone !== 'wall') assert.ok(errands({ ...none, lots: { l5: { id: 'builders', level: 1 } }, spots: { [id]: crowded.spots[id] } }, tall).some((f) => /being mended/.test(f.errand) && f.round[0].by === id), `a gun mended on ${id}`);
  const list = Object.entries(PLATES);
  for (const [a, p] of list) for (const [b, q] of list) if (a < b && `${a} ${b}` !== 'i3 l7') assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > plateSize(a) + plateSize(b) + 1, `${a} on ${b}`);
});

test('and it waits nowhere but at its stops', () => {
  for (const [name, state] of PEACE) {
    const { m, top, sky } = stood(state), stops = errands(state, top).flatMap((f) => f.round);
    for (const c of flying(m, inAir)) for (let k = 0; k < ROUND; k++) if (c.here(k) && !c.goes(k)) { const [x, y, z] = c.at(k); assert.ok(stops.some((s) => Math.hypot(s.at[0] - x, s.at[1] - y, s.at[2] - z) < (c.what === 'cutter' ? 36 : 1)), `${name}: ${c.what} waits at ${[x, y, z].map(Math.round)}`); }
    for (const cart of sky.filter((c) => c.drives)) for (const s of cart.round) assert.ok(servedAt(s.by, s.at[0], s.at[2], state, 24), `${name}: a cart at ${s.by}, ${s.at.map(Math.round)}`);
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

test('no craft meets the arm or the load of a crane of the port, or a cart on its piers another', () => {
  const WIDE = { bulker: 22, trader: 9, skiff: 9, hauler: 12 };
  for (const [name, state] of PEACE) if (state.port) {
    const { m } = stood(state), craft = flying(m, (n) => inAir(n) && WIDE[n.split(' ')[0]]), cranes = m.list.filter((l) => l.name.startsWith('crane')), carts = m.list.flatMap((l, n) => (l.name.startsWith('cart') && l.rows === 1 && l.period > 30 ? [n] : []));
    for (let t = 0; t < ROUND * BEAT; t += 1.5) {
      const at = craft.map((c) => (c.here(t / BEAT) ? c.at(t / BEAT) : null));
      for (const { name: crane, way, period, phase } of cranes) {
        const [, h, reach] = crane.split(' ').map(Number), { at: [x, y, z], yaw } = way((t / period + phase) % 1), points = [];
        for (const f of [-0.33, 0.2, 0.5, 0.75, 1]) points.push([x + Math.sin(yaw) * reach * f, y + h * 1.08, z + Math.cos(yaw) * reach * f]);
        points.push([x, y + h / 2, z], [x + Math.sin(yaw) * reach * 0.72, y + h * 0.55, z + Math.cos(yaw) * reach * 0.72]);
        craft.forEach(({ what }, i) => { if (at[i]) for (const p of points) { const d = Math.hypot(p[0] - at[i][0], 1.5 * (p[1] - at[i][1]), p[2] - at[i][2]); /* (none is as high as it is long) */ assert.ok(d > WIDE[what.split(' ')[0]], `${name}: ${what} ${d.toFixed(0)} from ${crane} at ${t} s, ${at[i].map(Math.round)}`); } });
      }
      const on = carts.map((n) => m.at(n, t));
      on.forEach((p, i) => on.forEach((q, j) => { if (j < i) assert.ok(apart(p, q) > 3.6, `${name}: two carts ${apart(p, q).toFixed(1)} apart at ${t} s, ${p.map(Math.round)}`); }));
    }
  }
});

test('no craft swings about in the air', () => {
  for (const [name, state] of PEACE) for (const { name: what, rows, way } of stood(state).m.list) if (rows === 4 && inAir(what)) for (let k = 0; k < ROUND; k++) {
    const [p, q] = [way(k / ROUND), way(((k + 1) % ROUND) / ROUND)], turn = Math.abs(Math.atan2(Math.sin(q.yaw - p.yaw), Math.cos(q.yaw - p.yaw)));
    assert.ok(!p.size || !q.size || turn < 1, `${name}: ${what} turns ${turn.toFixed(2)} at ${p.at.map(Math.round)}`);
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

/** What of `life` is drawn, by name. */
const seen = (life) => { const out = []; life.object.traverseVisible((o) => { if (o.name) out.push(o.name); }); return out; };

test('with a Garage no tree stands in the way their vehicles take round it; without one the trees there stand', () => {
  const lanes = [['tank', 0], ['tank', 1], ['flaktank', 2]].flatMap(([kind, i]) => { const { points, breach } = laneFor(9, kind, i, false, WAYS_BY_GARAGE); return points.slice(breach); });
  const inLane = (state) => stood(state).trees.filter(([x, , z]) => lanes.some((p) => Math.hypot(p.x - x, p.z - z) < 7)).length;
  assert.deepEqual([inLane(BASE_STATES.garage3), inLane(BASE_STATES.full) > 0], [0, true]);
});
test('the glows are drawn by night only; none in a fight, and on Low nothing is made till it is High', () => {
  const life = createLife(new THREE.Texture()), eye = { position: new THREE.Vector3(0, 300, 500) }, { top } = stood(BASE_STATES.full), fog = { color: new THREE.Color(), near: 700, far: 2150 };
  const drawn = (state, quality, lamps) => { life.show(state, [[0, 210, 0, 1, '#ffffff', 0]], top); inOneGo(life.laying(quality)); life.update(1, eye, quality, lamps, fog, 900); return seen(life); };
  const movers = life.object.getObjectByName('movers');
  assert.deepEqual(drawn(BASE_STATES.full, 'low', 0), []);
  assert.equal(movers.geometry.attributes.position, undefined, 'made on Low');
  const day = drawn(BASE_STATES.full, 'high', 0);
  assert.ok(day.includes('movers') && !day.includes('glows'), String(day));
  const { geometry } = movers;
  for (const [name, state] of PEACE) { const n = stood(state).m.list.reduce((sum, l) => sum + stood(state).m.shapes.get(l.name).swing.length / 3, 0); assert.ok(n < (state.port ? 30000 : 16000), `${name}: ${n} triangles`); }
  const night = drawn(BASE_STATES.full, 'high', 1);
  assert.ok(night.includes('glows'), String(night));
  assert.equal(movers.geometry, geometry, 'made again though nothing changed');
  assert.deepEqual(drawn({ ...BASE_STATES.full, fight: true }, 'high', 1), []);
  drawn(BASE_STATES.broken, 'high', 0);
  assert.notEqual(movers.geometry, geometry, 'not made again though it was broken');
  const { geometry: small } = movers;
  drawn({ ...BASE_STATES.broken, store: [{ id: 'flak', level: 3 }] }, 'high', 0);
  assert.notEqual(movers.geometry, small, 'not made again though the store, and so the town, has grown');
  life.rest();
});

test('what moves is laid a part of a frame at a time by the frames drawn, the old going on till the new is whole; none in a fight', () => {
  const life = createLife(new THREE.Texture()), eye = { position: new THREE.Vector3(0, 300, 500) }, fog = { color: new THREE.Color(), near: 700, far: 2150 }, movers = life.object.getObjectByName('movers');
  const show = (state) => life.show(state, [], stood(BASE_STATES.port5).top), frame = () => { const was = performance.now(); life.update(1, eye, 'high', 0, fog, 900); return performance.now() - was; };
  show(BASE_STATES.port5);
  const { geometry } = movers, took = [];
  while (movers.geometry === geometry && took.length < 5000) took.push(frame());
  assert.ok(movers.geometry !== geometry && took.length > 20, `laid in ${took.length} frames`);
  const whole = movers.geometry;
  show(BASE_STATES.port5broken);
  frame();
  assert.ok(seen(life).includes('birds') && movers.geometry === whole, 'as it was till the new is laid');
  show({ ...BASE_STATES.port5broken, fight: true });
  for (let i = 0; i < 50; i++) frame();
  assert.ok(!seen(life).includes('birds') && movers.geometry === whole, 'nothing that moves at peace is laid in a fight');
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

// ---------- the city reacts ----------
const { full, broken: hurtBase, start } = BASE_STATES, fighting = { ...full, fight: true };
/** An attack as sim/basefight.js has it, for the city alone. */
const attack = () => ({ over: null, wave: 0, breath: false, tower: 1, towerShare() { return this.tower; } });

test('each mood from how the base stands and the fight over it', () => {
  assert.deepEqual(moodOf(full), { name: 'calm', hurt: 0, feast: 0 });
  const one = moodOf({ ...full, spots: { ...full.spots, o1: { ...full.spots.o1, broken: true } } }), many = moodOf({ ...hurtBase, tower: {} }), down = moodOf(hurtBase);
  for (const m of [one, many, down]) assert.equal(m.name, 'hurt');
  assert.equal(one.hurt, 0.2, 'a fifth of its quarters with one thing broken');
  assert.equal(moodOf({ ...full, port: { level: 2, broken: true } }).name, 'calm', 'no quarter is out where nobody comes to mend');
  assert.ok(one.hurt > 0 && one.hurt < many.hurt && many.hurt < down.hurt && down.hurt < 1, 'the more is broken, the more windows are out');
  assert.equal(moodOf(full, attack()).name, 'alarm');
  assert.equal(moodOf({ ...full, feast: 3 }, attack()).feast, 0, 'no feast in an attack');
  assert.deepEqual(moodOf(full, { ...attack(), over: 'won' }), { name: 'won', hurt: 0, feast: 1 });
  assert.deepEqual(moodOf(full, { ...attack(), over: 'fell' }), { name: 'hurt', hurt: 1, feast: 0 });
  const waning = [4, 3, 2, 1, 0].map((feast) => moodOf({ ...full, feast }).feast);
  assert.deepEqual(waning.map((f) => Math.round(f * 3)), [3, 3, 2, 1, 0], 'less each sector');
  const both = moodOf({ ...hurtBase, tower: {}, feast: 2 });
  assert.ok(both.name === 'won' && both.hurt > 0, 'it may feast and be hurt at once');
});

test('the beams go round for a while as an attack begins, as each next wave does and once as the tower falls under half, and rest between', () => {
  assert.deepEqual([BEAMS, STIR], [8, 4]);
  const windows = new THREE.Vector4(), mood = createMood(windows), fight = attack(), T = 100;
  mood.stand(fighting);
  mood.step(T - 1, null);
  assert.equal(mood.now.name, 'calm', 'not before it is flown');
  mood.step(T, fight);
  assert.ok(mood.beams(T) && windows.x <= 0, 'its windows are lit as it begins');
  const reach = [], farthest = Object.entries(piecesOf(BASE_STATES.port5)).reduce((most, [name, part]) => { if (/^(port|cranes)$/.test(name)) { const { pos } = drawPiece(name, part, bare).s; for (let i = 0; i < pos.length; i += 3) most = Math.max(most, Math.hypot(pos[i], pos[i + 2])); } return most; }, 0);
  for (let t = 0; t <= SHUT[1]; t += 0.5) { mood.step(T + t, fight); reach.push(windows.x); }
  assert.ok(reach.every((r, i) => !i || r >= reach[i - 1]) && reach.at(-1) > farthest + 24, `the dark goes out from the tower: ${reach.map(Math.round)}`);
  const posts = Math.max(...OUTPOSTS.map((o) => Math.hypot(o.x, o.z))) + 62;
  mood.step(T + 2 * SHUT[1], fight);
  assert.ok(windows.x > posts, `and on over the outposts: ${windows.x} of ${posts}`);
  const on = (t) => { mood.step(T + t, fight); return mood.beams(T + t); };
  assert.ok(on(BEAMS - 0.1) && !on(BEAMS + 0.1));
  Object.assign(fight, { wave: 1, breath: true });
  assert.ok(!on(60), 'a breath is quiet');
  fight.breath = false;
  assert.ok(on(70) && on(70 + STIR - 0.1) && !on(70 + STIR + 0.1), 'the next wave');
  fight.tower = 0.49;
  assert.ok(on(120) && on(120 + BEAMS - 0.1) && !on(120 + BEAMS + 0.1), 'as it falls under half');
  assert.ok(!on(200), 'and never without end');
  Object.assign(fight, { over: 'won', tower: 1 });
  assert.ok(!on(130) && mood.now.name === 'won');
  mood.step(T + 130 + SHUT[1], fight);
  assert.ok(windows.y > farthest + 24, 'every window of the town is back');
  mood.step(T + 130 + 2 * SHUT[1], fight);
  assert.ok(windows.y >= windows.x, 'and the outposts\'');
  mood.stand(full);
  mood.step(400, null);
  assert.deepEqual([windows.x, windows.y, windows.z, windows.w], [0, 0, 0, 0]);
});

const eye = { position: new THREE.Vector3(0, 300, 500) }, haze = { color: new THREE.Color(), near: 700, far: 2150 };
test('in an attack all that is out at peace is gone, all takes cover in time, and beams and rockets are never there together', () => {
  const life = createLife(new THREE.Texture()), fight = attack(), { top } = stood(full), heard = { sirens: 0, rockets: 0 };
  const at = (t, quality = 'high') => { life.update(t, eye, quality, 1, haze, 900); life.hear(() => heard.sirens++, () => heard.rockets++); const now = seen(life); assert.ok(!(now.includes('beams') && now.includes('fireworks')), `both at ${t}`); return now; };
  life.show(full, [], top); inOneGo(life.laying('high'));
  assert.ok(at(1).includes('birds'));
  life.show(fighting, [], top); inOneGo(life.laying('high'));
  life.react(fight);
  const begun = at(2), all = life.object.getObjectByName('hiding');
  assert.deepEqual(begun, ['hiding', 'sirens', 'beams'], 'nothing of a day at peace');
  assert.equal(all.geometry.drawRange.count, Infinity);
  const { geometry } = all;
  life.show({ ...hurtBase, tower: {}, fight: true }, [], top); // something breaks
  for (let t = 2; t < 2 + COVER + 10; t += 0.1) at(t);
  assert.equal(all.geometry, geometry, 'nothing is laid as things break');
  assert.ok(all.geometry.drawRange.count > 0 && all.geometry.drawRange.count < geometry.attributes.position.count / 3, 'the sirens alone are drawn once all are home');
  assert.deepEqual(heard, { sirens: 1, rockets: 0 });
  assert.deepEqual(at(40), ['hiding', 'sirens'], 'only their lamps between waves');
  assert.deepEqual(at(40.1, 'low'), [], 'none of it on Low');
  assert.ok(WINDOWS.value.x > 460, 'but for the windows');
  fight.over = 'won';
  let t = 41;
  assert.ok(!at(t).includes('beams'));
  while (!life.back || !seen(life).includes('birds')) { t += 0.05; at(t); assert.ok(t < 400, 'the town never came back'); }
  for (let i = 0; i < 200; i++) at(t += 0.1);
  assert.ok(seen(life).includes('fireworks') && heard.rockets > 5, `${heard.rockets} rockets heard`);
  assert.equal(heard.sirens, 1);
  // A second attack in the same run, nothing shown at peace between: all of the first's end is gone.
  life.react(null);
  life.rest();
  const again = attack(), birds = () => seen(life).includes('birds');
  life.show({ ...fighting, feast: 1 }, [], top); inOneGo(life.laying('high'));
  life.react(again);
  assert.deepEqual(at(t = 3), ['hiding', 'sirens', 'beams']);
  life.show({ ...hurtBase, tower: {}, fight: true }, [], top);
  assert.deepEqual([at(t = 30), life.back, heard.sirens], [['hiding', 'sirens'], false, 2]);
  again.over = 'won';
  at(t += 0.1);
  assert.ok(!birds() && !life.back, 'it comes back once it is laid');
  while (!birds()) { at(t += 0.05); assert.ok(t < 400, 'the town never came back'); }
  // A third, over a base that is as it was last shown, so that nothing is shown again (base.js), and a fourth as the town is only coming back.
  const third = attack();
  life.react(null);
  life.react(third);
  assert.deepEqual([at(t += 0.1), life.back, heard.sirens], [['hiding', 'sirens', 'beams'], false, 3]);
  third.over = 'won';
  life.react(third);
  at(t += 0.01);
  life.react(null);
  life.react(attack());
  for (let i = 0; i < 300; i++) assert.ok(!at(t += 0.05).includes('birds'), 'the town at peace is out in an attack');
  assert.equal(heard.sirens, 4);
  // Left, not won: at peace all of it is out, none still waiting for its stop.
  life.react(null);
  life.show({ ...hurtBase, tower: {}, fight: false }, [], top); inOneGo(life.laying('high'));
  const { data, width, height } = life.object.getObjectByName('glows').material.uniforms.uWays.value.image;
  assert.ok(at(t += 0.1).includes('birds'));
  for (let row = 0; row < height; row++) assert.ok(data[(row * width + KEYS * 2 + 1) * 4] <= 0, `row ${row} is still to come`);
  life.react(null);
  life.show({ ...full, feast: 0 }, [], top); inOneGo(life.laying('high'));
  assert.ok(!at(t + 1).includes('fireworks') && !life.back);
  life.rest();
});

test('what comes back after a fight won comes into view at a stop, or out of sight, its load with it', () => {
  const { m, sky } = stood(full), NOW = 1234.5;
  const from = m.since(NOW);
  let craft = -1;
  m.list.forEach((l, n) => {
    assert.ok(from[n] >= NOW && from[n] < NOW + ROUND * BEAT, `${l.name} back at ${from[n]}`);
    if (!l.stops) return assert.ok(from[n] < NOW + 9);
    if (LOAD.test(l.name)) return assert.equal(from[n], from[n - 1], `${l.name} not with what carries it`);
    craft++;
    const k = Math.round(from[n] / BEAT) % ROUND, { keys } = sky[craft], a = keys[k], b = keys[(k + 1) % ROUND];
    assert.ok(!a.size || apart(a.at, b.at) < 0.01, `${l.name} comes into view on its way`);
  });
  m.since(null);
});

test('all that takes cover does so by ways that are free, no two near each other, none of it people, and is gone in time', () => {
  for (const [name, state] of [['start', start], ['full', full], ['port', BASE_STATES.port5], ['hurt', hurtBase]]) {
    const { top } = stood(state), m = createMovers(), stay = inOneGo(cover(m, state, top)), out = m.list.slice(stay);
    assert.equal(stay, sirensOn(top).length);
    assert.ok(stay >= 8 && out.length >= 7, `${name}: ${stay} sirens, ${out.length} take cover`);
    assert.ok(out.every((l) => !/hand|people/.test(l.name)));
    for (const l of m.list.slice(0, stay)) assert.ok(Math.abs(l.way(0).at[1] - Math.max(top(l.way(0).at[0], l.way(0).at[2]), topAt(l.way(0).at[0], l.way(0).at[2]))) < 0.6, `${name}: a siren in the air`);
    m.finish();
    for (const [i, l] of out.entries()) for (let k = 0; k < 2560; k++) { // as the shader has it, between the picture's keys too: none thrown off its way as it goes out of sight or begins
      const u = k / 2560, p = l.way(u), q = m.at(stay + i, u * COVER);
      if (p.size && l.way(Math.floor(u * 256) / 256).size) assert.ok(apart(p.at, q) < 3, `${name}: ${l.name} is ${apart(p.at, q).toFixed(1)} off its way at ${(u * COVER).toFixed(2)} s`);
    }
    for (let t = 0; t < COVER; t += 0.1) {
      const now = out.map((l) => ({ what: l.name, ...l.way(t / COVER) }));
      for (const [i, p] of now.entries()) if (p.size) {
        const cart = p.what.startsWith('cart'), floor = Math.max(cart || /^(trader|bulker)/.test(p.what) ? -Infinity : top(p.at[0], p.at[2]), topAt(p.at[0], p.at[2])); // (carts go under the town's bridges, ships out of the port's bays, by the ways they have at peace)
        const under = floor - p.at[1], level = Math.hypot(p.at[0], p.at[2]) < brink(Math.atan2(p.at[2], p.at[0]));
        if (level && p.size > 0.6 && under > (cart ? 1.6 : 17)) assert.fail(`${name}: ${p.what} ${under.toFixed(1)} under what stands at ${p.at.map(Math.round)}, ${t.toFixed(1)} s`);
        for (const q of now.slice(0, i)) if (q.size) assert.ok(apart(p.at, q.at) > (cart && q.what.startsWith('cart') ? 5.8 : 12), `${name}: ${p.what} and ${q.what} ${apart(p.at, q.at).toFixed(1)} apart at ${t.toFixed(1)} s`);
      }
    }
    assert.ok(out.every((l) => !l.way(1 - 6 / KEYS).size), `${name}: some still out`);
  }
});

test('what moves at peace is laid after an attack that came before it ever was, and the sirens on what falls go with it', () => {
  const life = createLife(new THREE.Texture()), { top } = stood(full), movers = life.object.getObjectByName('movers'), at = (t) => life.update(t, eye, 'high', 0, haze, 900);
  life.show(full, [], top); // …on Low: owed
  life.show(fighting, [], top); inOneGo(life.laying('high'));
  life.react(attack());
  at(1);
  const { position } = life.object.getObjectByName('beams').geometry.attributes, up = () => { let n = 0; for (let i = 0; i < position.count; i += 12) if (position.getY(i) > 0) n++; return n; }, all = up();
  assert.equal(all, sirensOn(top).length);
  life.show(fighting, [], (x, z) => (z > 200 ? 200 : top(x, z)));
  assert.ok(up() < all && up() > 4, `${up()} of ${all} sirens`);
  life.react(null);
  life.show(full, [], top); inOneGo(life.laying('high'));
  assert.ok(movers.geometry.attributes.position, 'nothing moves for good');
  life.rest();
});

test('the rockets of a feast: fewer as it wanes, each heard once, none over the strip where you fly', () => {
  const count = (feast, from, to, by) => { let n = 0; for (let t = from; t < to - 1e-9; t += by) bursts(t, t + by, feast, () => n++); return n; };
  assert.ok(rockets(1) > rockets(2 / 3) && rockets(2 / 3) > rockets(1 / 3) && rockets(1 / 3) > 5 && rockets(0) === 0);
  for (const feast of [1, 1 / 3]) assert.equal(count(feast, 5, 5 + 2 * FEAST_ROUND, 1 / 60), 2 * rockets(feast));
  let early = 0;
  bursts(0, 20, 0.4, () => early++, 20);
  assert.equal(early, ROCKETS.filter(({ when }) => when > 0 && when < 20).length, 'all of them as a fight is won');
  for (const { at: [x, y, z] } of ROCKETS) assert.ok(y > LEVEL + 100 && !(x > 60 && Math.abs(z - STRIP.z) < 110));
});

test('nobody is drawn at what is mended: a craft over it, sparks and carts', () => {
  const names = stood({ ...full, port: null, spots: { ...full.spots, o1: { ...full.spots.o1, broken: true } } }).m.list.map((l) => l.name), calm = stood(full).m.list.map((l) => l.name), hands = (list) => list.filter((n) => /^hand/.test(n)).length;
  for (const what of ['mender', 'let down', 'weld', 'fire cart']) assert.ok(names.includes(what) && !calm.includes(what), what);
  assert.equal(hands(names), hands(calm));
});
