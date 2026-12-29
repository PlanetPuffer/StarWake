// The Garage's vehicles really drive from where they are parked to their posts before the wall and home again (src/sim/garageways.js): each at the size it
// is drawn, against all that is drawn; six at once without a jam; and nothing of it there for a base without a Garage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GATES, LANDINGS, SPOTS, WAYS_BY_GARAGE, bare, brink, gateYaw, offWall } from '../src/gen/baseplan.js';
import { GARAGE_GATE, GARAGE_PLACES, HALL, garagePlaces, liftAt } from '../src/gen/garageplan.js';
import { drawPiece, piecesOf } from '../src/render/base/build.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { HEAVY, MAKES, VEHICLES } from '../src/sim/base.js';
import { COLUMNS, DRIVE, LEAF, bodyOf, offRoads, postFor, rollHome, rollOut, throughGate, wayHome, wayOut } from '../src/sim/garageways.js';
import { CELL, drawnBase, vehicleShape } from './garagewayskit.js';

const SIDES = LANDINGS.map(({ id }) => id), DOWN = liftAt(1).down - HALL.floor - liftAt(1).up;
const gx = Math.cos(gateYaw(GARAGE_GATE.side)) * LEAF.open, gz = -Math.sin(gateYaw(GARAGE_GATE.side)) * LEAF.open;
const MOVED = { garagelift: [0, DOWN, 0], gateleft: [-gx, 0, -gz], gateright: [gx, 0, gz] };
/** All that is drawn of a base with everything and a Garage at `level` near where they drive, its lift down and its gate open. */
function drawn(level, near, state = BASE_STATES[`garage${level}`]) {
  const parts = piecesOf(state), pieces = {};
  for (const [name, part] of Object.entries(parts)) if (part && !/^(post|port|cranes|cliff)/.test(name)) { const { s, glow } = drawPiece(name, part, bare); pieces[name] = { tris: [...s.pos, ...glow.pos], move: MOVED[name] }; }
  return drawnBase(pieces, near);
}
const SLACK = 0.4; // units a skirt or a tread rides over: a lamp in the paving, the lift's ring
/** Drives `way` as `shape` through `base`, looking every `step` s, and says what it strikes first, or null. */
function struck(base, way, shape, lifted, step, near) {
  const o = {};
  for (let t = 0; t <= way.lasts; t += step) {
    way.at(t, o);
    if (!near(o.x, o.z, 0) || (lifted && o.lift > 0.02 && o.y > 201.4)) continue; // (on the lift as it goes up or down, it stands as it was parked)
    const hit = base.strike(shape, o, SLACK);
    if (hit.deep > 0.12) return `${hit.name} ${hit.deep.toFixed(2)} deep at ${t.toFixed(1)} s, (${o.x.toFixed(1)}, ${o.z.toFixed(1)})`;
    if (hit.rest !== null && hit.rest < -0.7) return `it hangs ${(-hit.rest).toFixed(2)} over the floor at ${t.toFixed(1)} s, (${o.x.toFixed(1)}, ${o.z.toFixed(1)})`;
  }
  return null;
}
/** How far (x, z) is from the line through `points`. */
const along = (points, x, z) => Math.min(...points.slice(1).map(([bx, bz], i) => { const [ax, az] = points[i], ex = bx - ax, ez = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); return Math.hypot(x - ax - t * ex, z - az - t * ez); }));
const yard = (x, z, r) => Math.hypot(x + 262, z + 30) < 100 + r;

test('what each is taken to be is no less than what is drawn of it', () => {
  for (const make of MAKES) for (const id of Object.keys(VEHICLES)) {
    const { half, front, back } = vehicleShape(make, id), [h, f, b, , , barrel] = bodyOf(id);
    assert.ok(half <= h && front <= Math.max(f, barrel) && back <= b, `${make} ${id}: ${[half, front, back].map((v) => v.toFixed(2))}`);
  }
});

for (const level of [1, 2, 3]) test(`at level ${level} each place lets its vehicle out to the gate and in again, through nothing that is drawn, on the floor all the way`, () => {
  const base = drawn(level, yard), places = garagePlaces(level), wrong = [];
  const kinds = { light: ['compact tank', 'hegemony siegegun', 'hegemony rack'], heavy: ['compact arcgun', 'hegemony arcgun', 'hegemony shield'] };
  for (const [size, designs] of Object.entries(kinds)) for (const stand of places[size]) for (const design of stand ? designs : []) {
    const [make, id] = design.split(' '), post = postFor('west', 0, id), shape = vehicleShape(make, id);
    for (const [to, way] of [['out', wayOut(level, stand, post, id)], ['home', wayHome(level, stand, post, id)]]) { const why = struck(base, way, shape, stand.on === 'lift', 0.25, yard); if (why) wrong.push(`${design}, ${stand.on} ${stand.at[0]}, ${to}: ${why}`); }
  }
  assert.deepEqual(wrong, []);
});

test('outside they go round the wall to posts clear of it, of the guns there, of the landing grounds and of the lanes of who lands there first', () => {
  const near = (x, z, r) => offRoads(x, z) < 26 + r && !yard(x, z, -20 - r), base = drawn(3, near), wrong = [];
  for (const side of SIDES) for (const id of ['tank', 'flaktank', 'siegegun', 'arcgun']) {
    const posts = [0, 1, 2, 3, 4, 5].map((k) => postFor(side, k, id));
    posts.forEach((p, i) => {
      const at = `${side}, ${id} ${i}`, off = offWall(p.x, p.z), [half] = bodyOf(id);
      assert.ok(off > 40 && off < 122, `${at}: ${off.toFixed(0)} off the wall`);
      assert.ok(Math.hypot(p.x, p.z) < brink(Math.atan2(p.z, p.x)) - 20, `${at}: on the plateau`);
      for (const s of SPOTS) assert.ok(Math.hypot(s.x - p.x, s.z - p.z) > s.r + half + 1, `${at}: ${s.id}`);
      for (const l of LANDINGS) assert.ok(Math.hypot(l.x - p.x, l.z - p.z) > l.r + 15, `${at}: the ${l.id} landing ground`);
      for (const w of WAYS_BY_GARAGE) if (w.from === side) assert.ok(along(w.points.slice(0, w.breach + 1), p.x, p.z) > 42 + half - 2, `${at}: on the lanes to section ${w.section}`);
      posts.slice(i + 1).forEach((q) => assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 2 * half, `${at}: by another`));
      if (id === 'arcgun') for (const way of [wayOut(3, garagePlaces(3).heavy[1], p, id), wayHome(3, garagePlaces(3).heavy[1], p, id)]) { const why = struck(base, way, vehicleShape('compact', id), false, 0.4, near); if (why) wrong.push(`${at}: ${why}`); }
    });
  }
  assert.deepEqual(wrong, []);
});

/** Whether `a` as drawn at pose `p` reaches into `b` at `q`, seen from above. */
function overlap(a, p, b, q) {
  if (Math.hypot(p.x - q.x, p.z - q.z) > 42 || Math.abs(p.y - q.y) > 8) return false;
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), u = Math.sin(q.yaw), w = Math.cos(q.yaw);
  for (let j = 0; j < a.nz; j += 2) for (let i = 0; i < a.nx; i += 2) {
    if (a.high[j * a.nx + i] < 0) continue;
    const x = a.x0 + (i + 0.5) * CELL, z = a.z0 + (j + 0.5) * CELL, dx = p.x + x * c + z * s - q.x, dz = p.z - x * s + z * c - q.z, m = Math.floor((dx * w - dz * u - b.x0) / CELL), n = Math.floor((dx * u + dz * w - b.z0) / CELL);
    if (m >= 0 && n >= 0 && m < b.nx && n < b.nz && b.high[n * b.nx + m] >= 0) return true;
  }
  return false;
}
const LIGHTS = ['tank', 'flaktank', 'tank', 'siegegun', 'rack', 'tank'], ready = (ids) => ids.map((id) => ({ id, make: 'compact', ready: true }));

test('whatever stands there, every one gets out and every one comes home, hurt or whole', () => {
  let last = 0, mixes = 0;
  for (const level of [1, 2, 3]) for (let h = 0; h * 2 <= GARAGE_PLACES[level]; h++) for (let l = h ? 0 : 1; l + h * 2 <= GARAGE_PLACES[level]; l++) for (const first of [true, false]) for (let hurt = 0; hurt <= Math.min(3, h + l); hurt++) {
    const [a, b] = [HEAVY.slice(0, h), LIGHTS.slice(0, l)], set = ready(first ? [...a, ...b] : [...b, ...a]).map((v, i) => (i < hurt ? { ...v, hull: 0.4 } : v)), out = rollOut(level, set, SIDES[mixes++ % SIDES.length]), at = `level ${level}, ${set.map((v) => v.id + (v.hull ? ' hurt' : ''))}`;
    assert.equal(out.runs.length, set.length, at);
    assert.ok(out.runs.every((r) => r.leaves < Infinity), `${at}: out`);
    last = Math.max(last, ...out.runs.map((r) => r.leaves));
    for (const after of [set.map((v, i) => ({ ...v, hull: i % 3 ? undefined : 0.5 })), set.map(({ hull: _, ...v }) => v)]) assert.ok(rollHome(level, after, out).runs.every((r) => r.leaves < Infinity), `${at}: home`);
  }
  assert.ok(last <= 20, `the last starts after ${last} s`);
});

test('six at once: none drives into another, moving or parked, out or home; the gate is open for each and shut behind the last', () => {
  for (const [ids, side] of [[LIGHTS, 'east'], [['shield', 'tank', 'flaktank', 'rack', 'tank'], 'west'], [HEAVY, 'north-west']]) {
    const set = ready(ids), out = rollOut(3, set, side), home = rollHome(3, set.map((v, i) => (i % 2 ? { ...v, hull: 0.5 } : v)), out), shapes = ids.map((id) => vehicleShape('compact', id));
    for (const drive of [out, home]) for (let t = 0; t <= drive.over + 1; t += 0.2) {
      const poses = ids.map((_, i) => drive.at(i, t, {}));
      poses.forEach((p, i) => {
        poses.slice(i + 1).forEach((q, k) => assert.ok(!overlap(shapes[i], p, shapes[i + 1 + k], q), `${ids[i]} and ${ids[i + 1 + k]}, ${side}, at ${t.toFixed(1)} s`));
        const [thr, by] = throughGate(p.x, p.z);
        if (Math.abs(thr) < 24 && Math.abs(by) < 20) assert.equal(drive.gate(t), LEAF.open, `open for ${ids[i]} at ${t.toFixed(1)} s`);
      });
    }
    assert.deepEqual([out.gate(-1), out.gate(out.over + 9), home.gate(-1)].map((v) => Math.round(v * 100) / 100), [0, LEAF.shut, LEAF.shut]);
    assert.ok(Math.abs(home.gate(home.over + 9)) < 1e-9 && home.lift(home.over + 9) === 1);
  }
  assert.ok(GATES.includes(GARAGE_GATE.side));
});

test('a wreck stays, one in store is not there, and none goes from a Garage nothing stands in', () => {
  const out = rollOut(3, [{ id: 'tank', ready: false, broken: true }, { id: 'tank', ready: true }, { id: 'rack', ready: false }], 'west');
  assert.deepEqual(out.runs.map((r) => r.i), [1]);
  assert.equal(out.at(0, 5, {}), null);
  const none = rollOut(3, [], 'west');
  assert.deepEqual([none.over, none.gate(3), none.lift(3)], [0, 0, 1]);
});

test('on every side the first out takes the post nearest where the enemy drives, and two stand at theirs within a minute of the alarm', () => {
  const lanes = (side, x, z) => Math.min(...WAYS_BY_GARAGE.filter((w) => w.from === side).map((w) => along(w.points.slice(0, w.breach + 1), x, z)));
  for (const side of SIDES) {
    const far = COLUMNS[side].map((_, k) => { const { x, z } = postFor(side, k, 'tank'); return lanes(side, x, z); });
    far.forEach((d, k) => assert.ok(k === 0 || d > far[k - 1] - 15, `${side}: ${far.map(Math.round)}`));
    for (const ids of [LIGHTS, ['shield', 'tank', 'flaktank', 'rack', 'tank'], ['shield', 'arcgun', 'tank', 'rack'], HEAVY]) {
      const { runs } = rollOut(3, ready(ids), side), there = runs.map((r) => r.arrives).sort((a, b) => a - b);
      runs.forEach((r, k) => assert.equal(r.post.s, COLUMNS[side][k][0], `${side}, ${ids}: ${k}`));
      assert.ok(there[1] < 60 && there.at(-1) < 82, `${side}, ${ids}: ${there.map(Math.round)}`);
    }
  }
});

test('they move by their own motion: no jumps, no faster than they drive, and the last pose is the post or the place', () => {
  const set = ready(LIGHTS), out = rollOut(3, set, 'north'), a = {}, b = {};
  for (const r of out.runs) {
    for (let t = r.leaves; t < r.arrives; t += 0.1) { out.at(r.i, t, a); out.at(r.i, t + 0.1, b); assert.ok(Math.hypot(b.x - a.x, b.z - a.z) < DRIVE.road * 0.105 && Math.abs(b.y - a.y) < 0.85 && Math.abs(b.yaw - a.yaw) < 0.25, `${r.id} ${r.on} at ${(t - r.leaves).toFixed(1)}: ${Math.hypot(b.x - a.x, b.z - a.z).toFixed(2)}, ${Math.abs(b.y - a.y).toFixed(2)}, ${Math.abs(b.yaw - a.yaw).toFixed(2)}`); }
    out.at(r.i, r.arrives, a);
    assert.ok(a.there && Math.hypot(a.x - r.post.x, a.z - r.post.z) < 0.1);
  }
});

test('a base without a Garage is drawn as it was: its gate in its wall, and no piece more', () => {
  const parts = piecesOf(BASE_STATES.full);
  assert.ok(!('garagelift' in parts) && !('gateleft' in parts) && !('drives' in parts[`wall${GARAGE_GATE.section}`]));
});
