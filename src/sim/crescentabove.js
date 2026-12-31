// The Bloom's great ship over your base, seen from the ground (the design of its attack on Cairn, sections 4 and 5): the Crescent, the way a navy's cruiser stands (cruiserabove.js) and farther, out of every gun's
// reach wherever you fly. It has no gun for the ground: it brings eight of the attack's pods (basepods.js) in its seats, lets them go one by one, from one horn and then the other, and turns away with its last. It is a place in the sky and
// eight seats, no ship of the world's. It never stands still. How it is drawn: render/crescentabove.js.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { SAT_SKY } from '../gen/satplan.js';
import { ABOVE } from './cruiserabove.js';
import { LADEN } from './crescent.js';
import { LET_GO, POD_LIES } from './spacepods.js';
import { POD_WAY, STAYS } from './podsboth.js';

/**
 * It stands `far` units from the tower and is drawn `times` its size there; it comes up over the horizon in `comes` s, from `low` radians over level, `off` times as far and `behind` radians back on its way round, and goes on so again, `past` as far round, in as long; it goes round `drifts` radians a second and its bow is turned `lies` in to the base. It stands `clear` (radians) of your satellite.
 * Its pods go so many s `apart` (as LET_GO's), and are `falls` s on their way to where they come in reach on the ground alone (fought above as well, as long as in space: POD_WAY.seat), where one from the dark is POD_TIME.far; pushed off at `push` u/s. It stays `stays` s after its last. Broken over the base, what is left of it is seen for `wreck` s.
 */
const FULL = 0.5; // the share of its way up from which it is drawn whole
export const OVERHEAD = Object.freeze({ far: 3600, times: 1.9, comes: 15, low: 0.03, off: 1.4, behind: 0.42, past: 0.5, drifts: 0.0022, lies: 0.32, clear: 0.7, apart: LET_GO.apart, falls: 12, push: 26, stays: 5, wreck: 30 });

const UP = new Vector3(0, 1, 0), _x = new Vector3(), _z = new Vector3(), _m = new Matrix4(), _q = new Quaternion(), ACROSS = new Vector3(1, 0, 0);
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/**
 * `side()`: where the attack comes down first, `{ x, z }`; `rng` its own stream. `step(dt, over)` each step, `over` once the fight is.
 * `from`: in an attack fought above as well, how it is as you come (podsboth.js `ship`), `clock` s into that: it goes on from there, its seats empty that were, and stays longer; broken above, it is a wreck here.
 */
export function createCrescentAbove({ emit }, { rng, side, from = null, clock = 0 }) {
  const place = new Vector3(), quaternion = new Quaternion(), full = POD_LIES.map((_, n) => !from || from.seats[n] > 0), stays = from ? STAYS : OVERHEAD.stays, broke = from?.at === 'broken' ? from.went : null;
  let t = clock, round = 0, way = 1, here = false, wait = from?.wait ?? 0, horn = from?.horn ?? 0, dip = 0, idle = from?.idle ?? 0, left = from?.at === 'gone' ? from.went : null, told = Boolean(from) && from.at !== 'due';

  /** Where it stands from now on: to one side of where they land, clear of your satellite, and going away from that. */
  function takePlace() {
    const { x, z } = side(), a = Math.atan2(x, z), sats = [1, -1].map((s) => wrap(a + s * ABOVE.round - SAT_SKY.round)), at = Math.abs(sats[0]) >= OVERHEAD.clear || Math.abs(sats[0]) >= Math.abs(sats[1]) ? sats[0] : sats[1];
    way = at < 0 ? -1 : 1;
    round = SAT_SKY.round + way * Math.max(OVERHEAD.clear, Math.abs(at));
  }
  let size = 0;
  function stand() {
    const came = smooth((t - ABOVE.at) / OVERHEAD.comes), went = left === null ? 0 : smooth((t - left) / OVERHEAD.comes), there = came * (1 - went);
    size = smooth(Math.min(1, there / FULL));
    const a = round + way * (OVERHEAD.drifts * (t - ABOVE.at) - OVERHEAD.behind * (1 - came) + OVERHEAD.past * went), high = OVERHEAD.low + (ABOVE.high - OVERHEAD.low) * there, far = OVERHEAD.far * (OVERHEAD.off + (1 - OVERHEAD.off) * there);
    place.set(Math.sin(a) * Math.cos(high) * far, Math.sin(high) * far, Math.cos(a) * Math.cos(high) * far);
    _z.set(-Math.cos(a) * way, 0, Math.sin(a) * way).applyAxisAngle(UP, way * OVERHEAD.lies); // (its bow the way it goes, and a little in to the base)
    _x.crossVectors(UP, _z);
    quaternion.setFromRotationMatrix(_m.makeBasis(_x, UP, _z)).multiply(_q.setFromAxisAngle(ACROSS, -LADEN.dips * smooth(dip)));
  }

  if (told) { // (it has been here since before you came)
    here = true;
    takePlace();
    stand();
  }

  return {
    /** Where it stands and how it lies, once it is `here`; s since it came, and since it turned away (null: it has not). */
    place, quaternion,
    get here() { return here; },
    /** s a pod takes from its seat to where it comes in reach: the two places keep one clock where it is fought in both, and on the ground alone there is none in space to keep. */
    falls: from ? POD_WAY.seat : OVERHEAD.falls,
    get since() { return t - ABOVE.at; },
    get leaving() { return left !== null; },
    /** How much of its size it is drawn at: nothing as it first shows and as it goes, far out on the horizon. */
    get size() { return size; },
    /** Whether it is out of sight again, for good. */
    get gone() { return broke !== null ? t - broke > OVERHEAD.wreck : left !== null && t - left > OVERHEAD.comes; },
    /** s since it was broken, over the base; null: it was not. */
    get broken() { return broke === null ? null : t - broke; },
    /** For the record. */
    get state() { return { wait: Math.max(0, wait), horn, idle, at: broke !== null ? 'broken' : left !== null ? 'gone' : here ? 'here' : 'due', went: broke ?? left }; },
    /** Seat by seat, whether its pod lies in it that no wave has called for. */
    full,
    /** The middle of the pod in seat `n`, into `out`; and how that lies. */
    seatAt: (n, out) => out.copy(POD_LIES[n].at).multiplyScalar(OVERHEAD.times * size).applyQuaternion(quaternion).add(place),
    seatTurn: (n, out) => out.copy(quaternion).multiply(POD_LIES[n].turn),
    /** A pod of a wave is due: the seat it lies in, on the other horn than the last while that has one. */
    takes() {
      const of = (other) => full.findIndex((is, n) => is && (!other || POD_LIES[n].horn !== horn)), n = of(true) >= 0 ? of(true) : of(false);
      full[n] = false;
      horn = POD_LIES[n].horn;
      return n;
    },
    get may() { return here && broke === null && left === null && t >= ABOVE.at + OVERHEAD.comes && wait <= 0; },
    /** Whether the next that is due may be lit now, which it then is; `rushed`: it is too hurt to wait for its waves (spacepods.js LET_GO). */
    lights(rushed = false, draw = rng) {
      if (!this.may) return false;
      wait = rushed ? LET_GO.rush : draw.range(...OVERHEAD.apart);
      return true;
    },
    /** `aboard`: how many are due and still in their seats. */
    step(dt, aboard, over) {
      t += dt;
      wait -= dt;
      if (!here && !over && t >= ABOVE.at) {
        here = true;
        takePlace();
        stand();
        emit({ type: 'crescentIn', above: true, pods: full.length, pos: place.clone() });
      }
      if (!here) return;
      if (broke !== null) return void stand();
      dip = Math.min(1, Math.max(0, dip + (aboard > 0 && left === null ? dt : -dt) / LADEN.eases));
      idle = aboard === 0 && !full.includes(true) ? idle + dt : 0;
      if (left === null && (over || idle > stays)) left = Math.max(t, ABOVE.at + OVERHEAD.comes); // (it is not turned back halfway up)
      stand();
    },
  };
}
