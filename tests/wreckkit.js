// Flights through a dead ship (src/sim/deadship.js), for tests/wreckguide.test.js and tests/tools/wreckflight.mjs: you
// never fire and cannot die; a sector's own waves come after you, each razed after a while so the next one comes.
import { Line3, Quaternion, Vector3 } from 'three';
import { DEAD_SHIP_FROM, clearRound } from '../src/sim/deadship.js';
import { ROLE_STATS, clamped, dormant, flightOf as shipFlight } from '../src/sim/ai.js';
import { hullGap, nearHull, shipHit } from '../src/sim/boss.js';
import { hullAvoidance } from '../src/sim/capital.js';
import { createRng } from '../src/core/rng.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { fillTerritory } from '../src/sim/territory.js';
import { SOLO } from '../src/sim/sectormix.js';
import { createSim } from '../src/sim/world.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { seedFor } from '../src/gen/scene.js';
import { flightOf } from './flightkit.js';
import { HANDS, PILOTS, squadronSim } from './handskit.js';
import { DT, controls } from './simkit.js';

/** How long a wave has after you before it is razed for the next. */
const WAVE = 60;
/** A ship that stays within this of one place (a slow one, within half a second at its best speed) is still; it is stuck if it is at a wall or being led as well: many stand off you by choice. */
const STILL = 10, AT_WALL = 4;
const still = (e) => Math.min(STILL, (e.params ?? shipFlight(e)).maxSpeed / 2);
/** A ship this near the line through the wreck is in its halls (their half height is 63). */
const IN_HALLS = 60;
const FORWARD = new Vector3(0, 0, -1);
/** Who comes at a side's own space. */
const ATTACKER = { compact: 'hegemony', hegemony: 'compact', bloom: 'compact' };

/** The run of a sector `number` with a dead ship in it, flown for `side` (null: unaligned), in the space of `slot` (see territory.js fillTerritory). */
export function wreckRun({ side = 'compact', slot = 'open', number = 8, environment = 'belt', seed = 1 } = {}) {
  if (number < DEAD_SHIP_FROM) throw new Error('no dead ship so early');
  return {
    ...createRun(seed, [], 'wayfarer', side), sector: number, boss: null, planet: false, twist: null, mix: SOLO, deadShip: true,
    territory: fillTerritory(slot, side, ATTACKER[side] ?? 'compact'), sectorSeed: seedFor(environment, seed * 97),
  };
}

/** That sector's sim; with `wreck` false, the same field, the place where the wreck would lie left empty. */
export function wreckSim(options = {}) {
  const { side = 'compact', number = 8, seed = 1, wreck = true, level = 3, abilities = {} } = options, run = wreckRun(options);
  const make = (deadShip) => createSim({
    ...sectorOptions({ ...run, deadShip }), ship: squadronSim({ side, number, wing: 0, level, seed }).ship, tuning: { ...TUNING_DEFAULTS },
    loadout: mergeLoadout({ primary: { id: 'pulse', level }, secondaries: [], shield: { id: 'standard', level }, modules: [], abilities }),
  });
  const sim = make(true);
  if (wreck) return { sim, ship: sim.deadShip };
  const plain = make(false), kept = clearRound(plain.plan, sim.deadShip);
  const places = new Set([...kept.asteroids, ...kept.satellites].map((o) => o.pos.join()));
  for (const a of plain.asteroids) if (!places.has(a.pos.toArray().join())) a.alive = false;
  return { sim: plain, ship: sim.deadShip };
}

/** What each way of flying does: where you are and how you move after `dt` more, `f` your flight, `line` the way through in the world. */
const WAYS = {
  /** To and fro through it at `speed`. */
  through(line) {
    let leg = 1, way = 1;
    return (f, dt, speed) => {
      let left = speed * dt;
      for (;;) {
        const d = f.position.distanceTo(line[leg]);
        if (d > left) break;
        f.position.copy(line[leg]);
        left -= d;
        if (!line[leg + way]) way = -way;
        leg += way;
      }
      const dir = line[leg].clone().sub(f.position).normalize();
      f.position.addScaledVector(dir, left);
      f.velocity.copy(dir).multiplyScalar(speed);
    };
  },
  /** Round and round in its middle hall, never coming out. */
  hiding(line, middle) {
    let round = 0;
    return (f, dt, speed) => {
      round += (dt * speed * 0.3) / 12;
      f.position.copy(middle).addScaledVector(f.velocity.set(Math.cos(round), 0, Math.sin(round)), 12);
      f.velocity.set(-Math.sin(round), 0, Math.cos(round)).multiplyScalar(speed * 0.3);
    };
  },
};

/**
 * One flight, `way` (see WAYS) at `speed`, `wing`men called every WAVE, against the waves or a rival `flight` of so many, until the sector's waves are over or `seconds`:
 * `{ spawned, mates, matesOnWalls, walls: [{ role, id, … }], others (dead of anything else), stuck (the longest any was, see STILL), stuckBy,
 * scraped (the hull they lost on its walls, a ship), taken (what they landed on you), inside (the share of enemy time in its halls), seconds, ms (a step) }`. `watch(sim, ship, i)` is called after each step.
 */
export function flyWreck({ way = 'through', speed = 60, seconds = 330, watch = null, wing = false, flight = 0, ...options } = {}) {
  const { sim, ship } = wreckSim(options), solid = options.wreck !== false, p = sim.player, f = p.flight;
  const world = (v) => v.clone().applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
  const line = ship.plan.line.map(world), move = WAYS[way](line, world(ship.plan.pieces[4].middles[0]));
  const legs = line.slice(1).map((b, i) => new Line3(line[i], b)), on = new Vector3();
  const inHalls = (q) => legs.some((l) => l.closestPointToPoint(q, true, on).distanceTo(q) < IN_HALLS);
  const seen = new Map(), walls = [], turn = new Quaternion(), keep = new Vector3(), going = new Vector3();
  let others = 0, stuck = 0, stuckBy = null, taken = 0, foe = 0, inside = 0, scraped = 0, us = 0, steps = 0, razeAt = WAVE;
  f.position.copy(line[0]);
  f.quaternion.setFromUnitVectors(FORWARD, line[1].clone().sub(line[0]).normalize());
  const total = seconds / DT, mates = new Map(), matesOnWalls = [];
  if (flight > 0) { // a rival flight in place of the waves
    sim.phaseTimer = Infinity;
    sim.spawnFlight(flightOf(options.side ?? 'compact', flight, options.seed ?? 1), line[0].clone().addScaledVector(line[1].clone().sub(line[0]).normalize(), -500));
  }
  for (; steps < total && sim.phase !== 'gate'; steps++) {
    if (wing && steps % (WAVE / DT) === 0) sim.callWing();
    move(f, DT, speed);
    f.quaternion.slerp(turn.setFromUnitVectors(FORWARD, going.copy(f.velocity).normalize()), 0.08);
    keep.copy(f.position);
    going.copy(f.velocity);
    p.dmg.shield = 0;
    p.dmg.hull = p.dmg.hullMax = 1e6;
    const at = process.cpuUsage();
    sim.step(DT, controls(sim));
    const took = process.cpuUsage(at);
    us += took.user + took.system;
    taken += 1e6 - p.dmg.hull;
    f.position.copy(keep);
    f.velocity.copy(going);
    sim.drainEvents();
    for (const e of sim.enemies) {
      if (e.friendly || e.mount || ROLE_STATS[e.role].moored || e.arrival > 0) continue;
      let s = seen.get(e);
      if (!s) seen.set(e, (s = { still: e.flight.position.clone(), since: sim.time, hull: e.dmg.hull }));
      if (solid && e.dmg.hull < s.hull && hullGap(ship, e.flight.position) < e.radius + 1.5) scraped += s.hull - Math.max(0, e.dmg.hull);
      s.hull = e.dmg.hull;
      if (!e.alive) continue;
      foe++;
      const at = nearHull(ship, e.flight.position, 0);
      if (at && inHalls(e.flight.position)) inside++;
      if (!at || !(e.led?.to || hullGap(ship, e.flight.position) < e.radius + AT_WALL) || e.latch || dormant(e) || clamped(e) || e.stun > 0 || e.flight.position.distanceTo(s.still) > still(e)) {
        s.still.copy(e.flight.position);
        s.since = sim.time;
      } else if (sim.time - s.since > stuck) [stuck, stuckBy] = [sim.time - s.since, e.role];
    }
    for (const [e, s] of seen) {
      if (e.alive || s.dead) continue;
      s.dead = true;
      if (solid && hullGap(ship, e.flight.position) < e.radius + 1.5) walls.push({ role: e.role, id: e.id, at: sim.time, pos: e.flight.position.clone() });
      else others++;
    }
    for (const w of sim.wing) if (!mates.has(w)) mates.set(w, true);
    for (const [w, up] of mates) {
      if (!up || w.alive) continue;
      mates.set(w, false);
      if (hullGap(ship, w.flight.position) < w.radius + 1.5) matesOnWalls.push(w.callsign);
    }
    watch?.(sim, ship, steps);
    if (sim.time > razeAt) {
      for (const [e, s] of seen) if (e.alive) s.dead = true;
      sim.killAllEnemies();
      razeAt = sim.time + WAVE;
    }
  }
  return { spawned: seen.size, mates: mates.size, matesOnWalls, walls, others, stuck, stuckBy, scraped: scraped / Math.max(1, seen.size), taken, inside: inside / Math.max(1, foe), seconds: steps * DT, ms: us / 1000 / steps };
}

/** Pilots in it: handskit's two, and a weak one in a stock ship who flies slower and aims worse. `speed` is what they hold in its halls. */
export const WRECK_HANDS = Object.freeze({
  weak: Object.freeze({ level: 1, wander: 2.4, lag: 0.22, cone: 8, reach: 130, speed: 45 }),
  average: Object.freeze({ ...HANDS.average, cone: 6, reach: 160, speed: 58 }),
  good: Object.freeze({ ...HANDS.good, cone: 5, reach: 190, speed: 66 }),
});
const SEEN = Math.PI / 3, CLOSE = 40; // they shoot at what lies this near their nose, until they are this near it

/**
 * One flight through it from past its bow to past its stern without stopping, by `hands` (WRECK_HANDS), with nobody else
 * there: with `shoots`, they shoot the guns that wake and the crates they see, and fetch what those let go. `guns` false:
 * its guns broken beforehand. What came of it: `lost` (all the shield and hull taken off them) and `hull` (hull lost at its
 * end), both as shares of a full ship's shield and hull, and of its hull; `died`; `broke` (guns), `got` (consumables), `seconds`.
 */
export function flyThrough({ hands = 'average', shoots = true, guns = true, seed = 1, seconds = 90, watch = null, ...options } = {}) {
  const h = WRECK_HANDS[hands], { sim, ship } = wreckSim({ ...options, seed, level: h.level }), p = sim.player, f = p.flight;
  const line = ship.plan.line.map((v) => v.clone().applyQuaternion(ship.flight.quaternion).add(ship.flight.position));
  const rng = createRng(seed).fork('wreck hands'), phase = Array.from({ length: 4 }, () => rng.range(0, 2 * Math.PI));
  const aim = new Vector3(), want = new Vector3(), nose = new Vector3(), to = new Vector3(), right = new Vector3(), up = new Vector3(), was = new Vector3();
  const full = p.dmg.shieldMax + p.dmg.hullMax, clear = (at, pad) => shipHit(ship, f.position, at, pad, 1) === null;
  const left = new Map(); // what they gave up on, and when
  if (!guns) for (const g of ship.guns) sim.projectiles.spawn({ pos: g.pos.clone().addScaledVector(g.up, 6), vel: g.up.clone().multiplyScalar(-200), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  sim.phaseTimer = Infinity;
  f.position.copy(line[0]);
  f.quaternion.setFromUnitVectors(FORWARD, was.copy(line[1]).sub(line[0]).normalize());
  f.velocity.copy(was).multiplyScalar(h.speed);
  aim.copy(was);
  let k = 1, lost = 0, got = 0, i = 0;
  for (; i < seconds / DT && p.alive && k < line.length; i++) {
    const t = sim.time;
    while (k < line.length && (f.position.distanceTo(line[k]) < 26 || to.copy(line[k]).sub(line[k - 1]).dot(want.copy(f.position).sub(line[k])) > 0)) k++;
    if (k === line.length) break;
    want.copy(line[k]);
    if (k + 1 < line.length && clear(line[k + 1], 9)) want.copy(line[k + 1]);
    let mark = null, fetch = null;
    if (shoots) {
      forwardOf(f.quaternion, nose);
      fetch = sim.pickups.find((q) => q.alive && q.kind === 'consumable' && clear(q.pos, 5));
      let near = h.reach;
      for (const g of [...ship.guns, ...ship.crates]) {
        const d = g.pos.distanceTo(f.position);
        if (!g.alive || g.mode === 'asleep' || d > near || t < (left.get(g) ?? 0) || nose.angleTo(to.copy(g.pos).sub(f.position)) > SEEN || !clear(to.copy(g.pos).addScaledVector(g.up ?? was.set(0, 0, 0), 5), 0)) continue;
        if (d < CLOSE) left.set(g, t + 4);
        else [mark, near] = [g, d];
      }
    }
    if (fetch) want.copy(fetch.pos);
    else if (mark) want.copy(mark.pos);
    want.sub(f.position).normalize();
    const wave = (a, b, j) => (Math.sin(a * t + phase[j]) + Math.sin(b * t + phase[j + 1])) / 2, wander = Math.tan((h.wander * Math.PI) / 180);
    want.addScaledVector(rightOf(f.quaternion, right), wander * wave(1.7, 0.6, 0)).addScaledVector(upOf(f.quaternion, up), wander * wave(1.3, 0.8, 2)).normalize();
    aim.lerp(want, 1 - Math.exp(-DT / h.lag)).normalize();
    const off = mark ? forwardOf(f.quaternion, nose).angleTo(to.copy(mark.pos).sub(f.position)) : Infinity, had = p.dmg.shield + p.dmg.hull;
    const v = f.velocity.length(), hold = fetch || mark ? h.speed * 0.7 : h.speed;
    sim.step(DT, controls(sim, { aimDir: aim.clone(), throttle: v < hold - 2 ? 1 : v > hold + 2 ? -1 : 0, fire: off < (h.cone * Math.PI) / 180 }));
    lost += Math.max(0, had - p.dmg.shield - Math.max(0, p.dmg.hull));
    for (const e of sim.drainEvents()) if (e.type === 'pickup' && e.kind === 'consumable') got++;
    watch?.(sim, ship, i);
  }
  return { lost: lost / full, hull: 1 - Math.max(0, p.dmg.hull) / p.dmg.hullMax, died: !p.alive, broke: guns ? ship.guns.filter((g) => !g.alive).length : 0, guns: ship.guns.length, got, crates: ship.crates.length, seconds: i * DT, through: k === line.length };
}

/**
 * A sector with a dead ship in it fought to its end by `hands` (handskit's), at most `seconds`: `where` 'hall', from its middle hall, its guns broken beforehand,
 * never leaving it; 'out', where the fight goes, kept off its walls as an enemy is; 'none', the same field without it. `clear` (seconds, or null) and
 * `taken`, the hull and shield lost over the fight in full ships' worth (the hull is made good each step, so all fly to the end).
 */
export function fightThere({ where = 'out', hands = 'average', seconds = 400, seed = 1, ...options } = {}) {
  const { sim, ship } = wreckSim({ ...options, seed, level: 3, wreck: where !== 'none' }), p = sim.player, f = p.flight, fly = PILOTS[hands](seed);
  const middle = ship.plan.pieces[4].middles[0].clone().applyQuaternion(ship.flight.quaternion).add(ship.flight.position), home = new Vector3();
  if (where === 'hall') {
    f.position.copy(middle);
    for (const g of ship.guns) g.alive = false; // the best such a place could be: its guns broken first, at no cost
  }
  let taken = 0, i = 0;
  for (; i < seconds / DT && !sim.cleared; i++) {
    const had = p.dmg.hull + p.dmg.shield;
    let c = fly(sim);
    if (where === 'hall') {
      home.copy(middle).sub(f.position);
      c = { ...c, boost: false, throttle: -1, brake: true, ...(home.length() > 14 && { aimDir: home.clone().normalize(), throttle: 0, brake: false }) };
    } else if (where === 'out') c = { ...c, aimDir: hullAvoidance(p, ship, 2.5, 40, 4, c.aimDir.clone()).normalize() };
    sim.step(DT, c);
    taken += Math.max(0, had - p.dmg.hull - p.dmg.shield);
    p.dmg.hull = p.dmg.hullMax;
    sim.drainEvents();
  }
  return { clear: sim.cleared ? i * DT : null, taken: taken / (p.dmg.hullMax + p.dmg.shieldMax), wave: sim.waveIndex };
}
