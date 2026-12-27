// The two guns, the story's third relic (src/sim/twoguns.js, src/gen/shipkit/gunberth.js): that they keep clear of every ship
// however it flies and whatever flies beside it, how they answer a lean, a turn, a shot and a boost, what they do left alone,
// where they fire, their blast, and what a run and a save keep of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { DRONE_RADIUS } from '../src/gen/droneplan.js';
import { planShip } from '../src/gen/shipplan.js';
import { ROOM, berthOf, shapeOf } from '../src/gen/shipkit/gunberth.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { MIDDLE, UNIT, drawHalf } from '../src/gen/shipkit/twoguns.js';
import { GIVEN_SHIP, SHIP_IDS, mergeProgress, shipStats, startingProgress } from '../src/sim/progress.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { SOLO } from '../src/sim/sectormix.js';
import { fitRelic, relicsOf } from '../src/sim/storyrelics.js';
import { CHAPTERS_OUT, voyageFor } from '../src/sim/voyage.js';
import { TWO_GUNS } from '../src/sim/twoguns.js';
import { DT, arena, controls } from './simkit.js';

const SHIPS = [...SHIP_IDS, GIVEN_SHIP];
const LOAD = { primary: { id: 'pulse', level: 5 }, secondaries: [{ id: 'swarm', level: 3 }, { id: 'penetrator', level: 3 }], modules: [{ id: 'drone', level: 5 }, { id: 'cloak', level: 1 }], shield: { id: 'standard', level: 1 } };
/** Ship `id` with the guns at its side, in an empty sky. */
const flown = (id = 'wayfarer', { guns = true, load = LOAD, ...more } = {}) => arena(load, {}, 5, { sector: { number: 5, boss: null, twist: null, mix: SOLO, twoGuns: guns }, ship: shipStats(startingProgress(3), id), ...more });
const local = (sim, pos, out = new Vector3()) => out.copy(pos).sub(sim.player.flight.position).applyQuaternion(sim.player.flight.quaternion.clone().invert());
/** Clear sky, and `seconds` of the ship flown by `how(t)` (throttle, stick, boost, fire); `see(t)` after each step. */
function fly(sim, seconds, how, see = () => {}) {
  const events = [], f = sim.player.flight;
  for (let i = 0; i * DT < seconds; i++) {
    const { yaw = 0, pitch = 0, roll = 0, keep = false, ...rest } = how(i * DT);
    if (!keep) for (const e of sim.enemies) e.alive = false;
    const c = controls(sim, { throttle: 0.6, ...rest });
    c.aimDir.applyAxisAngle(c.aimUp, yaw);
    c.aimDir.applyAxisAngle(new Vector3().crossVectors(c.aimDir, c.aimUp).normalize(), pitch);
    c.aimUp.applyAxisAngle(new Vector3(0, 0, -1).applyQuaternion(f.quaternion), roll);
    sim.step(DT, c);
    events.push(...sim.drainEvents());
    see(i * DT);
  }
  return events;
}

/** The middle of the triangles of gun `i` as drawn with its bow `act` out, about its own middle: [x, y, z, …]. */
function drawn(i, state) {
  const k = createKit({ fine: false });
  drawHalf(k, i);
  const { position, part } = k.finish().attributes, moves = createMoves(k.parts), out = [], v = new Vector3(), m = new Vector3();
  moves.set({ ...restState(), charge: 0, recoil: 0, feed: 0, ...state });
  for (let q = 0; q < position.count; q += 3) {
    m.set(0, 0, 0);
    for (let j = 0; j < 3; j++) {
      v.fromBufferAttribute(position, q + j);
      if (part.getX(q + j) >= 0) moves.carry(v, part.getX(q + j));
      m.add(v);
      out.push(v.x * UNIT - (i ? 1 : -1) * MIDDLE[0], v.y * UNIT, v.z * UNIT);
    }
    m.multiplyScalar(UNIT / 3);
    out.push(m.x - (i ? 1 : -1) * MIDDLE[0], m.y, m.z);
  }
  return out;
}
const LOOKS = [0, 1].map((i) => [drawn(i, { act: 0 }), drawn(i, { act: 1 }), drawn(i, { act: 1, kick: 1, recoil: 1 })]);

test('the room the guns are given holds them as they are drawn', () => {
  for (const i of [0, 1]) for (const [room, looks] of [[ROOM.folded, [LOOKS[i][0]]], [ROOM.open, LOOKS[i].slice(1)]]) for (const look of looks) {
    for (let q = 0; q < look.length; q += 3) {
      const x = (i ? 1 : -1) * look[q], y = Math.abs(look[q + 1]), z = look[q + 2];
      assert.ok(room.some(([x0, x1, h, z0, z1]) => x > x0 - 0.03 && x < x1 + 0.03 && y < h + 0.03 && z > z0 - 0.03 && z < z1 + 0.03), `gun ${i}: ${[x, y, z].map((v) => v.toFixed(2))}`);
    }
  }
});

/** Hard over every way, rolled, boosting, braking, firing: all a pilot can ask of a ship in 15 seconds. */
const HARD = (t) => {
  const n = Math.floor(t / 1.2), sharp = [{ yaw: 0.9 }, { yaw: -0.9 }, { roll: 1.4 }, { roll: -1.4 }, { pitch: 0.8 }, { pitch: -0.8 }, { yaw: 0.7, pitch: 0.5, roll: 1 }, { yaw: -0.7, pitch: -0.5, roll: -1 }, { boost: true }, { boost: true, yaw: 0.8, roll: 0.8 }, { brake: true, yaw: -0.8 }, { throttle: 1 }, { throttle: 0.2, yaw: 0.9 }][n % 13];
  return { fire: n % 3 !== 1, ...sharp };
};
/** How near either gun's drawing comes to the ship's own (`cells`, `size` big), or Infinity when it is further off than that. */
function crossing(sim, cells, size) {
  const p = new Vector3(), g = sim.twoGuns.guns, back = sim.player.flight.quaternion.clone().invert();
  let near = Infinity;
  for (const { i, pos, quat, act } of g) {
    const look = LOOKS[i][act > 0.5 ? 1 : 0];
    for (let q = 0; q < look.length; q += 12) { // (a quarter of the corners is plenty: they are a hand's breadth apart)
      p.set(look[q], look[q + 1], look[q + 2]).applyQuaternion(quat).add(pos).sub(sim.player.flight.position).applyQuaternion(back);
      const x = Math.abs(p.x), a = Math.floor(x / size), b = Math.floor(p.y / size), c = Math.floor(p.z / size);
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (let w = -1; w <= 1; w++) for (const [sx, sy, sz] of cells.get(`${a + u},${b + v},${c + w}`) ?? []) near = Math.min(near, Math.hypot(x - sx, p.y - sy, p.z - sz));
    }
  }
  return near;
}
function cellsOf(points, size) {
  const cells = new Map();
  for (let i = 0; i < points.length; i += 3) {
    const at = [points[i], points[i + 1], points[i + 2]], key = at.map((v) => Math.floor(v / size)).join();
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(at);
  }
  return cells;
}

for (const id of SHIPS) test(`${id}: the pair crosses neither the ship, the wingman drone nor each other, however it flies, and nothing of it hides what you aim at`, () => {
  const sim = flown(id), size = 0.4, near = [], drone = [], eye = new Vector3(), seat = id === GIVEN_SHIP ? 1.2 : 1;
  // By how the ship stands now: a Switchblade's blades in, out, or on their way.
  const { wings, plan } = sim.player, stands = wings ? Array.from({ length: 13 }, (_, k) => cellsOf(shapeOf(plan, { apart: 0.25, states: [{ act: k / 12 }] }).points, size)) : [cellsOf(shapeOf(plan, { apart: 0.25 }).points, size)];
  let step = 0, out = false;
  fly(sim, 16, (t) => (t < 1.4 ? {} : HARD(t - 1.4)), () => {
    sim.player.modules.find((m) => m.id === 'drone').active = 5; // out all the while; on a Shepherd it joins the pack
    if (step++ % 4) return;
    const { guns } = sim.twoGuns;
    near.push(crossing(sim, stands[wings ? Math.round(wings.t * 12) : 0], size));
    if (sim.twoGuns.joined > 0) return;
    out = true;
    assert.ok(guns[0].pos.distanceTo(guns[1].pos) > 2.6, 'apart from each other');
    for (const d of sim.pack.drones) if (d.alive && d.pos.distanceTo(sim.player.flight.position) > 12) for (const g of guns) assert.ok(d.pos.distanceTo(g.pos) > 3, 'the pack keeps well past them');
    if (sim.drone.active) for (const g of guns) for (const [x0, x1, h, z0, z1] of ROOM.open) {
      const at = sim.drone.pos.clone().sub(g.pos).applyQuaternion(g.quat.clone().invert()), x = g.side * at.x;
      drone.push(Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, Math.abs(at.y) - h), Math.max(0, z0 - at.z, at.z - z1)));
    }
    // From your seat: no part of either stands within 9 degrees of straight ahead, where the crosshair and the canopy are.
    eye.set(0, 3.2 * seat, 11 * seat);
    for (const g of guns) for (const [x0, x1, h, z0, z1] of ROOM.open) for (const x of [x0, x1]) for (const y of [-h, h]) for (const z of [z0, z1]) {
      const p = local(sim, new Vector3(g.side * x, y, z).applyQuaternion(g.quat).add(g.pos)).sub(eye);
      if (p.z < -1) assert.ok(Math.atan2(Math.hypot(p.x, p.y), -p.z) > 0.157, `in the way at ${step}`);
    }
  });
  assert.ok(out && drone.length > 0 !== Boolean(sim.ship.pack), 'the drone was out too, but where a pack has it');
  assert.ok(Math.min(...near) > 0.1, `${Math.min(...near).toFixed(2)} from the ship at the least`);
  assert.ok(Math.min(...drone) > DRONE_RADIUS, `${Math.min(...drone).toFixed(2)} from the drone's middle at the least`);
});

/** One ship flown by `how` for `seconds` once the guns are out and settled: what each step left of `see`. */
function settled(id, how, seconds, see, more) {
  const sim = flown(id, more), out = [];
  fly(sim, 4, () => ({ throttle: 0.6 }));
  const events = fly(sim, seconds, how, (t) => out.push(see(sim.twoGuns.guns, sim, t)));
  return { sim, out, events };
}
const most = (list) => list.reduce((a, b) => Math.max(a, b), -Infinity), least = (list) => list.reduce((a, b) => Math.min(a, b), Infinity);

test('a lean: they follow late, one swung high and one low, swing past and settle', () => {
  const { out } = settled('wayfarer', (t) => ({ roll: t < 0.6 ? 1.4 : 0 }), 3, ([a, b]) => ({ apart: a.y - b.y, roll: b.roll }));
  const swings = out.map((o) => o.apart), high = most(swings.map(Math.abs)), side = Math.sign(swings.find((v) => Math.abs(v) > 0.4));
  assert.ok(high > 0.8 && high < 3, `${high.toFixed(2)} from level to level at the most`);
  assert.ok(least(swings.map((v) => v * side)) < -0.1, 'they swing past');
  assert.ok(most(swings.slice(-30).map(Math.abs)) < 0.5, 'and come to rest but for their drift');
});

test('a turn: the outer one runs wide and back, the inner one tucks in, whichever way you turn', () => {
  for (const way of [1, -1]) {
    const { out, sim } = settled('wayfarer', () => ({ yaw: 0.9 * way }), 1.5, (guns) => guns.map((g) => [g.side * g.x, g.z]));
    const at = berthOf(sim.player.plan).out, [outer, inner] = way > 0 ? [1, 0] : [0, 1], end = out.at(-1); // (to the left, the right one)
    assert.ok(end[outer][0] - at[0] > 0.35, `outer ${(end[outer][0] - at[0]).toFixed(2)} wide`);
    assert.ok(end[inner][0] - at[0] < 0.15 && end[inner][0] < end[outer][0] - 0.4, `inner ${(end[inner][0] - at[0]).toFixed(2)}`);
    assert.ok(end[outer][1] > end[inner][1] + 0.4, 'and further back');
  }
});

test('a shot: they fire in turn from their own mouths, each kicks back, its split opens, a light runs along it, and it settles', () => {
  const { events, sim } = settled('gunship', () => ({ fire: true }), 4, (guns) => guns.map((g) => [g.z, g.recoil, g.feed, g.kick, g.charge]));
  const shots = events.filter((e) => e.type === 'shot' && e.twin !== undefined);
  assert.ok(shots.length >= 7 && shots.length <= 9, `${shots.length} in 4 s`);
  shots.forEach((s, k) => k && assert.equal(s.twin, 1 - shots[k - 1].twin));
  const one = settled('gunship', (t) => ({ fire: t < 0.05 }), 2, (guns) => { const g = guns.find((o) => o.fired > 0) ?? guns[0]; return [g.z, g.recoil, g.feed, g.charge]; });
  assert.equal(one.events.filter((e) => e.twin !== undefined).length, 1);
  const [z, recoil, feed, charge] = [0, 1, 2, 3].map((c) => one.out.map((o) => o[c]));
  assert.ok(most(z) - z[0] > 0.25, `thrown ${(most(z) - z[0]).toFixed(2)} back`);
  assert.ok(most(recoil) > 0.9 && most(feed) > 0.8 && most(charge) > 0.9);
  for (const dial of [recoil, feed, charge]) assert.ok(dial.at(-1) < 0.01, 'and is shut again');
  assert.ok(Math.abs(z.at(-1) - z[0]) < 0.3);
  const mouth = new Vector3();
  for (const s of shots.slice(-1)) assert.ok(sim.twoGuns.mouth(s.twin, mouth).distanceTo(sim.player.flight.position) < 8);
});

test('a boost: they fold, close in and stream behind; after it they come out again', () => {
  const { out, sim } = settled('ironclad', (t) => ({ boost: t < 1.2, throttle: 1 }), 4, (guns) => guns.map((g) => [g.side * g.x, g.z, g.act]));
  const berth = berthOf(sim.player.plan), at = out[Math.round(1.1 / DT)];
  for (const g of at) {
    assert.ok(g[1] - berth.out[2] > 1.2, `${(g[1] - berth.out[2]).toFixed(2)} back`);
    assert.ok(g[0] < berth.out[0] - 0.5 && g[2] < 0.1, 'close and folded');
  }
  for (const g of out.at(-1)) assert.ok(Math.abs(g[1] - berth.out[2]) < 0.4);
});

/** Somebody of the sector's, once the guns are out. */
function met(sim) {
  for (let i = 0; i < 1200 && (sim.enemies.length === 0 || sim.twoGuns.joined > 0); i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  return sim.enemies[0];
}

test('left alone they have a life of their own: they drift, look themselves over, glance at a foe that comes near, and roll as a fight ends', () => {
  const idle = settled('wayfarer', () => ({}), 19, ([a, b]) => [a.y, b.y, a.side * a.yaw, b.side * b.yaw, a.charge, b.charge]);
  for (const c of [0, 1]) { const y = idle.out.map((o) => o[c]); assert.ok(most(y) - least(y) > 0.15 && most(y) - least(y) < 0.8, `it drifts, ${(most(y) - least(y)).toFixed(2)} up and down`); }
  for (const c of [2, 3]) assert.ok(least(idle.out.map((o) => o[c])) < -0.25, 'it looks aside');
  for (const c of [4, 5]) assert.ok(most(idle.out.map((o) => o[c])) > 0.5, 'its breech opens');
  // A dart 90 off the right wing.
  const sim = flown('wayfarer');
  const foe = met(sim);
  sim.twoGuns.guns[1].rests = 0;
  const spot = (x, z) => foe.flight.position.set(x, 0, z).applyQuaternion(sim.player.flight.quaternion).add(sim.player.flight.position);
  const beside = [];
  fly(sim, 1.2, () => { foe.alive = true; foe.arrive = null; spot(90, -10); for (const e of sim.enemies) if (e !== foe) e.alive = false; return { keep: true }; }, () => beside.push(sim.twoGuns.guns.map((g) => g.side * g.yaw)));
  assert.ok(least(beside.map((y) => y[1])) < -0.6, 'the right one turns to it');
  assert.ok(least(beside.map((y) => y[0])) > -0.2, 'the left one does not');
  const rolls = [];
  const up = new Vector3();
  fly(sim, 6, () => ({}), () => rolls.push(up.set(0, 1, 0).applyQuaternion(sim.twoGuns.guns[0].quat).applyQuaternion(sim.player.flight.quaternion.clone().invert()).y));
  assert.ok(least(rolls) < -0.9, 'upside down on the way round');
  assert.ok(rolls.at(-1) > 0.9);
});

test('they are one gun over the tail as a sector begins and to land, and come out in between', () => {
  const sim = flown('wayfarer'), { joined } = berthOf(sim.player.plan), at = () => sim.twoGuns.guns.map((g) => [g.side * g.x, g.y, g.z]);
  for (const g of sim.twoGuns.guns) assert.ok(local(sim, g.pos).distanceTo(new Vector3(g.side * joined[0], joined[1], joined[2])) < 1e-6, 'before the first step too');
  fly(sim, 0.5, () => ({}));
  assert.equal(sim.twoGuns.joined, 1);
  for (const g of at()) g.forEach((v, c) => assert.ok(Math.abs(v - joined[c]) < 0.05, `${v} for ${joined[c]}`));
  fly(sim, 3, () => ({}));
  assert.equal(sim.twoGuns.joined, 0);
  sim.player.landing = { phase: 'glide', cap: null };
  const { guns } = sim.twoGuns, before = guns.map((g) => g.fired);
  for (let i = 0; i < 90; i++) sim.twoGuns.step(DT, controls(sim, { fire: true }), sim.player.primary.shot);
  assert.equal(sim.twoGuns.joined, 1);
  assert.deepEqual(guns.map((g) => g.fired), before, 'and hold their fire');
});

test('the same swing whatever the frame rate', () => {
  const swing = (dt) => {
    const sim = flown('wayfarer'), f = sim.player.flight, turn = new Vector3(0, 1, 0);
    sim.twoGuns.time = 5;
    for (let t = 0; t < 2 - 1e-9; t += dt) {
      f.quaternion.multiply(sim.twoGuns.guns[0].quat.clone().setFromAxisAngle(turn, (t < 1 ? 1.2 : 0) * dt));
      sim.twoGuns.step(dt, controls(sim), sim.player.primary.shot);
    }
    return sim.twoGuns.guns.flatMap((g) => [g.x, g.y, g.z, g.yaw, g.roll]);
  };
  const [slow, quick] = [swing(1 / 30), swing(1 / 240)];
  slow.forEach((v, i) => assert.ok(Math.abs(v - quick[i]) < 0.12, `${i}: ${v.toFixed(3)} and ${quick[i].toFixed(3)}`));
});

test('where you aim: with a target in reach both shots meet it, and the two hits set off one blast in four seconds; cloaked they hold fire', () => {
  const sim = flown('wayfarer');
  const foe = met(sim);
  const events = [], hold = () => { foe.alive = true; foe.arrive = null; foe.dmg.hull = foe.dmg.hullMax; foe.flight.velocity.set(0, 0, 0); foe.flight.position.set(4, 2, -120).applyQuaternion(sim.player.flight.quaternion).add(sim.player.flight.position); for (const e of sim.enemies) if (e !== foe) e.alive = false; return { keep: true, fire: true, throttle: 0 }; };
  events.push(...fly(sim, 9, hold));
  const blasts = events.filter((e) => e.type === 'twinBlast');
  assert.ok(blasts.length === 2 || blasts.length === 3, `${blasts.length} blasts in 9 s`);
  for (const b of blasts) assert.equal(b.radius, TWO_GUNS.wide);
  sim.player.cloaked = true;
  const { guns } = sim.twoGuns, before = guns.map((g) => g.fired);
  for (let i = 0; i < 90; i++) sim.twoGuns.step(DT, controls(sim, { fire: true }), sim.player.primary.shot);
  assert.deepEqual(guns.map((g) => g.fired), before);
});

test('the relic: found in the third chapter, one of those fitted at a time, saved, flown by the run; without it there is none of it', () => {
  assert.equal(CHAPTERS_OUT, 3);
  const done = (n) => ({ heard: 4 * n, done: n });
  assert.ok(!relicsOf(done(2)).includes('twoguns') && relicsOf(done(3)).includes('twoguns'));
  assert.equal(fitRelic({ ...startingProgress(3), voyage: done(2) }, 'twoguns').relic, undefined);
  const had = mergeProgress(JSON.parse(JSON.stringify(fitRelic({ ...startingProgress(3), voyage: done(3), relic: 'gatekey' }, 'twoguns'))));
  assert.equal(had.relic, 'twoguns');
  const run = createRun(3, [], 'wayfarer', 'compact', {}, null, [], [], '', null, null, [], undefined, voyageFor(had));
  assert.equal(sectorOptions(run).sector.twoGuns, true);
  assert.equal(sectorOptions({ ...run, voyage: { ...run.voyage, relic: 'gatekey' } }).sector.twoGuns, undefined);
  assert.equal(flown('wayfarer', { guns: false }).twoGuns, null);
});

test('drawn, they go where your ship is drawn: dropping in behind its place, hidden with it, and joined over its tail into a jump and the tunnel', async () => {
  const { Group, Object3D, PerspectiveCamera } = await import('three'), { createTwoGunsView } = await import('../src/render/twoguns.js');
  const sim = flown('wayfarer'), group = new Group(), ship = new Object3D(), camera = new PerspectiveCamera(), f = sim.player.flight, { joined } = berthOf(sim.player.plan);
  fly(sim, 3, () => ({}));
  const view = createTwoGunsView(sim, group, {}, () => ship), holders = [0, 1].map((i) => group.getObjectByName(`two guns ${i}`));
  const beside = () => holders.map((h) => h.position.clone().sub(ship.position).applyQuaternion(f.quaternion.clone().invert()));
  const there = sim.twoGuns.guns.map((g) => local(sim, g.pos));
  for (const back of [0, 280]) {
    ship.position.copy(f.position);
    view.update(1, DT, 1);
    ship.position.add(new Vector3(0, 0, back).applyQuaternion(f.quaternion));
    view.draw(camera);
    beside().forEach((at, i) => assert.ok(at.distanceTo(there[i]) < 1e-3, `${back} back: ${at.toArray()} for ${there[i].toArray()}`));
  }
  ship.visible = false;
  view.draw(camera);
  assert.ok(holders.every((h) => !h.visible));
  ship.visible = true;
  for (let i = 1; i <= 90; i++) {
    ship.position.copy(f.position).add(new Vector3(0, 0, -5 * i).applyQuaternion(f.quaternion));
    view.tow(i === 20 ? 0 : DT); // (a frame with no time in it: the first after a pause)
    if (i % 2) view.draw(camera);
  }
  assert.equal(sim.twoGuns.joined, 1);
  beside().forEach((at, i) => assert.ok(at.distanceTo(new Vector3((i * 2 - 1) * joined[0], joined[1], joined[2])) < 0.1, `${at.toArray()}`));
  assert.ok(holders.every((h) => h.visible && view.drawn.includes(h)));
  view.dispose();
});

test('another ship taken aboard a capital: they fly where that one has room', () => {
  const sim = flown('mattock');
  fly(sim, 3, () => ({}));
  sim.player.landing = { phase: 'aboard', cap: null };
  assert.equal(sim.changeShip(shipStats(startingProgress(3), 'starwake'), sim.loadout, []), true);
  sim.player.landing = null;
  fly(sim, 4, () => ({}));
  const { out } = berthOf(sim.player.plan);
  for (const g of sim.twoGuns.guns) assert.ok(Math.abs(g.side * g.x - out[0]) < 1, `${g.x.toFixed(2)} for ${out[0]}`);
});
