// How a ship that flies itself finds its way round the great pieces of a dead ship that lie about the rogues' space (gen/roguespace.js) and
// the hulls on their shore (gen/shore.js). Its own mind (ai.js, wing.js) makes straight for what it is after and is pushed off a wall
// only as it is about to hit it: with a plate square between the two, the one undoes the other, and it hangs there shooting into the
// plate. So its controls pass through here: while something that never breaks stands between it and its mark it is led the
// clear way that turns least from there, holds its fire, and has its own controls back as soon as it can see its mark again.
import { Vector3 } from 'three';
import { ROLE_STATS, dormant, steerToward } from './ai.js';
import { reachesSphere } from './collision.js';
import { forwardOf } from './flight.js';
import { after } from './wreckguide.js';

const LOOK = 0.25;            // one looks again this often (s)
const SEES = 900;             // …this far at most
const SPARE = 6;              // a way is clear with this much to spare beyond the ship's own size
const FAR = [260, 130, 60];   // the first of these for which any way is clear is how far ahead it is asked to be
const GROUND = 22;            // a way ends no nearer the ground than this
const TIGHT = 0.3;            // hard by a wall, a way with this much of that room will do
const TURNS = [0.35, 0.7, 1.05, 1.4, 1.9, 2.4, 2.8, Math.PI], ROUND = 8; // the ways tried: so far off the straight one, in so many directions about it, back out of a dead end if need be
const COMES = 0.4;            // a way counts as this much more of a turn a radian it lies off the way the ship flies: one hard to come about to is a poor one by a wall
const KEEPS = 0.45;           // the way it is on counts as this much less of a turn, or it would dither before a wall's middle
const LEAVING = 0.35;         // one flying off this fast (of its best) with its mark behind it is breaking off, and left to
const SOON = 1.1;             // led, it slows for what its course meets in so long (s) until it has come about
const PACE = 0.7;             // led, it flies at least this fast (of its best)

/** Whether `o` stands within `pad` of the line `from` to `to`; one that `from` is nearer to than that already, only if the line leads nearer still, or a ship touching a wall would have no way off it. */
const stands = (from, to, o, pad) => reachesSphere(from, to, o.pos, o.radius + pad)
  && (pad === 0 || (o.pos.x - from.x) * (to.x - from.x) + (o.pos.y - from.y) * (to.y - from.y) + (o.pos.z - from.z) * (to.z - from.z) > 0);
/** Whether something of `solids` (a spatial grid: collision.js) that never breaks stands within `pad` of the line `from` to `to` (see stands). */
export function hidden(solids, from, to, pad = 0, near = []) {
  near.length = 0;
  return solids.queryLine(from, to, near).some((o) => o.hp === Infinity && !o.box && stands(from, to, o, pad));
}

/** The guide among `solids`, over `land(x, z)`, the ground's height (null: there is none). */
export function createGreatGuide(solids, land = null) {
  /** Whether a ship `pad` big would meet anything at all from `p` to `q`: a great piece, a rock, whatever stands there. */
  const meets = (p, q, pad) => { near.length = 0; return solids.queryLine(p, q, near).some((o) => o.alive !== false && !o.box && stands(p, q, o, pad)); };
  const _flies = new Vector3(), _to = new Vector3(), _end = new Vector3(), _way = new Vector3(), _a = new Vector3(), _b = new Vector3(), near = [];

  /** The clear way from `p` nearest to `to` (a direction), for a ship `pad` big led `on` one already (or null), as it `flies` now: into `out`; whether there is one. */
  function wayRound(p, to, pad, on, out, flies = null) {
    _a.set(0, 1, 0).cross(to);
    if (_a.lengthSq() < 1e-4) _a.set(1, 0, 0);
    _a.normalize();
    _b.crossVectors(to, _a);
    for (const room of [pad, pad * TIGHT]) for (const far of FAR) {
      let best = Infinity;
      const tries = (way, turn, long = far) => {
        const cost = turn + (flies ? COMES * way.angleTo(flies) : 0);
        if (cost >= best) return;
        _end.copy(p).addScaledVector(way, long);
        if ((land && _end.y < land(_end.x, _end.z) + GROUND) || meets(p, _end, room)) return;
        best = cost;
        out.copy(way);
      };
      if (on) tries(_way.copy(on), on.angleTo(to) - KEEPS, Math.min(far, FAR[1])); // (it need not be so long)
      for (const turn of TURNS) for (let k = 0; k < (turn === Math.PI ? 1 : ROUND); k++) {
        const a = (k / ROUND) * Math.PI * 2;
        tries(_way.copy(to).multiplyScalar(Math.cos(turn)).addScaledVector(_a, Math.sin(turn) * Math.cos(a)).addScaledVector(_b, Math.sin(turn) * Math.sin(a)), turn);
      }
      if (best < Infinity) return true;
    }
    return false;
  }

  return {
    wayRound,
    /** The controls `ship` flies by in place of `c`, its own: those of a great ship on a course (course.js) stay as they are. */
    lead(ship, sim, c) {
      if (ship.stun > 0 || ship.dock || ship.latch || ship.mount || ship.grounded || ship.lift || ship.satBerth || (ship.gang && ship.gang.state !== 'fight') || ROLE_STATS[ship.role]?.moored || ROLE_STATS[ship.role]?.course || dormant(ship)) return c;
      const goal = after(ship, sim);
      if (!goal) return c;
      const f = ship.flight, p = f.position, led = (ship.round ??= { at: sim.time + ((ship.id ?? 0) % 5) * 0.05 - LOOK, seen: true, on: false, way: new Vector3() });
      if (sim.time - led.at >= LOOK) {
        led.at = sim.time;
        _to.copy(goal).sub(p);
        const far = _to.length();
        _to.divideScalar(far || 1);
        led.seen = far < 1 || !hidden(solids, p, _end.copy(p).addScaledVector(_to, Math.min(far, SEES)), 0, near);
        const leaving = !led.on && f.velocity.dot(_to) < -LEAVING * f.velocity.length() && f.velocity.length() > LEAVING * (ship.params?.maxSpeed ?? 0);
        led.on = !led.seen && !leaving && wayRound(p, _to, ship.radius + SPARE, led.on ? led.way.clone() : null, led.way, f.velocity.lengthSq() > 1 ? _flies.copy(f.velocity).normalize() : null);
      }
      if (led.seen) return c;
      const out = { ...c, fire: c.fire && ship.mind?.foe === null };
      if (!led.on) return out;
      Object.assign(out, steerToward(f, led.way), { brake: false });
      const best = ship.params?.maxSpeed ?? 0, straight = forwardOf(f.quaternion, _end).dot(led.way);
      if (f.velocity.length() < PACE * best || straight < 0.5) out.throttle = straight < 0.2 ? 0 : 1;
      out.boost = c.boost && !!ship.mind && straight > 0.95;
      if (straight < 0.95 && hidden(solids, p, _end.copy(p).addScaledVector(f.velocity, SOON), ship.radius, near)) Object.assign(out, { throttle: -1, brake: true, boost: false }); // it would be at the wall before it has come about
      return out;
    },
  };
}
