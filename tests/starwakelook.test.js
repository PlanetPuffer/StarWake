// How the Starwake is drawn (gen/shipkit/starwake.js): its parts answer the ship as the spec's table says, its plates
// breathe and stand open over its wounds, and nothing that moves passes through anything it carries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stubCanvas } from './kithull.js';
import { createRng } from '../src/core/rng.js';
import { starwakePalette } from '../src/gen/palettes.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { PRIMARIES, SECONDARIES } from '../src/gen/shipkit/arsenal.js';
import { breathAfter, createMoves, easeState, restState } from '../src/gen/shipkit/motion.js';
import { GUN, openPlates, wholeWings } from '../src/gen/shipkit/starwake.js';
import { createActors } from '../src/render/actors.js';
import { get, specOf } from '../src/render/kitbuild.js';
import { buildShipMesh } from '../src/render/ships.js';
import { cutMesh } from '../src/render/wreckage.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { DT } from './simkit.js';

stubCanvas();
const V = THREE.Vector3, DEG = Math.PI / 180;
const item = (id) => ({ id, level: 5 });
const loadout = (primary = 'pulse', secondaries = []) => ({ primary: item(primary), secondarySlots: 4, secondaries: secondaries.map(item), shield: item('bulwark'), moduleSlots: 3, modules: ['drone', 'repair', 'coolant'].map(item) });
const planned = (primary, secondaries) => planShip(createRng(3), 'starwake', null, loadout(primary, secondaries));
const bare = get(specOf(planned()), true);

/** The corners of `built`'s hull, by moving part (-1 the hull's own). */
function corners(built, slot = 'hull') {
  const { position, part } = built.geometry.attributes, by = new Map();
  for (const [from, to] of built.ranges[slot]) for (let c = from * 3; c < to * 3; c++) {
    const k = part.getX(c);
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(new V().fromBufferAttribute(position, c));
  }
  return by;
}
const own = corners(bare);
/** The moving part whose hinge is nearest `at`, of those `also` holds for. */
const partAt = (at, also = () => true) => bare.parts.map((p, k) => [k, new V(...p.at).distanceTo(new V(...at))]).filter(([k]) => own.has(k) && also(k)).sort((a, b) => a[1] - b[1])[0][0];
const moves = createMoves(bare.parts);
const { uTurn } = Object.fromEntries(Object.entries(moves.uniforms).map(([k, u]) => [k, u.value]));
const turnOf = (k, state) => { moves.set({ ...restState(), ...state }); return 2 * Math.acos(Math.min(1, Math.abs(uTurn[k].w))) / DEG; };
/** Where the furthest back corner of part `k` stands in `state`. */
function lipOf(k, state) {
  moves.set({ ...restState(), ...state });
  const far = own.get(k).reduce((a, b) => (b.z > a.z ? b : a));
  return moves.carry(far.clone(), k);
}

const FLAPS = bare.parts.map((p, k) => k).filter((k) => own.has(k) && Math.abs(bare.parts[k].at[2] - 4.64) < 0.01 && Math.abs(bare.parts[k].at[0]) > 3);
const CANOPY = bare.parts.map((p, k) => k).find((k) => own.has(k) && turnOf(k, { act: 1 }) > 1);
const SPINE = bare.parts.map((p, k) => k).filter((k) => own.has(k) && bare.parts[k].at[0] === 0 && k !== CANOPY);
const WING = (side) => bare.parts.map((p, k) => k).filter((k) => own.has(k) && Math.sign(bare.parts[k].at[0]) === side && Math.abs(bare.parts[k].at[0]) > 3.5 && Math.abs(bare.parts[k].at[2] - 3.5) < 0.35).sort((a, b) => Math.abs(bare.parts[a].at[0]) - Math.abs(bare.parts[b].at[0]));

test('it is the size the story gives it, whatever its seed, and its guns are where they are drawn', () => {
  const box = new THREE.Box3();
  for (const list of own.values()) for (const p of list) box.expandByPoint(p);
  const size = box.getSize(new V());
  assert.ok(Math.abs(size.x - 15.5) < 0.4 && Math.abs(size.y - 3.4) < 0.4 && Math.abs(size.z - 13.3) < 0.5, size.toArray().map((v) => v.toFixed(1)).join(' x '));
  for (const seed of [1, 9]) assert.equal(planShip(createRng(seed), 'starwake').radius, ROLE_RADIUS.starwake[0]);
  const { guns } = planned();
  assert.equal(guns.length, 2);
  for (const g of guns) assert.ok(Math.hypot(Math.abs(g[0]) - GUN[0], g[1] - GUN[1]) < 0.35, `${g}`);
});

test('fifteen plates: three down its back and six across each wing', () => {
  assert.equal(SPINE.length, 3);
  for (const side of [1, -1]) assert.equal(WING(side).length, 6);
});

test('its flaps, tails and nozzles go as far as the spec says', () => {
  assert.equal(FLAPS.length, 4, 'two leaves a side');
  for (const k of FLAPS) {
    assert.ok(Math.abs(turnOf(k, { pitch: 1 }) - 24) < 0.1);
    assert.ok(Math.abs(turnOf(k, { brake: 1 }) - 54) < 0.1);
    assert.ok(turnOf(k, {}) < 0.01);
  }
  const up = (k, state) => lipOf(k, state).y - lipOf(k, {}).y, right = FLAPS.filter((k) => bare.parts[k].at[0] > 0), left = FLAPS.filter((k) => bare.parts[k].at[0] < 0);
  for (const k of right) assert.ok(up(k, { roll: 1 }) > 0.3, 'rolling right, the right flap is up');
  for (const k of left) assert.ok(up(k, { roll: 1 }) < -0.3, 'and the left one down');
  for (const k of FLAPS) assert.ok(up(k, { pitch: 1 }) > 0.3, 'both up to climb');
  for (const pair of [right, left]) assert.ok(up(pair[0], { brake: 1 }) * up(pair[1], { brake: 1 }) < 0, 'and split to brake');
  for (const s of [1, -1]) {
    const tail = partAt([s * 3.01, 0.42, 4.05]);
    assert.ok(Math.abs(turnOf(tail, { yaw: 1 }) - 17) < 0.1);
    assert.ok(lipOf(tail, { yaw: 1 }).x > lipOf(tail, {}).x, 'its back edge swings out to the right to turn right');
    const nozzle = partAt([s * 2.55, 0.02, 5.06]), wide = (state) => { moves.set({ ...restState(), ...state }); return Math.max(...own.get(nozzle).filter((p) => p.z > 5.7).map((p) => Math.abs(moves.carry(p.clone(), nozzle).x - s * 2.55))); };
    const lean = (state) => Math.atan((wide(state) - 0.96 * 0.88) / 0.78) / DEG; // an outer plate's face, from its hinge to its lip
    assert.ok(Math.abs(lean({}) + 9) < 1, `closed ${lean({})}`);
    assert.ok(Math.abs(lean({ boost: 1 }) - 26) < 1, `open ${lean({ boost: 1 })}`);
  }
});

test('a vent on each gun housing opens as the gun kicks', () => {
  for (const s of [1, -1]) {
    const vent = partAt([s * GUN[0], 0.4, 1.55], (k) => Math.abs(bare.parts[k].at[2] - 1.55) < 0.05);
    assert.ok(lipOf(vent, { kick: 1 }).y > lipOf(vent, {}).y + 0.3);
  }
});

test('its canopy opens on its hinge at the back, and shut it is as it was', () => {
  assert.ok(Math.abs(turnOf(CANOPY, { act: 1 }) - 58) < 0.1 && turnOf(CANOPY, {}) < 0.01 && turnOf(CANOPY, { breath: 0.5, tornR: 0.5 }) < 0.01);
});

test('it breathes: the plates lift in turn from the spine out, stand a little open while the boost lasts, and settle in the same order', () => {
  const row = [...SPINE.sort((a, b) => bare.parts[a].at[2] - bare.parts[b].at[2]), ...WING(1)], peak = row.map(() => [0, 0]), shut = row.map(() => 0);
  for (let b = 0; b <= 2.0001; b += 0.02) row.forEach((k, i) => {
    const a = turnOf(k, { breath: b });
    if (b <= 1 && a > peak[i][0]) peak[i] = [a, b];
    if (b > 1 && a > 0.5) shut[i] = b;
  });
  for (let i = 1; i < row.length; i++) { assert.ok(peak[i][1] > peak[i - 1][1], `plate ${i} lifts after the one before it`); assert.ok(shut[i] > shut[i - 1], `and settles after it`); }
  for (const [a] of peak) assert.ok(a > 15 && a < 30);
  for (const k of row) { const held = turnOf(k, { breath: 1 }); assert.ok(held > 5 && held < 12, `${held}`); assert.ok(turnOf(k, { breath: 0 }) < 0.01 && turnOf(k, { breath: 2 }) < 0.01); }
});

test('a breath once begun runs all its way out and back, however short the boost, and never with less motion asked for', () => {
  let b = breathAfter(0, true, DT), most = 0, steps = 0;
  while (b > 0 && steps++ < 1000) { b = breathAfter(b, false, DT); most = Math.max(most, b); }
  assert.equal(b, 0);
  assert.ok(most > 1.9 && steps * DT < 3);
  for (b = 0, steps = 0; steps < 600; steps++) b = breathAfter(b, true, DT);
  assert.equal(b, 1, 'held while the boost lasts');
  const state = restState();
  for (let i = 0; i < 60; i++) easeState(state, { boost: 1 }, DT, true);
  assert.equal(state.breath, 0);
  state.breath = 0.5;
  for (let i = 0; i < 200; i++) easeState(state, { boost: 1 }, DT, true);
  assert.equal(state.breath, 0, 'one under way settles, and stays shut');
});

test('its wing plates are the twelfths of its hull: opened on the side last hit, shut one by one as it mends', () => {
  const torn = wholeWings();
  assert.deepEqual(openPlates(torn, 1), { right: 0, left: 0 });
  assert.deepEqual(openPlates(torn, 0.95), { right: 0, left: 0 }, 'a scratch opens none');
  assert.deepEqual(openPlates(torn, 0.75, 1), { right: 3, left: 0 });
  assert.deepEqual(openPlates(torn, 0.5, -1), { right: 3, left: 3 });
  assert.deepEqual(openPlates(torn, 0.2, 1), { right: 6, left: 3 }, 'then the other side, once one is all open');
  assert.deepEqual(openPlates(torn, 0, 1), { right: 6, left: 6 });
  let last = 12;
  for (let share = 0; share <= 1; share += 0.01) { openPlates(torn, share, 1); const n = torn.right + torn.left; assert.ok(n === last || n === last - 1, `${n} after ${last}`); assert.ok(Math.abs(torn.right - torn.left) <= 1); last = n; }
  assert.equal(last, 0);
});

test('they open from the middle out and shut from both ends to the middle, each wing its own', () => {
  const openIn = (side, state) => WING(side).filter((k) => turnOf(k, state) > 20).map((k) => WING(side).indexOf(k)).sort();
  assert.deepEqual([1, 2, 3, 4, 6].map((n) => openIn(1, { tornR: n })), [[2], [2, 3], [1, 2, 3], [1, 2, 3, 4], [0, 1, 2, 3, 4, 5]]);
  assert.deepEqual(openIn(-1, { tornR: 6 }), []);
  assert.deepEqual(openIn(-1, { tornL: 2 }), [2, 3]);
});

test('nothing that moves passes through a weapon, whichever stands in whichever mount, open or shut', () => {
  const ids = Object.keys(SECONDARIES), guns = Object.keys(PRIMARIES), poses = [{}];
  for (const pitch of [-1, 1]) for (const roll of [-1, 1]) poses.push({ pitch, roll, yaw: roll });
  for (const brake of [0.5, 1]) poses.push({ brake, yaw: 1 }, { brake, yaw: -1 });
  for (let breath = 0.1; breath < 2; breath += 0.1) poses.push({ breath, boost: 1 });
  for (let n = 1; n <= 6; n++) poses.push({ tornR: n, tornL: n, kick: 1 });
  const p = new V();
  for (let i = 0; i < Math.max(ids.length, guns.length); i++) {
    const built = get(specOf(planned(guns[i % guns.length], [0, 1, 2, 3].map((n) => ids[(i + 2 * n) % ids.length]))), true), parts = createMoves(built.parts);
    const boxes = [];
    for (const slot of ['primary', 'secondary-1', 'secondary-2', 'secondary-3', 'secondary-4']) for (const side of [1, -1]) {
      const box = new THREE.Box3();
      for (const list of corners(built, slot).values()) for (const c of list) if (c.x * side > -0.01 || slot === 'secondary-3') box.expandByPoint(c);
      boxes.push([slot, box.expandByScalar(-0.03)]);
    }
    const moving = [...corners(built)].filter(([k]) => k >= 0);
    for (const pose of poses) {
      parts.set({ ...restState(), ...pose });
      for (const [k, list] of moving) for (const c of list) {
        parts.carry(p.copy(c), k);
        for (const [slot, box] of boxes) assert.ok(!box.containsPoint(p), `part ${k} (${built.parts[k].at.map((v) => v.toFixed(1))}) in ${slot}, loadout ${i}, ${JSON.stringify(pose)}: ${p.toArray().map((v) => v.toFixed(2))}`);
      }
    }
  }
});

test('its plates, flaps, tails, vents and nozzles are stood without making anything', () => {
  const state = restState();
  for (const [k, part] of bare.parts.entries()) if (own.has(k)) {
    const a = part.pose(state);
    assert.equal(part.pose(state), a, `part ${k} keeps one pose`);
    assert.equal(part.pose(state).turn, a.turn);
  }
});

test('hurt in the game, its plates open on the side it was hit and its wreck is cut as it stood', () => {
  const sim = createSim({ seed: 5, environment: 'belt', tuning: TUNING_DEFAULTS, loadout: mergeLoadout({}), ship: shipStats(startingProgress(1)) });
  sim.player.plan = planned('rail', ['seeker', 'mines', 'flak', 'swarm']);
  const actors = createActors(sim, new THREE.Group());
  const draw = () => { actors.sync(DT, 1, sim.time); actors.draw(DT, new THREE.PerspectiveCamera(60, 2, 0.1, 5000), 800); };
  draw();
  const { flight, dmg } = sim.player, { state } = actors.poseOf(sim.player).userData;
  assert.ok(state.tornR === 0 && state.tornL === 0);
  dmg.hull = dmg.hullMax * 0.7;
  const pos = new V(-2, 0, 0).applyQuaternion(flight.quaternion).add(flight.position);
  const drain = sim.drainEvents, hit = { type: 'hit', targetId: sim.player.id, by: 'enemy', pos, shield: false, effect: null };
  sim.drainEvents = () => { sim.drainEvents = drain; return [...drain(), hit]; };
  for (let i = 0; i < 240; i++) draw();
  assert.ok(Math.abs(state.tornL - 3) < 0.05 && state.tornR < 0.05, `right ${state.tornR}, left ${state.tornL}`);

  // Its wreck, whole and in one piece: the highest thing over the left wing's plates, open and shut.
  const over = (tornL) => {
    const mesh = buildShipMesh(planned(), starwakePalette(null)), { userData } = mesh;
    assert.equal(userData.wounds.length, 3);
    for (let i = 0; i < 240; i++) userData.fly(DT, { ...restState(), tornL });
    userData.setEngines(1);
    const { position } = cutMesh(mesh, [{ seed: new V(), center: new V() }], 1)[0].attributes;
    let top = -Infinity;
    for (let i = 0; i < position.count; i++) if (position.getX(i) < -4.4 && position.getX(i) > -6.4 && position.getZ(i) > 4.1 && position.getZ(i) < 4.6) top = Math.max(top, position.getY(i));
    return top;
  };
  assert.ok(over(6) > over(0) + 0.3, `${over(6)} open, ${over(0)} shut`);
});
