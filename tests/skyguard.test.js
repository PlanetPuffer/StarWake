// The Bloom's sky guard (src/sim/skyguard.js): out of its pod, with its pack, planted, hit and lost.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { hullOf, shipGap, shipHit } from '../src/sim/boss.js';
import { DT, controls } from './simkit.js';
import { BASES, EVERYTHING, baseSim, baseWith, crossed } from './basefightkit.js';
import { SHOT_WAYS, isShot } from './diggerkit.js';
import { laneFor, openAt } from '../src/sim/basevehicles.js';
import { LOST } from '../src/sim/bulwark.js';
import { CLEAR, onto } from '../src/sim/packway.js';
import { CAIRN } from '../src/sim/basepods.js';
import { WAYS, WAYS_BY_GARAGE, offWall } from '../src/gen/baseplan.js';
import { BOLT_RADIUS } from '../src/sim/world.js';
import { axleOf, gunWay, laidOn } from '../src/sim/skygun.js';
import { SKYGUARD, SKYGUARD_COMES, createSkyguards } from '../src/sim/skyguard.js';
import { PRIMARY_IDS } from '../src/sim/arsenal.js';
import { mergeLoadout } from '../src/sim/loadout.js';
const attack = (o = {}) => baseSim({ by: 'bloom', size: 'assault', base: baseWith({}, { free: false }), sector: 8, ...o });

/** `sim` flown for `seconds` with nothing of theirs in the air, `each(sim)` after every step. */
function fly(sim, seconds, each = () => {}) {
  for (let i = 0; i < seconds / DT; i++) {
    for (const e of sim.enemies) if (!e.ofLanding && !e.grounded && !e.friendly) e.alive = false;
    sim.step(DT, controls(sim));
    sim.drainEvents();
    each(sim);
  }
}
const all = (sim) => sim.baseFight.packs.flatMap((p) => p.bells);
test('one pod of a wave has one from sector 8, in the place of three soldiers, never in a raid nor beside a bulwark or a digger, and no more than two are there at once', () => {
  for (const o of [{ seed: 2 }, { seed: 3, size: 'siege' }, { seed: 4, sector: 12 }]) {
    const with1 = attack(o);
    let most = 0;
    fly(with1, 150, () => { most = Math.max(most, all(with1).filter((b) => b.ship.role === 'skyguard' && b.ship.alive).length); });
    const packs = with1.baseFight.packs.filter((p) => p.all), has = packs.filter((p) => p.guards);
    assert.ok(has.length >= 1 && most >= 1 && most <= SKYGUARD_COMES.most, `${has.length} of ${packs.length}, ${most} at once`);
    for (const p of packs) {
      assert.equal(p.bells.reduce((n, b) => n + b.counts, 0), 6, 'as many as without');
      if (p.guards) assert.ok(p.bells[0].ship.role === 'skyguard' && p.bells.length === 4 && !p.bears && !p.digs);
      else assert.ok(p.bells.every((b) => b.ship.role !== 'skyguard'));
    }
  }
  for (const o of [{ sector: 7 }, { size: 'raid', sector: 12 }]) {
    const sim = attack(o);
    fly(sim, 60);
    assert.ok(sim.baseFight.packs.length > 0 && all(sim).every((b) => b.ship.role !== 'skyguard'));
  }
});
test('a shot at the end of its gun hits it, and one under the barrel goes by', () => {
  const sim = attack({ seed: 2 });
  let b = null;
  fly(sim, 60, () => { b ??= all(sim).find((o) => o.ship.role === 'skyguard'); });
  const { ship } = b, { flight: { position: p, quaternion: q } } = ship, at = (x, y, z) => new Vector3(x, y, z).applyQuaternion(q).add(p);
  Object.assign(ship.skyguard.aim, { yaw: b.yaw, pitch: 0 }); // (level, straight before it)
  fly(sim, DT);
  assert.ok(shipHit(ship, at(-30, 2.65, -13), at(30, 2.65, -13), 0, 1) !== null, 'across its mouth');
  assert.ok(shipHit(ship, at(-30, -4, 0), at(30, -4, 0), 0, 1) !== null, 'its drum');
  assert.equal(shipHit(ship, at(-30, -3, -10), at(30, -3, -10), 0, 1), null, 'under the barrel');
  assert.ok(shipGap(ship, at(0, 2.65, -13.2), 1) < 0.1);
});

test('its gun is hit where it points, whichever way that is, and a shot through where it is not goes by', () => {
  const sim = attack({ seed: 2 });
  let b = null;
  fly(sim, 60, () => { b ??= all(sim).find((o) => o.ship.role === 'skyguard'); });
  const { ship } = b, { aim } = ship.skyguard, said = [];
  for (let i = 0; i < 8; i++) for (const pitch of [-0.3, 0.5, 1.4]) {
    Object.assign(aim, { yaw: b.yaw + (i * Math.PI) / 4, pitch });
    ship.dmg.hull = ship.dmg.hullMax;
    fly(sim, DT);
    const way = gunWay(ship, new Vector3()), axle = axleOf(ship, new Vector3()), side = new Vector3(-way.z, 0, way.x).normalize(), up = new Vector3().crossVectors(side, way), body = new Vector3(-Math.sin(b.yaw), 0, -Math.cos(b.yaw));
    const meets = (p) => shipHit(ship, p.clone().addScaledVector(side, 9), p.clone().addScaledVector(side, -9), 0, 1) !== null, out = (v, far, over = 0) => axle.clone().addScaledVector(v, far).addScaledVector(up, over);
    const is = [6, 9, 11, 13].map((far) => meets(out(way, far))), past = [11, 13].flatMap((far) => [meets(out(way, far, 4)), meets(out(way, far, -4))]);
    const back = way.clone().setY(-way.y), left = back.angleTo(way) > 0.5 && meets(out(back.negate(), 12)), level = way.angleTo(body) > 0.6 && meets(out(body, 12)); // (straight behind it; and along the body, where it lies at rest)
    if (!is.every(Boolean) || past.some(Boolean) || left || level) said.push(`${i * 45} degrees round, ${pitch} up: ${is}, over and under it ${past}, behind ${left}, along the body ${level}`);
  }
  assert.deepEqual(said, []);
});

// ---------- where it goes, and where it plants: watched step by step ----------

/** The fights watched: 20 seeds over the three bases, one in four of them fought above as well; with GUARD_ALL every seed on every base and in both places. */
const FIGHTS = process.env.GUARD_ALL
  ? ['small', 'third', 'full'].flatMap((base) => Array.from({ length: 20 }, (_, i) => i + 1).flatMap((seed) => ['ground', 'both'].map((kind) => ({ base, seed, kind }))))
  : Array.from({ length: 20 }, (_, i) => ({ base: ['small', 'third', 'full'][i % 3], seed: i + 1, kind: i % 4 === 3 ? 'both' : 'ground' }));
const fightOf = ({ base, seed, kind }) => attack({ base: BASES[base], seed, kind });
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
// Its ground plan, `[on, aside]` from its middle the way it points: the drum, and the barrel before and behind it (they reach 13.9 on and 7.8 back, 6 to a side).
const PLAN = [...[-2.7, 0, 2.7].flatMap((on) => [-6, 0, 6].map((side) => [on, side])), ...[-7.6, 7, 10.5, 13.7].flatMap((on) => [-1.1, 1.1].map((side) => [on, side]))];
const inBody = (body, x, z) => {
  const dx = x - body.x, dz = z - body.z, on = dx * body.fx + dz * body.fz;
  return on > -body.stern && on < body.front && Math.abs(dz * body.fx - dx * body.fz) < body.half;
};
/** What of the fight `sim` any of the sky guard `b`'s ground plan is in. */
function touching(sim, b, guards) {
  const { x, z } = b.ship.flight.position, fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), { pack } = b, garage = sim.standing.some((s) => s.stand.id === 'garage');
  const bells = all(sim);
  for (const [on, side] of PLAN) {
    const px = x + fx * on - fz * side, pz = z + fz * on + fx * side, at = `${on},${side}`;
    if (!openAt(px, pz, 0, garage)) return `a building ${at}`;
    if (offWall(px, pz) < 4.9 && (pack.section?.alive || Math.hypot(px - pack.gap.x, pz - pack.gap.z) > 19)) return `the wall ${at}`;
    for (const o of bells) {
      if (o === b) continue;
      if (o.bulwark && (o.ship.alive || sim.time - o.lost < o.lies) && inBody(o.body, px, pz)) return `a bulwark ${at}`;
      if (o.digger && o.ship.alive && !o.ship.under && Math.hypot(px - o.ship.flight.position.x, pz - o.ship.flight.position.z) < o.ship.radius) return `a digger ${at}`;
    }
    for (const o of guards) if (o !== b && (o.ship.alive ? o.climbs === 0 : sim.time - o.lost < o.lies) && inBody(o.body, px, pz)) return `another guard ${at}`;
    for (const car of sim.baseFight.garage?.cars ?? []) if (car.ship.alive && Math.hypot(px - car.ship.flight.position.x, pz - car.ship.flight.position.z) < car.ship.radius) return `a car ${at}`;
  }
  if (b.phase === 'stands') for (const o of bells) if (o.digger && o.ship.alive && o.door && inBody({ ...b.body, x, z, fx, fz, front: 13.9 }, o.door.x, o.door.z)) return 'a digger\'s door';
  return null;
}
let seen = null;
/** All the fights, once: what went wrong in each respect, where they planted, and how many came out and planted. */
function watched() {
  if (seen) return seen;
  const found = { motion: [], body: [], state: [], lifts: [], never: [], places: [], out: 0, planted: 0, lifted: 0, still: 0 };
  for (const o of FIGHTS) {
    const sim = fightOf(o), guards = new Map(), name = `${o.base} ${o.seed} ${o.kind}`;
    fly(sim, 100, () => {
      for (const b of all(sim)) {
        if (!b.skyguard || !b.ship.alive) continue;
        const { ship } = b, g = ship.skyguard, p = ship.flight.position;
        let r = guards.get(b);
        if (!r) guards.set(b, (r = { g, x: p.x, z: p.z, yaw: b.yaw, phase: g.phase, t: g.t, aim: g.aim.yaw, pitch: g.aim.pitch, still: 0, planted: null, down: false }));
        const bad = (of, what) => { if (found[of].length < 8) found[of].push(`${name} at ${sim.time.toFixed(1)}: ${what}`); };
        if (ship.skyguard !== r.g) bad('state', 'another object');
        if (!['goes', 'plants', 'stands', 'lifts'].includes(g.phase)) bad('state', g.phase);
        if (b.climbs === 0 && r.down) {
          if (g.phase !== r.phase ? g.t !== 0 : Math.abs(g.t - r.t - (g.stunned ? 0 : DT)) > 1e-9) bad('state', `t ${r.t} to ${g.t} in ${g.phase}`);
          if (Math.abs(wrap(g.aim.yaw - r.aim)) > 0.7 * DT + 1e-9 || Math.abs(g.aim.pitch - r.pitch) > 0.7 * DT + 1e-9) bad('state', 'its aim jumps');
          const dx = p.x - r.x, dz = p.z - r.z, far = Math.hypot(dx, dz), turned = Math.abs(wrap(b.yaw - r.yaw));
          if (far > SKYGUARD.speed * DT + 1e-6) bad('motion', `${(far / DT).toFixed(2)} a second`);
          if (Math.abs(dz * Math.sin(b.yaw) - dx * Math.cos(b.yaw)) > 1e-6) bad('motion', 'sideways');
          if (turned > SKYGUARD.turns * DT + 1e-9) bad('motion', `turns ${(turned / DT).toFixed(2)} a second`);
          const lives = b.pack.bells.some((o) => o !== b && o.ship.alive);
          r.still = g.phase === 'goes' && lives && far < 1e-4 && turned < 1e-5 && b.pack.far - b.far > 60 ? r.still + DT : 0;
          found.still = Math.max(found.still, r.still);
          if (r.still > 20) bad('motion', 'still while its pack goes on');
          const hit = touching(sim, b, guards.keys());
          if (hit) bad('body', `${g.phase} ${b.leg}, in ${hit}`);
          if (g.phase !== r.phase) {
            if (g.phase === 'plants') { found.planted++; r.planted = sim.time; found.places.push({ ...o, x: p.x, z: p.z, yaw: b.yaw }); }
            if (g.phase === 'lifts') {
              found.lifted++;
              if (sim.time - r.planted < SKYGUARD.least - 1e-6) bad('lifts', `after ${(sim.time - r.planted).toFixed(1)} s`);
            }
          }
        }
        Object.assign(r, { down: b.climbs === 0, x: p.x, z: p.z, yaw: b.yaw, phase: g.phase, t: g.t, aim: g.aim.yaw, pitch: g.aim.pitch });
      }
    });
    for (const [b, r] of guards) if (b.age > 60 && r.planted === null) found.never.push(`${name}: out ${b.age.toFixed(0)} s, ${b.phase} ${b.leg}`);
    found.out += guards.size;
  }
  return (seen = found);
}
test('it goes only the way it points, slowly, turns slowly, and is never left standing while its pack goes on', () => {
  const { motion, never, out, planted } = watched();
  assert.deepEqual(motion, []);
  assert.deepEqual(never, []);
  assert.ok(out >= 0.6 * FIGHTS.length && planted >= 0.8 * out, `${planted} plantings, ${out} came out`);
});
test('its body is in no wall, building, wreck or body of another, and no digger\'s door is under one that stands', () => {
  assert.deepEqual(watched().body, []);
});
test('what the drawing reads of it is one object, in one of four phases, its time running and its gun turning slowly, and it never fires', () => {
  assert.deepEqual(watched().state, []);
});
test('planted, real shots reach it from straight above and from half the other ways', () => {
  const { places } = watched(), missed = [];
  for (const base of ['small', 'third', 'full']) {
    const mine = places.filter((o) => o.base === base), sim = fightOf(mine[0]);
    let b = null;
    for (let i = 0; i < 90 / DT && !b; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); b = all(sim).find((o) => o.skyguard && o.climbs === 0) ?? null; }
    const { ship } = b, p = ship.flight.position;
    for (const e of [...sim.enemies, ...sim.wing]) if (e !== ship) { if (e.friendly && e.grounded) e.stun = Infinity; else e.alive = false; }
    ship.stun = Infinity;
    for (const at of mine) {
      b.yaw = at.yaw;
      p.set(at.x, sim.terrain.surfaceAt(at.x, at.z) + SKYGUARD.over, at.z);
      ship.dmg.hull = ship.dmg.hullMax;
      sim.step(DT, controls(sim));
      sim.drainEvents();
      const ways = SHOT_WAYS.map(({ d: [back, up, side] }) => new Vector3(back, up, side)), hit = new Set(), v = new Vector3();
      for (const d of ways) sim.projectiles.spawn({ pos: p.clone().addScaledVector(d, 40), vel: d.clone().multiplyScalar(-400), damage: 1, damageKind: 'kinetic', owner: 'player', source: sim.player.id, life: 0.1, radius: BOLT_RADIUS });
      for (let t = 0; t < 0.1 + 2 * DT; t += DT) {
        sim.step(DT, controls(sim));
        for (const e of sim.drainEvents()) if (e.type === 'hit' && e.targetId === ship.id && e.pos) { v.copy(e.pos).sub(p).normalize(); hit.add(ways.reduce((best, d) => (d.dot(v) > best.dot(v) ? d : best))); }
      }
      if (!isShot(ways.map((d) => hit.has(d)))) missed.push(`${base} (${at.x.toFixed(0)}, ${at.z.toFixed(0)}): above ${hit.has(ways[0])}, ${hit.size} of ${ways.length}`);
    }
  }
  assert.ok(places.length > FIGHTS.length / 2);
  assert.deepEqual(missed, []);
});

// ---------- when it lifts, and what its pack's loss does to it ----------

/** A fight and its first sky guard, flown till that is in `phase`. */
function until(phase, o = { base: BASES.full, seed: 3 }) {
  const sim = attack(o);
  let b = null;
  for (let i = 0; i < 120 / DT && !(b && (phase === 'down' ? b.climbs === 0 : b.phase === phase)); i++) { fly(sim, DT); b ??= all(sim).find((s) => s.skyguard) ?? null; }
  assert.ok(b && b.ship.alive && (phase === 'down' ? b.climbs === 0 : b.phase === phase), `one comes as far as ${phase}`);
  return { sim, b };
}
/** Its pack as far as `off` from it, from now on. */
function packAt(b, off) {
  const { x, z } = b.ship.flight.position, went = [0, 1], way = { points: [{ x: x + off, z }, { x: x + off + 1, z }], went, laid: went };
  Object.assign(b.pack, { way, far: 0, end: 0 });
  for (const o of b.pack.bells) if (o !== b) o.i = 0;
}
/** How long till it leaves what it is in, `seconds` at the most, while the base's guns do it no harm. */
function left(sim, b, seconds) {
  const { phase } = b;
  let t = 0;
  while (t < seconds && b.phase === phase) { b.ship.dmg.hull = b.ship.dmg.hullMax; fly(sim, DT); t += DT; }
  return t;
}
test('it stands while its pack is within 260 of it, and lifts and goes on once that is farther', () => {
  const { sim, b } = until('stands');
  packAt(b, 240);
  assert.ok(left(sim, b, 25) >= 25);
  packAt(b, 280);
  assert.ok(left(sim, b, 1) < 0.1 && b.phase === 'lifts');
  left(sim, b, 2);
  const from = b.ship.flight.position.clone();
  fly(sim, 6);
  assert.ok(b.phase === 'goes' && b.ship.flight.position.distanceTo(from) > 5);
});
test('it never lifts sooner than 12 s after it planted', () => {
  const { sim, b } = until('plants');
  packAt(b, 280);
  const t = left(sim, b, 5) + left(sim, b, 30);
  assert.ok(b.phase === 'lifts' && Math.abs(t - SKYGUARD.least) < 0.1, `after ${t.toFixed(2)} s`);
});
test('it lifts once nothing of the base is left for it to shoot at', () => {
  const { sim, b } = until('stands');
  assert.ok(left(sim, b, 15) >= 15);
  for (const e of [...sim.enemies, ...sim.wing, ...sim.standing]) if (e.friendly || e.stand) e.hidden = true;
  const t = left(sim, b, 15);
  assert.ok(b.phase === 'lifts' && t <= 5.2, `after ${t.toFixed(1)} s`);
});
test('with its pack dead it still goes on to plant', () => {
  const { sim, b } = until('down');
  let t = 0;
  while (t < 90 && b.phase !== 'stands') { for (const o of b.pack.bells) if (o !== b) o.ship.alive = false; fly(sim, DT); t += DT; }
  assert.ok(b.phase === 'stands' && b.ship.alive, `${b.phase} ${b.leg} after ${t.toFixed(0)} s`);
});

// ---------- what hurts it, how much, and how soon it is dead ----------

/** Alone with the base, which is stunned: nothing but what the test sends is in the air. */
function alone(sim, b, but = null) {
  for (const e of [...sim.enemies, ...sim.wing]) if (e !== b.ship && e !== but) { if (e.friendly && e.grounded) e.stun = Infinity; else e.alive = false; }
  sim.projectiles.forEachActive((s) => { s.life = 0; });
  sim.ordnance.forEachActive((o) => sim.ordnance.kill(o));
}
/** One of each thing that comes at it, sent to its drum (`at`) or to the ground beside it. */
const up = new Vector3(0, 1, 0);
const SENT = {
  bolt: (sim, ship, at) => sim.projectiles.spawn({ pos: at.clone().addScaledVector(up, 40), vel: new Vector3(0, -400, 0), damage: 5, owner: 'player', source: sim.player.id, life: 0.3, radius: BOLT_RADIUS }),
  missile: (sim, ship, at) => sim.ordnance.spawn({ kind: 'missile', pos: at.clone().addScaledVector(up, 60), vel: new Vector3(0, -120, 0), speed: 130, accel: 60, turnRate: 3, life: 6, damage: 5, owner: 'player', source: sim.player.id, target: ship }),
  mortar: (sim, ship, at) => sim.ordnance.spawn({ kind: 'shell', pos: at.clone().addScaledVector(up, 40), vel: new Vector3(0, -80, 0), damage: 5, blast: 36, life: 4, owner: 'player', source: sim.player.id }),
  beside: (sim, ship, at) => sim.ordnance.spawn({ kind: 'shell', pos: at.clone().add(new Vector3(18, 40, 0)), vel: new Vector3(0, -80, 0), damage: 5, blast: 36, life: 4, owner: 'player', source: sim.player.id }),
};
/** The hull one of `what` takes off the sky guard `b` in the second it has. */
function takes(sim, b, what, at = b.ship.flight.position, phase = b.phase) {
  const { ship } = b;
  Object.assign(b, { phase, t: 0 });
  ship.dmg.hull = ship.dmg.hullMax;
  SENT[what](sim, ship, at);
  for (let i = 0; i < 0.9 / DT; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  return ship.dmg.hullMax - ship.dmg.hull;
}
test('a bolt, a missile, a mortar\'s shell and a blast beside it take hull off it: rolling, planting, standing, lifting, stunned, and right after it turned or was moved', () => {
  for (const phase of ['goes', 'plants', 'stands', 'lifts']) {
    const { sim, b } = until(phase === 'goes' ? 'down' : 'stands'), p = b.ship.flight.position;
    alone(sim, b);
    for (const what of Object.keys(SENT)) {
      const off = takes(sim, b, what, p, phase);
      assert.ok(off > 0, `${phase}, ${what}: ${off}`);
    }
    // (turned and moved by hand: the shot goes to the end of its gun, where that is now)
    for (const [turn, x, z] of [[1.3, 0, 0], [0, 35, 0], [-2, 0, -35]]) {
      b.yaw += turn; p.x += x; p.z += z;
      p.y = sim.terrain.surfaceAt(p.x, p.z) + SKYGUARD.over;
      const end = gunWay(b.ship, new Vector3()).multiplyScalar(12).add(axleOf(b.ship, new Vector3()));
      assert.ok(takes(sim, b, 'bolt', end, phase) > 0, `${phase}, turned ${turn}, moved ${x}, ${z}`);
      assert.ok(takes(sim, b, 'missile', p, phase) > 0);
    }
    b.ship.stun = 5;
    for (const what of Object.keys(SENT)) assert.ok(takes(sim, b, what, p, phase) > 0, `${phase}, stunned, ${what}`);
  }
});
test('the base\'s guns, its mortars\' blasts, its rockets and the Garage\'s vehicles all take hull off it, on its way and planted', () => {
  const sim = attack({ base: EVERYTHING, seed: 2 }), by = { goes: new Set(), planted: new Set() }, was = new Map(), last = new Map();
  const cars = () => sim.baseFight.garage.cars.map((c) => c.ship);
  for (let i = 0; i < 95 / DT; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    for (const { skyguard, ship } of all(sim)) {
      if (!skyguard) continue;
      // (whoever hit it last is asked for and forgotten every step: noted as it is written)
      if (!was.has(ship)) Object.defineProperty(ship.ai, 'hitBy', { get: () => -1, set: (id) => { if (id !== -1) last.set(ship, id); } });
      else if (ship.dmg.hull < was.get(ship)) by[ship.skyguard.phase === 'goes' ? 'goes' : 'planted'].add(cars().some((c) => c.id === last.get(ship)) ? 'car' : sim.baseFight.guns.guns.find((g) => g.ship.id === last.get(ship))?.ship.role);
      was.set(ship, ship.dmg.hull);
    }
  }
  for (const [when, kinds] of [['goes', ['fieldgun', 'flak', 'mortar']], ['planted', ['fieldgun', 'flak', 'rocketcarrier', 'beamtower', 'car']]]) {
    assert.deepEqual(kinds.filter((k) => !by[when].has(k)), [], `${when}: ${[...by[when]]}`);
  }
});
test('your wing\'s fire hurts it as it hurts a bell: not in a base\'s own fight, where the wing leaves the ground alone, but as soon as it may', () => {
  const { sim, b } = until('stands'), bell = b.pack.bells.find((o) => o !== b && o.ship.alive).ship;
  alone(sim, b, bell);
  for (const ship of [b.ship, bell]) {
    for (const [forWing, hurts] of [[false, false], [true, true]]) {
      Object.assign(ship, { forWing });
      ship.dmg.hull = ship.dmg.hullMax;
      for (let i = 0; i < 3; i++) {
        const at = ship.flight.position;
        sim.projectiles.spawn({ pos: at.clone().addScaledVector(up, 30), vel: new Vector3(0, -600, 0), damage: 5, damageKind: 'kinetic', owner: 'wing', source: sim.player.id, life: 0.3, radius: BOLT_RADIUS });
        fly(sim, 0.2);
      }
      assert.equal(ship.dmg.hull < ship.dmg.hullMax, hurts, `${ship.role}, ${forWing}`);
    }
  }
});
test('what is heavy, a missile or a mortar\'s shell, harms it half as much again as its damage; a bolt does not', () => {
  const { sim, b } = until('stands');
  alone(sim, b);
  const [bolt, missile, mortar] = ['bolt', 'missile', 'mortar'].map((what) => takes(sim, b, what));
  assert.deepEqual([bolt, missile, mortar].map((v) => +v.toFixed(3)), [5, 7.5, 7.5]);
});
test('the base\'s guns hurt it as they hurt one of its soldiers', () => {
  const { sim, b } = until('stands'), bell = b.pack.bells.find((o) => o !== b).ship, gun = sim.baseFight.guns.guns.find((g) => g.ship.role === 'fieldgun').ship.id;
  for (const marked of [-Infinity, sim.time]) {
    b.ship.spottedAt = bell.spottedAt = marked;
    const one = sim.baseFight.takes(b.ship, gun);
    assert.ok(one > 0 && one === sim.baseFight.takes(bell, gun), `${one}, marked ${marked}`);
  }
});
test('each first gun alone kills it within 20 s at sector 8', () => {
  for (const id of PRIMARY_IDS) {
    const { sim, b } = until('down', { base: BASES.full, seed: 3, loadout: mergeLoadout({ primary: { id, level: 1 }, secondaries: [], shield: { id: 'standard', level: 3 }, modules: [] }) }), { ship } = b, p = ship.flight.position, player = sim.player.flight;
    alone(sim, b);
    let t = 0;
    for (; t < 30 && ship.alive; t += DT) {
      player.position.copy(p).add(new Vector3(90, 60, 40));
      player.velocity.set(0, 0, 0);
      player.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), p.clone().sub(player.position).normalize());
      sim.step(DT, controls(sim, { fire: true }));
      sim.drainEvents();
    }
    assert.ok(!ship.alive && t <= 20, `${id}: ${t.toFixed(1)} s`);
  }
});

// ---------- lost ----------

test('lost, it lies where it fell, as long as a bulwark does, its gun before it, and the soldiers go round it', () => {
  let near = 0;
  for (const [base, seed] of [['third', 4], ['full', 2], ['small', 3], ['full', 14], ['third', 10]]) {
    const sim = attack({ base: BASES[base], seed, size: 'siege' });
    let b = null, body = null, turned = null;
    const from = new Vector3(), gone = () => sim.time - b.lost;
    for (let i = 0; i < 90 / DT && !(b && gone() > b.lies + LOST.sinks); i++) {
      sim.step(DT, controls(sim));
      sim.drainEvents();
      if (!b) {
        b = all(sim).find((o) => o.skyguard && o.ship.alive && o.age > 5) ?? null;
        if (!b) continue;
        sim.projectiles.spawn({ pos: b.ship.flight.position.clone().addScaledVector(up, 40), vel: new Vector3(0, -600, 0), damage: 1e5, owner: 'player', source: sim.player.id, life: 0.3, radius: BOLT_RADIUS });
        b.lost = Infinity;
      }
      if (b.ship.alive) continue;
      if (!body) {
        assert.equal(b.lost, sim.time, 'the step it is lost in');
        assert.ok(b.body.front >= 13.9 && b.body.stern >= 7.8 && b.body.half >= 6, 'as long as what lies there');
        from.copy(b.ship.flight.position); turned = b.yaw;
        body = { x: from.x, z: from.z, fx: -Math.sin(turned), fz: -Math.cos(turned), front: 13.9, stern: 7.8, half: 6 };
      }
      assert.ok(all(sim).includes(b) && b.ship.flight.position.equals(from) && b.yaw === turned && [LOST.lies, LOST.short].includes(b.lies), `${base} ${seed}: lies still`);
      if (gone() < b.lies) for (const o of all(sim)) {
        if (o === b || !o.ship.alive || o.climbs > 0 || o.digger) continue;
        const { x, z } = o.ship.flight.position;
        near += Math.hypot(x - from.x, z - from.z) < 25;
        assert.ok(!inBody(body, x, z), `${base} ${seed}: one goes through it ${gone().toFixed(1)} s after`);
      }
    }
    assert.ok(body, `${base} ${seed}: one was lost`);
  }
  assert.ok(near > 500);
});

// ---------- a crossing to space and back, in a fight in both places ----------

const BOTH = { by: 'bloom', size: 'assault', base: BASES.full, sector: 8, kind: 'both' };
const guardsOf = (sim) => all(sim).filter((b) => b.skyguard && b.ship.alive);
/** A fight in both places flown till a guard of it is `phase` ('goes': out of its pod and rolling; 'off': off its lane to its place). */
function bothTill(phase, seed = phase === 'goes' ? 5 : 3) { // (one of seed 5 rolls a long while on its lane)
  const sim = attack({ ...BOTH, seed }), is = (b) => (phase === 'goes' ? b.climbs === 0 && b.age > 2 && b.leg === 'lane' : phase === 'off' ? b.leg === 'out' : b.phase === (phase === 'lifts' ? 'stands' : phase));
  let b = null;
  for (let i = 0; i < 150 / DT && !(b && is(b)); i++) { fly(sim, DT); b = guardsOf(sim).find(is) ?? null; }
  assert.ok(b, `one comes as far as ${phase}`);
  if (phase === 'lifts') { packAt(b, 300); while (b.phase === 'stands') { b.ship.dmg.hull = b.ship.dmg.hullMax; fly(sim, DT); } assert.equal(b.phase, 'lifts'); }
  return { sim, b };
}
/** How it stands, as far as a crossing has to keep it. */
const stood = (b) => ({ p: b.ship.flight.position.clone(), phase: b.phase, leg: b.leg, t: b.t, age: b.age, far: b.far, yaw: b.yaw, hull: b.ship.dmg.hull / b.ship.dmg.hullMax, spot: [b.spot.x, b.spot.z, b.spot.ax, b.spot.az], aim: [b.ship.skyguard.aim.yaw, b.ship.skyguard.aim.pitch] });
/** Up, `above` s there, and down again: the sim below, and the guard of it that is nearest `p`. */
function thereAndBack(sim, p, above = 2 * DT) {
  const up1 = crossed(sim, BOTH);
  fly(up1, above);
  const there = crossed(up1, BOTH);
  fly(there, DT);
  return { there, c: guardsOf(there).sort((q, r) => q.ship.flight.position.distanceTo(p) - r.ship.flight.position.distanceTo(p))[0] };
}
for (const phase of ['goes', 'off', 'stands', 'lifts']) {
  test(`there and back at once, one that ${phase} is where and how you left it, and goes on from there`, () => {
    const { sim, b } = bothTill(phase);
    b.ship.dmg.hull = 0.5 * b.ship.dmg.hullMax;
    const was = stood(b), { there, c } = thereAndBack(sim, was.p), is = stood(c);
    assert.deepEqual([is.phase, is.leg, is.spot], [was.phase, was.leg, was.spot]);
    assert.ok(is.p.distanceTo(was.p) < 1 && Math.abs(wrap(is.yaw - was.yaw)) < 0.05 && Math.abs(is.far - was.far) < 1, `${is.p.distanceTo(was.p)} off, ${is.yaw} for ${was.yaw}, ${is.far} for ${was.far}`);
    assert.ok(Math.abs(is.t - was.t) < 0.1 && Math.abs(is.age - was.age) < 0.1 && Math.abs(is.hull - was.hull) < 0.05, `${is.t} for ${was.t}, ${is.age} for ${was.age}, ${is.hull}`);
    assert.ok(Math.abs(wrap(is.aim[0] - was.aim[0])) < 0.1 && Math.abs(is.aim[1] - was.aim[1]) < 0.1, `its gun: ${is.aim} for ${was.aim}`);
    assert.equal(c.ship.skyguard.phase, was.phase);
    const on = { goes: () => c.phase === 'stands', off: () => c.phase === 'stands', stands: () => c.t > was.t + 3, lifts: () => c.phase === 'goes' }[phase];
    for (let i = 0; i < 40 / DT && !on(); i++) { c.ship.dmg.hull = c.ship.dmg.hullMax; fly(there, DT); }
    assert.ok(on(), `goes on: ${c.phase}, ${c.leg}`);
  });
}
test('come back over a crossing, one with a gun of the base before all it sees still lifts after 15 s', () => {
  const { sim, b } = bothTill('stands');
  for (let i = 0; i < 3 / DT; i++) { b.ship.dmg.hull = b.ship.dmg.hullMax; fly(sim, DT); }
  const seen = b.gun.finds, was = stood(b);
  const { there, c } = thereAndBack(sim, was.p), mark = seen === b.pack.section ? c.pack.section : there.standing.find((e) => e.stand?.kind === seen.stand.kind && e.flight.position.distanceTo(seen.flight.position) < 1);
  const gun = there.baseFight.guns.guns.find((g) => g.ship.role === 'flak').ship, from = axleOf(c.ship, new Vector3()), before = from.clone().lerp(laidOn(there.terrain, mark, from.y, new Vector3()), 0.5);
  for (const e of [...there.enemies, ...there.wing, ...there.standing]) if ((e.friendly || e.stand) && e !== mark && e !== gun) e.hidden = true;
  let took = 0;
  for (; took < 20 && c.phase === 'stands'; took += DT) { // (its pack kept by it, and all whole, so that nothing else sends it off)
    for (const e of [mark, gun, c.ship]) e.dmg.hull = e.dmg.hullMax;
    gun.flight.position.copy(before);
    c.t = Math.max(c.t, SKYGUARD.least); c.pack.far = c.far;
    fly(there, DT);
  }
  assert.ok(c.phase === 'lifts' && took < 16, `${c.phase} after ${took.toFixed(1)} s`);
});
test('after a while above, a planted one stands where it did, and a rolling one has gone on along its lane', () => {
  for (const phase of ['stands', 'goes']) {
    const { sim, b } = bothTill(phase), was = stood(b), { c } = thereAndBack(sim, was.p, 8);
    const is = stood(c);
    assert.ok(Math.abs(is.age - was.age - 8) < 0.3, `${phase}: out ${is.age} s for ${was.age}`);
    if (phase === 'stands') assert.ok(is.phase === 'stands' && is.p.distanceTo(was.p) < 1 && is.t > was.t + 7.5, `${is.phase}, ${is.p.distanceTo(was.p)} off, ${is.t}`);
    else assert.ok(is.far > was.far + 3 && is.far <= was.far + 8 * SKYGUARD.speed + 1, `${is.far} for ${was.far}`);
  }
});
test('one still in its pod when you go up comes back with its pack: behind it, and no farther than it can have rolled', () => {
  let withPack = 0;
  for (const seed of [1, 2, 3, 4, 5]) {
    const sim = attack({ ...BOTH, seed });
    for (let i = 0; i < 150 / DT && !sim.baseFight.packs.some((p) => p.guards); i++) fly(sim, DT);
    assert.deepEqual(guardsOf(sim), [], `seed ${seed}: none is out`);
    for (const above of [1, 20, 60]) {
      const up1 = crossed(sim, BOTH);
      fly(up1, above);
      const there = crossed(up1, BOTH);
      fly(there, DT);
      const b = guardsOf(there)[0];
      if (!b) continue; // (its pack is not on the ground yet, or it is dead)
      const { lane, way, far, start } = b.pack, laid = onto(way.went, way.laid, far), said = `seed ${seed}, ${above} s above: at ${b.far} along its lane, its pack at ${laid}`;
      if (b.pack.bells.some((o) => o !== b && o.ship.alive)) { withPack++; assert.ok(b.far <= Math.max(0, laid - SKYGUARD.tail) + 1e-6, said); } // (with all of them dead above, it goes on alone)
      assert.ok(b.far <= lane.went[start] + SKYGUARD.ahead + SKYGUARD.speed * (above + 2), said);
    }
  }
  assert.ok(withPack >= 10, `${withPack} came back with their pack`);
});
test('the same seed with the same crossings is the same fight, and what the record keeps of one does not grow', () => {
  const run = () => {
    let { sim } = bothTill('stands');
    const sizes = [], seen = [];
    for (let i = 0; i < 4; i++) {
      sim = thereAndBack(sim, guardsOf(sim)[0].ship.flight.position.clone()).there;
      fly(sim, 3);
      seen.push(guardsOf(sim).map((b) => [b.phase, ...b.ship.flight.position.toArray()]));
      const up1 = crossed(sim, BOTH, (both) => { for (const d of both.drops) for (const v of d.squad ?? []) if (v.skyguard) sizes.push(JSON.stringify(v.skyguard).length); });
      sim = crossed(up1, BOTH);
      fly(sim, DT);
    }
    return { sizes, seen };
  };
  const a = run();
  assert.deepEqual(run(), a);
  assert.ok(a.sizes.length >= 4 && Math.max(...a.sizes) < 600, `${a.sizes}`);
});
test('only the living come back: no wreck of theirs, a sky guard\'s or a bulwark\'s', () => {
  for (const [role, seed] of [['skyguard', 3], ['bulwark', 3]]) {
    let sim = null, b = null;
    for (let s = seed; s < seed + 20 && !b; s++) {
      sim = attack({ ...BOTH, seed: s });
      for (let i = 0; i < 90 && !b; i++) { fly(sim, 1); b = all(sim).find((o) => o.ship.role === role && o.ship.alive && o.climbs === 0) ?? null; }
    }
    assert.ok(b, role);
    b.ship.alive = false;
    fly(sim, 0.5);
    assert.ok(all(sim).includes(b), 'it lies');
    const n = b.pack.n, { there } = thereAndBack(sim, b.ship.flight.position);
    assert.ok(!all(there).some((o) => o.pack.n === n && o.ship.role === role), `${role}: none of it in the pack it was lost from`);
    assert.ok(all(there).every((o) => o.ship.alive), 'and nothing dead');
  }
});

test('with no place to look for, one that rolls keeps on along its lane behind its pack', () => {
  const { sim, b } = bothTill('goes'), far = b.far;
  Object.assign(b.spot, { n: 1e9, from: Infinity, again: Infinity });
  Object.assign(b.pack, { far: b.pack.end });
  assert.ok(b.pack.lane.went.at(-1) - SKYGUARD.tail - far > 20, 'there is lane before it');
  for (let i = 0; i < 6 / DT; i++) { b.ship.dmg.hull = b.ship.dmg.hullMax; fly(sim, DT); }
  assert.ok(b.far > far + 20 && b.leg === 'lane', `${b.far - far} on in 6 s`);
});

/** One that rolls on a lane with no place to look for, alone, and `role` of the base's put so far before it, for good: how far it is past that after `seconds` at the most, and the nearest it came. */
function metOnLane(role, before, seconds) {
  const { sim, b } = until('down', { base: BASES.full, seed: 1 }), p = b.ship.flight.position, at = along(b.pack.lane, b.far + before), car = sim.enemies.find((e) => e.alive && e.friendly && e.role === role);
  alone(sim, b, car);
  Object.assign(b.spot, { n: Infinity, from: Infinity, again: Infinity });
  car.flight.position.set(at.x, sim.terrain.surfaceAt(at.x, at.z) + car.plan.foot, at.z);
  car.stun = Infinity;
  car.ai.drive.way.length = 0;
  car.dmg.hull = car.dmg.hullMax = 1e6;
  let near = Infinity, took = 0;
  const past = () => (p.x - at.x) * at.nz - (p.z - at.z) * at.nx;
  for (; took < seconds && past() < 15; took += DT) { b.ship.dmg.hull = b.ship.dmg.hullMax; fly(sim, DT); near = Math.min(near, Math.hypot(p.x - at.x, p.z - at.z)); }
  return { past: past(), near, took, b };
}
test('a carrier or a rig that stands on its lane it goes round, and through neither', () => {
  for (const role of ['rocketcarrier', 'repairrig']) {
    const { past, near, b } = metOnLane(role, 35, 60);
    assert.ok(past > 15 && near > SKYGUARD.half + 4, `${role}: ${past.toFixed(1)} past it, ${near.toFixed(1)} off it at the nearest, ${b.phase} ${b.leg}`);
  }
});

// ---------- its rules by themselves: one on a lane of the test's own, with only what the test puts in its way ----------

/**
 * A sky guard looking for a place from the lane that runs south along x = `at`: the first it tries is 17 to the west of that, the second 17 to the east. `shut(from, to)`: a line that is not clear;
 * `solid`, `list`: what else is there, as packs.js hands it over.
 */
const along = (lane, far) => { // (packs.js along)
  const { points, went } = lane, i = Math.min(points.length - 2, Math.max(0, went.findLastIndex((w) => w <= far))), a = points[i], b = points[i + 1], k = Math.min(1, Math.max(0, (far - went[i]) / (went[i + 1] - went[i]))), x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z);
  return { x: a.x + x * k, z: a.z + z * k, i, nx: -z / l, nz: x / l };
};
/** One guard on a lane of its own, or on `laid`, a real one, its wall `whole` or not. */
function rig({ at = 360, shut = () => false, solid = [], list = [], laid = null, garage = false, whole = true } = {}) {
  const points = Array.from({ length: 21 }, (_, i) => ({ x: at, z: 10 * i - 100 })), went = points.map((_, i) => 10 * i), lane = laid ?? { points, went, breach: 20 };
  const sim = { time: 0, terrain: { surfaceAt: () => 0 }, player: { alive: false, flight: { position: new Vector3(0, 900, 0), velocity: new Vector3() } }, wing: [], enemies: [] }, tower = { alive: true, flight: { position: new Vector3(0, 10, 0), velocity: new Vector3() } }, pack = { lane, far: 100, gap: lane.points[lane.breach], bells: [] };
  const guards = createSkyguards({ sim, emit: () => {}, clear: (from, to) => !shut(from, to), arms: { lead: (a, b, c, out) => out.set(0, 0, -1), flak: () => {}, shell: () => {} } }, { ground: { marks: [{ kind: 'tower', e: tower }] }, place: CAIRN[Number(garage)], packs: [pack], list, solid, lane: along, laidOf: (p) => p.far, whole: () => whole });
  const ship = { id: 1, ai: {}, alive: true, stun: 0, hull: hullOf({ boxes: [[0, 0, 0, 1, 1, 1], [0, 0, 0, 1, 1, 1], [0, 0, 0, 1, 1, 1]] }), flight: { position: new Vector3(), velocity: new Vector3(), quaternion: new Quaternion() } };
  const start = laid ? 20 : 80, from = along(lane, start), b = { ship, pack, ...guards.of(ship, lane, start, 0, ship.flight.position, 3) };
  Object.assign(b, { climbs: 0, age: SKYGUARD.hurry, yaw: Math.atan2(-from.nz, from.nx) });
  ship.flight.position.set(from.x, SKYGUARD.over, from.z);
  const r = { b, sim, guards, p: ship.flight.position };
  r.run = (till, seconds = 60) => { for (let t = 0; t < seconds && !till(); t += DT) { sim.time += DT; guards.step(b, DT); } assert.ok(till(), `${b.phase} ${b.leg} at ${ship.flight.position.x}, ${ship.flight.position.z}`); };
  return r;
}
const placed = (o) => { const r = rig(o); r.run(() => r.b.leg === 'turns'); return r.b.spot; };
test('it does not plant where its body would be in the wall', () => {
  const at = 301; // (17 west of it is in the wall)
  assert.ok(offWall(at - 17, 0) < 4 && offWall(at + 17, 0) > 20);
  const r = rig({ at });
  r.run(() => r.b.phase === 'plants' && offWall(r.p.x, r.p.z) > 0);
  assert.ok(r.p.x > at, `at ${r.p.x}`);
});
test('it does not plant where it could be got at from fewer than five of eight sides', () => {
  const from = new Set(), low = (a, b) => Math.abs(b.y - a.y - 40 * Math.tan(Math.PI / 18)) < 1e-6;
  /** West of its lane, the lines out to `n` of the eight sides are shut. */
  const shutting = (n) => { const sides = new Map(); return (a, b) => { if (!low(a, b) || a.x > 360) return false; const k = Math.round((Math.atan2(b.z - a.z, b.x - a.x) * 4) / Math.PI + 8) % 8; from.add(k); sides.set(k, k < n); return k < n; }; };
  assert.ok(placed({ shut: shutting(3) }).x < 360, 'five left are enough');
  assert.ok(placed({ shut: shutting(4) }).x > 360, 'four are not');
  assert.equal(from.size, 8);
});
test('it does not plant over a digger\'s door', () => {
  const free = placed(), digger = { digger: true, ship: { alive: true, under: true, radius: 5, flight: { position: new Vector3() } }, door: { x: free.x, z: free.z } };
  const s = placed({ list: [digger] });
  assert.ok(Math.hypot(s.x - free.x, s.z - free.z) > 13, `${s.x}, ${s.z} for ${free.x}, ${free.z}`);
});
test('it neither plants where another body lies nor rolls into one', () => {
  const free = placed(), body = { x: free.x, z: free.z, fx: 0, fz: 1, half: 6, front: 6, stern: 6 };
  const s = placed({ solid: [{ body }] });
  assert.ok(Math.hypot(s.x - body.x, s.z - body.z) > 12, `${s.x}, ${s.z}`);
  const solid = [], r = rig({ solid });
  r.run(() => r.b.leg === 'out');
  const across = { x: (r.p.x + r.b.spot.x) / 2, z: r.p.z, fx: 0, fz: 1, half: 1, front: 20, stern: 20 };
  solid.push({ body: across });
  r.run(() => r.b.leg !== 'out');
  assert.ok(r.b.leg === 'back' && r.p.x - across.x > 1, `${r.b.leg}, ${r.p.x} by ${across.x}`);
});
/** One guard down the whole of a real lane, planting wherever it sees the tower, which it does not from about where it last stood (nor at all with `never`): how often it stood. */
function drives({ way, i, whole, garage = false, never = false }) {
  const lane = laneFor(way, 'tank', i, false, garage ? WAYS_BY_GARAGE : WAYS), went = [0];
  for (let k = 1; k < lane.points.length; k++) went.push(went[k - 1] + Math.hypot(lane.points[k].x - lane.points[k - 1].x, lane.points[k].z - lane.points[k - 1].z));
  let blind = never ? Infinity : 0, stood = 0, still = 0;
  const r = rig({ laid: { ...lane, went }, garage, whole, shut: () => r.sim.time < blind }), { b, p } = r, end = whole ? went[lane.breach] - 62 : went.at(-1);
  const was = { x: p.x, z: p.z, yaw: b.yaw };
  for (let t = 0; t < 900 && b.far < end - SKYGUARD.tail - 1; t += DT) {
    r.sim.time += DT; r.guards.step(b, DT);
    if (b.phase === 'stands' && b.t > 11 && blind < r.sim.time) { stood++; blind = Infinity; }
    if (b.phase === 'goes' && b.leg === 'lane' && blind === Infinity && !never) blind = r.sim.time + 4;
    const dx = p.x - was.x, dz = p.z - was.z, by = Math.abs(wrap(b.yaw - was.yaw)), on = -dx * Math.sin(b.yaw) - dz * Math.cos(b.yaw), where = `way ${way} lane ${i}, ${b.leg}, ${p.x.toFixed(1)}, ${p.z.toFixed(1)} at ${t.toFixed(1)} s`;
    assert.ok(Math.hypot(dx, dz) <= SKYGUARD.speed * DT + 1e-6 && by <= SKYGUARD.turns * DT + 1e-6, `it neither jumps nor spins: ${where}`);
    assert.ok(Math.hypot(dx - -Math.sin(b.yaw) * on, dz - -Math.cos(b.yaw) * on) < 1e-6, `it never goes sideways: ${where}`);
    still = b.phase === 'goes' && Math.hypot(dx, dz) + by < 1e-6 ? still + DT : 0;
    assert.ok(still < 9, `held for good: ${where}`);
    was.x = p.x; was.z = p.z; was.yaw = b.yaw;
  }
  assert.ok(b.far >= end - SKYGUARD.tail - 1, `way ${way} lane ${i}: ${b.far.toFixed(0)} of ${end.toFixed(0)}, ${b.leg} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
  return stood;
}
test('wherever it planted between the buildings, it comes back to its lane and goes on to the end of that', () => {
  for (const o of [{ way: 0, i: 0, whole: false }, { way: 1, i: 1, whole: false }, { way: 4, i: 0, whole: false }, { way: 5, i: 0, whole: false, garage: true }, { way: 7, i: 0, whole: false }]) assert.ok(drives(o) > 0, `way ${o.way}`);
});
test('no bend of a lane is too tight for it, though a lane is laid out for a tank', () => {
  for (const way of [7, 9]) for (const i of [0, 1]) drives({ way, i, whole: false, never: true });
});
test('with its way back shut it plants itself again where it is, and leaves once that is free', () => {
  let blind = false;
  const solid = [], r = rig({ solid, shut: () => blind });
  r.run(() => r.b.phase === 'stands');
  const at = r.p.clone(), body = { x: r.b.spot.ax, z: at.z, fx: 0, fz: 1, half: 1, front: 20, stern: 20 };
  solid.push({ body });
  blind = true;
  r.run(() => r.b.leg === 'back' && r.b.phase === 'goes');
  r.run(() => r.b.phase === 'stands');
  assert.ok(Math.hypot(r.p.x - at.x, r.p.z - at.z) < 12, `${r.p.x}, ${r.p.z} from ${at.x}, ${at.z}`);
  solid.length = 0;
  r.run(() => r.b.phase === 'goes' && r.b.leg === 'lane');
});
/** One that sees nobody, on its lane, with `across` 16 ahead of it, 80 to each side. */
function barred(across) {
  const solid = [], r = rig({ solid, shut: () => true, whole: false });
  solid.push({ body: { x: r.p.x, z: r.p.z + 16, fx: 1, fz: 0, half: 1, front: 80, stern: 80, ...across } });
  return { ...r, solid, z: r.p.z };
}
test('what drives across its lane it waits for, and does not look for a way round', () => {
  const { b, p, run, sim, solid, z } = barred({ passes: true });
  run(() => sim.time > 15);
  assert.ok(b.phase === 'goes' && b.leg === 'lane' && !b.bend && p.x === 360 && p.z > z + 4, `${b.phase} ${b.leg} at ${p.x}, ${p.z}`);
  solid.length = 0;
  run(() => p.z > z + 30, 8);
});
test('with no way at all round what stands there it plants itself where it is, and goes on once that is gone', () => {
  const { b, p, run, solid, z } = barred();
  run(() => b.phase === 'stands', 30);
  assert.ok(p.z < z + 15, `at ${p.z} from ${z}`);
  solid.length = 0;
  run(() => p.z > z + 30, 60);
});
const edge = ({ x, z, yaw }) => [1, -1].flatMap((side) => [-SKYGUARD.stern, 0, SKYGUARD.front].map((on) => [x - Math.sin(yaw) * on + side * SKYGUARD.half * Math.cos(yaw), z - Math.cos(yaw) * on - side * SKYGUARD.half * Math.sin(yaw)]));
const between = (a, c) => Math.min(...edge(a).flatMap(([x, z]) => edge(c).map(([u, w]) => Math.hypot(x - u, z - w))));
test('two of them never choose one place, nor two with no way for a soldier between them', () => {
  const free = placed(), other = { skyguard: true, leg: 'turns', ship: { alive: true, flight: { position: new Vector3(360, 0, -200) } }, spot: { ...free } };
  const apart = (s) => Math.hypot(s.x - free.x, s.z - free.z);
  assert.ok(apart(placed({ list: [other] })) > 13);
  for (let off = -30; off <= 30; off += 3) for (const along of [0, 12]) {
    const spot = { ...free, x: free.x + off, z: free.z + along }, s = placed({ list: [{ ...other, spot }] }), gap = between(s, spot);
    assert.ok(gap > 2 * CLEAR.last, `the other ${off}, ${along} off it: ${gap.toFixed(1)} between them`);
  }
  assert.ok(apart(placed({ list: [{ ...other, ship: { ...other.ship, alive: false } }] })) < 1e-6, 'a dead one keeps none');
});
test('one comes down where it leaves a soldier a way by another that is planted, as near before its pack as that lets it', () => {
  const along = (list) => rig({ list }).b.far, other = (z) => ({ skyguard: true, leg: 'out', ship: { alive: true }, spot: { x: 377, z, yaw: -Math.PI / 2 } });
  assert.equal(along([]), 80);
  for (let z = -60; z <= 20; z += 4) {
    const far = along([other(z)]), gap = between({ x: 360, z: far - 100, yaw: Math.PI }, other(z).spot);
    assert.ok(gap > 2 * CLEAR.last && far >= 80 && far < 132, `the other at ${z}: down at ${far}, ${gap.toFixed(1)} between them`);
  }
  assert.equal(along([{ ...other(-20), leg: 'lane' }]), 80, 'one that goes on is soon gone');
});
