// Whether an Organ's sounds, and an Anvil's shell with them, leave a way out (not a test file itself; read by tests/organways.test.js and
// tests/tools/organways.mjs): a stock ship flown in the flight model alone, from many starts, by a hand that hears each sound, holds on for
// `HEARS` seconds after its spot is taken and then turns, climbs, dives, brakes or opens the throttle, with no boost, trying every way for each in turn.
import { Quaternion, Vector3 } from 'three';
import { curveAhead, leadTarget } from '../src/sim/ai.js';
import { createFlightState, forwardOf, rightOf, stepFlight, steerTo, upOf } from '../src/sim/flight.js';
import { GREAT, SMALL, SPEED, createFront, passes, wideAt } from '../src/sim/organfront.js';
import { LONE, PLACES, SOUND } from '../src/sim/organfight.js';
import { shipStats, trackIds } from '../src/sim/progress.js';
import { createSim } from '../src/sim/world.js';
import { BERTHS, HORNS, STATIONS, UNIT } from '../src/gen/warships/organlayout.js';

export const HEARS = 0.35;
const offMouth = (at) => new Vector3(...at).sub(new Vector3(...HORNS[0].at)).multiplyScalar(UNIT);
/** Its satellites, docked and at their stations, off the great horn's mouth, which faces -Z. */
export const DOCKED = BERTHS.map(({ at }) => offMouth(at)), LOOSE = STATIONS.map(offMouth);
const DT = 1 / 60, SHELL = { speed: 150, radius: 1.4 };
const UP = new Vector3(0, 1, 0);

const flyers = new Map();
/** `ship`'s flight as it is flown, stock, and how near is a hit (world.js's). */
export function flyer(ship) {
  if (!flyers.has(ship)) {
    const tracks = Object.fromEntries(trackIds(ship).map((t) => [t, 1]));
    const { player } = createSim({ seed: 1, environment: 'belt', bare: {}, ship: shipStats({ ship, shipSeed: 0, fleet: { [ship]: { tracks, secondarySlots: 3, moduleSlots: 1 } }, mastery: {}, side: null, standing: {} }) });
    flyers.set(ship, { params: player.params, radius: 0.9 * player.radius });
  }
  return flyers.get(ship);
}

/** The ways a hand may turn: where it points its nose (a turn of its own frame) and what it does with its throttle. */
const WAYS = [];
for (const throttle of [1, -1]) {
  WAYS.push({ turn: 0, round: 0, throttle });
  for (let i = 0; i < 8; i++) WAYS.push({ turn: 1.5, round: (i * Math.PI) / 4, throttle });
}
const aimOf = (q, { turn, round }) => forwardOf(q, new Vector3()).multiplyScalar(Math.cos(turn))
  .addScaledVector(rightOf(q, new Vector3()), Math.sin(turn) * Math.cos(round)).addScaledVector(upOf(q, new Vector3()), Math.sin(turn) * Math.sin(round));

/** Sixty-three starts `far` before a mouth at the origin: seven headings, three speeds, flying straight or turning to either side; `up`: how high round it (radians). */
export function starts(params, far, up = 0) {
  const out = [];
  for (let h = 0; h < 7; h++) for (const throttle of [0.2, 0.6, 1]) for (const turning of [0, 1, -1]) {
    const f = createFlightState({ position: new Vector3(0, far * Math.sin(up), -far * Math.cos(up)), quaternion: new Quaternion().setFromAxisAngle(UP, (h * 2 * Math.PI) / 7), params });
    f.throttle = throttle;
    f.velocity.setLength(params.minSpeed + throttle * (params.maxSpeed - params.minSpeed));
    out.push({ f, turning, turn: new Vector3() });
  }
  return out;
}
const again = ({ f, turning, turn }) => ({ f: { ...f, position: f.position.clone(), quaternion: f.quaternion.clone(), velocity: f.velocity.clone(), spin: f.spin.clone() }, turning, turn: turn.clone() });

const TURN_TRACK = 3, _was = new Vector3(), _acc = new Vector3();
/** One step of ship `s`, flying `way` ({ dir, throttle }) or, with none yet, as it started. */
function fly(s, way, params, dt) {
  const { f } = s;
  _was.copy(f.velocity);
  const c = way ? { ...steerTo(f, way.dir, upOf(f.quaternion, _acc)), throttle: way.throttle } : { pitch: 0, yaw: 0.5 * s.turning, roll: 0, throttle: 0 };
  stepFlight(f, { ...c, boost: false }, params, dt);
  s.turn.lerp(_acc.copy(f.velocity).sub(_was).divideScalar(dt), 1 - Math.exp(-TURN_TRACK * dt)); // as the fort reads it (ai.js readTurn)
}

/** Where a sound leaving `from` in `tell` seconds at `speed` meets ship `s`, flying as it does. */
function spotFor(from, s, tell, speed) {
  const at = (t) => curveAhead(s.f.position, s.f.velocity, s.turn, t, new Vector3());
  for (let t = tell; t < 10; t += 0.02) if (at(t).distanceTo(from) <= speed * (t - tell)) return at(t);
  return at(10);
}
/** The chord's fronts, or its great one alone, for a spot as organfight.js lays them. */
function chord(spot, sats, time) {
  const mouth = new Vector3(), bites = new Map(), out = [createFront({ kind: GREAT, from: mouth, spot, bites, time, who: null, serial: 0 })];
  const far = spot.length(), line = spot.clone().divideScalar(far), right = new Vector3(1, 0, 0).addScaledVector(line, -line.x).normalize(), up = new Vector3().crossVectors(line, right).negate();
  sats.forEach((from, i) => {
    const wide = wideAt(GREAT, far) + wideAt(SMALL, spot.distanceTo(from)), { side, up: high } = PLACES[i];
    const to = spot.clone().addScaledVector(right, side * Math.cos(high) * wide).addScaledVector(up, Math.sin(high) * wide);
    out.push(createFront({ kind: SMALL, from, spot: to, speed: Math.min(SOUND.fastest, Math.max(SPEED, to.distanceTo(from) / (far / SPEED))), bites, time, who: null, serial: 0 }));
  });
  return out;
}

/**
 * Whether the ship of `start` has a way past every one of `blows` with no boost. A blow is `{ what, at, from, sats }`: `what` a `chord` (the great
 * horns', `sats`: where docked satellites sing with it), a `lone` satellite's sound or an Anvil's `shell`; `at`, the second its sound leaves its mouth `from`, or the shell its gun. `ways`: what it may do about it (none: it flies on).
 */
export function wayPast(start, params, radius, blows, ways = WAYS) {
  const aims = (b, s) => (b.what === 'chord' ? b.at - SOUND.tell : b.what === 'shell' ? b.at : b.at - SOUND.tell + (b.from.distanceTo(s.f.position) < LONE.close ? LONE.soon : LONE.aims));
  /** On from `state`, second `t0`, `way` held, the blows in `air` aimed already: tries each way as the next is heard. */
  const on = (s, t0, way, air, left, turns) => {
    let t = t0;
    for (;;) {
      const next = turns.length ? turns[0] : Infinity;
      if (t >= next - 1e-9) return (ways.length ? ways.some((w) => on(again(s), t, { dir: aimOf(s.f.quaternion, w), throttle: w.throttle }, air.map((a) => (a.shell ? { ...a, shell: a.shell.clone() } : { ...a })), [...left], turns.slice(1))) : on(s, t + 1e-6, null, air, left, turns.slice(1)));
      for (let i = left.length - 1; i >= 0; i--) {
        if (t < aims(left[i], s) - 1e-9) continue;
        const [b] = left.splice(i, 1), tell = b.at - t;
        if (b.what === 'chord') air.push(...chord(spotFor(b.from, s, tell, SPEED), b.sats ?? [], b.at).map((f) => ({ f, at: b.at, r: radius, flown: 0 })));
        else if (b.what === 'lone') air.push({ f: createFront({ kind: SMALL, from: b.from, spot: spotFor(b.from, s, tell, LONE.speed), speed: LONE.speed, time: b.at, who: null, serial: 0 }), at: b.at, r: radius, flown: 0 });
        else {
          const dir = leadTarget(b.from, s.f.position, s.f.velocity, SHELL.speed, new Vector3()) ?? s.f.position.clone();
          air.push({ shell: b.from.clone(), vel: dir.sub(b.from).setLength(SHELL.speed), at: b.at });
        }
        turns = [...turns, t + HEARS].sort((x, y) => x - y);
      }
      _was.copy(s.f.position);
      const was = _was.clone();
      fly(s, way, params, DT);
      t += DT;
      for (let i = air.length - 1; i >= 0; i--) {
        const a = air[i];
        if (t <= a.at) continue;
        if (a.shell) {
          a.shell.addScaledVector(a.vel, DT);
          if (a.shell.distanceTo(s.f.position) < radius + SHELL.radius) return false;
          if (a.shell.clone().sub(s.f.position).dot(a.vel) > 20 * SHELL.speed) air.splice(i, 1);
          continue;
        }
        const flown = a.flown;
        a.flown += a.f.speed * DT;
        a.f = { ...a.f, flown: a.flown };
        if (passes(a.f, flown, was, s.f.position, radius)) return false;
        if (a.flown - s.f.position.clone().sub(a.f.from).dot(a.f.dir) > 40) air.splice(i, 1);
      }
      if (!air.length && !left.length && !turns.length) return true;
      if (t > 12) return true;
    }
  };
  return on(again(start), 0, null, [], [...blows], []);
}

/** Of the starts `far` off, how many have a way past `blowsAt(start)`. */
export function wayOuts(ship, far, blowsAt, up = 0) {
  const { params, radius } = flyer(ship);
  const all = starts(params, far, up);
  return { of: all.length, out: all.filter((s) => wayPast(s, params, radius, blowsAt(s))).length };
}
