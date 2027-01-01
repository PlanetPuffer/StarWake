// The Bloom's shield walker (src/sim/bulwark.js): how it goes ahead of its pack, what its gate takes, its small missiles, and its flares.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BULWARK, BULWARK_COMES, PLATES, RACKS_OF, STERN, VOLLEY, plateShare } from '../src/sim/bulwark.js';
import { offWall } from '../src/gen/baseplan.js';
import { openAt } from '../src/sim/basevehicles.js';
import { shipHit } from '../src/sim/boss.js';
import { ON_TOWER } from '../src/sim/basefight.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { DT, controls } from './simkit.js';
import { footOf } from '../src/sim/groundcrew.js';
import { onto } from '../src/sim/packway.js';
import { BASES, baseSim, baseWith, offBulwark } from './basefightkit.js';

const assault = (o = {}) => baseSim({ by: 'bloom', size: 'assault', base: baseWith({}, { free: false }), sector: 8, ...o });
const shieldsOf = (sim) => sim.baseFight.packs.flatMap((p) => p.bells).filter((b) => b.bulwark);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** `sim` flown for `seconds` with nothing of theirs in the air, `each(sim, t, events)` after every step (true: enough); its events. */
function fly(sim, seconds, each = () => {}) {
  const told = [];
  for (let i = 0; i < seconds / DT; i++) {
    for (const e of sim.enemies) if (!e.ofLanding && !e.grounded && !e.friendly) e.alive = false;
    sim.step(DT, controls(sim));
    const now = sim.drainEvents();
    told.push(...now);
    if (each(sim, i * DT, now) === true) break;
  }
  return told;
}
/** …till the first one is out of its pod: that one, its pack beside it. */
function first(sim) {
  let b = null;
  fly(sim, 60, () => { b = shieldsOf(sim).find((s) => s.climbs === 0) ?? null; return b !== null; });
  assert.ok(b, 'one comes out of the first wave');
  return b;
}
const ahead = (b, far, up = 0, turn = 0) => b.ship.flight.position.clone().add(new Vector3(-Math.sin(b.yaw + turn) * far, up, -Math.cos(b.yaw + turn) * far));

test('one pod of a wave bears one, in the place of four soldiers (three of a pod of four), from sector 7, never in a raid, and no more than two are out at once', () => {
  for (const [sector, each, size, instead] of [[8, 6, 'assault', BULWARK_COMES.for], [7, 4, 'assault', 3], [8, 6, 'siege', 4]]) {
    const sim = assault({ sector, size, seed: 2 });
    let most = 0;
    fly(sim, 200, () => { most = Math.max(most, shieldsOf(sim).filter((b) => b.ship.alive).length); });
    const packs = sim.baseFight.packs.filter((p) => p.all), with1 = packs.filter((p) => p.bells.some((b) => b.bulwark));
    assert.ok(with1.length >= 2 && most <= BULWARK_COMES.most, `${with1.length} of ${packs.length} packs, ${most} at once`);
    for (const p of packs) {
      assert.equal(p.bells.reduce((n, b) => n + b.counts, 0), each, 'as many as without');
      assert.ok(p.bells.filter((b) => b.bulwark).length <= 1);
      if (p.bears) assert.ok(p.bells[0].bulwark && p.bells[0].counts === instead && p.bells.length === each - instead + 1, 'it is the first out');
    }
  }
  for (const o of [{ sector: 6 }, { size: 'raid', sector: 12 }]) {
    const sim = assault(o);
    fly(sim, 60);
    assert.ok(sim.baseFight.packs.length > 0 && shieldsOf(sim).length === 0);
  }
});

test('from ahead its gate takes most of a shot; from behind, the side and above none; a missile or a burst goes past it', () => {
  const sim = assault(), b = first(sim), { ship } = b, at = ship.flight.position;
  const share = (from, past) => plateShare(ship, at.clone().sub(from), null, past);
  assert.equal(share(ahead(b, 80)), PLATES.lets);
  assert.equal(share(ahead(b, 80, 20, 0.7)), PLATES.lets);
  for (const from of [ahead(b, -80), ahead(b, 80, 0, 1.5), ahead(b, 80, 0, -1.5), ahead(b, 40, 80)]) assert.equal(share(from), 1);
  assert.equal(share(ahead(b, 80), true), 1);
  const hit = (from) => {
    const was = ship.dmg.hull;
    sim.projectiles.spawn({ pos: from, vel: at.clone().sub(from).normalize().multiplyScalar(400), damage: 10, owner: 'player', source: sim.player.id, life: 1, radius: 0.5 });
    fly(sim, 0.15);
    return was - ship.dmg.hull;
  };
  const before = hit(ahead(b, 30)), behind = hit(ahead(b, -30));
  assert.ok(before > 0 && Math.abs(before / behind - PLATES.lets) < 0.02, `${before} from ahead, ${behind} from behind`);
});

test('it goes ahead of its pack at a walk, no soldier overtaking it on the open ground, through no wall that stands nor any building', () => {
  const sim = assault({ base: BASES.small, seed: 3 }), b = first(sim), { pack } = b;
  let apart = 0, n = 0, was = b.ship.flight.position.clone();
  fly(sim, 45, () => {
    const { position: p } = b.ship.flight, others = pack.bells.filter((o) => o !== b && o.ship.alive && o.climbs === 0);
    if (!b.ship.alive) return true;
    assert.ok(flat(p, was) <= BULWARK.speed * 1.3 * DT + 0.02, `${flat(p, was) / DT} a second`);
    was = p.clone();
    if (!b.aim && !b.off && others.length) { apart += others.reduce((s, o) => s + (o.ship.flight.position.x - p.x) * Math.sin(b.yaw) + (o.ship.flight.position.z - p.z) * Math.cos(b.yaw), 0) / others.length; n++; }
    if (pack.section?.alive) assert.ok(offWall(p.x, p.z) > 5 + BULWARK.nose - 2.2);
    if (!b.off) assert.ok(openAt(p.x, p.z, 4));
    return false;
  });
  assert.ok(n > 100 && apart / n > 13, `they come ${apart / n} behind it`);
});

test('stunned, or back from a gun, its place waits for it: its pack never gets ahead of it, and it goes round what stands there', () => {
  const sim = assault({ base: BASES.small, seed: 4 });
  for (const { ship } of sim.baseFight.guns.guns) ship.ai.power = 0;
  const b = first(sim), { pack } = b;
  let past = 0, n = 0, left = null, went = Infinity;
  fly(sim, 60, (_, t) => {
    if (!b.ship.alive) return true;
    b.ship.dmg.hull = b.ship.dmg.hullMax;
    if (Math.floor(t / 12) !== Math.floor((t - DT) / 12)) b.ship.stun = 4;
    if (b.off || b.aim) [left, went] = [b.ship.flight.position.clone(), Infinity]; // (where the gun stood; its pack goes on without it meanwhile)
    if (b.off || b.aim || b.ship.stun > 0) return false;
    const { position: p } = b.ship.flight;
    assert.ok(left || b.short < 12, `${b.short} behind its place`); // (back from a gun it has a way to go: its place waits for it)
    if (offWall(p.x, p.z) > 12 && !(left && flat(left, p) < 14)) assert.ok(openAt(p.x, p.z, 3), `in what stands at ${p.x}, ${p.z}`);
    if (left && pack.far > went) assert.ok(onto(pack.way.went, pack.way.laid, pack.far) <= b.far - BULWARK.ahead + 1 + 1e-6, 'its pack went on before it was in front again');
    went = pack.far;
    if (!left) for (const o of pack.bells) if (o !== b && o.ship.alive && o.climbs === 0) { n++; if ((o.ship.flight.position.x - p.x) * Math.sin(b.yaw) + (o.ship.flight.position.z - p.z) * Math.cos(b.yaw) < -2) past++; }
    return false;
  });
  assert.ok(n > 165 * (pack.bells.length - 1) && past === 0, `${past} of ${n} ahead of it`);
});

test('short of the wall it always comes to send its missiles, with its pack or alone', () => {
  for (const seed of [3, 5, 6]) for (const alone of [false, true]) {
    const sim = assault({ base: BASES.small, seed }), waited = new Map();
    for (const { ship } of sim.baseFight.guns.guns) ship.ai.power = 0;
    fly(sim, 120, () => {
      for (const { section, bells } of sim.baseFight.packs) {
        if (section) section.dmg.hull = section.dmg.hullMax;
        for (const o of bells) { if (o.bulwark) o.ship.dmg.hull = o.ship.dmg.hullMax; else if (alone && o.climbs === 0) o.ship.alive = false; else o.wait = 9; }
      }
      for (const b of shieldsOf(sim)) if (b.ship.alive && b.climbs === 0 && !b.off && !b.aim && offWall(b.ship.flight.position.x, b.ship.flight.position.z) < 58) { waited.set(b, (waited.get(b) ?? 0) + DT); assert.ok(waited.get(b) < 12, `seed ${seed}: stands before the wall and sends nothing`); }
    });
    assert.ok(waited.size > 0);
  }
});

test('it never runs after a gun that drives: once at a gun it stays at it till that falls, and its place never goes far back', () => {
  let picks = 0;
  for (const [base, seed] of [[BASES.third, 3], [BASES.full, 5]]) {
    const sim = assault({ base, seed }), had = new Map();
    fly(sim, 140, () => {
      for (const b of shieldsOf(sim)) if (b.ship.alive && b.climbs === 0) {
        b.ship.dmg.hull = b.ship.dmg.hullMax;
        const was = had.get(b);
        if (b.gun && b.gun !== was) { picks++; assert.ok(!['rocketcarrier', 'repairrig'].includes(b.gun.role)); assert.ok(!was?.alive, `left a ${was?.role} that stood`); }
        if (b.gun) had.set(b, b.gun);
      }
    });
  }
  assert.ok(picks > 0);
});

test('it goes at the nearest gun it can get at, or at the wall, gate first, and that gives in the end', () => {
  const sim = assault({ base: baseWith({ o1: 'popup', o2: 'popup', o3: 'popup', o4: 'popup', o5: 'popup', o6: 'popup' }), seed: 1 });
  for (const { ship } of sim.baseFight.guns.guns) { ship.ai.power = 0; ship.dmg.hull = ship.dmg.hullMax = 500; } // (they do it no harm here, and stand its soldiers' fire till it is there)
  const at = new Set(), kinds = new Set(), broke = new Set();
  fly(sim, 300, () => {
    for (const b of shieldsOf(sim)) {
      if (!b.ship.alive || !b.aim || b.settles < 1) continue;
      const p = b.ship.flight.position, q = b.aim.flight.position;
      at.add(b.aim);
      kinds.add(b.aim.stand?.kind ?? 'gun');
      if (!b.aim.stand) assert.ok((-Math.sin(b.yaw) * (q.x - p.x) - Math.cos(b.yaw) * (q.z - p.z)) / flat(p, q) > 0.9, 'gate first');
    }
    for (const e of at) if (!e.alive) broke.add(e);
    return kinds.has('wall') && kinds.has('gun') && broke.size > 1;
  });
  assert.ok(kinds.has('wall') && kinds.has('gun'), [...kinds].join());
  assert.ok(broke.size > 1, `${at.size} gone at, ${broke.size} broken`);
});

const HALF = 3.4; // half a soldier
/** How near a soldier of any pack is to a bulwark, or to what is left of one (`dead`: when it was lost), between their sides: on the open ground, and by the wall; `[open, wall]`. */
function gaps(sim, dead = new Map()) {
  const least = [Infinity, Infinity], bells = sim.baseFight.packs.flatMap((p) => p.bells);
  for (const b of bells.filter((o) => o.bulwark && (o.ship.alive ? o.climbs === 0 : sim.time - dead.get(o) < o.lies + 4))) {
    for (const { ship, bulwark, climbs } of bells) {
      if (bulwark || !ship.alive || climbs > 0 || ship.under) continue; // (a digger goes by below it)
      const { x, z } = ship.flight.position, k = offWall(x, z) < 38 ? 1 : 0;
      least[k] = Math.min(least[k], offBulwark(b, x, z) - HALF);
    }
  }
  return least;
}
/** An assault whose soldiers nothing shoots, its first bulwark lost `at` units on from where its pack began (the wall in its way with it, past `opens`): flown till its pack is past what is left of it. */
function lose(seed, at, { opens = false, climbing = false, stun = false } = {}) {
  const sim = assault({ base: BASES.small, seed }), dead = new Map(), least = [Infinity, Infinity];
  const behind = new Map(); // (s each soldier has been far from its place)
  let b = null, still = 0, longest = 0, was = 0;
  const halted = ({ section, far, lane, halt }) => section?.alive && far >= lane.went[lane.breach] - halt - 0.2;
  fly(sim, 200, () => {
    const bells = sim.baseFight.packs.flatMap((p) => p.bells);
    for (const { ship } of bells) if (ship.alive) ship.dmg.hull = ship.dmg.hullMax;
    b ??= bells.find((o) => o.bulwark && (climbing ? o.climbs > 0 && o.climbs < 1.5 : o.climbs === 0 && o.pack.all && o.pack.far > o.pack.lane.went[o.pack.start] + at)) ?? null;
    if (!b) return false;
    if (!dead.has(b)) { b.ship.alive = false; dead.set(b, sim.time); }
    const { pack } = b, on = sim.time - dead.get(b);
    if (opens && pack.section?.alive) pack.section.dmg.hull = Math.min(pack.section.dmg.hull, 1);
    if (stun && on > 2 && on < 2.1) pack.bells.at(-1).ship.stun = 3;
    if (on > (climbing ? 2 : 0)) gaps(sim, dead).forEach((d, k) => { least[k] = Math.min(least[k], d); });
    for (const o of pack.bells) if (!o.bulwark && o.ship.alive) { behind.set(o, o.short > 11 ? (behind.get(o) ?? 0) + DT : 0); longest = Math.max(longest, behind.get(o)); }
    still = pack.all && pack.far === was && !halted(pack) ? still + DT : 0;
    longest = Math.max(longest, still);
    was = pack.far;
    return pack.there || (halted(pack) && on > 22);
  });
  return { sim, b, least, longest, past: b.pack.there || halted(b.pack) };
}

test('round one that stands at a gun as well: none of them is left behind there', () => {
  const sim = assault({ base: baseWith({ o1: 'popup', o2: 'popup', o3: 'popup', o4: 'popup', o5: 'popup', o6: 'popup' }), seed: 1 }), behind = new Map();
  for (const { ship } of sim.baseFight.guns.guns) { ship.ai.power = 0; ship.dmg.hull = ship.dmg.hullMax = 500; }
  let stood = 0;
  fly(sim, 160, () => {
    for (const b of sim.baseFight.packs.flatMap((p) => p.bells)) {
      if (b.bulwark) stood += b.aim && b.gun ? DT : 0;
      else if (b.ship.alive && b.climbs === 0) behind.set(b, b.short > 11 ? (behind.get(b) ?? 0) + DT : 0);
      assert.ok(!(behind.get(b) > 12), `at ${sim.time} s one is ${b.short} from its place`);
    }
    return sim.baseFight.over;
  });
  assert.ok(stood > 30);
});

test('a pack that has gone round something halts as far short of a wall that stands, on the ground, and its bulwark goes on by itself', () => {
  const sim = assault({ base: BASES.small, seed: 3 }), b = first(sim), { pack } = b, { lane, halt } = pack;
  for (const { ship } of sim.baseFight.guns.guns) { ship.ai.power = 0; b.passed.add(ship); }
  // A way round, as packway.js makes one: out to a side and back between two places of its lane, longer by twice `side`, each corner `laid` where the lane has it.
  const side = 20, i = lane.went.findIndex((w) => w > pack.far), [a, c] = [lane.points[i - 1], lane.points[i]], run = lane.went[i] - lane.went[i - 1];
  const nx = -(c.z - a.z) / run, nz = (c.x - a.x) / run, k = (pack.far - lane.went[i - 1]) / run, from = { x: a.x + (c.x - a.x) * k, z: a.z + (c.z - a.z) * k };
  const points = [...lane.points.slice(0, i), from, { x: from.x + nx * side, z: from.z + nz * side }, { x: c.x + nx * side, z: c.z + nz * side }, ...lane.points.slice(i)];
  const laid = [...lane.went.slice(0, i), pack.far, pack.far, lane.went[i], ...lane.went.slice(i)];
  const went = [0];
  for (let j = 1; j < points.length; j++) went.push(went[j - 1] + flat(points[j], points[j - 1]));
  Object.assign(pack, { way: { ...lane, points, went, laid }, end: went.at(-1) });
  const stop = onto(laid, went, lane.went[lane.breach]) - halt; // (along its way)
  let atWall = false, was = -1, still = 0, held = 0;
  fly(sim, 120, () => {
    pack.section.dmg.hull = pack.section.dmg.hullMax;
    for (const { ship } of pack.bells) if (ship.alive) ship.dmg.hull = ship.dmg.hullMax;
    // Held up for a while where its way, but not yet its lane, has brought it as far as it will halt: its bulwark waits for it.
    if (held < 8 && pack.far > lane.went[lane.breach] - halt - 1 && pack.far < stop - 10) held += DT;
    pack.all = !(held > 0 && held < 8);
    still = pack.all && pack.far === was ? still + DT : 0;
    was = pack.far;
    if (pack.far < stop - 1.5) assert.ok(b.far <= onto(went, laid, pack.far) + BULWARK.ahead + 1e-6, `it goes on to ${b.far} with its pack ${stop - pack.far} short of halting`);
    atWall ||= b.aim === pack.section;
    return atWall && still > 3;
  });
  assert.ok(held >= 8 && still > 3, 'it was held up, and halts');
  // On the ground: from where it stands, corner to corner of its way, to the place in the wall.
  const gap = lane.points[lane.breach], to = points.indexOf(gap), next = went.findIndex((w) => w > pack.far), j = (pack.far - went[next - 1]) / (went[next] - went[next - 1]);
  const at = { x: points[next - 1].x + (points[next].x - points[next - 1].x) * j, z: points[next - 1].z + (points[next].z - points[next - 1].z) * j };
  let short = flat(at, points[next]);
  for (let n = next; n < to; n++) short += flat(points[n], points[n + 1]);
  assert.ok(Math.abs(short - halt) < 0.5, `${short} short of the wall, not ${halt}`);
  assert.ok(atWall, 'its bulwark goes on by itself');
});

test('they go round what is left of one, wherever it fell, and it holds none of them up for long', () => {
  for (const [seed, at, how] of [[2, 10], [2, 40, { stun: true }], [2, 190, { opens: true }], [3, 190, { opens: true }], [3, 250, { opens: true }], [3, 300, { opens: true }], [6, 145, { opens: true }], [5, 175, { opens: true }], [2, 0, { climbing: true }]]) {
    const { least, longest, past } = lose(seed, at, how);
    assert.ok(past, `seed ${seed}, ${at} on: its pack goes on without it`);
    assert.ok(longest < 10, `seed ${seed}, ${at} on: held up ${longest} s`);
    assert.ok(least[0] > 0 && least[1] > 0, `seed ${seed}, ${at} on: ${least}`);
  }
});

/** `role` of the base's, put at (x, z) as if it had driven there, for good. */
function parked(sim, role, x, z) {
  const e = sim.enemies.find((o) => o.alive && o.friendly && o.role === role);
  e.flight.position.set(x, sim.terrain.surfaceAt(x, z) + e.plan.foot, z);
  e.stun = Infinity;
  e.ai.drive.way.length = 0;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  return e;
}
/** How far the body of `b` is from the middle of `e`. */
function bodyOff(b, e) {
  const p = b.ship.flight.position, dx = e.flight.position.x - p.x, dz = e.flight.position.z - p.z, sin = Math.sin(b.yaw), cos = Math.cos(b.yaw), on = -dx * sin - dz * cos, by = Math.abs(dx * cos - dz * sin);
  return Math.hypot(Math.max(0, on - BULWARK.nose, -STERN - on), Math.max(0, by - BULWARK.half));
}
test('it goes round what drives for the base where that has parked, on its lane or on its way to a gun', () => {
  for (const role of ['rocketcarrier', 'repairrig']) for (const gun of [false, true]) {
    const sim = assault({ seed: 2, base: BASES.full }), b = first(sim), p = b.ship.flight.position;
    for (const o of sim.baseFight.packs.flatMap((k) => k.bells)) if (o !== b) o.ship.alive = false;
    if (gun) fly(sim, 60, () => { b.ship.dmg.hull = b.ship.dmg.hullMax; return b.gun && flat(b.gun.flight.position, p) > VOLLEY.off + 25; }); else for (const { ship } of sim.baseFight.guns.guns) b.passed.add(ship);
    assert.ok(!gun || b.gun, 'it has a gun to go at');
    const from = p.clone(), on = gun ? b.gun.flight.position.clone().sub(p).setY(0).normalize() : null, { points, went } = b.pack.lane, i = went.findIndex((w) => w > b.far + 20);
    const car = gun ? parked(sim, role, p.x + on.x * 22, p.z + on.z * 22) : parked(sim, role, points[i].x, points[i].z), past = flat(from, car.flight.position) + (gun ? 5 : 12), half = footOf(car);
    let near = Infinity, far = 0;
    fly(sim, 25, () => { b.ship.dmg.hull = b.ship.dmg.hullMax; near = Math.min(near, bodyOff(b, car)); far = flat(from, p); return far > past; });
    assert.ok(near > half && far > past, `${role}${gun ? ', at a gun' : ''}: ${near.toFixed(1)} off its middle, half ${half.toFixed(1)}; ${far.toFixed(1)} of ${past.toFixed(1)} on`);
  }
});

test('between two that have parked too near each other for it, it does not go: round both', () => {
  for (const [role, other] of [['rocketcarrier', 'repairrig'], ['repairrig', 'rocketcarrier']]) for (const side of [-1, 1]) {
    const sim = assault({ seed: 2, base: BASES.full }), b = first(sim), p = b.ship.flight.position, from = p.clone(), { points, went } = b.pack.lane, i = went.findIndex((w) => w > b.far + 22);
    for (const o of sim.baseFight.packs.flatMap((k) => k.bells)) if (o !== b) o.ship.alive = false;
    for (const { ship } of sim.baseFight.guns.guns) b.passed.add(ship);
    const { x, z } = points[i], far = flat(p, points[i]), nx = (-(z - p.z) / far) * side, nz = ((x - p.x) / far) * side;
    const cars = [parked(sim, role, x - 5 * nx, z - 5 * nz), parked(sim, other, x + 20 * nx, z + 20 * nz)], near = [Infinity, Infinity];
    fly(sim, 25, () => { b.ship.dmg.hull = b.ship.dmg.hullMax; cars.forEach((car, k) => { near[k] = Math.min(near[k], bodyOff(b, car)); }); return flat(from, p) > far + 12; });
    assert.ok(flat(from, p) > far + 12 && near.every((n, k) => n > footOf(cars[k])), `${role}, ${side}: ${near.map((n) => n.toFixed(1))} off them, ${flat(from, p).toFixed(1)} of ${(far + 12).toFixed(1)} on`);
  }
});

/** How near what is built (units, 12 at most) a place is. */
function roomAt(x, z) {
  let lo = 0, hi = 12;
  if (openAt(x, z, hi)) return hi;
  while (hi - lo > 0.02) { const half = (lo + hi) / 2; if (openAt(x, z, half)) lo = half; else hi = half; }
  return lo;
}
/** The first bulwark of battle `seed`, which goes at no gun; null: none gets out of its pod there. */
function alone(seed) {
  const sim = assault({ seed, base: BASES.full });
  let b = null;
  fly(sim, 130, () => { b = shieldsOf(sim).find((s) => s.climbs === 0) ?? null; return b !== null; });
  for (const { ship } of sim.baseFight.guns.guns) b?.passed.add(ship);
  return b && { sim, b };
}
/** That one put down on its lane 40 short of the point `far` along it, the section of wall down if that is inside; which point of the lane that is. */
function putShort({ sim, b }, far) {
  const { lane } = b.pack, { points, went, breach } = lane, i = went.findIndex((w) => w >= far), k = Math.max(1, went.findIndex((w) => w >= far - 40)), p = b.ship.flight.position;
  if (i > breach) b.pack.section.alive = false;
  Object.assign(b, { far: went[k], i: k, short: 0, yaw: Math.atan2(points[k - 1].x - points[k].x, points[k - 1].z - points[k].z), aim: null, settles: 0, opens: false, sends: 0, wait: 0, missiles: [] });
  b.pack.far = Math.max(b.pack.far, went[k] - BULWARK.ahead);
  b.pack.stop = undefined;
  p.set(points[k].x, sim.terrain.surfaceAt(points[k].x, points[k].z) + BULWARK.over, points[k].z);
  b.ship.flight.velocity.set(0, 0, 0);
  return i;
}
/** That one put down on its lane 40 short of `role`, which has parked `far` along that, `by` to a side of it (or `at` a place), the section of wall down if that is inside; then till it is by, or its missiles get at that: how it went. */
function putBy({ sim, b }, role, far, by = 0, at = null) {
  const { points, went } = b.pack.lane, i = putShort({ sim, b }, far), p = b.ship.flight.position, a = points[i], q = points[i + 1], l = flat(a, q);
  const car = parked(sim, role, at?.x ?? a.x - ((q.z - a.z) / l) * by, at?.z ?? a.z + ((q.x - a.x) / l) * by), half = footOf(car), hull = car.dmg.hull, end = went.at(-1);
  let near = Infinity, room = 12, goes = false, sent = 0;
  fly(sim, 75, (_, t, events) => {
    for (const o of sim.baseFight.packs.flatMap((pack) => pack.bells)) if (o !== b) o.ship.alive = false;
    b.ship.dmg.hull = b.ship.dmg.hullMax;
    near = Math.min(near, bodyOff(b, car) - half);
    if (Math.round(t / DT) % 6 === 0) room = Math.min(room, roomAt(p.x, p.z));
    sent += events.filter((e) => e.type === 'bulwarkMissile').length;
    goes = b.far > Math.min(far + 20, end - 1) || b.settles === 1 && b.aim !== car;
    return goes || car.dmg.hull < hull;
  });
  const hit = car.dmg.hull < hull;
  sim.enemies.find((e) => e === car).flight.position.set(0, -500, 0); // (out of the way again)
  return { near, room, goes, hit, sent };
}
test('inside the wall too it goes round what has parked on its lane, off the buildings, and where there is no room it halts and fires at that', () => {
  for (const [seed, role, x, z] of [[5, 'repairrig', -226, -7], [5, 'rocketcarrier', -195, -2], [3, 'rocketcarrier', 165, -138]]) {
    const one = alone(seed), { points, went } = one.b.pack.lane, i = points.reduce((best, p, k) => (flat(p, { x, z }) < flat(points[best], { x, z }) ? k : best), 0);
    const { near, room, goes, hit } = putBy(one, role, went[i], 0, { x, z });
    assert.ok(near > 0, `seed ${seed}: ${near.toFixed(1)} off the ${role}`);
    assert.ok(room > BULWARK.half, `seed ${seed}: its middle ${room.toFixed(1)} off a building`);
    assert.ok(goes || hit, `seed ${seed}: it gets by, or at it`);
  }
});

test('before one it has no way round it stands till that is gone; one that lasts, or that none of its missiles gets at, holds up neither its pack nor its fire', () => {
  for (const how of ['falls', 'lasts', 'sheltered']) {
    const one = alone(3), { sim, b } = one, { went, points } = one.b.pack.lane, far = went[points.reduce((best, p, k) => (flat(p, { x: 165, z: -138 }) < flat(points[best], { x: 165, z: -138 }) ? k : best), 0)], p = b.ship.flight.position;
    putBy(one, 'repairrig', far); // (till its first missile gets there)
    const car = parked(sim, 'repairrig', points[went.indexOf(far)].x, points[went.indexOf(far)].z), from = p.clone(), at = b.far, aims = new Set();
    if (how === 'sheltered') sim.standing.push({ alive: true, radius: car.radius + 8, flight: car.flight, dmg: car.dmg, stand: { kind: 'shell' } });
    Object.assign(b, { aim: null, sees: null, held: null });
    const on = (seconds) => fly(sim, seconds, () => { for (const o of sim.baseFight.packs.flatMap((pack) => pack.bells)) if (o !== b) o.ship.alive = false; b.ship.dmg.hull = b.ship.dmg.hullMax; aims.add(b.aim === car ? 'it' : b.aim?.stand?.kind ?? 'none'); });
    on(how === 'sheltered' ? 4 : 12);
    assert.ok(flat(p, from) < 1 && b.far === at, `${how}: it stands`);
    assert.deepEqual([aims.has('it'), b.off], how === 'sheltered' ? [false, true] : [true, false], `${how}: what it is at`);
    if (how === 'falls') {
      car.alive = false;
      on(12);
      assert.ok(b.far > at + 20 && flat(p, from) > 20 && !b.off, `${how}: on again, ${(b.far - at).toFixed(1)}`);
      continue;
    }
    on(12);
    assert.ok(flat(p, from) < 1 && b.off && aims.has('tower') && b.aim !== car, `${how}: ${[...aims]}`);
    assert.ok(b.missiles.length > 0 || b.wait > 0, `${how}: it sends them up`);
  }
});

for (const [how, does] of [['goes there', 'it walks on'], ['goes by', 'it waits till that is past'], ['comes to stand', 'it fires at it once it has']]) {
  test(`where it has no way round, for a vehicle that ${how} ${does}`, () => {
    const { sim, b } = alone(3), { went, points } = b.pack.lane, spot = points.reduce((best, p, k) => (flat(p, { x: 165, z: -138 }) < flat(points[best], { x: 165, z: -138 }) ? k : best), 0), at = points[spot], on = points[spot + 1];
    const l = flat(at, on), nx = -(on.z - at.z) / l, nz = (on.x - at.x) / l, off = { 'goes there': 157, 'goes by': 6, 'comes to stand': 30 }[how], p = b.ship.flight.position;
    putShort({ sim, b }, went[spot]);
    const car = parked(sim, 'repairrig', at.x + nx * off, at.z + nz * off), half = footOf(car), { way } = car.ai.drive;
    car.stun = 0;
    way.push({ x: at.x, z: at.z });
    let by = off, near = Infinity, stood = 0, aims = 0, left = false, held = 0;
    fly(sim, 75, () => {
      for (const o of sim.baseFight.packs.flatMap((pack) => pack.bells)) if (o !== b) o.ship.alive = false;
      b.ship.dmg.hull = b.ship.dmg.hullMax;
      near = Math.min(near, bodyOff(b, car) - half);
      if (how === 'goes by' && flat(p, at) < 32) by -= (by > -3 ? 0.5 : 4) * DT; // (slowly: 18 s in its way)
      if (how === 'comes to stand') by = Math.max(0, by - 4 * DT);
      car.flight.position.set(at.x + nx * by, sim.terrain.surfaceAt(at.x + nx * by, at.z + nz * by) + car.plan.foot, at.z + nz * by);
      way.length = 0;
      car.stun = car.ai.drive.waits = 0;
      if (by > 0 || how === 'goes by') way.push(how === 'goes by' ? { x: at.x - nx * 157, z: at.z - nz * 157 } : { x: at.x, z: at.z }); else car.stun = Infinity;
      if (b.aim === car && way.length > 0) aims++;
      if (way.length > 0) { left ||= b.off; held = Math.max(held, b.held?.s ?? 0); if (Math.hypot(b.ship.flight.velocity.x, b.ship.flight.velocity.z) < 0.3) stood += DT; }
      return b.far > went[spot] + 20 || car.dmg.hull < car.dmg.hullMax;
    });
    const what = `${how}: ${near.toFixed(1)} off it, stood ${stood.toFixed(1)} s`;
    assert.ok(aims === 0 && !left && (how !== 'goes there' || held === 0), `${what}: at it ${aims} steps, its pack left ${left}, held up ${held} s`);
    if (how === 'comes to stand') assert.ok(near > 0 && car.dmg.hull < car.dmg.hullMax, `${what}: then it fires at it`);
    else assert.ok(b.far > went[spot] + 20, `${what}: it gets on`);
    if (how === 'goes there') assert.ok(stood < 2, what);
    if (how === 'goes by') assert.ok(near > 0 && stood > 5, `${what}: it waits for that`);
  });
}

test('round one that has parked it goes on that side it has room on, though another is on its way to there', () => {
  for (const [seed, far, x, z] of [[3, 432, 170.2, -141.3], [7, 359, 224.3, -53.2], [6, 357, 222.6, 46.1]]) {
    const one = alone(seed), { sim, b } = one, { points, went } = b.pack.lane, i = putShort(one, far), a = points[i], q = points[i + 1], l = flat(a, q), by = seed === 6 ? -7 : 7, p = b.ship.flight.position;
    const car = parked(sim, 'rocketcarrier', a.x - ((q.z - a.z) / l) * by, a.z + ((q.x - a.x) / l) * by), rig = parked(sim, 'repairrig', 0, -500), { drive } = rig.ai;
    let stood = 0, aims = 0, near = Infinity, there = Infinity;
    fly(sim, 30, (_, t) => {
      for (const o of sim.baseFight.packs.flatMap((pack) => pack.bells)) if (o !== b) o.ship.alive = false;
      b.ship.dmg.hull = b.ship.dmg.hullMax;
      rig.stun = drive.waits = drive.way.length = 0;
      rig.flight.position.set(0, -500, -500);
      drive.way.push({ x, z });
      [near, there] = [Math.min(near, bodyOff(b, car) - footOf(car)), Math.min(there, flat(p, { x, z }))];
      aims += b.aim === car;
      if (t > 3 && Math.hypot(b.ship.flight.velocity.x, b.ship.flight.velocity.z) < 0.3) stood += DT;
      return b.far > far + 20;
    });
    assert.ok(b.far > far + 20 && near > 0 && there < 3, `seed ${seed}: by, ${near.toFixed(1)} off it, ${there.toFixed(1)} off where the other goes`);
    assert.ok(aims === 0 && stood < 1, `seed ${seed}: it never halts for it: ${stood.toFixed(1)} s, ${aims} steps at it`);
  }
});

/** The first bulwark of battle 3, 40 short of a place on its lane with no room beside it, and `cars` about that, each where its `at(t)` says: `by` to a side of the lane, `on` farther along it, `drives`, `gone`: shot down; for
 * `seconds`: what it did, step by step, and from when it got no farther. `meet(one, fleet)`: before that begins; `each`: after every step. */
function before(cars, seconds, { meet = () => {}, each = () => {} } = {}) {
  const one = alone(3), { sim, b } = one, { went, points } = b.pack.lane, spot = points.reduce((best, p, k) => (flat(p, { x: 165, z: -138 }) < flat(points[best], { x: 165, z: -138 }) ? k : best), 0), at = points[spot], on = points[spot + 1];
  const l = flat(at, on), ux = (on.x - at.x) / l, uz = (on.z - at.z) / l, p = b.ship.flight.position, v = b.ship.flight.velocity, log = [];
  putShort(one, went[spot]);
  const fleet = cars.map(({ role }) => parked(sim, role, at.x, at.z)), place = (t) => fleet.forEach((car, i) => {
    const { by = 0, on: far = 0, drives = false, gone = false } = cars[i].at(t), { way } = car.ai.drive, x = at.x + ux * far - uz * by, z = at.z + uz * far + ux * by;
    if (gone) { car.alive = false; return; }
    car.flight.position.set(x, sim.terrain.surfaceAt(x, z) + car.plan.foot, z);
    way.length = 0;
    car.ai.drive.waits = 0;
    car.stun = drives ? 0 : Infinity;
    if (drives) way.push({ x, z });
  });
  place(0);
  meet(one, fleet);
  let near = Infinity, sent = 0, from = null;
  fly(sim, seconds, (_, t, events) => {
    for (const o of shieldsOf(sim).concat(sim.baseFight.packs.flatMap((pack) => pack.bells))) if (!o.bulwark) o.ship.alive = false;
    for (const o of shieldsOf(sim)) o.ship.dmg.hull = o.ship.dmg.hullMax;
    for (const car of fleet) if (car.alive) near = Math.min(near, bodyOff(b, car) - footOf(car));
    sent += events.filter((e) => e.type === 'bulwarkMissile' && e.id === b.ship.id).length;
    const pace = Math.hypot(v.x, v.z);
    if (t > 3 && b.far === log.at(-1).far) from ??= t;
    log.push({ t, pace, sent, off: b.off, far: b.far, aim: fleet.includes(b.aim) ? 'car' : b.aim?.stand?.kind ?? null, x: p.x, z: p.z });
    place(t + DT);
    return each(one, t);
  });
  assert.ok(near > 0 && from !== null, `it stands before them, ${near.toFixed(1)} off`);
  const when = (is) => log.find((s) => s.t >= from && is(s))?.t - from, turns = log.filter((s, i) => i > 0 && s.off !== log[i - 1].off).length;
  return { ...one, log, from, turns, fleet, on: (s) => log.find((o) => o.t >= from + s), when, far: went[spot] };
}
const inPlace = (t) => ({ drives: t % 8 >= 6 }); // (it stands 6 s, drives 2 s where it is, and so on)
const MOVES = {
  'one that stands and drives by turns, where it is': [{ role: 'repairrig', at: inPlace }],
  'one that has parked and another that stands and drives by turns': [{ role: 'rocketcarrier', at: () => ({ on: 9 }) }, { role: 'repairrig', at: inPlace }],
  'one that only ever drives where it is': [{ role: 'repairrig', at: () => ({ drives: true }) }],
  'one that lasts': [{ role: 'repairrig', at: () => ({}) }],
};
for (const [what, cars] of Object.entries(MOVES)) test(`held up 20 s in all, by ${what}, it goes on with its marks from there, its pack without it, for good`, () => {
  const { log, from, when, turns } = before(cars, 75), off = when((s) => s.off), marks = when((s) => s.aim === 'tower');
  assert.ok(off > 19 && off < 21.5, `its pack goes on without it after ${off} s`);
  assert.ok(marks >= off - 2 * DT && marks < off + 0.5, `it turns to the tower after ${marks} s`);
  const then = log.filter((s) => s.t > from + marks + 0.5);
  assert.ok(turns === 1 && then.every((s) => s.aim === 'tower' && s.pace < 0.3), `and stays at that: ${turns} turns, ${then.filter((s) => s.aim !== 'tower').length} steps not`);
  assert.ok(then.at(-1).sent - then[0].sent >= 12, `${then.at(-1).sent - then[0].sent} sent at it`);
  assert.equal(log.some((s) => s.aim === 'car'), what !== 'one that only ever drives where it is', 'it fires at what stands there, never at what only drives');
});

test('one that none of its missiles gets at holds it up no longer for driving now and then', () => {
  const shell = ({ sim }, [car]) => sim.standing.push({ alive: true, radius: car.radius + 8, flight: car.flight, dmg: car.dmg, stand: { kind: 'shell' } });
  const { when, turns, log, from } = before([{ role: 'repairrig', at: inPlace }], 40, { meet: shell }), off = when((s) => s.off);
  assert.ok(off < 2.5 && turns === 1, `its pack goes on without it after ${off} s, ${turns} turns`);
  assert.ok(log.filter((s) => s.t > from + off + 0.1).every((s) => s.aim === 'tower'), 'it is at the tower from then on');
});

test('another that comes to stand there as the first is shot down gets no new 20 s', () => {
  const { when, log, from } = before([{ role: 'repairrig', at: (t) => (t > 20 ? { gone: true } : {}) }, { role: 'rocketcarrier', at: (t) => (t > 20.5 ? {} : { by: 150 }) }], 45), off = when((s) => s.off);
  assert.ok(from < 12 && off > 19 && off < 21.5, `after ${off} s`);
  assert.ok(log.some((s) => s.t > 21 && s.aim === 'car') && log.every((s) => s.t < 20.1 || s.t > 20.5 || s.aim === null), 'from the one to the other');
});

test('once its way is free it walks on at once; after it has gone on with its marks, when that has been free for 3 s', () => {
  const past = before([{ role: 'repairrig', at: (t) => (t < 16 ? { drives: true } : { drives: true, by: 9 * (t - 16) }) }], 40), clear = 16 + 2.3; // (20 to a side by then)
  assert.ok(past.turns === 0 && past.log.find((s) => s.t > 16 && s.pace > 1)?.t < clear + 1.5, `driven by: on after ${past.log.find((s) => s.t > 16 && s.pace > 1)?.t}`);
  assert.ok(past.log.at(-1).far > past.far + 20, 'and by');
  const late = before([{ role: 'repairrig', at: (t) => (t < 40 ? {} : { by: 150 }) }], 75), on = late.log.find((s) => s.t > 40 && s.pace > 1)?.t, leads = late.log.find((s) => s.t > 40 && !s.off);
  assert.ok(on > 42.9 && on < 45.5, `gone after 40 s: on at ${on}`);
  assert.ok(late.turns === 2 && leads && leads.far > late.on(20).far + 8 && leads.far < late.on(20).far + 13, `it leads its pack again once it has got on: ${leads?.far} from ${late.on(20).far}`);
  assert.ok(late.log.at(-1).far > late.far + 20, 'and by');
  const gaps = before([{ role: 'repairrig', at: (t) => (t > 30 && t % 8 >= 6 ? { by: 150 } : {}) }], 75);
  assert.ok(gaps.turns === 1 && gaps.log.every((s) => s.t < gaps.from + 21 || (s.aim === 'tower' && s.pace < 0.3)), 'free for 2 s at a time: it stays at its marks');
});

test('shot down while it is what it fires at, it walks on at once, and what it has sent comes down there', () => {
  const { log, turns, far } = before([{ role: 'repairrig', at: (t) => ({ gone: t > 15 }) }], 45);
  assert.ok(log.some((s) => s.t < 15 && s.aim === 'car' && s.sent > 0) && log.every((s) => s.t < 15.1 || s.aim !== 'car'), 'it was at that, till then');
  assert.ok(log.find((s) => s.t > 15 && s.pace > 1)?.t < 17.5 && turns === 0 && log.at(-1).far > far + 20, 'on again');
});

test('two that the same one holds up each have their own 20 s', () => {
  const second = [];
  const { b, from, when } = before([{ role: 'repairrig', at: () => ({}) }], 60, {
    meet: ({ sim, b: one }) => {
      const two = { ...one, ship: { ...one.ship, id: 'second', dmg: { ...one.ship.dmg }, flight: { position: one.ship.flight.position.clone(), velocity: new Vector3(), quaternion: one.ship.flight.quaternion.clone() } }, to: { ...one.to }, body: { ...one.body }, out: one.out.clone(), missiles: [], flares: [], passed: new Set(one.passed) };
      const { points, went } = one.pack.lane, k = went.findIndex((w) => w >= one.far - 38);
      Object.assign(two, { far: went[k], i: k });
      two.ship.flight.position.set(points[k].x, sim.terrain.surfaceAt(points[k].x, points[k].z) + BULWARK.over, points[k].z);
      one.pack.bells.push(two);
      second.push(two);
    },
    each: (_, t) => { const [two] = second; if (t > 3 && two.far === two.was) two.from ??= t; two.was = two.far; if (two.off) two.left ??= t; },
  }), [two] = second, own = two.left - two.from;
  assert.ok(two.from > from + 5, `the second stands ${two.from - from} s later`);
  assert.ok(when((s) => s.off) > 19 && when((s) => s.off) < 21.5 && own > 19 && own < 21.5, `${when((s) => s.off)} s, ${own} s`);
  assert.ok(b.aim?.stand?.kind === 'tower' && two.aim?.stand?.kind === 'tower', 'both at the tower');
});

test('on its way to a gun as well: one it has no way round holds it there, and then it fires at the gun from where it is, or gives that up', () => {
  for (const [sheltered, turns] of [[false, false], [false, true], [true, false]]) { // (`turns`: they drive where they are for 2 s of every 8)
    const sim = assault({ seed: 2, base: BASES.full }), b = first(sim), p = b.ship.flight.position, whole = () => { b.ship.dmg.hull = b.ship.dmg.hullMax; for (const { ship } of sim.baseFight.guns.guns) if (!ship.ai.drive) ship.dmg.hull = ship.dmg.hullMax = 1e6; };
    for (const o of sim.baseFight.packs.flatMap((k) => k.bells)) if (o !== b) o.ship.alive = false;
    fly(sim, 60, () => { whole(); return b.gun && flat(b.gun.flight.position, p) > VOLLEY.off + 25; });
    const { gun } = b, on = gun.flight.position.clone().sub(p).setY(0).normalize(), row = sim.enemies.filter((e) => e.alive && e.friendly && e.ai?.drive), aims = [];
    row.forEach((e, i) => { const by = 17 * (i - (row.length - 1) / 2), x = p.x + on.x * 24 - on.z * by, z = p.z + on.z * 24 + on.x * by; Object.assign(e, { stun: Infinity }); e.ai.drive.way.length = 0; e.dmg.hull = e.dmg.hullMax = 1e6; e.flight.position.set(x, sim.terrain.surfaceAt(x, z) + e.plan.foot, z); });
    if (sheltered) sim.standing.push({ alive: true, radius: gun.radius + 8, flight: gun.flight, dmg: gun.dmg, stand: { kind: 'shell' } });
    let near = Infinity, from = null, fires = 0;
    fly(sim, 45, (_, t) => {
      whole();
      for (const e of turns ? row : []) { const { drives } = inPlace(t), { x, z } = e.flight.position; e.stun = drives ? 0 : Infinity; e.ai.drive.waits = e.ai.drive.way.length = 0; if (drives) e.ai.drive.way.push({ x, z }); }
      near = Math.min(near, ...row.map((e) => bodyOff(b, e) - footOf(e)));
      if (row.includes(b.aim)) from ??= t;
      fires = t - from;
      if (b.aim && b.aim !== aims.at(-1)) aims.push(b.aim);
      return aims.length > 0 && !row.includes(aims.at(-1));
    });
    assert.ok(fires > 19 && fires < 24, `${turns ? 'by turns' : 'parked'}: 20 s in all, and some 3 in which it steps aside between them: ${fires}`);
    assert.ok(row.includes(aims[0]) && near > 0, `it halts before them, ${near.toFixed(1)} off`);
    if (sheltered) assert.ok(b.passed.has(gun), 'it gives that one up'); else assert.ok(aims.at(-1) === gun, `then at the gun: ${aims.map((e) => e.role ?? e.stand?.kind)}, gun ${gun.role}, given up ${b.passed.has(gun)}`);
  }
});

test('held up for good before one gun, it does not give up another that it has a way to', () => {
  const sim = assault({ seed: 2, base: BASES.full }), b = first(sim), p = b.ship.flight.position, whole = () => { b.ship.dmg.hull = b.ship.dmg.hullMax; for (const { ship } of sim.baseFight.guns.guns) if (!ship.ai.drive) ship.dmg.hull = ship.dmg.hullMax = 1e6; };
  for (const o of sim.baseFight.packs.flatMap((k) => k.bells)) if (o !== b) o.ship.alive = false;
  for (const e of sim.enemies) if (e.friendly && e.ai?.drive) e.alive = false;
  fly(sim, 60, () => { whole(); return b.gun && flat(b.gun.flight.position, p) > VOLLEY.off + 25; });
  const { gun } = b, from = flat(gun.flight.position, p);
  sim.standing.push({ alive: true, radius: gun.radius + 8, flight: gun.flight, dmg: gun.dmg, stand: { kind: 'shell' } }); // (nothing it sends gets there)
  b.held = { gun: {}, on: -50, s: 21, free: 0, over: true };
  fly(sim, 6, whole);
  assert.ok(b.gun === gun && !b.passed.has(gun), 'it is still on its way to that');
  assert.ok(flat(gun.flight.position, p) < from - 2, `and walks there: ${from.toFixed(1)}, then ${flat(gun.flight.position, p).toFixed(1)}`);
});

test('at the end of its way, where it only fires, nobody holds it up: what drives by it there, or stands, costs it no missile', () => {
  const one = alone(3), { sim, b } = one, p = b.ship.flight.position, v = b.ship.flight.velocity, tower = () => b.aim?.stand?.kind === 'tower';
  const each = (is) => () => {
    for (const o of shieldsOf(sim).concat(sim.baseFight.packs.flatMap((pack) => pack.bells))) if (!o.bulwark) o.ship.alive = false;
    for (const o of shieldsOf(sim)) o.ship.dmg.hull = o.ship.dmg.hullMax;
    return is();
  };
  putShort(one, b.pack.lane.went.at(-1) - 60);
  fly(sim, 60, each(tower));
  fly(sim, 6, each(() => false)); // (it settles)
  assert.ok(tower() && Math.hypot(v.x, v.z) < 1, 'it has got there');
  const car = parked(sim, 'repairrig', p.x, p.z + 150), x = p.x, z = p.z;
  for (const drives of [true, false]) for (let way = 0; way < 8; way++) {
    const a = (way * Math.PI) / 4, cx = x + 17 * Math.sin(a), cz = z + 17 * Math.cos(a), from = b.ship.flight.position.clone();
    car.flight.position.set(cx, sim.terrain.surfaceAt(cx, cz) + car.plan.foot, cz);
    car.ai.drive.way.length = 0;
    car.stun = drives ? 0 : Infinity;
    let off = 0;
    fly(sim, 3, each(() => {
      car.ai.drive.waits = 0;
      if (drives) car.ai.drive.way.splice(0, Infinity, { x: cx, z: cz });
      car.flight.position.set(cx, car.flight.position.y, cz);
      if (!tower()) off += DT;
      return false;
    }));
    assert.ok(off < 0.1 && b.held === null, `one that ${drives ? 'drives' : 'stands'} ${way * 45} degrees round: ${off.toFixed(1)} s not at the tower, ${flat(from, b.ship.flight.position).toFixed(1)} moved`);
  }
});

test('wherever one has parked on its lane, it is never in that nor in a building, and gets on or fires', () => {
  let n = 0, halted = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const one = alone(seed);
    if (!one) continue;
    const { went, breach } = one.b.pack.lane, last = went.at(-1), places = [went[breach] - 110, went[breach] + 12, went[breach] + 36, went[breach] + 60, went[breach] + 84];
    places.forEach((far, i) => {
      if (far < 45 || far > last - 30) return;
      const role = (seed + i) % 2 ? 'rocketcarrier' : 'repairrig', by = [0, 7, -7][(seed + i) % 3], { near, room, goes, hit } = putBy(one, role, far, by), what = `seed ${seed}, ${role} ${far.toFixed(0)} of ${last.toFixed(0)} along, ${by} to a side`;
      n++;
      halted += hit;
      assert.ok(near > 0, `${what}: ${near.toFixed(1)} off it`);
      assert.ok(room > BULWARK.half, `${what}: its middle ${room.toFixed(2)} off a building`);
      assert.ok(goes || hit, `${what}: it stands there and does nothing`);
    });
  }
  assert.ok(n > 40 && halted > 0 && halted < n / 2, `${n} places, ${halted} times halted`);
});

test('what drives for the base goes round one that stands, well off its stern', () => {
  const sim = assault({ seed: 2, base: BASES.full }), b = first(sim), p = b.ship.flight.position;
  for (const o of sim.baseFight.packs.flatMap((k) => k.bells)) if (o !== b) o.ship.alive = false;
  for (const { ship } of sim.baseFight.guns.guns) b.passed.add(ship);
  const whole = () => { b.ship.dmg.hull = b.ship.dmg.hullMax; };
  fly(sim, 60, () => { whole(); return b.settles === 1; });
  const sin = Math.sin(b.yaw), cos = Math.cos(b.yaw), car = parked(sim, 'rocketcarrier', p.x + sin * 15 + cos * 34, p.z + cos * 15 - sin * 34), { x, z } = car.flight.position, drive = car.ai.drive;
  Object.assign(car, { stun: 0 });
  drive.way.push({ x: x - cos * 68, z: z + sin * 68 });
  let near = Infinity, went = 0;
  fly(sim, 12, () => { whole(); near = Math.min(near, bodyOff(b, car)); went = Math.max(went, flat(car.flight.position, { x, z })); });
  assert.ok(b.settles === 1 && went > 10, `it stands, and that drives: ${went.toFixed(1)}`);
  assert.ok(near > Math.SQRT2 * footOf(car), `${near.toFixed(1)} off its middle`);
});
test('it fires at nobody', () => {
  const sim = assault({ seed: 4 }), ids = new Set();
  const told = fly(sim, 80, () => { for (const b of shieldsOf(sim)) ids.add(b.ship.id); });
  assert.ok(ids.size > 0 && told.some((e) => e.type === 'shot'));
  assert.ok(!told.some((e) => e.type === 'shot' && ids.has(e.id)));
});

/** What stands of theirs, and their guns. */
test('a gun that none of its missiles can reach it goes to once, and then goes on to the wall', () => {
  const sim = assault({ base: baseWith({ o1: 'popup', o2: 'popup', o3: 'popup', o4: 'popup', o5: 'popup', o6: 'popup' }), seed: 1 }), took = new Map(), was = new Map();
  for (const { ship } of sim.baseFight.guns.guns) {
    ship.ai.power = 0;
    ship.dmg.hull = ship.dmg.hullMax = 1e6;
    sim.standing.push({ alive: true, radius: ship.radius + 8, flight: ship.flight, dmg: ship.dmg, stand: { kind: 'shell' } }); // (round it, what every missile to it meets)
  }
  let atWall = false;
  fly(sim, 300, () => {
    for (const b of shieldsOf(sim)) {
      b.ship.dmg.hull = b.ship.dmg.hullMax;
      if (b.gun && was.get(b) !== b.gun) {
        const mine = took.get(b) ?? took.set(b, []).get(b);
        mine.push(b.gun);
      }
      was.set(b, b.gun);
      atWall ||= b.aim?.stand?.kind === 'wall' && b.settles === 1;
    }
    return atWall;
  });
  assert.ok(took.size > 0, 'it goes for a gun');
  for (const mine of took.values()) assert.equal(mine.length, new Set(mine).size, `${mine.length} times, ${new Set(mine).size} guns`);
  assert.ok(atWall, 'and on to the wall');
});

const marksOf = (sim) => [...sim.standing, ...sim.baseFight.guns.guns.map((g) => g.ship)];
/** An assault in which nothing but the bulwarks does any harm, and none comes to them: `sent`, one for each missile that went up, for `seconds`. */
function volleys(o, seconds, { hull = 1e5, each = () => {}, tower = false } = {}) {
  const sim = assault(o), sent = [], had = new Set();
  const told = fly(sim, seconds, (_, t, now) => {
    for (const { ship } of sim.baseFight.guns.guns) ship.ai.power = 0;
    for (const e of marksOf(sim)) if (e.alive && !had.has(e)) { had.add(e); e.dmg.hull = e.dmg.hullMax = hull; }
    for (const pack of sim.baseFight.packs) {
      if (tower && pack.section?.alive && pack.bells.some((b) => b.bulwark && b.aim)) pack.section.dmg.hull = 0.5;
      for (const b of pack.bells) if (b.bulwark) { b.ship.dmg.hull = b.ship.dmg.hullMax; for (const m of b.missiles) if (!sent.some((v) => v.m === m)) sent.push({ m, b, aim: m.on, from: m.from.clone(), time: sim.time, path: [] }); } else if (b.climbs === 0) b.wait = 9;
    }
    for (const v of sent) if (v.b.missiles.includes(v.m)) v.path.push(v.m.flight.position.clone());
    return each(sim, t, sent, now);
  });
  return { sim, sent, told };
}

test('it sends four small missiles at a gun, a section of wall and the tower, from well off: they go up, over, and land on it; it touches nothing', () => {
  const kinds = new Map(), guns = { base: baseWith({ o1: 'popup', o2: 'popup', o3: 'popup', o4: 'popup', o5: 'popup', o6: 'popup' }), seed: 1 }, small = { base: BASES.small, seed: 3 };
  for (const [o, tower] of [[guns, false], [small, false], [small, true]]) {
    const { told, sent } = volleys(o, 170, { tower, each: (sim) => {
      for (const b of shieldsOf(sim)) if (b.ship.alive && b.climbs === 0) for (const e of marksOf(sim)) if (e.alive) {
        const p = b.ship.flight.position, kind = e.stand?.kind ?? 'gun', near = kind === 'gun' ? flat(p, e.flight.position) - e.radius : shipHit(e, p, p, BULWARK.half, 1) === null ? 99 : 0;
        assert.ok(near > BULWARK.half, `${near} from a ${kind}`);
      }
    } });
    const hits = told.filter((e) => e.type === 'bulwarkHit');
    assert.ok(hits.length >= 8);
    assert.equal(told.filter((e) => e.type === 'bulwarkMissile').length, sent.length);
    for (const { aim, from, path, m } of sent.filter((v) => v.m.left === 0 || !v.b.missiles.includes(v.m))) {
      const kind = aim.stand?.kind ?? 'gun', end = m.flight.position, far = flat(from, end);
      kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
      assert.ok(far > 38 && far < 68, `${far} from a ${kind}`);
      assert.ok(Math.max(...path.map((p) => p.y)) > from.y + 18, 'up it goes');
      const last = path.at(-1).clone().sub(path.at(-6));
      assert.ok(last.y < -Math.hypot(last.x, last.z) * 0.5, 'and down on it');
      assert.ok(hits.some((h) => h.at.distanceTo(end) < 1e-6));
      assert.ok(aim.stand ? shipHit(aim, end.clone().setY(end.y + 1), end.clone().setY(end.y - 1), 1.5, 1) !== null : end.distanceTo(aim.flight.position) < aim.radius + 2, `lands on the ${kind}`);
    }
  }
  assert.ok(['gun', 'wall', 'tower'].every((k) => kinds.get(k) >= 4), JSON.stringify([...kinds]));
});

test('its missiles go through no building nor wall on their way', () => {
  let n = 0;
  for (const [base, seed] of [[BASES.third, 3], [BASES.full, 5]]) {
    volleys({ base, seed }, 120, { each: (sim, t, sent) => {
      for (const { b, m, aim, path } of sent) if (b.missiles.includes(m) && path.length > 1) for (const s of sim.standing) {
        if (s !== aim && s.alive) { n++; assert.equal(shipHit(s, path.at(-2), path.at(-1), 0, 1), null, `through a ${s.stand?.kind}`); }
      }
    } });
  }
  assert.ok(n > 1000);
});

test('to what it goes at it is as strong as it was: 8 of harm a second, a volley of four every 9 s', () => {
  for (const [name, o, opts] of [['wall', { base: BASES.small, seed: 3 }, {}], ['tower', { base: BASES.small, seed: 3 }, { tower: true }]]) {
    const { sent } = volleys(o, 170, opts), of = sent.filter((v) => v.b === sent[0].b && (v.aim.stand?.kind ?? 'gun') === name), firsts = of.filter((v) => v.m.i === 0);
    assert.ok(firsts.length >= 4, `${firsts.length} volleys at the ${name}`);
    for (let i = 1; i < firsts.length; i++) assert.ok(Math.abs(firsts[i].time - firsts[i - 1].time - VOLLEY.every) < 0.1, `${firsts[i].time - firsts[i - 1].time} s between two`);
  }
  assert.equal(VOLLEY.harm, 8);
});

test('what they do to a gun and to a wall, a second, is what leaning did', () => {
  const guns = { base: baseWith({ o1: 'flak', o2: 'flak', o3: 'flak', o4: 'flak', o5: 'flak', o6: 'flak' }), seed: 1 }, small = { base: BASES.small, seed: 3 }; // (a pop-up gun that is down has its shell over it)
  for (const [kind, o] of [['gun', guns], ['wall', small]]) {
    const had = new Map(), { sim, sent, told } = volleys(o, 170, { each: (sim) => {
      for (const e of marksOf(sim)) if (!had.has(e) && e.alive) had.set(e, e.dmg.hull + e.dmg.shield);
      for (const { bells } of sim.baseFight.packs) for (const b of bells) if (!b.bulwark && b.climbs === 0) b.ship.alive = false; // (they alone are at it)
    } });
    const at = [...had.keys()].filter((e) => (e.stand?.kind ?? 'gun') === kind), landed = told.filter((e) => e.type === 'bulwarkHit').length, lost = at.reduce((n, e) => n + had.get(e) - e.dmg.hull - e.dmg.shield, 0);
    const first = sent.filter((v, i) => at.includes(v.aim) && v.m.i % VOLLEY.count === 0), gaps = first.flatMap((v, i) => { const was = first.slice(0, i).findLast((w) => w.b === v.b); return was ? [v.time - was.time] : []; });
    assert.ok(landed >= 2 * VOLLEY.count && told.length > 0 && sim.baseFight, `${landed} on a ${kind}`);
    assert.ok(Math.min(...gaps) > VOLLEY.every - 0.1 && Math.min(...gaps) < VOLLEY.every + 0.1, `a volley every ${Math.min(...gaps)} s at a ${kind}`);
    const each = (lost / landed) * (VOLLEY.count / VOLLEY.every);
    assert.ok(Math.abs(each / 1.3 - 8) < 0.8, `${each} a second to a ${kind}`); // (theirs all hit 1.3 times as hard at sector 8, and leaning did 10.4)
  }
});

/** What one missile takes off a `kind` of the base's: one figure for every step with a single hit that cost one, the bulwarks as `posed(ship, now)` leaves them. */
function takes(kind, tower, posed = () => {}) {
  const had = new Map(), found = [];
  volleys({ base: BASES.small, seed: 3 }, 170, { tower, each: (sim, t, sent, now) => {
    const hits = now.filter((e) => e.type === 'bulwarkHit').length;
    for (const e of marksOf(sim)) {
      const left = e.dmg.hull + e.dmg.shield;
      if (hits === 1 && e.stand?.kind === kind && had.get(e) > left) found.push(had.get(e) - left);
      had.set(e, left);
    }
    for (const { bells } of sim.baseFight.packs) for (const b of bells) if (b.bulwark) posed(b.ship, sim.time); else if (b.climbs === 0) b.ship.alive = false;
  } });
  assert.ok(found.length >= 2 * VOLLEY.count, `${found.length} hits on a ${kind}`);
  assert.ok(Math.max(...found) - Math.min(...found) < 1e-6, `${Math.min(...found)} to ${Math.max(...found)} a missile to a ${kind}`);
  return found[0];
}

test('a missile does to the tower what it does to a wall, by what a hit on the tower is worth: little fought, much left alone there', () => {
  const wall = takes('wall', false);
  for (const [name, posed] of [
    ['fought', (ship, now) => Object.assign(ship, { atTower: now - 100, spottedAt: now })],
    ['unfought', (ship) => Object.assign(ship, { atTower: undefined, spottedAt: undefined })],
    ['alone', (ship, now) => Object.assign(ship, { atTower: now - 100, spottedAt: undefined })],
  ]) {
    const tower = takes('tower', true, posed);
    assert.ok(Math.abs(tower / wall - ON_TOWER[name]) < 1e-6, `${name}: ${tower} to the tower, ${wall} to a wall`);
  }
});

test('your dome over the wall shelters it from its missiles, till that breaks', () => {
  const sim = assault({ base: { ...BASES.small, spots: { ...BASES.small.spots, i7: { id: 'generator', level: 1 } } }, seed: 3 }), b = first(sim), [dome] = sim.domes;
  let from = null, wall = null, open = false, most = 0;
  const told = fly(sim, 160, () => {
    for (const { ship } of sim.baseFight.guns.guns) ship.ai.power = 0;
    for (const pack of sim.baseFight.packs) for (const o of pack.bells) if (o !== b && o.climbs === 0) o.ship.alive = false;
    b.ship.dmg.hull = b.ship.dmg.hullMax;
    if (from === null && b.missiles.length === 1 && b.aim?.stand?.kind === 'wall') { [from, wall] = [sim.time, b.aim]; wall.dmg.hull = wall.dmg.hullMax = 1e5; dome.center.set(wall.flight.position.x, dome.center.y, wall.flight.position.z); }
    if (from === null) return false;
    most = Math.max(most, dome.strain);
    if (sim.time < from + 2 * VOLLEY.every) { dome.strain = 0; assert.equal(wall.dmg.hull, 1e5); } else if (!open) { open = true; Object.assign(dome, { up: false, down: 99 }); }
    return sim.time > from + 4 * VOLLEY.every;
  });
  assert.ok(open && most > 0 && told.filter((e) => e.type === 'domeHit').length >= 2 * VOLLEY.count, `${most}`);
  assert.ok(wall.dmg.hull < 1e5);
});

test('its flares go up while its missiles do, and take none of them: a missile at it in the middle of a volley is drawn off', () => {
  const sim = assault({ base: BASES.small, seed: 3 }), b = first(sim);
  let told = [], shot = false;
  for (const { ship } of sim.baseFight.guns.guns) ship.ai.power = 0;
  told = fly(sim, 140, () => {
    if (!shot) b.ship.dmg.hull = b.ship.dmg.hullMax;
    if (!shot && b.missiles.length === 1 && b.full === 1) { missile(sim, b, ahead(b, -100, 50)); shot = sim.time; }
    return shot && sim.time > shot + 4;
  });
  const up = told.filter((e) => e.type === 'bulwarkFlares');
  assert.equal(up.length, 1);
  assert.equal(told.filter((e) => e.type === 'bulwarkMissile').length % VOLLEY.count, 0);
  assert.equal(b.ship.dmg.hull, b.ship.dmg.hullMax);
  assert.ok(told.some((e) => e.type === 'ordnanceHit' && e.targetId === null));
});

test('what it sent up flies on when it is lost, and its way over the ground is what its flight says', () => {
  const sim = assault({ base: BASES.small, seed: 3 }), b = first(sim), was = b.ship.flight.position.clone();
  let lost = false;
  const told = fly(sim, 140, () => {
    const { position: p, velocity: v } = b.ship.flight;
    if (!lost) { assert.ok(p.clone().sub(was).divideScalar(DT).distanceTo(v) < 1e-6); b.ship.dmg.hull = b.ship.dmg.hullMax; }
    was.copy(p);
    if (!lost && b.missiles.length === 2) { lost = true; b.ship.alive = false; }
    return lost && b.missiles.length === 0;
  });
  assert.ok(lost);
  assert.equal(told.filter((e) => e.type === 'bulwarkHit').length, 2);
});

const missile = (sim, b, from) => sim.ordnance.spawn({ kind: 'missile', pos: from, vel: b.ship.flight.position.clone().sub(from).normalize().multiplyScalar(120), speed: 130, accel: 60, turnRate: 3, life: 6, damage: 40, owner: 'player', source: sim.player.id, target: b.ship, targetId: b.ship.id, radius: 0.5 });

test('its flares draw a missile off; the next gets through; twenty seconds after its racks are full again', () => {
  const sim = assault({ seed: 1 }), b = first(sim), { ship } = b;
  const shot = (from) => { const was = ship.dmg.hull; missile(sim, b, from); const told = fly(sim, 3); return { took: was - ship.dmg.hull, up: told.filter((e) => e.type === 'bulwarkFlares').length, told }; };
  const one = shot(ahead(b, -140, 50));
  assert.equal(one.up, 1);
  assert.equal(one.took, 0);
  const { pos } = one.told.find((e) => e.type === 'ordnanceHit' && e.targetId === null);
  assert.ok(pos.y - ship.flight.position.y > 12, 'it goes off on a flare, well over it');
  assert.ok(b.full < 0.2 && b.flares.length === 0);
  const two = shot(ahead(b, -140, 50));
  assert.equal(two.up, 0);
  assert.ok(two.took > 0, 'the second gets through');
  ship.dmg.hull = ship.dmg.hullMax;
  fly(sim, RACKS_OF.fills - 6);
  assert.ok(b.full < 1);
  fly(sim, 3);
  assert.equal(b.full, 1);
  const three = shot(ahead(b, -140, 50));
  assert.equal(three.up, 1);
  assert.equal(three.took, 0);
});

test('from any side, and from as near as 80, its flares draw a missile off', () => {
  const sim = assault({ seed: 1 }), b = first(sim), { ship } = b;
  for (const far of [80, 130]) for (let a = 0; a < 8; a++) {
    Object.assign(b, { full: 1, lifting: false, lids: 0, flares: [] });
    ship.dmg.hull = ship.dmg.hullMax;
    missile(sim, b, new Vector3(far * Math.sin((a * Math.PI) / 4), 0.6 * far, far * Math.cos((a * Math.PI) / 4)).add(ship.flight.position));
    fly(sim, 3);
    assert.equal(ship.dmg.hull, ship.dmg.hullMax, `${far} off, ${a} eighths round`);
  }
});

test('missiles that come together are drawn off together, six at most; one a second behind them is not', () => {
  const sim = assault({ seed: 1 }), b = first(sim), { ship } = b, was = ship.dmg.hull;
  missile(sim, b, ahead(b, -140, 50));
  missile(sim, b, ahead(b, -138, 54));
  fly(sim, 1.1);
  assert.equal(ship.dmg.hull, was);
  missile(sim, b, ahead(b, -140, 50));
  fly(sim, 3);
  assert.ok(ship.dmg.hull < was);
});

test('shot from ahead alone, each first gun breaks it: its gate slows a pilot, and stops none', () => {
  for (const gun of ['pulse', 'scatter', 'rail']) {
    const { damage, rate, pellets = 1 } = { ...ITEMS[gun].base, ...ITEMS[gun].l1 }, sim = assault({ seed: 1 }), b = first(sim);
    b.ship.stun = 1e3;
    let t = 0;
    for (; b.ship.alive && t < 60; t += 1 / rate) {
      for (let i = 0; i < pellets; i++) sim.projectiles.spawn({ pos: ahead(b, 30), vel: ahead(b, -30).sub(ahead(b, 30)).normalize().multiplyScalar(500), damage, owner: 'player', source: sim.player.id, life: 1, radius: 0.4 });
      fly(sim, 1 / rate);
    }
    assert.ok(!b.ship.alive && t > 2 && t < 30, `${gun}: ${t} s`);
  }
});

test('the fight is flown the same again from its seed', () => {
  const run = () => { const sim = assault({ seed: 7, base: BASES.small }); fly(sim, 70); return sim.enemies.filter((e) => e.alive).map((e) => [e.role, ...e.flight.position.toArray(), e.dmg.hull]); };
  assert.deepEqual(run(), run());
});
