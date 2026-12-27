// The base's own ships over it (the home-planet design's §2): so far the Beacon's, that come once an attack by themselves. They fly
// among the ships of your side (`sim.wing`), so whatever meets one of those meets them, but marked `ofBase`, on a roster of
// their own: they take no place of your wing, answer none of your calls, and what they destroy pays nothing, as with the
// base's guns. How they fly is a wingman's (wing.js wingControls); whom they go for is baseThink here.
import { Vector3 } from 'three';
import { LEVEL } from '../gen/baseplan.js';
import { CROWD, SWITCH, WING_GUN, fair } from './wing.js';
import { hypot2 } from './hypot.js';

/**
 * What a shot of theirs does, of a wingman's: the one number for all the base's ships. A dropship takes of it what it takes of the base's guns' (baseguns.js
 * baseFire): most while you are shooting it too, next to nothing while you are not, so that the base alone never holds.
 */
export const BASE_SHIP_FIRE = 0.75;
/** Every third of them never goes further than this from the tower. */
export const KEEPS = 500;
/** With nobody to fight they circle the town: this far out and high, going for a point this far on round it (radians). */
const ROUND = 230, OVER = LEVEL + 170, ON = 0.6;
/** Where the Beacon's come in: this far out from the tower and high, this far round it from you (radians) and apart. */
const COME = Object.freeze({ out: 300, high: LEVEL + 230, off: 0.5, apart: 38 });
/** What the Beacon brings, in turn. */
const FLOWN = Object.freeze(['interceptor', 'gunship', 'wayfarer', 'nightjar']);
const GUN = Object.freeze({ rate: WING_GUN.rate, damage: WING_GUN.damage * BASE_SHIP_FIRE });

const outOf = (p) => hypot2(p.x, p.z);

/** How far `e` counts as for base ship `w`: as it is, farther with another of the base's on it; Infinity where `w` may not go for it. */
function far(w, e, sim) {
  if (!fair(e) || e.arrival > 0 || (w.keeps && outOf(e.flight.position) > KEEPS)) return Infinity;
  const d = e.flight.position.distanceTo(w.flight.position);
  return sim.wing.some((o) => o !== w && o.ofBase && o.alive && o.mind.foe === e) ? d * CROWD : d;
}

/** The mind of base ship `w`, every step: the nearest enemy that flies, a dropship on the ground too, anywhere in the fight (or, for one that `keeps` by it, near the tower); with none, round the town. */
export function baseThink(w, sim) {
  const m = w.mind;
  let foe = null, near = Infinity;
  for (const e of sim.enemies) {
    const d = far(w, e, sim);
    if (d < near) [foe, near] = [e, d];
  }
  const still = m.foe ? far(w, m.foe, sim) : Infinity; // (Infinity: dead, or no longer one for it)
  if (still < Infinity && near >= SWITCH * still) foe = m.foe;
  if (foe !== m.foe) m.pass = 0;
  m.foe = foe;
  m.doing = foe ? 'hunt' : 'escort';
  w.rally = null;
  if (foe) return;
  const p = w.flight.position, a = Math.atan2(p.z, p.x) + ON;
  w.rally = (w.post ??= new Vector3()).set(Math.cos(a) * ROUND, OVER, Math.sin(a) * ROUND);
}

/**
 * The roster of the base's ships in a fight over it. `world`: `{ sim, emit, ship(spec, at, to) (one of them made at `at`, its nose to `to`, warping
 * in) }`. `call(n)`: the Beacon's `n` come.
 */
export function createBaseShips({ sim, emit, ship }, { rng }) {
  const ships = [], ids = new Set(), _in = new Vector3();
  return {
    /** Those that fly. */
    ships,
    /** Whether ship `id` is, or was, one of them. */
    has: (id) => ids.has(id),
    call(n) {
      const p = sim.player.flight.position, a = Math.atan2(p.z, p.x) + (rng.chance(0.5) ? COME.off : -COME.off), way = new Vector3(-Math.sin(a), 0, Math.cos(a));
      _in.set(0, COME.high, 0);
      for (let i = 0; i < n; i++) {
        const at = new Vector3(Math.cos(a) * COME.out, COME.high, Math.sin(a) * COME.out).addScaledVector(way, (i - (n - 1) / 2) * COME.apart);
        const w = ship({ ship: FLOWN[i % FLOWN.length], look: rng.int(0, 0xffffffff), callsign: '', temper: { spot: 'above', roam: Infinity, repick: 0, linger: 0 }, gun: GUN, ofBase: true }, at, _in);
        w.keeps = ids.size % 3 === 2;
        ids.add(w.id);
        ships.push(w);
      }
      emit({ type: 'baseShips', count: n });
    },
    step() {
      for (let i = ships.length - 1; i >= 0; i--) if (!ships[i].alive) ships.splice(i, 1);
    },
  };
}
