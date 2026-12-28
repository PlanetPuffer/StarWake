// A cruiser that leads a wave (src/sim/cruiserwave.js, src/sim/crescent.js) flown among the big things of its sector, for
// tests/cruiserclear.test.js and tests/tools/cruiserclear.mjs: you never fire and cannot die, and fly a set way that puts a dead
// ship or a planet between it and you.
import { Vector3 } from 'three';
import { hullGap, shipHit } from '../src/sim/boss.js';
import { isSpent } from '../src/sim/crescentcharge.js';
import { GREAT_GUN } from '../src/sim/cruiser.js';
import { braking } from '../src/sim/cruiserwave.js';
import { DT, controls } from './simkit.js';
import { wreckSim } from './wreckkit.js';

export const DESIGNS = ['vigil', 'bombard', 'crescent'];
const N = 4; // a solid is measured at this many places to each half of a side

/** Places all over the outside of `hull`'s solids, in its own frame. */
function placesOn(hull) {
  const out = [], put = (s, v) => out.push((s.turn ? v.applyQuaternion(s.turn) : v).add(s.center)), ticks = Array.from({ length: 2 * N + 1 }, (_, i) => i / N - 1);
  for (const s of hull.solids) {
    if (s.type === 'box') {
      for (const x of ticks) for (const y of ticks) for (const z of ticks) if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) === 1) put(s, new Vector3(x, y, z).multiply(s.half));
    } else if (s.type === 'hull') for (const a of s.corners) for (const b of s.corners) put(s, new Vector3(...a).lerp(new Vector3(...b), 0.5));
    else for (const z of ticks) for (let k = 0; k < 24; k++) for (const r of [s.outer, s.outer / 2]) put(s, new Vector3(Math.cos((k * Math.PI) / 12) * r, Math.sin((k * Math.PI) / 12) * r, z * s.half));
  }
  return out;
}

/** The ways you fly: where you are after `t` s, of `at` (the line through the wreck, its middle and axes, the nearest planet). */
export const WAYS = {
  /** To and fro through the wreck. */
  through({ line }, t) {
    const legs = line.slice(1).map((b, i) => b.distanceTo(line[i])), all = legs.reduce((n, d) => n + d, 0);
    let left = (60 * t) % (2 * all), k = 0;
    if (left > all) left = 2 * all - left;
    while (k < legs.length - 1 && left > legs[k]) left -= legs[k++];
    return line[k].clone().lerp(line[k + 1], left / legs[k]);
  },
  /** In its middle hall, never coming out. */
  hiding: ({ line, ahead }, t) => line[line.length >> 1].clone().addScaledVector(ahead, 12 * Math.sin(t)),
  /** Round it, past its ends. */
  round: ({ middle, ahead, side }, t) => middle.clone().addScaledVector(ahead, Math.cos(t * 0.15) * 700).addScaledVector(side, Math.sin(t * 0.15) * 350),
  /** Over and under it, along its length. */
  over: ({ middle, ahead, side, up }, t) => middle.clone().addScaledVector(up, Math.cos(t * 0.2) * 300).addScaledVector(side, Math.sin(t * 0.2) * 300).addScaledVector(ahead, Math.sin(t * 0.05) * 400),
  /** Close round a planet, whose far side it comes to. */
  planet: ({ planet }, t) => planet.pos.clone().add(new Vector3(Math.cos(t * 0.05), 0.1, Math.sin(t * 0.05)).multiplyScalar(planet.radius + 60)),
};

/**
 * `design` called into a sector with a dead ship in it (`wreck` false: the same without) from the way of `from` ('wreck': the wreck's; 'away': the other; 'nose'), you flying
 * `way` for `seconds`. `{ gap (the least from its whole hull to the wreck's: Infinity if ever 300 off), body (to a body's harm), still (the longest it
 * stood, but for a Crescent that lies spent or a Bombard that stops to fire), lit (its lanes and its lamps' lines), through (those that went on past a wall of the wreck), stopped (those that ended on one), hits, off (how far from you, at the mean) }`, or null with no planet to fly round.
 */
export function flyClear({ design, way = 'through', seed = 1, seconds = 120, from = 'wreck', wreck = true, number = 8 }) {
  const { sim, ship } = wreckSim({ side: design === 'bombard' ? 'hegemony' : 'compact', slot: 'rival1', number, environment: ['belt', 'corona'][seed % 2], seed, wreck });
  const { position: middle, quaternion } = ship.flight, axis = (x, y, z) => new Vector3(x, y, z).applyQuaternion(quaternion), f = sim.player.flight;
  const at = {
    middle, ahead: axis(0, 0, -1), up: axis(0, 1, 0), side: axis(1, 0, 0), planet: sim.bodies.find((b) => b.kind === 'planet'),
    line: ship.plan.line.map((v) => v.clone().applyQuaternion(quaternion).add(middle)),
  };
  if (way === 'planet' && !at.planet) return null;
  const fly = (t) => WAYS[way](at, t), calls = { wreck: middle, away: middle.clone().negate(), nose: new Vector3(0, 0, -1) };
  sim.phaseTimer = Infinity;
  f.position.copy(fly(0));
  const c = design === 'crescent' ? sim.callCrescent(calls[from]) : sim.callCruiser(design, calls[from]);
  const out = { gap: Infinity, body: Infinity, still: 0, lit: 0, through: 0, stopped: 0, hits: 0, off: 0 }, was = new Vector3(), p = new Vector3(), met = new Set();
  let places = null, hull = null, still = 0, n = 0;
  const firing = () => design === 'bombard' && (c.volley?.shells[0].state === 'laid' || (c.wait > GREAT_GUN.charge && braking(c) < 1)); // a breech open, or a shot near
  for (let i = 0; i < seconds / DT; i++) {
    const here = fly(i * DT), going = fly((i + 1) * DT).sub(here).divideScalar(DT);
    f.position.copy(here);
    f.velocity.copy(going);
    sim.player.dmg.shield = 0;
    sim.player.dmg.hull = sim.player.dmg.hullMax = 1e6;
    sim.step(DT, controls(sim));
    f.position.copy(here);
    f.velocity.copy(going);
    for (const e of sim.drainEvents()) if (e.type === 'shellStrike') out.hits++;
    if (c.arrival > 0) continue;
    if (n++ > 0) still = c.flight.position.distanceTo(was) < 0.5 * DT && !(c.charge && isSpent(c)) && !firing() ? still + DT : 0;
    out.still = Math.max(out.still, still);
    was.copy(c.flight.position);
    out.off += was.distanceTo(here);
    if (n % 15 !== 1) continue;
    for (const b of sim.bodies) out.body = Math.min(out.body, hullGap(c, b.pos) - b.harm);
    if (!wreck) continue;
    for (const s of [...(c.volley?.shells ?? []), ...sim.lines]) {
      if (met.has(s)) continue;
      met.add(s);
      out.lit++;
      if (shipHit(ship, s.from, p.lerpVectors(s.from, s.to, 0.999), 0, 1) !== null) out.through++;
      else if (Math.abs(hullGap(ship, s.to)) < 0.5) out.stopped++;
    }
    if (hullGap(ship, was) > c.radius + 300) continue;
    if (hull !== c.hull) places = placesOn((hull = c.hull));
    for (const v of places) out.gap = Math.min(out.gap, hullGap(ship, p.copy(v).applyQuaternion(c.flight.quaternion).add(was), out.gap));
  }
  out.off /= n;
  return out;
}
