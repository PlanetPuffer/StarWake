// What a person can make out of a ship that has gone dark (the Ghost: src/sim/ghostfight.js), for the scripted pilots: the
// wisp at each of its kicks, the stars bent before it, the edge of it close by, the sparks of a shot that landed and, for a
// good ear, its hum (docs/superpowers/specs/2026-12-24-ghost-boss-design.md, §6 and §10). They fly by that and no more.
import { Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';

/** How `late` each takes a thing in (s), how far off they see a wisp, and (at what angle off their nose, degrees) the stars bend, whether they hear it, how sure they read its way and how far wrong (degrees), how long they shoot on once nothing tells them, and how far their aim wanders. */
const EYES = {
  average: { late: 0.4, wisp: 260, bend: [80, 2.5], hears: false, sure: 0.7, slant: 25, fires: 2.2, wander: 9 },
  good: { late: 0.25, wisp: 380, bend: [120, 4], hears: true, sure: 0.9, slant: 12, fires: 1.6, wander: 6 },
};
const DEG = Math.PI / 180, VIEW = 45 * DEG, EDGE = 70, QUIET = 1.2; // what is in view, how near its edge shows, and how long untold before they turn to the hum
const _to = new Vector3(), _nose = new Vector3();

/** The eye of a pilot of `hand` ('average' or 'good') on a boss: `see` it each step; `pos` and `vel` are where they think it is and goes. */
export function createEye(hand) {
  const E = EYES[hand], pos = new Vector3(), vel = new Vector3(), told = [];
  let age = 0, kicking = false, lit = null, since = 0;
  return {
    pos, vel,
    /** The light where it is about to come out of a jump, once they have seen that open before them (they turn to it), or null. */
    light(sim, { ai: { mode, jump } }) {
      if (mode !== 'jump') return (lit = null);
      const f = sim.player.flight, off = _to.copy(jump.at).sub(f.position).angleTo(forwardOf(f.quaternion, _nose));
      if (!lit && off < VIEW) [lit, since] = [jump.at, sim.time];
      return lit && sim.time - since >= E.late ? lit : null;
    },
    /** Whether they still shoot at where they think it is. */
    get sure() { return age < E.fires; },
    /** A step of `dt` on: `hitAt` is where a shot of theirs landed on it in the last, or null. */
    see(sim, { ai, flight, hidden }, dt, hitAt = null) {
      const f = sim.player.flight, t = sim.time, ends = kicking && !(ai.kick > 0);
      kicking = ai.kick > 0;
      if (!hidden) {
        pos.copy(flight.position);
        vel.copy(flight.velocity);
        age = told.length = 0;
        return;
      }
      age += dt;
      pos.addScaledVector(vel, dt);
      const far = _to.copy(flight.position).sub(f.position).length(), off = _to.angleTo(forwardOf(f.quaternion, _nose));
      if (ends && off < VIEW && far < E.wisp) told.push({ at: t + E.late, t, pos: flight.position.clone(), vel: flight.velocity.clone() });
      if (hitAt) told.push({ at: t + 0.6 * E.late, t, pos: hitAt.clone(), vel: null });
      while (told.length > 0 && told[0].at <= t) {
        const sign = told.shift();
        if (sign.vel) vel.copy(sign.vel).multiplyScalar(E.sure).applyAxisAngle(_to.set(Math.sin(7 * sign.t), Math.cos(5 * sign.t), Math.sin(3 * sign.t + 1)).normalize(), E.slant * DEG);
        pos.copy(sign.pos).addScaledVector(vel, t - sign.t);
        age = 0;
      }
      if (off < VIEW && far < EDGE) {
        pos.copy(flight.position);
        vel.copy(flight.velocity);
        age = 0;
      } else if (far < E.bend[0] && off < E.bend[1] * DEG) {
        pos.lerp(flight.position, 6 * dt);
        vel.lerp(flight.velocity, 2 * dt);
        age = Math.min(age, 0.3);
      } else if (E.hears && age > QUIET) {
        _to.copy(flight.position).sub(f.position).normalize().add(_nose.set(0.45 * Math.sin(0.9 * t + 1), 0.45 * Math.cos(0.7 * t), 0));
        pos.lerp(_to.normalize().multiplyScalar(Math.max(120, pos.distanceTo(f.position))).add(f.position), 1.5 * dt);
      }
    },
    /** Where they point, into `out`: at the thought, wandering wider the longer nothing has told them. */
    aim(sim, out) {
      const t = sim.time;
      return out.set(Math.sin(1.9 * t), Math.cos(1.3 * t), Math.sin(1.1 * t + 2)).multiplyScalar(E.wander + 14 * Math.min(3, age)).add(pos);
    },
  };
}

/** Which of a Ghost and its false ghosts (src/sim/ghostfalse.js) they shoot at, for they cannot tell: the one nearest their nose, till it tears. */
export function takenFor(sim, boss) {
  const f = sim.player.flight, nose = forwardOf(f.quaternion, _nose);
  let best = boss, least = Infinity;
  for (const s of [boss, ...boss.ai.falses.out]) {
    const off = _to.copy(s.flight.position).sub(f.position).angleTo(nose);
    if (off < least) [best, least] = [s, off];
  }
  return best;
}

/** Where a shot of anybody's last landed on `boss` or a part of it among `events`, or null. */
export function landedOn(boss, events) {
  let at = null;
  for (const e of events) if (e.type === 'hit' && e.pos && (e.targetId === boss.id || boss.parts.some((p) => p.id === e.targetId))) at = e.pos;
  return at;
}
