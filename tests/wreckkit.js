// Flights through a dead ship (src/sim/deadship.js), for tests/wreckguide.test.js and tests/tools/wreckflight.mjs: you
// never fire and cannot die; a sector's own waves come after you, each razed after a while so the next one comes.
import { Line3, Quaternion, Vector3 } from 'three';
import { DEAD_SHIP_FROM, clearRound } from '../src/sim/deadship.js';
import { ROLE_STATS, clamped, dormant, flightOf as shipFlight } from '../src/sim/ai.js';
import { hullGap, nearHull } from '../src/sim/boss.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { fillTerritory } from '../src/sim/territory.js';
import { SOLO } from '../src/sim/sectormix.js';
import { createSim } from '../src/sim/world.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { seedFor } from '../src/gen/scene.js';
import { flightOf } from './flightkit.js';
import { squadronSim } from './handskit.js';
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
  const { side = 'compact', number = 8, seed = 1, wreck = true } = options, run = wreckRun(options);
  const make = (deadShip) => createSim({
    ...sectorOptions({ ...run, deadShip }), ship: squadronSim({ side, number, wing: 0, level: 3, seed }).ship, tuning: { ...TUNING_DEFAULTS },
    loadout: mergeLoadout({ primary: { id: 'pulse', level: 3 }, secondaries: [], shield: { id: 'standard', level: 3 }, modules: [] }),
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
